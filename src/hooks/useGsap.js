import { createContext, useContext } from 'react';
import { useGSAP, prefersReducedMotion } from '../utils/motion';

/**
 * `useGsap(callback, { scope, deps })` — thin wrapper around @gsap/react's useGSAP.
 * Everything created inside the callback (tweens, timelines, ScrollTriggers, SplitTexts)
 * is recorded in a gsap.context and reverted automatically on unmount.
 * The callback receives `{ reduced }` so each animation can opt out for reduced-motion users.
 */
export function useGsap(callback, { scope, deps = [] } = {}) {
  return useGSAP(
    (context, contextSafe) => callback({ reduced: prefersReducedMotion(), context, contextSafe }),
    { scope, dependencies: deps, revertOnUpdate: true },
  );
}

/** App-wide "intro finished" flag so entrance animations wait for the preloader. */
export const ReadyContext = createContext(false);
export const useReady = () => useContext(ReadyContext);
