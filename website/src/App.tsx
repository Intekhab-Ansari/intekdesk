import { useState } from 'react';
import { Comparison } from './components/Comparison';
import { Downloads } from './components/Downloads';
import { FAQ } from './components/FAQ';
import { Features } from './components/Features';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { HowToGuide } from './components/HowToGuide';
import { IntekCTTools } from './components/IntekCTTools';
import { Navbar } from './components/Navbar';
import { Security } from './components/Security';

export default function App() {
  const [copiedInvite, setCopiedInvite] = useState(false);
  const rawConnect = new URLSearchParams(window.location.search).get('connect') || '';
  const cleanId = rawConnect.replace(/\D/g, '').slice(0, 9);
  const formattedId = cleanId.replace(/(\d{3})(?=\d)/g, '$1 ');

  return (
    <div className="min-h-screen bg-white text-ink">
      {cleanId.length === 9 && (
        <div className="border-b border-[#0A7AFF]/20 bg-gradient-to-r from-[#0A7AFF] to-[#2563EB] px-4 py-3 text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <span className="font-semibold">Direct Connect Invite:</span>{' '}
              <span className="rounded bg-white/20 px-2 py-0.5 font-mono font-bold tracking-wider">
                {formattedId}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`intekdesk://connect/${cleanId}`}
                onClick={() => {
                  navigator.clipboard?.writeText(formattedId);
                }}
                className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-[#0A7AFF] shadow transition hover:bg-slate-100"
              >
                Open in IntekDesk App
              </a>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(formattedId);
                  setCopiedInvite(true);
                  setTimeout(() => setCopiedInvite(false), 1800);
                }}
                className="rounded-lg border border-white/35 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                {copiedInvite ? 'ID Copied!' : 'Copy ID'}
              </button>
              <a
                href="#downloads"
                className="rounded-lg border border-white/35 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
              >
                Download App
              </a>
            </div>
          </div>
        </div>
      )}
      <Navbar />
      <main>
        <Hero />
        <HowToGuide />
        <Features />
        <Downloads />
        <Comparison />
        <Security />
        <FAQ />
        <IntekCTTools />
      </main>
      <Footer />
    </div>
  );
}
