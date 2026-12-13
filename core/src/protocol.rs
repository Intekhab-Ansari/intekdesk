use bytes::{Buf, BufMut, Bytes, BytesMut};
use serde::{Deserialize, Serialize};
use thiserror::Error;

pub const PROTOCOL_VERSION: u8 = 1;
/// Hard cap per frame (16 MiB) to defend against memory-exhaustion DoS.
pub const MAX_FRAME_BYTES: usize = 16 * 1024 * 1024;
pub const HEADER_SIZE: usize = 6; // version(1) + kind(1) + payload_len(4)

#[derive(Debug, Error)]
pub enum ProtocolError {
    #[error("unsupported protocol version: {0}")]
    UnsupportedVersion(u8),
    #[error("unknown frame kind: {0}")]
    UnknownKind(u8),
    #[error("frame exceeds maximum size ({0} bytes)")]
    FrameTooLarge(usize),
    #[error("buffer truncated")]
    Truncated,
}

#[repr(u8)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum FrameKind {
    Video = 1,
    Audio = 2,
    Input = 3,
    Control = 4,
    Clipboard = 5,
    FileChunk = 6,
    Ping = 7,
    Pong = 8,
}

impl TryFrom<u8> for FrameKind {
    type Error = ProtocolError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            1 => Ok(Self::Video),
            2 => Ok(Self::Audio),
            3 => Ok(Self::Input),
            4 => Ok(Self::Control),
            5 => Ok(Self::Clipboard),
            6 => Ok(Self::FileChunk),
            7 => Ok(Self::Ping),
            8 => Ok(Self::Pong),
            other => Err(ProtocolError::UnknownKind(other)),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FrameHeader {
    pub version: u8,
    pub kind: FrameKind,
    pub length: u32,
}

#[derive(Debug, Clone)]
pub struct Frame {
    pub kind: FrameKind,
    pub payload: Bytes,
}

impl Frame {
    pub fn encode(&self) -> Result<Bytes, ProtocolError> {
        if self.payload.len() > MAX_FRAME_BYTES {
            return Err(ProtocolError::FrameTooLarge(self.payload.len()));
        }
        let mut buf = BytesMut::with_capacity(HEADER_SIZE + self.payload.len());
        buf.put_u8(PROTOCOL_VERSION);
        buf.put_u8(self.kind as u8);
        buf.put_u32(self.payload.len() as u32);
        buf.extend_from_slice(&self.payload);
        Ok(buf.freeze())
    }

    pub fn decode(mut raw: Bytes) -> Result<Self, ProtocolError> {
        if raw.len() < HEADER_SIZE {
            return Err(ProtocolError::Truncated);
        }
        let version = raw.get_u8();
        if version != PROTOCOL_VERSION {
            return Err(ProtocolError::UnsupportedVersion(version));
        }
        let kind = FrameKind::try_from(raw.get_u8())?;
        let length = raw.get_u32() as usize;
        if length > MAX_FRAME_BYTES {
            return Err(ProtocolError::FrameTooLarge(length));
        }
        if raw.len() < length {
            return Err(ProtocolError::Truncated);
        }
        Ok(Self {
            kind,
            payload: raw.slice(..length),
        })
    }
}

/// Live granular permissions enforced on the host side per session.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PermissionSet {
    pub view_screen: bool,
    pub control_input: bool,
    pub clipboard_sync: bool,
    pub file_transfer: bool,
    pub audio_stream: bool,
    pub privacy_curtain: bool,
}

impl Default for PermissionSet {
    fn default() -> Self {
        Self {
            view_screen: true,
            control_input: false,
            clipboard_sync: false,
            file_transfer: false,
            audio_stream: true,
            privacy_curtain: false,
        }
    }
}

/// Normalized cross-platform input events (PC + Android compatible).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum InputEvent {
    PointerMove { x: f32, y: f32 },
    PointerDown { button: u8, x: f32, y: f32 },
    PointerUp { button: u8, x: f32, y: f32 },
    Scroll { dx: f32, dy: f32 },
    KeyDown { keycode: u32, modifiers: u16 },
    KeyUp { keycode: u32, modifiers: u16 },
    Touch { id: u8, phase: u8, x: f32, y: f32 },
    AndroidAction { action: String },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frame_roundtrip_and_dos_protections() {
        let frame = Frame {
            kind: FrameKind::Ping,
            payload: Bytes::from_static(b"hello"),
        };
        let encoded = frame.encode().unwrap();
        let decoded = Frame::decode(encoded).unwrap();
        assert_eq!(decoded.kind, FrameKind::Ping);
        assert_eq!(decoded.payload.as_ref(), b"hello");

        // Truncated buffer rejected.
        assert!(Frame::decode(Bytes::from_static(b"\x01\x02")).is_err());

        // Unsupported version rejected.
        assert!(Frame::decode(Bytes::from_static(b"\x99\x07\x00\x00\x00\x00")).is_err());

        // Unknown frame kind rejected.
        assert!(Frame::decode(Bytes::from_static(b"\x01\xFF\x00\x00\x00\x00")).is_err());

        // Oversized frame header (> MAX_FRAME_BYTES) rejected before allocation.
        let mut huge = BytesMut::with_capacity(HEADER_SIZE);
        huge.put_u8(PROTOCOL_VERSION);
        huge.put_u8(FrameKind::Video as u8);
        huge.put_u32((MAX_FRAME_BYTES as u32) + 1);
        assert!(matches!(
            Frame::decode(huge.freeze()),
            Err(ProtocolError::FrameTooLarge(_))
        ));
    }
}
