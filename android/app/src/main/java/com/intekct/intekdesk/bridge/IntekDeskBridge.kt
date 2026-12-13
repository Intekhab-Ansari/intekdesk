package com.intekct.intekdesk.bridge

/**
 * Kotlin interface contract corresponding to `intekdesk-core` Rust APIs.
 *
 * Replace the default stub implementation with generated `uniffi-rs` bindings
 * once cross-compiling `core/` for `aarch64-linux-android`.
 */
data class DeviceIdentityInfo(
    val deviceId: String,
    val publicKeyHex: String
)

interface IntekDeskCoreBridge {
    fun generateIdentity(): DeviceIdentityInfo
    fun deriveSasCode(handshakeHash: ByteArray): String
    fun connectRelay(serverAddr: String, deviceId: String): Boolean
    fun disconnect()
}
