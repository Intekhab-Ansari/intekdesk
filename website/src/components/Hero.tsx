import { ArrowDownRight, Check, Lock, Monitor, ShieldCheck, Smartphone } from 'lucide-react';
import {
  detectUserPlatform,
  PLATFORM_DOWNLOADS,
} from '../data/downloads';
import { useReleaseInfo } from '../hooks/useReleaseInfo';

export function Hero() {
  const detectedKey = detectUserPlatform();
  const detected =
    PLATFORM_DOWNLOADS.find((p) => p.id === detectedKey) ?? PLATFORM_DOWNLOADS[0];
  const { versionLabel } = useReleaseInfo();

  return (
    <section className="hero-grid-bg relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-slate-50/90 via-white to-white pb-20 pt-14 sm:pb-24 sm:pt-20">
      <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-[720px] -translate-x-1/2 rounded-full bg-royal/[0.06] blur-3xl" />
      <div className="section-shell relative">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-royal" />
            <span>Intek CT Engineering</span>
            <span className="text-slate-300">|</span>
            <span className="font-mono font-semibold text-ink">{versionLabel}</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-ink sm:text-5xl lg:text-6xl">
            Remote control for every device.{' '}
            <span className="bg-gradient-to-r from-royal to-[#0052CC] bg-clip-text text-transparent">
              No time limits.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            IntekDesk brings together low-latency desktop streaming, dual-mode
            Android control, and self-hostable end-to-end encryption in one
            clean app for Windows, macOS, Linux, and Android.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={detected.primary.href}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-royal px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(10,122,255,0.28)] transition hover:-translate-y-0.5 hover:bg-royalHover sm:w-auto"
            >
              {detected.primary.label}
              <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-medium">
                {detected.primary.format}
              </span>
            </a>
            <a
              href="#downloads"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-ink shadow-sm transition hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-50 sm:w-auto"
            >
              All platforms
              <ArrowDownRight className="h-4 w-4 text-slate-500" />
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-royal" /> Noise XX E2EE
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-royal" /> Self-hostable relay
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-royal" /> Zero session caps
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-royal" /> SHA-256 verified builds
            </span>
          </div>
        </div>

        {/* Clean product preview mockup built in pure CSS */}
        <div className="mx-auto mt-14 max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-ink shadow-[0_28px_70px_-20px_rgba(5,14,30,0.34)]">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#071122] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/intekdesk-icon.svg"
                alt=""
                className="h-5 w-5 rounded"
              />
              <span className="text-xs font-semibold text-white">
                IntekDesk — Studio Workstation
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-sky-400">120 FPS</span>
              <span className="text-slate-600">|</span>
              <span className="text-emerald-400">8 ms</span>
              <span className="hidden text-slate-600 sm:inline">|</span>
              <span className="hidden text-slate-300 sm:inline">32× RLE</span>
              <span className="text-slate-600">|</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300 ring-1 ring-emerald-500/30">
                <Lock className="h-2.5 w-2.5" /> E2EE
              </span>
            </div>
          </div>

          <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-7">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:col-span-2">
              <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-white">
                  <Monitor className="h-4 w-4 text-royal" /> Remote Desktop Feed
                </span>
                <span className="font-mono">2560 × 1440 · P2P QUIC</span>
              </div>
              <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#030812] text-center">
                <ShieldCheck className="mb-2 h-8 w-8 text-royal" />
                <p className="text-sm font-medium text-white">
                  Encrypted direct tunnel established
                </p>
                <p className="mt-1 font-mono text-xs text-slate-400">
                  SAS Verified: 482 917 · Ed25519 pinned
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Connected Peers
                </p>
                <ul className="mt-3 space-y-2.5 text-xs">
                  {[
                    { name: 'Windows PC', mode: 'P2P · 7 ms', icon: Monitor },
                    { name: 'MacBook Pro', mode: 'P2P · 11 ms', icon: Monitor },
                    { name: 'Pixel 9 Pro', mode: 'ADB Turbo', icon: Smartphone },
                  ].map((peer) => (
                    <li
                      key={peer.name}
                      className="flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2 text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <peer.icon className="h-3.5 w-3.5 text-royal" />
                        {peer.name}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-400">
                        {peer.mode}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-royal/30 bg-royal/10 px-3 py-2 text-[11px] text-sky-200">
                Privacy Curtain ready · Auto-lock enabled
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
