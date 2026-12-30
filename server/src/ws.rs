use std::net::SocketAddr;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::mpsc;
use tracing::{info, warn};

use crate::{handle_signal_line, normalize_id, Registry};

const WS_GUID: &str = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

/// Minimal pure-Rust SHA-1 (RFC 3174) used solely for the RFC 6455
/// `Sec-WebSocket-Accept` handshake header without adding external crates.
fn sha1_digest(input: &[u8]) -> [u8; 20] {
    let mut msg = input.to_vec();
    let bit_len = (msg.len() as u64) * 8;
    msg.push(0x80);
    while (msg.len() % 64) != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());

    let mut h0: u32 = 0x6745_2301;
    let mut h1: u32 = 0xEFCD_AB89;
    let mut h2: u32 = 0x98BA_DCFE;
    let mut h3: u32 = 0x1032_5476;
    let mut h4: u32 = 0xC3D2_E1F0;

    for chunk in msg.as_chunks::<64>().0 {
        let mut w = [0u32; 80];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..80 {
            w[i] = (w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]).rotate_left(1);
        }

        let (mut a, mut b, mut c, mut d, mut e) = (h0, h1, h2, h3, h4);
        for (i, &wi) in w.iter().enumerate() {
            let (f, k) = match i {
                0..=19 => ((b & c) | ((!b) & d), 0x5A82_7999u32),
                20..=39 => (b ^ c ^ d, 0x6ED9_EBA1u32),
                40..=59 => ((b & c) | (b & d) | (c & d), 0x8F1B_BCDCu32),
                _ => (b ^ c ^ d, 0xCA62_C1D6u32),
            };
            let temp = a
                .rotate_left(5)
                .wrapping_add(f)
                .wrapping_add(e)
                .wrapping_add(k)
                .wrapping_add(wi);
            e = d;
            d = c;
            c = b.rotate_left(30);
            b = a;
            a = temp;
        }

        h0 = h0.wrapping_add(a);
        h1 = h1.wrapping_add(b);
        h2 = h2.wrapping_add(c);
        h3 = h3.wrapping_add(d);
        h4 = h4.wrapping_add(e);
    }

    let mut out = [0u8; 20];
    out[0..4].copy_from_slice(&h0.to_be_bytes());
    out[4..8].copy_from_slice(&h1.to_be_bytes());
    out[8..12].copy_from_slice(&h2.to_be_bytes());
    out[12..16].copy_from_slice(&h3.to_be_bytes());
    out[16..20].copy_from_slice(&h4.to_be_bytes());
    out
}

fn base64_encode(data: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(data.len().div_ceil(3) * 4);
    for chunk in data.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((triple >> 6) & 0x3F) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(triple & 0x3F) as usize] as char
        } else {
            '='
        });
    }
    out
}

pub fn compute_accept_key(client_key: &str) -> String {
    let combined = format!("{}{}", client_key.trim(), WS_GUID);
    base64_encode(&sha1_digest(combined.as_bytes()))
}

fn encode_ws_frame(opcode: u8, payload: &[u8]) -> Vec<u8> {
    let mut frame = Vec::with_capacity(10 + payload.len());
    frame.push(0x80 | (opcode & 0x0F));
    let len = payload.len();
    if len < 126 {
        frame.push(len as u8);
    } else if len <= 65535 {
        frame.push(126);
        frame.extend_from_slice(&(len as u16).to_be_bytes());
    } else {
        frame.push(127);
        frame.extend_from_slice(&(len as u64).to_be_bytes());
    }
    frame.extend_from_slice(payload);
    frame
}

async fn read_ws_frame<R: AsyncReadExt + Unpin>(reader: &mut R) -> anyhow::Result<Option<(bool, u8, Vec<u8>)>> {
    let mut header = [0u8; 2];
    if reader.read_exact(&mut header).await.is_err() {
        return Ok(None);
    }
    let fin = (header[0] & 0x80) != 0;
    let opcode = header[0] & 0x0F;
    let masked = (header[1] & 0x80) != 0;
    let mut len = (header[1] & 0x7F) as u64;

    if len == 126 {
        let mut ext = [0u8; 2];
        reader.read_exact(&mut ext).await?;
        len = u16::from_be_bytes(ext) as u64;
    } else if len == 127 {
        let mut ext = [0u8; 8];
        reader.read_exact(&mut ext).await?;
        len = u64::from_be_bytes(ext);
    }

    if len > 4 * 1024 * 1024 {
        anyhow::bail!("WebSocket frame too large: {len}");
    }

    let mask_key = if masked {
        let mut k = [0u8; 4];
        reader.read_exact(&mut k).await?;
        Some(k)
    } else {
        None
    };

    let mut payload = vec![0u8; len as usize];
    if len > 0 {
        reader.read_exact(&mut payload).await?;
    }
    if let Some(k) = mask_key {
        for (i, byte) in payload.iter_mut().enumerate() {
            *byte ^= k[i % 4];
        }
    }

    Ok(Some((fin, opcode, payload)))
}

pub async fn serve_ws(listener: TcpListener, registry: Registry) -> anyhow::Result<()> {
    loop {
        let (stream, addr) = listener.accept().await?;
        let reg = registry.clone();
        tokio::spawn(async move {
            if let Err(err) = handle_ws_client(stream, addr, reg).await {
                warn!("WebSocket client {addr} disconnected: {err}");
            }
        });
    }
}

async fn handle_ws_client(mut stream: TcpStream, addr: SocketAddr, registry: Registry) -> anyhow::Result<()> {
    // Read HTTP Upgrade request headers up to \r\n\r\n
    let mut buf = Vec::with_capacity(2048);
    let mut tmp = [0u8; 1024];
    loop {
        let n = stream.read(&mut tmp).await?;
        if n == 0 {
            return Ok(());
        }
        buf.extend_from_slice(&tmp[..n]);
        if buf.windows(4).any(|w| w == b"\r\n\r\n") || buf.len() > 16 * 1024 {
            break;
        }
    }

    let req = String::from_utf8_lossy(&buf);
    let ws_key = req
        .lines()
        .find_map(|line| {
            let (name, val) = line.split_once(':')?;
            if name.trim().eq_ignore_ascii_case("Sec-WebSocket-Key") {
                Some(val.trim().to_string())
            } else {
                None
            }
        });

    let Some(key) = ws_key else {
        let body = r#"{"status":"ok","service":"intekdesk-relay"}"#;
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes()).await;
        return Ok(());
    };

    let accept = compute_accept_key(&key);
    let response = format!(
        "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n"
    );
    stream.write_all(response.as_bytes()).await?;

    let (mut reader, mut writer) = stream.into_split();
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();
    let (pong_tx, mut pong_rx) = mpsc::unbounded_channel::<Vec<u8>>();

    let writer_task = tokio::spawn(async move {
        let mut ping_interval = tokio::time::interval(std::time::Duration::from_secs(25));
        ping_interval.tick().await;
        loop {
            tokio::select! {
                Some(msg) = rx.recv() => {
                    let frame = encode_ws_frame(0x1, msg.as_bytes());
                    if writer.write_all(&frame).await.is_err() {
                        break;
                    }
                }
                Some(ping_payload) = pong_rx.recv() => {
                    let frame = encode_ws_frame(0xA, &ping_payload);
                    if writer.write_all(&frame).await.is_err() {
                        break;
                    }
                }
                _ = ping_interval.tick() => {
                    let frame = encode_ws_frame(0x9, b"hb");
                    if writer.write_all(&frame).await.is_err() {
                        break;
                    }
                }
                else => break,
            }
        }
    });

    let mut registered_id: Option<String> = None;
    let mut frag_buf: Vec<u8> = Vec::new();
    let mut frag_active = false;
    let mut loop_res: anyhow::Result<()> = Ok(());

    loop {
        match read_ws_frame(&mut reader).await {
            Ok(Some((fin, opcode, payload))) => match opcode {
                0x1 => {
                    if fin {
                        frag_buf.clear();
                        frag_active = false;
                        if let Ok(text) = String::from_utf8(payload) {
                            if let Err(e) = handle_signal_line(&text, addr, &registry, &tx, &mut registered_id).await {
                                loop_res = Err(e);
                                break;
                            }
                        }
                    } else {
                        frag_buf = payload;
                        frag_active = true;
                    }
                }
                0x0 => {
                    if frag_active {
                        if frag_buf.len() + payload.len() > 4 * 1024 * 1024 {
                            loop_res = Err(anyhow::anyhow!("Fragmented WebSocket message too large"));
                            break;
                        }
                        frag_buf.extend_from_slice(&payload);
                        if fin {
                            let full = std::mem::take(&mut frag_buf);
                            frag_active = false;
                            if let Ok(text) = String::from_utf8(full) {
                                if let Err(e) = handle_signal_line(&text, addr, &registry, &tx, &mut registered_id).await {
                                    loop_res = Err(e);
                                    break;
                                }
                            }
                        }
                    }
                }
                0x8 => break,
                0x9 => {
                    let _ = pong_tx.send(payload);
                }
                _ => {}
            },
            Ok(None) => break,
            Err(e) => {
                loop_res = Err(e);
                break;
            }
        }
    }

    if let Some(id) = registered_id {
        let key = normalize_id(&id);
        let mut peers = registry.write().await;
        if peers.get(&key).map(|p| p.tx.same_channel(&tx)).unwrap_or(false) {
            let removed = peers.remove(&key);
            if let Some(peer_key) = removed.and_then(|e| e.active_peer) {
                if let Some(peer) = peers.get_mut(&peer_key) {
                    peer.active_peer = None;
                    if let Ok(end_json) = serde_json::to_string(&crate::SignalMessage::SessionEnd {
                        from_id: id.clone(),
                        to_id: peer_key.clone(),
                    }) {
                        let _ = peer.tx.send(end_json);
                    }
                }
            }
            info!("WebSocket peer {id} offline");
        }
    }
    writer_task.abort();
    loop_res
}
