export interface FeatureItem {
  title: string;
  description: string;
  detail: string;
}

export const CORE_FEATURES: FeatureItem[] = [
  {
    title: 'Fast & Smooth',
    description:
      'Connects directly device-to-device for quick clicks, typing, and scrolling.',
    detail: 'Direct P2P link',
  },
  {
    title: 'Auto-Sharp Quality',
    description:
      'Crisp 1080p on fast Wi-Fi. Gently adapts on slow internet so text stays clear.',
    detail: 'Smart Auto · Lossless PNG',
  },
  {
    title: 'No Time Limits',
    description:
      'Stay connected for hours — no countdowns, no popups, no forced disconnects.',
    detail: 'Free forever',
  },
  {
    title: 'PC & Phone Ready',
    description:
      'Help on Windows, Mac, Linux, or Android — share a 9-digit ID or scan a QR code.',
    detail: 'All devices in one app',
  },
  {
    title: 'Real Keys & Shortcuts',
    description:
      'Physical Win key, Alt + Tab, Task Manager, Lock PC, and 1-click screenshots work.',
    detail: 'Full remote control',
  },
  {
    title: 'You Stay in Charge',
    description:
      'Every connection needs your approval. Pause control or end the call in one click.',
    detail: 'Safe & host-approved',
  },
];

export interface ComparisonRow {
  capability: string;
  intekdesk: string;
  anydesk: string;
  rustdesk: string;
  parsec: string;
}

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    capability: 'Free with no time limits',
    intekdesk: 'yes',
    anydesk: 'Limits',
    rustdesk: 'yes',
    parsec: 'Personal',
  },
  {
    capability: 'PC ↔ Android both ways',
    intekdesk: 'yes',
    anydesk: 'yes',
    rustdesk: 'yes',
    parsec: 'no',
  },
  {
    capability: 'No account or login needed',
    intekdesk: 'yes',
    anydesk: 'yes',
    rustdesk: 'yes',
    parsec: 'no',
  },
  {
    capability: 'Auto-sharp 1080p text',
    intekdesk: 'yes',
    anydesk: 'Partial',
    rustdesk: 'Partial',
    parsec: 'yes',
  },
  {
    capability: 'Private encrypted link',
    intekdesk: 'yes',
    anydesk: 'yes',
    rustdesk: 'yes',
    parsec: 'yes',
  },
  {
    capability: 'Self-host your own server',
    intekdesk: 'yes',
    anydesk: 'no',
    rustdesk: 'yes',
    parsec: 'no',
  },
];

export const SECURITY_SPECS = [
  {
    label: 'Private Screen',
    value: 'Only your two devices see it',
    note: 'Everything is locked directly between sender and receiver before sharing starts.',
    tag: 'End-to-End Encrypted',
  },
  {
    label: 'Approval First',
    value: 'Nobody connects silently',
    note: 'You always tap Accept and can match the 6-digit code shown on both screens.',
    tag: '6-Digit Match Code',
  },
  {
    label: 'Blind Relay',
    value: 'Servers cannot view anything',
    note: 'Even across strict networks, the relay only passes locked packets it cannot read.',
    tag: 'Zero-Knowledge Relay',
  },
  {
    label: 'Instant Pause',
    value: 'Stop control in one click',
    note: 'Toggle Pause Control anytime or click End to stop both devices immediately.',
    tag: 'Host Stays in Control',
  },
];

export const FAQ_ITEMS = [
  {
    question: 'Is IntekDesk free? Are there any time limits?',
    answer:
      'Yes — completely free with no countdown timers, no forced disconnects, and no login required.',
  },
  {
    question: 'How do I connect two devices?',
    answer:
      'Open IntekDesk on both devices, share the 9-digit ID (or QR link), and click Accept. Sharing starts in seconds.',
  },
  {
    question: 'What happens if my internet is slow?',
    answer:
      'Auto mode automatically lowers frame size to keep control smooth while protecting text clarity so everything stays readable.',
  },
  {
    question: 'Can I use it between a PC and an Android phone?',
    answer:
      'Yes. View or control your PC from your phone, or control an Android phone right from your desktop.',
  },
  {
    question: 'Can anyone else see my screen?',
    answer:
      'No. Every session is encrypted end-to-end between the two approved devices. Servers never see your screen or keystrokes.',
  },
];
