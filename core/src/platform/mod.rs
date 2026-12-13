use thiserror::Error;

use crate::protocol::InputEvent;

#[cfg(target_os = "windows")]
mod windows;

#[derive(Debug, Error)]
pub enum PlatformError {
    #[error("platform feature not yet implemented on this OS: {0}")]
    Unsupported(&'static str),
    #[error("capture failed: {0}")]
    CaptureFailed(&'static str),
    #[error("input injection failed: {0}")]
    InputFailed(&'static str),
}

/// Raw screen frame captured from the host display in BGRA32 layout.
#[derive(Debug, Clone)]
pub struct CapturedFrame {
    pub width: u32,
    pub height: u32,
    /// Tightly packed BGRA pixels (`width * height * 4` bytes).
    pub bgra: Vec<u8>,
}

/// Returns the primary display resolution `(width, height)` in physical pixels.
pub fn primary_screen_size() -> Result<(u32, u32), PlatformError> {
    #[cfg(target_os = "windows")]
    {
        windows::primary_screen_size()
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err(PlatformError::Unsupported("primary_screen_size"))
    }
}

/// Captures a single frame from the primary display into BGRA32 memory.
pub fn capture_primary_screen() -> Result<CapturedFrame, PlatformError> {
    #[cfg(target_os = "windows")]
    {
        windows::capture_primary_screen()
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err(PlatformError::Unsupported("capture_primary_screen"))
    }
}

/// Injects a normalized cross-platform mouse/keyboard event into the host OS.
pub fn inject_input(event: &InputEvent) -> Result<(), PlatformError> {
    #[cfg(target_os = "windows")]
    {
        windows::inject_input(event)
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = event;
        Err(PlatformError::Unsupported("inject_input"))
    }
}

/// Immediately locks the local OS user session (Auto-Lock on Disconnect).
pub fn lock_workstation() -> Result<(), PlatformError> {
    #[cfg(target_os = "windows")]
    {
        windows::lock_workstation()
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err(PlatformError::Unsupported("lock_workstation"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[cfg(target_os = "windows")]
    fn captures_real_windows_primary_screen() {
        let (w, h) = primary_screen_size().expect("primary screen size");
        assert!(w > 0 && h > 0, "expected positive screen dimensions");

        let frame = capture_primary_screen().expect("capture primary screen");
        assert_eq!(frame.width, w);
        assert_eq!(frame.height, h);
        assert_eq!(frame.bgra.len(), (w as usize) * (h as usize) * 4);
    }
}
