use tokio::net::TcpListener;
use tracing::info;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter("info")
        .init();

    let bind_addr = std::env::var("INTEKDESK_BIND").unwrap_or_else(|_| "0.0.0.0:21116".to_string());
    let ws_bind_addr = std::env::var("INTEKDESK_WS_BIND").unwrap_or_else(|_| {
        if let Ok(port) = std::env::var("PORT") {
            format!("0.0.0.0:{port}")
        } else {
            "0.0.0.0:21117".to_string()
        }
    });

    let tcp_listener = TcpListener::bind(&bind_addr).await?;
    let ws_listener = TcpListener::bind(&ws_bind_addr).await?;
    let registry = intekdesk_server::new_registry();

    info!("IntekDesk Signaling & Blind Relay (TCP) listening on {bind_addr}");
    info!("IntekDesk WebSocket Bridge (WS) listening on {ws_bind_addr}");
    info!("Zero session time limits enabled | End-to-end encrypted relay mode");

    let tcp_reg = registry.clone();
    let ws_reg = registry.clone();

    tokio::try_join!(
        intekdesk_server::serve_with_registry(tcp_listener, tcp_reg),
        intekdesk_server::ws::serve_ws(ws_listener, ws_reg),
    )?;

    Ok(())
}
