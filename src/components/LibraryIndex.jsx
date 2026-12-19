import { useRef, useState } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';
import { scramble } from '../utils/scramble';
import { library } from '../data/skills';

/**
 * 03 — LIBRARY: a filterable toolkit index. Filtering dims other groups and re-staggers the
 * matching entries; hovering an entry scrambles its label and inverts the row.
 */
export default function LibraryIndex() {
  const root = useRef(null);
  const [filter, setFilter] = useState('all');
  const firstRun = useRef(true);
  const total = library.reduce((n, g) => n + g.items.length, 0);
  let counter = 0;

  useGSAP(
    () => {
      if (firstRun.current || prefersReducedMotion()) {
        firstRun.current = false;
        return;
      }
      const groups = gsap.utils.toArray('.lib-group', root.current);
      groups.forEach((g) => {
        const match = filter === 'all' || g.dataset.group === filter;
        gsap.to(g, { opacity: match ? 1 : 0.14, duration: 0.6, ease: 'power2.out' });
        if (match) {
          gsap.fromTo(
            g.querySelectorAll('.lib-row-inner'),
            { yPercent: 100 },
            { yPercent: 0, duration: 0.8, stagger: 0.04, ease: 'expo.out' },
          );
        }
      });
    },
    { scope: root, dependencies: [filter] },
  );

  const filters = [{ id: 'all', label: 'All', count: total }, ...library.map((g) => ({ id: g.id, label: g.label, count: g.items.length }))];

  return (
    <div ref={root}>
      <div role="group" aria-label="Filter the library" className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={`rounded-full border px-4 py-2 text-sm transition-colors duration-500 ${
              filter === f.id ? 'border-bone bg-bone text-ink' : 'border-bone/25 text-bone/75 hover:border-bone/70 hover:text-bone'
            }`}
          >
            {f.label}
            <sup className="ml-1 font-mono text-[0.6rem] opacity-60">{String(f.count).padStart(2, '0')}</sup>
          </button>
        ))}
      </div>

      <div className="mt-12 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
        {library.map((g) => (
          <div
            key={g.id}
            data-group={g.id}
            className="lib-group"
            aria-hidden={filter !== 'all' && filter !== g.id ? true : undefined}
          >
            <div className="flex items-end justify-between border-b border-bone/20 pb-4">
              <div>
                <span className="mb-3 block font-mono text-2xl text-lime" aria-hidden="true">
                  {g.glyph}
                </span>
                <h4 className="label text-bone">{g.label}</h4>
              </div>
              <span className="label text-mute">{String(g.items.length).padStart(2, '0')}</span>
            </div>
            <ul>
              {g.items.map((item) => {
                counter += 1;
                const code = `L.${String(counter).padStart(2, '0')}`;
                return (
                  <li key={item} className="overflow-hidden border-b border-bone/10">
                    <div
                      tabIndex={0}
                      className="lib-row-inner group relative flex items-center justify-between py-3 outline-offset-[-2px]"
                      onPointerEnter={(e) => scramble(e.currentTarget.querySelector('.lib-name'))}
                      onFocus={(e) => scramble(e.currentTarget.querySelector('.lib-name'))}
                    >
                      <span className="absolute inset-0 origin-bottom scale-y-0 bg-bone transition-transform duration-500 ease-[var(--ease-expo)] group-hover:scale-y-100 group-focus-visible:scale-y-100" />
                      <span className="relative flex items-center gap-4 transition-[padding,color] duration-500 group-hover:pl-3 group-hover:text-ink group-focus-visible:pl-3 group-focus-visible:text-ink">
                        <span className="font-mono text-[0.65rem] opacity-50">{code}</span>
                        <span className="lib-name text-lg font-medium">{item}</span>
                      </span>
                      <span className="relative pr-3 font-mono text-sm text-ink opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true">
                        {g.glyph}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
