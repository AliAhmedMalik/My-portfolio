import { useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { research } from '../data/research';
import { useReveal } from '../hooks/useReveal';
import ScoreDemo from '../components/ScoreDemo';

export default function Research() {
  const root = useRef(null);
  const [view, setView] = useState(research.views[0]);
  useReveal(root);
  return (
    <section id="research" ref={root} aria-labelledby="research-title" className="bg-forest text-paper section-y [&_:focus-visible]:outline-paper">
      <div className="container-page">
        <header data-reveal>
          <h2 id="research-title" className="text-4xl md:text-6xl">
            {research.name}
          </h2>
          <p className="mt-5 max-w-3xl font-serif text-xl leading-snug text-paper/80 md:text-2xl">{research.title}</p>
        </header>
        <div className="mt-10 grid gap-6 text-lg md:mt-12 md:grid-cols-2 md:gap-14">
          {research.paragraphs.map((p) => (
            <p key={p} data-reveal>
              {p}
            </p>
          ))}
        </div>

        <div className="mt-12 md:mt-16" data-reveal>
          <ScoreDemo />
        </div>

        <figure className="mt-14 md:mt-20" data-reveal>
          <div role="group" aria-label="Choose a screen of the application" className="mb-5 flex flex-wrap gap-2">
            {research.views.map((v) => (
              <button
                key={v.label}
                type="button"
                aria-pressed={v === view}
                onClick={() => setView(v)}
                className={`rounded-full border px-4 py-1.5 transition-colors ${
                  v === view ? 'border-paper bg-paper text-ink' : 'border-paper/35 hover:border-paper'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <img src={view.image} alt={view.alt} width="1400" height="881" loading="lazy" className="h-auto w-full rounded-lg" />
          <figcaption className="mt-3 text-[0.95rem] text-paper/75">{research.caption}</figcaption>
        </figure>

        <div className="mt-10 flex flex-col gap-6 border-t border-paper/25 pt-7 md:flex-row md:items-start md:justify-between md:gap-14" data-reveal>
          <p className="max-w-2xl text-paper/80">{research.status}</p>
          <a
            href={research.code}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit shrink-0 items-center gap-1 rounded-md bg-paper px-5 py-2.5 font-medium text-ink transition-opacity hover:opacity-90"
          >
            Read the code and method <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
