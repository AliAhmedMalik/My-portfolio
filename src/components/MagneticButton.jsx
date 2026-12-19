import { useEffect, useRef } from 'react';
import { gsap, hasFinePointer, prefersReducedMotion } from '../utils/motion';

/**
 * Magnetic wrapper. Renders `as` (button by default, or 'a') and pulls itself — and,
 * more strongly, its `[data-magnetic-inner]` child — towards the pointer.
 * Disabled on touch devices and for reduced-motion users.
 */
export default function MagneticButton({
  ref: externalRef, // React 19: refs are plain props on function components
  as: Tag = 'button',
  strength = 0.35,
  innerStrength = 0.55,
  className = '',
  children,
  ...rest
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !hasFinePointer() || prefersReducedMotion()) return undefined;
    const inner = el.querySelector('[data-magnetic-inner]');
    const xTo = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    const ixTo = inner && gsap.quickTo(inner, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    const iyTo = inner && gsap.quickTo(inner, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });

    const move = (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      xTo(dx * strength);
      yTo(dy * strength);
      ixTo?.(dx * innerStrength * 0.4);
      iyTo?.(dy * innerStrength * 0.4);
    };
    const leave = () => {
      xTo(0);
      yTo(0);
      ixTo?.(0);
      iyTo?.(0);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      gsap.killTweensOf([el, inner].filter(Boolean));
    };
  }, [strength, innerStrength]);

  return (
    <Tag
      ref={(node) => {
        ref.current = node;
        if (typeof externalRef === 'function') externalRef(node);
        else if (externalRef) externalRef.current = node;
      }}
      type={Tag === 'button' ? 'button' : undefined}
      className={`inline-flex will-change-transform ${className}`} data-cursor="magnetic" {...rest}>
      {children}
    </Tag>
  );
}
