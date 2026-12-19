import { useRef } from 'react';
import { gsap, ScrollTrigger } from '../utils/motion';
import { useGsap } from '../hooks/useGsap';

/**
 * Infinite marquee whose speed and direction react to scroll velocity.
 * Two identical tracks are moved with xPercent so the loop is seamless.
 */
export default function Marquee({ items, className = '', speed = 40 }) {
  const root = useRef(null);

  useGsap(
    ({ reduced }) => {
      if (reduced) return;
      const tracks = gsap.utils.toArray('.mq-track', root.current);
      const loop = gsap.to(tracks, { xPercent: -100, duration: speed, ease: 'none', repeat: -1 });
      let dir = 1;
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => {
          const v = self.getVelocity();
          if (Math.abs(v) > 1) dir = self.direction;
          const boost = 1 + Math.min(Math.abs(v) / 400, 6);
          gsap.to(loop, { timeScale: dir * boost, duration: 0.2, overwrite: true });
          gsap.to(loop, { timeScale: dir, duration: 1.2, delay: 0.25, ease: 'power2.out' });
        },
      });
      gsap.to('.mq-glyph', { rotate: 360, duration: 8, ease: 'none', repeat: -1 });
    },
    { scope: root },
  );

  const content = items.map((item, i) => (
    <span key={i} className="flex items-center">
      <span className={i % 2 ? 'text-outline' : ''}>{item}</span>
      <span className="mq-glyph mx-[0.35em] inline-block text-accent" aria-hidden="true">
        ✳
      </span>
    </span>
  ));

  return (
    <div ref={root} className={`relative flex overflow-hidden whitespace-nowrap ${className}`} aria-label={items.join(', ')} role="img">
      <div className="mq-track flex shrink-0" aria-hidden="true">
        {content}
      </div>
      <div className="mq-track flex shrink-0" aria-hidden="true">
        {content}
      </div>
    </div>
  );
}
