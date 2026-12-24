mod documents;

use axum::{
    extract::State,
    http::{header, HeaderMap, HeaderValue, Uri},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use documents::Failure;
use nas_app_core::prepare_socket;
use serde_json::json;
use sqlx::SqlitePool;
use std::{
    env,
    ffi::OsString,
    path::{Path, PathBuf},
    sync::Arc,
};
use tokio::net::UnixListener;

/// What the page may load and run. A script slipped in by a document is not run, and nothing is
/// loaded from another site. The decoders of PDF.js are WebAssembly.
const CONTENT_POLICY: &str = "default-src 'self'; \
    script-src 'self' 'wasm-unsafe-eval'; \
    style-src 'self' 'unsafe-inline'; \
    img-src 'self' data: blob:; \
    font-src 'self' data:; \
    object-src 'none'; \
    base-uri 'none'; \
    form-action 'none'; \
    frame-ancestors 'self'";

async fn health() -> impl IntoResponse {
    Json(json!({"status":"ok","version":env!("CARGO_PKG_VERSION")}))
}

/// Uses `NAS_UI_DIR` when set, then the packaged `dist` beside the binary, then the repository
/// build.
fn ui_dir_for(
    configured: Option<PathBuf>,
    executable: Result<PathBuf, String>,
) -> Result<PathBuf, String> {
    if let Some(path) = configured {
        return Ok(path);
    }
    let executable = executable?;
    let binary_dir = executable.parent().ok_or("Invalid executable path")?;
    let packaged = binary_dir
        .parent()
        .ok_or("Invalid executable path")?
        .join("dist");
    if packaged.join("index.html").is_file() {
        Ok(packaged)
    } else {
        Ok(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../dist/axum"))
    }
}

async fn static_file(State(ui_dir): State<Arc<Path>>, uri: Uri, headers: HeaderMap) -> Response {
    let mut response = nas_app_core::serve_static(&ui_dir, uri.path(), &headers).await;
    response.headers_mut().insert(
        header::CONTENT_SECURITY_POLICY,
        HeaderValue::from_static(CONTENT_POLICY),
    );
    response
}

/// Reads the socket path from `--listen`, falling back to the one set by the launcher.
fn socket_path(args: Vec<OsString>, configured: Option<OsString>) -> Result<PathBuf, String> {
    let mut listen = configured;
    let mut args = args.into_iter();
    while let Some(arg) = args.next() {
        if arg == "--listen" {
            listen = Some(args.next().ok_or("--listen requires a socket path")?);
        } else {
            return Err(format!("Unrecognized argument: {}", arg.to_string_lossy()));
        }
    }
    let path = PathBuf::from(listen.ok_or("Provide --listen or NAS_APP_SOCKET")?);
    if path.as_os_str().is_empty() {
        return Err("Empty socket path".into());
    }
    Ok(path)
}

fn router(database: SqlitePool, ui_dir: &Path) -> Router {
    Router::new()
        .route("/health", get(health))
        .fallback(get(static_file))
        .with_state(Arc::from(ui_dir))
        .merge(documents::router(database, &["recent"]))
}

async fn run(
    args: Vec<OsString>,
    configured_socket: Option<OsString>,
    configured_ui: Option<PathBuf>,
    database: PathBuf,
    shutdown_signal: impl std::future::Future<Output = ()> + Send + 'static,
) -> Result<(), Failure> {
    let path = socket_path(args, configured_socket)?;
    let ui_dir = ui_dir_for(
        configured_ui,
        env::current_exe().map_err(|error| error.to_string()),
    )?;
    if !ui_dir.join("index.html").is_file() {
        return Err(format!("Frontend not found: {}", ui_dir.display()).into());
    }
    let database = documents::open(&database).await?;

    prepare_socket(&path).await?;
    let listener = UnixListener::bind(&path)?;
    let app = router(database, &ui_dir);
    println!("nas-docs-reader listening on {}", path.display());
    let result = axum::serve(nas_app_core::LauncherOnly::new(listener), app)
        .with_graceful_shutdown(shutdown_signal)
        .await;
    if let Err(error) = tokio::fs::remove_file(&path).await {
        eprintln!("unable to remove the socket ({error})");
    }
    result?;
    Ok(())
}

#[tokio::main]
async fn main() -> Result<(), Failure> {
    let mut terminate = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())?;
    run(
        env::args_os().skip(1).collect(),
        env::var_os("NAS_APP_SOCKET"),
        env::var_os("NAS_UI_DIR").map(PathBuf::from),
        documents::database_path(
            env::var_os("NAS_DB_PATH"),
            env::var_os("STATE_DIRECTORY"),
            "docs-reader.sqlite3",
        )?,
        async move {
            tokio::select! {
                _ = tokio::signal::ctrl_c() => {},
                _ = terminate.recv() => {},
            }
        },
    )
    .await
}

#[cfg(test)]
#[path = "../tests/main.rs"]
mod tests;
