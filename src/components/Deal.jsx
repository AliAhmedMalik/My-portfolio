import { useRef, useState } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';

const euro = (n) => `€${n.toLocaleString('en-GB')}`;

/** A small buy/sell example with a slider: how sales, cost and profit grow with each unit sold. */
export default function Deal({ title, place, text, buy, sell, sold }) {
  const root = useRef(null);
  const intro = useRef(null);
  const [n, setN] = useState(sold);

  // on first view, count up from zero to the full amount
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const state = { n: 0 };
      intro.current = gsap.to(state, {
        n: sold,
        duration: 1.8,
        ease: 'power2.out',
        onUpdate: () => setN(Math.round(state.n)),
        scrollTrigger: { trigger: root.current, start: 'top 75%', once: true },
      });
    },
    { scope: root },
  );

  const change = (e) => {
    intro.current?.kill();
    setN(Number(e.target.value));
  };

  const sales = n * sell;
  const cost = n * buy;

  return (
    <div ref={root} className="mt-6 max-w-3xl rounded-lg border border-line bg-paper p-5 sm:p-6">
      <h4 className="font-serif text-lg font-semibold">{title}</h4>
      <p className="text-sm text-muted">{place}</p>
      <p className="mt-3">{text}</p>

      <dl className="mt-6 grid grid-cols-3 gap-4">
        <Figure label="Sales" value={euro(sales)} />
        <Figure label="Cost of cards" value={euro(cost)} />
        <Figure label="Profit" value={euro(sales - cost)} strong />
      </dl>

      <div aria-hidden="true" className="mt-4 h-3 overflow-hidden rounded-full bg-line">
        <div className="flex h-full origin-left" style={{ transform: `scaleX(${n / sold})` }}>
          <span className="h-full bg-[#e3b23c]" style={{ width: `${(buy / sell) * 100}%` }} />
          <span className="h-full flex-1 bg-accent" />
        </div>
      </div>

      <label className="mt-6 block">
        <span className="flex justify-between text-sm">
          <span className="text-muted">Move the slider to see it build up</span>
          <span className="font-semibold tabular-nums">
            {n} of {sold} cards
          </span>
        </span>
        <input
          type="range"
          min="0"
          max={sold}
          value={n}
          onChange={change}
          aria-valuetext={`${n} cards: ${euro(sales)} in sales, ${euro(sales - cost)} profit`}
          className="mt-2 h-6 w-full cursor-pointer accent-accent"
        />
      </label>
    </div>
  );
}

function Figure({ label, value, strong }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`font-serif text-2xl leading-tight tabular-nums sm:text-4xl ${strong ? 'text-accent' : ''}`}>{value}</dd>
    </div>
  );
}
