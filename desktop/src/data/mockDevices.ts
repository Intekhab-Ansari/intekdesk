import { AuditEntry, Device } from '../types';

export const MY_DEVICE_ID = '482-917-034';
export const MY_FINGERPRINT = '7F4A · 9C21 · E8B0 · 34D5';

export const MOCK_DEVICES: Device[] = [
  {
    id: '814-209-663',
    name: 'Studio Workstation',
    platform: 'windows',
    osVersion: 'Windows 11 Pro',
    online: true,
    lastSeen: 'Active now',
    resolution: '2560 × 1440',
    fpsCap: 120,
    latencyMs: 7,
    mode: 'p2p-quic',
    trusted: true,
    fingerprint: 'A1B2 · 44C9 · 7E3F · 09DA',
  },
  {
    id: '590-143-827',
    name: 'MacBook Pro M4',
    platform: 'macos',
    osVersion: 'macOS Sequoia',
    online: true,
    lastSeen: 'Active now',
    resolution: '3024 × 1964',
    fpsCap: 120,
    latencyMs: 11,
    mode: 'p2p-quic',
    trusted: true,
    fingerprint: 'D9E4 · 118A · 55F0 · 6C2E',
  },
  {
    id: '207-654-391',
    name: 'Pixel 9 Pro',
    platform: 'android',
    osVersion: 'Android 15 (ADB Turbo)',
    online: true,
    lastSeen: 'Active now',
    resolution: '1280 × 2856',
    fpsCap: 60,
    latencyMs: 19,
    mode: 'adb-turbo',
    trusted: true,
    fingerprint: '33C7 · 9F10 · 82AB · 4E71',
  },
  {
    id: '935-772-118',
    name: 'Home Lab Server',
    platform: 'linux',
    osVersion: 'Ubuntu 24.04 (Wayland)',
    online: true,
    lastSeen: 'Active now',
    resolution: '1920 × 1080',
    fpsCap: 60,
    latencyMs: 24,
    mode: 'relay-e2ee',
    trusted: true,
    fingerprint: '88F1 · 20D3 · 67AC · 9B44',
  },
];

export const MOCK_AUDIT_LOG: AuditEntry[] = [
  {
    id: '1',
    time: '09:18:42',
    device: 'Studio Workstation',
    event: 'Noise_XX_25519 handshake completed (Direct P2P)',
    status: 'verified',
  },
  {
    id: '2',
    time: '08:54:11',
    device: 'Pixel 9 Pro',
    event: 'ADB Turbo bridge authorized via Ed25519 key pin',
    status: 'verified',
  },
  {
    id: '3',
    time: 'Yesterday',
    device: 'Unknown IP (185.220.x.x)',
    event: 'Invalid SAS attempt rejected & rate-limited',
    status: 'blocked',
  },
  {
    id: '4',
    time: 'Yesterday',
    device: 'Home Lab Server',
    event: 'Relay fallback active (zero-knowledge encrypted pipe)',
    status: 'info',
  },
];
