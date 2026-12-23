import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';

/** A small buy/sell example whose numbers count up when it scrolls into view. */
export default function Deal({ title, place, text, buy, sell, stock }) {
  const root = useRef(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 80%', once: true } });
      gsap.utils.toArray('[data-count]', root.current).forEach((el) => {
        tl.from(el, { textContent: 0, snap: { textContent: 1 }, duration: 1.2, ease: 'power2.out' }, 0);
      });
      tl.from('[data-arrow]', { x: -16, autoAlpha: 0, duration: 0.7, ease: 'power3.out' }, 0.3);
    },
    { scope: root },
  );

  return (
    <div ref={root} className="mt-6 max-w-3xl rounded-lg border border-line bg-paper p-6">
      <h4 className="font-serif text-lg font-semibold">{title}</h4>
      <p className="text-sm text-muted">{place}</p>
      <p className="mt-3">{text}</p>
      <dl className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-4">
        <Figure label="Bought for, each" prefix="€" value={buy} />
        <ArrowRight data-arrow size={22} aria-hidden="true" className="mb-1.5 text-accent" />
        <Figure label="Sold for, each" prefix="€" value={sell} />
        <div className="sm:ml-6 sm:border-l sm:border-line sm:pl-6">
          <Figure label="Cards in stock" value={stock} />
        </div>
      </dl>
    </div>
  );
}

function Figure({ label, prefix = '', value }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-serif text-4xl leading-tight tabular-nums">
        {prefix}
        <span data-count>{value}</span>
      </dd>
    </div>
  );
}
