import { useState } from 'react';
import { Download, Menu, X } from 'lucide-react';

export function Navbar() {
  const [open, setOpen] = useState(false);

  const navLinks = [
    { label: 'Guide', href: '#guide' },
    { label: 'Features', href: '#features' },
    { label: 'Downloads', href: '#downloads' },
    { label: 'Compare', href: '#compare' },
    { label: 'Security', href: '#security' },
    { label: 'FAQ', href: '#faq' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="section-shell flex h-16 items-center justify-between">
        <a href="#" className="flex items-center" aria-label="IntekDesk home">
          <img
            src="/intekdesk-logo.svg"
            alt="IntekDesk Remote Control"
            className="h-9 w-auto"
          />
        </a>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <a
            href="#downloads"
            className="inline-flex items-center gap-2 rounded-lg bg-royal px-4 py-2 text-sm font-semibold text-white transition hover:bg-royalHover"
          >
            <Download className="h-4 w-4" />
            Download
          </a>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-5 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="py-1"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#downloads"
              onClick={() => setOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-royal px-4 py-2.5 font-semibold text-white"
            >
              <Download className="h-4 w-4" />
              Download IntekDesk
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
