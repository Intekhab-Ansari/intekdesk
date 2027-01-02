import { ArrowRight, Download } from 'lucide-react';
import { GITHUB_RELEASES_URL } from '../data/downloads';
import { useReleaseInfo } from '../hooks/useReleaseInfo';

export function Footer() {
  const { versionLabel } = useReleaseInfo();

  return (
    <footer className="bg-ink text-slate-400">
      {/* Crisp Pre-Footer CTA Band */}
      <div className="border-b border-white/10 bg-gradient-to-r from-[#07152E] via-[#0B234D] to-[#07152E] py-16">
        <div className="section-shell flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-sky-300">
              <img src="/intekdesk-icon.svg" alt="" className="h-3.5 w-3.5 rounded" />
              Ready in 30 seconds · Free
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Try IntekDesk on your devices today.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="#downloads"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#1A8BFF] to-royal px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-6px_rgba(10,122,255,0.5)] transition hover:-translate-y-0.5 hover:brightness-105"
            >
              <Download className="h-4 w-4" />
              Download Free
            </a>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Release Notes
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>

      {/* Main Footer */}
      <div className="section-shell py-12">
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div>
            <img
              src="/intekdesk-logo-dark.svg"
              alt="IntekDesk Remote Control"
              className="h-9 w-auto"
            />
            <p className="mt-3 text-xs text-slate-500">
              Intek CT Technologies · {versionLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <a href="#guide" className="transition hover:text-white">
              How it works
            </a>
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#downloads" className="transition hover:text-white">
              Download
            </a>
            <a href="#compare" className="transition hover:text-white">
              Compare
            </a>
            <a href="#security" className="transition hover:text-white">
              Privacy
            </a>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-white"
            >
              GitHub
            </a>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-6 text-center text-xs text-slate-500">
          <p>
            Free remote desktop &amp; screen sharing for Windows, macOS, Linux &amp; Android · Made in India for users worldwide
          </p>
          <p className="mt-2">
            Designed and developed by{' '}
            <a
              href="https://intekhab-ansari.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sky-400 transition hover:text-white hover:underline"
            >
              Intekhab Ansari
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
