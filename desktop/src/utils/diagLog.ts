type TauriInternals = {
  invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
};

function getTauri(): TauriInternals | undefined {
  return (window as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__;
}

export function logDiag(tag: string, message: string): void {
  const line = `[js:${tag}] ${message}`;
  const tauri = getTauri();
  if (tauri?.invoke) {
    void tauri.invoke('append_diag_log', { line }).catch(() => {});
  } else {
    // Browser dev fallback
    console.info(line);
  }
}

export async function readDiagLog(maxLines = 250): Promise<string> {
  const tauri = getTauri();
  if (!tauri?.invoke) return 'Diagnostic logs are available in the desktop app.';
  try {
    return await tauri.invoke<string>('read_diag_log', { maxLines });
  } catch (err) {
    return `Failed to read log: ${err instanceof Error ? err.message : String(err)}`;
  }
}

export async function clearDiagLog(): Promise<void> {
  const tauri = getTauri();
  if (!tauri?.invoke) return;
  try {
    await tauri.invoke('clear_diag_log');
  } catch {
    // ignore
  }
}

export async function getDiagLogPath(): Promise<string> {
  const tauri = getTauri();
  if (!tauri?.invoke) return '';
  try {
    return await tauri.invoke<string>('get_diag_log_path');
  } catch {
    return '';
  }
}
