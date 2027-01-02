import { useCallback, useEffect, useRef, useState } from 'react';
import { logDiag } from '../utils/diagLog';

export type RelayStatus = 'connecting' | 'connected' | 'offline';

export interface IncomingConnectRequest {
  from_id: string;
  from_name: string;
  sas_code: string;
}

export interface OutgoingConnectState {
  targetId: string;
  status: 'waiting' | 'rejected';
  reason?: string;
}

export interface RemoteFrame {
  dataUrl?: string;
  blob?: Blob;
  fmt?: 'jpeg' | 'png';
  sharp?: boolean;
  lossless?: boolean;
  width: number;
  height: number;
  fps: number;
  seq?: number;
}

export interface TransportInfo {
  p2pOpen: boolean;
  dcBuffered: number;
  wsBuffered: number;
  peerBin: boolean;
  peerPng: boolean;
}

const BIN_FRAME_HEADER_BYTES = 16;
const BIN_MAGIC_0 = 0x49; // I
const BIN_MAGIC_1 = 0x44; // D
const BIN_MAGIC_2 = 0x46; // F
const BIN_MAGIC_3 = 0x31; // 1

export const RELAY_WS_STORAGE_KEY = 'intekdesk_relay_ws';
export const DEFAULT_RELAY_WS_URL = 'wss://intekdesk-relay.ansariintekhab47.workers.dev';

export function useRelayClient(
  myDeviceId: string,
  myDeviceName: string,
  myFingerprint: string,
  onAccepted: (peerId: string, role: 'viewer' | 'host') => void,
  onRemoteEnd: (peerId: string) => void,
  onIdAssigned?: (newId: string) => void
) {
  const [relayUrl, setRelayUrl] = useState<string>(() => {
    const saved = localStorage.getItem(RELAY_WS_STORAGE_KEY);
    const migrated = localStorage.getItem('intekdesk_relay_migrated_v3');
    const isOld =
      !saved ||
      saved === 'ws://127.0.0.1:21117' ||
      saved.startsWith('ws://192.168.') ||
      saved.includes('intekhab-relay.onrender.com') ||
      saved.includes('intekdesk-relay.onrender.com');
    if (saved && (migrated || !isOld) && !saved.includes('intekdesk-relay.onrender.com')) {
      return saved;
    }
    localStorage.setItem(RELAY_WS_STORAGE_KEY, DEFAULT_RELAY_WS_URL);
    localStorage.setItem('intekdesk_relay_migrated_v3', '1');
    return DEFAULT_RELAY_WS_URL;
  });
  const [relayStatus, setRelayStatus] = useState<RelayStatus>('connecting');
  const [incomingRequest, setIncomingRequest] = useState<IncomingConnectRequest | null>(null);
  const [outgoingState, setOutgoingState] = useState<OutgoingConnectState | null>(null);
  const [remoteFrame, setRemoteFrame] = useState<RemoteFrame | null>(null);
  const [p2pConnected, setP2pConnected] = useState(false);
  const frameStatsRef = useRef<{ lastTs: number; count: number; fps: number }>({
    lastTs: Date.now(),
    count: 0,
    fps: 0,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const p2pRef = useRef<{
    peerId: string;
    pc: RTCPeerConnection;
    controlDc: RTCDataChannel | null;
    videoDc: RTCDataChannel | null;
    pendingIce: RTCIceCandidateInit[];
  } | null>(null);
  const outgoingStateRef = useRef<OutgoingConnectState | null>(null);
  outgoingStateRef.current = outgoingState;
  const onAcceptedRef = useRef(onAccepted);
  const onRemoteEndRef = useRef(onRemoteEnd);
  const onIdAssignedRef = useRef(onIdAssigned);
  onAcceptedRef.current = onAccepted;
  onRemoteEndRef.current = onRemoteEnd;
  onIdAssignedRef.current = onIdAssigned;

  const sendJson = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    ws.send(JSON.stringify(payload));
    return true;
  }, []);

  const closeP2p = useCallback(() => {
    const cur = p2pRef.current;
    if (cur) {
      try {
        cur.controlDc?.close();
      } catch {
        // ignore
      }
      try {
        cur.videoDc?.close();
      } catch {
        // ignore
      }
      try {
        cur.pc.close();
      } catch {
        // ignore
      }
      p2pRef.current = null;
    }
    peerCapsRef.current = { bin: false, png: false };
    setP2pConnected(false);
  }, []);

  const peerCapsRef = useRef<{ bin: boolean; png: boolean }>({ bin: false, png: false });
  const binChunkBufRef = useRef<
    Map<
      number,
      {
        parts: Array<Uint8Array | null>;
        received: number;
        total: number;
        w: number;
        h: number;
        fmt: number;
        flags: number;
      }
    >
  >(new Map());

  const handleIncomingBinaryFrame = useCallback(
    (fromId: string, buf: ArrayBuffer) => {
      if (buf.byteLength <= BIN_FRAME_HEADER_BYTES) return;
      const view = new DataView(buf);
      if (
        view.getUint8(0) !== BIN_MAGIC_0 ||
        view.getUint8(1) !== BIN_MAGIC_1 ||
        view.getUint8(2) !== BIN_MAGIC_2 ||
        view.getUint8(3) !== BIN_MAGIC_3
      ) {
        return;
      }
      const seq = view.getUint32(4, true);
      const w = view.getUint16(8, true);
      const h = view.getUint16(10, true);
      const fmt = view.getUint8(12);
      const idx = view.getUint8(13);
      const total = view.getUint8(14);
      const flags = view.getUint8(15);
      if (total === 0 || idx >= total || total > 250) return;

      const slice = new Uint8Array(buf.slice(BIN_FRAME_HEADER_BYTES));
      const deliver = (parts: Array<Uint8Array | null>) => {
        if (outgoingStateRef.current?.status === 'waiting') {
          setOutgoingState(null);
          onAcceptedRef.current(String(fromId || outgoingStateRef.current.targetId), 'viewer');
        }
        let totalLen = 0;
        for (const part of parts) {
          if (!part) return;
          totalLen += part.byteLength;
        }
        const merged = new Uint8Array(totalLen);
        let offset = 0;
        for (const part of parts) {
          if (!part) return;
          merged.set(part, offset);
          offset += part.byteLength;
        }
        const isPng = fmt === 1;
        const blob = new Blob([merged], { type: isPng ? 'image/png' : 'image/jpeg' });
        const stats = frameStatsRef.current;
        if (!isPng) {
          stats.count += 1;
          const now = Date.now();
          if (now - stats.lastTs >= 1000) {
            stats.fps = Math.round((stats.count * 1000) / (now - stats.lastTs));
            stats.count = 0;
            stats.lastTs = now;
          }
        }
        setRemoteFrame({
          blob,
          fmt: isPng ? 'png' : 'jpeg',
          sharp: isPng || (flags & 2) !== 0,
          lossless: isPng || (flags & 1) !== 0,
          width: w || 1920,
          height: h || 1080,
          fps: stats.fps || 10,
          seq,
        });
      };

      if (total === 1) {
        deliver([slice]);
        return;
      }

      const map = binChunkBufRef.current;
      let entry = map.get(seq);
      if (!entry) {
        entry = {
          parts: new Array(total).fill(null),
          received: 0,
          total,
          w,
          h,
          fmt,
          flags,
        };
        map.set(seq, entry);
        if (map.size > 8) {
          const oldest = map.keys().next().value;
          if (oldest !== undefined) map.delete(oldest);
        }
      }
      if (!entry.parts[idx]) {
        entry.parts[idx] = slice;
        entry.received += 1;
      }
      if (entry.received === entry.total) {
        map.delete(seq);
        deliver(entry.parts);
      }
    },
    []
  );

  const handleIncomingPayload = useCallback(
    (fromId: string, p: Record<string, unknown>) => {
      if (p.kind === 'frame' && typeof p.jpeg === 'string') {
        if (outgoingStateRef.current?.status === 'waiting') {
          setOutgoingState(null);
          onAcceptedRef.current(String(fromId || outgoingStateRef.current.targetId), 'viewer');
        }
        const stats = frameStatsRef.current;
        stats.count += 1;
        const now = Date.now();
        if (now - stats.lastTs >= 1000) {
          stats.fps = Math.round((stats.count * 1000) / (now - stats.lastTs));
          stats.count = 0;
          stats.lastTs = now;
        }
        setRemoteFrame({
          dataUrl: `data:image/jpeg;base64,${p.jpeg}`,
          fmt: 'jpeg',
          sharp: true,
          lossless: false,
          width: Number(p.w) || 540,
          height: Number(p.h) || 1200,
          fps: stats.fps || 10,
          seq: typeof p.seq === 'number' ? p.seq : undefined,
        });
      } else if (p.kind === 'frame_ack' && typeof p.seq === 'number') {
        window.dispatchEvent(new CustomEvent('intekdesk-frame-ack', { detail: p.seq }));
      } else if (p.kind === 'heartbeat') {
        window.dispatchEvent(new CustomEvent('intekdesk-stream-heartbeat'));
      } else if (p.kind === 'stream_stopped') {
        window.dispatchEvent(new CustomEvent('intekdesk-stream-stopped'));
      } else if (p.kind === 'device_info') {
        const caps = p.caps as { bin?: boolean; png?: boolean } | undefined;
        if (caps && typeof caps === 'object') {
          peerCapsRef.current = {
            bin: Boolean(caps.bin),
            png: Boolean(caps.png),
          };
        }
        window.dispatchEvent(
          new CustomEvent('intekdesk-peer-info', {
            detail: {
              platform: typeof p.platform === 'string' ? p.platform : undefined,
              name: typeof p.name === 'string' ? p.name : undefined,
            },
          })
        );
      } else if (p.kind === 'force_refresh') {
        window.dispatchEvent(new CustomEvent('intekdesk-force-refresh'));
      } else if (p.kind === 'lock_pc') {
        const allowCtrl =
          (window as unknown as { __intekdeskHostAllowControl?: boolean })
            .__intekdeskHostAllowControl !== false;
        if (!allowCtrl) return;
        const tauri = (
          window as unknown as {
            __TAURI_INTERNALS__?: {
              invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
            };
          }
        ).__TAURI_INTERNALS__;
        tauri?.invoke?.('lock_local_device').catch(() => {});
      } else if (
        p.kind === 'mouse_move' ||
        p.kind === 'mouse_down' ||
        p.kind === 'mouse_up' ||
        p.kind === 'tap' ||
        p.kind === 'wheel' ||
        p.kind === 'key_down' ||
        p.kind === 'key_up'
      ) {
        const allowCtrl =
          (window as unknown as { __intekdeskHostAllowControl?: boolean })
            .__intekdeskHostAllowControl !== false;
        if (!allowCtrl) return;
        const tauri = (
          window as unknown as {
            __TAURI_INTERNALS__?: {
              invoke?: (cmd: string, args: Record<string, unknown>) => Promise<unknown>;
            };
          }
        ).__TAURI_INTERNALS__;
        tauri
          ?.invoke?.('inject_remote_input', {
            kind: String(p.kind),
            nx: typeof p.nx === 'number' ? p.nx : null,
            ny: typeof p.ny === 'number' ? p.ny : null,
            button: typeof p.button === 'number' ? p.button : null,
            dx: typeof p.dx === 'number' ? p.dx : null,
            dy: typeof p.dy === 'number' ? p.dy : null,
            keycode: typeof p.keycode === 'number' ? p.keycode : null,
          })
          .catch(() => {});
      }
    },
    []
  );

  const chunkBufRef = useRef<Map<number, { parts: string[]; received: number; total: number }>>(
    new Map()
  );
  const chunkIdRef = useRef(1);

  const wireDataChannel = useCallback(
    (dc: RTCDataChannel, peerId: string) => {
      dc.binaryType = 'arraybuffer';
      dc.onopen = () => {
        logDiag('p2p', `DC open label=${dc.label} peer=${peerId}`);
        const cur = p2pRef.current;
        if (cur && (cur.controlDc?.readyState === 'open' || cur.videoDc?.readyState === 'open')) {
          setP2pConnected(true);
        }
      };
      dc.onclose = () => {
        logDiag('p2p', `DC close label=${dc.label} peer=${peerId}`);
        const cur = p2pRef.current;
        if (cur && cur.controlDc?.readyState !== 'open' && cur.videoDc?.readyState !== 'open') {
          setP2pConnected(false);
        }
      };
      dc.onerror = () => {
        logDiag('p2p', `DC error label=${dc.label} peer=${peerId}`);
        try {
          dc.close();
        } catch {
          // ignore
        }
      };
      dc.onmessage = (ev) => {
        if (ev.data instanceof ArrayBuffer) {
          handleIncomingBinaryFrame(peerId, ev.data);
          return;
        }
        try {
          const p = JSON.parse(String(ev.data)) as Record<string, unknown>;
          if (p.kind === 'chunk' && typeof p.id === 'number' && typeof p.idx === 'number' && typeof p.total === 'number' && typeof p.data === 'string') {
            const map = chunkBufRef.current;
            let entry = map.get(p.id);
            if (!entry) {
              entry = { parts: new Array(p.total), received: 0, total: p.total };
              map.set(p.id, entry);
              if (map.size > 16) {
                const oldest = map.keys().next().value;
                if (oldest !== undefined) map.delete(oldest);
              }
            }
            if (!entry.parts[p.idx]) {
              entry.parts[p.idx] = p.data;
              entry.received += 1;
            }
            if (entry.received === entry.total) {
              map.delete(p.id);
              const full = JSON.parse(entry.parts.join('')) as Record<string, unknown>;
              handleIncomingPayload(peerId, full);
            }
            return;
          }
          handleIncomingPayload(peerId, p);
        } catch {
          // ignore
        }
      };
    },
    [handleIncomingBinaryFrame, handleIncomingPayload]
  );

  const createPeerConnection = useCallback(
    (peerId: string) => {
      closeP2p();
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      });
      const entry = {
        peerId: peerId.replace(/[-\s]/g, ''),
        pc,
        controlDc: null as RTCDataChannel | null,
        videoDc: null as RTCDataChannel | null,
        pendingIce: [] as RTCIceCandidateInit[],
      };
      p2pRef.current = entry;

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendJson({
            type: 'RelayData',
            from_id: myDeviceId,
            to_id: peerId,
            ciphertext_hex: JSON.stringify({
              kind: 'webrtc_ice',
              candidate: ev.candidate.toJSON(),
            }),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        logDiag('p2p', `PC state=${pc.connectionState} ice=${pc.iceConnectionState} peer=${peerId}`);
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
          setP2pConnected(false);
        }
      };

      return entry;
    },
    [closeP2p, myDeviceId, sendJson]
  );

  const startP2pHost = useCallback(
    async (peerId: string) => {
      try {
        const entry = createPeerConnection(peerId);
        const controlDc = entry.pc.createDataChannel('control', { ordered: true });
        const videoDc = entry.pc.createDataChannel('video', { ordered: true });
        entry.controlDc = controlDc;
        entry.videoDc = videoDc;
        wireDataChannel(controlDc, peerId);
        wireDataChannel(videoDc, peerId);

        const offer = await entry.pc.createOffer();
        await entry.pc.setLocalDescription(offer);
        sendJson({
          type: 'RelayData',
          from_id: myDeviceId,
          to_id: peerId,
          ciphertext_hex: JSON.stringify({
            kind: 'webrtc_offer',
            sdp: offer.sdp,
          }),
        });
      } catch {
        closeP2p();
      }
    },
    [closeP2p, createPeerConnection, myDeviceId, sendJson, wireDataChannel]
  );

  const handleWebRtcSignal = useCallback(
    async (fromId: string, p: Record<string, unknown>) => {
      try {
        if (p.kind === 'webrtc_offer' && typeof p.sdp === 'string') {
          const entry = createPeerConnection(fromId);
          entry.pc.ondatachannel = (ev) => {
            if (ev.channel.label === 'control') {
              entry.controlDc = ev.channel;
            } else if (ev.channel.label === 'video') {
              entry.videoDc = ev.channel;
            }
            wireDataChannel(ev.channel, fromId);
          };
          await entry.pc.setRemoteDescription({ type: 'offer', sdp: p.sdp });
          for (const ice of entry.pendingIce.splice(0)) {
            await entry.pc.addIceCandidate(ice).catch(() => {});
          }
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          sendJson({
            type: 'RelayData',
            from_id: myDeviceId,
            to_id: fromId,
            ciphertext_hex: JSON.stringify({
              kind: 'webrtc_answer',
              sdp: answer.sdp,
            }),
          });
        } else if (p.kind === 'webrtc_answer' && typeof p.sdp === 'string') {
          const cur = p2pRef.current;
          if (cur && cur.peerId === fromId.replace(/[-\s]/g, '')) {
            await cur.pc.setRemoteDescription({ type: 'answer', sdp: p.sdp });
            for (const ice of cur.pendingIce.splice(0)) {
              await cur.pc.addIceCandidate(ice).catch(() => {});
            }
          }
        } else if (p.kind === 'webrtc_ice' && p.candidate && typeof p.candidate === 'object') {
          const cur = p2pRef.current;
          if (cur && cur.peerId === fromId.replace(/[-\s]/g, '')) {
            const cand = p.candidate as RTCIceCandidateInit;
            if (cur.pc.remoteDescription) {
              await cur.pc.addIceCandidate(cand).catch(() => {});
            } else {
              cur.pendingIce.push(cand);
            }
          }
        }
      } catch {
        // fallback to relay automatically
      }
    },
    [createPeerConnection, myDeviceId, sendJson, wireDataChannel]
  );

  const handleIncomingRef = useRef(handleIncomingPayload);
  handleIncomingRef.current = handleIncomingPayload;
  const handleWebRtcRef = useRef(handleWebRtcSignal);
  handleWebRtcRef.current = handleWebRtcSignal;
  const closeP2pRef = useRef(closeP2p);
  closeP2pRef.current = closeP2p;

  useEffect(() => {
    let cancelled = false;
    let reconnectTimer: number | null = null;
    let heartbeatTimer: number | null = null;
    let lastActivityAt = Date.now();

    const connect = () => {
      if (cancelled) return;
      setRelayStatus('connecting');
      try {
        const ws = new WebSocket(relayUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) {
            ws.close();
            return;
          }
          lastActivityAt = Date.now();
          setRelayStatus('connected');
          ws.send(
            JSON.stringify({
              type: 'Register',
              device_id: myDeviceId,
              pubkey_hex: myFingerprint.replace(/[^0-9A-Fa-f]/g, ''),
            })
          );
          if (heartbeatTimer !== null) {
            window.clearInterval(heartbeatTimer);
          }
          heartbeatTimer = window.setInterval(() => {
            if (ws.readyState !== WebSocket.OPEN) return;
            if (Date.now() - lastActivityAt > 55000) {
              ws.close();
              return;
            }
            ws.send(JSON.stringify({ type: 'Ping' }));
          }, 20000);
        };

        ws.onmessage = (event) => {
          lastActivityAt = Date.now();
          try {
            const msg = JSON.parse(String(event.data));
            if (msg.type === 'Pong') {
              return;
            }
            if (msg.type === 'ConnectRequest') {
              setIncomingRequest({
                from_id: String(msg.from_id || ''),
                from_name: String(msg.from_name || `Device ${msg.from_id || ''}`),
                sas_code: String(msg.sas_code || ''),
              });
            } else if (msg.type === 'ConnectResponse') {
              if (msg.accepted) {
                setOutgoingState(null);
                onAcceptedRef.current(String(msg.from_id || ''), 'viewer');
              } else {
                setOutgoingState({
                  targetId: String(msg.from_id || ''),
                  status: 'rejected',
                  reason: String(msg.reason || 'Connection declined by remote device'),
                });
              }
            } else if (msg.type === 'RelayData') {
              const raw = String(msg.ciphertext_hex || '');
              const fromId = String(msg.from_id || '');
              if (raw.startsWith('{')) {
                try {
                  const p = JSON.parse(raw) as Record<string, unknown>;
                  if (
                    p.kind === 'webrtc_offer' ||
                    p.kind === 'webrtc_answer' ||
                    p.kind === 'webrtc_ice'
                  ) {
                    void handleWebRtcRef.current(fromId, p);
                  } else {
                    handleIncomingRef.current(fromId, p);
                  }
                } catch {
                  // Ignore non-JSON or encrypted relay payloads
                }
              }
            } else if (msg.type === 'IdConflict' && typeof msg.assigned_id === 'string') {
              onIdAssignedRef.current?.(msg.assigned_id);
            } else if (msg.type === 'SessionEnd') {
              logDiag('relay', `SessionEnd received from=${String(msg.from_id || '')}`);
              window.dispatchEvent(new CustomEvent('intekdesk-stream-stopped'));
              closeP2pRef.current();
              setRemoteFrame(null);
              onRemoteEndRef.current(String(msg.from_id || ''));
            }
          } catch {
            // Ignore malformed relay frames
          }
        };

        ws.onclose = (ev) => {
          logDiag('relay', `WS closed code=${ev.code} reason=${ev.reason || ''}`);
          if (heartbeatTimer !== null) {
            window.clearInterval(heartbeatTimer);
            heartbeatTimer = null;
          }
          if (wsRef.current === ws) {
            wsRef.current = null;
          }
          if (!cancelled) {
            setRelayStatus('offline');
            reconnectTimer = window.setTimeout(connect, 3000);
          }
        };

        ws.onerror = () => {
          logDiag('relay', 'WS error');
          setRelayStatus('offline');
        };
      } catch {
        setRelayStatus('offline');
        reconnectTimer = window.setTimeout(connect, 3000);
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [relayUrl, myDeviceId, myFingerprint]);

  const updateRelayUrl = useCallback((nextUrl: string) => {
    const trimmed = nextUrl.trim() || DEFAULT_RELAY_WS_URL;
    localStorage.setItem(RELAY_WS_STORAGE_KEY, trimmed);
    setRelayUrl(trimmed);
  }, []);

  const requestConnection = useCallback(
    (targetId: string, sasCode: string) => {
      const sent = sendJson({
        type: 'ConnectRequest',
        from_id: myDeviceId,
        to_id: targetId,
        from_name: myDeviceName.trim() || `PC (${myDeviceId})`,
        sas_code: sasCode,
      });
      if (!sent) {
        setOutgoingState({
          targetId,
          status: 'rejected',
          reason: `Server unreachable at ${relayUrl}. Check your internet connection or Connection Settings.`,
        });
        return false;
      }
      setOutgoingState({
        targetId,
        status: 'waiting',
      });
      return true;
    },
    [myDeviceId, myDeviceName, relayUrl, sendJson]
  );

  const respondToIncoming = useCallback(
    (accepted: boolean, reason?: string) => {
      if (!incomingRequest) return;
      sendJson({
        type: 'ConnectResponse',
        from_id: myDeviceId,
        to_id: incomingRequest.from_id,
        accepted,
        reason: reason ?? (accepted ? null : 'Declined by user'),
      });
      const callerId = incomingRequest.from_id;
      setIncomingRequest(null);
      if (accepted) {
        window.setTimeout(() => {
          sendJson({
            type: 'ConnectResponse',
            from_id: myDeviceId,
            to_id: callerId,
            accepted: true,
            reason: null,
          });
        }, 400);
        void startP2pHost(callerId);
        onAcceptedRef.current(callerId, 'host');
      }
    },
    [incomingRequest, myDeviceId, sendJson, startP2pHost]
  );

  const sendSessionEnd = useCallback(
    (peerId: string) => {
      logDiag('relay', `sendSessionEnd to=${peerId}`);
      const p2p = p2pRef.current;
      const normPeer = peerId.replace(/[-\s]/g, '');
      const stopJson = JSON.stringify({ kind: 'stream_stopped' });
      if (p2p && p2p.peerId === normPeer && p2p.controlDc?.readyState === 'open') {
        try {
          p2p.controlDc.send(stopJson);
        } catch {
          // ignore
        }
      }
      sendJson({
        type: 'RelayData',
        from_id: myDeviceId,
        to_id: peerId,
        ciphertext_hex: stopJson,
      });
      closeP2p();
      setRemoteFrame(null);
      sendJson({
        type: 'SessionEnd',
        from_id: myDeviceId,
        to_id: peerId,
      });
    },
    [closeP2p, myDeviceId, sendJson]
  );

  const sendRelayControl = useCallback(
    (peerId: string, payload: Record<string, unknown>) => {
      const p2p = p2pRef.current;
      const normPeer = peerId.replace(/[-\s]/g, '');
      if (p2p && p2p.peerId === normPeer) {
        const dc = payload.kind === 'frame' ? p2p.videoDc : p2p.controlDc;
        if (dc && dc.readyState === 'open') {
          if (payload.kind === 'frame' && dc.bufferedAmount > 1536 * 1024) {
            return false;
          }
          try {
            const jsonStr = JSON.stringify(payload);
            const CHUNK_SIZE = 32000;
            if (jsonStr.length <= CHUNK_SIZE) {
              dc.send(jsonStr);
            } else {
              const id = chunkIdRef.current++;
              const total = Math.ceil(jsonStr.length / CHUNK_SIZE);
              for (let idx = 0; idx < total; idx++) {
                const data = jsonStr.slice(idx * CHUNK_SIZE, (idx + 1) * CHUNK_SIZE);
                dc.send(JSON.stringify({ kind: 'chunk', id, idx, total, data }));
              }
            }
            return true;
          } catch {
            if (payload.kind === 'frame') {
              try {
                dc.close();
              } catch {
                // ignore
              }
            }
            // fall through to relay
          }
        }
      }

      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return false;
      }
      if (payload.kind === 'frame' && ws.bufferedAmount > 1024 * 1024) {
        return false;
      }
      return sendJson({
        type: 'RelayData',
        from_id: myDeviceId,
        to_id: peerId,
        ciphertext_hex: JSON.stringify(payload),
      });
    },
    [myDeviceId, sendJson]
  );

  const getTransportInfo = useCallback(
    (peerId: string): TransportInfo => {
      const p2p = p2pRef.current;
      const normPeer = peerId.replace(/[-\s]/g, '');
      const videoDc = p2p && p2p.peerId === normPeer ? p2p.videoDc : null;
      const p2pOpen = Boolean(videoDc && videoDc.readyState === 'open');
      const ws = wsRef.current;
      return {
        p2pOpen,
        dcBuffered: p2pOpen && videoDc ? videoDc.bufferedAmount : 0,
        wsBuffered: ws && ws.readyState === WebSocket.OPEN ? ws.bufferedAmount : 0,
        peerBin: peerCapsRef.current.bin,
        peerPng: peerCapsRef.current.png,
      };
    },
    []
  );

  const sendBinaryFrame = useCallback(
    (
      peerId: string,
      bytes: Uint8Array,
      meta: { seq: number; w: number; h: number; fmt: 'jpeg' | 'png'; flags: number }
    ): boolean => {
      const p2p = p2pRef.current;
      const normPeer = peerId.replace(/[-\s]/g, '');
      if (!p2p || p2p.peerId !== normPeer) return false;
      const dc = p2p.videoDc;
      if (!dc || dc.readyState !== 'open') return false;
      if (dc.bufferedAmount > 2048 * 1024) return false;
      const CHUNK_SIZE = 32000;
      const total = Math.ceil(bytes.byteLength / CHUNK_SIZE);
      if (total <= 0 || total > 250) return false;
      try {
        const fmtByte = meta.fmt === 'png' ? 1 : 0;
        for (let idx = 0; idx < total; idx++) {
          const start = idx * CHUNK_SIZE;
          const end = Math.min(bytes.byteLength, start + CHUNK_SIZE);
          const chunkLen = end - start;
          const pkt = new Uint8Array(BIN_FRAME_HEADER_BYTES + chunkLen);
          pkt[0] = BIN_MAGIC_0;
          pkt[1] = BIN_MAGIC_1;
          pkt[2] = BIN_MAGIC_2;
          pkt[3] = BIN_MAGIC_3;
          const view = new DataView(pkt.buffer);
          view.setUint32(4, meta.seq >>> 0, true);
          view.setUint16(8, meta.w & 0xffff, true);
          view.setUint16(10, meta.h & 0xffff, true);
          pkt[12] = fmtByte;
          pkt[13] = idx;
          pkt[14] = total;
          pkt[15] = meta.flags & 0xff;
          pkt.set(bytes.subarray(start, end), BIN_FRAME_HEADER_BYTES);
          dc.send(pkt);
        }
        return true;
      } catch {
        try {
          dc.close();
        } catch {
          // ignore
        }
        return false;
      }
    },
    []
  );

  const clearOutgoingState = useCallback(() => {
    setOutgoingState(null);
  }, []);

  return {
    relayUrl,
    relayStatus,
    incomingRequest,
    outgoingState,
    remoteFrame,
    p2pConnected,
    updateRelayUrl,
    requestConnection,
    respondToIncoming,
    sendSessionEnd,
    sendRelayControl,
    sendBinaryFrame,
    getTransportInfo,
    clearOutgoingState,
  };
}
