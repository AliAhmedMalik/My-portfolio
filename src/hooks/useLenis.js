import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../utils/motion';

export const LenisContext = createContext(null);

/**
 * Creates the single Lenis instance and wires it into GSAP:
 *  - Lenis is driven by gsap.ticker (one shared rAF loop, no double requestAnimationFrame)
 *  - every Lenis scroll event updates ScrollTrigger
 *  - reduced-motion users get native scrolling (Lenis is not started at all)
 */
export function useLenisSetup() {
  const [lenis, setLenis] = useState(null);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;

    const instance = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      // touch devices keep their native, momentum-based scrolling
      syncTouch: false,
    });

    instance.on('scroll', ScrollTrigger.update);
    const tick = (time) => instance.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    setLenis(instance);

    return () => {
      gsap.ticker.remove(tick);
      instance.destroy();
      setLenis(null);
    };
  }, []);

  return lenis;
}

/**
 * Scroll helpers that work with or without Lenis.
 * scrollTo accepts '#id', an element or a number.
 */
export function useScroll() {
  const lenis = useContext(LenisContext);
  const lenisRef = useRef(lenis);
  lenisRef.current = lenis;

  const scrollTo = useCallback((target, options = {}) => {
    const l = lenisRef.current;
    if (l) {
      l.scrollTo(target, { offset: 0, duration: 1.6, ...options });
      return;
    }
    const reduced = prefersReducedMotion();
    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' });
      return;
    }
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, []);

  const stop = useCallback(() => lenisRef.current?.stop(), []);
  const start = useCallback(() => lenisRef.current?.start(), []);

  return { lenis, scrollTo, stop, start };
}
