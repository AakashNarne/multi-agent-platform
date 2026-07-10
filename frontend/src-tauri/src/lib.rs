//! Desktop shell host process. Owns the Docker Compose infra lifecycle and
//! the FastAPI backend child process; reports progress to the webview via
//! events:
//!   docker:starting | docker:ready | docker:failed | docker:unavailable | docker:missing
//!   backend:starting | backend:ready | backend:failed
//!
//! The backend runs on an OS-assigned free port (picked at startup) rather
//! than a hardcoded 8000, so a leftover backend from a previous session can't
//! shadow ours. The frontend learns the port via the `get_backend_port`
//! command.
//!
//! Dev-workflow only: the project root is resolved relative to this crate
//! (frontend/src-tauri → repo root). Packaging will replace that with real
//! path discovery.

use std::{
    collections::{HashMap, VecDeque},
    fs::OpenOptions,
    io::{BufRead, BufReader, Read, Write},
    net::TcpListener,
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, AtomicU16, Ordering},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use tauri::{AppHandle, Emitter, Manager, RunEvent};

const INFRA_SERVICES: [&str; 3] = ["postgres", "redis", "ollama"];
const DOCKER_LAUNCH_WAIT: Duration = Duration::from_secs(30);
const COMPOSE_HEALTHY_WAIT: Duration = Duration::from_secs(60);
const BACKEND_HEALTHY_WAIT: Duration = Duration::from_secs(30);
const BACKEND_TERM_GRACE: Duration = Duration::from_secs(10);
const COMPOSE_DOWN_GRACE: Duration = Duration::from_secs(20);
const LOG_RING: usize = 50;
const ERROR_TAIL_LINES: usize = 20;
const STDERR_TRUNCATE: usize = 400;

struct BackendProcess(Mutex<Option<Child>>);
struct StartupRunning(AtomicBool);
/// The OS-assigned backend port, chosen once at startup and stable for the
/// session (so the frontend's resolved base URL never goes stale on Retry).
struct BackendPort(AtomicU16);
/// Last payload emitted per event type. Tauri doesn't replay events, and the
/// Rust startup fires ~10ms in — well before the webview attaches its
/// listeners. A late-attaching frontend calls `get_startup_events` to replay
/// whatever it missed. Cleared at the start of each run so a prior run's
/// terminal state can't leak into the next.
struct EventCache(Mutex<HashMap<String, String>>);

fn project_root() -> PathBuf {
    // frontend/src-tauri → frontend → repo root. Dev-only (spec B.3).
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .and_then(|p| p.parent())
        .expect("src-tauri must live two levels under the repo root")
        .to_path_buf()
}

fn emit(app: &AppHandle, event: &str, message: &str) {
    // Cache the latest payload for this event type BEFORE emitting, so a webview
    // that attaches late can replay it via get_startup_events (Tauri events are
    // not replayed). Mutex is uncontended except during that one replay read.
    if let Ok(mut cache) = app.state::<EventCache>().0.lock() {
        cache.insert(event.to_string(), message.to_string());
    }
    let _ = app.emit(event, message.to_string());
}

/// Char-boundary-safe truncation with an ellipsis marker.
fn truncate(s: &str, max: usize) -> String {
    if s.chars().count() <= max {
        return s.to_string();
    }
    let cut: String = s.chars().take(max).collect();
    format!("{cut}…")
}

// ---- shutdown / crash log (~/Library/Logs/multi-agent-platform) --------------

fn logs_dir() -> Option<PathBuf> {
    std::env::var_os("HOME")
        .map(|home| PathBuf::from(home).join("Library/Logs/multi-agent-platform"))
}

/// Append a timestamped line to shutdown.log so users can diagnose an unclean
/// quit on the next launch. Best-effort — never panics on IO failure.
fn log_line(msg: &str) {
    let Some(dir) = logs_dir() else { return };
    let _ = std::fs::create_dir_all(&dir);
    let path = dir.join("shutdown.log");
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&path) {
        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let _ = writeln!(file, "[{ts}] {msg}");
    }
}

// ---- backend pidfile: orphan reaping across sessions -------------------------

fn pidfile_path() -> Option<PathBuf> {
    logs_dir().map(|dir| dir.join("backend.pid"))
}

fn write_pidfile(pid: u32) {
    if let Some(path) = pidfile_path() {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::write(&path, pid.to_string());
    }
}

fn clear_pidfile() {
    if let Some(path) = pidfile_path() {
        let _ = std::fs::remove_file(path);
    }
}

/// If a previous session was force-quit (SIGKILL, which we can't intercept),
/// its uvicorn child may still be running. We recorded its PID; if that PID is
/// still alive AND still looks like our backend, terminate it before spawning
/// a new one. Verifying the command line avoids nuking an unrelated process
/// that happened to recycle the PID.
fn reap_orphan_backend() {
    let Some(path) = pidfile_path() else { return };
    let Ok(contents) = std::fs::read_to_string(&path) else {
        return;
    };
    let Ok(pid) = contents.trim().parse::<u32>() else {
        let _ = std::fs::remove_file(&path);
        return;
    };
    let is_ours = Command::new("ps")
        .args(["-p", &pid.to_string(), "-o", "command="])
        .output()
        .ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).contains("uvicorn app.main:app"))
        .unwrap_or(false);
    if is_ours {
        let _ = Command::new("kill").args(["-TERM", &pid.to_string()]).status();
        log_line(&format!(
            "reaped orphan backend (pid {pid}) left by a previous, unclean session"
        ));
    }
    let _ = std::fs::remove_file(&path);
}

// ---- port selection ----------------------------------------------------------

/// Bind :0 to let the OS hand us a free port, then drop the listener. The race
/// between drop and uvicorn's bind is negligible on loopback; if it ever loses,
/// the backend fails fast and the splash surfaces it (backend:failed).
fn pick_free_port() -> u16 {
    TcpListener::bind("127.0.0.1:0")
        .and_then(|listener| listener.local_addr())
        .map(|addr| addr.port())
        .unwrap_or(8000)
}

// ---- docker ------------------------------------------------------------------

fn docker_installed() -> bool {
    // `docker --version` succeeds on the binary alone (no daemon needed), so it
    // distinguishes "not installed" from "installed but not running".
    Command::new("docker")
        .arg("--version")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

fn docker_reachable() -> bool {
    Command::new("docker")
        .arg("info")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

/// True when the daemon is reachable (launching Docker Desktop if needed).
/// Distinguishes "not installed" (docker:missing — not retryable by launching)
/// from "installed but not running" (docker:unavailable — retryable).
fn ensure_docker(app: &AppHandle) -> bool {
    if docker_reachable() {
        return true;
    }
    if !docker_installed() {
        emit(
            app,
            "docker:missing",
            "Docker Desktop isn't installed. Install it from docker.com, then retry.",
        );
        return false;
    }
    emit(app, "docker:starting", "Docker isn't running — launching Docker Desktop…");
    let _ = Command::new("open").args(["-a", "Docker"]).status();
    let deadline = Instant::now() + DOCKER_LAUNCH_WAIT;
    while Instant::now() < deadline {
        thread::sleep(Duration::from_secs(2));
        if docker_reachable() {
            return true;
        }
    }
    emit(
        app,
        "docker:unavailable",
        "Docker Desktop didn't become reachable within 30s. Start Docker Desktop, then retry.",
    );
    false
}

fn compose_services_healthy(root: &PathBuf) -> bool {
    let output = Command::new("docker")
        .args(["compose", "ps", "--format", "json"])
        .current_dir(root)
        .output();
    let Ok(output) = output else { return false };
    let text = String::from_utf8_lossy(&output.stdout);
    // NDJSON: one object per running service.
    let mut healthy = 0usize;
    for line in text.lines() {
        let Ok(entry) = serde_json::from_str::<serde_json::Value>(line) else {
            continue;
        };
        let service = entry["Service"].as_str().unwrap_or_default();
        let health = entry["Health"].as_str().unwrap_or_default();
        if INFRA_SERVICES.contains(&service) && health == "healthy" {
            healthy += 1;
        }
    }
    healthy == INFRA_SERVICES.len()
}

fn compose_up(app: &AppHandle) -> Result<(), String> {
    emit(app, "docker:starting", "Starting infrastructure containers…");
    let root = project_root();
    let output = Command::new("docker")
        .args(["compose", "up", "-d"])
        .args(INFRA_SERVICES)
        .current_dir(&root)
        .output()
        .map_err(|e| format!("failed to run docker compose: {e}"))?;
    if !output.status.success() {
        // Surface docker's real stderr (bad compose file, image pull failure,
        // service port conflict, permissions …), truncated for the splash.
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let detail = if stderr.is_empty() {
            "docker compose up failed with no stderr output.".to_string()
        } else {
            truncate(&stderr, STDERR_TRUNCATE)
        };
        return Err(detail);
    }
    let deadline = Instant::now() + COMPOSE_HEALTHY_WAIT;
    while Instant::now() < deadline {
        if compose_services_healthy(&root) {
            return Ok(());
        }
        thread::sleep(Duration::from_secs(2));
    }
    Err("postgres/redis/ollama did not become healthy within 60s.".to_string())
}

// ---- backend -----------------------------------------------------------------

fn backend_healthy(port: u16) -> bool {
    Command::new("curl")
        .args(["-sf", "-o", "/dev/null"])
        .arg(format!("http://127.0.0.1:{port}/api/v1/health"))
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

/// Tees a child pipe to our terminal (so `tauri dev` still shows backend logs)
/// while keeping the last LOG_RING lines in a shared ring buffer for error
/// surfacing. The thread ends on EOF (i.e. when the child dies).
fn spawn_log_reader<R: Read + Send + 'static>(
    src: R,
    ring: Arc<Mutex<VecDeque<String>>>,
    is_stderr: bool,
) {
    thread::spawn(move || {
        let reader = BufReader::new(src);
        for line in reader.lines() {
            let Ok(line) = line else { break };
            if is_stderr {
                eprintln!("{line}");
            } else {
                println!("{line}");
            }
            if let Ok(mut buf) = ring.lock() {
                if buf.len() >= LOG_RING {
                    buf.pop_front();
                }
                buf.push_back(line);
            }
        }
    });
}

fn tail_log(ring: &Arc<Mutex<VecDeque<String>>>, n: usize) -> String {
    let Ok(buf) = ring.lock() else {
        return String::new();
    };
    let start = buf.len().saturating_sub(n);
    buf.iter().skip(start).cloned().collect::<Vec<_>>().join("\n")
}

fn spawn_backend(app: &AppHandle, port: u16) -> Result<(), String> {
    emit(app, "backend:starting", "Starting backend…");
    let backend_dir = project_root().join("backend");
    let mut child = Command::new("uv")
        .args(["run", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port"])
        .arg(port.to_string())
        .current_dir(&backend_dir)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("failed to spawn backend (is uv installed?): {e}"))?;

    // Capture stdout/stderr so we can show the tail on failure, while still
    // teeing to the terminal.
    let ring = Arc::new(Mutex::new(VecDeque::<String>::with_capacity(LOG_RING)));
    if let Some(out) = child.stdout.take() {
        spawn_log_reader(out, ring.clone(), false);
    }
    if let Some(err) = child.stderr.take() {
        spawn_log_reader(err, ring.clone(), true);
    }

    // Record the PID so a force-quit orphan can be reaped next launch.
    write_pidfile(child.id());

    let state = app.state::<BackendProcess>();
    *state.0.lock().unwrap() = Some(child);

    let deadline = Instant::now() + BACKEND_HEALTHY_WAIT;
    while Instant::now() < deadline {
        thread::sleep(Duration::from_secs(1));
        // Bail out early if the process already died (import error, migration
        // error, bad env, port lost). Give the readers a moment to flush the
        // traceback into the ring buffer first.
        if let Some(child) = state.0.lock().unwrap().as_mut() {
            if let Ok(Some(status)) = child.try_wait() {
                thread::sleep(Duration::from_millis(150));
                let tail = tail_log(&ring, ERROR_TAIL_LINES);
                let detail = if tail.is_empty() {
                    format!("Backend exited during startup ({status}).")
                } else {
                    format!("Backend exited during startup ({status}).\n\n{tail}")
                };
                return Err(detail);
            }
        }
        if backend_healthy(port) {
            return Ok(());
        }
    }
    let tail = tail_log(&ring, ERROR_TAIL_LINES);
    let detail = if tail.is_empty() {
        "Backend did not answer /api/v1/health within 30s.".to_string()
    } else {
        format!("Backend did not answer /api/v1/health within 30s.\n\n{tail}")
    };
    Err(detail)
}

/// SIGTERM, wait up to 10s, SIGKILL. No-op when nothing is running. Clears the
/// pidfile so the next launch doesn't try to reap an already-stopped backend.
fn stop_backend(app: &AppHandle) {
    let state = app.state::<BackendProcess>();
    let Some(mut child) = state.0.lock().unwrap().take() else {
        clear_pidfile();
        return;
    };
    let pid = child.id();
    let _ = Command::new("kill").args(["-TERM", &pid.to_string()]).status();
    let deadline = Instant::now() + BACKEND_TERM_GRACE;
    let mut stopped = false;
    while Instant::now() < deadline {
        if matches!(child.try_wait(), Ok(Some(_))) {
            stopped = true;
            break;
        }
        thread::sleep(Duration::from_millis(250));
    }
    if !stopped {
        let _ = child.kill();
        let _ = child.wait();
        log_line(&format!("backend (pid {pid}) ignored SIGTERM; SIGKILLed after 10s"));
    }
    clear_pidfile();
}

/// `docker compose down` (volumes kept), force-killed past the 20s grace.
/// Runs synchronously so it finishes before the app process exits; any failure
/// is logged for diagnosis on the next launch.
fn compose_down() {
    let child = Command::new("docker")
        .args(["compose", "down"])
        .current_dir(project_root())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn();
    let Ok(mut child) = child else {
        log_line("compose down: failed to spawn docker");
        return;
    };
    let deadline = Instant::now() + COMPOSE_DOWN_GRACE;
    loop {
        match child.try_wait() {
            Ok(Some(status)) => {
                if !status.success() {
                    let mut err = String::new();
                    if let Some(mut stderr) = child.stderr.take() {
                        let _ = stderr.read_to_string(&mut err);
                    }
                    log_line(&format!("compose down exited {status}: {}", err.trim()));
                }
                return;
            }
            Ok(None) => {
                if Instant::now() >= deadline {
                    let _ = child.kill();
                    log_line("compose down exceeded the 20s grace and was killed");
                    return;
                }
                thread::sleep(Duration::from_millis(500));
            }
            Err(e) => {
                log_line(&format!("compose down wait error: {e}"));
                return;
            }
        }
    }
}

/// The full startup sequence on a worker thread. Re-entrancy guarded so the
/// Retry button can't stack concurrent sequences. Uses the port chosen at
/// setup (stable across retries).
fn run_startup(app: AppHandle) {
    if app.state::<StartupRunning>().0.swap(true, Ordering::SeqCst) {
        return;
    }
    // Fresh run → fresh cache, so a Retry can't replay a prior run's stale
    // terminal event (e.g. a docker:missing that this run supersedes).
    if let Ok(mut cache) = app.state::<EventCache>().0.lock() {
        cache.clear();
    }
    let port = app.state::<BackendPort>().0.load(Ordering::SeqCst);
    thread::spawn(move || {
        if ensure_docker(&app) {
            match compose_up(&app) {
                Ok(()) => {
                    emit(&app, "docker:ready", "Infrastructure running");
                    match spawn_backend(&app, port) {
                        Ok(()) => emit(&app, "backend:ready", "Backend running"),
                        Err(e) => emit(&app, "backend:failed", &e),
                    }
                }
                Err(e) => emit(&app, "docker:failed", &e),
            }
        }
        app.state::<StartupRunning>().0.store(false, Ordering::SeqCst);
    });
}

#[tauri::command]
fn retry_startup(app: AppHandle) {
    stop_backend(&app); // clear any half-started child before re-running
    run_startup(app);
}

/// The frontend resolves its API base URL from this at startup.
#[tauri::command]
fn get_backend_port(state: tauri::State<BackendPort>) -> u16 {
    state.0.load(Ordering::SeqCst)
}

/// Snapshot of the last payload per lifecycle event type. The frontend replays
/// this right after attaching its listeners to recover events that fired before
/// the webview was ready (Tauri doesn't replay). Returns an empty map on a
/// poisoned lock rather than failing the call.
#[tauri::command]
fn get_startup_events(state: tauri::State<EventCache>) -> HashMap<String, String> {
    state
        .0
        .lock()
        .map(|cache| cache.clone())
        .unwrap_or_default()
}

/// Open a URL in the user's default browser. Only https is honored (the sole
/// caller passes the constant Docker download link).
#[tauri::command]
fn open_external(url: String) {
    if url.starts_with("https://") {
        let _ = Command::new("open").arg(url).status();
    }
}

pub fn run() {
    tauri::Builder::default()
        .manage(BackendProcess(Mutex::new(None)))
        .manage(StartupRunning(AtomicBool::new(false)))
        .manage(BackendPort(AtomicU16::new(0)))
        .manage(EventCache(Mutex::new(HashMap::new())))
        .invoke_handler(tauri::generate_handler![
            retry_startup,
            get_backend_port,
            get_startup_events,
            open_external
        ])
        .setup(|app| {
            // Clean up an orphan from a previous force-quit before we bind a
            // new port and spawn our own backend.
            reap_orphan_backend();
            let port = pick_free_port();
            app.state::<BackendPort>().0.store(port, Ordering::SeqCst);
            run_startup(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // ExitRequested fires on Cmd+Q and on last-window-close. Force Quit
            // (SIGKILL) can't be intercepted — the orphan reaper handles that
            // on the next launch. Shutdown runs synchronously so it completes
            // before the process exits.
            if let RunEvent::ExitRequested { .. } = event {
                log_line("shutdown: begin (SIGTERM backend, docker compose down)");
                stop_backend(app);
                compose_down();
                log_line("shutdown: complete");
            }
        });
}
