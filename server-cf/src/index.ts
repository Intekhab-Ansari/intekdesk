import { DurableObject } from 'cloudflare:workers';

export interface Env {
  RELAY_HUB: DurableObjectNamespace<RelayHub>;
}

interface PeerAttachment {
  deviceId: string;
  normId: string;
  pubkey: string;
  activePeer: string | null;
}

function normalizeId(raw: string): string {
  return raw.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
}

function randomNineDigitId(): string {
  const seg = () => String(100 + Math.floor(Math.random() * 900));
  return `${seg()}-${seg()}-${seg()}`;
}

export class RelayHub extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const upgrade = request.headers.get('Upgrade');
    if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
      const sockets = this.ctx.getWebSockets();
      return new Response(
        JSON.stringify({
          status: 'ok',
          service: 'intekdesk-cf-relay',
          connectedPeers: sockets.length,
        }),
        {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'access-control-allow-origin': '*',
          },
        }
      );
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      deviceId: '',
      normId: '',
      pubkey: '',
      activePeer: null,
    } satisfies PeerAttachment);

    return new Response(null, { status: 101, webSocket: client });
  }

  private getAttachment(ws: WebSocket): PeerAttachment {
    const att = ws.deserializeAttachment() as PeerAttachment | null;
    return (
      att ?? {
        deviceId: '',
        normId: '',
        pubkey: '',
        activePeer: null,
      }
    );
  }

  private setAttachment(ws: WebSocket, att: PeerAttachment): void {
    ws.serializeAttachment(att);
  }

  private findPeerSocket(normTarget: string): WebSocket | null {
    if (!normTarget) return null;
    for (const sock of this.ctx.getWebSockets()) {
      const att = this.getAttachment(sock);
      if (att.normId === normTarget) {
        return sock;
      }
    }
    return null;
  }

  private safeSend(ws: WebSocket, payload: unknown): boolean {
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(message) as Record<string, unknown>;
    } catch {
      return;
    }

    const type = String(msg.type || '');

    if (type === 'Register') {
      const requestedId = String(msg.device_id || '').trim();
      const pubkey = String(msg.pubkey_hex || '').trim();
      if (!requestedId) return;

      let finalId = requestedId;
      let normId = normalizeId(finalId);

      // Check for ID collision with a different device pubkey
      const existing = this.findPeerSocket(normId);
      if (existing && existing !== ws) {
        const existingAtt = this.getAttachment(existing);
        if (existingAtt.pubkey && pubkey && existingAtt.pubkey !== pubkey) {
          do {
            finalId = randomNineDigitId();
            normId = normalizeId(finalId);
          } while (this.findPeerSocket(normId) !== null);

          this.safeSend(ws, {
            type: 'IdConflict',
            assigned_id: finalId,
          });
        } else {
          // Same device reconnecting: clear activePeer before closing stale socket
          // so cleanupPeer does not send a false SessionEnd to the connected peer.
          const preservedPeer = existingAtt.activePeer;
          existingAtt.activePeer = null;
          this.setAttachment(existing, existingAtt);
          try {
            existing.close(1000, 'Replaced by new connection');
          } catch {
            // ignore
          }
          this.setAttachment(ws, {
            deviceId: finalId,
            normId,
            pubkey,
            activePeer: preservedPeer,
          });
          this.safeSend(ws, {
            type: 'Registered',
            device_id: finalId,
          });
          return;
        }
      }

      this.setAttachment(ws, {
        deviceId: finalId,
        normId,
        pubkey,
        activePeer: null,
      });

      this.safeSend(ws, {
        type: 'Registered',
        device_id: finalId,
      });
      return;
    }

    if (type === 'Heartbeat') {
      this.safeSend(ws, {
        type: 'HeartbeatAck',
        device_id: String(msg.device_id || ''),
      });
      return;
    }

    if (type === 'ConnectRequest') {
      const fromId = String(msg.from_id || '');
      const toId = String(msg.to_id || '');
      const target = this.findPeerSocket(normalizeId(toId));
      if (!target) {
        this.safeSend(ws, {
          type: 'ConnectResponse',
          from_id: toId,
          to_id: fromId,
          accepted: false,
          reason: 'Target device is offline or not registered on relay',
        });
        return;
      }
      this.safeSend(target, {
        type: 'ConnectRequest',
        from_id: fromId,
        to_id: toId,
        from_name: String(msg.from_name || `Device ${fromId}`),
        sas_code: String(msg.sas_code || ''),
      });
      return;
    }

    if (type === 'ConnectResponse') {
      const fromId = String(msg.from_id || '');
      const toId = String(msg.to_id || '');
      const accepted = Boolean(msg.accepted);
      const normFrom = normalizeId(fromId);
      const normTo = normalizeId(toId);
      const target = this.findPeerSocket(normTo);

      if (accepted && target) {
        const myAtt = this.getAttachment(ws);
        myAtt.activePeer = normTo;
        this.setAttachment(ws, myAtt);

        const peerAtt = this.getAttachment(target);
        peerAtt.activePeer = normFrom;
        this.setAttachment(target, peerAtt);
      }

      if (target) {
        this.safeSend(target, {
          type: 'ConnectResponse',
          from_id: fromId,
          to_id: toId,
          accepted,
          reason: msg.reason ?? null,
        });
      }
      return;
    }

    if (type === 'RelayData') {
      const toId = String(msg.to_id || '');
      const target = this.findPeerSocket(normalizeId(toId));
      if (target) {
        this.safeSend(target, {
          type: 'RelayData',
          from_id: String(msg.from_id || ''),
          to_id: toId,
          ciphertext_hex: String(msg.ciphertext_hex || ''),
        });
      }
      return;
    }

    if (type === 'SessionEnd') {
      const fromId = String(msg.from_id || '');
      const toId = String(msg.to_id || '');
      const myAtt = this.getAttachment(ws);
      myAtt.activePeer = null;
      this.setAttachment(ws, myAtt);

      const target = this.findPeerSocket(normalizeId(toId));
      if (target) {
        const peerAtt = this.getAttachment(target);
        peerAtt.activePeer = null;
        this.setAttachment(target, peerAtt);

        this.safeSend(target, {
          type: 'SessionEnd',
          from_id: fromId,
          to_id: toId,
        });
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    this.cleanupPeer(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.cleanupPeer(ws);
  }

  private cleanupPeer(ws: WebSocket): void {
    const att = this.getAttachment(ws);
    if (att.activePeer) {
      const peer = this.findPeerSocket(att.activePeer);
      if (peer) {
        const peerAtt = this.getAttachment(peer);
        if (peerAtt.activePeer === att.normId) {
          peerAtt.activePeer = null;
          this.setAttachment(peer, peerAtt);
          this.safeSend(peer, {
            type: 'SessionEnd',
            from_id: att.deviceId,
            to_id: peerAtt.deviceId,
          });
        }
      }
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const id = env.RELAY_HUB.idFromName('global-relay-v1');
    const stub = env.RELAY_HUB.get(id);
    return stub.fetch(request);
  },
};
