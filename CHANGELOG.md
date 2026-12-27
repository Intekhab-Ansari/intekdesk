# Changelog

All notable changes to **IntekDesk** are documented in this file.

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
