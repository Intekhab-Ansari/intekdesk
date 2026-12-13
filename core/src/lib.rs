pub mod crypto;
pub mod identity;
pub mod platform;
pub mod protocol;

pub use crypto::{HandshakeRole, NoiseSession, SessionCipher};
pub use identity::{derive_sas_code, DeviceIdentity};
pub use platform::{
    capture_primary_screen, inject_input, lock_workstation, primary_screen_size, CapturedFrame,
    PlatformError,
};
pub use protocol::{
    Frame, FrameHeader, FrameKind, InputEvent, PermissionSet, MAX_FRAME_BYTES, PROTOCOL_VERSION,
};
