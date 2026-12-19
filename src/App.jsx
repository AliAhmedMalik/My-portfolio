import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollTrigger } from './utils/motion';
import { LenisContext, useLenisSetup } from './hooks/useLenis';
import { ReadyContext } from './hooks/useGsap';
import Preloader from './components/Preloader';
import CustomCursor from './components/CustomCursor';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Marquee from './components/Marquee';
import ProjectDetail from './components/ProjectDetail';
import Noise from './components/reactbits/Noise';
import Hero from './sections/Hero';
import About from './sections/About';
import Projects from './sections/Projects';
import Skills from './sections/Skills';
import Process from './sections/Process';
import Contact from './sections/Contact';

export default function App() {
  const lenis = useLenisSetup();
  const [ready, setReady] = useState(false);
  const [project, setProject] = useState(null);
  const opener = useRef(null);

  // keep the page at the top during the intro
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!lenis) return;
    if (ready) lenis.start();
    else lenis.stop();
  }, [lenis, ready]);

  // after the intro (and once fonts settle) recompute every ScrollTrigger position
  useEffect(() => {
    if (!ready) return undefined;
    const id = setTimeout(() => ScrollTrigger.refresh(), 200);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => clearTimeout(id);
  }, [ready]);

  const openProject = useCallback((p, trigger) => {
    opener.current = trigger ?? null;
    setProject(p);
  }, []);

  const closeProject = useCallback(() => {
    setProject(null);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }, []);

  return (
    <LenisContext.Provider value={lenis}>
      <ReadyContext.Provider value={ready}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {/* React Bits: animated film grain over the whole site */}
        <Noise fixed opacity={0.06} fps={18} blendMode="overlay" contrast={0.7} zIndex={90} />
        <Preloader onComplete={() => setReady(true)} />
        <CustomCursor />
        <Navbar />

        <main id="main" className={ready ? '' : 'h-[100svh] overflow-hidden'}>
          <Hero />
          <Marquee
            items={['Designer', 'Animator', 'Creative developer', 'Design', 'Motion', 'Code']}
            className="display border-y border-bone/10 py-5 text-[clamp(2.5rem,6vw,5.5rem)] md:py-7"
          />
          <About />
          <Projects onOpen={openProject} />
          <Skills />
          <Process />
          <Contact />
        </main>
        <Footer />

        {project && (
          <ProjectDetail key="detail" project={project} onClose={closeProject} onNavigate={(p) => setProject(p)} />
        )}
      </ReadyContext.Provider>
    </LenisContext.Provider>
  );
}
