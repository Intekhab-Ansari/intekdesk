import { useCallback, useEffect, useState } from 'react';
import {
  compareVersions,
  FALLBACK_UPDATE_MANIFEST_URL,
  getInstalledVersion,
  GITHUB_LATEST_RELEASE_API,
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

      const candidates: UpdateManifest[] = [];
      let publishedLatest: UpdateManifest | null = null;

      try {
        const res = await fetch(GITHUB_LATEST_RELEASE_API, { cache: 'no-store' });
        if (res.ok) {
          const rel = (await res.json()) as {
            tag_name?: string;
            published_at?: string;
            html_url?: string;
            body?: string;
            draft?: boolean;
            assets?: Array<{ name?: string; browser_download_url?: string }>;
          };
          const ver = String(rel.tag_name || '').replace(/^v/i, '').trim();
          const winAsset = rel.assets?.find((a) =>
            String(a.name || '').toLowerCase().endsWith('-setup.exe')
          );
          const apkAsset = rel.assets?.find((a) =>
            String(a.name || '').toLowerCase().endsWith('.apk')
          );
          if (ver && !rel.draft && winAsset?.browser_download_url) {
            publishedLatest = {
              version: ver,
              releaseDate:
                String(rel.published_at || '').slice(0, 10) ||
                new Date().toISOString().slice(0, 10),
              critical: true,
              downloadUrl:
                rel.html_url ||
                `https://github.com/Intekhab-Ansari/intekdesk/releases/tag/v${ver}`,
              notes: rel.body ? [rel.body.split('\n')[0]] : [`IntekDesk v${ver} release`],
              platforms: {
                windows: winAsset.browser_download_url,
                android:
                  apkAsset?.browser_download_url ||
                  `https://github.com/Intekhab-Ansari/intekdesk/releases/download/v${ver}/intekdesk-android.apk`,
              },
            };
            candidates.push(publishedLatest);
          }
        }
      } catch {
        // ignore GitHub API failure
      }

      // Only accept manifest sources whose version is already published (<= publishedLatest when known)
      await Promise.all(
        [UPDATE_MANIFEST_URL, FALLBACK_UPDATE_MANIFEST_URL].map(async (url) => {
          try {
            const response = await fetch(`${url}?t=${Date.now()}`, {
              cache: 'no-store',
            });
            if (!response.ok) return;
            const json = (await response.json()) as UpdateManifest;
            if (!json?.version) return;
            if (publishedLatest && compareVersions(json.version, publishedLatest.version) > 0) {
              // Build for json.version is still in progress on GitHub Actions
              return;
            }
            candidates.push(json);
          } catch {
            // ignore individual source failure
          }
        })
      );

      if (candidates.length === 0) throw new Error('Unable to reach any published update');
      candidates.sort((a, b) => compareVersions(b.version, a.version));
      const data = candidates[0];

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
