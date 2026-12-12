import { GITHUB_RELEASES_URL } from '../data/downloads';
import { useReleaseInfo } from '../hooks/useReleaseInfo';

export function Footer() {
  const { versionLabel } = useReleaseInfo();
  return (
    <footer className="bg-ink py-12 text-slate-400">
      <div className="section-shell">
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div>
            <img
              src="/intekdesk-logo-dark.svg"
              alt="IntekDesk Remote Control"
              className="h-9 w-auto"
            />
            <p className="mt-3 text-xs text-slate-500">
              Part of the Intek CT Technologies product family · {versionLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#downloads" className="transition hover:text-white">
              Downloads
            </a>
            <a href="#security" className="transition hover:text-white">
              Security
            </a>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-white"
            >
              GitHub Releases
            </a>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-6 text-center text-xs text-slate-500">
          Designed and developed by{' '}
          <a
            href="https://intekhab-ansari.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-sky-400 transition hover:text-white hover:underline"
          >
            Intekhab Ansari
          </a>
        </div>
      </div>
    </footer>
  );
}
