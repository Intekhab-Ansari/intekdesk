import { EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { SECURITY_SPECS } from '../data/features';

const SEC_ICONS = [Lock, KeyRound, EyeOff, ShieldCheck];

export function Security() {
  return (
    <section
      id="security"
      className="relative overflow-hidden bg-gradient-to-b from-[#071122] via-ink to-[#050C1A] py-20 text-white"
    >
      <div className="pointer-events-none absolute -top-24 right-10 h-72 w-72 rounded-full bg-royal/15 blur-3xl" />
      <div className="section-shell relative">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Safe &amp; Private
            </div>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
              Your screen stays between your devices.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Every session is locked end-to-end. Nobody can sneak in without
              you clicking <strong className="text-white">Accept</strong> — and
              you can pause control or end the call at any second.
            </p>
            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4 font-mono text-[11px] text-slate-400">
              <p className="text-slate-500">Optional self-host for teams:</p>
              <p className="mt-1 text-sky-300">cd server &amp;&amp; docker compose up -d</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {SECURITY_SPECS.map((spec, idx) => {
              const Icon = SEC_ICONS[idx % SEC_ICONS.length];
              return (
                <div
                  key={spec.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur transition hover:border-sky-400/35 hover:bg-white/[0.06]"
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/25">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-bold text-white">{spec.value}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {spec.note}
                  </p>
                  <span className="mt-3 inline-block rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold text-sky-200 ring-1 ring-white/10">
                    {spec.tag}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
