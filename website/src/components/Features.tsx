import { Infinity, Keyboard, ShieldCheck, Smartphone, Sparkles, Zap } from 'lucide-react';
import { CORE_FEATURES } from '../data/features';

const FEATURE_META = [
  { icon: Zap, tint: 'bg-sky-50 text-royal group-hover:bg-royal group-hover:text-white' },
  { icon: Sparkles, tint: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white' },
  { icon: Infinity, tint: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white' },
  { icon: Smartphone, tint: 'bg-cyan-50 text-cyan-700 group-hover:bg-cyan-600 group-hover:text-white' },
  { icon: Keyboard, tint: 'bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white' },
  { icon: ShieldCheck, tint: 'bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white' },
];

export function Features() {
  return (
    <section id="features" className="border-b border-slate-200 bg-white py-20">
      <div className="section-shell">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-royal">
            Why People Love It
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Everything you need, nothing confusing
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            Built to be fast, clear, and easy for anyone to use on the first try.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_FEATURES.map((feature, index) => {
            const meta = FEATURE_META[index % FEATURE_META.length];
            const Icon = meta.icon;
            return (
              <div
                key={feature.title}
                className="group rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-royal/35 hover:shadow-[0_14px_34px_-12px_rgba(10,122,255,0.18)]"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl transition ${meta.tint}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    {feature.detail}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-ink">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
