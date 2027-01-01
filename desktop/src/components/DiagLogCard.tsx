import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, FileText, RefreshCw, Trash2 } from 'lucide-react';
import { clearDiagLog, getDiagLogPath, readDiagLog } from '../utils/diagLog';

export function DiagLogCard({ isLight }: { isLight: boolean }) {
  const [logText, setLogText] = useState('Loading logs...');
  const [logPath, setLogPath] = useState('');
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    const [text, path] = await Promise.all([readDiagLog(250), getDiagLogPath()]);
    setLogText(text || 'No logs yet.');
    setLogPath(path);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(logText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleClear = async () => {
    await clearDiagLog();
    await refresh();
  };

  return (
    <div className="studio-card space-y-3 rounded-2xl p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#0A7AFF]" />
          <h3 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
            Error &amp; Diagnostic Logs
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => void refresh()}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              isLight
                ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0A7AFF] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E88FF]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Logs'}
          </button>
          <button
            onClick={() => void handleClear()}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/25"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      </div>
      {logPath && (
        <p className={`truncate font-mono text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          File: {logPath}
        </p>
      )}
      <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-white/10 bg-obsidian p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
        {logText}
      </pre>
    </div>
  );
}
