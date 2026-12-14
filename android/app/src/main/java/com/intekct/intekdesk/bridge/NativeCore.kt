package com.intekct.intekdesk.bridge

/**
 * Loads `libintekdesk_core.so` (compiled from `core/` via `cargo-ndk`) and exposes
 * native Rust cryptography and RLE video decoding to Kotlin.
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
    external fun nativeDecodeRleFrame(encoded: ByteArray): ByteArray?
    external fun nativeCoreVersion(): String
}
