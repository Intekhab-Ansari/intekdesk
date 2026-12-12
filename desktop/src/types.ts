export type Platform = 'windows' | 'macos' | 'linux' | 'android';

export type ConnectionMode = 'p2p-quic' | 'relay-e2ee' | 'adb-turbo';

export interface Device {
  id: string;
  name: string;
  platform: Platform;
  osVersion: string;
  online: boolean;
  lastSeen: string;
  resolution: string;
  fpsCap: number;
  latencyMs: number;
  mode: ConnectionMode;
  trusted: boolean;
  fingerprint: string;
}

export interface SessionPermissions {
  viewScreen: boolean;
  controlInput: boolean;
  clipboardSync: boolean;
  fileTransfer: boolean;
  audioStream: boolean;
  privacyCurtain: boolean;
  autoLockOnDisconnect: boolean;
}

export interface AuditEntry {
  id: string;
  time: string;
  device: string;
  event: string;
  status: 'verified' | 'blocked' | 'info';
}
