# IntekDesk Tauri v2 Desktop Wrapper

This directory holds the **Tauri v2** configuration (`tauri.conf.json`) that wraps the `desktop/` React UI around our **`intekdesk-core`** Rust engine to build signed native installers (`.exe` / `.msi` / `.dmg` / `.AppImage` / `.deb`).

## Security
- Strict Content Security Policy (CSP) allowing only local app assets and `https://intekdesk.vercel.app` (for `/version.json` update checks).
- Identifier: `com.intekct.intekdesk`

## Next Build Step
Once you install the Tauri CLI (`cargo install tauri-cli`), run inside `desktop/`:
```powershell
cargo tauri build
```
