use tokio::net::TcpListener;
use tracing::info;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter("info")
        .init();

    let bind_addr = std::env::var("INTEKDESK_BIND").unwrap_or_else(|_| "0.0.0.0:21116".to_string());
    let listener = TcpListener::bind(&bind_addr).await?;

    info!("IntekDesk Signaling & Blind Relay server listening on {bind_addr}");
    info!("Zero session time limits enabled | End-to-end encrypted relay mode");

    intekdesk_server::serve(listener).await
}
