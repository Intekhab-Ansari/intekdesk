import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Laptop,
  Link2,
  Lock,
  Monitor,
  Moon,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  User,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { IncomingRequestModal } from './components/IncomingRequestModal';
import { PairingModal } from './components/PairingModal';
import { SessionOverlay } from './components/SessionOverlay';
import { DiagLogCard } from './components/DiagLogCard';
import { logDiag } from './utils/diagLog';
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
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('intekdesk_theme') as 'dark' | 'light') || 'dark';
  });

  useEffect(() => {
    document.body.classList.toggle('theme-light', theme === 'light');
    localStorage.setItem('intekdesk_theme', theme);
  }, [theme]);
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
  const [remoteId, setRemoteId] = useState(() => {
    const connectParam = new URLSearchParams(window.location.search).get('connect');
    const digits = (connectParam || '').replace(/\D/g, '').slice(0, 9);
    return digits.replace(/(\d{3})(?=\d)/g, '$1 ');
  });
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [pairingDevice, setPairingDevice] = useState<Device | null>(null);
  const [activeDevice, setActiveDevice] = useState<Device | null>(null);
  const [sessionRole, setSessionRole] = useState<'viewer' | 'host'>('viewer');
  const [sessionEndedMessage, setSessionEndedMessage] = useState<string | null>(null);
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
        const existing = prev.find((d) => d.id.replace(/[-\s]/g, '') === normPeer);
        const merged: Device = existing
          ? {
              ...existing,
              online: true,
              lastSeen: 'Active now',
              name: pairingDevice?.name || existing.name,
              platform: pairingDevice?.platform || existing.platform,
            }
          : dev;
        const next = [merged, ...prev.filter((d) => d.id.replace(/[-\s]/g, '') !== normPeer)];
        localStorage.setItem('intekdesk_saved_devices', JSON.stringify(next));
        return next;
      });
      setPairingDevice(null);
      setSessionEndedMessage(null);
      setSessionRole(role);
      setActiveDevice(dev);
    },
    [pairingDevice]
  );

  useEffect(() => {
    const onPeerInfo = (ev: Event) => {
      const detail = (ev as CustomEvent<{ platform?: string; name?: string }>).detail;
      if (!detail) return;
      const validPlatform =
        detail.platform === 'windows' ||
        detail.platform === 'macos' ||
        detail.platform === 'linux' ||
        detail.platform === 'android'
          ? detail.platform
          : undefined;
      const cleanName = detail.name?.trim() || undefined;
      if (!validPlatform && !cleanName) return;

      setActiveDevice((curr) => {
        if (!curr) return curr;
        const normCurr = curr.id.replace(/[-\s]/g, '');
        const updated: Device = {
          ...curr,
          platform: validPlatform ?? curr.platform,
          name: cleanName ?? curr.name,
        };
        setDevices((prev) => {
          const next = [
            updated,
            ...prev.filter((d) => d.id.replace(/[-\s]/g, '') !== normCurr),
          ];
          localStorage.setItem('intekdesk_saved_devices', JSON.stringify(next));
          return next;
        });
        return updated;
      });
    };
    window.addEventListener('intekdesk-peer-info', onPeerInfo);
    return () => window.removeEventListener('intekdesk-peer-info', onPeerInfo);
  }, []);

  const handleRemoteSessionEnd = useCallback((peerId: string) => {
    setActiveDevice((curr) => {
      if (curr && curr.id.replace(/[-\s]/g, '') === peerId.replace(/[-\s]/g, '')) {
        setSessionEndedMessage(`${curr.name} ended the screen sharing session.`);
      }
      return curr;
    });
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
    p2pConnected,
    updateRelayUrl,
    requestConnection,
    respondToIncoming,
    sendSessionEnd,
    sendRelayControl,
    sendBinaryFrame,
    getTransportInfo,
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
    const tauri = (
      window as unknown as {
        __TAURI_INTERNALS__?: {
          invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
        };
      }
    ).__TAURI_INTERNALS__;
    const dark = activeDevice ? true : theme === 'dark';
    void tauri?.invoke?.('set_window_theme', { dark }).catch(() => {});
  }, [theme, activeDevice]);

  useEffect(() => {
    if (!activeDevice || !remoteFrame) return;
    if (remoteFrame.height > remoteFrame.width && remoteFrame.width <= 900 && activeDevice.platform !== 'android') {
      const normCurr = activeDevice.id.replace(/[-\s]/g, '');
      const updated: Device = { ...activeDevice, platform: 'android' };
      setActiveDevice(updated);
      setDevices((prev) => {
        const next = [
          updated,
          ...prev.filter((d) => d.id.replace(/[-\s]/g, '') !== normCurr),
        ];
        localStorage.setItem('intekdesk_saved_devices', JSON.stringify(next));
        return next;
      });
    }
  }, [activeDevice, remoteFrame]);

  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      logDiag('error', `${e.message} @ ${e.filename}:${e.lineno}`);
    };
    const onReject = (e: PromiseRejectionEvent) => {
      logDiag('reject', String(e.reason));
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onReject);
    logDiag('app', `Mounted IntekDesk v${getInstalledVersion()}`);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onReject);
    };
  }, []);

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

  const isLight = theme === 'light';

  return (
    <div className={`flex min-h-screen flex-col lg:flex-row ${isLight ? 'text-slate-900' : 'text-white'}`}>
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
      {/* Slim Modern Sidebar */}
      <aside
        className={`flex w-full shrink-0 flex-col border-b p-5 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:border-b-0 lg:border-r ${
          isLight
            ? 'border-slate-200/90 bg-white/85 backdrop-blur-xl'
            : 'border-white/[0.07] bg-[#0E1422]/90 backdrop-blur-xl'
        }`}
      >
        <div className="mb-7 flex items-center gap-3">
          <img
            src="/intekdesk-icon.svg"
            alt="IntekDesk App Icon"
            className="h-10 w-10 rounded-xl shadow-md"
          />
          <div>
            <h1 className={`text-lg font-extrabold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Intek<span className="text-[#0A7AFF]">Desk</span>
            </h1>
            <p className={`text-[10.5px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Screen Share &amp; Control
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex flex-row gap-1.5 lg:flex-col">
          {(
            [
              ['devices', 'Home & Devices', Monitor],
              ['security', 'Privacy & Activity', ShieldCheck],
              ['server', 'Connection Settings', Server],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                tab === id
                  ? isLight
                    ? 'bg-[#0A7AFF] text-white shadow-[0_6px_18px_rgba(10,122,255,0.28)]'
                    : 'bg-[#0A7AFF]/18 text-white ring-1 ring-[#0A7AFF]/45'
                  : isLight
                  ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              <Icon className={`h-4 w-4 ${tab === id ? (isLight ? 'text-white' : 'text-[#5BA8FF]') : ''}`} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="mt-auto hidden space-y-2.5 pt-6 lg:block">
          {/* Compact Secondary Link: IntekDesk Website */}
          <a
            href="https://intekdesk.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className={`group flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-xs transition ${
              isLight
                ? 'border-slate-200/90 bg-white text-slate-800 shadow-sm hover:border-[#0A7AFF]/40 hover:shadow-md'
                : 'border-white/[0.08] bg-white/[0.03] text-slate-100 hover:border-white/20 hover:bg-white/[0.06]'
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                isLight
                  ? 'bg-sky-50 text-[#0A7AFF] group-hover:bg-[#0A7AFF] group-hover:text-white'
                  : 'bg-[#0A7AFF]/15 text-[#5BA8FF] group-hover:bg-[#0A7AFF] group-hover:text-white'
              }`}
            >
              <Globe className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">IntekDesk Website</p>
              <p className={`truncate text-[10.5px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Guides &amp; downloads
              </p>
            </div>
            <ExternalLink className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0A7AFF]" />
          </a>

          {/* High-Appeal Spotlight Card: Explore IntekCT Tools */}
          <a
            href="https://intekcttechnology.vercel.app/tools"
            target="_blank"
            rel="noopener noreferrer"
            className={`group relative block overflow-hidden rounded-2xl p-3.5 text-white transition duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
              isLight
                ? 'bg-gradient-to-br from-[#0B1E47] via-[#13337A] to-[#0A7AFF] shadow-[0_14px_30px_-10px_rgba(10,122,255,0.5)] hover:shadow-[0_18px_36px_-10px_rgba(10,122,255,0.65)]'
                : 'border border-sky-400/30 bg-gradient-to-br from-[#0D1E45] via-[#122D68] to-[#0B4DA8] shadow-[0_14px_34px_-12px_rgba(10,122,255,0.45)] hover:border-sky-300/55'
            }`}
          >
            {/* Top specular hairline + ambient orbs */}
            <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-sky-200/70 to-transparent" />
            <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-cyan-300/25 blur-2xl transition group-hover:scale-125" />
            <div className="pointer-events-none absolute -bottom-8 -left-6 h-20 w-20 rounded-full bg-indigo-400/25 blur-2xl" />

            <div className="relative">
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
                  <Sparkles className="h-4 w-4 text-sky-200" />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-300/35">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                  More Apps
                </span>
              </div>

              <h3 className="mt-3 text-[13.5px] font-extrabold leading-tight tracking-tight text-white">
                Explore IntekCT Tools
              </h3>

              <div className="mt-2 flex flex-wrap gap-1 text-[9.5px] font-semibold text-sky-100/95">
                <span className="rounded-full bg-white/12 px-2 py-0.5 ring-1 ring-white/15">
                  Security
                </span>
                <span className="rounded-full bg-white/12 px-2 py-0.5 ring-1 ring-white/15">
                  AI Chat
                </span>
                <span className="rounded-full bg-white/12 px-2 py-0.5 ring-1 ring-white/15">
                  Utilities
                </span>
              </div>

              <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-[11.5px] font-bold text-[#0B2356] shadow-sm transition group-hover:bg-sky-50">
                <span>Browse All Tools</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#0A7AFF] transition group-hover:translate-x-0.5" />
              </div>
            </div>
          </a>

          <button
            onClick={() => void checkForUpdates(true)}
            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-[11px] transition ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:bg-white/[0.05] hover:text-white'
            }`}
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

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-5xl flex-1 p-5 lg:p-8">
        {/* Clean Minimalist Top Bar */}
        <div
          className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs ${
            isLight
              ? 'border-slate-200/90 bg-white/90 shadow-sm'
              : 'border-white/[0.08] bg-[#111827]/80'
          }`}
        >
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
            <span className={`font-medium ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
              {relayStatus === 'connected'
                ? 'Online · Private Connection'
                : relayStatus === 'connecting'
                ? 'Connecting…'
                : 'Offline — Check Internet'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                isLight
                  ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-amber-300" />}
              <span>{isLight ? 'Dark' : 'Light'}</span>
            </button>
            <span className="rounded-lg bg-[#0A7AFF]/12 px-2.5 py-1 text-[11px] font-semibold text-[#0A7AFF]">
              Free &amp; Unlimited
            </span>
          </div>
        </div>

        {showBanner && updateManifest && (
          <UpdateBanner manifest={updateManifest} isLight={isLight} onDismiss={dismissUpdate} />
        )}

        {/* Split Centerpiece: Share This Screen | Connect to a Screen */}
        <div className="mb-7 grid gap-5 md:grid-cols-2">
          {/* Left: Share This Screen */}
          <div className="studio-card flex flex-col justify-between rounded-2xl p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#0A7AFF]">
                  Share This Screen
                </span>
                <button
                  onClick={handleRotateId}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    isLight
                      ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                      : 'border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <RefreshCw className="h-3 w-3" /> New ID
                </button>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <span
                  className={`font-mono text-3xl font-extrabold tracking-wider ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {myDeviceId.replace(/-/g, ' ')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyId}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A7AFF]/15 px-3 py-2 text-xs font-semibold text-[#0A7AFF] transition hover:bg-[#0A7AFF]/25"
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    onClick={() => {
                      const cleanId = myDeviceId.replace(/[-\s]/g, '');
                      const link = `https://intekdesk.vercel.app/?connect=${cleanId}`;
                      navigator.clipboard?.writeText(link);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    }}
                    title="Copy direct connect link"
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      isLight
                        ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {copiedLink ? <Check className="h-4 w-4 text-emerald-500" /> : <Link2 className="h-4 w-4 text-[#0A7AFF]" />}
                    <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
                  </button>
                  <button
                    onClick={() => {
                      const cleanId = myDeviceId.replace(/[-\s]/g, '');
                      const link = `https://intekdesk.vercel.app/?connect=${cleanId}`;
                      QRCode.toDataURL(link, { width: 220, margin: 2 }).then((url) => {
                        setQrDataUrl(url);
                        setQrOpen(true);
                      });
                    }}
                    title="Show QR code to connect"
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      isLight
                        ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <QrCode className="h-4 w-4 text-[#0A7AFF]" />
                    <span>QR</span>
                  </button>
                </div>
              </div>
              <div
                className={`mt-4 flex items-center justify-between rounded-xl border px-3 py-2 ${
                  isLight ? 'border-slate-200 bg-slate-50' : 'border-white/[0.07] bg-white/[0.03]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <User className="h-3.5 w-3.5 shrink-0 text-[#0A7AFF]" />
                  {editingName ? (
                    <input
                      value={myDeviceName}
                      onChange={(e) => {
                        setMyDeviceName(e.target.value);
                        localStorage.setItem('intekdesk_my_name', e.target.value);
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && setEditingName(false)}
                      className={`w-full bg-transparent text-xs font-medium focus:outline-none ${
                        isLight ? 'text-slate-900' : 'text-white'
                      }`}
                    />
                  ) : (
                    <span className={`truncate text-xs font-medium ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                      {myDeviceName}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setEditingName((v) => !v)}
                  className="ml-2 text-[11px] font-semibold text-[#0A7AFF] hover:underline"
                >
                  {editingName ? 'Save' : 'Edit Name'}
                </button>
              </div>
            </div>
            <p className={`mt-4 text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Share this ID with a friend. You&apos;ll always be asked to Allow before anyone sees your screen.
            </p>
          </div>

          {/* Right: Connect to a Screen */}
          <div className="studio-card flex flex-col justify-between rounded-2xl p-6">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#0A7AFF]">
                Connect to a Screen
              </span>
              <h2 className={`mt-2 text-lg font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                View or control another device
              </h2>
              <div className="mt-4 flex flex-col gap-3">
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#0A7AFF]" />
                  <input
                    value={remoteId}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
                      setRemoteId(digits.replace(/(\d{3})(?=\d)/g, '$1 '));
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && handleQuickConnect()}
                    placeholder="Enter 9-digit ID (e.g. 814 209 663)"
                    className={`w-full rounded-xl border py-3 pl-10 pr-4 font-mono text-base tracking-widest transition focus:border-[#0A7AFF] focus:outline-none ${
                      isLight
                        ? 'border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400'
                        : 'border-white/15 bg-[#0B0F19] text-white placeholder-slate-500'
                    }`}
                  />
                </div>
                <button
                  onClick={handleQuickConnect}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A7AFF] py-3 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(10,122,255,0.32)] transition hover:bg-[#1E88FF]"
                >
                  <span>Connect Now</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <p className={`mt-4 text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Works across Windows, macOS, Linux &amp; Android in HD with full mouse &amp; keyboard control.
            </p>
          </div>
        </div>

        {tab === 'devices' && (
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className={`text-lg font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Saved Devices
                </h2>
                <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Devices you connected with recently
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search devices…"
                    className={`rounded-xl border py-2 pl-9 pr-3 text-sm transition focus:border-[#0A7AFF] focus:outline-none ${
                      isLight
                        ? 'border-slate-200 bg-white text-slate-900 placeholder-slate-400 shadow-sm'
                        : 'border-white/10 bg-[#111827] text-white placeholder-slate-500'
                    }`}
                  />
                </div>
                <button
                  onClick={() => handleQuickConnect()}
                  className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                    isLight
                      ? 'border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50'
                      : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Plus className="h-4 w-4 text-[#0A7AFF]" /> Add
                </button>
              </div>
            </div>

            {filteredDevices.length === 0 ? (
              <div className="studio-card rounded-2xl border-dashed p-8 text-center">
                <Monitor className="mx-auto mb-3 h-10 w-10 text-[#0A7AFF]/80" />
                <h3 className={`text-base font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  No saved devices yet
                </h3>
                <p className={`mx-auto mt-1 max-w-md text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Type a 9-digit Device ID above and click Connect Now to start sharing or controlling a screen.
                </p>
              </div>
            ) : (
            <div className="studio-card divide-y overflow-hidden rounded-2xl divide-slate-500/10">
              {filteredDevices.map((device) => (
                <div
                  key={device.id}
                  className={`group flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition ${
                    isLight ? 'hover:bg-slate-50/90' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        device.platform === 'android'
                          ? 'bg-emerald-500/12 text-emerald-500'
                          : device.platform === 'macos'
                          ? 'bg-violet-500/12 text-violet-500'
                          : device.platform === 'linux'
                          ? 'bg-amber-500/12 text-amber-500'
                          : 'bg-[#0A7AFF]/12 text-[#0A7AFF]'
                      }`}
                    >
                      <PlatformIcon platform={device.platform} />
                    </div>
                    <div>
                      <h3 className={`text-sm font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {device.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono text-xs font-semibold tracking-wide ${
                            isLight ? 'text-slate-700' : 'text-slate-200'
                          }`}
                        >
                          {formatDeviceId(device.id)}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            device.platform === 'android'
                              ? isLight
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-emerald-500/15 text-emerald-300'
                              : device.platform === 'macos'
                              ? isLight
                                ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-200'
                                : 'bg-violet-500/15 text-violet-300'
                              : device.platform === 'linux'
                              ? isLight
                                ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                                : 'bg-amber-500/15 text-amber-300'
                              : isLight
                              ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                              : 'bg-blue-500/15 text-blue-300'
                          }`}
                        >
                          {device.platform === 'macos'
                            ? 'macOS'
                            : device.platform === 'android'
                            ? 'Mobile (Android)'
                            : device.platform === 'linux'
                            ? 'Linux'
                            : 'Windows'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="hidden items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-500 sm:inline-flex">
                      <Lock className="h-3 w-3" /> Private
                    </span>
                    <button
                      onClick={() => handleRemoveDevice(device.id)}
                      title="Remove saved device"
                      className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-500 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setPairingDevice(device)}
                      className="rounded-xl bg-[#0A7AFF] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E88FF]"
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
                className={`group flex items-center gap-3 rounded-2xl border p-3.5 text-xs transition ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-800 shadow-sm hover:border-[#0A7AFF]/40'
                    : 'border-[#0A7AFF]/30 bg-[#0A7AFF]/10 text-white hover:bg-[#0A7AFF]/20'
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A7AFF]/15 text-[#0A7AFF]">
                  <Globe className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">IntekDesk Website</p>
                  <p className={`truncate text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Guides, downloads &amp; updates
                  </p>
                </div>
                <ExternalLink className="h-4 w-4 text-slate-400" />
              </a>
              <a
                href="https://intekcttechnology.vercel.app/tools"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1E47] via-[#13337A] to-[#0A7AFF] p-3.5 text-xs text-white shadow-[0_12px_28px_-10px_rgba(10,122,255,0.55)] transition hover:-translate-y-0.5 hover:brightness-110"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-sky-200 ring-1 ring-white/25">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="font-extrabold">Explore IntekCT Tools</p>
                    <span className="rounded-full bg-emerald-400/25 px-1.5 py-0.5 text-[8.5px] font-bold uppercase text-emerald-200">
                      Free
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-sky-100/85">
                    Security · AI Chat · Utilities
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-white transition group-hover:translate-x-0.5" />
              </a>
            </div>
          </section>
        )}

        {tab === 'security' && (
          <section className="space-y-4">
            <h2 className={`text-xl font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Privacy &amp; Activity
            </h2>
            <div className="studio-card rounded-2xl p-5">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium text-emerald-500">
                <ShieldCheck className="h-5 w-5" />
                Private Encrypted Connections Active
              </div>
              <div className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-white/10'}`}>
                {INITIAL_AUDIT_LOG.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                  >
                    <div>
                      <p className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {entry.device}
                      </p>
                      <p className={isLight ? 'text-slate-500' : 'text-slate-400'}>{entry.event}</p>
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
            <h2 className={`text-xl font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Connection Settings
            </h2>
            <div className="studio-card space-y-4 rounded-2xl p-5 text-sm">
              <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                By default, IntekDesk connects through our fast cloud server with{' '}
                <strong className={isLight ? 'text-slate-900' : 'text-white'}>no time limits</strong>.
              </p>
              <div className="space-y-2">
                <label className={`block text-xs font-medium uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Server Address
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={relayInput}
                    onChange={(e) => setRelayInput(e.target.value)}
                    placeholder="wss://intekdesk-relay.onrender.com"
                    className={`flex-1 rounded-xl border px-3.5 py-2 font-mono text-xs focus:border-[#0A7AFF] focus:outline-none ${
                      isLight
                        ? 'border-slate-200 bg-slate-50 text-slate-900'
                        : 'border-white/15 bg-obsidian text-white'
                    }`}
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
            <DiagLogCard isLight={isLight} />
          </section>
        )}
      </main>

      <PairingModal
        device={pairingDevice}
        outgoingState={outgoingState}
        isLight={isLight}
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
        isLight={isLight}
        onAccept={() => respondToIncoming(true)}
        onReject={() => respondToIncoming(false, 'Declined by user on Desktop')}
      />

      {qrOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md">
          <div className="studio-card w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="text-left">
                <h3 className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Scan to Connect
                </h3>
                <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Scan with phone camera or share link
                </p>
              </div>
              <button
                onClick={() => setQrOpen(false)}
                className={`rounded-lg p-1.5 transition ${
                  isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-slate-400 hover:bg-white/10'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {qrDataUrl && (
              <div className="mx-auto my-5 inline-block rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <img src={qrDataUrl} alt="IntekDesk Connect QR Code" className="h-48 w-48" />
              </div>
            )}
            <div className="mb-4 font-mono text-xl font-bold tracking-wider text-[#0A7AFF]">
              {myDeviceId.replace(/-/g, ' ')}
            </div>
            <button
              onClick={() => {
                const cleanId = myDeviceId.replace(/[-\s]/g, '');
                navigator.clipboard?.writeText(`https://intekdesk.vercel.app/?connect=${cleanId}`);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 1800);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A7AFF] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1E88FF]"
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              <span>{copiedLink ? 'Invite Link Copied' : 'Copy Invite Link'}</span>
            </button>
          </div>
        </div>
      )}

      {activeDevice && (
        <SessionOverlay
          device={activeDevice}
          role={sessionRole}
          p2pConnected={p2pConnected}
          relayUrl={relayUrl}
          myDeviceId={myDeviceId}
          permissions={permissions}
          remoteFrame={remoteFrame}
          sessionEndedMessage={sessionEndedMessage}
          onSendControl={(payload) => sendRelayControl(activeDevice.id, payload)}
          onSendBinaryFrame={(bytes, meta) => sendBinaryFrame(activeDevice.id, bytes, meta)}
          getTransportInfo={() => getTransportInfo(activeDevice.id)}
          onTogglePermission={handleTogglePermission}
          onDisconnect={() => {
            sendSessionEnd(activeDevice.id);
            setSessionEndedMessage(null);
            setActiveDevice(null);
          }}
        />
      )}
    </div>
  );
}
