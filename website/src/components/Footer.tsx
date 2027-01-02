import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Github,
  Globe,
  Laptop,
  Monitor,
  Smartphone,
  Terminal,
} from 'lucide-react';
import { GITHUB_RELEASES_URL, PLATFORM_DOWNLOADS } from '../data/downloads';
import { useReleaseInfo } from '../hooks/useReleaseInfo';

export function Footer() {
  const { versionLabel, getDownloadHref } = useReleaseInfo();
  const winUrl = getDownloadHref('windows', PLATFORM_DOWNLOADS[0].primary.href);
  const linuxUrl = getDownloadHref('linux', PLATFORM_DOWNLOADS[2].primary.href);
  const androidUrl = getDownloadHref('android', PLATFORM_DOWNLOADS[3].primary.href);

  return (
    <footer className="relative overflow-hidden bg-[#040914] text-slate-400">
      {/* Subtle Ambient Aura */}
      <div className="pointer-events-none absolute left-1/2 top-0 h-80 w-[900px] -translate-x-1/2 rounded-full bg-royal/15 blur-[110px]" />
      <div className="pointer-events-none absolute bottom-0 right-10 h-64 w-64 rounded-full bg-indigo-500/10 blur-[90px]" />

      {/* Floating Glass Pre-Footer CTA Card */}
      <div className="section-shell relative pt-16 sm:pt-20">
        <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#0D1E3D]/95 via-[#09152B]/95 to-[#060E1E]/95 p-7 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.16)] sm:p-11">
          {/* Specular Top Hairline */}
          <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/60 to-transparent" />
          {/* Soft Corner Glow */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-royal/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-12 h-56 w-56 rounded-full bg-emerald-400/12 blur-3xl" />

          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Ready in 30 seconds · {versionLabel}
              </div>

              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Try IntekDesk today.{' '}
                <span className="bg-gradient-to-r from-sky-300 to-blue-400 bg-clip-text text-transparent">
                  Free forever.
                </span>
              </h2>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> No time limits
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> No login required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Private &amp; encrypted
                </span>
              </div>
            </div>

            <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:items-end">
              <div className="flex flex-wrap gap-3">
                <a
                  href="#downloads"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#2594FF] to-royal px-6 py-3.5 text-sm font-semibold text-white shadow-[0_12px_30px_-6px_rgba(10,122,255,0.6),inset_0_1px_0_rgba(255,255,255,0.28)] transition hover:-translate-y-0.5 hover:brightness-110 sm:flex-initial"
                >
                  <Download className="h-4 w-4" />
                  Download Free
                </a>
                <a
                  href={GITHUB_RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-5 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/12 sm:flex-initial"
                >
                  Release Notes
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-400 sm:justify-end">
                <span className="inline-flex items-center gap-1">
                  <Monitor className="h-3 w-3 text-slate-500" /> Windows
                </span>
                <span className="inline-flex items-center gap-1">
                  <Laptop className="h-3 w-3 text-slate-500" /> macOS
                </span>
                <span className="inline-flex items-center gap-1">
                  <Terminal className="h-3 w-3 text-slate-500" /> Linux
                </span>
                <span className="inline-flex items-center gap-1">
                  <Smartphone className="h-3 w-3 text-slate-500" /> Android
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 4-Column Navigation Grid */}
      <div className="section-shell relative pb-10 pt-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-5">
            <a href="#" className="inline-flex items-center" aria-label="IntekDesk home">
              <img
                src="/intekdesk-logo-dark.svg"
                alt="IntekDesk Remote Control"
                className="h-9 w-auto"
              />
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              Fast, private remote desktop &amp; screen sharing for Windows,
              macOS, Linux, and Android — with sharp 1080p HD and zero time
              limits.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Latest · {versionLabel}
              </a>
              <a
                href="https://github.com/Intekhab-Ansari/intekdesk"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub repository"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
              >
                <Github className="h-4 w-4" />
              </a>
              <a
                href="https://intekhab-ansari.vercel.app/"
                target="_blank"
                rel="noreferrer"
                aria-label="Creator website"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
              >
                <Globe className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Product */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-white">
              Product
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a href="#guide" className="transition hover:text-white">
                  How it works
                </a>
              </li>
              <li>
                <a href="#features" className="transition hover:text-white">
                  Features
                </a>
              </li>
              <li>
                <a href="#compare" className="transition hover:text-white">
                  Compare
                </a>
              </li>
              <li>
                <a href="#security" className="transition hover:text-white">
                  Privacy &amp; Safety
                </a>
              </li>
              <li>
                <a href="#faq" className="transition hover:text-white">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          {/* Downloads */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-white">
              Downloads
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a href={winUrl} className="inline-flex items-center gap-1.5 transition hover:text-white">
                  <Monitor className="h-3.5 w-3.5 text-sky-400" /> Windows (.exe)
                </a>
              </li>
              <li>
                <a href="#downloads" className="inline-flex items-center gap-1.5 transition hover:text-white">
                  <Laptop className="h-3.5 w-3.5 text-slate-400" /> macOS (.dmg)
                </a>
              </li>
              <li>
                <a href={linuxUrl} className="inline-flex items-center gap-1.5 transition hover:text-white">
                  <Terminal className="h-3.5 w-3.5 text-emerald-400" /> Linux (x64)
                </a>
              </li>
              <li>
                <a href={androidUrl} className="inline-flex items-center gap-1.5 transition hover:text-white">
                  <Smartphone className="h-3.5 w-3.5 text-indigo-400" /> Android (.apk)
                </a>
              </li>
            </ul>
          </div>

          {/* Resources */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-white">
              Resources
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a
                  href="https://intekcttechnology.vercel.app/tools"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition hover:text-white"
                >
                  IntekCT Tools <ArrowUpRight className="h-3 w-3 opacity-60" />
                </a>
              </li>
              <li>
                <a
                  href={GITHUB_RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition hover:text-white"
                >
                  Releases <ArrowUpRight className="h-3 w-3 opacity-60" />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/Intekhab-Ansari/intekdesk"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition hover:text-white"
                >
                  GitHub <ArrowUpRight className="h-3 w-3 opacity-60" />
                </a>
              </li>
              <li>
                <a href="/privacy.html" className="transition hover:text-white">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="https://intekhab-ansari.vercel.app/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition hover:text-white"
                >
                  Portfolio <ArrowUpRight className="h-3 w-3 opacity-60" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Subtle Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none mt-10 select-none overflow-hidden text-center font-sans text-6xl font-black tracking-[0.14em] text-white/[0.03] sm:text-8xl"
        >
          INTEKDESK
        </div>

        {/* Bottom Copyright & Credit Row */}
        <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs sm:flex-row">
          <p className="text-center text-slate-500 sm:text-left">
            © 2027 Intek CT Technologies · Free remote desktop made in India for users worldwide
          </p>
          <a
            href="https://intekhab-ansari.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-slate-300 transition hover:border-sky-400/40 hover:bg-white/[0.08] hover:text-white"
          >
            <span>Designed &amp; developed by</span>
            <span className="font-semibold text-sky-400">Intekhab Ansari</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
