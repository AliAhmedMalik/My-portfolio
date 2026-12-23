import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';

/**
 * Gentle fade-up for every `[data-reveal]` element inside `scope` as it scrolls into view.
 * Cleaned up automatically on unmount; skipped for reduced-motion users.
 */
export function useReveal(scope) {
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.utils.toArray('[data-reveal]', scope.current).forEach((el) => {
        gsap.from(el, {
          y: 16,
          autoAlpha: 0,
          duration: 0.7,
          ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        });
      });
    },
    { scope },
  );
}
