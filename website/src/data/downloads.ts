export type PlatformKey = 'windows' | 'macos' | 'linux' | 'android' | 'server';

export interface DownloadOption {
  label: string;
  arch: string;
  format: string;
  size: string;
  href: string;
}

export interface PlatformDownload {
  id: PlatformKey;
  name: string;
  tagline: string;
  requirements: string;
  primary: DownloadOption;
  secondary?: DownloadOption;
  highlights: string[];
}

export const APP_VERSION = 'v0.2.101';
export const GITHUB_RELEASES_URL = 'https://github.com/Intekhab-Ansari/intekdesk/releases';

/**
 * Replace each `href` with your direct GitHub Release asset URL when publishing.
 */
export const PLATFORM_DOWNLOADS: PlatformDownload[] = [
  {
    id: 'windows',
    name: 'Windows',
    tagline: 'Fast, clear desktop sharing for Windows 10 and 11.',
    requirements: 'Windows 10 / 11 (64-bit)',
    primary: {
      label: 'Download for Windows',
      arch: 'x64',
      format: '.exe Installer',
      size: '~2.3 MB',
      href: 'https://github.com/Intekhab-Ansari/intekdesk/releases/download/v0.2.101/IntekDesk_0.2.101_x64-setup.exe',
    },
    secondary: {
      label: 'MSI Installer',
      arch: 'x64',
      format: '.msi',
      size: '~3.3 MB',
      href: 'https://github.com/Intekhab-Ansari/intekdesk/releases/download/v0.2.101/IntekDesk_0.2.101_x64_en-US.msi',
    },
    highlights: ['Auto 1080p sharp text', 'Physical Win key works', 'Smooth minimize & live bar'],
  },
  {
    id: 'macos',
    name: 'macOS',
    tagline: 'Clean desktop app for Apple Silicon and Intel Macs.',
    requirements: 'macOS 12.3 or newer',
    primary: {
      label: 'Download for macOS',
      arch: 'Apple Silicon',
      format: '.dmg',
      size: '~13 MB',
      href: '#download-macos-arm64',
    },
    secondary: {
      label: 'Intel Mac',
      arch: 'x86_64',
      format: '.dmg',
      size: '~14 MB',
      href: '#download-macos-x64',
    },
    highlights: ['Works on M1 – M4 Macs', 'Easy share by ID', 'Encrypted sessions'],
  },
  {
    id: 'linux',
    name: 'Linux',
    tagline: 'Lightweight app for Ubuntu, Fedora, and Arch desktops.',
    requirements: 'Ubuntu 22.04+, Fedora 39+, Arch',
    primary: {
      label: 'Download for Linux',
      arch: 'x86_64',
      format: 'Binary',
      size: '~2 MB',
      href: 'https://github.com/Intekhab-Ansari/intekdesk/releases/download/v0.2.101/intekdesk-host-linux-x64',
    },
    secondary: {
      label: 'Debian / Ubuntu',
      arch: 'amd64',
      format: '.deb',
      size: '~12 MB',
      href: '#download-linux-deb',
    },
    highlights: ['Wayland & X11 ready', 'Fast & low memory', 'No login needed'],
  },
  {
    id: 'android',
    name: 'Android',
    tagline: 'Control your PC from your phone — or share your phone screen.',
    requirements: 'Android 10 or newer',
    primary: {
      label: 'Download APK',
      arch: 'arm64 + armv7',
      format: '.apk',
      size: '~17.9 MB',
      href: 'https://github.com/Intekhab-Ansari/intekdesk/releases/download/v0.2.101/intekdesk-android.apk',
    },
    secondary: {
      label: 'ADB Turbo Bridge',
      arch: 'Optional',
      format: 'scrcpy core',
      size: '~4 MB',
      href: '#download-android-turbo',
    },
    highlights: ['Control PC from phone', 'Control phone from PC', 'Custom gaming key-mapper'],
  },
  {
    id: 'server',
    name: 'Self-Host Server',
    tagline: 'Optional: host your own private connection server for teams.',
    requirements: 'Any small VPS or Docker host',
    primary: {
      label: 'Docker Compose',
      arch: 'amd64 / arm64',
      format: 'Dockerfile',
      size: '~6 MB',
      href: `${GITHUB_RELEASES_URL}`,
    },
    secondary: {
      label: 'View Source',
      arch: 'Rust',
      format: 'server/',
      size: 'Open',
      href: `${GITHUB_RELEASES_URL}`,
    },
    highlights: ['Zero session time limits', 'Never sees decrypted data', 'MIT / Apache-2.0 core'],
  },
];

export function detectUserPlatform(): PlatformKey {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('mac os') || ua.includes('macintosh')) return 'macos';
  if (ua.includes('linux')) return 'linux';
  return 'windows';
}
