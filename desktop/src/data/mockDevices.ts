import { AuditEntry, Device } from '../types';

export const MY_DEVICE_ID = '482-917-034';
export const MY_FINGERPRINT = '7F4A · 9C21 · E8B0 · 34D5';

/**
 * Starts empty so only real devices you pair or connect to appear here.
 */
export const DEFAULT_SAVED_DEVICES: Device[] = [];

export const INITIAL_AUDIT_LOG: AuditEntry[] = [
  {
    id: '1',
    time: 'Session start',
    device: 'Local Host',
    event: 'Noise_XX_25519_ChaChaPoly_BLAKE2s E2EE engine initialized',
    status: 'verified',
  },
];
