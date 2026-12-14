#[cfg(target_os = "android")]
pub mod android_jni;
pub mod chunk;
pub mod crypto;
pub mod identity;
pub mod platform;
pub mod protocol;
pub mod video;

pub use chunk::{
    split_chunks, ChunkError, ChunkReassembler, CHUNK_HEADER_BYTES, MAX_CHUNKS_PER_FRAME,
    MAX_CHUNK_BYTES,
};

pub use crypto::{HandshakeRole, NoiseSession, SessionCipher};
pub use identity::{derive_sas_code, DeviceIdentity};
pub use platform::{
    capture_primary_screen, inject_input, lock_workstation, primary_screen_size, CapturedFrame,
    PlatformError,
};
pub use protocol::{
    Frame, FrameHeader, FrameKind, InputEvent, PermissionSet, MAX_FRAME_BYTES, PROTOCOL_VERSION,
};
pub use video::{
    decode_frame_rle, downscale_bgra, encode_frame_rle, DecodedVideoFrame, VideoError,
    MAX_VIDEO_DIMENSION, VIDEO_HEADER_BYTES,
};
