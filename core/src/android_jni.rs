//! Minimal zero-dependency JNI bridge exposing `intekdesk-core` to Android Kotlin.
//!
//! Compiled only when targeting Android (`cfg(target_os = "android")`) so Windows,
//! macOS, and Linux builds remain completely unaffected.

use std::ffi::{c_char, c_void, CStr, CString};

use bytes::Bytes;

use crate::{
    decode_frame_rle, derive_sas_code, ChunkReassembler, DeviceIdentity, Frame, FrameKind,
    HandshakeRole, NoiseSession, SessionCipher,
};

type JniEnv = *mut *const JniNativeInterface;
type JObject = *mut c_void;
type JString = *mut c_void;
type JByteArray = *mut c_void;
type JSize = i32;
type JLong = i64;
type JInt = i32;

#[repr(C)]
struct JniNativeInterface {
    _reserved0: *mut c_void,
    _reserved1: *mut c_void,
    _reserved2: *mut c_void,
    _reserved3: *mut c_void,
    _pad1: [*mut c_void; 163],
    new_string_utf: unsafe extern "system" fn(env: JniEnv, utf: *const c_char) -> JString,
    _pad2: [*mut c_void; 1],
    get_string_utf_chars:
        unsafe extern "system" fn(env: JniEnv, str_: JString, is_copy: *mut u8) -> *const c_char,
    release_string_utf_chars:
        unsafe extern "system" fn(env: JniEnv, str_: JString, chars: *const c_char),
    get_array_length: unsafe extern "system" fn(env: JniEnv, array: JByteArray) -> JSize,
    _pad3: [*mut c_void; 4],
    new_byte_array: unsafe extern "system" fn(env: JniEnv, len: JSize) -> JByteArray,
    _pad4: [*mut c_void; 8],
    get_byte_array_elements:
        unsafe extern "system" fn(env: JniEnv, array: JByteArray, is_copy: *mut u8) -> *mut i8,
    _pad5: [*mut c_void; 7],
    release_byte_array_elements:
        unsafe extern "system" fn(env: JniEnv, array: JByteArray, elems: *mut i8, mode: i32),
    _pad6: [*mut c_void; 15],
    set_byte_array_region:
        unsafe extern "system" fn(env: JniEnv, array: JByteArray, start: JSize, len: JSize, buf: *const i8),
}

struct AndroidSession {
    handshake: Option<NoiseSession>,
    cipher: Option<SessionCipher>,
    reassembler: ChunkReassembler,
}

unsafe fn to_jstring(env: JniEnv, s: &str) -> JString {
    let cstr = CString::new(s).unwrap_or_default();
    let table = *env;
    ((*table).new_string_utf)(env, cstr.as_ptr())
}

unsafe fn read_bytes(env: JniEnv, arr: JByteArray) -> Vec<u8> {
    if arr.is_null() {
        return Vec::new();
    }
    let table = *env;
    let len = ((*table).get_array_length)(env, arr) as usize;
    if len == 0 {
        return Vec::new();
    }
    let ptr = ((*table).get_byte_array_elements)(env, arr, std::ptr::null_mut());
    let out = std::slice::from_raw_parts(ptr as *const u8, len).to_vec();
    ((*table).release_byte_array_elements)(env, arr, ptr, 2);
    out
}

unsafe fn write_bytes(env: JniEnv, data: &[u8]) -> JByteArray {
    let table = *env;
    let j_out = ((*table).new_byte_array)(env, data.len() as JSize);
    if !j_out.is_null() && !data.is_empty() {
        ((*table).set_byte_array_region)(
            env,
            j_out,
            0,
            data.len() as JSize,
            data.as_ptr() as *const i8,
        );
    }
    j_out
}

#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeGenerateDeviceId(
    env: JniEnv,
    _class: JObject,
) -> JString {
    let id = DeviceIdentity::generate().device_id();
    to_jstring(env, &id)
}

#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeDeriveSas(
    env: JniEnv,
    _class: JObject,
    hash_arr: JByteArray,
) -> JString {
    let bytes = read_bytes(env, hash_arr);
    let sas = derive_sas_code(&bytes);
    to_jstring(env, &sas)
}

#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeCoreVersion(
    env: JniEnv,
    _class: JObject,
) -> JString {
    let _ = CStr::from_bytes_with_nul_unchecked(b"\0");
    to_jstring(env, env!("CARGO_PKG_VERSION"))
}

#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeCreateSession(
    _env: JniEnv,
    _class: JObject,
) -> JLong {
    let Ok(hs) = NoiseSession::new(HandshakeRole::Initiator) else {
        return 0;
    };
    let boxed = Box::new(AndroidSession {
        handshake: Some(hs),
        cipher: None,
        reassembler: ChunkReassembler::new(),
    });
    Box::into_raw(boxed) as JLong
}

#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeDestroySession(
    _env: JniEnv,
    _class: JObject,
    handle: JLong,
) {
    if handle != 0 {
        drop(Box::from_raw(handle as *mut AndroidSession));
    }
}

/// Advances the Noise_XX initiator handshake.
///
/// Output format: `[status(1): 0=pending, 1=done] + [6-byte ASCII SAS if done] + [outgoing handshake bytes]`.
#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeHandshakeStep(
    env: JniEnv,
    _class: JObject,
    handle: JLong,
    incoming_arr: JByteArray,
) -> JByteArray {
    if handle == 0 {
        return std::ptr::null_mut();
    }
    let session = &mut *(handle as *mut AndroidSession);
    let incoming = read_bytes(env, incoming_arr);
    let Some(mut hs) = session.handshake.take() else {
        return std::ptr::null_mut();
    };

    let mut scratch = [0u8; 1024];
    if !incoming.is_empty() && hs.read_message(&incoming, &mut scratch).is_err() {
        return std::ptr::null_mut();
    }

    let mut out_msg = [0u8; 1024];
    let n = if !hs.is_finished() {
        let Ok(written) = hs.write_message(&[], &mut out_msg) else {
            return std::ptr::null_mut();
        };
        written
    } else {
        0
    };

    if hs.is_finished() {
        let Ok((cipher, hash)) = hs.into_transport() else {
            return std::ptr::null_mut();
        };
        let sas = derive_sas_code(&hash);
        session.cipher = Some(cipher);
        let mut res = Vec::with_capacity(1 + 6 + n);
        res.push(1u8);
        res.extend_from_slice(sas.as_bytes());
        res.extend_from_slice(&out_msg[..n]);
        write_bytes(env, &res)
    } else {
        session.handshake = Some(hs);
        let mut res = Vec::with_capacity(1 + n);
        res.push(0u8);
        res.extend_from_slice(&out_msg[..n]);
        write_bytes(env, &res)
    }
}

#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeEncryptWire(
    env: JniEnv,
    _class: JObject,
    handle: JLong,
    kind: JInt,
    payload_arr: JByteArray,
) -> JByteArray {
    if handle == 0 {
        return std::ptr::null_mut();
    }
    let session = &mut *(handle as *mut AndroidSession);
    let Some(cipher) = session.cipher.as_mut() else {
        return std::ptr::null_mut();
    };
    let Ok(frame_kind) = FrameKind::try_from(kind as u8) else {
        return std::ptr::null_mut();
    };
    let payload = read_bytes(env, payload_arr);
    let Ok(wire) = (Frame {
        kind: frame_kind,
        payload: Bytes::from(payload),
    })
    .encode() else {
        return std::ptr::null_mut();
    };
    let Ok(ct) = cipher.encrypt(&wire) else {
        return std::ptr::null_mut();
    };
    write_bytes(env, &ct)
}

/// Decrypts an incoming RelayData payload, reassembles video chunks, and when a full
/// frame completes, returns `[width(u32 LE), height(u32 LE), RGBA8888 pixels...]`.
#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeDecryptVideoChunk(
    env: JniEnv,
    _class: JObject,
    handle: JLong,
    ct_arr: JByteArray,
) -> JByteArray {
    if handle == 0 {
        return std::ptr::null_mut();
    }
    let session = &mut *(handle as *mut AndroidSession);
    let Some(cipher) = session.cipher.as_mut() else {
        return std::ptr::null_mut();
    };
    let ct = read_bytes(env, ct_arr);
    let Ok(pt) = cipher.decrypt(&ct) else {
        return std::ptr::null_mut();
    };
    let Ok(frame) = Frame::decode(Bytes::from(pt)) else {
        return std::ptr::null_mut();
    };
    if frame.kind != FrameKind::Video {
        return std::ptr::null_mut();
    }
    let Ok(Some((_fid, full_rle))) = session.reassembler.push(frame.payload) else {
        return std::ptr::null_mut();
    };
    let Ok(decoded) = decode_frame_rle(full_rle) else {
        return std::ptr::null_mut();
    };

    // Convert BGRA -> RGBA8888 so Android Bitmap.copyPixelsFromBuffer renders colors directly.
    let mut out = Vec::with_capacity(8 + decoded.bgra.len());
    out.extend_from_slice(&decoded.width.to_le_bytes());
    out.extend_from_slice(&decoded.height.to_le_bytes());
    for px in decoded.bgra.chunks_exact(4) {
        out.push(px[2]); // R
        out.push(px[1]); // G
        out.push(px[0]); // B
        out.push(255);   // A
    }
    write_bytes(env, &out)
}
