import { useState } from 'react';
import { CheckCircle2, ChevronDown, Download, RotateCw, Sparkles, X } from 'lucide-react';
import { getInstalledVersion, UpdateManifest } from '../config/appMeta';

type TauriInternals = {
  invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
};

interface UpdateBannerProps {
  manifest: UpdateManifest;
  onDismiss: () => void;
}

type InstallStage = 'idle' | 'downloading' | 'verifying' | 'ready' | 'error';

export function UpdateBanner({ manifest, onDismiss }: UpdateBannerProps) {
  const [showNotes, setShowNotes] = useState(false);
  const [stage, setStage] = useState<InstallStage>('idle');
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');

  const startInAppUpdate = async () => {
    if (stage !== 'idle' && stage !== 'error') return;
    const installerUrl = manifest.platforms?.windows || manifest.downloadUrl;
    const tauri = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__;

    if (tauri?.invoke) {
      let progressTimer: number | null = null;
      try {
        setStage('downloading');
        setProgress(15);
        setStatusMsg(`Downloading IntekDesk v${manifest.version}...`);
        progressTimer = window.setInterval(() => {
          setProgress((prev) => (prev < 80 ? prev + Math.max(1, Math.round((80 - prev) * 0.14)) : prev));
        }, 350);
        await tauri.invoke('download_windows_update', { url: installerUrl });
        if (progressTimer !== null) window.clearInterval(progressTimer);
        setStage('verifying');
        setProgress(88);
        setStatusMsg(`Installing IntekDesk v${manifest.version} & restarting...`);
        await new Promise((r) => setTimeout(r, 250));
        setProgress(96);
        await tauri.invoke('launch_windows_update');
        return;
      } catch (err) {
        if (progressTimer !== null) window.clearInterval(progressTimer);
        setStage('error');
        setProgress(0);
        setStatusMsg(`Update failed: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }

    setStage('downloading');
    setProgress(25);
    setStatusMsg(`Downloading IntekDesk v${manifest.version} installer...`);

    const link = document.createElement('a');
    link.href = installerUrl;
    link.download = `IntekDesk_${manifest.version}_x64-setup.exe`;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    await new Promise((r) => setTimeout(r, 800));
    setStage('verifying');
    setProgress(75);
    setStatusMsg('Installer download started in your browser/Downloads folder...');
    await new Promise((r) => setTimeout(r, 700));

    setStage('ready');
    setProgress(100);
    setStatusMsg(`Run the downloaded IntekDesk_${manifest.version}_x64-setup.exe to finish updating.`);
  };

  return (
    <div
      role="status"
      className="mb-5 overflow-hidden rounded-2xl border border-[#0A7AFF]/40 bg-gradient-to-r from-[#0A1E3D] via-[#0B172C] to-[#081224] shadow-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A7AFF]/20 text-[#5BA8FF] ring-1 ring-[#0A7AFF]/40">
            {stage === 'ready' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-white">
                {stage === 'ready'
                  ? `Updated to v${manifest.version}`
                  : manifest.critical
                  ? 'Critical update required'
                  : 'New update available'}
              </span>
              <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                v{getInstalledVersion()} → <strong className="text-[#5BA8FF]">v{manifest.version}</strong>
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {stage === 'idle'
                ? `Released ${manifest.releaseDate} · Click Update Now to install inside the app.`
                : statusMsg}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {manifest.notes.length > 0 && stage === 'idle' && (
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

          {(stage === 'idle' || stage === 'error') && (
            <button
              onClick={() => void startInAppUpdate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A7AFF] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E88FF]"
            >
              <Download className="h-3.5 w-3.5" />
              {stage === 'error' ? 'Retry Update' : 'Update Now'}
            </button>
          )}

          {(stage === 'downloading' || stage === 'verifying') && (
            <span className="rounded-lg bg-[#0A7AFF]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#60A5FA]">
              {progress}%
            </span>
          )}

          {stage === 'ready' && (
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-obsidian transition hover:bg-emerald-400"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Restart App
            </button>
          )}

          {!manifest.critical && stage === 'idle' && (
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

      {stage !== 'idle' && (
        <div className="px-4 pb-3 sm:px-5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                stage === 'ready' ? 'bg-emerald-400' : 'bg-[#0A7AFF]'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {showNotes && manifest.notes.length > 0 && stage === 'idle' && (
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
