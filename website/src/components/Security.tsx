import { ShieldCheck } from 'lucide-react';
import { SECURITY_SPECS } from '../data/features';

export function Security() {
  return (
    <section id="security" className="bg-ink py-20 text-white">
      <div className="section-shell">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-sky-300">
              <ShieldCheck className="h-3.5 w-3.5 text-royal" />
              Zero-Trust Architecture
            </div>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
              Private by architecture, not just by promise
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Every IntekDesk connection is authenticated and encrypted directly
              between your devices using modern Rust cryptography. Even when a
              relay server bridges a strict firewall, it only forwards opaque
              encrypted bytes.
            </p>
            <div className="mt-6 rounded-xl border border-white/10 bg-[#081529] p-4 font-mono text-xs text-slate-300">
              <p className="text-slate-500"># Self-host in one command</p>
              <p className="mt-1 text-sky-300">cd server &amp;&amp; docker compose up -d</p>
              <p className="mt-1 text-slate-500">
                # Listening on 0.0.0.0:21116 (blind E2EE relay)
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {SECURITY_SPECS.map((spec) => (
              <div
                key={spec.label}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-5"
              >
                <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                  {spec.label}
                </p>
                <p className="mt-1.5 font-mono text-sm font-semibold text-sky-300">
                  {spec.value}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {spec.note}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
