# Contributing to IntekDesk

Thank you for helping improve **IntekDesk**!

## Repository Layout
- `core/` — Shared Rust engine (Noise E2EE, Ed25519 identity, Win32 capture/input, RLE codec, chunker, Android JNI)
- `server/` — Self-hostable signaling & blind encrypted relay server
- `host/` — Native Windows host binary
- `desktop/` — Desktop UI (React + TypeScript + Tailwind + Tauri v2)
- `android/` — Kotlin + Jetpack Compose Material 3 app
- `website/` — Marketing & downloads site (`https://intekdesk.vercel.app/`)

## Running Checks Before Opening a PR
```bash
# Rust tests & lints
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings

# Frontend builds
cd desktop && npm ci && npm run build
cd ../website && npm ci && npm run build
```

All pull requests run automated checks via `.github/workflows/ci.yml`.
