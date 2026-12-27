FROM rust:1.83-slim AS builder
WORKDIR /app
COPY Cargo.toml ./
COPY core ./core
COPY server ./server
RUN cargo build --release -p intekdesk-server

FROM debian:bookworm-slim
RUN useradd --system --create-home intekdesk
COPY --from=builder /app/target/release/intekdesk-server /usr/local/bin/intekdesk-server
USER intekdesk
EXPOSE 21116 21117
CMD ["intekdesk-server"]
