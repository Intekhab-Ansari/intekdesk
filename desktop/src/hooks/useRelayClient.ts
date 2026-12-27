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

export const RELAY_WS_STORAGE_KEY = 'intekdesk_relay_ws';
export const DEFAULT_RELAY_WS_URL = 'ws://127.0.0.1:21117';

export function useRelayClient(
  myDeviceId: string,
  myFingerprint: string,
  onAccepted: (peerId: string) => void,
  onRemoteEnd: (peerId: string) => void
) {
  const [relayUrl, setRelayUrl] = useState<string>(() => {
    return localStorage.getItem(RELAY_WS_STORAGE_KEY) || DEFAULT_RELAY_WS_URL;
  });
  const [relayStatus, setRelayStatus] = useState<RelayStatus>('connecting');
  const [incomingRequest, setIncomingRequest] = useState<IncomingConnectRequest | null>(null);
  const [outgoingState, setOutgoingState] = useState<OutgoingConnectState | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const onAcceptedRef = useRef(onAccepted);
  const onRemoteEndRef = useRef(onRemoteEnd);
  onAcceptedRef.current = onAccepted;
  onRemoteEndRef.current = onRemoteEnd;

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
          setRelayStatus('connected');
          ws.send(
            JSON.stringify({
              type: 'Register',
              device_id: myDeviceId,
              pubkey_hex: myFingerprint.replace(/[^0-9A-Fa-f]/g, ''),
            })
          );
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(String(event.data));
            if (msg.type === 'ConnectRequest') {
              setIncomingRequest({
                from_id: String(msg.from_id || ''),
                from_name: String(msg.from_name || `Device ${msg.from_id || ''}`),
                sas_code: String(msg.sas_code || ''),
              });
            } else if (msg.type === 'ConnectResponse') {
              if (msg.accepted) {
                setOutgoingState(null);
                onAcceptedRef.current(String(msg.from_id || ''));
              } else {
                setOutgoingState({
                  targetId: String(msg.from_id || ''),
                  status: 'rejected',
                  reason: String(msg.reason || 'Connection declined by remote device'),
                });
              }
            } else if (msg.type === 'SessionEnd') {
              onRemoteEndRef.current(String(msg.from_id || ''));
            }
          } catch {
            // Ignore malformed relay frames
          }
        };

        ws.onclose = () => {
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
        from_name: `IntekDesk PC (${myDeviceId})`,
        sas_code: sasCode,
      });
      if (!sent) {
        setOutgoingState({
          targetId,
          status: 'rejected',
          reason: `Relay server unreachable at ${relayUrl}. Start IntekDesk Server or check Self-Host Server settings.`,
        });
        return false;
      }
      setOutgoingState({
        targetId,
        status: 'waiting',
      });
      return true;
    },
    [myDeviceId, relayUrl, sendJson]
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
        onAcceptedRef.current(callerId);
      }
    },
    [incomingRequest, myDeviceId, sendJson]
  );

  const sendSessionEnd = useCallback(
    (peerId: string) => {
      sendJson({
        type: 'SessionEnd',
        from_id: myDeviceId,
        to_id: peerId,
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
    updateRelayUrl,
    requestConnection,
    respondToIncoming,
    sendSessionEnd,
    clearOutgoingState,
  };
}
