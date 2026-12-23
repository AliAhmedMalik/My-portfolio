import { useRef } from 'react';
import { journey, experience } from '../data/journey';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Journey() {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="journey" ref={root} aria-labelledby="journey-title" className="section-y">
      <div className="container-page">
        <SectionTitle
          id="journey-title"
          eyebrow="Academic journey"
          title="Where I have studied, and where I am heading"
        />

        <ol className="relative border-l border-line pl-8 md:ml-2">
          {journey.map((step) => (
            <li key={step.title} data-reveal className="relative pb-10 last:pb-0">
              <span
                aria-hidden="true"
                className="absolute -left-[2.35rem] top-1.5 h-3 w-3 rounded-full border-2 border-accent bg-paper"
              />
              <p className="text-sm font-semibold text-accent">{step.status}</p>
              <h3 className="mt-1 text-xl md:text-2xl">{step.title}</h3>
              <p className="mt-1 text-muted">{step.place}</p>
              <p className="mt-3 max-w-2xl">{step.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-16" data-reveal>
          <h3 className="text-xl md:text-2xl">Experience &amp; activities</h3>
          <ul className="mt-5 grid gap-4 md:grid-cols-2">
            {experience.map((e) => (
              <li key={e.title + e.place} className="rounded-lg border border-line bg-white p-6">
                <p className="font-semibold">{e.title}</p>
                <p className="text-muted">{e.place}</p>
                <p className="mt-3">{e.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
