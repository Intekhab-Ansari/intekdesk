import { useState } from 'react';
import { ArrowUpRight, ChevronDown, Sparkles, X } from 'lucide-react';
import { APP_VERSION, UpdateManifest } from '../config/appMeta';

interface UpdateBannerProps {
  manifest: UpdateManifest;
  onDismiss: () => void;
}

export function UpdateBanner({ manifest, onDismiss }: UpdateBannerProps) {
  const [showNotes, setShowNotes] = useState(false);

  return (
    <div
      role="status"
      className="glass-card mb-5 overflow-hidden rounded-2xl border-[#0A7AFF]/40 bg-gradient-to-r from-[#0A1E3D] via-[#0B172C] to-[#081224]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A7AFF]/20 text-[#5BA8FF] ring-1 ring-[#0A7AFF]/40">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-white">
                {manifest.critical ? 'Critical update required' : 'New update available'}
              </span>
              <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                v{APP_VERSION} → <strong className="text-[#5BA8FF]">v{manifest.version}</strong>
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Released {manifest.releaseDate} · Install to get the latest security &amp; performance improvements.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {manifest.notes.length > 0 && (
            <button
              onClick={() => setShowNotes((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
            >
              What&apos;s new
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showNotes ? 'rotate-180' : ''}`}
              />
            </button>
          )}
          <a
            href={manifest.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A7AFF] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E88FF]"
          >
            Update Now
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          {!manifest.critical && (
            <button
              onClick={onDismiss}
              aria-label="Dismiss update notification"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {showNotes && manifest.notes.length > 0 && (
        <div className="border-t border-white/10 bg-obsidian/50 px-5 py-3">
          <ul className="space-y-1 text-xs text-slate-300">
            {manifest.notes.map((note) => (
              <li key={note} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A7AFF]" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
