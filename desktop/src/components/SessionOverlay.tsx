import { useState } from 'react';
import {
  EyeOff,
  Gamepad2,
  Lock,
  Monitor,
  MousePointer2,
  PhoneOff,
  Shield,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Device, SessionPermissions } from '../types';

interface SessionOverlayProps {
  device: Device;
  permissions: SessionPermissions;
  onTogglePermission: (key: keyof SessionPermissions) => void;
  onDisconnect: () => void;
}

export function SessionOverlay({
  device,
  permissions,
  onTogglePermission,
  onDisconnect,
}: SessionOverlayProps) {
  const [showDrawer, setShowDrawer] = useState(false);
  const [showKeyMapper, setShowKeyMapper] = useState(device.platform === 'android');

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
          <span className="font-mono text-cyanGlow">{device.fpsCap} FPS</span>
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
            onClick={onDisconnect}
            className="flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 font-medium text-rose-300 transition hover:bg-rose-500/35"
          >
            <PhoneOff className="h-3 w-3" /> End
          </button>
        </div>
      </div>

      {/* Simulated Live Viewport */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-8 pt-20">
        <div
          className={`relative flex h-full w-full max-w-6xl items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-surface via-obsidian to-panel shadow-2xl ${
            permissions.privacyCurtain ? 'ring-2 ring-violetGlow/50' : ''
          }`}
        >
          <div className="text-center">
            <Monitor className="mx-auto mb-3 h-14 w-14 text-cyanGlow/70" />
            <h3 className="text-xl font-semibold text-white">
              Live Stream Viewport — {device.name}
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              {device.osVersion} · {device.resolution} · Unlimited session time
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-cyanGlow/25 bg-cyanGlow/10 px-4 py-1.5 text-xs text-cyanGlow">
              <MousePointer2 className="h-3.5 w-3.5" />
              UI Preview Mode — Native Rust WebGPU / MediaCodec decoder attaches here in Phase 2
            </p>
          </div>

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
