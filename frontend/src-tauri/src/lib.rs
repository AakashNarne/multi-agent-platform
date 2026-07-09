//! Desktop shell host process. Owns the Docker Compose infra lifecycle and
//! the FastAPI backend child process; reports progress to the webview via
//! events: docker:starting | docker:ready | docker:failed | docker:unavailable,
//! backend:starting | backend:ready | backend:failed.
//!
//! Dev-workflow only: the project root is resolved relative to this crate
//! (frontend/src-tauri → repo root). Packaging will replace that with real
//! path discovery.

use std::{
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    thread,
    time::{Duration, Instant},
};

use tauri::{AppHandle, Emitter, Manager, RunEvent};

const INFRA_SERVICES: [&str; 3] = ["postgres", "redis", "ollama"];
const DOCKER_LAUNCH_WAIT: Duration = Duration::from_secs(30);
const COMPOSE_HEALTHY_WAIT: Duration = Duration::from_secs(60);
const BACKEND_HEALTHY_WAIT: Duration = Duration::from_secs(30);
const BACKEND_TERM_GRACE: Duration = Duration::from_secs(10);
const COMPOSE_DOWN_GRACE: Duration = Duration::from_secs(20);

struct BackendProcess(Mutex<Option<Child>>);
struct StartupRunning(AtomicBool);

fn project_root() -> PathBuf {
    // frontend/src-tauri → frontend → repo root. Dev-only (spec B.3).
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .and_then(|p| p.parent())
        .expect("src-tauri must live two levels under the repo root")
        .to_path_buf()
}

fn emit(app: &AppHandle, event: &str, message: &str) {
    let _ = app.emit(event, message.to_string());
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
fn ensure_docker(app: &AppHandle) -> bool {
    if docker_reachable() {
        return true;
    }
    emit(app, "docker:starting", "Launching Docker Desktop...");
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
        "Docker Desktop is not reachable. Install or start Docker Desktop, then retry.",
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
    emit(app, "docker:starting", "Starting infrastructure containers...");
    let root = project_root();
    let output = Command::new("docker")
        .args(["compose", "up", "-d"])
        .args(INFRA_SERVICES)
        .current_dir(&root)
        .output()
        .map_err(|e| format!("failed to run docker compose: {e}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let deadline = Instant::now() + COMPOSE_HEALTHY_WAIT;
    while Instant::now() < deadline {
        if compose_services_healthy(&root) {
            return Ok(());
        }
        thread::sleep(Duration::from_secs(2));
    }
    Err("postgres/redis/ollama did not become healthy within 60s".to_string())
}

fn backend_healthy() -> bool {
    Command::new("curl")
        .args(["-sf", "-o", "/dev/null", "http://127.0.0.1:8000/api/v1/health"])
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

fn spawn_backend(app: &AppHandle) -> Result<(), String> {
    emit(app, "backend:starting", "Starting backend...");
    let backend_dir = project_root().join("backend");
    let child = Command::new("uv")
        .args([
            "run",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8000",
        ])
        .current_dir(&backend_dir)
        .spawn()
        .map_err(|e| format!("failed to spawn backend (is uv installed?): {e}"))?;

    let state = app.state::<BackendProcess>();
    *state.0.lock().unwrap() = Some(child);

    let deadline = Instant::now() + BACKEND_HEALTHY_WAIT;
    while Instant::now() < deadline {
        thread::sleep(Duration::from_secs(1));
        // Bail out early if the process already died (bad env, port in use).
        if let Some(child) = state.0.lock().unwrap().as_mut() {
            if let Ok(Some(status)) = child.try_wait() {
                return Err(format!("backend exited during startup ({status})"));
            }
        }
        if backend_healthy() {
            return Ok(());
        }
    }
    Err("backend did not answer /api/v1/health within 30s".to_string())
}

/// SIGTERM, wait up to 10s, SIGKILL. No-op when nothing is running.
fn stop_backend(app: &AppHandle) {
    let state = app.state::<BackendProcess>();
    let Some(mut child) = state.0.lock().unwrap().take() else {
        return;
    };
    let _ = Command::new("kill")
        .args(["-TERM", &child.id().to_string()])
        .status();
    let deadline = Instant::now() + BACKEND_TERM_GRACE;
    while Instant::now() < deadline {
        if matches!(child.try_wait(), Ok(Some(_))) {
            return;
        }
        thread::sleep(Duration::from_millis(250));
    }
    let _ = child.kill();
    let _ = child.wait();
}

/// `docker compose down` (volumes kept), force-killed past the 20s grace.
fn compose_down() {
    let Ok(mut child) = Command::new("docker")
        .args(["compose", "down"])
        .current_dir(project_root())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
    else {
        return;
    };
    let deadline = Instant::now() + COMPOSE_DOWN_GRACE;
    while Instant::now() < deadline {
        if matches!(child.try_wait(), Ok(Some(_))) {
            return;
        }
        thread::sleep(Duration::from_millis(500));
    }
    let _ = child.kill();
}

/// The full startup sequence on a worker thread. Re-entrancy guarded so the
/// Retry button can't stack concurrent sequences.
fn run_startup(app: AppHandle) {
    if app.state::<StartupRunning>().0.swap(true, Ordering::SeqCst) {
        return;
    }
    thread::spawn(move || {
        if ensure_docker(&app) {
            match compose_up(&app) {
                Ok(()) => {
                    emit(&app, "docker:ready", "Infrastructure running");
                    match spawn_backend(&app) {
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

pub fn run() {
    tauri::Builder::default()
        .manage(BackendProcess(Mutex::new(None)))
        .manage(StartupRunning(AtomicBool::new(false)))
        .invoke_handler(tauri::generate_handler![retry_startup])
        .setup(|app| {
            run_startup(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::ExitRequested { .. } = event {
                stop_backend(app);
                compose_down();
            }
        });
}
