import { useEffect } from 'react';
import { ScrollTrigger } from './utils/motion';
import { LenisContext, useLenisSetup } from './hooks/useLenis';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Hero from './sections/Hero';
import About from './sections/About';
import Education from './sections/Education';
import Experience from './sections/Experience';
import Skills from './sections/Skills';
import Projects from './sections/Projects';
import Goals from './sections/Goals';
import Contact from './sections/Contact';

export default function App() {
  const lenis = useLenisSetup();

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
        <About />
        <Education />
        <Experience />
        <Skills />
        <Projects />
        <Goals />
        <Contact />
      </main>
      <Footer />
    </LenisContext.Provider>
  );
}
