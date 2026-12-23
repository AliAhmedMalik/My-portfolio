import { useRef } from 'react';
import { education } from '../data/journey';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Education() {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="education" ref={root} aria-labelledby="education-title" className="section-y">
      <div className="container-page">
        <SectionTitle id="education-title" eyebrow="Education" title="My academic journey" />
        <ol className="relative border-l border-line pl-8 md:ml-2">
          {education.map((e) => (
            <li key={e.title} data-reveal className="relative pb-10 last:pb-0">
              <span
                aria-hidden="true"
                className="absolute -left-[2.35rem] top-1.5 h-3 w-3 rounded-full border-2 border-accent bg-paper"
              />
              {e.dates && <p className="text-sm font-semibold text-accent">{e.dates}</p>}
              <h3 className="mt-1 text-xl md:text-2xl">{e.title}</h3>
              <p className="mt-1 text-muted">{e.place}</p>
              {e.details.length > 0 && (
                <ul className="mt-3 max-w-3xl space-y-1.5">
                  {e.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
