import {
  Check,
  ChevronDown,
  Download,
  Laptop,
  Monitor,
  Server,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
} from 'lucide-react';
import {
  detectUserPlatform,
  PLATFORM_DOWNLOADS,
  PlatformKey,
} from '../data/downloads';
import { useReleaseInfo } from '../hooks/useReleaseInfo';

function PlatformIcon({ id }: { id: PlatformKey }) {
  switch (id) {
    case 'macos':
      return <Laptop className="h-5 w-5" />;
    case 'linux':
      return <Terminal className="h-5 w-5" />;
    case 'android':
      return <Smartphone className="h-5 w-5" />;
    case 'server':
      return <Server className="h-5 w-5" />;
    default:
      return <Monitor className="h-5 w-5" />;
  }
}

export function Downloads() {
  const current = detectUserPlatform();
  const { release, versionLabel, getDownloadHref } = useReleaseInfo();

  return (
    <section id="downloads" className="border-b border-slate-200 bg-slateSurface py-20">
      <div className="section-shell">
        <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-royal">
              Downloads
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Download for your device
            </h2>
            <p className="mt-2 text-slate-600">
              Pick your OS below — takes under a minute. Latest:{' '}
              <span className="font-mono font-semibold text-ink">{versionLabel}</span>
              {release?.releaseDate ? ` · ${release.releaseDate}` : ''}.
            </p>
          </div>
          <p className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-xs text-slate-600 shadow-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-royal" />
            SHA-256 Verified Releases
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_DOWNLOADS.map((platform) => {
            const isRecommended = platform.id === current;

            return (
              <article
                key={platform.id}
                className={`flex flex-col rounded-2xl border bg-white p-6 transition hover:-translate-y-0.5 ${
                  isRecommended
                    ? 'border-royal shadow-[0_12px_36px_rgba(10,122,255,0.14)] ring-1 ring-royal/20'
                    : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
                }`}
              >
                <div className="mb-4 flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-ink">
                    <PlatformIcon id={platform.id} />
                  </div>
                  {isRecommended && (
                    <span className="rounded-full bg-royal/10 px-2.5 py-0.5 text-[11px] font-semibold text-royal">
                      Detected
                    </span>
                  )}
                </div>

                <h3 className="text-xl font-bold text-ink">{platform.name}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {platform.tagline}
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  {platform.highlights.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-royal" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-6">
                  <a
                    href={getDownloadHref(platform.id, platform.primary.href)}
                    className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                      isRecommended
                        ? 'bg-royal text-white hover:bg-royalHover'
                        : 'bg-ink text-white hover:bg-slate-800'
                    }`}
                  >
                    <Download className="h-4 w-4" />
                    {platform.primary.label}
                  </a>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {platform.primary.arch} · {platform.primary.format} ·{' '}
                      {platform.primary.size}
                    </span>
                    {platform.secondary && (
                      <a
                        href={platform.secondary.href}
                        className="font-semibold text-royal hover:underline"
                      >
                        {platform.secondary.label}
                      </a>
                    )}
                  </div>
                  <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                    Requires {platform.requirements}
                  </p>
                  {platform.id === 'android' && (
                    <details className="group mt-2.5 rounded-lg border border-amber-200/80 bg-amber-50/70 text-[11px] text-amber-950">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 font-semibold text-amber-900 select-none [&::-webkit-details-marker]:hidden">
                        <span className="flex items-center gap-1.5">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          Blocked by Play Protect? Install steps
                        </span>
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-amber-700 transition-transform group-open:rotate-180" />
                      </summary>
                      <ol className="space-y-1.5 border-t border-amber-200/70 px-3 py-2.5 leading-relaxed text-amber-900/90">
                        <li>
                          <strong className="font-semibold text-amber-950">1.</strong>{' '}
                          Tap <strong>More details</strong> → <strong>Install anyway</strong> if shown.
                        </li>
                        <li>
                          <strong className="font-semibold text-amber-950">2.</strong>{' '}
                          If blocked: open <strong>Play Store → Profile → Play Protect → ⚙</strong>, turn off{' '}
                          <strong>Scan apps</strong>, install the APK, then turn it <strong>back on</strong>.
                        </li>
                        <li>
                          <strong className="font-semibold text-amber-950">3.</strong>{' '}
                          PC shortcut:{' '}
                          <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[10px] text-amber-950">
                            adb install intekdesk-android.apk
                          </code>
                        </li>
                        <li>
                          <strong className="font-semibold text-amber-950">4.</strong>{' '}
                          Android 13+ control greyed out? Go to{' '}
                          <strong>Settings → Apps → IntekDesk → ⋮ → Allow restricted settings</strong>.
                        </li>
                      </ol>
                    </details>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-royal" />
            <span>
              <strong className="text-ink">Open-source alpha builds:</strong>{' '}
              Every release includes <code className="font-mono text-ink">SHA256SUMS</code>{' '}
              checksums. Until EV code-signing &amp; Play Store publishing are
              added, Windows SmartScreen or Android may show a standard
              &ldquo;unrecognized/unknown developer&rdquo; prompt.
            </span>
          </div>
          <a
            href="https://github.com/Intekhab-Ansari/intekdesk/releases"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-royal hover:underline"
          >
            Verify SHA-256 Checksums →
          </a>
        </div>
      </div>
    </section>
  );
}
