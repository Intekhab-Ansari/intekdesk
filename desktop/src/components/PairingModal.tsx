import { CheckCircle2, Lock, QrCode, ShieldCheck, X } from 'lucide-react';
import { Device } from '../types';

interface PairingModalProps {
  device: Device | null;
  onClose: () => void;
  onApprove: (device: Device) => void;
}

export function PairingModal({ device, onClose, onApprove }: PairingModalProps) {
  if (!device) return null;

  const sasCode = device.id.replace(/-/g, '').slice(0, 6);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="glass-card glow-ring relative w-full max-w-md rounded-2xl p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyanGlow/20 to-violetGlow/20 text-cyanGlow ring-1 ring-cyanGlow/30">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Verify E2EE Pairing</h2>
            <p className="text-xs text-slate-400">
              Noise_XX_25519_ChaChaPoly_BLAKE2s
            </p>
          </div>
        </div>

        <div className="mb-5 rounded-xl border border-white/10 bg-obsidian/70 p-4 text-center">
          <p className="mb-2 text-xs uppercase tracking-widest text-slate-400">
            Confirm matching code on {device.name}
          </p>
          <div className="font-mono text-3xl font-bold tracking-[0.3em] text-cyanGlow">
            {sasCode.slice(0, 3)} {sasCode.slice(3, 6)}
          </div>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-emerald-400">
            <Lock className="h-3.5 w-3.5" />
            <span>Ed25519 Fingerprint: {device.fingerprint}</span>
          </div>
        </div>

        <div className="mb-6 flex items-center gap-3 rounded-xl border border-indigoGlow/25 bg-indigoGlow/10 p-3 text-xs text-slate-300">
          <QrCode className="h-8 w-8 shrink-0 text-indigoGlow" />
          <p>
            Even if traffic traverses your self-hosted relay server, it remains
            end-to-end encrypted. Zero-knowledge by design.
          </p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            onClick={() => onApprove(device)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyanGlow to-indigoGlow px-4 py-2.5 text-sm font-semibold text-obsidian transition hover:brightness-110"
          >
            <CheckCircle2 className="h-4 w-4" />
            Verify & Connect
          </button>
        </div>
      </div>
    </div>
  );
}
