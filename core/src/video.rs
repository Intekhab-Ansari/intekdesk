//! Lightweight, self-owned frame downscaling and lossless RLE compression codec.
//!
//! Used as the dependency-free baseline video pipeline for IntekDesk before
//! hardware codecs (NVENC / VideoToolbox / VA-API / MediaCodec) are attached.

use bytes::{Buf, BufMut, Bytes, BytesMut};
use thiserror::Error;

use crate::platform::CapturedFrame;

/// Header layout: width(u32) + height(u32) + keyframe(u8) = 9 bytes.
pub const VIDEO_HEADER_BYTES: usize = 9;
/// Safety cap on decoded frame dimensions to guard against allocation DoS.
pub const MAX_VIDEO_DIMENSION: u32 = 8192;

#[derive(Debug, Error)]
pub enum VideoError {
    #[error("invalid video dimensions: {0}x{1}")]
    InvalidDimensions(u32, u32),
    #[error("video packet truncated")]
    Truncated,
    #[error("decoded pixel stream length mismatch")]
    LengthMismatch,
}

#[derive(Debug, Clone)]
pub struct DecodedVideoFrame {
    pub width: u32,
    pub height: u32,
    pub keyframe: bool,
    pub bgra: Vec<u8>,
}

/// Downscales a BGRA32 frame proportionally so its width does not exceed `max_width`.
pub fn downscale_bgra(frame: &CapturedFrame, max_width: u32) -> CapturedFrame {
    if frame.width == 0 || frame.height == 0 || frame.width <= max_width || max_width == 0 {
        return frame.clone();
    }

    let src_w = frame.width as usize;
    let src_h = frame.height as usize;
    let out_w = max_width as usize;
    let out_h = ((frame.height as u64 * max_width as u64) / frame.width as u64).max(1) as usize;
    let mut out = vec![0u8; out_w * out_h * 4];

    // Fixed-point 8-bit bilinear interpolation so thin text strokes never disappear.
    let x_step = if out_w > 1 { ((src_w - 1) << 8) / (out_w - 1) } else { 0 };
    let y_step = if out_h > 1 { ((src_h - 1) << 8) / (out_h - 1) } else { 0 };

    for y in 0..out_h {
        let sy_fp = y * y_step;
        let y0 = (sy_fp >> 8).min(src_h - 1);
        let y1 = (y0 + 1).min(src_h - 1);
        let fy = sy_fp & 0xFF;
        let iy = 256 - fy;

        let row0 = y0 * src_w * 4;
        let row1 = y1 * src_w * 4;
        let dst_row = y * out_w * 4;

        for x in 0..out_w {
            let sx_fp = x * x_step;
            let x0 = (sx_fp >> 8).min(src_w - 1);
            let x1 = (x0 + 1).min(src_w - 1);
            let fx = sx_fp & 0xFF;
            let ix = 256 - fx;

            let w00 = ix * iy;
            let w10 = fx * iy;
            let w01 = ix * fy;
            let w11 = fx * fy;

            let p00 = row0 + x0 * 4;
            let p10 = row0 + x1 * 4;
            let p01 = row1 + x0 * 4;
            let p11 = row1 + x1 * 4;
            let dst = dst_row + x * 4;

            for c in 0..4 {
                let val = (frame.bgra[p00 + c] as usize * w00
                    + frame.bgra[p10 + c] as usize * w10
                    + frame.bgra[p01 + c] as usize * w01
                    + frame.bgra[p11 + c] as usize * w11
                    + 32768)
                    >> 16;
                out[dst + c] = val as u8;
            }
        }
    }

    CapturedFrame {
        width: out_w as u32,
        height: out_h as u32,
        bgra: out,
    }
}

/// Compresses a BGRA32 frame using 4-byte pixel Run-Length Encoding (RLE).
///
/// Each run is encoded as `count: u8 (1..=255)` followed by `[B, G, R, A]`.
/// Desktop UI screens typically compress significantly with minimal CPU cost.
pub fn encode_frame_rle(frame: &CapturedFrame, keyframe: bool) -> Result<Bytes, VideoError> {
    if frame.width == 0
        || frame.height == 0
        || frame.width > MAX_VIDEO_DIMENSION
        || frame.height > MAX_VIDEO_DIMENSION
    {
        return Err(VideoError::InvalidDimensions(frame.width, frame.height));
    }

    let expected = (frame.width as usize) * (frame.height as usize) * 4;
    if frame.bgra.len() != expected {
        return Err(VideoError::LengthMismatch);
    }

    let mut out = BytesMut::with_capacity(VIDEO_HEADER_BYTES + expected / 4);
    out.put_u32(frame.width);
    out.put_u32(frame.height);
    out.put_u8(u8::from(keyframe));

    let mut i = 0;
    while i < frame.bgra.len() {
        let pixel = &frame.bgra[i..i + 4];
        let mut run = 1u8;
        while run < u8::MAX && i + (run as usize + 1) * 4 <= frame.bgra.len() {
            let next_start = i + (run as usize) * 4;
            if &frame.bgra[next_start..next_start + 4] == pixel {
                run += 1;
            } else {
                break;
            }
        }
        out.put_u8(run);
        out.extend_from_slice(pixel);
        i += (run as usize) * 4;
    }

    Ok(out.freeze())
}

/// Decodes an RLE-compressed frame with strict dimension and length validation.
pub fn decode_frame_rle(mut data: Bytes) -> Result<DecodedVideoFrame, VideoError> {
    if data.len() < VIDEO_HEADER_BYTES {
        return Err(VideoError::Truncated);
    }

    let width = data.get_u32();
    let height = data.get_u32();
    let keyframe = data.get_u8() != 0;

    if width == 0 || height == 0 || width > MAX_VIDEO_DIMENSION || height > MAX_VIDEO_DIMENSION {
        return Err(VideoError::InvalidDimensions(width, height));
    }

    let expected = (width as usize) * (height as usize) * 4;
    let mut bgra = Vec::with_capacity(expected);

    while data.has_remaining() {
        if data.remaining() < 5 {
            return Err(VideoError::Truncated);
        }
        let run = data.get_u8() as usize;
        if run == 0 {
            return Err(VideoError::LengthMismatch);
        }
        let b = data.get_u8();
        let g = data.get_u8();
        let r = data.get_u8();
        let a = data.get_u8();

        if bgra.len() + run * 4 > expected {
            return Err(VideoError::LengthMismatch);
        }
        for _ in 0..run {
            bgra.extend_from_slice(&[b, g, r, a]);
        }
    }

    if bgra.len() != expected {
        return Err(VideoError::LengthMismatch);
    }

    Ok(DecodedVideoFrame {
        width,
        height,
        keyframe,
        bgra,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn downscale_and_rle_roundtrip_compresses_ui_frame() {
        let width = 640u32;
        let height = 360u32;
        // Simulated flat desktop background (should compress drastically).
        let bgra = vec![24u8; (width * height * 4) as usize];
        let raw = CapturedFrame {
            width,
            height,
            bgra,
        };

        let scaled = downscale_bgra(&raw, 320);
        assert_eq!(scaled.width, 320);
        assert_eq!(scaled.height, 180);

        let encoded = encode_frame_rle(&scaled, true).unwrap();
        assert!(
            encoded.len() < scaled.bgra.len() / 20,
            "expected strong RLE compression on solid UI frame"
        );

        let decoded = decode_frame_rle(encoded).unwrap();
        assert_eq!(decoded.width, 320);
        assert_eq!(decoded.height, 180);
        assert!(decoded.keyframe);
        assert_eq!(decoded.bgra, scaled.bgra);
    }

    #[test]
    fn rejects_malformed_and_oversized_video_packets() {
        assert!(decode_frame_rle(Bytes::from_static(b"\x00\x01")).is_err());

        let mut huge = BytesMut::with_capacity(VIDEO_HEADER_BYTES);
        huge.put_u32(MAX_VIDEO_DIMENSION + 1);
        huge.put_u32(100);
        huge.put_u8(1);
        assert!(matches!(
            decode_frame_rle(huge.freeze()),
            Err(VideoError::InvalidDimensions(_, _))
        ));
    }
}
