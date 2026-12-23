import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';
import { places } from '../data/places';
import { mapSize, land, countries } from '../data/mapPaths';

const home = places[0];
const routes = places.slice(1).map((p) => {
  const bend = (home.y - p.y) * 0.28;
  return {
    id: p.id,
    d: `M${home.x},${home.y} Q${(home.x + p.x) / 2 - bend},${(home.y + p.y) / 2} ${p.x},${p.y}`,
  };
});

/** Interactive map: pick a city to see what happened there. */
export default function PlacesMap({ onShow }) {
  const root = useRef(null);
  const [active, setActive] = useState(home.id);
  const place = places.find((p) => p.id === active);

  // the routes draw themselves outwards from Kigali
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 65%', once: true } });
      tl.from('[data-route]', { strokeDashoffset: 1, duration: 1.4, stagger: 0.3, ease: 'power2.inOut' }).from(
        '[data-pin]',
        { scale: 0, transformOrigin: '50% 50%', duration: 0.5, stagger: 0.25, ease: 'back.out(2.5)' },
        0.1,
      );
    },
    { scope: root },
  );

  const { contextSafe } = useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-panel] > *', { y: 10, opacity: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out' });
      gsap.fromTo(
        '[data-pulse]',
        { attr: { r: 9 }, opacity: 0.5 },
        { attr: { r: 30 }, opacity: 0, duration: 1.6, repeat: 2, ease: 'power1.out' },
      );
    },
    { scope: root, dependencies: [active], revertOnUpdate: true },
  );
  const choose = contextSafe((id) => setActive(id));

  return (
    <div ref={root} className="grid gap-8 md:grid-cols-[1.15fr_1fr] md:items-center md:gap-14">
      <div className="overflow-hidden rounded-lg border border-line bg-paper">
        <svg viewBox={`0 0 ${mapSize} ${mapSize}`} aria-hidden="true" className="block w-full">
          <path d={land} fill="#e6e2d7" stroke="#e6e2d7" strokeWidth="2" strokeLinejoin="round" />
          {places.map((p) => (
            <path
              key={p.id}
              d={countries[p.id]}
              onClick={() => choose(p.id)}
              strokeWidth="1.5"
              className={`cursor-pointer stroke-paper transition-[fill] duration-500 ${
                p.id === active ? 'fill-accent' : 'fill-[#a9bfb3] hover:fill-[#7fa390]'
              }`}
            />
          ))}
          {routes.map((r) => (
            <path
              key={r.id}
              data-route
              d={r.d}
              pathLength="1"
              strokeDasharray="1"
              fill="none"
              stroke="#1c1c1a"
              strokeWidth="2"
              strokeLinecap="round"
              className="pointer-events-none"
            />
          ))}
          <circle data-pulse cx={place.x} cy={place.y} r="9" fill="#e3b23c" opacity="0" />
          {places.map((p) => (
            <g key={p.id} onClick={() => choose(p.id)} className="cursor-pointer">
              <circle cx={p.x} cy={p.y} r="28" fill="transparent" />
              <circle
                data-pin
                cx={p.x}
                cy={p.y}
                r="8"
                strokeWidth="3"
                className={`stroke-ink transition-[fill] ${p.id === active ? 'fill-[#e3b23c]' : 'fill-paper'}`}
              />
              <text
                x={p.x + 18}
                y={p.y + 7}
                paintOrder="stroke"
                strokeWidth="6"
                className="fill-ink stroke-paper text-[22px] font-semibold"
              >
                {p.city}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div>
        <div role="group" aria-label="Choose a city" className="flex flex-wrap gap-2">
          {places.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === active}
              onClick={() => choose(p.id)}
              className={`rounded-full border px-4 py-1.5 transition-colors ${
                p.id === active ? 'border-accent bg-accent text-paper' : 'border-line bg-white hover:border-ink/40'
              }`}
            >
              {p.city}
            </button>
          ))}
        </div>
        <div data-panel aria-live="polite" className="mt-6 md:min-h-72">
          <h3 className="text-2xl">
            {place.city}, {place.country}
          </h3>
          <p className="mt-2 text-muted">{place.text}</p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {place.items.map((it) => (
              <li key={it.label}>
                {it.id ? (
                  <button
                    type="button"
                    onClick={() => onShow(it.id)}
                    className="group flex w-full items-center justify-between gap-4 py-2.5 text-left hover:text-accent"
                  >
                    {it.label}
                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-accent transition-transform group-hover:translate-x-1"
                    />
                  </button>
                ) : (
                  <span className="block py-2.5">{it.label}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
