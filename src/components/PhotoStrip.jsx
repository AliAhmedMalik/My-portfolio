import { useRef } from 'react';
import { gsap, useGSAP } from '../utils/motion';
import { useScroll } from '../hooks/useLenis';
import Photo from './Photo';

/**
 * A row of photos. On larger screens the page holds still while the row moves sideways
 * with the scroll. On phones, short windows and for reduced motion it is a normal
 * sideways-scrolling row.
 */
export default function PhotoStrip({ images, label }) {
  const root = useRef(null);
  const track = useRef(null);
  const pin = useRef(null);
  const { scrollTo } = useScroll();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(min-width: 768px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)', () => {
        const overflow = () => Math.max(0, track.current.scrollWidth - root.current.clientWidth);
        const entry = root.current.closest('[data-strip-entry]') ?? root.current;
        root.current.style.overflow = 'hidden';
        const tween = gsap.to(track.current, {
          x: () => -overflow(),
          ease: 'none',
          scrollTrigger: {
            trigger: entry,
            start: 'top 64px', // just under the menu bar
            end: () => `+=${overflow() * 1.2}`,
            pin: true,
            scrub: 0.5,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            // measured before the triggers further down, which the pin pushes along
            refreshPriority: 1,
          },
        });
        pin.current = tween.scrollTrigger;
        return () => {
          pin.current = null;
          root.current?.style.removeProperty('overflow');
        };
      });
    },
    { scope: root },
  );

  // keyboard users can tab to a photo that is still off to the side: bring it into view
  const onFocus = (e) => {
    if (e.target.closest('dialog') || !e.target.matches(':focus-visible')) return;
    const st = pin.current;
    if (!st) {
      e.target.scrollIntoView({ block: 'nearest', inline: 'center' });
      return;
    }
    root.current.scrollLeft = 0;
    const overflow = Math.max(1, track.current.scrollWidth - root.current.clientWidth);
    const progress = Math.min(1, e.target.closest('figure').offsetLeft / overflow);
    scrollTo(st.start + progress * (st.end - st.start), { duration: 0.6 });
  };

  return (
    <div ref={root} role="group" aria-label={label} onFocus={onFocus} className="mt-6 overflow-x-auto pb-2">
      <div ref={track} className="relative flex w-max gap-4">
        {images.map((img) => (
          <Photo
            key={img.src}
            {...img}
            lazy={false}
            className="w-min shrink-0"
            imgClassName="h-64 w-auto max-w-none md:h-[min(24rem,48vh)]"
          />
        ))}
      </div>
    </div>
  );
}
