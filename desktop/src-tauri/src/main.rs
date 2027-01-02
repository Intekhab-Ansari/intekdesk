#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use intekdesk_core::{
    capture_primary_screen, downscale_bgra, inject_input, lock_workstation, primary_screen_size,
    DeviceIdentity, InputEvent,
};
use serde::Serialize;

#[derive(Serialize)]
struct CapturedJpeg {
    w: u32,
    h: u32,
    jpeg: String,
}

fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as usize;
        let b1 = *chunk.get(1).unwrap_or(&0) as usize;
        let b2 = *chunk.get(2).unwrap_or(&0) as usize;
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[(triple >> 18) & 0x3F] as char);
        out.push(TABLE[(triple >> 12) & 0x3F] as char);
        out.push(if chunk.len() > 1 { TABLE[(triple >> 6) & 0x3F] as char } else { '=' });
        out.push(if chunk.len() > 2 { TABLE[triple & 0x3F] as char } else { '=' });
    }
    out
}

#[derive(Serialize)]
struct LocalDeviceInfo {
    device_id: String,
    fingerprint_prefix: String,
    resolution: String,
}

#[tauri::command]
fn get_local_device_info() -> LocalDeviceInfo {
    let identity = DeviceIdentity::generate();
    let pubkey = identity.public_key_bytes();
    let fingerprint_prefix = pubkey[..8]
        .iter()
        .map(|b| format!("{b:02X}"))
        .collect::<Vec<_>>()
        .join(":");

    let resolution = match primary_screen_size() {
        Ok((w, h)) => format!("{w} × {h}"),
        Err(_) => "Unavailable".to_string(),
    };

    LocalDeviceInfo {
        device_id: identity.device_id(),
        fingerprint_prefix,
        resolution,
    }
}

#[tauri::command]
fn lock_local_device() -> Result<(), String> {
    lock_workstation().map_err(|e| e.to_string())
}

static CAPTURE_LOCK: std::sync::OnceLock<std::sync::Mutex<()>> = std::sync::OnceLock::new();

pub(crate) fn capture_primary_screen_locked() -> Result<intekdesk_core::CapturedFrame, String> {
    let lock = CAPTURE_LOCK.get_or_init(|| std::sync::Mutex::new(()));
    let _guard = lock.lock().map_err(|_| "Capture lock poisoned".to_string())?;
    capture_primary_screen().map_err(|e| e.to_string())
}

pub(crate) fn encode_frame_jpeg(
    frame: &intekdesk_core::CapturedFrame,
    max_width: u32,
    quality: u8,
    chroma_444: bool,
) -> Result<(u32, u32, Vec<u8>), String> {
    let out_frame = downscale_bgra(frame, max_width.max(320));
    let w = out_frame.width;
    let h = out_frame.height;
    let q = quality.clamp(40, 96);

    let mut jpg = Vec::with_capacity((w * h / 6) as usize);
    let mut encoder = jpeg_encoder::Encoder::new(&mut jpg, q);
    encoder.set_sampling_factor(if chroma_444 {
        jpeg_encoder::SamplingFactor::R_4_4_4
    } else {
        jpeg_encoder::SamplingFactor::R_4_2_0
    });
    encoder
        .encode(&out_frame.bgra, w as u16, h as u16, jpeg_encoder::ColorType::Bgra)
        .map_err(|e| format!("JPEG encode failed: {e}"))?;

    Ok((w, h, jpg))
}

pub(crate) fn encode_frame_png(
    frame: &intekdesk_core::CapturedFrame,
    max_width: u32,
) -> Result<(u32, u32, Vec<u8>), String> {
    let out_frame = downscale_bgra(frame, max_width.max(320));
    let w = out_frame.width;
    let h = out_frame.height;
    let pixels = (w as usize) * (h as usize);
    let mut rgb = Vec::with_capacity(pixels * 3);
    for px in out_frame.bgra.chunks_exact(4) {
        rgb.push(px[2]);
        rgb.push(px[1]);
        rgb.push(px[0]);
    }
    let mut out = Vec::with_capacity((pixels / 2).max(4096));
    {
        let mut encoder = png::Encoder::new(&mut out, w, h);
        encoder.set_color(png::ColorType::Rgb);
        encoder.set_depth(png::BitDepth::Eight);
        encoder.set_compression(png::Compression::Balanced);
        let mut writer = encoder
            .write_header()
            .map_err(|e| format!("PNG header failed: {e}"))?;
        writer
            .write_image_data(&rgb)
            .map_err(|e| format!("PNG encode failed: {e}"))?;
    }
    Ok((w, h, out))
}

fn capture_jpeg_data(
    max_width: Option<u32>,
    quality: Option<u8>,
    chroma_444: Option<bool>,
) -> Result<(CapturedJpeg, u8, bool), String> {
    let frame = capture_primary_screen_locked()?;
    let max_w = max_width.unwrap_or(1920).max(320);
    let q = quality.unwrap_or(88).clamp(40, 96);
    let sharp = chroma_444.unwrap_or(q >= 82);
    let (w, h, jpg) = encode_frame_jpeg(&frame, max_w, q, sharp)?;

    Ok((
        CapturedJpeg {
            w,
            h,
            jpeg: encode_base64(&jpg),
        },
        q,
        sharp,
    ))
}

#[derive(Clone, Serialize)]
struct FrameServerInfo {
    url: String,
    token: String,
}

static FRAME_SERVER: std::sync::OnceLock<FrameServerInfo> = std::sync::OnceLock::new();

fn generate_frame_token() -> String {
    use std::collections::hash_map::RandomState;
    use std::hash::{BuildHasher, Hasher};
    let mut h1 = RandomState::new().build_hasher();
    h1.write_u32(std::process::id());
    if let Ok(d) = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH) {
        h1.write_u128(d.as_nanos());
    }
    let a = h1.finish();
    let mut h2 = RandomState::new().build_hasher();
    h2.write_u64(a.rotate_left(17));
    let b = h2.finish();
    format!("{a:016x}{b:016x}")
}

fn parse_query_param<'a>(query: &'a str, key: &str) -> Option<&'a str> {
    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == key {
                return Some(v);
            }
        }
    }
    None
}

fn write_http_response_with_headers(
    stream: &mut std::net::TcpStream,
    status: &str,
    content_type: &str,
    extra_headers: &str,
    body: &[u8],
) {
    use std::io::Write;
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Expose-Headers: X-Frame-W, X-Frame-H, X-Frame-Fmt, X-Frame-Q, X-Frame-Chroma, X-Frame-Enc-Ms\r\nCache-Control: no-store\r\nConnection: close\r\n{extra_headers}\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    if !body.is_empty() {
        let _ = stream.write_all(body);
    }
    let _ = stream.flush();
}

fn write_http_response(
    stream: &mut std::net::TcpStream,
    status: &str,
    content_type: &str,
    body: &[u8],
) {
    write_http_response_with_headers(stream, status, content_type, "", body);
}

fn handle_frame_http_client(mut stream: std::net::TcpStream, token: &str) {
    use std::io::Read;
    let _ = stream.set_nodelay(true);
    let _ = stream.set_read_timeout(Some(std::time::Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(std::time::Duration::from_secs(5)));

    let mut buf = [0u8; 4096];
    let mut total = 0usize;
    while total < buf.len() {
        match stream.read(&mut buf[total..]) {
            Ok(0) => break,
            Ok(n) => {
                total += n;
                if buf[..total].windows(4).any(|w| w == b"\r\n\r\n") {
                    break;
                }
            }
            Err(_) => return,
        }
    }
    if total == 0 {
        return;
    }
    let req = String::from_utf8_lossy(&buf[..total]);
    let Some(first_line) = req.lines().next() else {
        return;
    };
    let mut parts = first_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("");

    if method == "OPTIONS" {
        write_http_response(&mut stream, "204 No Content", "text/plain", b"");
        return;
    }
    if method != "GET" {
        write_http_response(&mut stream, "405 Method Not Allowed", "text/plain", b"");
        return;
    }

    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    if path != "/frame" && path != "/frame_bin" {
        write_http_response(&mut stream, "404 Not Found", "text/plain", b"");
        return;
    }
    if parse_query_param(query, "t") != Some(token) {
        write_http_response(&mut stream, "403 Forbidden", "text/plain", b"");
        return;
    }

    let max_width = parse_query_param(query, "max_width").and_then(|v| v.parse::<u32>().ok());
    let quality = parse_query_param(query, "quality").and_then(|v| v.parse::<u8>().ok());
    let chroma_444 = parse_query_param(query, "chroma").map(|v| v == "444" || v == "1" || v == "true");
    let started = std::time::Instant::now();

    if path == "/frame_bin" {
        let fmt = parse_query_param(query, "fmt").unwrap_or("jpeg");
        let is_png = fmt == "png";
        let max_w = max_width.unwrap_or(1920).max(320);
        let q = quality.unwrap_or(90).clamp(40, 96);
        let sharp = chroma_444.unwrap_or(true);
        match capture_primary_screen_locked().and_then(|frame| {
            if is_png {
                encode_frame_png(&frame, max_w).map(|(w, h, b)| (w, h, b, "image/png", "png", 100u8, "lossless"))
            } else {
                encode_frame_jpeg(&frame, max_w, q, sharp).map(|(w, h, b)| {
                    (
                        w,
                        h,
                        b,
                        "image/jpeg",
                        "jpeg",
                        q,
                        if sharp { "444" } else { "420" },
                    )
                })
            }
        }) {
            Ok((w, h, bytes, mime, fmt_label, used_q, chroma_label)) => {
                let ms = started.elapsed().as_millis();
                static BIN_FIRST_LOGGED: std::sync::atomic::AtomicBool =
                    std::sync::atomic::AtomicBool::new(false);
                let is_first = !BIN_FIRST_LOGGED.swap(true, std::sync::atomic::Ordering::Relaxed);
                if is_first || is_png || ms > 450 {
                    log_line(format!(
                        "[frame-bin] {} {ms}ms {w}x{h} {}KB fmt={fmt_label} q={used_q} chroma={chroma_label}",
                        if is_first { "first" } else if is_png { "png" } else { "slow" },
                        bytes.len() / 1024
                    ));
                }
                let extra = format!(
                    "X-Frame-W: {w}\r\nX-Frame-H: {h}\r\nX-Frame-Fmt: {fmt_label}\r\nX-Frame-Q: {used_q}\r\nX-Frame-Chroma: {chroma_label}\r\nX-Frame-Enc-Ms: {ms}\r\n"
                );
                write_http_response_with_headers(&mut stream, "200 OK", mime, &extra, &bytes);
            }
            Err(err) => {
                log_line(format!("[frame-bin] ERROR: {err}"));
                write_http_response(
                    &mut stream,
                    "500 Internal Server Error",
                    "text/plain",
                    err.as_bytes(),
                );
            }
        }
        return;
    }

    match capture_jpeg_data(max_width, quality, chroma_444) {
        Ok((c, used_q, used_sharp)) => {
            let ms = started.elapsed().as_millis();
            static HTTP_FIRST_LOGGED: std::sync::atomic::AtomicBool =
                std::sync::atomic::AtomicBool::new(false);
            let is_first = !HTTP_FIRST_LOGGED.swap(true, std::sync::atomic::Ordering::Relaxed);
            if is_first || ms > 450 {
                log_line(format!(
                    "[frame-http] {} {ms}ms {}x{} {}KB q={used_q} 4:4:4={used_sharp}",
                    if is_first { "first" } else { "slow" },
                    c.w,
                    c.h,
                    c.jpeg.len() / 1024
                ));
            }
            match serde_json::to_vec(&c) {
                Ok(json) => write_http_response(&mut stream, "200 OK", "application/json", &json),
                Err(err) => {
                    log_line(format!("[frame-http] JSON error: {err}"));
                    write_http_response(
                        &mut stream,
                        "500 Internal Server Error",
                        "text/plain",
                        b"serialize error",
                    );
                }
            }
        }
        Err(err) => {
            log_line(format!("[frame-http] ERROR: {err}"));
            write_http_response(
                &mut stream,
                "500 Internal Server Error",
                "text/plain",
                err.as_bytes(),
            );
        }
    }
}

fn ensure_frame_server() -> Option<FrameServerInfo> {
    if let Some(info) = FRAME_SERVER.get() {
        return Some(info.clone());
    }
    let listener = match std::net::TcpListener::bind("127.0.0.1:0") {
        Ok(l) => l,
        Err(err) => {
            log_line(format!("[frame-http] bind failed: {err}"));
            return None;
        }
    };
    let port = match listener.local_addr() {
        Ok(addr) => addr.port(),
        Err(err) => {
            log_line(format!("[frame-http] local_addr failed: {err}"));
            return None;
        }
    };
    let token = generate_frame_token();
    let info = FrameServerInfo {
        url: format!("http://127.0.0.1:{port}"),
        token: token.clone(),
    };
    if FRAME_SERVER.set(info.clone()).is_err() {
        return FRAME_SERVER.get().cloned();
    }
    log_line(format!("[frame-http] listening on http://127.0.0.1:{port}"));
    std::thread::spawn(move || {
        for incoming in listener.incoming() {
            match incoming {
                Ok(stream) => {
                    let tok = token.clone();
                    std::thread::spawn(move || handle_frame_http_client(stream, &tok));
                }
                Err(_) => {
                    std::thread::sleep(std::time::Duration::from_millis(20));
                }
            }
        }
    });
    Some(info)
}

#[tauri::command]
async fn get_frame_server_info() -> Option<FrameServerInfo> {
    ensure_frame_server()
}

#[tauri::command]
async fn capture_screen_jpeg(
    max_width: Option<u32>,
    quality: Option<u8>,
    sharp: Option<bool>,
) -> Result<CapturedJpeg, String> {
    let started = std::time::Instant::now();
    let res = tauri::async_runtime::spawn_blocking(move || {
        capture_jpeg_data(max_width, quality, sharp).map(|(c, _, _)| c)
    })
    .await
    .map_err(|e| format!("Capture task failed: {e}"))?;
    match &res {
        Ok(c) => {
            let ms = started.elapsed().as_millis();
            if ms > 450 {
                log_line(format!("[capture] slow {ms}ms {}x{} {}KB", c.w, c.h, c.jpeg.len() / 1024));
            }
        }
        Err(err) => {
            log_line(format!("[capture] ERROR: {err}"));
        }
    }
    res
}

fn log_line(msg: String) {
    #[cfg(windows)]
    win_key_hook::diag(msg);
    #[cfg(not(windows))]
    let _ = msg;
}

struct QueuedInput {
    kind: String,
    nx: Option<f32>,
    ny: Option<f32>,
    button: Option<u8>,
    dx: Option<f32>,
    dy: Option<f32>,
    keycode: Option<u32>,
}

static INPUT_TX: std::sync::OnceLock<std::sync::Mutex<std::sync::mpsc::Sender<QueuedInput>>> =
    std::sync::OnceLock::new();

fn get_input_tx() -> &'static std::sync::Mutex<std::sync::mpsc::Sender<QueuedInput>> {
    INPUT_TX.get_or_init(|| {
        let (tx, rx) = std::sync::mpsc::channel::<QueuedInput>();
        std::thread::spawn(move || {
            while let Ok(ev) = rx.recv() {
                let x = ev.nx.unwrap_or(0.5);
                let y = ev.ny.unwrap_or(0.5);
                let btn = ev.button.unwrap_or(0);
                let started = std::time::Instant::now();
                let res = match ev.kind.as_str() {
                    "mouse_move" => inject_input(&InputEvent::PointerMove { x, y }).map_err(|e| e.to_string()),
                    "mouse_down" => inject_input(&InputEvent::PointerDown { button: btn, x, y }).map_err(|e| e.to_string()),
                    "mouse_up" => inject_input(&InputEvent::PointerUp { button: btn, x, y }).map_err(|e| e.to_string()),
                    "tap" => inject_input(&InputEvent::PointerDown { button: 0, x, y })
                        .and_then(|_| inject_input(&InputEvent::PointerUp { button: 0, x, y }))
                        .map_err(|e| e.to_string()),
                    "wheel" => inject_input(&InputEvent::Scroll {
                        dx: ev.dx.unwrap_or(0.0),
                        dy: ev.dy.unwrap_or(0.0),
                    })
                    .map_err(|e| e.to_string()),
                    "key_down" => inject_input(&InputEvent::KeyDown {
                        keycode: ev.keycode.unwrap_or(0),
                        modifiers: 0,
                    })
                    .map_err(|e| e.to_string()),
                    "key_up" => inject_input(&InputEvent::KeyUp {
                        keycode: ev.keycode.unwrap_or(0),
                        modifiers: 0,
                    })
                    .map_err(|e| e.to_string()),
                    _ => Ok(()),
                };
                let elapsed_ms = started.elapsed().as_millis();
                if let Err(ref err) = res {
                    log_line(format!("[input] ERROR kind={} kc={:?} err={err}", ev.kind, ev.keycode));
                } else if elapsed_ms > 150 {
                    log_line(format!("[input] SLOW {elapsed_ms}ms kind={} btn={btn} kc={:?}", ev.kind, ev.keycode));
                } else if matches!(ev.keycode, Some(91) | Some(92)) {
                    log_line(format!("[input] OK kind={} kc={:?}", ev.kind, ev.keycode));
                }
            }
        });
        std::sync::Mutex::new(tx)
    })
}

#[tauri::command]
async fn inject_remote_input(
    kind: String,
    nx: Option<f32>,
    ny: Option<f32>,
    button: Option<u8>,
    dx: Option<f32>,
    dy: Option<f32>,
    keycode: Option<u32>,
) -> Result<(), String> {
    let tx = get_input_tx()
        .lock()
        .map_err(|_| "Input queue poisoned".to_string())?;
    tx.send(QueuedInput {
        kind,
        nx,
        ny,
        button,
        dx,
        dy,
        keycode,
    })
    .map_err(|e| format!("Input queue closed: {e}"))
}

#[tauri::command]
fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[tauri::command]
fn get_device_name() -> String {
    let user = std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_default();
    let host = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_default();
    if !user.is_empty() && !host.is_empty() {
        format!("{user} ({host})")
    } else if !host.is_empty() {
        host
    } else if !user.is_empty() {
        user
    } else {
        "My PC".to_string()
    }
}

#[tauri::command]
async fn download_windows_update(url: String) -> Result<(), String> {
    if !url.starts_with("https://github.com/Intekhab-Ansari/intekdesk/releases/download/") {
        return Err("Untrusted update URL".to_string());
    }

    let temp_installer = std::env::temp_dir().join("IntekDesk_update_setup.exe");
    let installer_str = temp_installer.to_string_lossy().to_string();

    let status = tauri::async_runtime::spawn_blocking(move || {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        std::process::Command::new("curl.exe")
            .args(["-L", "-f", "--silent", "--show-error", "-o", &installer_str, &url])
            .creation_flags(CREATE_NO_WINDOW)
            .status()
    })
    .await
    .map_err(|e| format!("Download task failed: {e}"))?
    .map_err(|e| format!("Failed to run curl.exe: {e}"))?;

    if !status.success() {
        return Err(format!("Installer download failed (exit {status})"));
    }

    Ok(())
}

#[tauri::command]
fn launch_windows_update(app: tauri::AppHandle) -> Result<(), String> {
    let temp_dir = std::env::temp_dir();
    let installer = temp_dir.join("IntekDesk_update_setup.exe");
    if !installer.exists() {
        return Err("Downloaded installer not found".to_string());
    }

    let cmd_path = temp_dir.join("intekdesk_apply_update.cmd");
    let log_path = temp_dir.join("intekdesk_updater.log");
    let app_exe = std::env::current_exe().unwrap_or_else(|_| {
        let local_app = std::env::var("LOCALAPPDATA").unwrap_or_default();
        std::path::PathBuf::from(&local_app)
            .join("IntekDesk")
            .join("intekdesk-desktop-app.exe")
    });
    let pid = std::process::id();

    let bat = format!(
        "@echo off\r\necho [%DATE% %TIME%] Updater started for PID {pid} > \"{log}\"\r\ntimeout /t 2 /nobreak >nul\r\ntaskkill /F /PID {pid} >nul 2>&1\r\ntaskkill /F /IM intekdesk-desktop-app.exe >nul 2>&1\r\ntimeout /t 1 /nobreak >nul\r\necho [%DATE% %TIME%] Running silent installer... >> \"{log}\"\r\n\"{inst}\" /S >> \"{log}\" 2>&1\r\necho [%DATE% %TIME%] Installer exit=%ERRORLEVEL%, relaunching {exe} >> \"{log}\"\r\nexplorer.exe \"{exe}\"\r\n",
        pid = pid,
        log = log_path.to_string_lossy(),
        inst = installer.to_string_lossy(),
        exe = app_exe.to_string_lossy()
    );
    std::fs::write(&cmd_path, bat).map_err(|e| format!("Failed to write updater script: {e}"))?;

    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        const CREATE_NEW_PROCESS_GROUP: u32 = 0x00000200;
        std::process::Command::new("cmd.exe")
            .args(["/C", &cmd_path.to_string_lossy().to_string()])
            .creation_flags(CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP)
            .spawn()
            .map_err(|e| format!("Failed to launch updater: {e}"))?;
    }

    std::thread::sleep(std::time::Duration::from_millis(200));
    app.exit(0);
    Ok(())
}

#[cfg(windows)]
#[allow(dead_code)]
mod win_key_hook {
    use std::sync::atomic::{AtomicBool, AtomicI32, AtomicU32, AtomicU64, AtomicU8, Ordering};
    use std::sync::{mpsc, OnceLock};
    use tauri::Manager;

    const WH_KEYBOARD_LL: i32 = 13;
    const WM_KEYDOWN: usize = 0x0100;
    const WM_KEYUP: usize = 0x0101;
    const WM_SYSKEYDOWN: usize = 0x0104;
    const WM_SYSKEYUP: usize = 0x0105;
    const LLKHF_INJECTED: u32 = 0x0000_0010;
    const GA_ROOT: u32 = 2;
    const GA_ROOTOWNER: u32 = 3;

    const WM_SIZE: u32 = 0x0005;
    const SIZE_MINIMIZED: usize = 1;
    const WM_ACTIVATE: u32 = 0x0006;
    const WM_ACTIVATEAPP: u32 = 0x001C;
    const WA_INACTIVE: usize = 0;
    const WM_SYSCOMMAND: u32 = 0x0112;
    const WM_NCLBUTTONDOWN: u32 = 0x00A1;
    const WM_NCLBUTTONDBLCLK: u32 = 0x00A3;
    const WM_ENTERMENULOOP: u32 = 0x0211;
    const WM_EXITMENULOOP: u32 = 0x0212;
    const WM_ENTERSIZEMOVE: u32 = 0x0231;
    const WM_EXITSIZEMOVE: u32 = 0x0232;
    const SC_MINIMIZE: usize = 0xF020;
    const SC_MAXIMIZE: usize = 0xF030;
    const SC_CLOSE: usize = 0xF060;
    const SC_RESTORE: usize = 0xF120;
    const HTMINBUTTON: usize = 8;
    const HTMAXBUTTON: usize = 9;
    const HTCLOSE: usize = 20;
    const HWND_TOP: isize = 0;
    const HWND_BOTTOM: isize = 1;
    const SWP_NOSIZE: u32 = 0x0001;
    const SWP_NOMOVE: u32 = 0x0002;
    const SWP_NOACTIVATE: u32 = 0x0010;
    const SWP_SHOWWINDOW: u32 = 0x0040;
    const SW_MAXIMIZE: i32 = 3;
    const SW_RESTORE: i32 = 9;
    const SM_CXSCREEN: i32 = 0;
    const SM_CYSCREEN: i32 = 1;

    #[repr(C)]
    struct KbdLlHookStruct {
        vk_code: u32,
        scan_code: u32,
        flags: u32,
        time: u32,
        dw_extra_info: usize,
    }

    #[repr(C)]
    struct Msg {
        hwnd: isize,
        message: u32,
        w_param: usize,
        l_param: isize,
        time: u32,
        pt_x: i32,
        pt_y: i32,
    }

    #[repr(C)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn SetWindowsHookExW(
            id_hook: i32,
            lpfn: unsafe extern "system" fn(i32, usize, isize) -> isize,
            hmod: isize,
            dw_thread_id: u32,
        ) -> isize;
        fn UnhookWindowsHookEx(hhk: isize) -> i32;
        fn CallNextHookEx(hhk: isize, n_code: i32, w_param: usize, l_param: isize) -> isize;
        fn GetForegroundWindow() -> isize;
        fn GetAncestor(hwnd: isize, ga_flags: u32) -> isize;
        fn GetWindowThreadProcessId(hwnd: isize, lpdw_process_id: *mut u32) -> u32;
        fn GetClassNameW(hwnd: isize, lp_class_name: *mut u16, n_max_count: i32) -> i32;
        fn GetWindowTextW(hwnd: isize, lp_string: *mut u16, n_max_count: i32) -> i32;
        fn GetMessageW(
            lp_msg: *mut Msg,
            hwnd: isize,
            w_msg_filter_min: u32,
            w_msg_filter_max: u32,
        ) -> i32;
        fn TranslateMessage(lp_msg: *const Msg) -> i32;
        fn DispatchMessageW(lp_msg: *const Msg) -> isize;
        fn GetWindowRect(hwnd: isize, lp_rect: *mut Rect) -> i32;
        fn GetSystemMetrics(n_index: i32) -> i32;
        fn SetWindowPos(
            hwnd: isize,
            hwnd_insert_after: isize,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
        fn ShowWindow(hwnd: isize, n_cmd_show: i32) -> i32;
        fn IsZoomed(hwnd: isize) -> i32;
        fn IsIconic(hwnd: isize) -> i32;
        fn PostMessageW(hwnd: isize, msg: u32, w_param: usize, l_param: isize) -> i32;
        fn ReleaseCapture() -> i32;
    }

    #[link(name = "comctl32")]
    extern "system" {
        fn SetWindowSubclass(
            hwnd: isize,
            pfn_subclass: unsafe extern "system" fn(
                isize,
                u32,
                usize,
                isize,
                usize,
                usize,
            ) -> isize,
            u_id_subclass: usize,
            dw_ref_data: usize,
        ) -> i32;
        fn DefSubclassProc(hwnd: isize, u_msg: u32, w_param: usize, l_param: isize) -> isize;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GetModuleHandleW(lp_module_name: *const u16) -> isize;
        fn GetLastError() -> u32;
        fn GetTickCount64() -> u64;
        fn OpenProcess(dw_desired_access: u32, b_inherit_handle: i32, dw_process_id: u32) -> isize;
        fn WaitForSingleObject(h_handle: isize, dw_milliseconds: u32) -> u32;
        fn CloseHandle(h_object: isize) -> i32;
    }

    const SYNCHRONIZE: u32 = 0x0010_0000;
    const INFINITE: u32 = 0xFFFF_FFFF;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    static CAPTURE_ENABLED: AtomicBool = AtomicBool::new(false);
    static SHARING_ACTIVE: AtomicBool = AtomicBool::new(false);
    static SOFT_MINIMIZED: AtomicBool = AtomicBool::new(false);
    static SAVED_MAXIMIZED: AtomicBool = AtomicBool::new(false);
    static IS_FOREGROUND: AtomicBool = AtomicBool::new(false);
    static SAVED_X: AtomicI32 = AtomicI32::new(100);
    static SAVED_Y: AtomicI32 = AtomicI32::new(100);
    static SAVED_W: AtomicI32 = AtomicI32::new(1100);
    static SAVED_H: AtomicI32 = AtomicI32::new(720);
    static MAIN_HWND: std::sync::atomic::AtomicIsize = std::sync::atomic::AtomicIsize::new(0);
    static SELF_PID: AtomicU32 = AtomicU32::new(0);
    static HOOK_STARTED: AtomicBool = AtomicBool::new(false);
    static GUARD_SPAWNED: AtomicBool = AtomicBool::new(false);
    static SUBCLASS_STARTED: AtomicBool = AtomicBool::new(false);
    static HOOK_CALL_COUNT: AtomicU64 = AtomicU64::new(0);
    static LAST_KEY_VK: AtomicU32 = AtomicU32::new(0);
    static LAST_KEY_SC: AtomicU32 = AtomicU32::new(0);
    static LAST_KEY_WP: AtomicU32 = AtomicU32::new(0);
    static LAST_KEY_MS: AtomicU64 = AtomicU64::new(0);
    static WATCHDOG_STARTED: AtomicBool = AtomicBool::new(false);
    static LAST_MAIN_PONG: AtomicU64 = AtomicU64::new(0);
    static MAIN_STALLED: AtomicBool = AtomicBool::new(false);
    static KEY_TX: OnceLock<mpsc::Sender<(u32, bool)>> = OnceLock::new();
    static LOG_TX: OnceLock<mpsc::Sender<String>> = OnceLock::new();

    pub fn diag(msg: String) {
        if let Some(tx) = LOG_TX.get() {
            let ms = unsafe { GetTickCount64() };
            let _ = tx.send(format!("[{ms}] {msg}"));
        }
    }

    pub fn log_path() -> std::path::PathBuf {
        std::env::temp_dir().join("intekdesk_win_diag.log")
    }

    fn describe_window(hwnd: isize) -> String {
        if hwnd == 0 {
            return "hwnd=0".to_string();
        }
        unsafe {
            let mut pid: u32 = 0;
            let _ = GetWindowThreadProcessId(hwnd, &mut pid);
            let mut cls_buf = [0u16; 96];
            let cls_len = GetClassNameW(hwnd, cls_buf.as_mut_ptr(), 96).max(0) as usize;
            let cls = String::from_utf16_lossy(&cls_buf[..cls_len]);
            let mut txt_buf = [0u16; 96];
            let txt_len = GetWindowTextW(hwnd, txt_buf.as_mut_ptr(), 96).max(0) as usize;
            let txt = String::from_utf16_lossy(&txt_buf[..txt_len]);
            format!("hwnd={hwnd} pid={pid} cls='{cls}' title='{txt}'")
        }
    }

    pub fn init_logger() {
        if LOG_TX.get().is_some() {
            return;
        }
        let (tx, rx) = mpsc::channel::<String>();
        if LOG_TX.set(tx).is_ok() {
            std::thread::spawn(move || {
                use std::io::Write;
                let path = log_path();
                if let Ok(meta) = std::fs::metadata(&path) {
                    if meta.len() > 1_500_000 {
                        let _ = std::fs::write(&path, "=== IntekDesk Log Trimmed ===\n");
                    }
                }
                if let Ok(mut f) = std::fs::OpenOptions::new()
                    .create(true)
                    .append(true)
                    .open(&path)
                {
                    let _ = writeln!(
                        f,
                        "\n=== START v{} pid={} ===",
                        env!("CARGO_PKG_VERSION"),
                        std::process::id()
                    );
                }
                while let Ok(line) = rx.recv() {
                    if let Ok(mut f) = std::fs::OpenOptions::new()
                        .create(true)
                        .append(true)
                        .open(&path)
                    {
                        let _ = writeln!(f, "{line}");
                    }
                }
            });
        }
    }

    unsafe fn soft_minimize(hwnd: isize) {
        if hwnd == 0 {
            return;
        }
        if !SOFT_MINIMIZED.swap(true, Ordering::SeqCst) {
            let zoomed = IsZoomed(hwnd) != 0;
            SAVED_MAXIMIZED.store(zoomed, Ordering::Relaxed);
            if zoomed {
                let _ = ShowWindow(hwnd, SW_RESTORE);
            }
            let mut rect = Rect {
                left: 100,
                top: 100,
                right: 1200,
                bottom: 820,
            };
            if GetWindowRect(hwnd, &mut rect) != 0 {
                let w = (rect.right - rect.left).max(400);
                let h = (rect.bottom - rect.top).max(300);
                SAVED_X.store(rect.left, Ordering::Relaxed);
                SAVED_Y.store(rect.top, Ordering::Relaxed);
                SAVED_W.store(w, Ordering::Relaxed);
                SAVED_H.store(h, Ordering::Relaxed);
            }
            diag(format!(
                "[sub] soft_minimize hwnd={hwnd} was_zoomed={zoomed} saved=({},{},{}x{})",
                SAVED_X.load(Ordering::Relaxed),
                SAVED_Y.load(Ordering::Relaxed),
                SAVED_W.load(Ordering::Relaxed),
                SAVED_H.load(Ordering::Relaxed),
            ));
        }
        let sw = GetSystemMetrics(SM_CXSCREEN).max(800);
        let sh = GetSystemMetrics(SM_CYSCREEN).max(600);
        let _ = SetWindowPos(
            hwnd,
            HWND_BOTTOM,
            sw - 280,
            sh - 120,
            260,
            64,
            SWP_NOACTIVATE,
        );
    }

    unsafe fn restore_from_soft_minimize(hwnd: isize) {
        if hwnd == 0 {
            return;
        }
        if SOFT_MINIMIZED.swap(false, Ordering::SeqCst) {
            let x = SAVED_X.load(Ordering::Relaxed);
            let y = SAVED_Y.load(Ordering::Relaxed);
            let w = SAVED_W.load(Ordering::Relaxed);
            let h = SAVED_H.load(Ordering::Relaxed);
            let zoomed = SAVED_MAXIMIZED.swap(false, Ordering::Relaxed);
            diag(format!(
                "[sub] restore hwnd={hwnd} zoomed={zoomed} rect=({x},{y},{w}x{h})"
            ));
            let _ = SetWindowPos(hwnd, HWND_TOP, x, y, w, h, SWP_SHOWWINDOW);
            if zoomed {
                let _ = ShowWindow(hwnd, SW_MAXIMIZE);
            }
        }
    }

    unsafe extern "system" fn subclass_proc(
        hwnd: isize,
        u_msg: u32,
        w_param: usize,
        l_param: isize,
        _u_id_subclass: usize,
        _dw_ref_data: usize,
    ) -> isize {
        if u_msg == WM_NCLBUTTONDOWN && matches!(w_param, HTMINBUTTON | HTMAXBUTTON | HTCLOSE) {
            let cmd = match w_param {
                HTMINBUTTON => SC_MINIMIZE,
                HTMAXBUTTON => {
                    if IsZoomed(hwnd) != 0 {
                        SC_RESTORE
                    } else {
                        SC_MAXIMIZE
                    }
                }
                _ => SC_CLOSE,
            };
            let _ = ReleaseCapture();
            let ok = PostMessageW(hwnd, WM_SYSCOMMAND, cmd, 0);
            diag(format!(
                "[sub] WM_NCLBUTTONDOWN ht={w_param} -> PostMessage SC=0x{cmd:X} ok={ok} hwnd={hwnd}"
            ));
            return 0;
        }
        if u_msg == WM_NCLBUTTONDBLCLK && matches!(w_param, HTMINBUTTON | HTMAXBUTTON | HTCLOSE) {
            return 0;
        }
        if u_msg == WM_ACTIVATEAPP {
            let active = w_param != 0;
            IS_FOREGROUND.store(active, Ordering::Relaxed);
            if !active {
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(25));
                    let fg = unsafe { GetForegroundWindow() };
                    if fg == hwnd {
                        IS_FOREGROUND.store(true, Ordering::Relaxed);
                        return;
                    }
                    let now_ms = unsafe { GetTickCount64() };
                    let last_ms = LAST_KEY_MS.load(Ordering::Relaxed);
                    let age = now_ms.saturating_sub(last_ms);
                    diag(format!(
                        "[sub] WM_ACTIVATEAPP active=false hwnd={hwnd} new_fg=({}) hook_calls={} last_vk=0x{:X} last_sc=0x{:X} last_wp=0x{:X} last_age_ms={age}",
                        describe_window(fg),
                        HOOK_CALL_COUNT.load(Ordering::Relaxed),
                        LAST_KEY_VK.load(Ordering::Relaxed),
                        LAST_KEY_SC.load(Ordering::Relaxed),
                        LAST_KEY_WP.load(Ordering::Relaxed),
                    ));
                });
            } else {
                diag(format!("[sub] WM_ACTIVATEAPP active=true hwnd={hwnd}"));
            }
        } else if u_msg == WM_SIZE && w_param == SIZE_MINIMIZED && SHARING_ACTIVE.load(Ordering::Relaxed) {
            diag("[sub] Host minimized (WS_MINIMIZE) — Rust background sender taking over".to_string());
        } else if u_msg == WM_SIZE && w_param == 0 && SHARING_ACTIVE.load(Ordering::Relaxed) {
            diag("[sub] Host restored (SIZE_RESTORED)".to_string());
        } else if SHARING_ACTIVE.load(Ordering::Relaxed) {
            match u_msg {
                WM_NCLBUTTONDOWN if matches!(w_param, 2 | 8 | 9 | 20) => {
                    diag(format!("[sub] WM_NCLBUTTONDOWN ht={w_param} hwnd={hwnd}"));
                }
                WM_SYSCOMMAND => {
                    diag(format!("[sub] WM_SYSCOMMAND cmd=0x{:X} hwnd={hwnd}", w_param & 0xFFF0));
                }
                WM_ENTERSIZEMOVE => {
                    diag("[sub] WM_ENTERSIZEMOVE".to_string());
                }
                WM_EXITSIZEMOVE => {
                    diag("[sub] WM_EXITSIZEMOVE".to_string());
                }
                WM_ENTERMENULOOP => {
                    diag(format!("[sub] WM_ENTERMENULOOP popup={w_param}"));
                }
                WM_EXITMENULOOP => {
                    diag(format!("[sub] WM_EXITMENULOOP popup={w_param}"));
                }
                _ => {}
            }
        }
        DefSubclassProc(hwnd, u_msg, w_param, l_param)
    }

    unsafe extern "system" fn low_level_kb_proc(
        code: i32,
        w_param: usize,
        l_param: isize,
    ) -> isize {
        if code < 0 {
            return CallNextHookEx(0, code, w_param, l_param);
        }
        let kb = &*(l_param as *const KbdLlHookStruct);
        HOOK_CALL_COUNT.fetch_add(1, Ordering::Relaxed);
        LAST_KEY_VK.store(kb.vk_code, Ordering::Relaxed);
        LAST_KEY_SC.store(kb.scan_code, Ordering::Relaxed);
        LAST_KEY_WP.store(w_param as u32, Ordering::Relaxed);
        LAST_KEY_MS.store(GetTickCount64(), Ordering::Relaxed);
        let is_win = kb.vk_code == 0x5B || kb.vk_code == 0x5C;
        let is_sys_nav = matches!(
            kb.vk_code,
            0x09 | 0x11 | 0x12 | 0x1B | 0x5D | 0xA0..=0xA5
        );
        if is_win || (is_sys_nav && CAPTURE_ENABLED.load(Ordering::Relaxed)) {
            let cap = CAPTURE_ENABLED.load(Ordering::Relaxed);
            let is_injected = (kb.flags & LLKHF_INJECTED) != 0;
            let target = MAIN_HWND.load(Ordering::Relaxed);
            let fg = GetForegroundWindow();
            let fg_root = if fg != 0 { GetAncestor(fg, GA_ROOT) } else { 0 };
            let fg_owner = if fg != 0 { GetAncestor(fg, GA_ROOTOWNER) } else { 0 };
            let mut fg_pid: u32 = 0;
            if fg != 0 {
                let _ = GetWindowThreadProcessId(fg, &mut fg_pid);
            }
            let self_pid = SELF_PID.load(Ordering::Relaxed);
            let not_iconic = target != 0 && IsIconic(target) == 0;
            let is_intekdesk = (target != 0
                && (fg == target || fg_root == target || fg_owner == target))
                || (self_pid != 0 && fg_pid == self_pid)
                || (IS_FOREGROUND.load(Ordering::Relaxed) && not_iconic);
            let block = is_win && cap && !is_injected && is_intekdesk;
            let tag = if is_win { "win" } else { "syskey" };
            diag(format!(
                "[{tag}] vk=0x{:X} sc=0x{:X} wp=0x{:X} flags=0x{:X} cap={cap} inj={is_injected} fg={fg} root={fg_root} own={fg_owner} fg_pid={fg_pid} self_pid={self_pid} target={target} is_fg={} is_id={is_intekdesk} block={block}",
                kb.vk_code,
                kb.scan_code,
                w_param,
                kb.flags,
                IS_FOREGROUND.load(Ordering::Relaxed)
            ));
            if block {
                let down = w_param == WM_KEYDOWN || w_param == WM_SYSKEYDOWN;
                    let up = w_param == WM_KEYUP || w_param == WM_SYSKEYUP;
                    if down || up {
                        if let Some(tx) = KEY_TX.get() {
                            let _ = tx.send((kb.vk_code, down));
                        }
                        return 1;
                    }
                }
            }
        CallNextHookEx(0, code, w_param, l_param)
    }

    fn refresh_hwnd_and_subclass(app: &tauri::AppHandle) {
        if let Some(win) = app
            .get_webview_window("main")
            .or_else(|| app.webview_windows().values().next().cloned())
        {
            if let Ok(hwnd) = win.hwnd() {
                let h = hwnd.0 as isize;
                MAIN_HWND.store(h, Ordering::SeqCst);
                let fg = unsafe { GetForegroundWindow() };
                let fg_root = if fg != 0 { unsafe { GetAncestor(fg, GA_ROOT) } } else { 0 };
                if h != 0 && (fg == h || fg_root == h) {
                    IS_FOREGROUND.store(true, Ordering::Relaxed);
                }
                if h != 0 && !SUBCLASS_STARTED.swap(true, Ordering::SeqCst) {
                    unsafe {
                        let ok = SetWindowSubclass(h, subclass_proc, 1, 0);
                        let err = GetLastError();
                        diag(format!("[init] SetWindowSubclass hwnd={h} ok={ok} err={err}"));
                        if ok == 0 {
                            SUBCLASS_STARTED.store(false, Ordering::SeqCst);
                        }
                    }
                }
            }
        }
    }

    fn start_main_watchdog(app: &tauri::AppHandle) {
        if WATCHDOG_STARTED.swap(true, Ordering::SeqCst) {
            return;
        }
        let now = unsafe { GetTickCount64() };
        LAST_MAIN_PONG.store(now, Ordering::Relaxed);
        let app_clone = app.clone();
        std::thread::spawn(move || {
            let mut reported = false;
            loop {
                std::thread::sleep(std::time::Duration::from_millis(1000));
                let _ = app_clone.run_on_main_thread(|| {
                    LAST_MAIN_PONG.store(unsafe { GetTickCount64() }, Ordering::Relaxed);
                });
                let now_ms = unsafe { GetTickCount64() };
                let last = LAST_MAIN_PONG.load(Ordering::Relaxed);
                let age = now_ms.saturating_sub(last);
                if age > 2200 {
                    MAIN_STALLED.store(true, Ordering::Relaxed);
                    if !reported || age % 10_000 < 1200 {
                        diag(format!(
                            "[MAIN-STALL] main thread unresponsive for {age}ms (sharing={} iconic={})",
                            SHARING_ACTIVE.load(Ordering::Relaxed),
                            {
                                let h = MAIN_HWND.load(Ordering::Relaxed);
                                h != 0 && unsafe { IsIconic(h) != 0 }
                            }
                        ));
                        reported = true;
                    }
                } else if MAIN_STALLED.swap(false, Ordering::Relaxed) {
                    diag(format!("[MAIN-STALL] recovered after {age}ms"));
                    reported = false;
                }
            }
        });
    }

    pub fn parse_kb_guard_arg() -> Option<u32> {
        let mut args = std::env::args().skip(1);
        while let Some(arg) = args.next() {
            if arg == "--kb-guard" {
                return args.next().and_then(|s| s.parse::<u32>().ok());
            }
        }
        None
    }

    unsafe extern "system" fn kb_guard_proc(code: i32, w_param: usize, l_param: isize) -> isize {
        CallNextHookEx(0, code, w_param, l_param)
    }

    pub fn run_kb_guard(parent_pid: u32) {
        // Exit immediately if parent process ends or crashes so no orphan helper remains.
        std::thread::spawn(move || unsafe {
            let hproc = OpenProcess(SYNCHRONIZE, 0, parent_pid);
            if hproc != 0 {
                let _ = WaitForSingleObject(hproc, INFINITE);
                let _ = CloseHandle(hproc);
            }
            std::process::exit(0);
        });

        unsafe {
            let hmod = GetModuleHandleW(std::ptr::null());
            let mut hook = SetWindowsHookExW(WH_KEYBOARD_LL, kb_guard_proc, hmod, 0);
            if hook == 0 {
                hook = SetWindowsHookExW(WH_KEYBOARD_LL, kb_guard_proc, 0, 0);
            }
            if hook == 0 {
                return;
            }
            let mut msg: Msg = std::mem::zeroed();
            while GetMessageW(&mut msg, 0, 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            let _ = UnhookWindowsHookEx(hook);
        }
    }

    fn spawn_kb_guard() {
        if GUARD_SPAWNED.swap(true, Ordering::SeqCst) {
            return;
        }
        let Ok(exe) = std::env::current_exe() else {
            diag("[init] kb-guard skipped: current_exe failed".to_string());
            GUARD_SPAWNED.store(false, Ordering::SeqCst);
            return;
        };
        let ppid = std::process::id().to_string();
        use std::os::windows::process::CommandExt;
        match std::process::Command::new(exe)
            .args(["--kb-guard", &ppid])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
        {
            Ok(child) => {
                diag(format!("[init] spawned kb-guard pid={} parent={ppid}", child.id()));
            }
            Err(err) => {
                diag(format!("[init] kb-guard spawn failed: {err}"));
                GUARD_SPAWNED.store(false, Ordering::SeqCst);
            }
        }
    }

    pub fn init_on_main_thread(app: &tauri::AppHandle) {
        init_logger();
        SELF_PID.store(std::process::id(), Ordering::SeqCst);
        refresh_hwnd_and_subclass(app);
        start_main_watchdog(app);

        if KEY_TX.get().is_none() {
            let (tx, rx) = mpsc::channel::<(u32, bool)>();
            if KEY_TX.set(tx).is_ok() {
                let app_clone = app.clone();
                std::thread::spawn(move || {
                    while let Ok((vk, down)) = rx.recv() {
                        if let Some(win) = app_clone
                            .get_webview_window("main")
                            .or_else(|| app_clone.webview_windows().values().next().cloned())
                        {
                            let js = format!(
                                "window.__onRemoteWinKey && window.__onRemoteWinKey({vk}, {down});"
                            );
                            let _ = win.eval(&js);
                        }
                    }
                });
            }
        }

        if !HOOK_STARTED.swap(true, Ordering::SeqCst) {
            std::thread::spawn(|| unsafe {
                let hmod = GetModuleHandleW(std::ptr::null());
                let mut hook = SetWindowsHookExW(WH_KEYBOARD_LL, low_level_kb_proc, hmod, 0);
                let e1 = GetLastError();
                if hook == 0 {
                    hook = SetWindowsHookExW(WH_KEYBOARD_LL, low_level_kb_proc, 0, 0);
                }
                let e2 = GetLastError();
                diag(format!(
                    "[init] SetWindowsHookExW hmod={hmod} hook={hook} e1={e1} e2={e2} pid={}",
                    std::process::id()
                ));
                if hook == 0 {
                    HOOK_STARTED.store(false, Ordering::SeqCst);
                    return;
                }
                // Separate-process pass-through hook ensures Windows delivers WH_KEYBOARD_LL
                // to our hook even when our WebView2 window (with Raw Input) is foreground.
                spawn_kb_guard();
                let mut msg: Msg = std::mem::zeroed();
                while GetMessageW(&mut msg, 0, 0, 0) > 0 {
                    TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
                diag("[init] hook message loop exited".to_string());
                let _ = UnhookWindowsHookEx(hook);
            });
        }
    }

    static BG_WORKER_STARTED: AtomicBool = AtomicBool::new(false);
    static BG_QUALITY_PRESET: AtomicU8 = AtomicU8::new(3); // 0=fast, 1=balanced, 2=ultra, 3=auto adaptive
    static STREAM_CFG: OnceLock<std::sync::Mutex<Option<(String, String, String)>>> = OnceLock::new();

    pub fn set_stream_quality(preset: &str) {
        let code = match preset {
            "auto" => 3u8,
            "ultra" => 2u8,
            "fast" => 0u8,
            _ => 1u8,
        };
        BG_QUALITY_PRESET.store(code, Ordering::Relaxed);
        diag(format!("[cmd] set_stream_quality preset={preset} code={code}"));
    }

    fn normalize_ws_url(raw: &str) -> String {
        let trimmed = raw.trim().trim_end_matches('/');
        let base = if trimmed.starts_with("wss://") || trimmed.starts_with("ws://") {
            trimmed.to_string()
        } else if let Some(rest) = trimmed.strip_prefix("https://") {
            format!("wss://{rest}")
        } else if let Some(rest) = trimmed.strip_prefix("http://") {
            format!("ws://{rest}")
        } else {
            format!("wss://{trimmed}")
        };
        if base.ends_with("/ws") {
            base
        } else {
            format!("{base}/ws")
        }
    }

    fn start_bg_stream_worker() {
        if BG_WORKER_STARTED.swap(true, Ordering::SeqCst) {
            return;
        }
        std::thread::spawn(|| {
            let mut ws_opt: Option<tungstenite::WebSocket<tungstenite::stream::MaybeTlsStream<std::net::TcpStream>>> = None;
            let mut last_ws_url = String::new();
            let mut last_hb = std::time::Instant::now();
            let mut last_jpeg = String::new();
            let mut seq: u64 = 100_000;
            let mut bg_sent_count: u64 = 0;
            let mut fg_since: Option<std::time::Instant> = None;
            let mut auto_tier: u8 = 2; // 0=(1600,q78,4:4:4), 1=(1920,q80,4:4:4), 2=(1920,q88,4:4:4)
            let mut auto_good_streak: u8 = 0;
            let mut auto_slow_streak: u8 = 0;

            loop {
                let sharing = SHARING_ACTIVE.load(Ordering::Relaxed);
                let hwnd = MAIN_HWND.load(Ordering::Relaxed);
                let iconic = hwnd != 0 && unsafe { IsIconic(hwnd) != 0 };
                let is_fg = IS_FOREGROUND.load(Ordering::Relaxed);
                let stalled = MAIN_STALLED.load(Ordering::Relaxed);
                let bg_needed = sharing && (iconic || !is_fg || stalled);

                if !bg_needed {
                    if let Some(since) = fg_since {
                        if !sharing || since.elapsed() >= std::time::Duration::from_millis(3000) {
                            if let Some(mut ws) = ws_opt.take() {
                                diag(format!("[bg] Host foreground — closing Rust background stream socket (sent={bg_sent_count})"));
                                let _ = ws.close(None);
                            }
                            last_jpeg.clear();
                            bg_sent_count = 0;
                            fg_since = None;
                        }
                    } else if ws_opt.is_some() {
                        if !sharing {
                            if let Some(mut ws) = ws_opt.take() {
                                diag(format!("[bg] Sharing stopped — closing Rust background stream socket (sent={bg_sent_count})"));
                                let _ = ws.close(None);
                            }
                            last_jpeg.clear();
                            bg_sent_count = 0;
                        } else {
                            fg_since = Some(std::time::Instant::now());
                        }
                    }
                    std::thread::sleep(std::time::Duration::from_millis(160));
                    continue;
                }
                fg_since = None;

                let cfg = STREAM_CFG
                    .get()
                    .and_then(|m| m.lock().ok())
                    .and_then(|g| g.clone());
                let Some((relay_url, from_id, to_id)) = cfg else {
                    std::thread::sleep(std::time::Duration::from_millis(200));
                    continue;
                };
                if relay_url.is_empty() || from_id.is_empty() || to_id.is_empty() {
                    std::thread::sleep(std::time::Duration::from_millis(200));
                    continue;
                }

                let ws_url = normalize_ws_url(&relay_url);
                if ws_opt.is_none() || last_ws_url != ws_url {
                    if let Some(mut old) = ws_opt.take() {
                        let _ = old.close(None);
                    }
                    match tungstenite::connect(ws_url.as_str()) {
                        Ok((ws, _)) => {
                            let _ = match ws.get_ref() {
                                tungstenite::stream::MaybeTlsStream::Plain(s) => s.set_nodelay(true),
                                tungstenite::stream::MaybeTlsStream::NativeTls(s) => {
                                    s.get_ref().set_nodelay(true)
                                }
                                _ => Ok(()),
                            };
                            diag(format!("[bg] Connected Rust background stream to {ws_url} (to={to_id}, iconic={iconic}, is_fg={is_fg})"));
                            last_ws_url = ws_url;
                            ws_opt = Some(ws);
                            last_hb = std::time::Instant::now();
                        }
                        Err(err) => {
                            diag(format!("[bg] Connect failed: {err}"));
                            std::thread::sleep(std::time::Duration::from_millis(1000));
                            continue;
                        }
                    }
                }

                let started = std::time::Instant::now();
                let mut sent_ok = true;

                if last_hb.elapsed() >= std::time::Duration::from_millis(1500) {
                    if let Some(ws) = ws_opt.as_mut() {
                        let hb = serde_json::json!({
                            "type": "RelayData",
                            "from_id": from_id,
                            "to_id": to_id,
                            "ciphertext_hex": "{\"kind\":\"heartbeat\"}"
                        })
                        .to_string();
                        if let Err(err) = ws.send(tungstenite::Message::Text(hb)) {
                            diag(format!("[bg] Heartbeat send failed: {err}"));
                            sent_ok = false;
                        } else {
                            last_hb = std::time::Instant::now();
                        }
                    }
                }

                if sent_ok {
                    match crate::capture_primary_screen_locked() {
                        Ok(frame) => {
                            let preset = BG_QUALITY_PRESET.load(Ordering::Relaxed);
                            let candidates: &[(u32, u8, bool)] = match preset {
                                2 => &[(1920, 90, true), (1600, 80, true), (1440, 78, true), (1280, 72, false)],
                                0 => &[(1600, 80, true), (1440, 78, true), (1280, 72, false)],
                                3 => match auto_tier {
                                    0 => &[(1600, 78, true), (1440, 78, true), (1280, 72, false)],
                                    1 => &[(1920, 80, true), (1600, 78, true), (1440, 78, true), (1280, 72, false)],
                                    _ => &[(1920, 88, true), (1600, 80, true), (1440, 78, true), (1280, 72, false)],
                                },
                                _ => &[(1920, 86, true), (1600, 78, true), (1440, 78, true), (1280, 72, false)],
                            };
                            const MAX_RELAY_OUTER_BYTES: usize = 900_000;
                            let enc_started = std::time::Instant::now();
                            let mut chosen: Option<(u32, u32, u8, bool, String, String)> = None;
                            let mut last_err: Option<String> = None;
                            let next_seq = seq + 1;

                            for &(req_w, req_q, req_sharp) in candidates {
                                match crate::encode_frame_jpeg(&frame, req_w, req_q, req_sharp) {
                                    Ok((w, h, jpg)) => {
                                        let b64 = crate::encode_base64(&jpg);
                                        if b64 == last_jpeg {
                                            chosen = None;
                                            last_err = None;
                                            break;
                                        }
                                        let inner = serde_json::json!({
                                            "kind": "frame",
                                            "seq": next_seq,
                                            "w": w,
                                            "h": h,
                                            "jpeg": b64,
                                        })
                                        .to_string();
                                        let outer = serde_json::json!({
                                            "type": "RelayData",
                                            "from_id": from_id,
                                            "to_id": to_id,
                                            "ciphertext_hex": inner,
                                        })
                                        .to_string();
                                        let fits = outer.len() <= MAX_RELAY_OUTER_BYTES;
                                        chosen = Some((w, h, req_q, req_sharp, b64, outer));
                                        if fits {
                                            break;
                                        }
                                    }
                                    Err(err) => {
                                        last_err = Some(err);
                                        break;
                                    }
                                }
                            }

                            if let Some(err) = last_err {
                                diag(format!("[bg] JPEG encode error: {err}"));
                            } else if let Some((w, h, used_q, used_sharp, b64, outer)) = chosen {
                                let enc_ms = enc_started.elapsed().as_millis();
                                let kb = (b64.len() / 1024).max(1);
                                if let Some(ws) = ws_opt.as_mut() {
                                    let send_started = std::time::Instant::now();
                                    if let Err(err) = ws.send(tungstenite::Message::Text(outer)) {
                                        diag(format!("[bg] Frame send failed: {err}"));
                                        sent_ok = false;
                                        auto_tier = auto_tier.saturating_sub(1);
                                        auto_good_streak = 0;
                                    } else {
                                        let send_ms = send_started.elapsed().as_millis();
                                        if send_ms > 450 {
                                            auto_slow_streak = auto_slow_streak.saturating_add(1);
                                            auto_good_streak = 0;
                                            if auto_slow_streak >= 2 && auto_tier > 0 {
                                                auto_tier -= 1;
                                                auto_slow_streak = 0;
                                            }
                                        } else if send_ms < 220 {
                                            auto_slow_streak = 0;
                                            auto_good_streak = auto_good_streak.saturating_add(1);
                                            if auto_good_streak >= 6 && auto_tier < 2 {
                                                auto_tier += 1;
                                                auto_good_streak = 0;
                                            }
                                        }
                                        seq = next_seq;
                                        last_jpeg = b64;
                                        bg_sent_count += 1;
                                        if bg_sent_count == 1 || bg_sent_count % 10 == 0 {
                                            diag(format!(
                                                "[bg] sent frame #{bg_sent_count} seq={seq} {w}x{h} {kb}KB q={used_q} 4:4:4={used_sharp} enc={enc_ms}ms send={send_ms}ms tier={auto_tier} iconic={iconic} is_fg={is_fg}"
                                            ));
                                        }
                                    }
                                }
                            }
                        }
                        Err(err) => {
                            diag(format!("[bg] capture_primary_screen error: {err}"));
                        }
                    }
                }

                if !sent_ok {
                    ws_opt = None;
                    std::thread::sleep(std::time::Duration::from_millis(400));
                    continue;
                }

                let elapsed = started.elapsed();
                let target = std::time::Duration::from_millis(180);
                if elapsed < target {
                    std::thread::sleep(target - elapsed);
                }
            }
        });
    }

    pub fn set_enabled(app: &tauri::AppHandle, enabled: bool) {
        init_logger();
        if !HOOK_STARTED.load(Ordering::Relaxed)
            || !SUBCLASS_STARTED.load(Ordering::Relaxed)
            || MAIN_HWND.load(Ordering::Relaxed) == 0
        {
            let app_clone = app.clone();
            let _ = app.run_on_main_thread(move || {
                init_on_main_thread(&app_clone);
            });
        }
        CAPTURE_ENABLED.store(enabled, Ordering::SeqCst);
        let fg = unsafe { GetForegroundWindow() };
        let mut fg_pid: u32 = 0;
        if fg != 0 {
            unsafe {
                let _ = GetWindowThreadProcessId(fg, &mut fg_pid);
            }
        }
        diag(format!(
            "[cmd] set_capture_win_key enabled={enabled} fg={fg} fg_pid={fg_pid} self_pid={} target={} is_fg={} hook_calls={}",
            SELF_PID.load(Ordering::Relaxed),
            MAIN_HWND.load(Ordering::Relaxed),
            IS_FOREGROUND.load(Ordering::Relaxed),
            HOOK_CALL_COUNT.load(Ordering::Relaxed),
        ));
    }

    pub fn set_sharing_active(
        app: &tauri::AppHandle,
        active: bool,
        relay_url: Option<String>,
        from_id: Option<String>,
        to_id: Option<String>,
    ) {
        init_logger();
        let lock = STREAM_CFG.get_or_init(|| std::sync::Mutex::new(None));
        if let Ok(mut g) = lock.lock() {
            if active {
                if let (Some(r), Some(f), Some(t)) = (relay_url, from_id, to_id) {
                    diag(format!("[cmd] set_sharing_active active=true relay={r} from={f} to={t}"));
                    *g = Some((r, f, t));
                } else {
                    diag("[cmd] set_sharing_active active=true MISSING relay/from/to!".to_string());
                }
            } else {
                diag("[cmd] set_sharing_active active=false".to_string());
                *g = None;
            }
        }
        SHARING_ACTIVE.store(active, Ordering::SeqCst);
        start_bg_stream_worker();
        if !HOOK_STARTED.load(Ordering::Relaxed)
            || !SUBCLASS_STARTED.load(Ordering::Relaxed)
            || MAIN_HWND.load(Ordering::Relaxed) == 0
        {
            let app_clone = app.clone();
            let _ = app.run_on_main_thread(move || {
                init_on_main_thread(&app_clone);
            });
        }
    }
}

#[tauri::command]
async fn set_capture_win_key(app: tauri::AppHandle, enabled: bool) {
    #[cfg(windows)]
    win_key_hook::set_enabled(&app, enabled);
    #[cfg(not(windows))]
    let _ = (app, enabled);
}

#[tauri::command]
async fn set_stream_quality(quality: String) {
    #[cfg(windows)]
    win_key_hook::set_stream_quality(&quality);
    #[cfg(not(windows))]
    let _ = quality;
}

#[tauri::command]
async fn set_sharing_active(
    app: tauri::AppHandle,
    active: bool,
    relay_url: Option<String>,
    from_id: Option<String>,
    to_id: Option<String>,
) {
    #[cfg(windows)]
    win_key_hook::set_sharing_active(&app, active, relay_url, from_id, to_id);
    #[cfg(not(windows))]
    let _ = (app, active, relay_url, from_id, to_id);
}

#[tauri::command]
async fn append_diag_log(line: String) {
    log_line(line);
}

#[tauri::command]
fn read_diag_log(max_lines: Option<u32>) -> Result<String, String> {
    #[cfg(windows)]
    {
        let path = win_key_hook::log_path();
        if !path.exists() {
            return Ok("No log entries yet.".to_string());
        }
        let content = std::fs::read_to_string(&path).map_err(|e| format!("Read error: {e}"))?;
        let limit = max_lines.unwrap_or(250) as usize;
        let lines: Vec<&str> = content.lines().collect();
        let start = lines.len().saturating_sub(limit);
        Ok(lines[start..].join("\n"))
    }
    #[cfg(not(windows))]
    {
        let _ = max_lines;
        Ok("Logs are only stored on Windows.".to_string())
    }
}

#[tauri::command]
fn clear_diag_log() -> Result<(), String> {
    #[cfg(windows)]
    {
        let path = win_key_hook::log_path();
        std::fs::write(
            &path,
            format!(
                "=== CLEARED v{} pid={} ===\n",
                env!("CARGO_PKG_VERSION"),
                std::process::id()
            ),
        )
        .map_err(|e| format!("Clear error: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn get_diag_log_path() -> String {
    #[cfg(windows)]
    {
        win_key_hook::log_path().to_string_lossy().to_string()
    }
    #[cfg(not(windows))]
    {
        String::new()
    }
}

#[tauri::command]
fn set_window_theme(app: tauri::AppHandle, dark: bool) {
    use tauri::Manager;
    if let Some(win) = app
        .get_webview_window("main")
        .or_else(|| app.webview_windows().values().next().cloned())
    {
        let theme = if dark {
            tauri::Theme::Dark
        } else {
            tauri::Theme::Light
        };
        let _ = win.set_theme(Some(theme));
    }
}

#[tauri::command]
async fn install_windows_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    download_windows_update(url).await?;
    launch_windows_update(app)
}

fn main() {
    #[cfg(windows)]
    {
        if let Some(ppid) = win_key_hook::parse_kb_guard_arg() {
            win_key_hook::run_kb_guard(ppid);
            return;
        }
        let extra = "--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion";
        let merged = match std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS") {
            Ok(prev) if !prev.trim().is_empty() => format!("{prev} {extra}"),
            _ => extra.to_string(),
        };
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", merged);

        // Opt out of Windows 11 Efficiency Mode (EcoQoS) so background/minimized capture stays fast
        #[repr(C)]
        struct ProcessPowerThrottlingState {
            version: u32,
            control_mask: u32,
            state_mask: u32,
        }
        #[link(name = "kernel32")]
        extern "system" {
            fn GetCurrentProcess() -> isize;
            fn SetProcessInformation(
                h_process: isize,
                process_information_class: u32,
                process_information: *const ProcessPowerThrottlingState,
                process_information_size: u32,
            ) -> i32;
        }
        unsafe {
            let state = ProcessPowerThrottlingState {
                version: 1,
                control_mask: 1,
                state_mask: 0,
            };
            let _ = SetProcessInformation(
                GetCurrentProcess(),
                4, // ProcessPowerThrottling
                &state,
                std::mem::size_of::<ProcessPowerThrottlingState>() as u32,
            );
        }
    }

    tauri::Builder::default()
        .setup(|app| {
            #[cfg(windows)]
            win_key_hook::init_on_main_thread(app.handle());
            #[cfg(not(windows))]
            let _ = app;
            let _ = ensure_frame_server();
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_local_device_info,
            lock_local_device,
            get_frame_server_info,
            capture_screen_jpeg,
            inject_remote_input,
            get_app_version,
            get_device_name,
            download_windows_update,
            launch_windows_update,
            install_windows_update,
            set_capture_win_key,
            set_stream_quality,
            set_sharing_active,
            set_window_theme,
            append_diag_log,
            read_diag_log,
            clear_diag_log,
            get_diag_log_path
        ])
        .run(tauri::generate_context!())
        .expect("error while running IntekDesk desktop app");
}
