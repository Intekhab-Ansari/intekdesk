export interface FeatureItem {
  title: string;
  description: string;
  detail: string;
}

export const CORE_FEATURES: FeatureItem[] = [
  {
    title: 'Direct P2P Low Latency',
    description:
      'GPU framebuffer capture paired with hardware video encoders and direct UDP/QUIC transport keeps sessions crisp and responsive.',
    detail: '5–12 ms typical on LAN',
  },
  {
    title: 'Dual-Mode Android Control',
    description:
      'Use wireless MediaProjection + Accessibility from anywhere, or switch to ADB Turbo mode for screen-off mirroring and key-mapping.',
    detail: 'No root required',
  },
  {
    title: 'No Session Time Limits',
    description:
      'Run IntekDesk over direct P2P or your own lightweight relay server. No countdown timers, forced disconnects, or seat paywalls.',
    detail: 'Self-hostable in Docker',
  },
  {
    title: 'Granular Live Permissions',
    description:
      'Approve every connection and toggle screen view, mouse/keyboard, clipboard, audio, and file transfer independently in real time.',
    detail: 'Host stays in control',
  },
  {
    title: 'Privacy Curtain & Auto-Lock',
    description:
      'Blank out your physical desk monitor while working remotely, and automatically lock the OS session the instant you disconnect.',
    detail: 'Built for physical safety',
  },
  {
    title: 'Small Memory-Safe Core',
    description:
      'A single Rust core powers cryptography, networking, and framing across Windows, macOS, Linux, and Android via native bindings.',
    detail: 'Zero-GC Rust engine',
  },
];

export interface ComparisonRow {
  capability: string;
  intekdesk: string;
  qtscrcpy: string;
  parsec: string;
  rustdesk: string;
  anydesk: string;
}

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    capability: 'Two-Way (PC ↔ Android ↔ PC)',
    intekdesk: 'Yes',
    qtscrcpy: 'PC → Android only',
    parsec: 'No Android host',
    rustdesk: 'Yes',
    anydesk: 'Yes',
  },
  {
    capability: 'ADB Turbo + Key Mapping',
    intekdesk: 'Yes',
    qtscrcpy: 'Yes',
    parsec: 'No',
    rustdesk: 'No',
    anydesk: 'No',
  },
  {
    capability: 'Hardware 60–120 FPS Pipeline',
    intekdesk: 'Yes',
    qtscrcpy: 'Android only',
    parsec: 'Yes',
    rustdesk: 'Partial',
    anydesk: 'Partial',
  },
  {
    capability: 'End-to-End Encrypted Relay',
    intekdesk: 'Noise XX E2EE',
    qtscrcpy: 'Local ADB',
    parsec: 'DTLS',
    rustdesk: 'NaCl E2EE',
    anydesk: 'TLS 1.2',
  },
  {
    capability: 'Unlimited Self-Hosted Sessions',
    intekdesk: 'Yes',
    qtscrcpy: 'Local only',
    parsec: 'Cloud required',
    rustdesk: 'Yes',
    anydesk: 'Commercial limits',
  },
];

export const SECURITY_SPECS = [
  {
    label: 'Session Cipher',
    value: 'Noise_XX_25519_ChaChaPoly_BLAKE2s',
    note: 'Ephemeral Diffie-Hellman key exchange with forward secrecy per session.',
  },
  {
    label: 'Device Identity',
    value: 'Ed25519 Key Pinning + 6-Digit SAS',
    note: 'Compare matching verification codes out-of-band to stop man-in-the-middle attacks.',
  },
  {
    label: 'Relay Privacy',
    value: 'Zero-Knowledge Blind Relay',
    note: 'Relay servers forward encrypted packets only — they never hold session keys.',
  },
  {
    label: 'Unattended Access',
    value: 'Argon2id + Optional TOTP 2FA',
    note: 'Paired with rate limiting, IP backoff, and a tamper-evident local audit log.',
  },
];

export const FAQ_ITEMS = [
  {
    question: 'Are there any time limits on remote sessions?',
    answer:
      'No. IntekDesk has no countdown timers, forced reconnects, or commercial session popups. Connect directly peer-to-peer or run your own free relay server using our Docker image.',
  },
  {
    question: 'Can I control an Android phone from my PC and my PC from my phone?',
    answer:
      'Yes. IntekDesk combines both directions in one app: wireless MediaProjection + Accessibility for anywhere control, plus optional ADB Turbo mode for low-latency mirroring and gaming key-mapping.',
  },
  {
    question: 'Can the relay server see my screen or keystrokes?',
    answer:
      'No. Every session negotiates an end-to-end encrypted Noise XX tunnel directly between the two devices before any video, audio, or input frame is sent. The relay only passes ciphertext.',
  },
  {
    question: 'Which operating systems are supported?',
    answer:
      'Windows 10/11, macOS 12.3+ (Apple Silicon and Intel), Linux (Wayland PipeWire and X11), and Android 10+. The self-hosted relay runs anywhere Docker or Rust runs.',
  },
];
