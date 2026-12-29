#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use intekdesk_core::{lock_workstation, primary_screen_size, DeviceIdentity};
use serde::Serialize;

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

#[tauri::command]
fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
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

#[tauri::command]
async fn install_windows_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    download_windows_update(url).await?;
    launch_windows_update(app)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_local_device_info,
            lock_local_device,
            get_app_version,
            download_windows_update,
            launch_windows_update,
            install_windows_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running IntekDesk desktop app");
}
