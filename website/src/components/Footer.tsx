import { APP_VERSION, GITHUB_RELEASES_URL } from '../data/downloads';

export function Footer() {
  return (
    <footer className="bg-ink py-12 text-slate-400">
      <div className="section-shell flex flex-col justify-between gap-8 sm:flex-row sm:items-center">
        <div>
          <img
            src="/intekdesk-logo-dark.svg"
            alt="IntekDesk Remote Control"
            className="h-9 w-auto"
          />
          <p className="mt-3 text-xs text-slate-500">
            Part of the Intek CT Technologies product family · {APP_VERSION}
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
    </footer>
  );
}
