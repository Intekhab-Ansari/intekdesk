import { AlertTriangle, CheckCircle2, Loader2, Lock, QrCode, ShieldCheck, X } from 'lucide-react';
import { OutgoingConnectState } from '../hooks/useRelayClient';
import { Device } from '../types';

interface PairingModalProps {
  device: Device | null;
  outgoingState: OutgoingConnectState | null;
  isLight?: boolean;
  onClose: () => void;
  onApprove: (device: Device, sasCode: string) => void;
}

export function PairingModal({
  device,
  outgoingState,
  isLight = false,
  onClose,
  onApprove,
}: PairingModalProps) {
  if (!device) return null;

  const sasCode = device.id.replace(/[-\s]/g, '').slice(0, 6);
  const isWaiting = outgoingState?.status === 'waiting';
  const isRejected = outgoingState?.status === 'rejected';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="studio-card glow-ring relative w-full max-w-md rounded-2xl p-6">
        <button
          onClick={onClose}
          className={`absolute right-4 top-4 rounded-lg p-1.5 transition ${
            isLight
              ? 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              : 'text-slate-400 hover:bg-white/10 hover:text-white'
          }`}
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyanGlow/20 to-violetGlow/20 text-[#0A7AFF] ring-1 ring-[#0A7AFF]/30">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h2 className={`text-lg font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Connect to Device
            </h2>
            <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Private encrypted connection
            </p>
          </div>
        </div>

        <div
          className={`mb-5 rounded-xl border p-4 text-center ${
            isLight ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-obsidian/70'
          }`}
        >
          <p className={`mb-2 text-xs uppercase tracking-widest ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Security code for {device.name}
          </p>
          <div className="font-mono text-3xl font-bold tracking-[0.3em] text-[#0A7AFF]">
            {sasCode.slice(0, 3)} {sasCode.slice(3, 6)}
          </div>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium text-emerald-500">
            <Lock className="h-3.5 w-3.5" />
            <span>Protected &amp; Private</span>
          </div>
        </div>

        {isWaiting && (
          <div
            className={`mb-5 flex items-center gap-3 rounded-xl border p-3.5 text-xs ${
              isLight
                ? 'border-[#0A7AFF]/30 bg-[#0A7AFF]/10 text-slate-700'
                : 'border-[#0A7AFF]/35 bg-[#0A7AFF]/10 text-slate-200'
            }`}
          >
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#0A7AFF]" />
            <div>
              <p className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Waiting for them to accept…
              </p>
              <p className={`mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                A request was sent to {device.id}. Screen sharing starts as soon as they click Allow.
              </p>
            </div>
          </div>
        )}

        {isRejected && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-500">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            <div>
              <p className="font-semibold">Could not connect</p>
              <p className="mt-0.5 opacity-90">{outgoingState?.reason}</p>
            </div>
          </div>
        )}

        {!isWaiting && !isRejected && (
          <div
            className={`mb-6 flex items-center gap-3 rounded-xl border p-3 text-xs ${
              isLight
                ? 'border-indigo-200 bg-indigo-50 text-slate-700'
                : 'border-indigoGlow/25 bg-indigoGlow/10 text-slate-300'
            }`}
          >
            <QrCode className="h-8 w-8 shrink-0 text-[#0A7AFF]" />
            <p>
              The other person will see your name and must click Allow before you can view or control their screen.
            </p>
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
              isLight
                ? 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            Cancel
          </button>
          <button
            onClick={() => onApprove(device, sasCode)}
            disabled={isWaiting}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyanGlow to-indigoGlow px-4 py-2.5 text-sm font-semibold text-obsidian transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isWaiting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Waiting…
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                {isRejected ? 'Retry Connect' : 'Verify & Connect'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
