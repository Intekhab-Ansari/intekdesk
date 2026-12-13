use bytes::Bytes;
use intekdesk_core::{
    decode_frame_rle, derive_sas_code, encode_frame_rle, split_chunks, CapturedFrame,
    ChunkReassembler, DeviceIdentity, Frame, FrameKind, HandshakeRole, NoiseSession, PermissionSet,
};
use intekdesk_server::{serve, SignalMessage};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};

fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn from_hex(s: &str) -> Vec<u8> {
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&s[i..i + 2], 16).expect("valid hex byte"))
        .collect()
}

async fn send_msg(writer: &mut tokio::net::tcp::OwnedWriteHalf, msg: &SignalMessage) {
    let line = serde_json::to_string(msg).expect("serialize");
    writer.write_all(line.as_bytes()).await.unwrap();
    writer.write_all(b"\n").await.unwrap();
}

async fn recv_msg(reader: &mut BufReader<tokio::net::tcp::OwnedReadHalf>) -> SignalMessage {
    let mut line = String::new();
    let n = reader.read_line(&mut line).await.unwrap();
    assert!(n > 0, "unexpected EOF from relay server");
    serde_json::from_str(&line).expect("deserialize")
}

#[tokio::test]
async fn two_peers_handshake_and_exchange_e2ee_frame_via_blind_relay() {
    // 1. Boot real IntekDesk signaling + blind relay server on an ephemeral port.
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let server_task = tokio::spawn(async move {
        let _ = serve(listener).await;
    });

    // 2. Generate two cryptographic Ed25519 device identities.
    let peer_a = DeviceIdentity::generate();
    let peer_b = DeviceIdentity::generate();
    let id_a = peer_a.device_id();
    let id_b = peer_b.device_id();
    assert_ne!(id_a, id_b);

    // 3. Connect and register both peers with the relay.
    let (ra, mut wa) = TcpStream::connect(addr).await.unwrap().into_split();
    let (rb, mut wb) = TcpStream::connect(addr).await.unwrap().into_split();
    let mut ra = BufReader::new(ra);
    let mut rb = BufReader::new(rb);

    send_msg(
        &mut wa,
        &SignalMessage::Register {
            device_id: id_a.clone(),
            pubkey_hex: to_hex(&peer_a.public_key_bytes()),
        },
    )
    .await;
    send_msg(
        &mut wb,
        &SignalMessage::Register {
            device_id: id_b.clone(),
            pubkey_hex: to_hex(&peer_b.public_key_bytes()),
        },
    )
    .await;

    // Give the accept loop a brief moment to register both peers.
    tokio::time::sleep(std::time::Duration::from_millis(50)).await;

    // 4. Peer A looks up Peer B via signaling.
    send_msg(
        &mut wa,
        &SignalMessage::Lookup {
            target_id: id_b.clone(),
        },
    )
    .await;
    match recv_msg(&mut ra).await {
        SignalMessage::PeerInfo {
            device_id,
            online,
            endpoint,
        } => {
            assert_eq!(device_id, id_b);
            assert!(online);
            assert!(endpoint.is_some());
        }
        other => panic!("expected PeerInfo, got {other:?}"),
    }

    // 5. Perform full 3-message Noise_XX handshake through the blind relay.
    let mut init = NoiseSession::new(HandshakeRole::Initiator).unwrap();
    let mut resp = NoiseSession::new(HandshakeRole::Responder).unwrap();
    let mut hbuf = [0u8; 1024];

    // -> e
    let n1 = init.write_message(&[], &mut hbuf).unwrap();
    send_msg(
        &mut wa,
        &SignalMessage::RelayData {
            from_id: id_a.clone(),
            to_id: id_b.clone(),
            ciphertext_hex: to_hex(&hbuf[..n1]),
        },
    )
    .await;
    let msg1 = match recv_msg(&mut rb).await {
        SignalMessage::RelayData { ciphertext_hex, .. } => from_hex(&ciphertext_hex),
        other => panic!("expected RelayData #1, got {other:?}"),
    };
    resp.read_message(&msg1, &mut hbuf).unwrap();

    // <- e, ee, s, es
    let n2 = resp.write_message(&[], &mut hbuf).unwrap();
    send_msg(
        &mut wb,
        &SignalMessage::RelayData {
            from_id: id_b.clone(),
            to_id: id_a.clone(),
            ciphertext_hex: to_hex(&hbuf[..n2]),
        },
    )
    .await;
    let msg2 = match recv_msg(&mut ra).await {
        SignalMessage::RelayData { ciphertext_hex, .. } => from_hex(&ciphertext_hex),
        other => panic!("expected RelayData #2, got {other:?}"),
    };
    init.read_message(&msg2, &mut hbuf).unwrap();

    // -> s, se
    let n3 = init.write_message(&[], &mut hbuf).unwrap();
    send_msg(
        &mut wa,
        &SignalMessage::RelayData {
            from_id: id_a.clone(),
            to_id: id_b.clone(),
            ciphertext_hex: to_hex(&hbuf[..n3]),
        },
    )
    .await;
    let msg3 = match recv_msg(&mut rb).await {
        SignalMessage::RelayData { ciphertext_hex, .. } => from_hex(&ciphertext_hex),
        other => panic!("expected RelayData #3, got {other:?}"),
    };
    resp.read_message(&msg3, &mut hbuf).unwrap();

    // 6. Both peers derive identical 6-digit SAS verification codes.
    let (mut cipher_a, hash_a) = init.into_transport().unwrap();
    let (mut cipher_b, hash_b) = resp.into_transport().unwrap();
    assert_eq!(derive_sas_code(&hash_a), derive_sas_code(&hash_b));

    // 7. Send an encrypted IntekDesk Control Frame containing live session permissions.
    let perms = PermissionSet {
        view_screen: true,
        control_input: true,
        clipboard_sync: false,
        file_transfer: true,
        audio_stream: true,
        privacy_curtain: true,
    };
    let payload_json = serde_json::to_vec(&perms).unwrap();
    let encoded_frame = Frame {
        kind: FrameKind::Control,
        payload: Bytes::from(payload_json.clone()),
    }
    .encode()
    .unwrap();

    let ciphertext = cipher_a.encrypt(&encoded_frame).unwrap();
    let ciphertext_hex = to_hex(&ciphertext);

    // Zero-knowledge assertion: plaintext marker must NOT appear in relay bytes.
    assert!(!ciphertext_hex.contains(&to_hex(b"privacy_curtain")));

    send_msg(
        &mut wa,
        &SignalMessage::RelayData {
            from_id: id_a.clone(),
            to_id: id_b.clone(),
            ciphertext_hex,
        },
    )
    .await;

    let received_ct = match recv_msg(&mut rb).await {
        SignalMessage::RelayData { ciphertext_hex, .. } => from_hex(&ciphertext_hex),
        other => panic!("expected encrypted payload RelayData, got {other:?}"),
    };

    let decrypted = cipher_b.decrypt(&received_ct).unwrap();
    let decoded = Frame::decode(Bytes::from(decrypted)).unwrap();
    assert_eq!(decoded.kind, FrameKind::Control);
    let decoded_perms: PermissionSet = serde_json::from_slice(&decoded.payload).unwrap();
    assert!(decoded_perms.privacy_curtain);
    assert!(decoded_perms.control_input);
    assert!(!decoded_perms.clipboard_sync);

    // 8. Stream a multi-chunk compressed video frame (> Noise 65 KiB packet limit)
    //    through the encrypted blind relay and reconstruct exact pixels on Peer B.
    let synthetic = CapturedFrame {
        width: 320,
        height: 180,
        bgra: (0..320 * 180 * 4).map(|i| (i % 199) as u8).collect(),
    };
    let encoded_video = encode_frame_rle(&synthetic, true).unwrap();
    assert!(encoded_video.len() > 65_535, "exercise multi-chunk Noise path");

    let chunks = split_chunks(1, &encoded_video).unwrap();
    let mut rx = ChunkReassembler::new();
    let mut rebuilt = None;

    for chunk in chunks {
        let wire = Frame {
            kind: FrameKind::Video,
            payload: chunk,
        }
        .encode()
        .unwrap();
        let ct = cipher_a.encrypt(&wire).unwrap();
        send_msg(
            &mut wa,
            &SignalMessage::RelayData {
                from_id: id_a.clone(),
                to_id: id_b.clone(),
                ciphertext_hex: to_hex(&ct),
            },
        )
        .await;

        let got_ct = match recv_msg(&mut rb).await {
            SignalMessage::RelayData { ciphertext_hex, .. } => from_hex(&ciphertext_hex),
            other => panic!("expected video chunk RelayData, got {other:?}"),
        };
        let pt = cipher_b.decrypt(&got_ct).unwrap();
        let vframe = Frame::decode(Bytes::from(pt)).unwrap();
        assert_eq!(vframe.kind, FrameKind::Video);
        if let Some((_fid, complete)) = rx.push(vframe.payload).unwrap() {
            rebuilt = Some(complete);
        }
    }

    let decoded_video = decode_frame_rle(rebuilt.expect("reassembled video frame")).unwrap();
    assert_eq!(decoded_video.width, 320);
    assert_eq!(decoded_video.height, 180);
    assert_eq!(decoded_video.bgra, synthetic.bgra);

    server_task.abort();
}
