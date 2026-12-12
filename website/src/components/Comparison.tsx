import { COMPARISON_ROWS } from '../data/features';

export function Comparison() {
  return (
    <section id="compare" className="border-b border-slate-200 bg-white py-20">
      <div className="section-shell">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-royal">
            Comparison
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            How IntekDesk stacks up
          </h2>
          <p className="mt-2 text-slate-600">
            Built after studying the strengths and trade-offs of QtScrcpy,
            Parsec, Moonlight, RustDesk, and AnyDesk.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slateSurface text-xs uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5 font-semibold">Capability</th>
                <th className="bg-royal/[0.06] px-5 py-3.5 font-bold text-royal">
                  IntekDesk
                </th>
                <th className="px-5 py-3.5 font-semibold">QtScrcpy</th>
                <th className="px-5 py-3.5 font-semibold">Parsec</th>
                <th className="px-5 py-3.5 font-semibold">RustDesk</th>
                <th className="px-5 py-3.5 font-semibold">AnyDesk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.capability} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-medium text-ink">
                    {row.capability}
                  </td>
                  <td className="bg-royal/[0.04] px-5 py-3.5 font-semibold text-royal">
                    {row.intekdesk}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">{row.qtscrcpy}</td>
                  <td className="px-5 py-3.5 text-slate-600">{row.parsec}</td>
                  <td className="px-5 py-3.5 text-slate-600">{row.rustdesk}</td>
                  <td className="px-5 py-3.5 text-slate-600">{row.anydesk}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
