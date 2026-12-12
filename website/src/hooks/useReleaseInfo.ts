import { useEffect, useState } from 'react';
import { APP_VERSION, PlatformKey } from '../data/downloads';

export interface ReleaseManifest {
  version: string;
  releaseDate: string;
  critical?: boolean;
  downloadUrl: string;
  notes: string[];
  platforms?: Partial<Record<PlatformKey, string>>;
}

export function useReleaseInfo() {
  const [release, setRelease] = useState<ReleaseManifest | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ReleaseManifest | null) => {
        if (active && data?.version) setRelease(data);
      })
      .catch(() => {
        // Keep static fallback metadata if manifest fetch fails.
      });
    return () => {
      active = false;
    };
  }, []);

  const versionLabel = release ? `v${release.version}` : APP_VERSION;

  const getDownloadHref = (platform: PlatformKey, fallback: string) => {
    const dynamicUrl = release?.platforms?.[platform];
    return dynamicUrl && !dynamicUrl.startsWith('#') ? dynamicUrl : fallback;
  };

  return { release, versionLabel, getDownloadHref };
}
