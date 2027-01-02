# Changelog

All notable changes to **IntekDesk** are documented in this file.

## [v0.2.103] - 2027-01-02

### Changed & Improved
- **Android Play Protect friction reduction (`AndroidManifest.xml`, `MainActivity.kt`):** Removed `android.permission.REQUEST_INSTALL_PACKAGES`, unused `FileProvider` manifest provider, and `res/xml/file_paths.xml`. In-app update buttons now open the official release APK link cleanly in the browser (`Intent.ACTION_VIEW`) instead of self-installing via `PackageInstaller`.
- **Android install guide (`website/src/components/Downloads.tsx`):** Added collapsible, scannable Play Protect install steps right inside the Android download card (More details → Install anyway, temporary Play Protect Scan apps toggle, `adb install` PC shortcut, and Android 13+ Allow restricted settings).

## [v0.2.102] - 2027-01-02

### Polished
- **Eye-catching `Explore IntekCT Tools` spotlight card (`desktop/src/App.tsx`):** Upgraded both the desktop sidebar and narrow-window promo cards from flat gray links to a vibrant navy-to-royal gradient card with glowing corner orbs, specular top sheen, pulsing `More Apps` pill, category chips (`Security`, `AI Chat`, `Utilities`), and a high-contrast `Browse All Tools →` CTA button in both Light & Dark mode.

## [v0.2.101] - 2027-01-02

### Added & Fixed
- **Explore IntekCT Tools URL fix (`desktop/src/App.tsx`, `android/.../MainActivity.kt`):** Pointed all **Explore IntekCT Tools** / **Explore More Tools** buttons to `https://intekcttechnology.vercel.app/tools`.
- **Website ecosystem section (`website/src/components/IntekCTTools.tsx`):** Added a dark-glass **Explore IntekCT Tools** section (`#tools`) featuring IntekDesk, Intek Security, category pills (`Support & Helpdesk`, `Mobile & Security`, `AI & Messaging`, `File Sharing & Utilities`), navbar `Tools` link, footer link, and updated Organization JSON-LD.

## [v0.2.100] - 2027-01-02

### Polished
- **Liquid-glass Dynamic Island session bar (`index.css`, `SessionOverlay.tsx`):**
  - Added subtle top specular sheen, deep ambient elevation glow, and crisp glass border (`.hud-island`, `.hud-popover`, `.hud-keycap`).
  - Added circular gradient peer avatar badge with glowing corner status dot and shortened device label (`Designer`, full name on hover).
  - Grouped clock, live FPS/resolution/lossless dot, and `P2P`/`Relay` badge inside one unified telemetry capsule.
  - Wrapped interactive tools inside a compact segmented glass pill with glowing sapphire `Control` / amber `View Only` states, sleek icon-only `Shot`/`Fit`/`Fullscreen` buttons, tactile press feedback, dynamic active quality label (`Auto`/`Ultra`/`1080p`/`Smooth`), and a top-lit glossy crimson `End` button.
  - Upgraded the collapsed island pill and anchored `Actions` / `Quality` popovers with matching glass sheen and elevated keycap badges.

## [v0.2.99] - 2027-01-02

### Changed & Added
- **Redesigned floating glass control dock (`SessionOverlay.tsx`):** Sleek single-line frosted glass bar grouped into Session Telemetry, Real Controls, and Collapse/End, with anchored popovers instead of floating corner drawers.
- **Removed placeholder/unwired options:** Removed non-functional `Hide Screen` (Privacy Curtain), `Audio`, `View Screen`, `Clipboard Sync`, `E2EE File Transfer`, and `Auto-Lock on Disconnect` toggles from the session HUD, Host card, and Settings panel.
- **Added real working controls:**
  - Interactive **`Control` / `View Only`** pill (now also enforced on the Host PC via `__intekdeskHostAllowControl` so pausing control genuinely blocks remote input!).
  - **`Actions` shortcuts menu:** `Win`, `Alt + Tab`, `Task Manager` (`Ctrl + Shift + Esc`), `Show Desktop` (`Win + D`), **`Refresh Crisp Frame`** (`force_refresh`), and **`Lock Remote PC`** (`lock_pc` → native `lock_local_device`).
  - **`Shot` button:** One-click lossless PNG screenshot download of the live remote screen with `Saved` confirmation.
  - **`Quality` popover:** `Auto` / `Ultra HD` / `1080p` / `Smooth` selector, control toggle, and live read-only Resolution / Codec / Connection / Time telemetry.

## [v0.2.98] - 2027-01-02

### Added & Improved
- **Adaptive Quality (`Auto` default, hard sharpness floor):** Automatically adjusts resolution, JPEG quality, and frame pacing based on real smoothed RTT, P2P/relay transport, and buffer backpressure (`2560/q94/4:4:4` → `1920/q90/4:4:4` → `1920/q82/4:4:4` → floor `1600/q78/4:4:4`, or `1440/q78/4:4:4` emergency on relay). Steps down immediately on congestion and steps up smoothly with hysteresis; always keeps `4:4:4` chroma so text never turns muddy.
- **Auto Lossless PNG Settle Frame:** Adds `encode_frame_png` (`png 0.18` / `fdeflate`, RGB) and sends one lossless PNG frame `420 ms` after motion stops on P2P Direct so static text is pixel-for-pixel sharp with zero JPEG ringing (`1080p · Lossless` HUD badge).
- **Raw Binary P2P Transport (`IDF1`):** Adds `/frame_bin` loopback endpoint and 16-byte-header raw binary WebRTC DataChannel framing (`ArrayBuffer` → `Blob` → `createImageBitmap`, zero base64 / `atob()` overhead) with automatic capability negotiation (`caps: { bin, png }`) and full legacy JSON fallback for older peers/relay/Android.
- **Full-Bleed Windowed Viewport:** Removes the dead `pt-14` black top strip in windowed mode and enables the collapsible `Tools` pill outside fullscreen for sharper, larger pixels.

## [v0.2.97] - 2027-01-02

### Improved
- **Crisp native 1080p `4:4:4` screen streaming (`desktop/src-tauri/src/main.rs`, `desktop/src/components/SessionOverlay.tsx`, `desktop/src/hooks/useRelayClient.ts`):**
  - Switched both foreground (`/frame` & fallback IPC) and background (`bg_stream_worker`) JPEG encoding to shared `encode_frame_jpeg` using interleaved `SamplingFactor::R_4_4_4` (eliminating `4:2:0` chroma blur on colored IDE/UI text).
  - Upgraded `bg_stream_worker` from hardcoded `1280px / q68 / 4:2:0 / 220ms` to preset-driven native `1920px / q84–q88 / 4:4:4 / 180ms` with automatic relay safety step-down if serialized payload exceeds `900 KB` (live-tested against Cloudflare Worker relay with incompressible random base64 up to `900 KB`).
  - Raised `dc.bufferedAmount` backpressure threshold from `128 KB` (smaller than a single crisp frame!) to `1.5 MB` and `ws.bufferedAmount` from `256 KB` to `1 MB`, preventing false congestion downgrades to `1440px / q74`.
  - Defaulted `balanced` preset to native `1920 / q88 / 4:4:4` (`ultra`: `2560 / q92 / 4:4:4`, `fast`: `1600 / q80 / 4:2:0`), persisted in `localStorage` and synced to Rust via `set_stream_quality`.
  - Enabled `imageSmoothingQuality = 'high'` on the viewer `<canvas>` and updated the HUD pill to display the actual resolution tier (`QHD` / `1080p` / `900p` / `720p`) with exact pixel dimensions on hover.

## [v0.2.96] - 2027-01-02

### Fixed
- **Physical `Win` key capture on Windows (`desktop/src-tauri/src/main.rs`):** Spawns a lightweight `--kb-guard <parent_pid>` helper process (early-exits before Tauri/WebView2/RawInput init, pass-through `WH_KEYBOARD_LL`, auto-exits when parent dies) to bypass the Windows `RIDEV_INPUTSINK` + same-process `WH_KEYBOARD_LL` skip quirk. Verified live (`3/3` physical `Win` keypresses blocked locally and forwarded via `__onRemoteWinKey kc=91`, zero `[MAIN-STALL]`).

## [v0.2.95] - 2027-01-02

### Fixed
- **Minimize/maximize freeze (`desktop/src-tauri/src/main.rs`):** Intercepts `WM_NCLBUTTONDOWN` for `_` (`HTMINBUTTON`), `□` (`HTMAXBUTTON`), and `×` (`HTCLOSE`) in `subclass_proc`, calls `ReleaseCapture()`, posts `WM_SYSCOMMAND` via `PostMessageW`, and returns `0` immediately — bypassing `DefWindowProcW`'s modal caption-button tracking hang (and ignores `WM_NCLBUTTONDBLCLK` on `8`/`9`/`20`).
- **Stuck remote mouse buttons (`desktop/src-tauri/src/main.rs`):** Serializes `inject_remote_input` on a single dedicated FIFO `mpsc::channel` worker thread (`OnceLock<Mutex<Sender>>`) so `mouse_up` / `mouse_move` can never overtake `mouse_down`.

## [v0.2.94] - 2027-01-02

### Changed
- Replaced per-frame `capture_screen_jpeg` Tauri IPC with a token-authenticated localhost loopback HTTP server (`127.0.0.1:0`, `GET /frame`) to keep 200–400 KB frame traffic off `wry`'s main-thread `WebResourceRequested` / `EXEC_MSG_ID` / `RedrawWindow` path, guarded by `CAPTURE_LOCK`. Added `http://127.0.0.1:*` to CSP `connect-src` and non-blocking `WM_NCLBUTTONDOWN`/`WM_SYSCOMMAND`/modal-loop diagnostic logging.

## [v0.2.80 - v0.2.93] - 2027-01-01

### Added & Fixed
- Pure-Rust background stream sender (`bg_stream_worker` using `tungstenite` + `TCP_NODELAY` + `3000ms` foreground close grace period) so minimized/backgrounded/stalled Hosts keep streaming smoothly.
- Main-thread stall watchdog (`[MAIN-STALL]` after `2200ms`), `async fn` IPC commands off the main thread, and persistent append-mode `%TEMP%\intekdesk_win_diag.log` with in-app **Error & Diagnostic Logs** viewer (`DiagLogCard.tsx`).
- Cloudflare Worker (`server-cf/src/index.ts`) `Ping`/`Pong` keepalive (eliminating ~73s `WS closed code=1006`) and removal of premature `SessionEnd` on socket close.
- Immediate Host stop + **Screen Sharing Ended** card when Viewer ends a session, stuck mouse-button cleanup on blur/cancel, dark titlebar theme for crisp `_ □ ×` buttons, recent-first Saved Devices with OS badges, and Android `device_info`/heartbeat support.

## [v0.2.1] - 2026-12-27

### Added
- Live E2EE PC screen streaming & touch-to-mouse control in Android (`RemoteSessionOverlay`, `NativeCore` JNI Noise_XX session + RLE video decoding).
- Native `libintekdesk_core.so` (`arm64-v8a` + `armeabi-v7a`) compiled directly into `intekdesk-android.apk`.
- Windows Desktop launcher (`scripts/launch-intekdesk.ps1`) + App-Mode shortcut.
- Open-source `LICENSE` (MIT), `SECURITY.md`, `CONTRIBUTING.md`, HSTS headers, and `security.txt`.

## [v0.1.0] - 2026-12-13

### Added
- **`core/` (Rust):**
  - `Noise_XX_25519_ChaChaPoly_BLAKE2s` end-to-end encrypted session handshake & AEAD transport.
  - `Ed25519` device identities, deterministic `XXX-XXX-XXX` Device IDs, and 6-digit SAS verification.
  - Versioned binary framing protocol with strict DoS bounds (`16 MiB` cap).
  - Native Windows screen capture (`BitBlt` + top-down `GetDIBits`), `SendInput` mouse/keyboard injection, and `LockWorkStation()` auto-lock.
  - Dependency-free BGRA downscaler + lossless RLE codec (**21.1× smaller** on live desktop test frame in **3.51 ms** release).
  - Noise-safe 60 KiB chunk splitter & out-of-order reassembler.
  - Comprehensive unit & negative security tests (tampered ciphertext, forged signature, oversized/malformed frames).
- **`server/` (Rust + Docker):**
  - Self-hostable signaling & zero-knowledge blind relay server (`tokio`).
  - Live multi-chunk E2EE video relay integration test verifying zero-knowledge forwarding.
- **`host/` (Rust):**
  - Native Windows streaming host binary (`--self-test` + live `tokio::select!` streaming loop with `PermissionSet` and `LOCK` controls).
  - Release benchmark: `0.29 ms` `Noise_XX` 64 KiB roundtrip.
- **`desktop/` (React + TypeScript + Tailwind + Tauri v2):**
  - Intek CT navy/royal-blue/silver vector branding, pairing modal, live HUD overlay, permissions drawer, and auto-update banner synced to `version.json`.
  - Tauri v2 Rust backend bridge (`src-tauri/`) with strict CSP and native icons.
- **`website/` (Vercel + SEO/GEO):**
  - Live at `https://intekdesk.vercel.app/` with dynamic downloads synced to `version.json`, JSON-LD (`SoftwareApplication` + `FAQPage`), `sitemap.xml`, `robots.txt`, `llms.txt`, PNG/ICO favicons, and Google Search Console verification.
- **`android/`:**
  - Kotlin + Jetpack Compose Material 3 scaffold, hardened `AndroidManifest.xml`, `IntekDeskAccessibilityService` (no screen-text reading), and `IntekDeskCoreBridge` interface ready for `uniffi-rs`.
- **CI / Releases:**
  - `.github/workflows/ci.yml` (Rust tests + Clippy + Desktop UI + Website) — green.
  - `.github/workflows/release.yml` (automated Windows x64 & Linux x64 release binaries + SHA-256 checksums).
