import { Comparison } from './components/Comparison';
import { Downloads } from './components/Downloads';
import { FAQ } from './components/FAQ';
import { Features } from './components/Features';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { Security } from './components/Security';

export default function App() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />
      <main>
        <Hero />
        <Features />
        <Downloads />
        <Comparison />
        <Security />
        <FAQ />
      </main>
      <Footer />
    </div>
  );
}
