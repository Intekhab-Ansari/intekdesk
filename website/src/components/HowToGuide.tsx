import {
  ArrowRight,
  Camera,
  ChevronUp,
  Clock,
  Download,
  Eye,
  Gauge,
  GripVertical,
  Keyboard,
  Lock,
  Maximize2,
  Monitor,
  MousePointer2,
  PhoneOff,
  QrCode,
  RefreshCw,
  Scan,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'Install & Open',
    short: 'Win · Mac · Linux · Android',
    icons: [Download, Monitor, Smartphone],
    accent: 'from-sky-500/15 to-blue-600/10 text-royal ring-royal/20',
  },
  {
    step: '02',
    title: 'Share ID or QR',
    short: 'Copy 9-digit ID or invite link',
    badge: '482 917 305',
    icons: [QrCode],
    accent: 'from-indigo-500/15 to-violet-500/10 text-indigo-600 ring-indigo-500/20',
  },
  {
    step: '03',
    title: 'Accept & Control',
    short: 'Tap Accept · Encrypted P2P live',
    icons: [ShieldCheck, MousePointer2],
    accent: 'from-emerald-500/15 to-teal-500/10 text-emerald-600 ring-emerald-500/20',
  },
];

const BAR_TOOLS = [
  { icon: GripVertical, label: 'Drag', tip: 'Move bar anywhere', color: 'text-slate-500 bg-slate-100' },
  { icon: Clock, label: 'Timer', tip: 'No session time limit', color: 'text-sky-600 bg-sky-50' },
  { icon: Sparkles, label: '1080p · Lossless', tip: 'Live FPS & PNG settle', color: 'text-emerald-600 bg-emerald-50' },
  { icon: ShieldCheck, label: 'P2P / Relay', tip: 'Direct E2EE connection', color: 'text-emerald-600 bg-emerald-50' },
  { icon: MousePointer2, label: 'Control', tip: 'Pause or allow input', color: 'text-royal bg-royal/10' },
  { icon: Eye, label: 'View Only', tip: 'Watch without clicking', color: 'text-amber-600 bg-amber-50' },
  { icon: Monitor, label: 'Win', tip: 'Open remote Start Menu', color: 'text-sky-600 bg-sky-50' },
  { icon: Keyboard, label: 'Actions', tip: 'Shortcuts & Lock PC', color: 'text-indigo-600 bg-indigo-50' },
  { icon: Camera, label: 'Shot', tip: 'Save PNG screenshot', color: 'text-cyan-700 bg-cyan-50' },
  { icon: Scan, label: 'Fit / Fill', tip: 'Aspect ratio toggle', color: 'text-slate-700 bg-slate-100' },
  { icon: SlidersHorizontal, label: 'Quality', tip: 'Auto · Ultra · 1080p', color: 'text-violet-600 bg-violet-50' },
  { icon: Maximize2, label: 'Fullscreen', tip: 'Sharpest 1:1 pixels', color: 'text-slate-700 bg-slate-100' },
  { icon: ChevronUp, label: 'Collapse', tip: 'Shrink to mini pill', color: 'text-slate-600 bg-slate-100' },
  { icon: PhoneOff, label: 'End', tip: 'Stops both devices', color: 'text-rose-600 bg-rose-50' },
];

const QUALITY_MODES = [
  {
    name: 'Auto',
    tag: 'Recommended',
    spec: 'Adaptive · 4:4:4',
    bar: 'w-11/12 bg-gradient-to-r from-royal to-sky-400',
    icon: Gauge,
    note: 'Fast internet = sharp · Slow = smooth',
  },
  {
    name: 'Ultra HD',
    tag: 'Max Clarity',
    spec: 'q94 · 4:4:4 · PNG',
    bar: 'w-full bg-gradient-to-r from-emerald-500 to-teal-400',
    icon: Sparkles,
    note: 'Best for code, design & small text',
  },
  {
    name: '1080p',
    tag: 'Balanced',
    spec: 'q90 · 4:4:4 · PNG',
    bar: 'w-3/4 bg-gradient-to-r from-sky-500 to-indigo-400',
    icon: Monitor,
    note: 'Crisp full HD on standard Wi-Fi',
  },
  {
    name: 'Smooth',
    tag: 'Low Data',
    spec: '900p · 4:4:4',
    bar: 'w-1/2 bg-gradient-to-r from-amber-500 to-orange-400',
    icon: Wifi,
    note: 'Still sharp text on weak networks',
  },
];

export function HowToGuide() {
  return (
    <section
      id="guide"
      className="border-b border-slate-200 bg-gradient-to-b from-white via-slateSurface/70 to-white py-20"
    >
      <div className="section-shell">
        {/* Heading with Logo */}
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink shadow-sm">
            <img src="/intekdesk-icon.svg" alt="" className="h-4 w-4 rounded" />
            <span>Visual Quick Guide</span>
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            How to use IntekDesk
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            3 quick steps. Every button explained at a glance.
          </p>
        </div>

        {/* Part 1: 3-Step Visual Connect Flow */}
        <div className="mt-12 grid items-stretch gap-4 md:grid-cols-3">
          {STEPS.map((item, idx) => (
            <div key={item.step} className="relative flex">
              <div className="flex w-full flex-col items-center rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-md">
                <span className="font-mono text-[11px] font-bold tracking-widest text-royal">
                  STEP {item.step}
                </span>

                <div
                  className={`mt-4 flex h-16 items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-br px-5 ring-1 ${item.accent}`}
                >
                  {item.icons.map((Icon, i) => (
                    <Icon key={i} className="h-7 w-7" />
                  ))}
                </div>

                {item.badge && (
                  <span className="mt-3 rounded-lg bg-slate-900 px-3 py-1 font-mono text-xs font-bold tracking-[0.18em] text-sky-300 shadow-sm">
                    {item.badge}
                  </span>
                )}

                <h3 className="mt-4 text-lg font-bold text-ink">{item.title}</h3>
                <p className="mt-1 text-xs font-medium text-slate-500">{item.short}</p>
              </div>

              {idx < STEPS.length - 1 && (
                <div className="pointer-events-none absolute -right-4 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-royal shadow-sm md:flex">
                  <ArrowRight className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Part 2: Real Live Dock Screenshot + Icon Legend */}
        <div className="mt-14 overflow-hidden rounded-3xl border border-slate-200/90 bg-[#070C18] p-5 shadow-[0_24px_60px_-20px_rgba(5,14,30,0.35)] sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img src="/intekdesk-icon.svg" alt="" className="h-6 w-6 rounded-md" />
              <div>
                <h3 className="text-base font-bold text-white sm:text-lg">
                  Live Control Bar
                </h3>
                <p className="text-xs text-slate-400">
                  Drag anywhere · Click any icon
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/25">
              Real App Screenshot
            </span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#050811] p-3 sm:p-5">
            <img
              src="/guide/dock-bar.png"
              alt="IntekDesk floating glass control bar with live FPS, P2P status, Control, Win, Actions, Shot, Fit, Quality, Fullscreen, Collapse, and End buttons"
              className="mx-auto min-w-[680px] max-w-full rounded-full"
            />
          </div>

          {/* Clean Icon Grid Legend */}
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-7">
            {BAR_TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <div
                  key={tool.label}
                  className="flex flex-col items-center rounded-xl border border-white/10 bg-white/[0.04] p-3 text-center transition hover:border-sky-400/40 hover:bg-white/[0.07]"
                >
                  <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${tool.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="mt-2 text-[11px] font-bold text-white">
                    {tool.label}
                  </span>
                  <span className="mt-0.5 text-[10px] leading-tight text-slate-400">
                    {tool.tip}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Part 3: 3 Visual Tool Deep-Dive Cards */}
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {/* Actions Card */}
          <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
            <div className="flex h-64 items-center justify-center bg-[#070C18] p-4">
              <img
                src="/guide/actions-menu.png"
                alt="IntekDesk Actions menu showing Start Menu, Alt+Tab, Task Manager, Show Desktop, Refresh, and Lock PC"
                className="max-h-full w-auto rounded-xl shadow-lg"
              />
            </div>
            <div className="p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Keyboard className="h-4 w-4" />
                </span>
                <h3 className="text-base font-bold text-ink">Actions &amp; Shortcuts</h3>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                {[
                  { icon: Monitor, label: 'Win' },
                  { icon: Keyboard, label: 'Alt + Tab' },
                  { icon: RefreshCw, label: 'Refresh' },
                  { icon: Lock, label: 'Lock PC' },
                ].map((chip) => (
                  <span
                    key={chip.label}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700"
                  >
                    <chip.icon className="h-3 w-3 text-royal" />
                    {chip.label}
                  </span>
                ))}
              </div>
            </div>
          </article>

          {/* Quality Card */}
          <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
            <div className="flex h-64 items-center justify-center bg-[#070C18] p-4">
              <img
                src="/guide/quality-panel.png"
                alt="IntekDesk Stream Quality popover showing Auto, Ultra HD, 1080p, Smooth presets and Control toggle"
                className="max-h-full w-auto rounded-xl shadow-lg"
              />
            </div>
            <div className="p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-royal">
                  <SlidersHorizontal className="h-4 w-4" />
                </span>
                <h3 className="text-base font-bold text-ink">Auto Quality &amp; Info</h3>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Adapts to your internet speed — text stays sharp.
              </p>
            </div>
          </article>

          {/* Collapsed Mini Pill & Full App Card */}
          <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
            <div className="flex h-64 flex-col items-center justify-center gap-4 bg-[#070C18] p-4">
              <img
                src="/guide/collapsed-pill.png"
                alt="IntekDesk collapsed floating mini pill"
                className="h-14 w-auto rounded-full shadow-lg"
              />
              <img
                src="/guide/app-session.jpg"
                alt="Full IntekDesk live session screen"
                className="h-32 w-auto rounded-lg border border-white/10 shadow-md"
              />
            </div>
            <div className="p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <Maximize2 className="h-4 w-4" />
                </span>
                <h3 className="text-base font-bold text-ink">Mini Pill &amp; Fullscreen</h3>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Collapse bar for clean view. Tap once to reopen.
              </p>
            </div>
          </article>
        </div>

        {/* Part 4: Quality Modes Visual Meter */}
        <div className="mt-10 rounded-2xl border border-slate-200 bg-slateSurface/60 p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-ink">Quality Modes</h3>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <Sparkles className="h-3.5 w-3.5" />
              Idle screen auto-upgrades to Lossless PNG
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {QUALITY_MODES.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.name}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                      <Icon className="h-4 w-4 text-royal" />
                      {m.name}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {m.tag}
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${m.bar}`} />
                  </div>
                  <p className="mt-2 font-mono text-[11px] font-semibold text-slate-700">
                    {m.spec}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{m.note}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
