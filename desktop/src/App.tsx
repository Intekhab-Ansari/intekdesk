import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Laptop,
  Lock,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Trash2,
  User,
} from 'lucide-react';
import { IncomingRequestModal } from './components/IncomingRequestModal';
import { PairingModal } from './components/PairingModal';
import { SessionOverlay } from './components/SessionOverlay';
import { UpdateBanner } from './components/UpdateBanner';
import { getInstalledVersion } from './config/appMeta';
import { useRelayClient } from './hooks/useRelayClient';
import { useUpdateCheck } from './hooks/useUpdateCheck';
import {
  DEFAULT_SAVED_DEVICES,
  INITIAL_AUDIT_LOG,
  MY_DEVICE_ID,
  MY_FINGERPRINT,
} from './data/mockDevices';
import { Device, Platform, SessionPermissions } from './types';

type Tab = 'devices' | 'security' | 'server';

function formatDeviceId(raw: string): string {
  const digits = raw.replace(/[^0-9A-Za-z]/g, '');
  if (digits.length === 9) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6, 9)}`;
  }
  return raw;
}

function createUniqueDeviceId(): string {
  const buf = new Uint32Array(3);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
  } else {
    buf[0] = Math.floor(Math.random() * 900) + 100;
    buf[1] = Math.floor(Math.random() * 900) + 100;
    buf[2] = Math.floor(Math.random() * 900) + 100;
  }
  const seg = (n: number) => String(100 + (n % 900));
  return `${seg(buf[0])}-${seg(buf[1])}-${seg(buf[2])}`;
}

function createUniqueFingerprint(): string {
  const buf = new Uint16Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < 4; i++) buf[i] = Math.floor(Math.random() * 0xffff);
  }
  return Array.from(buf)
    .map((v) => v.toString(16).toUpperCase().padStart(4, '0'))
    .join(' · ');
}

function PlatformIcon({ platform }: { platform: Platform }) {
  switch (platform) {
    case 'android':
      return <Smartphone className="h-5 w-5" />;
    case 'macos':
      return <Laptop className="h-5 w-5" />;
    case 'linux':
      return <Terminal className="h-5 w-5" />;
    default:
      return <Monitor className="h-5 w-5" />;
  }
}

export default function App() {
  const [myDeviceId, setMyDeviceId] = useState<string>(() => {
    const existing = localStorage.getItem('intekdesk_my_id');
    const migrated = localStorage.getItem('intekdesk_id_migrated_v2');
    if (existing && (migrated || existing !== MY_DEVICE_ID)) {
      return existing;
    }
    const fresh = createUniqueDeviceId();
    localStorage.setItem('intekdesk_my_id', fresh);
    localStorage.setItem('intekdesk_id_migrated_v2', '1');
    return fresh;
  });
  const [myDeviceName, setMyDeviceName] = useState<string>(() => {
    return localStorage.getItem('intekdesk_my_name') || 'My PC';
  });
  const [editingName, setEditingName] = useState(false);
  const [myFingerprint, setMyFingerprint] = useState<string>(() => {
    const existing = localStorage.getItem('intekdesk_my_fp');
    if (existing && existing !== MY_FINGERPRINT) {
      return existing;
    }
    const fresh = createUniqueFingerprint();
    localStorage.setItem('intekdesk_my_fp', fresh);
    return fresh;
  });
  const [devices, setDevices] = useState<Device[]>(() => {
    try {
      const saved = localStorage.getItem('intekdesk_saved_devices');
      const parsed = saved ? (JSON.parse(saved) as Device[]) : DEFAULT_SAVED_DEVICES;
      const seen = new Set<string>();
      return parsed.filter((d) => {
        const key = d.id.replace(/[-\s]/g, '');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    } catch {
      return DEFAULT_SAVED_DEVICES;
    }
  });
  const [tab, setTab] = useState<Tab>('devices');
  const [search, setSearch] = useState('');
  const [remoteId, setRemoteId] = useState('');
  const [copied, setCopied] = useState(false);
  const [pairingDevice, setPairingDevice] = useState<Device | null>(null);
  const [activeDevice, setActiveDevice] = useState<Device | null>(null);
  const [sessionRole, setSessionRole] = useState<'viewer' | 'host'>('viewer');
  const [showSplash, setShowSplash] = useState(true);
  const { status: updateStatus, manifest: updateManifest, showBanner, checkForUpdates, dismissUpdate } = useUpdateCheck();

  const handleSessionAccepted = useCallback(
    (peerId: string, role: 'viewer' | 'host') => {
      const normPeer = peerId.replace(/[-\s]/g, '');
      const formatted = formatDeviceId(normPeer);
      const dev: Device = pairingDevice ?? {
        id: formatted,
        name: `Device (${formatted})`,
        platform: 'windows',
        osVersion: 'Private Encrypted Session',
        online: true,
        lastSeen: 'Active now',
        resolution: 'HD',
        fpsCap: 60,
        latencyMs: 12,
        mode: 'relay-e2ee',
        trusted: true,
        fingerprint: 'Encrypted',
      };
      setDevices((prev) => {
        const exists = prev.some((d) => d.id.replace(/[-\s]/g, '') === normPeer);
        const next = exists ? prev : [dev, ...prev];
        localStorage.setItem('intekdesk_saved_devices', JSON.stringify(next));
        return next;
      });
      setPairingDevice(null);
      setSessionRole(role);
      setActiveDevice(dev);
    },
    [pairingDevice]
  );

  const handleRemoteSessionEnd = useCallback((peerId: string) => {
    setActiveDevice((curr) =>
      curr && curr.id.replace(/[-\s]/g, '') === peerId.replace(/[-\s]/g, '') ? null : curr
    );
  }, []);

  const handleIdAssigned = useCallback((assignedId: string) => {
    setMyDeviceId(assignedId);
    localStorage.setItem('intekdesk_my_id', assignedId);
    localStorage.setItem('intekdesk_id_migrated_v2', '1');
  }, []);

  useEffect(() => {
    if (localStorage.getItem('intekdesk_my_name')) return;
    const tauri = (
      window as unknown as {
        __TAURI_INTERNALS__?: {
          invoke?: <T>(cmd: string) => Promise<T>;
        };
      }
    ).__TAURI_INTERNALS__;
    tauri?.invoke?.<string>('get_device_name')
      .then((name) => {
        if (name && name.trim()) {
          setMyDeviceName(name.trim());
          localStorage.setItem('intekdesk_my_name', name.trim());
        }
      })
      .catch(() => {});
  }, []);

  const {
    relayUrl,
    relayStatus,
    incomingRequest,
    outgoingState,
    remoteFrame,
    updateRelayUrl,
    requestConnection,
    respondToIncoming,
    sendSessionEnd,
    sendRelayControl,
    clearOutgoingState,
  } = useRelayClient(
    myDeviceId,
    myDeviceName,
    myFingerprint,
    handleSessionAccepted,
    handleRemoteSessionEnd,
    handleIdAssigned
  );

  const [relayInput, setRelayInput] = useState(relayUrl);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 850);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!activeDevice) return;
    const peerId = activeDevice.id;
    const handleBeforeUnload = () => {
      sendSessionEnd(peerId);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [activeDevice, sendSessionEnd]);
  const [permissions, setPermissions] = useState<SessionPermissions>({
    viewScreen: true,
    controlInput: true,
    clipboardSync: true,
    fileTransfer: true,
    audioStream: true,
    privacyCurtain: false,
    autoLockOnDisconnect: true,
  });

  const filteredDevices = devices.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.id.includes(search) ||
      d.osVersion.toLowerCase().includes(search.toLowerCase())
  );

  const handleCopyId = () => {
    navigator.clipboard?.writeText(myDeviceId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleRotateId = () => {
    const nextId = createUniqueDeviceId();
    const nextFp = createUniqueFingerprint();
    setMyDeviceId(nextId);
    setMyFingerprint(nextFp);
    localStorage.setItem('intekdesk_my_id', nextId);
    localStorage.setItem('intekdesk_my_fp', nextFp);
    localStorage.setItem('intekdesk_id_migrated_v2', '1');
  };

  const handleTogglePermission = (key: keyof SessionPermissions) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleRemoveDevice = (id: string) => {
    setDevices((prev) => {
      const next = prev.filter((d) => d.id !== id);
      localStorage.setItem('intekdesk_saved_devices', JSON.stringify(next));
      return next;
    });
  };

  const handleQuickConnect = () => {
    const clean = remoteId.trim();
    if (!clean) return;
    setPairingDevice({
      id: clean,
      name: `Remote Peer (${clean})`,
      platform: 'windows',
      osVersion: 'Auto-detected on handshake',
      online: true,
      lastSeen: 'Connecting…',
      resolution: 'Adaptive',
      fpsCap: 120,
      latencyMs: 12,
      mode: 'p2p-quic',
      trusted: false,
      fingerprint: 'NEW · E2EE · TOFU · PENDING',
    });
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {showSplash && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-obsidian transition-opacity duration-300">
          <div className="animate-splash-pop flex flex-col items-center text-center">
            <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-3xl border border-[#0A7AFF]/35 bg-[#0A7AFF]/10 shadow-[0_0_40px_rgba(10,122,255,0.22)]">
              <img
                src="/intekdesk-icon.svg"
                alt="IntekDesk"
                className="h-20 w-20 rounded-2xl"
              />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              Intek<span className="text-[#0A7AFF]">Desk</span>
            </h1>
            <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.26em] text-slate-400">
              Any Device · Zero Limits
            </p>
          </div>
        </div>
      )}
      {/* Sidebar */}
      <aside className="glass-card flex w-full shrink-0 flex-col border-b border-white/10 p-5 lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:border-b-0 lg:border-r">
        <div className="mb-6 flex items-center gap-3">
          <img
            src="/intekdesk-icon.svg"
            alt="IntekDesk App Icon"
            className="h-11 w-11 rounded-xl shadow-lg"
          />
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white">
              Intek<span className="text-[#0A7AFF]">Desk</span>
            </h1>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-slate-400">
              Screen Share &amp; Control
            </p>
          </div>
        </div>

        {/* Local Device ID Card */}
        <div className="id-card-glow mb-6 rounded-2xl border border-[#0A7AFF]/35 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Your Device ID
            </p>
            <button
              onClick={handleRotateId}
              className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-300 transition hover:bg-white/15 hover:text-white"
              title="Get a new Device ID"
            >
              <RefreshCw className="h-2.5 w-2.5" /> New ID
            </button>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-mono text-xl font-bold tracking-wider text-white">
              {myDeviceId}
            </span>
            <button
              onClick={handleCopyId}
              className="rounded-lg bg-white/10 p-2 text-cyanGlow transition hover:bg-white/20"
              title="Copy your ID"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-3 border-t border-white/10 pt-2.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <User className="h-3 w-3 text-[#5BA8FF]" /> Your Name
              </span>
              <button
                onClick={() => setEditingName((v) => !v)}
                className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#5BA8FF] transition hover:bg-[#0A7AFF]/15"
              >
                {editingName ? 'Save' : 'Edit'}
              </button>
            </div>
            {editingName ? (
              <input
                value={myDeviceName}
                onChange={(e) => {
                  setMyDeviceName(e.target.value);
                  localStorage.setItem('intekdesk_my_name', e.target.value);
                }}
                onKeyDown={(e) => e.key === 'Enter' && setEditingName(false)}
                placeholder="e.g. Intekhab's Laptop"
                className="mt-1 w-full rounded-lg border border-[#0A7AFF]/40 bg-obsidian px-2.5 py-1 text-xs text-white focus:outline-none"
              />
            ) : (
              <p className="mt-0.5 truncate text-xs font-semibold text-slate-200">
                {myDeviceName}
              </p>
            )}
          </div>
          <div className="mt-2.5 inline-flex w-fit items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300">
            <Lock className="h-3 w-3" />
            <span>Private &amp; Encrypted</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex flex-row gap-1.5 lg:flex-col">
          {(
            [
              ['devices', 'Saved Devices', Monitor],
              ['security', 'Privacy & Activity', ShieldCheck],
              ['server', 'Connection Settings', Server],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`relative flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                tab === id
                  ? 'bg-gradient-to-r from-[#0A7AFF]/20 to-indigoGlow/10 text-white ring-1 ring-[#0A7AFF]/40 shadow-[0_4px_20px_rgba(10,122,255,0.18)]'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              {tab === id && (
                <span className="hidden h-4 w-1 rounded-full bg-[#0A7AFF] lg:block" />
              )}
              <Icon className={`h-4 w-4 ${tab === id ? 'text-cyanGlow' : ''}`} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="mt-auto hidden space-y-2.5 pt-6 lg:block">
          <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-white/[0.02] to-transparent p-3.5 text-xs text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-emerald-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Free &amp; Unlimited
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              No time limits or ads. Your screen stays private between you and your friend.
            </p>
          </div>
          <div className="space-y-2 rounded-2xl border border-[#0A7AFF]/35 bg-gradient-to-br from-[#0A7AFF]/15 via-[#6366F1]/10 to-cyanGlow/10 p-3 text-xs shadow-[0_8px_28px_-10px_rgba(10,122,255,0.35)]">
            <a
              href="https://intekdesk.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-2.5 rounded-xl bg-white/[0.04] p-2 transition hover:bg-white/[0.1]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0A7AFF]/20 text-[#5BA8FF] ring-1 ring-[#0A7AFF]/35">
                <Globe className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white group-hover:text-[#7DD3FC]">
                  IntekDesk Website
                </p>
                <p className="truncate text-[10px] text-slate-400">
                  Downloads, guides &amp; updates
                </p>
              </div>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-white" />
            </a>
            <a
              href="https://intek-ct-technology.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-violetGlow/15 to-cyanGlow/10 p-2 ring-1 ring-white/10 transition hover:brightness-125"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violetGlow/30 to-cyanGlow/30 text-cyanGlow ring-1 ring-cyanGlow/40">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white">
                  Explore More Tools
                </p>
                <p className="truncate text-[10px] text-cyanGlow/90">
                  Helpful apps by IntekCT
                </p>
              </div>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-cyanGlow transition group-hover:translate-x-0.5" />
            </a>
          </div>
          <button
            onClick={() => void checkForUpdates(true)}
            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[11px] text-slate-400 transition hover:border-white/20 hover:bg-white/[0.05] hover:text-white"
          >
            <span className="font-mono">v{getInstalledVersion()}</span>
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw
                className={`h-3 w-3 ${updateStatus === 'checking' ? 'animate-spin text-[#0A7AFF]' : ''}`}
              />
              {updateStatus === 'checking'
                ? 'Checking…'
                : updateStatus === 'available'
                ? `Update v${updateManifest?.version}`
                : updateStatus === 'up-to-date'
                ? 'Up to date'
                : updateStatus === 'offline'
                ? 'Offline'
                : 'Check updates'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 lg:p-8">
        {/* Top Status Strip */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#08101F]/90 px-4 py-2.5 text-xs backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2 w-2 rounded-full ${
                relayStatus === 'connected'
                  ? 'animate-pulse bg-emerald-400'
                  : relayStatus === 'connecting'
                  ? 'animate-pulse bg-amber-400'
                  : 'bg-rose-400'
              }`}
            />
            <span className="font-medium text-slate-200">
              {relayStatus === 'connected'
                ? 'Online · Ready to Connect'
                : relayStatus === 'connecting'
                ? 'Connecting to server…'
                : 'Offline — Check Internet'}
            </span>
            <span className="hidden text-slate-600 sm:inline">|</span>
            <span className="hidden text-slate-400 sm:inline">Private Encrypted Connection</span>
          </div>
          <span className="rounded-full bg-[#0A7AFF]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#60A5FA] ring-1 ring-[#0A7AFF]/30">
            No Time Limit
          </span>
        </div>

        {showBanner && updateManifest && (
          <UpdateBanner manifest={updateManifest} onDismiss={dismissUpdate} />
        )}

        {/* Hero Quick-Connect Banner */}
        <div className="hero-card relative mb-5 flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded-3xl border border-[#38BDF8]/30 px-6 py-6 sm:px-7">
          <div className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-[#6366F1]/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-[#0EA5E9]/20 blur-3xl" />
          <div className="relative flex flex-col items-start gap-2.5">
            <img
              src="/intekdesk-logo-dark.svg"
              alt="IntekDesk Remote Control"
              className="h-12 w-auto sm:h-14"
            />
            <p className="max-w-md text-xs leading-relaxed text-slate-300">
              Instant HD screen sharing &amp; remote control — enter a friend&apos;s 9-digit ID to connect anywhere.
            </p>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#0EA5E9]/15 px-3 py-1 text-[11px] font-medium text-[#7DD3FC] ring-1 ring-[#38BDF8]/35">
              <Globe className="h-3 w-3" /> Windows · macOS · Linux · Android
            </span>
          </div>
          <div className="relative flex w-full flex-col gap-1.5 sm:w-auto">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-[#7DD3FC]">
              Friend&apos;s 9-digit ID
            </span>
            <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
              <div className="relative w-full sm:w-auto">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#38BDF8]/80" />
                <input
                  value={remoteId}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
                    setRemoteId(digits.replace(/(\d{3})(?=\d)/g, '$1 '));
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleQuickConnect()}
                  placeholder="814 209 663"
                  className="w-full rounded-xl border border-white/20 bg-obsidian/90 py-2.5 pl-10 pr-4 font-mono text-sm tracking-widest text-white placeholder-slate-500 transition focus:border-[#38BDF8] focus:shadow-[0_0_0_3px_rgba(56,189,248,0.22)] focus:outline-none sm:w-64"
                />
              </div>
              <button
                onClick={handleQuickConnect}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] via-[#2563EB] to-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_26px_rgba(37,99,235,0.45)] transition hover:-translate-y-0.5 hover:brightness-110"
              >
                Connect <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 3-Step Quick Guide */}
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl border border-[#0EA5E9]/25 bg-[#0EA5E9]/[0.07] px-4 py-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0EA5E9]/20 font-mono text-xs font-bold text-[#7DD3FC]">
              1
            </span>
            <div>
              <p className="text-xs font-semibold text-white">Share Your ID</p>
              <p className="text-[11px] text-slate-400">Copy your 9-digit ID on the left</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] px-4 py-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 font-mono text-xs font-bold text-emerald-300">
              2
            </span>
            <div>
              <p className="text-xs font-semibold text-white">Friend Clicks Allow</p>
              <p className="text-[11px] text-slate-400">They see your name &amp; approve</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-[#6366F1]/25 bg-[#6366F1]/[0.08] px-4 py-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/25 font-mono text-xs font-bold text-[#A5B4FC]">
              3
            </span>
            <div>
              <p className="text-xs font-semibold text-white">View &amp; Control HD</p>
              <p className="text-[11px] text-slate-400">Full mouse &amp; keyboard control</p>
            </div>
          </div>
        </div>

        {tab === 'devices' && (
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-white">Saved Devices</h2>
                <p className="text-xs text-slate-400">
                  Devices you connected with recently
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search devices…"
                    className="rounded-xl border border-white/10 bg-surface/80 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyanGlow/50 focus:outline-none"
                  />
                </div>
                <button
                  onClick={() => handleQuickConnect()}
                  className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                >
                  <Plus className="h-4 w-4 text-cyanGlow" /> Add
                </button>
              </div>
            </div>

            {filteredDevices.length === 0 ? (
              <div className="glass-card rounded-2xl border-dashed border-white/15 p-8 text-center">
                <Monitor className="mx-auto mb-3 h-10 w-10 text-[#0A7AFF]/80" />
                <h3 className="text-base font-semibold text-white">No saved devices yet</h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                  Type a 9-digit Device ID above and click <strong className="text-white">Connect</strong> to start sharing or controlling a screen.
                </p>
              </div>
            ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredDevices.map((device) => (
                <div
                  key={device.id}
                  className="glass-card group rounded-2xl p-5 transition hover:-translate-y-0.5 hover:border-[#0A7AFF]/45 hover:shadow-[0_14px_38px_-12px_rgba(10,122,255,0.28)]"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0EA5E9]/25 via-[#2563EB]/20 to-[#7C3AED]/25 text-[#7DD3FC] ring-1 ring-white/15 transition group-hover:ring-[#38BDF8]/50">
                        <PlatformIcon platform={device.platform} />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white">{device.name}</h3>
                        <p className="text-xs text-slate-400">Saved computer · Ready to connect</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Saved
                      </span>
                      <button
                        onClick={() => handleRemoveDevice(device.id)}
                        title="Remove saved device"
                        className="rounded-lg p-1 text-slate-500 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-400 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-md bg-white/5 px-2.5 py-1 font-mono text-slate-200 ring-1 ring-white/10">
                      ID: {formatDeviceId(device.id)}
                    </span>
                    <span className="rounded-md bg-[#0A7AFF]/15 px-2.5 py-1 font-medium text-[#60A5FA] ring-1 ring-[#0A7AFF]/25">
                      HD Screen &amp; Control
                    </span>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                    <span className="flex items-center gap-1 text-[11px] text-emerald-400/90">
                      <Lock className="h-3 w-3" /> Private &amp; Encrypted
                    </span>
                    <button
                      onClick={() => setPairingDevice(device)}
                      className="rounded-xl bg-gradient-to-r from-[#0A7AFF] to-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(10,122,255,0.3)] transition hover:brightness-110"
                    >
                      Connect
                    </button>
                  </div>
                </div>
              ))}
            </div>
            )}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:hidden">
              <a
                href="https://intekdesk.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-2xl border border-[#0A7AFF]/30 bg-[#0A7AFF]/10 p-3.5 text-xs transition hover:bg-[#0A7AFF]/20"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A7AFF]/20 text-[#5BA8FF]">
                  <Globe className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">IntekDesk Website</p>
                  <p className="truncate text-[11px] text-slate-400">Downloads, guides &amp; updates</p>
                </div>
                <ExternalLink className="h-4 w-4 text-slate-400" />
              </a>
              <a
                href="https://intek-ct-technology.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-2xl border border-cyanGlow/30 bg-gradient-to-r from-violetGlow/15 to-cyanGlow/10 p-3.5 text-xs transition hover:brightness-125"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyanGlow/20 text-cyanGlow">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">Explore More Tools</p>
                  <p className="truncate text-[11px] text-cyanGlow">Helpful apps by IntekCT</p>
                </div>
                <ExternalLink className="h-4 w-4 text-cyanGlow" />
              </a>
            </div>
          </section>
        )}

        {tab === 'security' && (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-white">Security & Audit Log</h2>
            <div className="glass-card rounded-2xl p-5">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
                Zero-Trust Mode Active — Noise_XX_25519_ChaChaPoly_BLAKE2s
              </div>
              <div className="divide-y divide-white/10">
                {INITIAL_AUDIT_LOG.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-white">{entry.device}</p>
                      <p className="text-slate-400">{entry.event}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          entry.status === 'verified'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : entry.status === 'blocked'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-cyanGlow/15 text-cyanGlow'
                        }`}
                      >
                        {entry.status}
                      </span>
                      <span className="font-mono text-slate-500">{entry.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {tab === 'server' && (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-white">Self-Hosted Signaling & Relay</h2>
            <div className="glass-card space-y-4 rounded-2xl p-5 text-sm text-slate-300">
              <p className="text-slate-400">
                Run your own blind encrypted relay in one command so IntekDesk has
                <strong className="text-white"> zero time limits</strong> and zero third-party dependency.
              </p>
              <div className="space-y-2">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Relay WebSocket Endpoint
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={relayInput}
                    onChange={(e) => setRelayInput(e.target.value)}
                    placeholder="ws://127.0.0.1:21117"
                    className="flex-1 rounded-xl border border-white/15 bg-obsidian px-3.5 py-2 font-mono text-xs text-white focus:border-[#0A7AFF] focus:outline-none"
                  />
                  <button
                    onClick={() => updateRelayUrl(relayInput)}
                    className="rounded-xl bg-[#0A7AFF] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1E88FF]"
                  >
                    Save & Reconnect
                  </button>
                </div>
              </div>
              <pre className="overflow-x-auto rounded-xl border border-white/10 bg-obsidian p-4 font-mono text-xs text-cyanGlow">
{`# TCP signaling (Android / Host): 0.0.0.0:21116
# WebSocket bridge (Desktop UI):  0.0.0.0:21117
cargo run -p intekdesk-server --release`}
              </pre>
            </div>
          </section>
        )}
      </main>

      <PairingModal
        device={pairingDevice}
        outgoingState={outgoingState}
        onClose={() => {
          clearOutgoingState();
          setPairingDevice(null);
        }}
        onApprove={(dev, sasCode) => {
          requestConnection(dev.id, sasCode);
        }}
      />

      <IncomingRequestModal
        request={incomingRequest}
        onAccept={() => respondToIncoming(true)}
        onReject={() => respondToIncoming(false, 'Declined by user on Desktop')}
      />

      {activeDevice && (
        <SessionOverlay
          device={activeDevice}
          role={sessionRole}
          permissions={permissions}
          remoteFrame={remoteFrame}
          onSendControl={(payload) => sendRelayControl(activeDevice.id, payload)}
          onTogglePermission={handleTogglePermission}
          onDisconnect={() => {
            sendSessionEnd(activeDevice.id);
            setActiveDevice(null);
          }}
        />
      )}
    </div>
  );
}
