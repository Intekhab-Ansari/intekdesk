import { CORE_FEATURES } from '../data/features';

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

        <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_FEATURES.map((feature, index) => (
            <div key={feature.title} className="border-t border-slate-200 pt-5">
              <span className="font-mono text-xs font-semibold text-royal">
                0{index + 1}
              </span>
              <h3 className="mt-2 text-lg font-bold text-ink">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {feature.description}
              </p>
              <p className="mt-3 font-mono text-xs text-slate-500">
                {feature.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
