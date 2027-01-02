import { useState } from 'react';
import { Download, Menu, X } from 'lucide-react';

export function Navbar() {
  const [open, setOpen] = useState(false);

  const navLinks = [
    { label: 'How it works', href: '#guide' },
    { label: 'Features', href: '#features' },
    { label: 'Download', href: '#downloads' },
    { label: 'Compare', href: '#compare' },
    { label: 'Privacy', href: '#security' },
    { label: 'FAQ', href: '#faq' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
      <div className="section-shell flex h-16 items-center justify-between">
        <a href="#" className="flex items-center transition hover:opacity-90" aria-label="IntekDesk home">
          <img
            src="/intekdesk-logo.svg"
            alt="IntekDesk Remote Control"
            className="h-9 w-auto"
          />
        </a>

        <nav className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-white/75 p-1 text-[13px] font-medium text-slate-600 shadow-sm md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-3.5 py-1.5 transition hover:bg-slate-100 hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center md:flex">
          <a
            href="#downloads"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#1A8BFF] to-royal px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_18px_-4px_rgba(10,122,255,0.45)] transition hover:-translate-y-0.5 hover:brightness-105"
          >
            <Download className="h-4 w-4" />
            Get Free App
          </a>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white/95 px-5 py-4 backdrop-blur-xl md:hidden">
          <div className="flex flex-col gap-2 text-sm font-medium text-slate-700">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-2 hover:bg-slate-50"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#downloads"
              onClick={() => setOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-royal px-4 py-2.5 font-semibold text-white"
            >
              <Download className="h-4 w-4" />
              Get Free App
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
