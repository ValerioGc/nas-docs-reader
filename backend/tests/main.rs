use super::*;
use axum::{
    body::{to_bytes, Body},
    http::{Request, StatusCode},
};
use std::{
    fs,
    sync::atomic::{AtomicU64, Ordering},
    time::Duration,
};
use tower::ServiceExt;

/// Temporary folder, removed at the end of the test.
struct Scratch(PathBuf);

impl Scratch {
    fn new(name: &str) -> Self {
        static NEXT: AtomicU64 = AtomicU64::new(0);
        let path = std::env::temp_dir().join(format!(
            "nas-docs-reader-{name}-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        let _ = std::fs::remove_dir_all(&path);
        std::fs::create_dir_all(&path).expect("scratch folder");
        Self(path.canonicalize().expect("scratch path"))
    }

    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn interface(scratch: &Scratch) -> PathBuf {
    let ui = scratch.path().join("ui");
    fs::create_dir_all(&ui).unwrap();
    fs::write(ui.join("index.html"), "home").unwrap();
    ui
}

#[tokio::test]
async fn the_router_joins_the_interface_the_api_and_the_documents() {
    let scratch = Scratch::new("main-router");
    let ui = interface(&scratch);
    let database = scratch.path().join("docs.sqlite3");
    let app = router(documents::open(&database).await.unwrap(), &ui);
    for (uri, status) in [
        ("/", StatusCode::OK),
        ("/health", StatusCode::OK),
        ("/api/documents/recent", StatusCode::OK),
        ("/api/documents/other", StatusCode::NOT_FOUND),
        ("/api/missing", StatusCode::NOT_FOUND),
        ("/missing.css", StatusCode::NOT_FOUND),
    ] {
        let response = app
            .clone()
            .oneshot(Request::get(uri).body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(response.status(), status, "{uri}");
    }
    let health = health().await.into_response();
    let body = to_bytes(health.into_body(), 1024).await.unwrap();
    let body: serde_json::Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(body["version"], env!("CARGO_PKG_VERSION"));
}

#[test]
fn finds_the_interface_configured_packaged_or_built() {
    let configured = PathBuf::from("/custom/ui");
    assert_eq!(
        ui_dir_for(Some(configured.clone()), Ok(PathBuf::from("/bin/app"))).unwrap(),
        configured
    );
    let scratch = Scratch::new("main-ui");
    let packaged = scratch.path().join("package/dist");
    fs::create_dir_all(&packaged).unwrap();
    fs::write(packaged.join("index.html"), "packaged").unwrap();
    assert_eq!(
        ui_dir_for(None, Ok(scratch.path().join("package/bin/app"))).unwrap(),
        packaged
    );
    assert!(ui_dir_for(None, Ok(scratch.path().join("bin/app")))
        .unwrap()
        .ends_with("dist/axum"));
    assert!(ui_dir_for(None, Err("no executable".to_owned())).is_err());
}

#[test]
fn reads_the_socket_from_the_arguments_or_the_environment() {
    for (args, error) in [
        (vec!["--listen".into()], "requires a socket path"),
        (vec!["--other".into()], "Unrecognized argument"),
        (vec![], "Provide"),
        (vec!["--listen".into(), "".into()], "Empty socket path"),
    ] {
        assert!(
            socket_path(args, None).unwrap_err().contains(error),
            "{error}"
        );
    }
    assert_eq!(
        socket_path(vec![], Some("/run/app.sock".into())).unwrap(),
        PathBuf::from("/run/app.sock")
    );
}

#[tokio::test]
async fn the_interface_runs_only_its_own_scripts() {
    let scratch = Scratch::new("main-policy");
    let ui = interface(&scratch);
    let database = scratch.path().join("docs.sqlite3");
    let app = router(documents::open(&database).await.unwrap(), &ui);
    let request = Request::get("/").body(Body::empty()).unwrap();
    let response = app.oneshot(request).await.unwrap();
    let policy = response.headers()[header::CONTENT_SECURITY_POLICY]
        .to_str()
        .unwrap();
    assert!(policy.starts_with("default-src 'self'; "));
    for source in ["script-src 'self' 'unsafe", "'unsafe-eval'", "http:", "*"] {
        assert!(!policy.contains(source), "{source}");
    }
}

#[tokio::test]
async fn serves_on_its_socket_and_removes_it_when_stopped() {
    let scratch = Scratch::new("main-serve");
    let ui = interface(&scratch);
    let socket = scratch.path().join("app.sock");
    let (stop, stopped) = tokio::sync::oneshot::channel::<()>();
    let server = tokio::spawn(run(
        vec![],
        Some(socket.clone().into_os_string()),
        Some(ui),
        scratch.path().join("docs.sqlite3"),
        async {
            let _ = stopped.await;
        },
    ));
    for _ in 0..400 {
        if socket.exists() {
            break;
        }
        tokio::time::sleep(Duration::from_millis(5)).await;
    }
    assert!(socket.exists());
    stop.send(()).unwrap();
    server.await.unwrap().unwrap();
    assert!(!socket.exists());
}

#[tokio::test]
async fn refuses_to_start_without_an_interface_or_with_its_socket_taken() {
    let scratch = Scratch::new("main-refuse");
    let database = scratch.path().join("docs.sqlite3");
    let missing = run(
        vec![],
        Some(scratch.path().join("app.sock").into_os_string()),
        Some(scratch.path().join("none")),
        database.clone(),
        std::future::pending(),
    )
    .await;
    assert!(missing
        .unwrap_err()
        .to_string()
        .contains("Frontend not found"));

    let occupied = scratch.path().join("occupied.sock");
    fs::write(&occupied, "file").unwrap();
    let taken = run(
        vec![],
        Some(occupied.into_os_string()),
        Some(interface(&scratch)),
        database,
        std::future::pending(),
    )
    .await;
    assert!(taken.unwrap_err().to_string().contains("occupied"));
}
