package com.intekct.intekdesk.bridge

/**
 * Loads `libintekdesk_core.so` (compiled from `core/` via `cargo-ndk`) and exposes
 * native Rust cryptography, Noise_XX sessions, and RLE video decoding to Kotlin.
 */
object NativeCore {
    val isLoaded: Boolean = try {
        System.loadLibrary("intekdesk_core")
        true
    } catch (_: UnsatisfiedLinkError) {
        false
    }

    external fun nativeGenerateDeviceId(): String
    external fun nativeDeriveSas(handshakeHash: ByteArray): String
    external fun nativeCoreVersion(): String

    external fun nativeCreateSession(): Long
    external fun nativeDestroySession(handle: Long)
    external fun nativeHandshakeStep(handle: Long, incoming: ByteArray): ByteArray?
    external fun nativeEncryptWire(handle: Long, kind: Int, payload: ByteArray): ByteArray?
    external fun nativeDecryptVideoChunk(handle: Long, ciphertext: ByteArray): ByteArray?
}
