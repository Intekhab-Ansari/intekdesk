export const APP_VERSION = '0.2.100';
export const APPLIED_VERSION_KEY = 'intekdesk_applied_version';
export const UPDATE_MANIFEST_URL =
  'https://raw.githubusercontent.com/Intekhab-Ansari/intekdesk/main/website/public/version.json';
export const FALLBACK_UPDATE_MANIFEST_URL = 'https://intekdesk.vercel.app/version.json';
export const GITHUB_LATEST_RELEASE_API =
  'https://api.github.com/repos/Intekhab-Ansari/intekdesk/releases/latest';
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

let runtimeAppVersion: string | null = null;

export function setRuntimeAppVersion(version: string) {
  if (version && version.trim()) {
    runtimeAppVersion = version.trim();
  }
}

export function getInstalledVersion(): string {
  if (runtimeAppVersion) {
    return runtimeAppVersion;
  }
  return APP_VERSION;
}

export interface UpdateManifest {
  version: string;
  releaseDate: string;
  critical?: boolean;
  downloadUrl: string;
  notes: string[];
  platforms?: Partial<Record<'windows' | 'macos' | 'linux' | 'android', string>>;
}

/**
 * Returns > 0 if `a` is newer than `b`, < 0 if older, 0 if equal.
 */
export function compareVersions(a: string, b: string): number {
  const clean = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const pa = clean(a);
  const pb = clean(b);
  const len = Math.max(pa.length, pb.length);

  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
