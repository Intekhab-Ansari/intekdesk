# IntekDesk Android Module

This directory will house the **Kotlin + Jetpack Compose (Material 3)** Android client and dual-mode host, sharing the exact same `core/` Rust engine via **`uniffi-rs`**.

## Modes
1. **Controller Mode:** Connect to Windows, macOS, Linux, or other Android devices with touch/trackpad, virtual gamepad, and modifier key bar.
2. **Host Mode (Standard Wireless):** Uses Android `MediaProjection` + `MediaCodec` + `AccessibilityService` for remote control anywhere without USB or ADB.
3. **Host Mode (Turbo / ADB):** Optional `scrcpy-server` / Wireless ADB integration for lower latency, screen-off mirroring, and QtScrcpy-style gaming key mapping.
