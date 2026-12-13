# IntekDesk

> **Any device. Zero limits.**  
> Fast, open, end-to-end encrypted, cross-platform remote control for **Windows, macOS, Linux, and Android**.

![IntekDesk Logo](./assets/intekdesk-logo.svg)

## Monorepo Layout

```text
intekdesk/
├── assets/          # Official IntekDesk brand logo & app icons
├── core/            # Shared Rust core (Noise E2EE, Ed25519 identity, Win32 capture/input, framing)
├── server/          # Self-hostable Signaling + Blind Encrypted Relay server (Rust + Docker)
├── host/            # Native Windows IntekDesk Host binary (self-test, relay register, input, lock)
├── desktop/         # Beautiful Desktop UI (React + TypeScript + Tailwind, Tauri v2 ready)
├── website/         # Official marketing & downloads website (Windows, macOS, Linux, Android)
└── android/         # Android dual-mode client/host blueprint (Kotlin Compose + uniffi-rs)
```

## Security Model
- **E2EE by Default:** `Noise_XX_25519_ChaChaPoly_BLAKE2s` ephemeral session encryption with mutually authenticated **Ed25519** device identities.
- **Zero-Knowledge Relay:** Even when symmetric NAT requires relay fallback, the relay only forwards encrypted bytes.
- **Zero Time Limits:** Self-host the `server/` container anywhere (or connect direct over LAN/P2P) with no session caps or paywalls.

## Quick Start

### 1. Run the Desktop UI (Node.js)
```powershell
cd desktop
npm install
npm run dev
```

### 2. Build the Rust Core & Relay Server (requires Rust toolchain)
```powershell
# Install Rust via https://rustup.rs if not installed yet
cargo test --workspace
cargo run -p intekdesk-server
```

### 3. Self-Host via Docker
```powershell
cd server
docker compose up -d
```
