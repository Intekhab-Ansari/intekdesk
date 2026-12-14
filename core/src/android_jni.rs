//! Minimal zero-dependency JNI bridge exposing `intekdesk-core` to Android Kotlin.
//!
//! Compiled only when targeting Android (`cfg(target_os = "android")`) so Windows,
//! macOS, and Linux builds remain completely unaffected.

use std::ffi::{c_char, c_void, CStr, CString};

use bytes::Bytes;

use crate::{decode_frame_rle, derive_sas_code, DeviceIdentity};

type JniEnv = *mut *const JniNativeInterface;
type JObject = *mut c_void;
type JString = *mut c_void;
type JByteArray = *mut c_void;
type JSize = i32;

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

unsafe fn to_jstring(env: JniEnv, s: &str) -> JString {
    let cstr = CString::new(s).unwrap_or_default();
    let table = *env;
    ((*table).new_string_utf)(env, cstr.as_ptr())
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
    let table = *env;
    let len = ((*table).get_array_length)(env, hash_arr) as usize;
    let ptr = ((*table).get_byte_array_elements)(env, hash_arr, std::ptr::null_mut());
    let slice = std::slice::from_raw_parts(ptr as *const u8, len);
    let sas = derive_sas_code(slice);
    ((*table).release_byte_array_elements)(env, hash_arr, ptr, 2);
    to_jstring(env, &sas)
}

#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeDecodeRleFrame(
    env: JniEnv,
    _class: JObject,
    encoded_arr: JByteArray,
) -> JByteArray {
    let table = *env;
    let len = ((*table).get_array_length)(env, encoded_arr) as usize;
    let ptr = ((*table).get_byte_array_elements)(env, encoded_arr, std::ptr::null_mut());
    let slice = std::slice::from_raw_parts(ptr as *const u8, len);
    let data = Bytes::copy_from_slice(slice);
    ((*table).release_byte_array_elements)(env, encoded_arr, ptr, 2);

    let Ok(decoded) = decode_frame_rle(data) else {
        return std::ptr::null_mut();
    };

    // Prepend width(u32 LE) + height(u32 LE) before raw pixels for easy Kotlin Bitmap decoding.
    let mut out = Vec::with_capacity(8 + decoded.bgra.len());
    out.extend_from_slice(&decoded.width.to_le_bytes());
    out.extend_from_slice(&decoded.height.to_le_bytes());
    out.extend_from_slice(&decoded.bgra);

    let j_out = ((*table).new_byte_array)(env, out.len() as JSize);
    if !j_out.is_null() {
        ((*table).set_byte_array_region)(
            env,
            j_out,
            0,
            out.len() as JSize,
            out.as_ptr() as *const i8,
        );
    }
    j_out
}

#[no_mangle]
pub unsafe extern "system" fn Java_com_intekct_intekdesk_bridge_NativeCore_nativeCoreVersion(
    env: JniEnv,
    _class: JObject,
) -> JString {
    let _ = CStr::from_bytes_with_nul_unchecked(b"\0");
    to_jstring(env, env!("CARGO_PKG_VERSION"))
}
