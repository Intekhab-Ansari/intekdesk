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

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_local_device_info,
            lock_local_device
        ])
        .run(tauri::generate_context!())
        .expect("error while running IntekDesk desktop app");
}
