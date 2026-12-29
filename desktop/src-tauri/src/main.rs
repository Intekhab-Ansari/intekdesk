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
async fn install_windows_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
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

    let script = format!(
        "Start-Sleep -Seconds 1; Get-Process intekdesk-desktop-app -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep -Milliseconds 400; Start-Process -FilePath '{}' -ArgumentList '/S' -Wait; $exe = Join-Path $env:LOCALAPPDATA 'IntekDesk\\intekdesk-desktop-app.exe'; if (Test-Path $exe) {{ Start-Process -FilePath $exe }}",
        temp_installer.to_string_lossy().replace('\'', "''")
    );

    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        const DETACHED_PROCESS: u32 = 0x00000008;
        std::process::Command::new("powershell.exe")
            .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &script])
            .creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS)
            .spawn()
            .map_err(|e| format!("Failed to launch installer: {e}"))?;
    }

    app.exit(0);
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_local_device_info,
            lock_local_device,
            get_app_version,
            install_windows_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running IntekDesk desktop app");
}
