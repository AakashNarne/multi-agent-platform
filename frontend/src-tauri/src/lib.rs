//! Desktop shell host process. Owns the native infrastructure lifecycle
//! (Homebrew-managed PostgreSQL and Redis), the FastAPI backend child process,
//! and — in a release build — the Next.js server that renders the UI; reports
//! progress to the webview via events:
//!   infra:starting | infra:ready | infra:failed | infra:unavailable | infra:missing
//!   backend:starting | backend:ready | backend:failed
//!
//! Nothing here is containerised. The services run as machine-wide launchd
//! jobs, which is why this file starts them but never stops them — see
//! `ensure_infra`.
//!
//! The backend runs on an OS-assigned free port (picked at startup) rather
//! than a hardcoded 8000, so a leftover backend from a previous session can't
//! shadow ours. The frontend learns the port via the `get_backend_port`
//! command.
//!
//! The UI is served, not bundled. Next is an app-router application, so it
//! cannot be exported to the static files `frontendDist` normally points at:
//! in a release build this process starts `node server.js` from Next's
//! standalone output on its own free port and navigates the window there once
//! it answers. Until then the window shows the bundled `splash/` page, which is
//! what `frontendDist` points at now. Under `tauri dev` none of that runs —
//! `beforeDevCommand` starts `pnpm dev` and `devUrl` loads it directly.
//!
//! Dev-workflow only: the project root is resolved relative to this crate
//! (frontend/src-tauri → repo root). Packaging will replace that with real
//! path discovery.

use std::{
    collections::{HashMap, VecDeque},
    fs::OpenOptions,
    io::{BufRead, BufReader, Read, Write},
    net::{SocketAddr, TcpListener, TcpStream},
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

/// A local service the app depends on. `formula` is what `brew services
/// start` takes; `port` is what we probe to decide whether it is actually up.
/// Optional services are reported but never block startup — Ollama is only
/// needed when an agent is configured with the `ollama` provider, and a
/// default install talks to a hosted provider instead.
struct InfraService {
    label: &'static str,
    formula: &'static str,
    port: u16,
    required: bool,
}

// `static`, not `const`: a const is materialised into a fresh temporary at
// every use site, which makes `.iter()` chains borrow a value that is dropped
// at the end of the statement.
static INFRA_SERVICES: [InfraService; 3] = [
    InfraService { label: "PostgreSQL", formula: "postgresql@17", port: 5432, required: true },
    InfraService { label: "Redis", formula: "redis", port: 6379, required: true },
    InfraService { label: "Ollama", formula: "ollama", port: 11434, required: false },
];

const INFRA_START_WAIT: Duration = Duration::from_secs(30);
const PORT_PROBE_TIMEOUT: Duration = Duration::from_millis(400);
const BACKEND_HEALTHY_WAIT: Duration = Duration::from_secs(30);
#[cfg(not(debug_assertions))]
const FRONTEND_HEALTHY_WAIT: Duration = Duration::from_secs(30);
const BACKEND_TERM_GRACE: Duration = Duration::from_secs(10);
const LOG_RING: usize = 50;
const ERROR_TAIL_LINES: usize = 20;
const STDERR_TRUNCATE: usize = 400;

struct BackendProcess(Mutex<Option<Child>>);
/// The `node server.js` child that serves the UI in a release build. Always
/// `None` under `tauri dev`, where the Next dev server is `beforeDevCommand`'s
/// job and this process must not start a second one.
struct FrontendProcess(Mutex<Option<Child>>);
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

fn pidfile_path(name: &str) -> Option<PathBuf> {
    logs_dir().map(|dir| dir.join(format!("{name}.pid")))
}

fn write_pidfile(name: &str, pid: u32) {
    if let Some(path) = pidfile_path(name) {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::write(&path, pid.to_string());
    }
}

fn clear_pidfile(name: &str) {
    if let Some(path) = pidfile_path(name) {
        let _ = std::fs::remove_file(path);
    }
}

/// If a previous session was force-quit (SIGKILL, which we can't intercept),
/// the child it started may still be running. We recorded its PID; if that PID
/// is still alive AND its command line still matches what we spawned,
/// terminate it before spawning a new one. Verifying the command line avoids
/// nuking an unrelated process that happened to recycle the PID.
fn reap_orphan(name: &str, signature: &str) {
    let Some(path) = pidfile_path(name) else { return };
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
        .map(|o| String::from_utf8_lossy(&o.stdout).contains(signature))
        .unwrap_or(false);
    if is_ours {
        let _ = Command::new("kill").args(["-TERM", &pid.to_string()]).status();
        log_line(&format!(
            "reaped orphan {name} (pid {pid}) left by a previous, unclean session"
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

// ---- infrastructure ----------------------------------------------------------

/// True when something is listening on 127.0.0.1:port. A TCP probe rather than
/// `brew services list`, which reports launchd's opinion of the job and goes
/// "started" before Postgres has finished its own startup — probing the port
/// is both cheaper and the thing we actually care about.
fn port_open(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&addr, PORT_PROBE_TIMEOUT).is_ok()
}

/// Absolute path to the brew binary, not resolved through PATH: an app
/// launched from Finder inherits launchd's minimal PATH, which has no
/// /opt/homebrew/bin, so a bare `Command::new("brew")` works under
/// `tauri dev` and fails in the packaged app.
fn brew_bin() -> Option<&'static str> {
    ["/opt/homebrew/bin/brew", "/usr/local/bin/brew"]
        .into_iter()
        .find(|candidate| std::path::Path::new(candidate).exists())
}

fn required_services_up() -> bool {
    INFRA_SERVICES
        .iter()
        .all(|service| !service.required || port_open(service.port))
}

/// Bring the native services up, replacing the old Docker Compose lifecycle.
///
/// Note the deliberate asymmetry with the compose_up/compose_down pair this
/// replaces: there is no shutdown counterpart. These are machine-wide launchd
/// services that other projects on this machine may be using, so quitting the
/// app must not stop them.
fn ensure_infra(app: &AppHandle) -> bool {
    if required_services_up() {
        return true;
    }
    let Some(brew) = brew_bin() else {
        emit(
            app,
            "infra:missing",
            "Homebrew isn't installed, so PostgreSQL and Redis can't be started. \
             Run scripts/install.sh, then retry.",
        );
        return false;
    };
    emit(app, "infra:starting", "Starting PostgreSQL and Redis…");
    for service in INFRA_SERVICES
        .iter()
        .filter(|service| service.required && !port_open(service.port))
    {
        match Command::new(brew)
            .args(["services", "start", service.formula])
            .output()
        {
            Err(e) => {
                emit(app, "infra:failed", &format!("failed to run brew: {e}"));
                return false;
            }
            Ok(out) if !out.status.success() => {
                // Surface brew's real stderr (formula not installed, launchd
                // refusing the job, a stale plist …), truncated for the splash.
                let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
                let detail = if stderr.is_empty() {
                    format!(
                        "`brew services start {}` failed with no stderr output.",
                        service.formula
                    )
                } else {
                    truncate(&stderr, STDERR_TRUNCATE)
                };
                emit(app, "infra:failed", &detail);
                return false;
            }
            Ok(_) => {}
        }
    }
    let deadline = Instant::now() + INFRA_START_WAIT;
    while Instant::now() < deadline {
        if required_services_up() {
            return true;
        }
        thread::sleep(Duration::from_secs(1));
    }
    let stalled: Vec<&str> = INFRA_SERVICES
        .iter()
        .filter(|service| service.required && !port_open(service.port))
        .map(|service| service.label)
        .collect();
    emit(
        app,
        "infra:unavailable",
        &format!(
            "{} did not accept connections within 30s. Check `brew services list`, then retry.",
            stalled.join(" and ")
        ),
    );
    false
}

// ---- in-product UI -----------------------------------------------------------

/// Absolute path to `node`, not resolved through PATH — same reasoning as
/// `brew_bin`: a Finder-launched app inherits launchd's minimal PATH.
#[cfg(not(debug_assertions))]
fn node_bin() -> Option<PathBuf> {
    ["/opt/homebrew/bin/node", "/usr/local/bin/node", "/usr/bin/node"]
        .into_iter()
        .map(PathBuf::from)
        .find(|candidate| candidate.exists())
}

/// Directory holding Next's standalone `server.js`.
///
/// Bundled first: `tauri.conf.json` maps the standalone tree to
/// `frontend/` under the app's resource directory. A release build that was
/// compiled but never bundled has no resource directory, so we fall back to the
/// build output in the working tree, which is what `cargo run --release` and a
/// packaging dry-run both see.
#[cfg(not(debug_assertions))]
fn frontend_dir(app: &AppHandle) -> Option<PathBuf> {
    let bundled = app
        .path()
        .resource_dir()
        .ok()
        .map(|dir| dir.join("frontend"));
    if let Some(dir) = bundled {
        if dir.join("server.js").is_file() {
            return Some(dir);
        }
    }
    let local = project_root().join("frontend/.next/standalone");
    local.join("server.js").is_file().then_some(local)
}

/// Next deliberately leaves `.next/static` out of the standalone tree, and the
/// standalone server resolves it relative to its own directory. The bundle
/// copies it in; the working-tree fallback has to link it, or every page loads
/// with no CSS and no JS. Best-effort: a failure here is not fatal, it just
/// produces an unstyled window, which is easier to diagnose than a dead one.
#[cfg(not(debug_assertions))]
fn link_static_assets(dir: &PathBuf) {
    let target = dir.join(".next/static");
    if target.exists() {
        return;
    }
    let source = project_root().join("frontend/.next/static");
    if !source.is_dir() {
        return;
    }
    let _ = std::fs::create_dir_all(dir.join(".next"));
    if let Err(e) = std::os::unix::fs::symlink(&source, &target) {
        log_line(&format!("could not link .next/static into the standalone tree: {e}"));
    }
}

/// Start the Next server and wait for it to answer, returning its URL.
///
/// Release builds only. Under `tauri dev` the window loads `devUrl`, which
/// `beforeDevCommand`'s `pnpm dev` is already serving — starting a second
/// server there would compete with it for the same `.next` directory.
#[cfg(not(debug_assertions))]
fn start_frontend(app: &AppHandle) -> Result<String, String> {
    let node = node_bin().ok_or_else(|| {
        "node was not found. Install it with `brew install node`, then reopen the app."
            .to_string()
    })?;
    let dir = frontend_dir(app).ok_or_else(|| {
        "The app UI is missing from this build (no standalone server.js). \
         Run `pnpm build` in frontend/, then rebuild."
            .to_string()
    })?;
    link_static_assets(&dir);

    let port = pick_free_port();
    let mut child = Command::new(&node)
        .arg("server.js")
        .current_dir(&dir)
        .env("PORT", port.to_string())
        // Loopback only: the UI is for the person at this machine, and a
        // desktop app has no business listening on the local network.
        .env("HOSTNAME", "127.0.0.1")
        .env("NODE_ENV", "production")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("failed to start the app UI: {e}"))?;

    let ring = Arc::new(Mutex::new(VecDeque::<String>::with_capacity(LOG_RING)));
    if let Some(out) = child.stdout.take() {
        spawn_log_reader(out, ring.clone(), false);
    }
    if let Some(err) = child.stderr.take() {
        spawn_log_reader(err, ring.clone(), true);
    }
    write_pidfile("frontend", child.id());

    let url = format!("http://127.0.0.1:{port}");
    let state = app.state::<FrontendProcess>();
    *state.0.lock().unwrap() = Some(child);

    let deadline = Instant::now() + FRONTEND_HEALTHY_WAIT;
    while Instant::now() < deadline {
        thread::sleep(Duration::from_millis(250));
        if let Some(child) = state.0.lock().unwrap().as_mut() {
            if let Ok(Some(status)) = child.try_wait() {
                thread::sleep(Duration::from_millis(150));
                let tail = tail_log(&ring, ERROR_TAIL_LINES);
                return Err(format!("The app UI exited during startup ({status}).\n\n{tail}"));
            }
        }
        if http_ok(&url) {
            return Ok(url);
        }
    }
    let tail = tail_log(&ring, ERROR_TAIL_LINES);
    Err(format!("The app UI did not respond on {url} within 30s.\n\n{tail}"))
}

/// SIGTERM, wait, SIGKILL — the same contract as `stop_backend`.
fn stop_frontend(app: &AppHandle) {
    let state = app.state::<FrontendProcess>();
    let Some(mut child) = state.0.lock().unwrap().take() else {
        clear_pidfile("frontend");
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
        log_line(&format!("app UI (pid {pid}) ignored SIGTERM; SIGKILLed after 10s"));
    }
    clear_pidfile("frontend");
}

// ---- backend -----------------------------------------------------------------

/// GET a loopback URL and report whether it answered 2xx. `curl` rather than an
/// HTTP crate: this is two probes on a timer, and the alternative is pulling a
/// TLS-capable client into the dependency tree for requests that never leave
/// the machine.
fn http_ok(url: &str) -> bool {
    Command::new("curl")
        .args(["-sf", "-o", "/dev/null", url])
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

fn backend_healthy(port: u16) -> bool {
    http_ok(&format!("http://127.0.0.1:{port}/api/v1/health"))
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
    write_pidfile("backend", child.id());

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
        clear_pidfile("backend");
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
    clear_pidfile("backend");
}

/// The full startup sequence on a worker thread. Re-entrancy guarded so the
/// Retry button can't stack concurrent sequences. Uses the port chosen at
/// setup (stable across retries).
fn run_startup(app: AppHandle) {
    if app.state::<StartupRunning>().0.swap(true, Ordering::SeqCst) {
        return;
    }
    // Fresh run → fresh cache, so a Retry can't replay a prior run's stale
    // terminal event (e.g. an infra:missing that this run supersedes).
    if let Ok(mut cache) = app.state::<EventCache>().0.lock() {
        cache.clear();
    }
    let port = app.state::<BackendPort>().0.load(Ordering::SeqCst);
    thread::spawn(move || {
        if ensure_infra(&app) {
            emit(&app, "infra:ready", "Infrastructure running");
            match spawn_backend(&app, port) {
                Ok(()) => emit(&app, "backend:ready", "Backend running"),
                Err(e) => emit(&app, "backend:failed", &e),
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
/// caller passes the constant Homebrew install link).
#[tauri::command]
fn open_external(url: String) {
    if url.starts_with("https://") {
        let _ = Command::new("open").arg(url).status();
    }
}

/// Bring the window to the real UI.
///
/// Release: start the Next server on a worker thread, then point the window at
/// it. The window is already open on the bundled `splash/` page, which is why
/// this can take its time without the app looking dead. A failure here has no
/// UI to report itself through — the splash has no listeners and the overlay
/// never loads — so it goes to a native dialog and the log.
#[cfg(not(debug_assertions))]
fn start_ui(app: AppHandle) {
    thread::spawn(move || match start_frontend(&app) {
        Ok(url) => {
            let Some(window) = app.get_webview_window("main") else { return };
            match tauri::Url::parse(&url) {
                Ok(parsed) => {
                    if let Err(e) = window.navigate(parsed) {
                        log_line(&format!("could not navigate the window to {url}: {e}"));
                    }
                }
                Err(e) => log_line(&format!("built an unparseable UI url {url}: {e}")),
            }
        }
        Err(detail) => {
            log_line(&format!("ui failed to start: {detail}"));
            let _ = Command::new("osascript")
                .arg("-e")
                .arg(format!(
                    "display dialog {} buttons {{\"OK\"}} with icon stop \
                     with title \"Multi-Agent Platform\"",
                    applescript_string(&truncate(&detail, STDERR_TRUNCATE))
                ))
                .status();
            app.exit(1);
        }
    });
}

/// Under `tauri dev` the window already loads `devUrl`, served by the `pnpm
/// dev` that `beforeDevCommand` starts. Nothing to do.
#[cfg(debug_assertions)]
fn start_ui(_app: AppHandle) {}

/// Quote a string as an AppleScript literal. Only backslashes and double quotes
/// need escaping, and both would otherwise let a backend log line terminate the
/// literal and be read as script.
#[cfg(not(debug_assertions))]
fn applescript_string(s: &str) -> String {
    let escaped = s.replace('\\', "\\\\").replace('"', "\\\"");
    format!("\"{escaped}\"")
}

pub fn run() {
    tauri::Builder::default()
        .manage(BackendProcess(Mutex::new(None)))
        .manage(FrontendProcess(Mutex::new(None)))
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
            // Clean up orphans from a previous force-quit before we bind new
            // ports and spawn our own children.
            reap_orphan("backend", "uvicorn app.main:app");
            reap_orphan("frontend", "server.js");
            let port = pick_free_port();
            app.state::<BackendPort>().0.store(port, Ordering::SeqCst);
            // Infra and backend start immediately and independently of the UI.
            // Their events are cached, so the window replays whatever it missed
            // via get_startup_events once it has loaded the real UI.
            run_startup(app.handle().clone());
            start_ui(app.handle().clone());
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
                // Only our own children are stopped. PostgreSQL and Redis are
                // machine-wide services this app did not exclusively own, so
                // they are deliberately left running (see ensure_infra).
                log_line("shutdown: begin (SIGTERM backend and UI; infra left running)");
                stop_backend(app);
                stop_frontend(app);
                log_line("shutdown: complete");
            }
        });
}
