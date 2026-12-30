use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;
use serde::{Deserialize, Serialize};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{mpsc, RwLock};
use tracing::{info, warn};

pub mod ws;

/// Lightweight self-hostable IntekDesk Signaling + Blind Relay message envelope.
///
/// The server never holds session keys: `RelayData` carries end-to-end encrypted
/// or base64/hex payloads that only the two peers interpret.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum SignalMessage {
    Register {
        device_id: String,
        pubkey_hex: String,
    },
    Lookup {
        target_id: String,
    },
    ConnectRequest {
        from_id: String,
        to_id: String,
        #[serde(default)]
        from_name: String,
        #[serde(default)]
        sas_code: String,
    },
    ConnectResponse {
        from_id: String,
        to_id: String,
        accepted: bool,
        #[serde(default)]
        reason: Option<String>,
    },
    SessionEnd {
        from_id: String,
        to_id: String,
    },
    Offer {
        from_id: String,
        to_id: String,
        endpoint: String,
    },
    Answer {
        from_id: String,
        to_id: String,
        endpoint: String,
    },
    RelayData {
        from_id: String,
        to_id: String,
        ciphertext_hex: String,
    },
    PeerInfo {
        device_id: String,
        online: bool,
        endpoint: Option<String>,
    },
    IdConflict {
        requested_id: String,
        assigned_id: String,
    },
    Ping,
    Pong,
    Error {
        message: String,
    },
}

pub struct PeerEntry {
    pub addr: SocketAddr,
    pub pubkey_hex: String,
    pub tx: mpsc::UnboundedSender<String>,
    pub active_peer: Option<String>,
}

pub type Registry = Arc<RwLock<HashMap<String, PeerEntry>>>;

/// Normalize a device ID by stripping hyphens and whitespace so `482-917-034`
/// and `482917034` always resolve to the same peer entry.
pub fn normalize_id(id: &str) -> String {
    id.chars()
        .filter(|c| !c.is_whitespace() && *c != '-')
        .collect()
}

pub fn new_registry() -> Registry {
    Arc::new(RwLock::new(HashMap::new()))
}

/// Run the IntekDesk signaling and zero-knowledge blind relay loop on `listener`.
pub async fn serve(listener: TcpListener) -> anyhow::Result<()> {
    serve_with_registry(listener, new_registry()).await
}

/// Run the TCP signaling loop using a shared `Registry` (e.g. shared with WebSocket).
pub async fn serve_with_registry(listener: TcpListener, registry: Registry) -> anyhow::Result<()> {
    loop {
        let (stream, addr) = listener.accept().await?;
        let reg = Arc::clone(&registry);
        tokio::spawn(async move {
            if let Err(err) = handle_client(stream, addr, reg).await {
                warn!("client {addr} disconnected with error: {err}");
            }
        });
    }
}

pub async fn handle_signal_line(
    line: &str,
    addr: SocketAddr,
    registry: &Registry,
    tx: &mpsc::UnboundedSender<String>,
    registered_id: &mut Option<String>,
) -> anyhow::Result<()> {
    let msg: SignalMessage = match serde_json::from_str(line) {
        Ok(m) => m,
        Err(e) => {
            let err = serde_json::to_string(&SignalMessage::Error {
                message: format!("invalid JSON: {e}"),
            })?;
            let _ = tx.send(err);
            return Ok(());
        }
    };

    match msg {
        SignalMessage::Register {
            ref device_id,
            ref pubkey_hex,
        } => {
            let mut key = normalize_id(device_id);
            let mut final_id = device_id.clone();

            let collision = {
                let peers = registry.read().await;
                peers
                    .get(&key)
                    .map(|p| !p.tx.is_closed() && p.pubkey_hex != *pubkey_hex)
                    .unwrap_or(false)
            };

            if collision {
                let peers = registry.read().await;
                let mut seed = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .map(|d| d.as_nanos() as u64)
                    .unwrap_or(123456789);
                loop {
                    seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
                    let a = 100 + ((seed >> 16) % 900);
                    let b = 100 + ((seed >> 28) % 900);
                    let c = 100 + ((seed >> 40) % 900);
                    let candidate = format!("{a}-{b}-{c}");
                    let cand_key = normalize_id(&candidate);
                    if !peers.contains_key(&cand_key) {
                        final_id = candidate;
                        key = cand_key;
                        break;
                    }
                }
                let notice = serde_json::to_string(&SignalMessage::IdConflict {
                    requested_id: device_id.clone(),
                    assigned_id: final_id.clone(),
                })?;
                let _ = tx.send(notice);
                info!("ID collision for {device_id}; assigned unique {final_id} to {addr}");
            } else {
                info!("Registered peer {final_id} (key={key}) from {addr}");
            }

            *registered_id = Some(key.clone());
            registry.write().await.insert(
                key,
                PeerEntry {
                    addr,
                    pubkey_hex: pubkey_hex.clone(),
                    tx: tx.clone(),
                    active_peer: None,
                },
            );
        }
        SignalMessage::Lookup { ref target_id } => {
            let key = normalize_id(target_id);
            let peers = registry.read().await;
            let resp = match peers.get(&key) {
                Some(peer) => SignalMessage::PeerInfo {
                    device_id: target_id.clone(),
                    online: true,
                    endpoint: Some(peer.addr.to_string()),
                },
                None => SignalMessage::PeerInfo {
                    device_id: target_id.clone(),
                    online: false,
                    endpoint: None,
                },
            };
            let _ = tx.send(serde_json::to_string(&resp)?);
        }
        SignalMessage::ConnectRequest {
            ref from_id,
            ref to_id,
            ..
        } => {
            let from_key = normalize_id(from_id);
            let key = normalize_id(to_id);
            if from_key == key {
                let resp = SignalMessage::ConnectResponse {
                    from_id: to_id.clone(),
                    to_id: from_id.clone(),
                    accepted: false,
                    reason: Some("Cannot connect to your own Device ID".to_string()),
                };
                let _ = tx.send(serde_json::to_string(&resp)?);
                return Ok(());
            }
            let target_tx = registry.read().await.get(&key).map(|p| p.tx.clone());
            let delivered = match target_tx {
                Some(peer_tx) => peer_tx.send(line.to_string()).is_ok(),
                None => false,
            };
            if !delivered {
                registry.write().await.remove(&key);
                let resp = SignalMessage::ConnectResponse {
                    from_id: to_id.clone(),
                    to_id: from_id.clone(),
                    accepted: false,
                    reason: Some("Target device is offline or not registered on relay".to_string()),
                };
                let _ = tx.send(serde_json::to_string(&resp)?);
            }
        }
        SignalMessage::ConnectResponse {
            ref from_id,
            ref to_id,
            accepted,
            ..
        } => {
            let from_key = normalize_id(from_id);
            let to_key = normalize_id(to_id);
            if accepted {
                let mut peers = registry.write().await;
                if let Some(p) = peers.get_mut(&from_key) {
                    p.active_peer = Some(to_key.clone());
                }
                if let Some(p) = peers.get_mut(&to_key) {
                    p.active_peer = Some(from_key);
                }
                if let Some(peer) = peers.get(&to_key) {
                    let _ = peer.tx.send(line.to_string());
                }
            } else if let Some(peer) = registry.read().await.get(&to_key) {
                let _ = peer.tx.send(line.to_string());
            }
        }
        SignalMessage::SessionEnd {
            ref from_id,
            ref to_id,
        } => {
            let from_key = normalize_id(from_id);
            let to_key = normalize_id(to_id);
            let mut peers = registry.write().await;
            if let Some(p) = peers.get_mut(&from_key) {
                p.active_peer = None;
            }
            if let Some(p) = peers.get_mut(&to_key) {
                p.active_peer = None;
                let _ = p.tx.send(line.to_string());
            }
        }
        SignalMessage::Offer { ref to_id, .. }
        | SignalMessage::Answer { ref to_id, .. }
        | SignalMessage::RelayData { ref to_id, .. } => {
            let key = normalize_id(to_id);
            if let Some(peer) = registry.read().await.get(&key) {
                let _ = peer.tx.send(line.to_string());
            }
        }
        SignalMessage::Ping => {
            let _ = tx.send(serde_json::to_string(&SignalMessage::Pong)?);
        }
        _ => {}
    }

    Ok(())
}

async fn handle_client(stream: TcpStream, addr: SocketAddr, registry: Registry) -> anyhow::Result<()> {
    let (reader, mut writer) = stream.into_split();
    let mut lines = BufReader::new(reader).lines();
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();

    let writer_task = tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            if writer.write_all(msg.as_bytes()).await.is_err() {
                break;
            }
            if writer.write_all(b"\n").await.is_err() {
                break;
            }
        }
    });

    let mut registered_id: Option<String> = None;
    let mut loop_res: anyhow::Result<()> = Ok(());

    loop {
        match lines.next_line().await {
            Ok(Some(line)) => {
                if let Err(e) = handle_signal_line(&line, addr, &registry, &tx, &mut registered_id).await {
                    loop_res = Err(e);
                    break;
                }
            }
            Ok(None) => break,
            Err(e) => {
                loop_res = Err(e.into());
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
                    if let Ok(end_json) = serde_json::to_string(&SignalMessage::SessionEnd {
                        from_id: id.clone(),
                        to_id: peer_key.clone(),
                    }) {
                        let _ = peer.tx.send(end_json);
                    }
                }
            }
            info!("Peer {id} offline");
        }
    }
    writer_task.abort();
    loop_res
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_id_strips_hyphens_and_spaces() {
        assert_eq!(normalize_id("482-917-034"), "482917034");
        assert_eq!(normalize_id(" 130 691-393 "), "130691393");
    }

    #[test]
    fn test_ws_accept_key_rfc6455_vector() {
        // RFC 6455 Section 1.3 test vector
        assert_eq!(
            ws::compute_accept_key("dGhlIHNhbXBsZSBub25jZQ=="),
            "s3pPLMBiTxaQ9kYGzzhZRbK+xOo="
        );
    }

    #[tokio::test]
    async fn test_connect_request_offline_returns_rejected_response() {
        let reg = new_registry();
        let (tx, mut rx) = mpsc::unbounded_channel();
        let mut reg_id = None;
        let addr: SocketAddr = "127.0.0.1:50000".parse().unwrap();

        let req = serde_json::to_string(&SignalMessage::ConnectRequest {
            from_id: "482-917-034".into(),
            to_id: "130-691-393".into(),
            from_name: "Laptop".into(),
            sas_code: "130691".into(),
        })
        .unwrap();

        handle_signal_line(&req, addr, &reg, &tx, &mut reg_id)
            .await
            .unwrap();

        let reply = rx.recv().await.unwrap();
        let parsed: SignalMessage = serde_json::from_str(&reply).unwrap();
        match parsed {
            SignalMessage::ConnectResponse { accepted, reason, .. } => {
                assert!(!accepted);
                assert!(reason.unwrap().contains("offline"));
            }
            other => panic!("unexpected reply: {other:?}"),
        }
    }

    #[tokio::test]
    async fn test_connect_request_to_self_is_rejected() {
        let reg = new_registry();
        let (tx, mut rx) = mpsc::unbounded_channel();
        let mut reg_id = None;
        let addr: SocketAddr = "127.0.0.1:50001".parse().unwrap();

        let req = serde_json::to_string(&SignalMessage::ConnectRequest {
            from_id: "123-456-789".into(),
            to_id: "123456789".into(),
            from_name: "PC".into(),
            sas_code: "123456".into(),
        })
        .unwrap();

        handle_signal_line(&req, addr, &reg, &tx, &mut reg_id)
            .await
            .unwrap();

        let reply = rx.recv().await.unwrap();
        let parsed: SignalMessage = serde_json::from_str(&reply).unwrap();
        match parsed {
            SignalMessage::ConnectResponse { accepted, reason, .. } => {
                assert!(!accepted);
                assert!(reason.unwrap().contains("own Device ID"));
            }
            other => panic!("unexpected reply: {other:?}"),
        }
    }

    #[tokio::test]
    async fn test_register_collision_assigns_unique_id() {
        let reg = new_registry();
        let (tx1, _rx1) = mpsc::unbounded_channel();
        let (tx2, mut rx2) = mpsc::unbounded_channel();
        let mut reg_id1 = None;
        let mut reg_id2 = None;
        let addr1: SocketAddr = "127.0.0.1:50010".parse().unwrap();
        let addr2: SocketAddr = "127.0.0.1:50011".parse().unwrap();

        let r1 = serde_json::to_string(&SignalMessage::Register {
            device_id: "482-917-034".into(),
            pubkey_hex: "aaaa1111".into(),
        })
        .unwrap();
        handle_signal_line(&r1, addr1, &reg, &tx1, &mut reg_id1)
            .await
            .unwrap();

        let r2 = serde_json::to_string(&SignalMessage::Register {
            device_id: "482-917-034".into(),
            pubkey_hex: "bbbb2222".into(),
        })
        .unwrap();
        handle_signal_line(&r2, addr2, &reg, &tx2, &mut reg_id2)
            .await
            .unwrap();

        let reply = rx2.recv().await.unwrap();
        let parsed: SignalMessage = serde_json::from_str(&reply).unwrap();
        match parsed {
            SignalMessage::IdConflict {
                requested_id,
                assigned_id,
            } => {
                assert_eq!(requested_id, "482-917-034");
                assert_ne!(assigned_id, "482-917-034");
            }
            other => panic!("unexpected reply: {other:?}"),
        }
    }
}
