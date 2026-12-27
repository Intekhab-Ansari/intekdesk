use std::time::{Duration, Instant};

use bytes::Bytes;
use intekdesk_core::{
    capture_primary_screen, decode_frame_rle, derive_sas_code, downscale_bgra, encode_frame_rle,
    inject_input, lock_workstation, primary_screen_size, split_chunks, DeviceIdentity, Frame,
    FrameKind, HandshakeRole, InputEvent, NoiseSession, PermissionSet,
};
use intekdesk_server::SignalMessage;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;
use tracing::{info, warn};

fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn from_hex(s: &str) -> anyhow::Result<Vec<u8>> {
    if !s.len().is_multiple_of(2) {
        anyhow::bail!("odd-length hex payload");
    }
    let mut out = Vec::with_capacity(s.len() / 2);
    for i in (0..s.len()).step_by(2) {
        out.push(u8::from_str_radix(&s[i..i + 2], 16)?);
    }
    Ok(out)
}

fn run_self_test() -> anyhow::Result<()> {
    let id = DeviceIdentity::generate();
    let device_id = id.device_id();
    let pub_hex = to_hex(&id.public_key_bytes());
    let (w, h) = primary_screen_size()?;

    let t0 = Instant::now();
    let frame = capture_primary_screen()?;
    let capture_ms = t0.elapsed().as_secs_f64() * 1000.0;

    let t_enc = Instant::now();
    let scaled = downscale_bgra(&frame, 768);
    let compressed = encode_frame_rle(&scaled, true)?;
    let enc_ms = t_enc.elapsed().as_secs_f64() * 1000.0;
    let decoded = decode_frame_rle(compressed.clone())?;
    assert_eq!(decoded.bgra.len(), scaled.bgra.len());
    let ratio = (frame.bgra.len() as f64) / (compressed.len().max(1) as f64);

    // Encrypt a 64 KiB slice of the captured frame through a real Noise_XX session.
    let mut init = NoiseSession::new(HandshakeRole::Initiator)?;
    let mut resp = NoiseSession::new(HandshakeRole::Responder)?;
    let mut in_buf = [0u8; 1024];
    let mut out_buf = [0u8; 1024];

    let n1 = init.write_message(&[], &mut in_buf)?;
    resp.read_message(&in_buf[..n1], &mut out_buf)?;
    let n2 = resp.write_message(&[], &mut in_buf)?;
    init.read_message(&in_buf[..n2], &mut out_buf)?;
    let n3 = init.write_message(&[], &mut in_buf)?;
    resp.read_message(&in_buf[..n3], &mut out_buf)?;

    let (mut c_init, h_init) = init.into_transport()?;
    let (mut c_resp, h_resp) = resp.into_transport()?;
    let sas_a = derive_sas_code(&h_init);
    let sas_b = derive_sas_code(&h_resp);
    assert_eq!(sas_a, sas_b);

    let slice_len = frame.bgra.len().min(65_500);
    let wire = Frame {
        kind: FrameKind::Video,
        payload: Bytes::copy_from_slice(&frame.bgra[..slice_len]),
    }
    .encode()?;

    let t1 = Instant::now();
    let ct = c_init.encrypt(&wire)?;
    let pt = c_resp.decrypt(&ct)?;
    let crypto_ms = t1.elapsed().as_secs_f64() * 1000.0;
    assert_eq!(pt.len(), wire.len());

    println!("IntekDesk Host Self-Test: OK");
    println!("  Device ID        : {device_id}");
    println!("  Ed25519 PubKey   : {}...", &pub_hex[..16]);
    println!("  Primary Display  : {w} x {h}");
    println!(
        "  Captured Frame   : {} bytes ({:.2} ms)",
        frame.bgra.len(),
        capture_ms
    );
    println!(
        "  Scaled+RLE Frame : {}x{} -> {} bytes ({:.1}x smaller, {:.2} ms)",
        scaled.width,
        scaled.height,
        compressed.len(),
        ratio,
        enc_ms
    );
    println!("  E2EE SAS Code    : {sas_a}");
    println!(
        "  Noise_XX Roundtrip: {} bytes encrypted + decrypted ({:.2} ms)",
        wire.len(),
        crypto_ms
    );
    Ok(())
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt().with_env_filter("info").init();

    if std::env::args().any(|a| a == "--self-test") {
        return run_self_test();
    }

    let server_addr =
        std::env::var("INTEKDESK_SERVER").unwrap_or_else(|_| "127.0.0.1:21116".to_string());
    let identity = DeviceIdentity::generate();
    let device_id = identity.device_id();
    let pubkey_hex = to_hex(&identity.public_key_bytes());

    info!("Starting IntekDesk Host | Device ID: {device_id}");
    info!("Connecting to relay server: {server_addr}");

    let stream = TcpStream::connect(&server_addr).await?;
    let (reader, mut writer) = stream.into_split();
    let mut lines = BufReader::new(reader).lines();

    let reg = serde_json::to_string(&SignalMessage::Register {
        device_id: device_id.clone(),
        pubkey_hex,
    })?;
    writer.write_all(reg.as_bytes()).await?;
    writer.write_all(b"\n").await?;

    info!("Registered as {device_id}. Waiting for encrypted peer handshake...");

    let mut perms = PermissionSet {
        control_input: std::env::args().any(|a| a == "--allow-input"),
        ..PermissionSet::default()
    };
    let max_width: u32 = std::env::var("INTEKDESK_WIDTH")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(768);
    let target_fps: u64 = std::env::var("INTEKDESK_FPS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(10)
        .clamp(1, 60);

    let mut frame_timer = tokio::time::interval(Duration::from_millis(1000 / target_fps));
    let mut frame_id: u32 = 0;
    let mut handshake = Some(NoiseSession::new(HandshakeRole::Responder)?);
    let mut cipher = None;
    let mut active_peer: Option<String> = None;

    loop {
        tokio::select! {
            line_res = lines.next_line() => {
                let Some(line) = line_res? else { break };
                let Ok(msg) = serde_json::from_str::<SignalMessage>(&line) else {
                    continue;
                };

                let SignalMessage::RelayData {
                    from_id,
                    ciphertext_hex,
                    ..
                } = msg
                else {
                    continue;
                };

                let data = from_hex(&ciphertext_hex)?;

                if let Some(mut hs) = handshake.take() {
                    let mut out = [0u8; 1024];
                    hs.read_message(&data, &mut out)?;

                    if !hs.is_finished() {
                        let n = hs.write_message(&[], &mut out)?;
                        let reply = serde_json::to_string(&SignalMessage::RelayData {
                            from_id: device_id.clone(),
                            to_id: from_id,
                            ciphertext_hex: to_hex(&out[..n]),
                        })?;
                        writer.write_all(reply.as_bytes()).await?;
                        writer.write_all(b"\n").await?;
                        handshake = Some(hs);
                    } else {
                        let (c, hash) = hs.into_transport()?;
                        info!(
                            "E2EE session established with {from_id} | SAS: {} | streaming {max_width}px @ {target_fps} FPS",
                            derive_sas_code(&hash)
                        );
                        active_peer = Some(from_id);
                        cipher = Some(c);
                    }
                    continue;
                }

                if let Some(c) = cipher.as_mut() {
                    let pt = c.decrypt(&data)?;
                    let frame = Frame::decode(Bytes::from(pt))?;
                    match frame.kind {
                        FrameKind::Input if perms.control_input => {
                            let event: InputEvent = serde_json::from_slice(&frame.payload)?;
                            if let Err(err) = inject_input(&event) {
                                warn!("input injection error: {err}");
                            }
                        }
                        FrameKind::Control if frame.payload.as_ref() == b"LOCK" => {
                            let _ = lock_workstation();
                        }
                        FrameKind::Control => {
                            if let Ok(updated) = serde_json::from_slice::<PermissionSet>(&frame.payload) {
                                perms = updated;
                                info!("Updated live session permissions: {perms:?}");
                            }
                        }
                        _ => {}
                    }
                }
            }
            _ = frame_timer.tick(), if perms.view_screen && cipher.is_some() && active_peer.is_some() => {
                let Some(c) = cipher.as_mut() else { continue };
                let Some(peer_id) = active_peer.as_ref() else { continue };

                let Ok(raw) = capture_primary_screen() else { continue };
                let scaled = downscale_bgra(&raw, max_width);
                let Ok(encoded) = encode_frame_rle(&scaled, frame_id.is_multiple_of(30)) else { continue };
                let Ok(chunks) = split_chunks(frame_id, &encoded) else { continue };
                frame_id = frame_id.wrapping_add(1);

                for chunk in chunks {
                    let wire = Frame {
                        kind: FrameKind::Video,
                        payload: chunk,
                    }
                    .encode()?;
                    let ct = c.encrypt(&wire)?;
                    let pkt = serde_json::to_string(&SignalMessage::RelayData {
                        from_id: device_id.clone(),
                        to_id: peer_id.clone(),
                        ciphertext_hex: to_hex(&ct),
                    })?;
                    writer.write_all(pkt.as_bytes()).await?;
                    writer.write_all(b"\n").await?;
                }
            }
        }
    }

    Ok(())
}
