import { CheckCircle2, ShieldAlert, X, XCircle } from 'lucide-react';
import { IncomingConnectRequest } from '../hooks/useRelayClient';

interface IncomingRequestModalProps {
  request: IncomingConnectRequest | null;
  isLight?: boolean;
  onAccept: () => void;
  onReject: () => void;
}

export function IncomingRequestModal({
  request,
  isLight = false,
  onAccept,
  onReject,
}: IncomingRequestModalProps) {
  if (!request) return null;

  const formattedSas =
    request.sas_code.length === 6
      ? `${request.sas_code.slice(0, 3)} ${request.sas_code.slice(3, 6)}`
      : request.sas_code;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="studio-card glow-ring relative w-full max-w-md rounded-2xl border border-[#0A7AFF]/40 p-6 shadow-[0_24px_64px_rgba(10,122,255,0.28)]">
        <button
          onClick={onReject}
          className={`absolute right-4 top-4 rounded-lg p-1.5 transition ${
            isLight
              ? 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              : 'text-slate-400 hover:bg-white/10 hover:text-white'
          }`}
          aria-label="Reject"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0A7AFF]/15 text-[#0A7AFF] ring-1 ring-[#0A7AFF]/35">
            <ShieldAlert className="h-6 w-6 animate-pulse" />
          </div>
          <div>
            <h2 className={`text-lg font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Someone Wants to Connect
            </h2>
            <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Allow this person to view and control your screen?
            </p>
          </div>
        </div>

        <div
          className={`mb-5 rounded-xl border p-4 ${
            isLight ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-obsidian/80'
          }`}
        >
          <div className={`flex items-center justify-between text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            <span>From</span>
            <span className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {request.from_name}
            </span>
          </div>
          <div className={`mt-2 flex items-center justify-between text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            <span>Device ID</span>
            <span className="font-mono font-semibold text-[#0A7AFF]">{request.from_id}</span>
          </div>
          {formattedSas && (
            <div className={`mt-3 border-t pt-3 text-center ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
              <p className={`text-[10px] uppercase tracking-widest ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Security Code
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-[0.28em] text-[#0A7AFF]">
                {formattedSas}
              </p>
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={onReject}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-500 transition hover:bg-rose-500/25"
          >
            <XCircle className="h-4 w-4" />
            Decline
          </button>
          <button
            onClick={onAccept}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-obsidian shadow-[0_8px_24px_rgba(16,185,129,0.35)] transition hover:bg-emerald-400"
          >
            <CheckCircle2 className="h-4 w-4" />
            Allow &amp; Share
          </button>
        </div>
      </div>
    </div>
  );
}
