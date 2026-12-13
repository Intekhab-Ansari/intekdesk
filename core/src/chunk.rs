//! Chunking and reassembly for sending large compressed frames over Noise AEAD.
//!
//! Noise transport messages are capped at 65,535 bytes (including the 16-byte
//! Poly1305 tag). This module splits encoded frames into safe 60 KiB chunks and
//! reassembles them with strict memory/DoS limits on the receiver side.

use std::collections::BTreeMap;

use bytes::{Buf, BufMut, Bytes, BytesMut};
use thiserror::Error;

/// Safe maximum payload size per encrypted Noise message.
pub const MAX_CHUNK_BYTES: usize = 60_000;
/// Header layout: frame_id(u32) + chunk_idx(u16) + total_chunks(u16) = 8 bytes.
pub const CHUNK_HEADER_BYTES: usize = 8;
/// Cap on chunks per single frame (~30 MiB worst-case ceiling).
pub const MAX_CHUNKS_PER_FRAME: u16 = 512;

#[derive(Debug, Error)]
pub enum ChunkError {
    #[error("chunk packet truncated")]
    Truncated,
    #[error("invalid chunk metadata: index {index} / total {total}")]
    InvalidMetadata { index: u16, total: u16 },
    #[error("frame exceeds maximum chunk count ({0})")]
    TooManyChunks(usize),
}

/// Splits `data` into Noise-safe chunk payloads tagged with `frame_id`.
pub fn split_chunks(frame_id: u32, data: &[u8]) -> Result<Vec<Bytes>, ChunkError> {
    let total = data.len().div_ceil(MAX_CHUNK_BYTES).max(1);
    if total > MAX_CHUNKS_PER_FRAME as usize {
        return Err(ChunkError::TooManyChunks(total));
    }

    let mut out = Vec::with_capacity(total);
    let total_u16 = total as u16;

    for idx in 0..total {
        let start = idx * MAX_CHUNK_BYTES;
        let end = (start + MAX_CHUNK_BYTES).min(data.len());
        let slice = &data[start..end];

        let mut buf = BytesMut::with_capacity(CHUNK_HEADER_BYTES + slice.len());
        buf.put_u32(frame_id);
        buf.put_u16(idx as u16);
        buf.put_u16(total_u16);
        buf.extend_from_slice(slice);
        out.push(buf.freeze());
    }

    Ok(out)
}

/// Reassembles incoming chunks for the latest active frame ID, dropping older
/// incomplete frames so packet loss never leaks memory.
#[derive(Default)]
pub struct ChunkReassembler {
    active_frame_id: Option<u32>,
    expected_total: u16,
    parts: BTreeMap<u16, Bytes>,
}

impl ChunkReassembler {
    pub fn new() -> Self {
        Self::default()
    }

    /// Feeds one chunk packet. Returns `Ok(Some((frame_id, complete_bytes)))`
    /// once all chunks for that frame have been received.
    pub fn push(&mut self, mut packet: Bytes) -> Result<Option<(u32, Bytes)>, ChunkError> {
        if packet.len() < CHUNK_HEADER_BYTES {
            return Err(ChunkError::Truncated);
        }

        let frame_id = packet.get_u32();
        let index = packet.get_u16();
        let total = packet.get_u16();

        if total == 0 || total > MAX_CHUNKS_PER_FRAME || index >= total {
            return Err(ChunkError::InvalidMetadata { index, total });
        }

        match self.active_frame_id {
            Some(current) if frame_id < current => {
                // Drop late chunks belonging to an older frame.
                return Ok(None);
            }
            Some(current) if frame_id == current => {
                if self.expected_total != total {
                    return Err(ChunkError::InvalidMetadata { index, total });
                }
            }
            _ => {
                self.active_frame_id = Some(frame_id);
                self.expected_total = total;
                self.parts.clear();
            }
        }

        self.parts.insert(index, packet);

        if self.parts.len() == self.expected_total as usize {
            let mut joined = BytesMut::new();
            for chunk in self.parts.values() {
                joined.extend_from_slice(chunk);
            }
            self.parts.clear();
            self.expected_total = 0;
            return Ok(Some((frame_id, joined.freeze())));
        }

        Ok(None)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_and_reassembles_out_of_order_large_frame() {
        let payload: Vec<u8> = (0..150_000usize).map(|i| (i % 251) as u8).collect();
        let chunks = split_chunks(7, &payload).unwrap();
        assert_eq!(chunks.len(), 3);

        let mut rx = ChunkReassembler::new();
        assert!(rx.push(chunks[2].clone()).unwrap().is_none());
        assert!(rx.push(chunks[0].clone()).unwrap().is_none());
        let (fid, done) = rx.push(chunks[1].clone()).unwrap().expect("complete frame");
        assert_eq!(fid, 7);
        assert_eq!(done.as_ref(), payload.as_slice());
    }

    #[test]
    fn rejects_invalid_chunk_metadata() {
        let mut rx = ChunkReassembler::new();
        assert!(rx.push(Bytes::from_static(b"\x00\x01")).is_err());

        let mut bad = BytesMut::with_capacity(CHUNK_HEADER_BYTES);
        bad.put_u32(1);
        bad.put_u16(5); // index >= total
        bad.put_u16(3);
        assert!(matches!(
            rx.push(bad.freeze()),
            Err(ChunkError::InvalidMetadata { .. })
        ));
    }
}
