import { useState } from 'react';
import { research } from '../data/research';

const { dimensions, bands } = research;
const COLORS = { delivery: '#e3b23c', quality: '#8fc7ae', compliance: '#f3efe2' };

/** Rate a supplier yourself: three ratings, weighted into one score with the formula Supplier360 uses. */
export default function ScoreDemo() {
  const [ratings, setRatings] = useState(() => Object.fromEntries(dimensions.map((d) => [d.id, d.start])));
  const points = (d) => (ratings[d.id] * 20 * d.weight) / 100;
  const score = dimensions.reduce((sum, d) => sum + points(d), 0);
  const band = bands.find((b) => score >= b.from).label;

  return (
    <div className="grid gap-10 rounded-lg bg-white/6 p-6 sm:p-9 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
      <div>
        <h3 className="text-2xl">Rate a supplier yourself</h3>
        <p className="mt-2 text-paper/75">Choose 1 (very poor) to 5 (excellent) for each question.</p>
        <div className="mt-7 space-y-6">
          {dimensions.map((d) => (
            <fieldset key={d.id} className="grid items-center gap-x-6 gap-y-2.5 sm:grid-cols-[1fr_auto]">
              <legend className="sr-only">
                {d.label}: {d.question}
              </legend>
              <p aria-hidden="true">
                <span className="font-semibold">{d.label}</span>
                <span className="block text-[0.95rem] text-paper/75">{d.question}</span>
              </p>
              <div className="grid grid-cols-5 gap-1.5 sm:flex">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label
                    key={n}
                    className="cursor-pointer rounded-md border border-paper/30 py-2 text-center font-semibold transition-colors hover:border-paper has-checked:border-gold has-checked:bg-gold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-paper sm:w-11"
                  >
                    <input
                      type="radio"
                      name={`rate-${d.id}`}
                      checked={ratings[d.id] === n}
                      onChange={() => setRatings({ ...ratings, [d.id]: n })}
                      className="sr-only"
                    />
                    {n}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </div>

      <div className="flex flex-col justify-center">
        <p aria-live="polite">
          <span className="font-serif text-7xl font-semibold leading-none tabular-nums">{Math.round(score)}</span>
          <span className="ml-3 text-paper/75">out of 100</span>
          <span className="mt-2 block font-serif text-2xl text-gold">{band}</span>
        </p>
        <div aria-hidden="true" className="mt-6 flex h-3 gap-0.5 overflow-hidden rounded-full bg-white/12">
          {dimensions.map((d) => (
            <span key={d.id} className="h-full transition-[width] duration-300" style={{ width: `${points(d)}%`, background: COLORS[d.id] }} />
          ))}
        </div>
        <ul className="mt-4 space-y-1 text-[0.95rem]">
          {dimensions.map((d) => (
            <li key={d.id} className="flex items-center gap-2.5">
              <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: COLORS[d.id] }} />
              {d.label}, {d.weight}% of the score
              <span className="ml-auto tabular-nums">{points(d)} points</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm text-paper/75">
          This is a simplified version. The application rates 17 criteria and shows the records behind each one.
        </p>
      </div>
    </div>
  );
}
