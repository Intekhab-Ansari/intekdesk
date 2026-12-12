use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;
use serde::{Deserialize, Serialize};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{mpsc, RwLock};
use tracing::{info, warn};

/// Lightweight self-hostable IntekDesk Signaling + Blind Relay message envelope.
///
/// The server never holds session keys: `RelayData` carries end-to-end encrypted
/// base64/binary payloads that only the two Noise-authenticated peers can decrypt.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
enum SignalMessage {
    Register {
        device_id: String,
        pubkey_hex: String,
    },
    Lookup {
        target_id: String,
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
    Error {
        message: String,
    },
}

struct PeerEntry {
    addr: SocketAddr,
    tx: mpsc::UnboundedSender<String>,
}

type Registry = Arc<RwLock<HashMap<String, PeerEntry>>>;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter("info")
        .init();

    let bind_addr = std::env::var("INTEKDESK_BIND").unwrap_or_else(|_| "0.0.0.0:21116".to_string());
    let listener = TcpListener::bind(&bind_addr).await?;
    let registry: Registry = Arc::new(RwLock::new(HashMap::new()));

    info!("IntekDesk Signaling & Blind Relay server listening on {bind_addr}");
    info!("Zero session time limits enabled | End-to-end encrypted relay mode");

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

    while let Some(line) = lines.next_line().await? {
        let msg: SignalMessage = match serde_json::from_str(&line) {
            Ok(m) => m,
            Err(e) => {
                let err = serde_json::to_string(&SignalMessage::Error {
                    message: format!("invalid JSON: {e}"),
                })?;
                let _ = tx.send(err);
                continue;
            }
        };

        match msg {
            SignalMessage::Register { device_id, .. } => {
                info!("Registered peer {device_id} from {addr}");
                registered_id = Some(device_id.clone());
                registry.write().await.insert(
                    device_id,
                    PeerEntry {
                        addr,
                        tx: tx.clone(),
                    },
                );
            }
            SignalMessage::Lookup { target_id } => {
                let peers = registry.read().await;
                let resp = match peers.get(&target_id) {
                    Some(peer) => SignalMessage::PeerInfo {
                        device_id: target_id,
                        online: true,
                        endpoint: Some(peer.addr.to_string()),
                    },
                    None => SignalMessage::PeerInfo {
                        device_id: target_id,
                        online: false,
                        endpoint: None,
                    },
                };
                let _ = tx.send(serde_json::to_string(&resp)?);
            }
            SignalMessage::Offer { ref to_id, .. }
            | SignalMessage::Answer { ref to_id, .. }
            | SignalMessage::RelayData { ref to_id, .. } => {
                if let Some(peer) = registry.read().await.get(to_id) {
                    let _ = peer.tx.send(line);
                }
            }
            _ => {}
        }
    }

    if let Some(id) = registered_id {
        registry.write().await.remove(&id);
        info!("Peer {id} offline");
    }
    writer_task.abort();
    Ok(())
}
