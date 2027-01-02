import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Gamepad2,
  GripVertical,
  Home,
  Keyboard,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  MousePointer2,
  PhoneOff,
  RefreshCw,
  Scan,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { RemoteFrame, TransportInfo } from '../hooks/useRelayClient';
import { logDiag } from '../utils/diagLog';
import { Device, SessionPermissions } from '../types';

type QualityPreset = 'auto' | 'ultra' | 'balanced' | 'fast';

function bytesToBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.byteLength, i + CHUNK)));
  }
  return btoa(binary);
}

function fastFrameHash(bytes: Uint8Array): string {
  const len = bytes.byteLength;
  if (len === 0) return '0';
  let h1 = 2166136261 >>> 0;
  let h2 = 5381 >>> 0;
  const step = Math.max(1, Math.floor(len / 96));
  for (let i = 0; i < len; i += step) {
    const b = bytes[i];
    h1 = Math.imul(h1 ^ b, 16777619) >>> 0;
    h2 = ((h2 << 5) + h2 + b) >>> 0;
  }
  // Include tail bytes too so small changes near end of frame are always caught
  for (let i = Math.max(0, len - 16); i < len; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 16777619) >>> 0;
  }
  return `${len}:${h1.toString(16)}:${h2.toString(16)}`;
}

interface SessionOverlayProps {
  device: Device;
  role?: 'viewer' | 'host';
  p2pConnected?: boolean;
  relayUrl?: string;
  myDeviceId?: string;
  permissions: SessionPermissions;
  remoteFrame: RemoteFrame | null;
  sessionEndedMessage?: string | null;
  onSendControl: (payload: Record<string, unknown>) => boolean | void;
  onSendBinaryFrame?: (
    bytes: Uint8Array,
    meta: { seq: number; w: number; h: number; fmt: 'jpeg' | 'png'; flags: number }
  ) => boolean;
  getTransportInfo?: () => TransportInfo;
  onTogglePermission: (key: keyof SessionPermissions) => void;
  onDisconnect: () => void;
}

export function SessionOverlay({
  device,
  role = 'viewer',
  p2pConnected = false,
  relayUrl = '',
  myDeviceId = '',
  permissions,
  remoteFrame,
  sessionEndedMessage = null,
  onSendControl,
  onSendBinaryFrame,
  getTransportInfo,
  onTogglePermission,
  onDisconnect,
}: SessionOverlayProps) {
  const [showDrawer, setShowDrawer] = useState(false);
  const [showKeysMenu, setShowKeysMenu] = useState(false);
  const [shotSaved, setShotSaved] = useState(false);
  const [showKeyMapper, setShowKeyMapper] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toolbarExpanded, setToolbarExpanded] = useState(true);
  const [hudOffset, setHudOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const hudDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const [fitMode, setFitMode] = useState<'fit' | 'fill'>('fit');
  const [streamQuality, setStreamQuality] = useState<QualityPreset>(() => {
    const saved = localStorage.getItem('intekdesk_stream_quality');
    return saved === 'auto' || saved === 'ultra' || saved === 'balanced' || saved === 'fast'
      ? saved
      : 'auto';
  });
  const streamQualityRef = useRef(streamQuality);
  streamQualityRef.current = streamQuality;
  const onSendBinaryFrameRef = useRef(onSendBinaryFrame);
  onSendBinaryFrameRef.current = onSendBinaryFrame;
  const getTransportInfoRef = useRef(getTransportInfo);
  getTransportInfoRef.current = getTransportInfo;
  const [streamEndedReason, setStreamEndedReason] = useState<string | null>(null);
  const lastStreamActivityRef = useRef<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [startedAtLabel] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const [hostSharing, setHostSharing] = useState(false);
  const [hostMode, setHostMode] = useState<'native' | 'browser' | null>(null);
  const [hostError, setHostError] = useState<string | null>(null);
  const [hostStats, setHostStats] = useState<{ sent: number; lastKb: number }>({ sent: 0, lastKb: 0 });
  const hostVideoRef = useRef<HTMLVideoElement | null>(null);
  const hostStreamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; nx: number; ny: number } | null>(null);
  const activeButtonsRef = useRef<Set<number>>(new Set());
  const lastPointerNormRef = useRef<{ nx: number; ny: number }>({ nx: 0.5, ny: 0.5 });
  const lastMoveSentRef = useRef<number>(0);
  const onSendControlRef = useRef(onSendControl);
  onSendControlRef.current = onSendControl;

  const startHostCapture = async () => {
    setHostError(null);
    const tauri = (
      window as unknown as {
        __TAURI_INTERNALS__?: {
          invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
        };
      }
    ).__TAURI_INTERNALS__;

    if (tauri?.invoke) {
      setHostMode('native');
      setHostSharing(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 15, max: 24 },
        } as MediaTrackConstraints,
        audio: false,
        preferCurrentTab: false,
        selfBrowserSurface: 'exclude',
        surfaceSwitching: 'exclude',
      } as DisplayMediaStreamOptions);
      hostStreamRef.current = stream;
      setHostMode('browser');
      setHostSharing(true);
      if (hostVideoRef.current) {
        hostVideoRef.current.srcObject = stream;
        await hostVideoRef.current.play();
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setHostSharing(false);
        setHostMode(null);
        onDisconnect();
      });
    } catch (err) {
      setHostError(err instanceof Error ? err.message : 'Screen capture permission declined');
    }
  };

  useEffect(() => {
    if (role !== 'host') return;
    const tauri = (
      window as unknown as {
        __TAURI_INTERNALS__?: {
          invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
        };
      }
    ).__TAURI_INTERNALS__;
    if (tauri?.invoke && !hostSharing) {
      setHostMode('native');
      setHostSharing(true);
    }
  }, [role]);

  useEffect(() => {
    if (role !== 'host' || !hostSharing) return;

    if (hostMode === 'native') {
      let stopped = false;
      let lastMotionHash = '';
      let lastMotionChangeAt = performance.now();
      let pngSentForCurrent = false;
      let congestedStreak = 0;
      let goodStreak = 0;
      let autoTier = 2; // 0: 1600 q78 4:4:4 floor | 1: 1920 q82 4:4:4 | 2: 1920 q90 4:4:4 | 3: 2560 q94 4:4:4
      let nextSeq = 1;
      let lastAckedSeq = 0;
      let hasAck = false;
      let lastSentAt = 0;
      let emaRttMs = 70;
      const heartbeatTimer = window.setInterval(() => {
        if (!stopped) {
          onSendControlRef.current({ kind: 'heartbeat' });
        }
      }, 1500);

      const onAck = (ev: Event) => {
        const seq = (ev as CustomEvent<number>).detail;
        if (typeof seq === 'number' && seq > lastAckedSeq) {
          lastAckedSeq = seq;
          hasAck = true;
          if (lastSentAt > 0) {
            const sample = Math.min(2500, Math.max(20, performance.now() - lastSentAt));
            emaRttMs = emaRttMs * 0.65 + sample * 0.35;
          }
        }
      };
      const onForceRefresh = () => {
        lastMotionHash = '';
        pngSentForCurrent = false;
        lastMotionChangeAt = 0;
        logDiag('host', 'force_refresh requested by viewer');
      };
      window.addEventListener('intekdesk-frame-ack', onAck);
      window.addEventListener('intekdesk-force-refresh', onForceRefresh);

      const tauri = (
        window as unknown as {
          __TAURI_INTERNALS__?: {
            invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
          };
        }
      ).__TAURI_INTERNALS__;

      let timerWorker: Worker | null = null;
      let workerUrl: string | null = null;
      let tickId = 1;
      const pendingTicks = new Map<number, () => void>();
      try {
        const blob = new Blob(
          ['self.onmessage=function(e){setTimeout(function(){self.postMessage(e.data.id);},e.data.ms);};'],
          { type: 'application/javascript' }
        );
        workerUrl = URL.createObjectURL(blob);
        timerWorker = new Worker(workerUrl);
        timerWorker.onmessage = (ev) => {
          const resolve = pendingTicks.get(Number(ev.data));
          if (resolve) {
            pendingTicks.delete(Number(ev.data));
            resolve();
          }
        };
      } catch {
        timerWorker = null;
      }

      const sleepUnthrottled = (ms: number) =>
        new Promise<void>((resolve) => {
          if (timerWorker) {
            const id = tickId++;
            pendingTicks.set(id, resolve);
            timerWorker.postMessage({ id, ms });
          } else {
            setTimeout(resolve, ms);
          }
        });

      const loop = async () => {
        let frameServer: { url: string; token: string } | null = null;
        try {
          const info = await tauri?.invoke?.<{ url: string; token: string } | null>(
            'get_frame_server_info'
          );
          if (info?.url && info?.token) {
            frameServer = info;
            logDiag('host', `Using loopback frame server ${info.url}`);
          }
        } catch {
          frameServer = null;
        }
        let consecutiveErrors = 0;

        while (!stopped) {
          if (document.hidden) {
            await sleepUnthrottled(250);
            continue;
          }
          const inFlight = nextSeq - 1 - lastAckedSeq;
          const waitForAckTimedOut = performance.now() - lastSentAt > 600;
          const maxInFlight = hasAck && nextSeq > 3 ? 2 : 1;
          if (inFlight >= maxInFlight && !waitForAckTimedOut) {
            await sleepUnthrottled(20);
            continue;
          }

          const started = performance.now();
          const qPreset = streamQualityRef.current;
          const tInfo = getTransportInfoRef.current?.() ?? {
            p2pOpen: false,
            dcBuffered: 0,
            wsBuffered: 0,
            peerBin: false,
            peerPng: false,
          };
          const useBinary = Boolean(tInfo.p2pOpen && tInfo.peerBin && onSendBinaryFrameRef.current);

          // Step down quickly on real congestion; step up smoothly with hysteresis.
          // Floor is ALWAYS >= 1600px (or 1440px relay emergency) with 4:4:4 chroma so text stays legible.
          const heavyCongestion =
            congestedStreak >= 2 ||
            emaRttMs > 650 ||
            (tInfo.p2pOpen && tInfo.dcBuffered > 1200_000) ||
            (!tInfo.p2pOpen && tInfo.wsBuffered > 700_000);
          if (qPreset === 'auto') {
            if (heavyCongestion) {
              goodStreak = 0;
              if (autoTier > 0) {
                autoTier -= 1;
                logDiag('host', `auto step-down tier=${autoTier} rtt=${Math.round(emaRttMs)}ms cong=${congestedStreak} p2p=${tInfo.p2pOpen}`);
              }
            } else if (congestedStreak === 0 && (tInfo.p2pOpen ? tInfo.dcBuffered < 300_000 : tInfo.wsBuffered < 250_000)) {
              const targetTier = tInfo.p2pOpen
                ? emaRttMs < 150
                  ? 3
                  : emaRttMs < 320
                  ? 2
                  : emaRttMs < 600
                  ? 1
                  : 0
                : emaRttMs < 280
                ? 2
                : emaRttMs < 600
                ? 1
                : 0;
              if (autoTier < targetTier) {
                goodStreak += 1;
                if (goodStreak >= 8) {
                  autoTier += 1;
                  goodStreak = 0;
                  logDiag('host', `auto step-up tier=${autoTier} rtt=${Math.round(emaRttMs)}ms p2p=${tInfo.p2pOpen}`);
                }
              } else {
                goodStreak = 0;
              }
            }
          }

          let maxWidth = 1920;
          let quality = 90;
          let sharp = true;
          let targetInterval = 65;

          if (qPreset === 'auto') {
            if (autoTier === 3) {
              maxWidth = 2560;
              quality = 94;
              sharp = true;
              targetInterval = 55;
            } else if (autoTier === 2) {
              maxWidth = 1920;
              quality = 90;
              sharp = true;
              targetInterval = tInfo.p2pOpen ? 65 : 115;
            } else if (autoTier === 1) {
              maxWidth = 1920;
              quality = 82;
              sharp = true;
              targetInterval = 95;
            } else {
              // Strict clarity floor: keep 4:4:4 chroma so colored text stays sharp & readable
              maxWidth = !tInfo.p2pOpen && congestedStreak >= 4 ? 1440 : 1600;
              quality = 78;
              sharp = true;
              targetInterval = 130;
            }
          } else if (qPreset === 'ultra') {
            maxWidth = heavyCongestion ? 1920 : 2560;
            quality = heavyCongestion ? 86 : 94;
            sharp = true;
            targetInterval = 60;
          } else if (qPreset === 'balanced') {
            maxWidth = heavyCongestion ? 1600 : 1920;
            quality = heavyCongestion ? 80 : 90;
            sharp = true;
            targetInterval = 70;
          } else {
            maxWidth = 1600;
            quality = 80;
            sharp = true;
            targetInterval = 75;
          }

          const idleForPng =
            !pngSentForCurrent &&
            Boolean(lastMotionHash) &&
            performance.now() - lastMotionChangeAt >= 420 &&
            useBinary &&
            tInfo.peerPng &&
            qPreset !== 'fast' &&
            (qPreset !== 'auto' || autoTier >= 1) &&
            emaRttMs < 480 &&
            tInfo.dcBuffered < 400_000;

          let sentOk: boolean | void = true;
          try {
            let binBytes: Uint8Array | null = null;
            let frameW = 0;
            let frameH = 0;
            let frameFmt: 'jpeg' | 'png' = 'jpeg';
            let legacyFrame: { w: number; h: number; jpeg: string } | undefined;

            if (frameServer) {
              const ac = new AbortController();
              const abortId = window.setTimeout(() => ac.abort(), 4000);
              try {
                if (idleForPng) {
                  const res = await fetch(
                    `${frameServer.url}/frame_bin?t=${encodeURIComponent(frameServer.token)}&max_width=${maxWidth}&fmt=png`,
                    { cache: 'no-store', signal: ac.signal }
                  );
                  if (res.ok) {
                    const ab = await res.arrayBuffer();
                    binBytes = new Uint8Array(ab);
                    frameW = Number(res.headers.get('X-Frame-W')) || maxWidth;
                    frameH = Number(res.headers.get('X-Frame-H')) || 1080;
                    frameFmt = 'png';
                  }
                } else {
                  const res = await fetch(
                    `${frameServer.url}/frame_bin?t=${encodeURIComponent(frameServer.token)}&max_width=${maxWidth}&quality=${quality}&chroma=${sharp ? '444' : '420'}&fmt=jpeg`,
                    { cache: 'no-store', signal: ac.signal }
                  );
                  if (!res.ok) {
                    throw new Error(`Frame server HTTP ${res.status}`);
                  }
                  const ab = await res.arrayBuffer();
                  binBytes = new Uint8Array(ab);
                  frameW = Number(res.headers.get('X-Frame-W')) || maxWidth;
                  frameH = Number(res.headers.get('X-Frame-H')) || 1080;
                  frameFmt = 'jpeg';
                }
              } finally {
                window.clearTimeout(abortId);
              }
            } else {
              legacyFrame = await tauri?.invoke?.<{ w: number; h: number; jpeg: string }>(
                'capture_screen_jpeg',
                { maxWidth, quality, sharp }
              );
            }

            consecutiveErrors = 0;

            if (!stopped && binBytes && binBytes.byteLength > 0) {
              if (frameFmt === 'png') {
                const seq = nextSeq;
                sentOk = onSendBinaryFrameRef.current?.(binBytes, {
                  seq,
                  w: frameW,
                  h: frameH,
                  fmt: 'png',
                  flags: 1 | 2, // lossless + full chroma
                });
                if (sentOk !== false) {
                  pngSentForCurrent = true;
                  nextSeq += 1;
                  lastSentAt = performance.now();
                  const kb = Math.max(1, Math.round(binBytes.byteLength / 1024));
                  logDiag(
                    'host',
                    `png-settle #${seq} ${frameW}x${frameH} ${kb}KB rtt=${Math.round(emaRttMs)}ms tier=${autoTier}`
                  );
                  setHostStats((prev) => ({ sent: prev.sent + 1, lastKb: kb }));
                }
              } else {
                const hash = fastFrameHash(binBytes);
                if (hash !== lastMotionHash) {
                  const seq = nextSeq;
                  if (useBinary) {
                    sentOk = onSendBinaryFrameRef.current?.(binBytes, {
                      seq,
                      w: frameW,
                      h: frameH,
                      fmt: 'jpeg',
                      flags: sharp ? 2 : 0,
                    });
                  } else {
                    const b64 = bytesToBase64(binBytes);
                    sentOk = onSendControlRef.current({
                      kind: 'frame',
                      seq,
                      w: frameW,
                      h: frameH,
                      jpeg: b64,
                    });
                  }
                  if (sentOk !== false) {
                    const kb = Math.max(1, Math.round(binBytes.byteLength / 1024));
                    if (seq === 1 || seq % 25 === 0) {
                      logDiag(
                        'host',
                        `frame #${seq} ${frameW}x${frameH} ${kb}KB bin=${useBinary} q=${quality} 4:4:4=${sharp} rtt=${Math.round(emaRttMs)}ms tier=${autoTier} preset=${qPreset}`
                      );
                    }
                    nextSeq += 1;
                    lastSentAt = performance.now();
                    lastMotionHash = hash;
                    lastMotionChangeAt = performance.now();
                    pngSentForCurrent = false;
                    congestedStreak = Math.max(0, congestedStreak - 1);
                    setHostStats((prev) => ({ sent: prev.sent + 1, lastKb: kb }));
                  } else {
                    congestedStreak = Math.min(5, congestedStreak + 1);
                  }
                }
              }
            } else if (!stopped && legacyFrame?.jpeg) {
              const hash = `${legacyFrame.jpeg.length}:${legacyFrame.jpeg.slice(0, 64)}:${legacyFrame.jpeg.slice(-64)}`;
              if (hash !== lastMotionHash) {
                const seq = nextSeq;
                sentOk = onSendControlRef.current({
                  kind: 'frame',
                  seq,
                  w: legacyFrame.w,
                  h: legacyFrame.h,
                  jpeg: legacyFrame.jpeg,
                });
                if (sentOk !== false) {
                  const kb = Math.max(1, Math.round(legacyFrame.jpeg.length / 1024));
                  nextSeq += 1;
                  lastSentAt = performance.now();
                  lastMotionHash = hash;
                  lastMotionChangeAt = performance.now();
                  pngSentForCurrent = false;
                  congestedStreak = Math.max(0, congestedStreak - 1);
                  setHostStats((prev) => ({ sent: prev.sent + 1, lastKb: kb }));
                } else {
                  congestedStreak = Math.min(5, congestedStreak + 1);
                }
              }
            }
          } catch (err) {
            if (!stopped) {
              consecutiveErrors += 1;
              const msg = err instanceof Error ? err.message : String(err);
              logDiag('host', `capture error #${consecutiveErrors}: ${msg}`);
              if (frameServer && consecutiveErrors >= 3) {
                logDiag('host', 'Disabling loopback frame server; falling back to IPC');
                frameServer = null;
                consecutiveErrors = 0;
              } else if (!frameServer && consecutiveErrors >= 5) {
                setHostError(msg);
                setHostSharing(false);
                break;
              }
              await sleepUnthrottled(150);
              continue;
            }
          }
          const elapsed = performance.now() - started;
          const waitMs = Math.max(16, (sentOk === false ? 140 : targetInterval) - elapsed);
          await sleepUnthrottled(waitMs);
        }
      };

      void loop();
      return () => {
        stopped = true;
        window.clearInterval(heartbeatTimer);
        window.removeEventListener('intekdesk-frame-ack', onAck);
        window.removeEventListener('intekdesk-force-refresh', onForceRefresh);
        pendingTicks.forEach((r) => r());
        pendingTicks.clear();
        timerWorker?.terminate();
        if (workerUrl) URL.revokeObjectURL(workerUrl);
      };
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const timer = window.setInterval(() => {
      const video = hostVideoRef.current;
      if (!video || !ctx || video.videoWidth <= 0 || video.videoHeight <= 0) return;
      const targetW = Math.min(1920, video.videoWidth);
      const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      const idx = dataUrl.indexOf(',');
      if (idx > 0) {
        const b64 = dataUrl.slice(idx + 1);
        const sentOk = onSendControlRef.current({
          kind: 'frame',
          w: targetW,
          h: targetH,
          jpeg: b64,
        });
        if (sentOk !== false) {
          setHostStats((prev) => ({
            sent: prev.sent + 1,
            lastKb: Math.max(1, Math.round(b64.length / 1024)),
          }));
        }
      }
    }, 100);

    return () => {
      window.clearInterval(timer);
    };
  }, [role, hostSharing, hostMode]);

  useEffect(() => {
    return () => {
      hostStreamRef.current?.getTracks().forEach((t) => t.stop());
      hostStreamRef.current = null;
    };
  }, []);

  const lastAckSentRef = useRef<number>(0);
  const drawingBusyRef = useRef<{ busy: boolean; startedAt: number }>({ busy: false, startedAt: 0 });
  const pendingFrameRef = useRef<RemoteFrame | null>(null);
  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  useEffect(() => {
    if (!remoteFrame || role !== 'viewer') {
      pendingFrameRef.current = null;
      return;
    }
    pendingFrameRef.current = remoteFrame;

    const now = performance.now();
    if (drawingBusyRef.current.busy && now - drawingBusyRef.current.startedAt < 800) {
      return;
    }

    const drawNext = async () => {
      const frame = pendingFrameRef.current;
      const canvas = canvasRef.current;
      if (!frame || !canvas || unmountedRef.current) {
        drawingBusyRef.current.busy = false;
        return;
      }
      drawingBusyRef.current = { busy: true, startedAt: performance.now() };
      try {
        let blob: Blob;
        if (frame.blob) {
          blob = frame.blob;
        } else if (frame.dataUrl) {
          const commaIdx = frame.dataUrl.indexOf(',');
          const b64 = commaIdx >= 0 ? frame.dataUrl.slice(commaIdx + 1) : frame.dataUrl;
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) {
            bytes[i] = bin.charCodeAt(i);
          }
          blob = new Blob([bytes], { type: 'image/jpeg' });
        } else {
          throw new Error('empty frame');
        }
        const bitmap = await createImageBitmap(blob);
        if (!unmountedRef.current && canvasRef.current) {
          const c = canvasRef.current;
          if (c.width !== bitmap.width || c.height !== bitmap.height) {
            c.width = bitmap.width;
            c.height = bitmap.height;
          }
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(bitmap, 0, 0);
          }
        }
        bitmap.close();
        if (typeof frame.seq === 'number' && frame.seq !== lastAckSentRef.current) {
          lastAckSentRef.current = frame.seq;
          onSendControlRef.current({ kind: 'frame_ack', seq: frame.seq });
        }
      } catch {
        // ignore decode error on malformed frame
      }
      if (!unmountedRef.current && pendingFrameRef.current && pendingFrameRef.current !== frame) {
        void drawNext();
      } else {
        drawingBusyRef.current.busy = false;
      }
    };

    void drawNext();
  }, [remoteFrame, role]);

  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      setToolbarExpanded(!fs);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (sessionEndedMessage || streamEndedReason) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sessionEndedMessage, streamEndedReason]);

  const formatDuration = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  };

  useEffect(() => {
    const tauri = (
      window as unknown as {
        __TAURI_INTERNALS__?: {
          invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
        };
      }
    ).__TAURI_INTERNALS__;

    const winObj = window as unknown as {
      __onRemoteWinKey?: (keycode: number, down: boolean) => void;
    };

    if (role !== 'viewer' || !permissions.controlInput) {
      void tauri?.invoke?.('set_capture_win_key', { enabled: false }).catch(() => {});
      return;
    }

    winObj.__onRemoteWinKey = (keycode: number, down: boolean) => {
      logDiag('winkey', `__onRemoteWinKey kc=${keycode} down=${down}`);
      if (down) {
        pressedKeys.add(keycode);
      } else {
        pressedKeys.delete(keycode);
      }
      onSendControlRef.current({ kind: down ? 'key_down' : 'key_up', keycode });
    };
    const syncWinHook = (enabled: boolean) => {
      void tauri?.invoke?.('set_capture_win_key', { enabled }).catch(() => {});
    };
    syncWinHook(true);

    const pressedKeys = new Set<number>();
    const releaseAllModifiers = () => {
      const toRelease = new Set<number>([...pressedKeys, 16, 17, 18, 91, 92]);
      pressedKeys.clear();
      toRelease.forEach((code) => {
        onSendControlRef.current({ kind: 'key_up', keycode: code });
      });
    };

    // Clear any stale modifier keys on the remote PC when control starts
    releaseAllModifiers();

    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };
    const isModifier = (code: number) =>
      code === 16 || code === 17 || code === 18 || code === 91 || code === 92;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
      if (tauri?.invoke && (e.keyCode === 91 || e.keyCode === 92)) return;
      if (e.repeat && isModifier(e.keyCode)) return;
      pressedKeys.add(e.keyCode);
      onSendControlRef.current({ kind: 'key_down', keycode: e.keyCode });
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
      if (tauri?.invoke && (e.keyCode === 91 || e.keyCode === 92)) return;
      pressedKeys.delete(e.keyCode);
      onSendControlRef.current({ kind: 'key_up', keycode: e.keyCode });
    };
    const releaseAllButtons = () => {
      if (activeButtonsRef.current.size === 0) return;
      const pt = lastPointerNormRef.current;
      activeButtonsRef.current.forEach((button) => {
        onSendControlRef.current({ kind: 'mouse_up', button, nx: pt.nx, ny: pt.ny });
      });
      activeButtonsRef.current.clear();
      pointerStartRef.current = null;
    };
    const onBlur = () => {
      releaseAllModifiers();
      releaseAllButtons();
    };
    const onFocus = () => {
      syncWinHook(true);
    };
    const onVisibility = () => {
      if (document.hidden) {
        releaseAllModifiers();
        releaseAllButtons();
      } else {
        syncWinHook(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAllModifiers();
      delete winObj.__onRemoteWinKey;
      syncWinHook(false);
    };
  }, [role, permissions.controlInput]);

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    const platform = ua.includes('mac')
      ? 'macos'
      : ua.includes('linux')
      ? 'linux'
      : ua.includes('android')
      ? 'android'
      : 'windows';
    const name = localStorage.getItem('intekdesk_my_name')?.trim() || '';
    const infoPayload = {
      kind: 'device_info',
      platform,
      name,
      caps: { bin: true, png: true },
    };
    onSendControlRef.current(infoPayload);
    const t = window.setTimeout(() => {
      onSendControlRef.current(infoPayload);
    }, 1200);
    return () => window.clearTimeout(t);
  }, [device.id, p2pConnected]);

  useEffect(() => {
    if (role !== 'viewer') return;
    if (remoteFrame) {
      const now = Date.now();
      if (lastStreamActivityRef.current > 0 && now - lastStreamActivityRef.current > 2000) {
        logDiag('viewer', `frame gap ${now - lastStreamActivityRef.current}ms`);
      }
      lastStreamActivityRef.current = now;
      setStreamEndedReason((prev) =>
        prev && prev.startsWith('Connection lost') ? null : prev
      );
    }
  }, [role, remoteFrame]);

  useEffect(() => {
    const onStopped = () => {
      logDiag('session', `stream_stopped received role=${role} peer=${device.id}`);
      if (role === 'host') {
        hostStreamRef.current?.getTracks().forEach((t) => t.stop());
        setHostSharing(false);
        setStreamEndedReason(`${device.name} ended the viewing session.`);
      } else {
        setStreamEndedReason(`${device.name} stopped sharing their screen.`);
      }
    };
    window.addEventListener('intekdesk-stream-stopped', onStopped);
    if (role !== 'viewer') {
      return () => {
        window.removeEventListener('intekdesk-stream-stopped', onStopped);
      };
    }
    const onHeartbeat = () => {
      lastStreamActivityRef.current = Date.now();
      setStreamEndedReason((prev) =>
        prev && prev.startsWith('Connection lost') ? null : prev
      );
    };
    window.addEventListener('intekdesk-stream-heartbeat', onHeartbeat);
    const watchdog = window.setInterval(() => {
      const idleMs = Date.now() - lastStreamActivityRef.current;
      if (lastStreamActivityRef.current > 0 && idleMs > 12000) {
        setStreamEndedReason((prev) => {
          if (!prev) {
            logDiag('session', `watchdog timeout idleMs=${idleMs} peer=${device.id}`);
          }
          return prev ?? `Connection lost — ${device.name} stopped responding.`;
        });
      }
    }, 1000);
    return () => {
      window.removeEventListener('intekdesk-stream-heartbeat', onHeartbeat);
      window.removeEventListener('intekdesk-stream-stopped', onStopped);
      window.clearInterval(watchdog);
    };
  }, [role, device.name]);

  useEffect(() => {
    const winObj = window as unknown as { __intekdeskHostAllowControl?: boolean };
    winObj.__intekdeskHostAllowControl = role !== 'host' || permissions.controlInput;
    return () => {
      winObj.__intekdeskHostAllowControl = true;
    };
  }, [role, permissions.controlInput]);

  useEffect(() => {
    if (role === 'host' && sessionEndedMessage) {
      hostStreamRef.current?.getTracks().forEach((t) => t.stop());
      setHostSharing(false);
    }
  }, [role, sessionEndedMessage]);

  useEffect(() => {
    try {
      localStorage.setItem('intekdesk_stream_quality', streamQuality);
    } catch {
      // ignore storage errors
    }
    const tauri = (
      window as unknown as {
        __TAURI_INTERNALS__?: {
          invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
        };
      }
    ).__TAURI_INTERNALS__;
    void tauri?.invoke?.('set_stream_quality', { quality: streamQuality }).catch(() => {});
  }, [streamQuality]);

  useEffect(() => {
    const tauri = (
      window as unknown as {
        __TAURI_INTERNALS__?: {
          invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
        };
      }
    ).__TAURI_INTERNALS__;
    const active = role === 'host' && hostSharing;
    void tauri?.invoke?.('set_sharing_active', {
      active,
      relayUrl: relayUrl || null,
      fromId: myDeviceId || null,
      toId: device.id || null,
    }).catch(() => {});
    return () => {
      if (active) {
        void tauri?.invoke?.('set_sharing_active', { active: false }).catch(() => {});
      }
    };
  }, [role, hostSharing, relayUrl, myDeviceId, device.id]);

  const sendKeyCombo = (keys: number[]) => {
    keys.forEach((kc) => onSendControlRef.current({ kind: 'key_down', keycode: kc }));
    window.setTimeout(() => {
      [...keys].reverse().forEach((kc) => onSendControlRef.current({ kind: 'key_up', keycode: kc }));
    }, 55);
    setShowKeysMenu(false);
  };

  const handleScreenshot = () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = device.name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'remote';
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      a.href = url;
      a.download = `IntekDesk_${safeName}_${stamp}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setShotSaved(true);
      window.setTimeout(() => setShotSaved(false), 1800);
    }, 'image/png');
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // ignore fullscreen errors
    }
  };

  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const el = canvasRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (fitMode === 'fill') {
      const nx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      return { nx, ny };
    }
    const natW = el.width || remoteFrame?.width || rect.width;
    const natH = el.height || remoteFrame?.height || rect.height;
    const scale = Math.min(rect.width / natW, rect.height / natH);
    const renderW = natW * scale;
    const renderH = natH * scale;
    const offsetX = rect.left + (rect.width - renderW) / 2;
    const offsetY = rect.top + (rect.height - renderH) / 2;
    const nx = Math.min(1, Math.max(0, (clientX - offsetX) / renderW));
    const ny = Math.min(1, Math.max(0, (clientY - offsetY) / renderH));
    return { nx, ny };
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-obsidian">
      {/* Floating Liquid-Glass Dynamic Island Dock (Draggable) */}
      <div
        className="pointer-events-none fixed left-0 right-0 top-2 z-50 flex flex-col items-center px-3"
        style={{ transform: `translate(${hudOffset.x}px, ${hudOffset.y}px)` }}
      >
        {!toolbarExpanded ? (
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              hudDragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: hudOffset.x,
                origY: hudOffset.y,
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              const d = hudDragRef.current;
              if (!d) return;
              const dx = e.clientX - d.startX;
              const dy = e.clientY - d.startY;
              if (Math.hypot(dx, dy) > 4) d.moved = true;
              if (d.moved) setHudOffset({ x: d.origX + dx, y: d.origY + dy });
            }}
            onPointerUp={() => {
              const wasMoved = hudDragRef.current?.moved;
              hudDragRef.current = null;
              if (!wasMoved) setToolbarExpanded(true);
            }}
            className="hud-island pointer-events-auto group inline-flex cursor-grab items-center gap-2 rounded-full px-2.5 py-1.5 text-xs font-semibold text-white transition duration-200 hover:scale-[1.02] hover:border-white/25 active:scale-[0.98] active:cursor-grabbing"
            title="Drag to move · Click to expand controls"
          >
            <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400/35 via-blue-500/30 to-indigo-500/40 text-[11px] font-bold text-white ring-1 ring-white/20">
              {(device.name || 'D').charAt(0).toUpperCase()}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0B101D] shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
            </span>
            <span className="text-[11px] font-semibold tracking-tight text-slate-100">
              {device.name.replace(/\s*\([^)]*\)\s*$/, '').trim() || device.name}
            </span>
            <span className="rounded-full bg-white/[0.07] px-2 py-0.5 font-mono text-[10.5px] tabular-nums text-sky-300 ring-1 ring-white/10">
              {formatDuration(elapsedSeconds)}
            </span>
            <ChevronDown className="mr-0.5 h-3.5 w-3.5 text-slate-400 transition group-hover:translate-y-0.5 group-hover:text-white" />
          </button>
        ) : (
        <div className="hud-island pointer-events-auto group/dock flex max-w-[96vw] flex-nowrap items-center gap-2 rounded-full px-2 py-1.5 text-xs">
          {/* Group 1: Drag + Avatar + Short Peer Name */}
          <div className="flex shrink-0 items-center gap-1.5 pl-0.5">
            <span
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                hudDragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: hudOffset.x,
                  origY: hudOffset.y,
                  moved: true,
                };
              }}
              onPointerMove={(e) => {
                const d = hudDragRef.current;
                if (!d) return;
                setHudOffset({
                  x: d.origX + (e.clientX - d.startX),
                  y: d.origY + (e.clientY - d.startY),
                });
              }}
              onPointerUp={() => {
                hudDragRef.current = null;
              }}
              className="inline-flex cursor-grab items-center rounded-full p-1 text-slate-500 transition hover:bg-white/10 hover:text-slate-200 group-hover/dock:text-slate-400 active:cursor-grabbing"
              title="Drag to move toolbar"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>

            <span
              className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400/35 via-blue-500/30 to-indigo-500/40 text-[11px] font-bold text-white ring-1 ring-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
              title={device.name}
            >
              {(device.name || 'D').charAt(0).toUpperCase()}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0B101D] shadow-[0_0_8px_rgba(52,211,153,0.95)]" />
            </span>

            <span
              className="max-w-[116px] truncate pr-0.5 text-[12px] font-semibold tracking-tight text-white"
              title={device.name}
            >
              {device.name.replace(/\s*\([^)]*\)\s*$/, '').trim() || device.name}
            </span>
          </div>

          {/* Group 2: Unified Live Telemetry Capsule */}
          <div className="flex shrink-0 items-center gap-2 rounded-full bg-white/[0.045] px-2.5 py-1 ring-1 ring-white/[0.08] shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)]">
            <span
              className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-slate-300"
              title={`Started at ${startedAtLabel}`}
            >
              <Clock className="h-3 w-3 text-sky-400/90" />
              {formatDuration(elapsedSeconds)}
            </span>

            <span className="h-3 w-px bg-white/10" />

            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-medium tabular-nums ${
                remoteFrame?.lossless ? 'text-emerald-300' : 'text-sky-200'
              }`}
              title={
                remoteFrame
                  ? `Stream: ${remoteFrame.width}×${remoteFrame.height} · ${remoteFrame.fmt === 'png' ? 'Lossless PNG' : 'JPEG 4:4:4'}`
                  : undefined
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  remoteFrame?.lossless
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                    : 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)]'
                }`}
              />
              {role === 'host'
                ? hostSharing
                  ? 'Live'
                  : 'Ready'
                : remoteFrame
                ? (() => {
                    const resTag =
                      remoteFrame.height >= 1400 || remoteFrame.width >= 2400
                        ? 'QHD'
                        : remoteFrame.height >= 1000 || remoteFrame.width >= 1800
                        ? '1080p'
                        : remoteFrame.height >= 850 || remoteFrame.width >= 1500
                        ? '900p'
                        : '720p';
                    if (remoteFrame.lossless) {
                      return `${resTag} · Lossless`;
                    }
                    return remoteFrame.fps >= 3 ? `${remoteFrame.fps} FPS · ${resTag}` : `Live · ${resTag}`;
                  })()
                : 'Connecting…'}
            </span>

            <span className="hidden h-3 w-px bg-white/10 sm:inline-block" />

            <span
              className={`hidden items-center gap-1 text-[10.5px] font-semibold tracking-wide sm:inline-flex ${
                p2pConnected ? 'text-emerald-300' : 'text-amber-300'
              }`}
              title={
                p2pConnected
                  ? 'Direct Peer-to-Peer Encrypted (lowest latency)'
                  : 'Encrypted Relay Fallback'
              }
            >
              {p2pConnected ? <ShieldCheck className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {p2pConnected ? 'P2P' : 'Relay'}
            </span>
          </div>

          {/* Group 3: Segmented Liquid-Glass Action Well */}
          <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.04] p-0.5 ring-1 ring-white/[0.08]">
            <button
              onClick={() => onTogglePermission('controlInput')}
              title={
                permissions.controlInput
                  ? role === 'host'
                    ? 'Remote control enabled — click to pause'
                    : 'Mouse & keyboard enabled — click for View Only'
                  : role === 'host'
                  ? 'Remote control paused — click to allow'
                  : 'View Only — click to enable control'
              }
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-[0.96] ${
                permissions.controlInput
                  ? 'bg-gradient-to-b from-[#1D8FFF]/35 to-[#0A7AFF]/25 text-sky-100 ring-1 ring-sky-400/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_0_14px_-4px_rgba(14,165,233,0.5)] hover:from-[#1D8FFF]/45'
                  : 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30 hover:bg-amber-500/25'
              }`}
            >
              {permissions.controlInput ? (
                <MousePointer2 className="h-3 w-3 text-sky-300" />
              ) : (
                <Eye className="h-3 w-3 text-amber-300" />
              )}
              <span className="hidden lg:inline">
                {permissions.controlInput ? 'Control' : 'View Only'}
              </span>
            </button>

            {device.platform === 'android' && (
              <div className="flex shrink-0 items-center gap-0.5 px-0.5">
                <button
                  onClick={() => setShowKeyMapper((v) => !v)}
                  title="Touch / Key Mapper"
                  className={`rounded-full p-1.5 transition active:scale-95 ${
                    showKeyMapper
                      ? 'bg-cyanGlow/20 text-cyanGlow'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onSendControl({ kind: 'action', action: 'BACK' })}
                  title="Android Back"
                  className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white active:scale-95"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onSendControl({ kind: 'action', action: 'HOME' })}
                  title="Android Home"
                  className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white active:scale-95"
                >
                  <Home className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onSendControl({ kind: 'action', action: 'RECENTS' })}
                  title="Android Recents"
                  className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white active:scale-95"
                >
                  <Layers className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {role === 'viewer' && (
              <>
                <button
                  onClick={() => sendKeyCombo([91])}
                  title="Open Start Menu on Remote PC (Win Key)"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/12 hover:text-white active:scale-[0.96]"
                >
                  <Monitor className="h-3.5 w-3.5 text-sky-400" />
                  <span className="hidden md:inline">Win</span>
                </button>

                <button
                  onClick={() => {
                    setShowDrawer(false);
                    setShowKeysMenu((v) => !v);
                  }}
                  title="Shortcuts & Quick Actions"
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition active:scale-[0.96] ${
                    showKeysMenu
                      ? 'bg-white/16 text-white ring-1 ring-white/20'
                      : 'text-slate-200 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">Actions</span>
                  <ChevronDown className={`h-3 w-3 opacity-70 transition ${showKeysMenu ? 'rotate-180' : ''}`} />
                </button>

                <button
                  onClick={handleScreenshot}
                  disabled={!remoteFrame}
                  title="Save lossless PNG screenshot"
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition active:scale-[0.96] disabled:opacity-40 ${
                    shotSaved
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35'
                      : 'text-slate-300 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {shotSaved ? <Check className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
                  {shotSaved && <span className="text-[10.5px] font-semibold">Saved</span>}
                </button>

                <button
                  onClick={() => setFitMode((m) => (m === 'fit' ? 'fill' : 'fit'))}
                  title={fitMode === 'fit' ? 'Display: Fit (click to Fill)' : 'Display: Fill (click to Fit)'}
                  className={`inline-flex shrink-0 items-center rounded-full p-1.5 transition active:scale-95 ${
                    fitMode === 'fill'
                      ? 'bg-[#0A7AFF]/25 text-sky-200 ring-1 ring-sky-400/35'
                      : 'text-slate-300 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <Scan className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <button
              onClick={() => {
                setShowKeysMenu(false);
                setShowDrawer((v) => !v);
              }}
              title={`Quality (${streamQuality}) & Session Info`}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium transition active:scale-[0.96] ${
                showDrawer
                  ? 'bg-white/16 text-white ring-1 ring-white/20'
                  : 'text-slate-200 hover:bg-white/12 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-300" />
              <span className="hidden md:inline">
                {streamQuality === 'auto'
                  ? 'Auto'
                  : streamQuality === 'ultra'
                  ? 'Ultra'
                  : streamQuality === 'balanced'
                  ? '1080p'
                  : 'Smooth'}
              </span>
            </button>

            <button
              onClick={() => void toggleFullscreen()}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen (sharpest 1:1 pixels)'}
              className="inline-flex shrink-0 items-center rounded-full p-1.5 text-slate-300 transition hover:bg-white/12 hover:text-white active:scale-95"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Group 4: Collapse & Glossy End Pill */}
          <div className="flex shrink-0 items-center gap-1 pr-0.5">
            <button
              onClick={() => {
                setShowDrawer(false);
                setShowKeysMenu(false);
                setToolbarExpanded(false);
              }}
              title="Collapse toolbar"
              className="inline-flex shrink-0 items-center rounded-full p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white active:scale-95"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => {
                onSendControlRef.current({ kind: 'stream_stopped' });
                if (role === 'host') {
                  hostStreamRef.current?.getTracks().forEach((t) => t.stop());
                  setHostSharing(false);
                }
                onDisconnect();
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#FF4D6A] to-[#D9234A] px-3 py-1 text-[11px] font-semibold tracking-wide text-white shadow-[0_6px_18px_-4px_rgba(244,63,94,0.7),inset_0_1px_0_rgba(255,255,255,0.32)] transition hover:brightness-110 active:scale-[0.96]"
            >
              <PhoneOff className="h-3 w-3" /> End
            </button>
          </div>
        </div>
        )}

        {/* Anchored Quick Actions Menu */}
        {toolbarExpanded && showKeysMenu && role === 'viewer' && (
          <div className="hud-popover pointer-events-auto mt-2.5 w-64 rounded-2xl p-1.5 text-xs text-slate-200">
            <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Remote Shortcuts
            </div>
            {(
              [
                ['Start Menu', 'Win', () => sendKeyCombo([91])],
                ['Switch Window', 'Alt + Tab', () => sendKeyCombo([18, 9])],
                ['Task Manager', 'Ctrl + Shift + Esc', () => sendKeyCombo([17, 16, 27])],
                ['Show Desktop', 'Win + D', () => sendKeyCombo([91, 68])],
              ] as const
            ).map(([label, keys, run]) => (
              <button
                key={label}
                onClick={run}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-white/[0.09] active:scale-[0.99]"
              >
                <span className="font-medium text-white">{label}</span>
                <span className="hud-keycap rounded-md px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                  {keys}
                </span>
              </button>
            ))}
            <div className="mx-2 my-1 h-px bg-white/10" />
            <button
              onClick={() => {
                onSendControlRef.current({ kind: 'force_refresh' });
                setShowKeysMenu(false);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/[0.09] active:scale-[0.99]"
            >
              <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
              <span className="font-medium text-white">Refresh Crisp Frame</span>
            </button>
            <button
              onClick={() => {
                onSendControlRef.current({ kind: 'lock_pc' });
                setShowKeysMenu(false);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-amber-200 transition hover:bg-amber-500/15 active:scale-[0.99]"
            >
              <Lock className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-medium">Lock Remote PC</span>
            </button>
          </div>
        )}

        {/* Anchored Quality & Session Info Panel */}
        {toolbarExpanded && showDrawer && (
          <aside className="hud-popover pointer-events-auto mt-2.5 w-80 rounded-2xl p-4 text-xs text-slate-200">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <SlidersHorizontal className="h-4 w-4 text-[#60A5FA]" />
                Stream Quality &amp; Control
              </div>
              <button
                onClick={() => setShowDrawer(false)}
                className="rounded-lg px-1.5 py-0.5 text-[10px] text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="mb-3 grid grid-cols-2 gap-1.5">
              {(
                [
                  ['auto', 'Auto', 'Adaptive · always crisp'],
                  ['ultra', 'Ultra HD', 'q94 · 4:4:4 · PNG'],
                  ['balanced', '1080p', 'q90 · 4:4:4 · PNG'],
                  ['fast', 'Smooth', '900p · 4:4:4'],
                ] as const
              ).map(([q, label, hint]) => (
                <button
                  key={q}
                  onClick={() => setStreamQuality(q)}
                  title={hint}
                  className={`rounded-xl border px-2.5 py-2 text-left transition ${
                    streamQuality === q
                      ? 'border-[#0A7AFF]/60 bg-[#0A7AFF]/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                      : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="text-[11px] font-semibold">{label}</div>
                  <div
                    className={`mt-0.5 text-[9.5px] ${
                      streamQuality === q ? 'text-sky-200/90' : 'text-slate-400'
                    }`}
                  >
                    {hint}
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={() => onTogglePermission('controlInput')}
              className="mb-3 flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 transition hover:bg-white/10"
            >
              <span className="flex items-center gap-2 font-medium text-white">
                {permissions.controlInput ? (
                  <MousePointer2 className="h-3.5 w-3.5 text-[#60A5FA]" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-slate-400" />
                )}
                {role === 'host' ? 'Allow Remote Control' : 'Mouse & Keyboard Control'}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  permissions.controlInput
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {permissions.controlInput ? 'On' : 'Paused'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-[11px]">
              <div>
                <div className="text-[10px] text-slate-400">Resolution</div>
                <div className="mt-0.5 font-mono font-semibold text-white">
                  {remoteFrame ? `${remoteFrame.width}×${remoteFrame.height}` : role === 'host' ? 'Native' : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Codec</div>
                <div className="mt-0.5 font-semibold text-white">
                  {remoteFrame
                    ? remoteFrame.fmt === 'png'
                      ? 'Lossless PNG'
                      : 'JPEG 4:4:4'
                    : 'Adaptive'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Connection</div>
                <div className={`mt-0.5 flex items-center gap-1 font-semibold ${p2pConnected ? 'text-emerald-300' : 'text-amber-300'}`}>
                  <ShieldCheck className="h-3 w-3" />
                  {p2pConnected ? 'P2P Direct' : 'Encrypted Relay'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Session Time</div>
                <div className="mt-0.5 font-mono font-semibold text-white">
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Live Remote Viewport */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-0">
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-obsidian">
          {(sessionEndedMessage || streamEndedReason) ? (
            <div className="flex h-full w-full items-center justify-center p-6">
              <div className="w-full max-w-md rounded-3xl border border-rose-500/30 bg-gradient-to-b from-[#1E1624] via-[#111524] to-[#0A0F1C] p-7 text-center text-white shadow-[0_24px_60px_-15px_rgba(244,63,94,0.3)]">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 ring-1 ring-rose-400/35">
                  <PhoneOff className="h-7 w-7 text-rose-400" />
                </div>
                <h3 className="text-lg font-bold text-white">Screen Sharing Ended</h3>
                <p className="mt-2 text-sm text-slate-300">
                  {sessionEndedMessage || streamEndedReason}
                </p>
                <button
                  onClick={onDisconnect}
                  className="mt-6 w-full rounded-xl bg-[#0A7AFF] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(10,122,255,0.35)] transition hover:bg-[#1E88FF]"
                >
                  Back to Home
                </button>
              </div>
            </div>
          ) : role === 'host' ? (
            <div className="relative flex flex-col items-center justify-center p-6 text-center">
              <video
                ref={hostVideoRef}
                muted
                playsInline
                autoPlay
                style={{
                  position: 'fixed',
                  bottom: 0,
                  right: 0,
                  width: '2px',
                  height: '2px',
                  opacity: 0.01,
                  pointerEvents: 'none',
                }}
              />
              {!hostSharing ? (
                <>
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0A7AFF]/15 ring-1 ring-[#0A7AFF]/35">
                    <Monitor className="h-8 w-8 text-[#5BA8FF]" />
                  </div>
                  <h3 className="text-xl font-semibold text-white">
                    Share Entire Screen with {device.name}
                  </h3>
                  <p className="mt-1.5 max-w-md text-sm text-slate-400">
                    Click below, choose the <strong className="text-slate-200">Entire Screen</strong> tab, and click <strong className="text-slate-200">Share</strong>. Remote mouse &amp; keyboard control will be enabled automatically.
                  </p>
                  {hostError && (
                    <p className="mt-3 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs text-rose-300">
                      {hostError}
                    </p>
                  )}
                  <button
                    onClick={() => void startHostCapture()}
                    className="mt-5 rounded-xl bg-[#0A7AFF] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(10,122,255,0.35)] transition hover:bg-[#1E88FF]"
                  >
                    Start Sharing PC Screen
                  </button>
                </>
              ) : (
                <div className="w-full max-w-md rounded-3xl border border-emerald-500/35 bg-gradient-to-b from-[#112433] via-[#0E1729] to-[#0A1120] p-7 text-center text-white shadow-[0_24px_60px_-15px_rgba(16,185,129,0.25)]">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 ring-1 ring-emerald-400/35">
                    <Monitor className="h-7 w-7 text-emerald-400" />
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    Live · Sharing Entire Screen
                  </span>
                  <h3 className="mt-3 text-lg font-bold text-white">
                    Connected with {device.name}
                  </h3>
                  <p className="mt-1 font-mono text-2xl font-extrabold tracking-wider text-[#7DD3FC]">
                    {formatDuration(elapsedSeconds)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Started at {startedAtLabel}
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-2.5 text-left text-xs">
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Control</p>
                      <p className="mt-0.5 font-semibold text-white">
                        {permissions.controlInput ? 'Mouse & Keyboard' : 'View Only'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Privacy</p>
                      <p className="mt-0.5 font-semibold text-emerald-300">Encrypted</p>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center gap-2.5">
                    <button
                      onClick={() => onTogglePermission('controlInput')}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                        permissions.controlInput
                          ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                          : 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      }`}
                    >
                      {permissions.controlInput ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <MousePointer2 className="h-3.5 w-3.5" />
                      )}
                      {permissions.controlInput ? 'Pause Control' : 'Allow Control'}
                    </button>
                    <button
                      onClick={() => {
                        onSendControlRef.current({ kind: 'stream_stopped' });
                        hostStreamRef.current?.getTracks().forEach((t) => t.stop());
                        setHostSharing(false);
                        onDisconnect();
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(244,63,94,0.35)] transition hover:bg-rose-400"
                    >
                      <PhoneOff className="h-3.5 w-3.5" />
                      Stop Sharing
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : remoteFrame ? (
            <canvas
              ref={canvasRef}
              aria-label={`Live screen of ${device.name}`}
              tabIndex={0}
              onContextMenu={(e) => e.preventDefault()}
              onPointerMove={(e) => {
                if (!permissions.controlInput) return;
                const now = performance.now();
                if (now - lastMoveSentRef.current < 30) return;
                lastMoveSentRef.current = now;
                const pt = getNormalizedPoint(e.clientX, e.clientY);
                if (pt) {
                  lastPointerNormRef.current = pt;
                  onSendControlRef.current({ kind: 'mouse_move', nx: pt.nx, ny: pt.ny });
                }
              }}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.focus();
                setShowKeysMenu(false);
                setShowDrawer(false);
                if (!permissions.controlInput) return;
                const tauri = (
                  window as unknown as {
                    __TAURI_INTERNALS__?: {
                      invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
                    };
                  }
                ).__TAURI_INTERNALS__;
                void tauri?.invoke?.('set_capture_win_key', { enabled: true }).catch(() => {});
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                const pt = getNormalizedPoint(e.clientX, e.clientY);
                if (pt) {
                  lastPointerNormRef.current = pt;
                  pointerStartRef.current = { x: e.clientX, y: e.clientY, nx: pt.nx, ny: pt.ny };
                  const button = e.button === 2 ? 1 : e.button === 1 ? 2 : 0;
                  activeButtonsRef.current.add(button);
                  onSendControlRef.current({ kind: 'mouse_down', button, nx: pt.nx, ny: pt.ny });
                }
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                if (!permissions.controlInput) return;
                pointerStartRef.current = null;
                const pt = getNormalizedPoint(e.clientX, e.clientY) ?? lastPointerNormRef.current;
                const button = e.button === 2 ? 1 : e.button === 1 ? 2 : 0;
                activeButtonsRef.current.delete(button);
                onSendControlRef.current({ kind: 'mouse_up', button, nx: pt.nx, ny: pt.ny });
              }}
              onPointerCancel={() => {
                if (activeButtonsRef.current.size === 0) return;
                const pt = lastPointerNormRef.current;
                activeButtonsRef.current.forEach((button) => {
                  onSendControlRef.current({ kind: 'mouse_up', button, nx: pt.nx, ny: pt.ny });
                });
                activeButtonsRef.current.clear();
                pointerStartRef.current = null;
              }}
              onLostPointerCapture={() => {
                if (activeButtonsRef.current.size === 0) return;
                const pt = lastPointerNormRef.current;
                activeButtonsRef.current.forEach((button) => {
                  onSendControlRef.current({ kind: 'mouse_up', button, nx: pt.nx, ny: pt.ny });
                });
                activeButtonsRef.current.clear();
                pointerStartRef.current = null;
              }}
              onWheel={(e) => {
                if (!permissions.controlInput) return;
                onSendControlRef.current({
                  kind: 'wheel',
                  dx: Math.sign(-e.deltaX),
                  dy: Math.sign(-e.deltaY),
                });
              }}
              className={`h-full w-full touch-none cursor-default select-none outline-none ${
                fitMode === 'fill' ? 'object-fill' : 'object-contain'
              } ${isFullscreen ? '' : 'rounded-xl shadow-2xl'}`}
            />
          ) : (
            <div className="text-center">
              <Monitor className="mx-auto mb-3 h-14 w-14 animate-pulse text-cyanGlow/70" />
              <h3 className="text-xl font-semibold text-white">
                Waiting for Live Stream — {device.name}
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                Waiting for the remote device to click <strong className="text-white">Start Sharing PC Screen</strong>
              </p>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-cyanGlow/25 bg-cyanGlow/10 px-4 py-1.5 text-xs text-cyanGlow">
                <MousePointer2 className="h-3.5 w-3.5" />
                Click, scroll, or type on the remote screen once visible to control it
              </p>
            </div>
          )}

          {/* QtScrcpy-style Key Mapping Overlay Hint */}
          {showKeyMapper && (
            <div className="pointer-events-none absolute inset-6">
              <div className="absolute bottom-8 left-8 flex h-24 w-24 flex-col items-center justify-center rounded-full border border-dashed border-cyanGlow/60 bg-cyanGlow/10 text-[10px] font-mono text-cyanGlow">
                <span>W</span>
                <div className="flex gap-3">
                  <span>A</span>
                  <span>S</span>
                  <span>D</span>
                </div>
              </div>
              <div className="absolute bottom-10 right-12 flex h-12 w-12 items-center justify-center rounded-full border border-indigoGlow/60 bg-indigoGlow/20 font-mono text-xs text-white">
                LMB
              </div>
              <div className="absolute bottom-24 right-24 flex h-10 w-10 items-center justify-center rounded-full border border-violetGlow/60 bg-violetGlow/20 font-mono text-xs text-white">
                SPC
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
