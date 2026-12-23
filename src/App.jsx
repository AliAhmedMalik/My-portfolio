import { useCallback, useEffect, useState } from 'react';
import { ScrollTrigger } from './utils/motion';
import { LenisContext, useLenisSetup } from './hooks/useLenis';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Hero from './sections/Hero';
import About from './sections/About';
import Research from './sections/Research';
import Education from './sections/Education';
import Experience from './sections/Experience';
import Skills from './sections/Skills';
import Projects from './sections/Projects';
import Goals from './sections/Goals';
import Contact from './sections/Contact';

export default function App() {
  const lenis = useLenisSetup();
  const [filter, setFilter] = useState('all');
  const [target, setTarget] = useState(null);

  // the map and the skills link to an experience entry: show all entries, then scroll to it
  const showExperience = useCallback((id) => {
    setFilter('all');
    setTarget({ id });
  }, []);

  useEffect(() => {
    if (!target) return undefined;
    // wait a frame: clearing the filter can change the page height above and below
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(`exp-${target.id}`);
      if (!el) return;
      const heading = el.querySelector('h3');
      const goTo = (options) => lenis.scrollTo(el, { offset: -64, ...options });
      if (lenis) {
        lenis.resize();
        goTo({ duration: 1.2, onComplete: () => goTo({ immediate: true }) });
      } else {
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64);
      }
      heading?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [target, lenis]);

  // recompute scroll positions once fonts and images have settled
  useEffect(() => {
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    window.addEventListener('load', ScrollTrigger.refresh);
    return () => window.removeEventListener('load', ScrollTrigger.refresh);
  }, []);

  return (
    <LenisContext.Provider value={lenis}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero />
        <Research />
        <About onShow={showExperience} />
        <Education />
        <Experience filter={filter} onFilter={setFilter} />
        <Skills onShow={showExperience} />
        <Projects />
        <Goals />
        <Contact />
      </main>
      <Footer />
    </LenisContext.Provider>
  );
}
