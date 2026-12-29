import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  EyeOff,
  Gamepad2,
  Home,
  Layers,
  Lock,
  Monitor,
  MousePointer2,
  PhoneOff,
  Shield,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RemoteFrame } from '../hooks/useRelayClient';
import { Device, SessionPermissions } from '../types';

interface SessionOverlayProps {
  device: Device;
  role?: 'viewer' | 'host';
  permissions: SessionPermissions;
  remoteFrame: RemoteFrame | null;
  onSendControl: (payload: Record<string, unknown>) => boolean | void;
  onTogglePermission: (key: keyof SessionPermissions) => void;
  onDisconnect: () => void;
}

export function SessionOverlay({
  device,
  role = 'viewer',
  permissions,
  remoteFrame,
  onSendControl,
  onTogglePermission,
  onDisconnect,
}: SessionOverlayProps) {
  const [showDrawer, setShowDrawer] = useState(false);
  const [showKeyMapper, setShowKeyMapper] = useState(role === 'viewer' && device.platform === 'android');
  const [hostSharing, setHostSharing] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);
  const [hostStats, setHostStats] = useState<{ sent: number; lastKb: number }>({ sent: 0, lastKb: 0 });
  const hostVideoRef = useRef<HTMLVideoElement | null>(null);
  const hostStreamRef = useRef<MediaStream | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; nx: number; ny: number } | null>(null);
  const onSendControlRef = useRef(onSendControl);
  onSendControlRef.current = onSendControl;

  const startHostCapture = async () => {
    setHostError(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 12, max: 15 } },
        audio: false,
      });
      hostStreamRef.current = stream;
      setHostSharing(true);
      if (hostVideoRef.current) {
        hostVideoRef.current.srcObject = stream;
        await hostVideoRef.current.play();
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setHostSharing(false);
        onDisconnect();
      });
    } catch (err) {
      setHostError(err instanceof Error ? err.message : 'Screen capture permission declined');
    }
  };

  useEffect(() => {
    if (role !== 'host' || !hostSharing) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const timer = window.setInterval(() => {
      const video = hostVideoRef.current;
      if (!video || !ctx || video.videoWidth <= 0 || video.videoHeight <= 0) return;
      const targetW = Math.min(854, video.videoWidth);
      const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.45);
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
  }, [role, hostSharing]);

  useEffect(() => {
    return () => {
      hostStreamRef.current?.getTracks().forEach((t) => t.stop());
      hostStreamRef.current = null;
    };
  }, []);

  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const el = imgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    return { nx, ny };
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-obsidian">
      {/* Floating Telemetry HUD Pill */}
      <div className="pointer-events-none fixed left-0 right-0 top-4 z-50 flex justify-center px-4">
        <div className="glass-pill pointer-events-auto flex flex-wrap items-center gap-3 rounded-full px-4 py-2 text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            {device.name}
          </span>
          <span className="h-3.5 w-px bg-white/15" />
          <span className="font-mono text-cyanGlow">
            {remoteFrame ? `${remoteFrame.fps} FPS` : `${device.fpsCap} FPS`}
          </span>
          <span className="font-mono text-emerald-400">{device.latencyMs} ms</span>
          <span className="hidden font-mono text-slate-300 sm:inline">24.6 Mbps</span>
          <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            <Lock className="h-3 w-3" /> E2EE
          </span>

          <span className="h-3.5 w-px bg-white/15" />

          <button
            onClick={() => onTogglePermission('privacyCurtain')}
            title="Toggle Privacy Curtain"
            className={`rounded-full p-1.5 transition ${
              permissions.privacyCurtain
                ? 'bg-violetGlow/30 text-violetGlow'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onTogglePermission('audioStream')}
            title="Toggle Audio"
            className={`rounded-full p-1.5 transition ${
              permissions.audioStream
                ? 'text-cyanGlow hover:bg-white/10'
                : 'text-slate-500 hover:bg-white/10'
            }`}
          >
            {permissions.audioStream ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={() => setShowKeyMapper((v) => !v)}
            title="Touch / Key Mapper (QtScrcpy Mode)"
            className={`rounded-full p-1.5 transition ${
              showKeyMapper
                ? 'bg-cyanGlow/20 text-cyanGlow'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setShowDrawer((v) => !v)}
            title="Permissions & Settings"
            className={`rounded-full p-1.5 transition ${
              showDrawer
                ? 'bg-indigoGlow/30 text-indigoGlow'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onSendControl({ kind: 'action', action: 'BACK' })}
            title="Android Back"
            className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onSendControl({ kind: 'action', action: 'HOME' })}
            title="Android Home"
            className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onSendControl({ kind: 'action', action: 'RECENTS' })}
            title="Android Recents"
            className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <Layers className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onDisconnect}
            className="flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 font-medium text-rose-300 transition hover:bg-rose-500/35"
          >
            <PhoneOff className="h-3 w-3" /> End
          </button>
        </div>
      </div>

      {/* Live Remote Viewport */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-6 pt-20">
        <div
          className={`relative flex h-full w-full max-w-6xl items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-surface via-obsidian to-panel shadow-2xl ${
            permissions.privacyCurtain ? 'ring-2 ring-violetGlow/50' : ''
          }`}
        >
          {role === 'host' ? (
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
                  <Monitor className="mx-auto mb-3 h-14 w-14 text-[#0A7AFF]" />
                  <h3 className="text-xl font-semibold text-white">
                    Share Your PC Screen to {device.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    Click below to pick a screen or window to stream live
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
                <div className="flex flex-col items-center gap-4">
                  <Monitor className="h-14 w-14 text-emerald-400" />
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-4 py-1.5 text-xs font-semibold text-emerald-300">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                      Streaming PC Screen Live · {hostStats.sent} frames ({hostStats.lastKb} KB)
                    </span>
                    <button
                      onClick={() => {
                        hostStreamRef.current?.getTracks().forEach((t) => t.stop());
                        setHostSharing(false);
                        onDisconnect();
                      }}
                      className="rounded-xl bg-rose-500/20 px-4 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/35"
                    >
                      Stop Sharing
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : remoteFrame ? (
            <img
              ref={imgRef}
              src={remoteFrame.dataUrl}
              alt={`Live screen of ${device.name}`}
              draggable={false}
              onPointerDown={(e) => {
                e.preventDefault();
                if (!permissions.controlInput) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                const pt = getNormalizedPoint(e.clientX, e.clientY);
                if (pt) {
                  pointerStartRef.current = { x: e.clientX, y: e.clientY, nx: pt.nx, ny: pt.ny };
                }
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                if (!permissions.controlInput || !pointerStartRef.current) return;
                const start = pointerStartRef.current;
                pointerStartRef.current = null;
                const pt = getNormalizedPoint(e.clientX, e.clientY);
                if (!pt) return;
                const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
                if (dist < 14) {
                  onSendControl({ kind: 'tap', nx: pt.nx, ny: pt.ny });
                } else {
                  onSendControl({
                    kind: 'swipe',
                    nx1: start.nx,
                    ny1: start.ny,
                    nx2: pt.nx,
                    ny2: pt.ny,
                  });
                }
              }}
              className="max-h-full max-w-full touch-none cursor-default select-none rounded-xl object-contain shadow-2xl"
            />
          ) : (
            <div className="text-center">
              <Monitor className="mx-auto mb-3 h-14 w-14 animate-pulse text-cyanGlow/70" />
              <h3 className="text-xl font-semibold text-white">
                Waiting for Live Stream — {device.name}
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                Tap <strong className="text-white">Start now</strong> on your phone to begin screen sharing
              </p>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-cyanGlow/25 bg-cyanGlow/10 px-4 py-1.5 text-xs text-cyanGlow">
                <MousePointer2 className="h-3.5 w-3.5" />
                Click or drag on the phone screen once visible to control it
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

          {permissions.privacyCurtain && (
            <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-violetGlow/20 px-3 py-1 text-xs font-medium text-violetGlow ring-1 ring-violetGlow/40">
              <EyeOff className="h-3.5 w-3.5" /> Host physical screen blanked (Privacy Curtain)
            </div>
          )}
        </div>

        {/* Live Permissions Side Drawer */}
        {showDrawer && (
          <aside className="glass-card fixed right-6 top-20 z-50 w-72 rounded-2xl p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Shield className="h-4 w-4 text-cyanGlow" />
              Live Session Controls
            </div>
            <div className="space-y-2.5 text-xs">
              {(
                [
                  ['viewScreen', 'View Screen'],
                  ['controlInput', 'Mouse & Keyboard Control'],
                  ['clipboardSync', 'Clipboard Sync'],
                  ['fileTransfer', 'E2EE File Transfer'],
                  ['audioStream', 'Audio Streaming'],
                  ['privacyCurtain', 'Privacy Curtain (Blackout)'],
                  ['autoLockOnDisconnect', 'Auto-Lock on Disconnect'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-lg bg-white/5 px-3 py-2 transition hover:bg-white/10"
                >
                  <span className="text-slate-200">{label}</span>
                  <input
                    type="checkbox"
                    checked={permissions[key]}
                    onChange={() => onTogglePermission(key)}
                    className="h-4 w-4 accent-cyan-400"
                  />
                </label>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
