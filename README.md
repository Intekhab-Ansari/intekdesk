# IntekDesk

> **Remote control without limits.**  
> Fast, open, end-to-end encrypted, cross-platform remote control for **Windows, macOS, Linux, and Android** — by **Intek CT Technologies**.

![IntekDesk Logo](./assets/intekdesk-logo.svg)

[![IntekDesk CI](https://github.com/Intekhab-Ansari/intekdesk/actions/workflows/ci.yml/badge.svg)](https://github.com/Intekhab-Ansari/intekdesk/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/Intekhab-Ansari/intekdesk?color=0A7AFF)](https://github.com/Intekhab-Ansari/intekdesk/releases/latest)
[![Website](https://img.shields.io/badge/website-intekdesk.vercel.app-0A7AFF)](https://intekdesk.vercel.app/)

## Highlights
- **End-to-End Encrypted:** `Noise_XX_25519_ChaChaPoly_BLAKE2s` sessions with **Ed25519** device identities and 6-digit **SAS verification**.
- **Zero-Knowledge Relay:** Relay servers only forward ciphertext — they never see screens, audio, clipboard, or keystrokes.
- **No Time Limits:** Direct P2P or self-hostable Docker relay (`server/`), zero countdowns or seat paywalls.
- **Fast Native Engine:** Rust core with native Windows screen capture, `SendInput` control, auto-lock, lossless RLE codec (**21.1× smaller in 3.51 ms** release), and **0.29 ms** 64 KiB `Noise_XX` roundtrip.
- **Auto-Update Synced:** One file (`website/public/version.json`) updates both the website download buttons and every installed app's update banner.

## Monorepo Layout

```text
intekdesk/
├── assets/          # Hand-crafted SVG vector logos & icons (Intek CT palette)
├── core/            # Rust core (Noise E2EE, Ed25519, Win32 capture/input, RLE codec, chunker)
├── server/          # Self-hostable Signaling + Blind Encrypted Relay (Rust + Docker)
├── host/            # Native Windows streaming host binary (--self-test + live stream loop)
├── desktop/         # React + TypeScript + Tailwind UI + Tauri v2 backend (src-tauri/)
├── website/         # Official marketing, SEO & downloads site (deployed on Vercel)
└── android/         # Kotlin + Jetpack Compose + AccessibilityService + uniffi-rs bridge
```

## Quick Start

### Test the Rust Workspace
```powershell
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo run --release -p intekdesk-host -- --self-test
```

### Run the Self-Hosted Relay via Docker
```powershell
cd server
docker compose up -d
```

### Run the Website or Desktop UI
```powershell
cd website   # or cd desktop
npm install
npm run dev
```

## Credits
Designed and developed by **[Intekhab Ansari](https://intekhab-ansari.vercel.app/)** — part of the **Intek CT Technologies** product family.
