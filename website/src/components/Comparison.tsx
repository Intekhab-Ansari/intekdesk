import { Check, Minus } from 'lucide-react';
import { COMPARISON_ROWS } from '../data/features';

function CellValue({ value, highlight = false }: { value: string; highlight?: boolean }) {
  if (value === 'yes') {
    return (
      <span
        className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${
          highlight ? 'bg-emerald-500 text-white shadow-sm' : 'bg-emerald-50 text-emerald-600'
        }`}
        aria-label="Yes"
      >
        <Check className="h-4 w-4 stroke-[2.5]" />
      </span>
    );
  }
  if (value === 'no') {
    return (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-400"
        aria-label="No"
      >
        <Minus className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200/70">
      {value}
    </span>
  );
}

export function Comparison() {
  return (
    <section id="compare" className="border-b border-slate-200 bg-white py-20">
      <div className="section-shell">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-royal">
            Compare
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Why switch to IntekDesk?
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Simple side-by-side look at what matters most.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slateSurface text-xs uppercase tracking-wider text-slate-500">
                <th className="px-5 py-4 font-semibold">Feature</th>
                <th className="bg-royal/[0.08] px-5 py-4 text-center font-bold text-royal">
                  <span className="inline-flex items-center gap-1.5">
                    <img src="/intekdesk-icon.svg" alt="" className="h-4 w-4 rounded" />
                    IntekDesk
                  </span>
                </th>
                <th className="px-5 py-4 text-center font-semibold">AnyDesk</th>
                <th className="px-5 py-4 text-center font-semibold">RustDesk</th>
                <th className="px-5 py-4 text-center font-semibold">Parsec</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.capability} className="transition hover:bg-slate-50/70">
                  <td className="px-5 py-4 font-medium text-ink">
                    {row.capability}
                  </td>
                  <td className="bg-royal/[0.04] px-5 py-4 text-center">
                    <CellValue value={row.intekdesk} highlight />
                  </td>
                  <td className="px-5 py-4 text-center">
                    <CellValue value={row.anydesk} />
                  </td>
                  <td className="px-5 py-4 text-center">
                    <CellValue value={row.rustdesk} />
                  </td>
                  <td className="px-5 py-4 text-center">
                    <CellValue value={row.parsec} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
