import { useEffect, useRef, useState } from 'react';
import { gsap, hasFinePointer, prefersReducedMotion } from '../utils/motion';

/**
 * Desktop-only cursor: a small dot plus a trailing ring.
 * Elements opt into states with attributes:
 *   data-cursor-label="View"  → ring grows into a filled disc with that label
 *   data-cursor="hide"        → cursor hides (e.g. over text inputs)
 *   a, button, [data-cursor]  → ring grows, dot shrinks ("link" state)
 */
export default function CustomCursor() {
  const [enabled] = useState(() => hasFinePointer());
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const labelRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const root = document.documentElement;
    root.classList.add('has-custom-cursor');
    const reduced = prefersReducedMotion();
    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;

    gsap.set([dot, ring], { xPercent: -50, yPercent: -50, opacity: 0 });
    const dx = gsap.quickTo(dot, 'x', { duration: reduced ? 0 : 0.12, ease: 'power3.out' });
    const dy = gsap.quickTo(dot, 'y', { duration: reduced ? 0 : 0.12, ease: 'power3.out' });
    const rx = gsap.quickTo(ring, 'x', { duration: reduced ? 0 : 0.55, ease: 'power3.out' });
    const ry = gsap.quickTo(ring, 'y', { duration: reduced ? 0 : 0.55, ease: 'power3.out' });

    let state = 'default';
    let visible = false;

    const setState = (next, text = '') => {
      if (next === state && label.textContent === text) return;
      state = next;
      const base = { duration: 0.5, ease: 'expo.out', overwrite: 'auto' };
      if (next === 'label') {
        label.textContent = text;
        gsap.set(ring, { mixBlendMode: 'normal' });
        gsap.to(ring, { ...base, width: 96, height: 96, backgroundColor: '#ff5a1f', borderColor: '#ff5a1f' });
        gsap.to(label, { ...base, opacity: 1, scale: 1 });
        gsap.to(dot, { ...base, scale: 0 });
      } else if (next === 'link') {
        gsap.set(ring, { mixBlendMode: 'difference' });
        gsap.to(ring, { ...base, width: 64, height: 64, backgroundColor: 'rgba(236,233,226,0.08)', borderColor: 'rgba(236,233,226,0.9)' });
        gsap.to(label, { ...base, opacity: 0, scale: 0.6 });
        gsap.to(dot, { ...base, scale: 0.5 });
      } else if (next === 'hide') {
        gsap.to([ring, dot], { ...base, scale: 0 });
      } else {
        gsap.set(ring, { mixBlendMode: 'difference' });
        gsap.to(ring, { ...base, width: 36, height: 36, scale: 1, backgroundColor: 'rgba(236,233,226,0)', borderColor: 'rgba(236,233,226,0.55)' });
        gsap.to(label, { ...base, opacity: 0, scale: 0.6 });
        gsap.to(dot, { ...base, scale: 1 });
      }
      if (next !== 'hide') gsap.to([ring], { scale: 1, duration: 0.4 });
    };

    const move = (e) => {
      if (!visible) {
        visible = true;
        gsap.set([dot, ring], { x: e.clientX, y: e.clientY });
        gsap.to([dot, ring], { opacity: 1, duration: 0.3 });
      }
      dx(e.clientX);
      dy(e.clientY);
      rx(e.clientX);
      ry(e.clientY);
    };

    const over = (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const labelled = target?.closest('[data-cursor-label]');
      if (labelled) return setState('label', labelled.getAttribute('data-cursor-label'));
      if (target?.closest('[data-cursor="hide"], input, textarea')) return setState('hide');
      if (target?.closest('a, button, [role="button"], [data-cursor], label[for], summary')) return setState('link');
      return setState('default');
    };

    const down = () => gsap.to(ring, { scale: 0.82, duration: 0.25 });
    const up = () => gsap.to(ring, { scale: 1, duration: 0.4 });
    const leave = () => {
      visible = false;
      gsap.to([dot, ring], { opacity: 0, duration: 0.3 });
    };

    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', over);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', leave);

    return () => {
      root.classList.remove('has-custom-cursor');
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
      gsap.killTweensOf([dot, ring, label]);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[300]">
      <div
        ref={ringRef}
        className="fixed left-0 top-0 grid h-9 w-9 place-items-center rounded-full border border-bone/55 mix-blend-difference"
      >
        <span ref={labelRef} className="label scale-50 text-[0.625rem] font-medium text-ink opacity-0" />
      </div>
      <div ref={dotRef} className="fixed left-0 top-0 h-1.5 w-1.5 rounded-full bg-bone mix-blend-difference" />
    </div>
  );
}
