//! Native Windows capture, input injection, and session-lock bindings.
//!
//! Zero external capture dependencies: links directly to standard Windows system
//! libraries (`user32` and `gdi32`) so the core stays tiny, fast, and self-owned.

use std::ffi::c_void;
use std::mem::size_of;

use super::{CapturedFrame, PlatformError};
use crate::protocol::InputEvent;

type Handle = *mut c_void;

const SM_CXSCREEN: i32 = 0;
const SM_CYSCREEN: i32 = 1;
const SRCCOPY: u32 = 0x00CC_0020;
const BI_RGB: u32 = 0;
const DIB_RGB_COLORS: u32 = 0;

const INPUT_MOUSE: u32 = 0;
const INPUT_KEYBOARD: u32 = 1;

const MOUSEEVENTF_LEFTDOWN: u32 = 0x0002;
const MOUSEEVENTF_LEFTUP: u32 = 0x0004;
const MOUSEEVENTF_RIGHTDOWN: u32 = 0x0008;
const MOUSEEVENTF_RIGHTUP: u32 = 0x0010;
const MOUSEEVENTF_MIDDLEDOWN: u32 = 0x0020;
const MOUSEEVENTF_MIDDLEUP: u32 = 0x0040;
const MOUSEEVENTF_WHEEL: u32 = 0x0800;
const MOUSEEVENTF_HWHEEL: u32 = 0x01000;

const KEYEVENTF_EXTENDEDKEY: u32 = 0x0001;
const KEYEVENTF_KEYUP: u32 = 0x0002;

#[repr(C)]
struct BitmapInfoHeader {
    bi_size: u32,
    bi_width: i32,
    bi_height: i32,
    bi_planes: u16,
    bi_bit_count: u16,
    bi_compression: u32,
    bi_size_image: u32,
    bi_x_pels_per_meter: i32,
    bi_y_pels_per_meter: i32,
    bi_clr_used: u32,
    bi_clr_important: u32,
}

#[repr(C)]
struct BitmapInfo {
    bmi_header: BitmapInfoHeader,
    bmi_colors: [u32; 1],
}

#[repr(C)]
#[derive(Clone, Copy)]
struct MouseInput {
    dx: i32,
    dy: i32,
    mouse_data: u32,
    dw_flags: u32,
    time: u32,
    dw_extra_info: usize,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct KeybdInput {
    w_vk: u16,
    w_scan: u16,
    dw_flags: u32,
    time: u32,
    dw_extra_info: usize,
}

#[repr(C)]
union InputUnion {
    mi: MouseInput,
    ki: KeybdInput,
}

#[repr(C)]
struct Input {
    input_type: u32,
    data: InputUnion,
}

#[link(name = "user32")]
extern "system" {
    fn GetSystemMetrics(index: i32) -> i32;
    fn GetDC(hwnd: Handle) -> Handle;
    fn ReleaseDC(hwnd: Handle, hdc: Handle) -> i32;
    fn SetCursorPos(x: i32, y: i32) -> i32;
    fn SendInput(c_inputs: u32, p_inputs: *const Input, cb_size: i32) -> u32;
    fn MapVirtualKeyW(u_code: u32, u_map_type: u32) -> u32;
    fn LockWorkStation() -> i32;
}

#[link(name = "gdi32")]
extern "system" {
    fn CreateCompatibleDC(hdc: Handle) -> Handle;
    fn CreateCompatibleBitmap(hdc: Handle, cx: i32, cy: i32) -> Handle;
    fn SelectObject(hdc: Handle, h: Handle) -> Handle;
    fn BitBlt(
        hdc_dest: Handle,
        x_dest: i32,
        y_dest: i32,
        w: i32,
        h: i32,
        hdc_src: Handle,
        x_src: i32,
        y_src: i32,
        rop: u32,
    ) -> i32;
    fn GetDIBits(
        hdc: Handle,
        hbmp: Handle,
        start: u32,
        c_lines: u32,
        lpv_bits: *mut c_void,
        lpbmi: *mut BitmapInfo,
        usage: u32,
    ) -> i32;
    fn DeleteObject(obj: Handle) -> i32;
    fn DeleteDC(hdc: Handle) -> i32;
}

pub fn primary_screen_size() -> Result<(u32, u32), PlatformError> {
    // SAFETY: GetSystemMetrics takes plain integer constants and has no pointer side effects.
    let w = unsafe { GetSystemMetrics(SM_CXSCREEN) };
    let h = unsafe { GetSystemMetrics(SM_CYSCREEN) };
    if w <= 0 || h <= 0 {
        return Err(PlatformError::CaptureFailed("invalid display dimensions"));
    }
    Ok((w as u32, h as u32))
}

pub fn capture_primary_screen() -> Result<CapturedFrame, PlatformError> {
    let (width, height) = primary_screen_size()?;
    let w = width as i32;
    let h = height as i32;

    // SAFETY: Every GDI handle acquired below is released before returning.
    unsafe {
        let screen_dc = GetDC(std::ptr::null_mut());
        if screen_dc.is_null() {
            return Err(PlatformError::CaptureFailed("GetDC returned null"));
        }

        let mem_dc = CreateCompatibleDC(screen_dc);
        if mem_dc.is_null() {
            ReleaseDC(std::ptr::null_mut(), screen_dc);
            return Err(PlatformError::CaptureFailed("CreateCompatibleDC failed"));
        }

        let bitmap = CreateCompatibleBitmap(screen_dc, w, h);
        if bitmap.is_null() {
            DeleteDC(mem_dc);
            ReleaseDC(std::ptr::null_mut(), screen_dc);
            return Err(PlatformError::CaptureFailed("CreateCompatibleBitmap failed"));
        }

        let old_obj = SelectObject(mem_dc, bitmap);
        let blt_ok = BitBlt(mem_dc, 0, 0, w, h, screen_dc, 0, 0, SRCCOPY);
        if blt_ok == 0 {
            SelectObject(mem_dc, old_obj);
            DeleteObject(bitmap);
            DeleteDC(mem_dc);
            ReleaseDC(std::ptr::null_mut(), screen_dc);
            return Err(PlatformError::CaptureFailed("BitBlt failed"));
        }

        let mut bmi = BitmapInfo {
            bmi_header: BitmapInfoHeader {
                bi_size: size_of::<BitmapInfoHeader>() as u32,
                bi_width: w,
                // Negative height requests a top-down bitmap so row 0 is the top of the screen.
                bi_height: -h,
                bi_planes: 1,
                bi_bit_count: 32,
                bi_compression: BI_RGB,
                bi_size_image: 0,
                bi_x_pels_per_meter: 0,
                bi_y_pels_per_meter: 0,
                bi_clr_used: 0,
                bi_clr_important: 0,
            },
            bmi_colors: [0],
        };

        let mut bgra = vec![0u8; (width as usize) * (height as usize) * 4];
        let lines = GetDIBits(
            mem_dc,
            bitmap,
            0,
            height,
            bgra.as_mut_ptr() as *mut c_void,
            &mut bmi,
            DIB_RGB_COLORS,
        );

        SelectObject(mem_dc, old_obj);
        DeleteObject(bitmap);
        DeleteDC(mem_dc);
        ReleaseDC(std::ptr::null_mut(), screen_dc);

        if lines == 0 {
            return Err(PlatformError::CaptureFailed("GetDIBits returned 0 lines"));
        }

        Ok(CapturedFrame {
            width,
            height,
            bgra,
        })
    }
}

fn normalized_to_px(x: f32, y: f32) -> Result<(i32, i32), PlatformError> {
    let (w, h) = primary_screen_size()?;
    let px = (x.clamp(0.0, 1.0) * (w.saturating_sub(1) as f32)).round() as i32;
    let py = (y.clamp(0.0, 1.0) * (h.saturating_sub(1) as f32)).round() as i32;
    Ok((px, py))
}

fn send_mouse_flag(flags: u32, mouse_data: u32) -> Result<(), PlatformError> {
    let input = Input {
        input_type: INPUT_MOUSE,
        data: InputUnion {
            mi: MouseInput {
                dx: 0,
                dy: 0,
                mouse_data,
                dw_flags: flags,
                time: 0,
                dw_extra_info: 0,
            },
        },
    };
    let sent = unsafe { SendInput(1, &input, size_of::<Input>() as i32) };
    if sent != 1 {
        return Err(PlatformError::InputFailed("SendInput (mouse) failed"));
    }
    Ok(())
}

fn send_key(vk: u16, up: bool) -> Result<(), PlatformError> {
    let extended = matches!(vk, 0x21..=0x2E | 0x5B | 0x5C | 0x6F | 0xA3 | 0xA5);
    let mut flags = if up { KEYEVENTF_KEYUP } else { 0 };
    if extended {
        flags |= KEYEVENTF_EXTENDEDKEY;
    }
    let scan = unsafe { MapVirtualKeyW(vk as u32, 0) } as u16;
    let input = Input {
        input_type: INPUT_KEYBOARD,
        data: InputUnion {
            ki: KeybdInput {
                w_vk: vk,
                w_scan: scan,
                dw_flags: flags,
                time: 0,
                dw_extra_info: 0,
            },
        },
    };
    let sent = unsafe { SendInput(1, &input, size_of::<Input>() as i32) };
    if sent != 1 {
        return Err(PlatformError::InputFailed("SendInput (keyboard) failed"));
    }
    Ok(())
}

pub fn inject_input(event: &InputEvent) -> Result<(), PlatformError> {
    match *event {
        InputEvent::PointerMove { x, y } => {
            let (px, py) = normalized_to_px(x, y)?;
            let ok = unsafe { SetCursorPos(px, py) };
            if ok == 0 {
                return Err(PlatformError::InputFailed("SetCursorPos failed"));
            }
            Ok(())
        }
        InputEvent::PointerDown { button, x, y } => {
            let (px, py) = normalized_to_px(x, y)?;
            let _ = unsafe { SetCursorPos(px, py) };
            let flag = match button {
                1 => MOUSEEVENTF_RIGHTDOWN,
                2 => MOUSEEVENTF_MIDDLEDOWN,
                _ => MOUSEEVENTF_LEFTDOWN,
            };
            send_mouse_flag(flag, 0)
        }
        InputEvent::PointerUp { button, x, y } => {
            let (px, py) = normalized_to_px(x, y)?;
            let _ = unsafe { SetCursorPos(px, py) };
            let flag = match button {
                1 => MOUSEEVENTF_RIGHTUP,
                2 => MOUSEEVENTF_MIDDLEUP,
                _ => MOUSEEVENTF_LEFTUP,
            };
            send_mouse_flag(flag, 0)
        }
        InputEvent::Scroll { dx, dy } => {
            if dy.abs() > f32::EPSILON {
                let delta = (dy * 120.0).round() as i32;
                send_mouse_flag(MOUSEEVENTF_WHEEL, delta as u32)?;
            }
            if dx.abs() > f32::EPSILON {
                let delta = (dx * 120.0).round() as i32;
                send_mouse_flag(MOUSEEVENTF_HWHEEL, delta as u32)?;
            }
            Ok(())
        }
        InputEvent::KeyDown { keycode, .. } => send_key(keycode as u16, false),
        InputEvent::KeyUp { keycode, .. } => send_key(keycode as u16, true),
        InputEvent::Touch { .. } | InputEvent::AndroidAction { .. } => {
            Err(PlatformError::Unsupported("touch/android actions on Windows"))
        }
    }
}

pub fn lock_workstation() -> Result<(), PlatformError> {
    let ok = unsafe { LockWorkStation() };
    if ok == 0 {
        return Err(PlatformError::InputFailed("LockWorkStation failed"));
    }
    Ok(())
}
