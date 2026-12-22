import { Cpu, EyeOff, Infinity, Lock, Sliders, Zap } from 'lucide-react';
import { CORE_FEATURES } from '../data/features';

const FEATURE_ICONS = [Zap, Sliders, Infinity, Lock, EyeOff, Cpu];

export function Features() {
  return (
    <section id="features" className="border-b border-slate-200 bg-white py-20">
      <div className="section-shell">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-royal">
            Why IntekDesk
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Engineered to replace three separate tools
          </h2>
          <p className="mt-3 text-slate-600">
            Instead of switching between QtScrcpy, Parsec, and RustDesk,
            IntekDesk combines their best engineering ideas in one cohesive app.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_FEATURES.map((feature, index) => {
            const Icon = FEATURE_ICONS[index % FEATURE_ICONS.length];
            return (
              <div
                key={feature.title}
                className="group rounded-2xl border border-slate-200/90 bg-slateSurface/50 p-6 transition hover:-translate-y-0.5 hover:border-royal/40 hover:bg-white hover:shadow-[0_12px_32px_-12px_rgba(10,122,255,0.18)]"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-royal/10 text-royal transition group-hover:bg-royal group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-400">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-ink">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {feature.description}
                </p>
                <p className="mt-4 inline-block rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600">
                  {feature.detail}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
