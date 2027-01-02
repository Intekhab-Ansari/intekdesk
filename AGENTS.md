# IntekDesk Engineering Rules & Verified Lessons

Read this before modifying Windows capture, windowing, keyboard hooks, remote input, relay signaling, or releasing updates. Every rule below came from live diagnostic logs and reproductions — do not re-introduce removed workarounds.

## Core Debugging Rule
- **Inspect real logs and reproduce first; never guess.** Read `%TEMP%\intekdesk_win_diag.log` (also viewable in-app under **Connection Settings → Error & Diagnostic Logs**) and check exact timestamps, `hwnd`, `pid`, `hook_calls`, `last_vk`, `[sub]`, `[bg]`, `[frame-http]`, `[input]`, and `[MAIN-STALL]` entries before changing code.

## Windows Desktop (`desktop/src-tauri/src/main.rs`)

1. **Physical `Win` key requires the `--kb-guard` helper process (`v0.2.96`).**
   - **Root cause:** Windows skips delivering `WH_KEYBOARD_LL` events to a foreground process that has `RegisterRawInputDevices(..., RIDEV_INPUTSINK, ...)` (used by Chromium/WebView2). Installing a second hook in the **same** process still fails (`h1=0, h2=0`).
   - **Required fix:** Keep the `--kb-guard <parent_pid>` early-exit path at the very top of `main()` (before Tauri/WebView2/RawInput init). It installs a minimal pass-through `WH_KEYBOARD_LL` (`CallNextHookEx`), is spawned with `CREATE_NO_WINDOW` right after `low_level_kb_proc` installs (LIFO chain order), and waits on `OpenProcess(SYNCHRONIZE, 0, parent_pid)` + `WaitForSingleObject` so it exits immediately when the parent closes.
   - **Testing note:** `SendInput` / `keybd_event` sets `LLKHF_INJECTED` (`inj=true`), which `low_level_kb_proc` intentionally skips blocking. Confirm physical `Win` behavior via real hardware keypress logs (`inj=false`, `is_id=true`, `block=true`, `__onRemoteWinKey kc=91`).

2. **Bypass `DefWindowProcW(WM_NCLBUTTONDOWN)` for `_`, `□`, and `×` (`v0.2.95`).**
   - **Root cause:** `DefWindowProcW` for `WM_NCLBUTTONDOWN` on `HTMINBUTTON (8)` / `HTMAXBUTTON (9)` entered Windows' synchronous non-client tracking loop and froze the main thread for 6.9s–29.2s (`v0.2.93`) and 12.4s (`v0.2.94`, `[1605203]`) without ever emitting `WM_SYSCOMMAND`.
   - **Required fix:** In `subclass_proc`, intercept `WM_NCLBUTTONDOWN` for `HTMINBUTTON (8)`, `HTMAXBUTTON (9)`, and `HTCLOSE (20)`: call `ReleaseCapture()`, post `WM_SYSCOMMAND` (`SC_MINIMIZE`, `SC_RESTORE`/`SC_MAXIMIZE`, `SC_CLOSE`) via `PostMessageW`, and return `0` immediately. Return `0` on `WM_NCLBUTTONDBLCLK` for `8`/`9`/`20`. Do not intercept `HTCAPTION (2)` (dragging) or `WM_NCHITTEST` (Snap Layouts hover).

3. **Keep `inject_remote_input` strictly FIFO on one dedicated worker thread (`v0.2.95`).**
   - **Root cause:** Parallel `spawn_blocking` calls allowed `mouse_up` / `mouse_move` to overtake `mouse_down`, leaving the remote mouse button stuck down on `_` and blocking even `Start` / taskbar / `Win Key`.
   - **Required fix:** Keep `INPUT_TX: OnceLock<Mutex<mpsc::Sender<QueuedInput>>>` (`mpsc::Sender` is `!Sync`, so keep the `Mutex`). Never dispatch input events onto parallel blocking pool threads.

4. **Do NOT send high-frequency screen frames over Tauri IPC or `tauri::ipc::Channel` (`v0.2.94`).**
   - **Root cause:** In `wry-0.58.2`, custom-protocol IPC responses marshal back onto the Win32 main thread (`PostMessageW(*EXEC_MSG_ID)` → `args.SetResponse()` → `deferral.Complete()` → `RedrawWindow(RDW_INTERNALPAINT)`). Large `tauri::ipc::Channel` payloads also hit `webview.eval()` + `FETCH_CHANNEL_DATA_COMMAND` on the same path.
   - **Required fix:** Keep the token-authenticated localhost loopback HTTP server (`127.0.0.1:0`, `GET /frame?t=...&max_width=...&quality=...`, CORS + `Access-Control-Allow-Private-Network: true`, `Connection: close`), keep `http://127.0.0.1:*` in `desktop/src-tauri/tauri.conf.json` `connect-src`, and guard `capture_primary_screen()` with `CAPTURE_LOCK` so foreground HTTP capture and `bg_stream_worker` cannot collide on GDI.

5. **Keep background/minimized streaming in pure Rust (`v0.2.87`–`v0.2.98`).**
   - Keep `bg_stream_worker` (`tungstenite`, `TCP_NODELAY`, preset-driven `BG_QUALITY_PRESET` defaulting to `auto` adaptive `1920/q88 4:4:4` → `1920/q80 4:4:4` → `1600/q78 4:4:4`, `900 KB` relay payload ceiling, `180ms` loop, `3000ms` foreground close grace `fg_since`) active whenever `sharing && (iconic || !is_fg || stalled)`.
   - Keep `start_main_watchdog` (`[MAIN-STALL]` after `2200ms` unresponsive).
   - Keep `capture_screen_jpeg`, `get_frame_server_info`, `inject_remote_input`, `set_capture_win_key`, `set_stream_quality`, `set_sharing_active`, and `append_diag_log` as `async fn` so IPC never blocks the main thread. Do not call `app.run_on_main_thread(init_on_main_thread)` repeatedly once `HOOK_STARTED && SUBCLASS_STARTED && MAIN_HWND != 0`.
   - Note: `wry-0.58.2` uses subclass IDs `WM_USER + 0x64` and `WM_USER + 0x66`; keep our subclass ID (`1`) distinct.

6. **Adaptive Quality, Binary P2P, & Real Controls (`v0.2.97`–`v0.2.100`).**
   - Keep interleaved `SamplingFactor::R_4_4_4` in `encode_frame_jpeg` (`main.rs`) and `png 0.18` RGB lossless settle frames (`encode_frame_png`, `/frame_bin`).
   - Keep `dc.bufferedAmount` threshold at `1.5 MB` (JSON) / `2 MB` (`IDF1` binary) and `ws.bufferedAmount` at `1 MB` — lowering back to `128 KB` breaks 1080p frames and triggers false congestion clamps.
   - Keep `IDF1` binary framing negotiated via `device_info` `caps: { bin, png }` with automatic JSON fallback for older peers / relay WS / Android.
   - Keep `Auto` quality floor (`1600/q78/4:4:4` on P2P, `1440/q78/4:4:4` emergency on relay) so text always stays legible on slow internet.
   - Do not re-add fake/unwired UI toggles (`Hide Screen` / Privacy Curtain, `Audio`, `Clipboard Sync`, `File Transfer`, `Auto-Lock`). Keep `permissions.controlInput` enforced on the Host via `__intekdeskHostAllowControl`, `force_refresh`, and `lock_pc` (`lock_local_device`).

7. **UI / Session Lifecycle (`SessionOverlay.tsx`, `useRelayClient.ts`, `server-cf/src/index.ts`).**
   - Keep `set_window_theme(dark)` dark during active sessions so Windows `_ □ ×` buttons stay legible.
   - Release stuck mouse buttons (`activeButtonsRef`) on `onPointerCancel`, `onLostPointerCapture`, `blur`, and `visibilitychange`.
   - Both viewer and host send `stream_stopped` over P2P + relay WS + `SessionEnd` so ending from either side immediately stops the remote timer and shows **Screen Sharing Ended**.
   - Cloudflare Worker (`server-cf/src/index.ts`) must respond `Pong` to `Ping` (prevents ~73s idle `WS closed code=1006`) and must **not** emit `SessionEnd` on `webSocketClose` / `webSocketError`.

## Abandoned Approaches — Do Not Retry
- `SetWindowPos(-32000, -32000)` off-screen minimize (froze WebView2).
- `WS_EX_LAYERED` + `LWA_ALPHA=1` minimize (stalled DirectComposition).
- `2x2` behind-taskbar or `260x64` above-taskbar `soft_minimize` hacks (replaced by native minimize + `bg_stream_worker`).
- `invoke('capture_screen_jpeg')` or `tauri::ipc::Channel` as the primary frame loop (floods main thread via `wry`).
- A second `WH_KEYBOARD_LL` hook inside the **same** process (still fails under `RIDEV_INPUTSINK`).
- Dispatching `inject_remote_input` across parallel `spawn_blocking` threads (causes `mouse_up`-before-`mouse_down` races).

## Release & Windows Build Rules
- Keep version numbers in sync across all 6 files:
  - `desktop/src/config/appMeta.ts`
  - `desktop/src-tauri/Cargo.toml`
  - `desktop/src-tauri/tauri.conf.json`
  - `android/app/build.gradle.kts` (`versionCode` + `versionName`)
  - `website/public/version.json`
  - `website/src/data/downloads.ts`
- **Shell is Windows PowerShell 5.1:** do not use `&&`/`||` or `rg` (use `;`, check `$LASTEXITCODE`, and use `Select-String`).
- **`&` in workspace path (`Business&Portfolio`) breaks `.cmd` shims (`npm`, `npx`):** invoke JS entrypoints directly:
  - `node node_modules/typescript/bin/tsc -b; if ($LASTEXITCODE -eq 0) { node node_modules/vite/bin/vite.js build }`
  - `node node_modules/wrangler/bin/wrangler.js deploy` (inside `server-cf/`)
- **Local Rust linking fails** with MinGW `ld.exe` because of the space in the user profile path; double-check Rust types, `Send`/`Sync`, and `#[cfg(windows)]` / `#[cfg(not(windows))]` before pushing, and let GitHub Actions MSVC (`.github/workflows/release.yml`) build the Windows installer.
- **Git pushes:** use `git -c http.sslBackend=openssl push origin main <tag>` if schannel fails. Leave unrelated pre-existing `desktop/src-tauri/Cargo.lock` diffs unstaged unless intentionally updating dependencies.
