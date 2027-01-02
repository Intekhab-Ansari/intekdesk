import {
  CheckCircle2,
  Download,
  Lock,
  Monitor,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';
import {
  detectUserPlatform,
  PLATFORM_DOWNLOADS,
} from '../data/downloads';
import { useReleaseInfo } from '../hooks/useReleaseInfo';

export function Hero() {
  const detectedKey = detectUserPlatform();
  const detected =
    PLATFORM_DOWNLOADS.find((p) => p.id === detectedKey) ?? PLATFORM_DOWNLOADS[0];
  const { versionLabel, getDownloadHref } = useReleaseInfo();

  return (
    <section className="hero-grid-bg relative overflow-hidden border-b border-slate-200/80 pb-20 pt-12 sm:pb-24 sm:pt-16">
      <div className="section-shell relative">
        <div className="mx-auto max-w-3xl text-center">
          {/* Clean Version & Trust Pill */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur">
            <img src="/intekdesk-icon.svg" alt="" className="h-4 w-4 rounded" />
            <span className="font-semibold text-ink">IntekDesk</span>
            <span className="text-slate-300">·</span>
            <span className="font-mono font-semibold text-royal">{versionLabel}</span>
            <span className="text-slate-300">·</span>
            <span className="font-semibold text-emerald-600">100% Free</span>
          </div>

          {/* Simple Human Headline */}
          <h1 className="text-4xl font-extrabold tracking-tight text-ink sm:text-6xl sm:leading-[1.08]">
            Control any screen.{' '}
            <span className="bg-gradient-to-r from-royal via-[#2563EB] to-indigo-600 bg-clip-text text-transparent">
              Simple &amp; free.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Share your PC or phone in seconds with a 9-digit ID. No login, no
            time limits, and crystal-clear HD that adapts to your internet.
          </p>

          {/* Dual Sleek CTAs */}
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={getDownloadHref(detected.id, detected.primary.href)}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-[#1A8BFF] to-royal px-7 py-3.5 text-sm font-semibold text-white shadow-[0_12px_30px_-6px_rgba(10,122,255,0.48)] transition hover:-translate-y-0.5 hover:brightness-105 sm:w-auto"
            >
              <Download className="h-4 w-4" />
              {detected.primary.label}
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-medium">
                {detected.primary.format}
              </span>
            </a>
            <a
              href="#guide"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-ink shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 sm:w-auto"
            >
              <PlayCircle className="h-4 w-4 text-royal" />
              See how it works
            </a>
          </div>

          {/* 4 Simple Icon Badges */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 text-xs font-medium text-slate-600">
            {[
              { icon: CheckCircle2, label: 'Free forever', color: 'text-emerald-600' },
              { icon: Sparkles, label: 'Auto-sharp 1080p', color: 'text-royal' },
              { icon: Lock, label: 'Private & encrypted', color: 'text-indigo-600' },
              { icon: Smartphone, label: 'PC & Android', color: 'text-sky-600' },
            ].map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/85 px-3 py-1.5 shadow-sm backdrop-blur"
              >
                <item.icon className={`h-3.5 w-3.5 ${item.color}`} />
                {item.label}
              </span>
            ))}
          </div>
        </div>

        {/* Real App Showcase Stage */}
        <div className="relative mx-auto mt-14 max-w-5xl">
          {/* Floating Left Badge */}
          <div className="animate-float-soft absolute -left-3 top-14 z-10 hidden items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur lg:flex">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wifi className="h-4 w-4" />
            </span>
            <div className="text-left">
              <p className="font-bold text-ink">Direct P2P</p>
              <p className="text-[11px] text-slate-500">Fast &amp; smooth</p>
            </div>
          </div>

          {/* Floating Right Badge */}
          <div className="animate-float-slow absolute -right-3 bottom-12 z-10 hidden items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur lg:flex">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-royal">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="text-left">
              <p className="font-bold text-ink">You Approve</p>
              <p className="text-[11px] text-slate-500">Click Accept first</p>
            </div>
          </div>

          {/* Real App Screenshot Window */}
          <div className="device-stage overflow-hidden rounded-2xl p-2 sm:rounded-3xl sm:p-3">
            {/* Clean App Bar Caption */}
            <div className="mb-2 flex items-center justify-between px-2 pt-0.5 text-[11px] text-slate-400">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-2 inline-flex items-center gap-1.5 font-medium text-slate-300">
                  <Monitor className="h-3.5 w-3.5 text-sky-400" />
                  Live IntekDesk Session
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-400/25">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Real Screenshot · {versionLabel}
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#050811] sm:rounded-2xl">
              <img
                src="/guide/app-session.jpg"
                alt="Real IntekDesk remote control session showing the liquid-glass floating control bar, encrypted P2P connection, live timer, and quick controls"
                className="w-full"
              />
            </div>

            {/* Highlighted Zoomed Dock Callout Strip */}
            <div className="mt-2.5 flex flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
              <img
                src="/guide/dock-bar.png"
                alt="Close-up of IntekDesk floating control bar"
                className="max-h-11 w-auto max-w-full rounded-full"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
