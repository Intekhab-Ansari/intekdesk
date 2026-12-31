import { useCallback, useEffect, useState } from 'react';
import {
  compareVersions,
  FALLBACK_UPDATE_MANIFEST_URL,
  getInstalledVersion,
  setRuntimeAppVersion,
  UPDATE_CHECK_INTERVAL_MS,
  UPDATE_MANIFEST_URL,
  UpdateManifest,
} from '../config/appMeta';

type TauriInternals = {
  invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
};

const DISMISSED_KEY = 'intekdesk_dismissed_update_version';

export type UpdateStatus = 'idle' | 'checking' | 'available' | 'up-to-date' | 'offline';

export function useUpdateCheck() {
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [manifest, setManifest] = useState<UpdateManifest | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const checkForUpdates = useCallback(async (manual = false) => {
    setStatus('checking');
    try {
      const tauri = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__;
      if (tauri?.invoke) {
        try {
          const realVer = await tauri.invoke<string>('get_app_version');
          if (realVer) setRuntimeAppVersion(realVer);
        } catch {
          // ignore if running outside Tauri
        }
      }

      let data: UpdateManifest | null = null;
      for (const url of [UPDATE_MANIFEST_URL, FALLBACK_UPDATE_MANIFEST_URL]) {
        try {
          const response = await fetch(`${url}?t=${Date.now()}`, {
            cache: 'no-store',
          });
          if (response.ok) {
            data = (await response.json()) as UpdateManifest;
            break;
          }
        } catch {
          // try fallback manifest URL
        }
      }
      if (!data) throw new Error('Unable to reach update manifest');

      if (compareVersions(data.version, getInstalledVersion()) > 0) {
        setManifest(data);
        setStatus('available');
        const savedDismissed = localStorage.getItem(DISMISSED_KEY);
        setDismissed(!manual && !data.critical && savedDismissed === data.version);
      } else {
        setManifest(data);
        setStatus('up-to-date');
        setDismissed(false);
      }
    } catch {
      // Fail quietly when offline so the app stays responsive.
      setStatus('offline');
    }
  }, []);

  useEffect(() => {
    void checkForUpdates(false);
    const timer = window.setInterval(() => {
      void checkForUpdates(false);
    }, UPDATE_CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [checkForUpdates]);

  const dismissUpdate = useCallback(() => {
    if (manifest && !manifest.critical) {
      localStorage.setItem(DISMISSED_KEY, manifest.version);
      setDismissed(true);
    }
  }, [manifest]);

  return {
    status,
    manifest,
    showBanner: status === 'available' && manifest !== null && !dismissed,
    checkForUpdates,
    dismissUpdate,
  };
}
