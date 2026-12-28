FROM rust:1-slim AS builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY core ./core
COPY server ./server
COPY host ./host
RUN cargo build --release --locked -p intekdesk-server

FROM debian:bookworm-slim
RUN useradd --system --create-home intekdesk
COPY --from=builder /app/target/release/intekdesk-server /usr/local/bin/intekdesk-server
USER intekdesk
EXPOSE 21116 21117
CMD ["intekdesk-server"]
