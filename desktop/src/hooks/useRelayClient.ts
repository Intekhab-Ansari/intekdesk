import { useCallback, useEffect, useRef, useState } from 'react';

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
  dataUrl: string;
  width: number;
  height: number;
  fps: number;
  seq?: number;
}

export const RELAY_WS_STORAGE_KEY = 'intekdesk_relay_ws';
export const DEFAULT_RELAY_WS_URL = 'wss://intekdesk-relay.onrender.com';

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
    const migrated = localStorage.getItem('intekdesk_relay_migrated_v2');
    const isOldLocal =
      !saved ||
      saved === 'ws://127.0.0.1:21117' ||
      saved.startsWith('ws://192.168.') ||
      saved.includes('intekhab-relay.onrender.com');
    if (saved && (migrated || !isOldLocal) && !saved.includes('intekhab-relay.onrender.com')) {
      return saved;
    }
    localStorage.setItem(RELAY_WS_STORAGE_KEY, DEFAULT_RELAY_WS_URL);
    localStorage.setItem('intekdesk_relay_migrated_v2', '1');
    return DEFAULT_RELAY_WS_URL;
  });
  const [relayStatus, setRelayStatus] = useState<RelayStatus>('connecting');
  const [incomingRequest, setIncomingRequest] = useState<IncomingConnectRequest | null>(null);
  const [outgoingState, setOutgoingState] = useState<OutgoingConnectState | null>(null);
  const [remoteFrame, setRemoteFrame] = useState<RemoteFrame | null>(null);
  const frameStatsRef = useRef<{ lastTs: number; count: number; fps: number }>({
    lastTs: Date.now(),
    count: 0,
    fps: 0,
  });

  const wsRef = useRef<WebSocket | null>(null);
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
              if (raw.startsWith('{')) {
                try {
                  const p = JSON.parse(raw);
                  if (p.kind === 'frame' && typeof p.jpeg === 'string') {
                    if (outgoingStateRef.current?.status === 'waiting') {
                      setOutgoingState(null);
                      onAcceptedRef.current(String(msg.from_id || outgoingStateRef.current.targetId), 'viewer');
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
                      width: Number(p.w) || 540,
                      height: Number(p.h) || 1200,
                      fps: stats.fps || 10,
                      seq: typeof p.seq === 'number' ? p.seq : undefined,
                    });
                  } else if (p.kind === 'frame_ack' && typeof p.seq === 'number') {
                    window.dispatchEvent(
                      new CustomEvent('intekdesk-frame-ack', { detail: p.seq })
                    );
                  } else if (
                    p.kind === 'mouse_move' ||
                    p.kind === 'mouse_down' ||
                    p.kind === 'mouse_up' ||
                    p.kind === 'tap' ||
                    p.kind === 'wheel' ||
                    p.kind === 'key_down' ||
                    p.kind === 'key_up'
                  ) {
                    const tauri = (
                      window as unknown as {
                        __TAURI_INTERNALS__?: {
                          invoke?: (cmd: string, args: Record<string, unknown>) => Promise<unknown>;
                        };
                      }
                    ).__TAURI_INTERNALS__;
                    tauri?.invoke?.('inject_remote_input', {
                      kind: String(p.kind),
                      nx: typeof p.nx === 'number' ? p.nx : null,
                      ny: typeof p.ny === 'number' ? p.ny : null,
                      button: typeof p.button === 'number' ? p.button : null,
                      dx: typeof p.dx === 'number' ? p.dx : null,
                      dy: typeof p.dy === 'number' ? p.dy : null,
                      keycode: typeof p.keycode === 'number' ? p.keycode : null,
                    }).catch(() => {});
                  }
                } catch {
                  // Ignore non-JSON or encrypted relay payloads
                }
              }
            } else if (msg.type === 'IdConflict' && typeof msg.assigned_id === 'string') {
              onIdAssignedRef.current?.(msg.assigned_id);
            } else if (msg.type === 'SessionEnd') {
              setRemoteFrame(null);
              onRemoteEndRef.current(String(msg.from_id || ''));
            }
          } catch {
            // Ignore malformed relay frames
          }
        };

        ws.onclose = () => {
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
        onAcceptedRef.current(callerId, 'host');
      }
    },
    [incomingRequest, myDeviceId, sendJson]
  );

  const sendSessionEnd = useCallback(
    (peerId: string) => {
      setRemoteFrame(null);
      sendJson({
        type: 'SessionEnd',
        from_id: myDeviceId,
        to_id: peerId,
      });
    },
    [myDeviceId, sendJson]
  );

  const sendRelayControl = useCallback(
    (peerId: string, payload: Record<string, unknown>) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return false;
      }
      if (payload.kind === 'frame' && ws.bufferedAmount > 256 * 1024) {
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

  const clearOutgoingState = useCallback(() => {
    setOutgoingState(null);
  }, []);

  return {
    relayUrl,
    relayStatus,
    incomingRequest,
    outgoingState,
    remoteFrame,
    updateRelayUrl,
    requestConnection,
    respondToIncoming,
    sendSessionEnd,
    sendRelayControl,
    clearOutgoingState,
  };
}
