import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  FolderSync,
  Headphones,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';

const INTEKCT_TOOLS_URL = 'https://intekcttechnology.vercel.app/tools';

const CATEGORIES = [
  'Support & Helpdesk',
  'Mobile & Security',
  'AI & Messaging',
  'File Sharing & Utilities',
];

export function IntekCTTools() {
  return (
    <section id="tools" className="border-b border-slate-200 bg-white py-20">
      <div className="section-shell">
        <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-b from-[#07152B] via-[#061124] to-[#040B18] p-7 text-white shadow-[0_28px_70px_-22px_rgba(5,14,30,0.55)] sm:p-12">
          {/* Subtle Ambient Glow */}
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[620px] -translate-x-1/2 rounded-full bg-royal/20 blur-[90px]" />
          <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/50 to-transparent" />

          <div className="relative mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">
              <Wrench className="h-3.5 w-3.5 text-sky-400" />
              IntekCT Ecosystem
            </span>

            <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Explore{' '}
              <span className="bg-gradient-to-r from-sky-300 via-sky-400 to-blue-500 bg-clip-text text-transparent">
                IntekCT Tools
              </span>
            </h2>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              More practical apps built by Intek CT Technologies — helpdesk,
              security, AI chat, and everyday utilities.
            </p>

            {/* Category Pills */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {CATEGORIES.map((cat) => (
                <a
                  key={cat}
                  href={INTEKCT_TOOLS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white"
                >
                  {cat}
                </a>
              ))}
            </div>
          </div>

          {/* Real Featured Tool Cards */}
          <div className="relative mt-10 grid gap-5 md:grid-cols-2">
            {/* IntekDesk */}
            <a
              href="#downloads"
              className="group flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur transition hover:-translate-y-0.5 hover:border-sky-400/40 hover:bg-white/[0.07]"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-400/30 bg-sky-500/10 shadow-sm">
                  <img
                    src="/intekdesk-icon.svg"
                    alt="IntekDesk"
                    className="h-8 w-8 rounded-lg"
                  />
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/25">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Live · Current App
                </span>
              </div>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                Support &amp; Remote Control
              </p>
              <h3 className="mt-1 text-xl font-bold text-white">IntekDesk</h3>
              <p className="mt-1.5 text-sm text-slate-300">
                Free remote desktop &amp; screen sharing for PC and Android with
                no time limits.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 transition group-hover:translate-x-0.5">
                <Headphones className="h-3.5 w-3.5" /> Download IntekDesk
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </a>

            {/* Intek Security */}
            <a
              href={INTEKCT_TOOLS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur transition hover:-translate-y-0.5 hover:border-emerald-400/40 hover:bg-white/[0.07]"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 shadow-sm">
                  <ShieldCheck className="h-7 w-7" />
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/25">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Live
                </span>
              </div>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                Mobile &amp; Security
              </p>
              <h3 className="mt-1 text-xl font-bold text-white">Intek Security</h3>
              <p className="mt-1.5 text-sm text-slate-300">
                Mobile defense &amp; anti-theft suite built by IntekCT.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 transition group-hover:translate-x-0.5">
                Open on IntekCT Tools
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </a>
          </div>

          {/* 2 Compact Category Preview Cards */}
          <div className="relative mt-4 grid gap-4 sm:grid-cols-2">
            <a
              href={INTEKCT_TOOLS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 transition hover:border-indigo-400/40 hover:bg-white/[0.06]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-400/25">
                <Bot className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">AI &amp; Messaging</p>
                <p className="truncate text-xs text-slate-400">
                  Smart chat &amp; customer support tools
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 transition group-hover:text-white" />
            </a>

            <a
              href={INTEKCT_TOOLS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 transition hover:border-sky-400/40 hover:bg-white/[0.06]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/25">
                <FolderSync className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">File Sharing &amp; Utilities</p>
                <p className="truncate text-xs text-slate-400">
                  Helpful everyday software &amp; scanners
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 transition group-hover:text-white" />
            </a>
          </div>

          {/* Primary CTA */}
          <div className="relative mt-9 flex justify-center">
            <a
              href={INTEKCT_TOOLS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#2594FF] to-royal px-7 py-3.5 text-sm font-semibold text-white shadow-[0_12px_30px_-6px_rgba(10,122,255,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] transition hover:-translate-y-0.5 hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              Explore All IntekCT Tools
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
