import { useRef } from 'react';
import { goals } from '../data/goals';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Goals() {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="goals" ref={root} aria-labelledby="goals-title" className="border-t border-line bg-white section-y">
      <div className="container-page">
        <SectionTitle id="goals-title" eyebrow="Looking ahead" title="What I aim to achieve" />
        <ol className="grid gap-8 md:grid-cols-3">
          {goals.map((g, i) => (
            <li key={g.title} data-reveal>
              <span className="font-serif text-2xl text-accent">{i + 1}.</span>
              <h3 className="mt-2 text-xl">{g.title}</h3>
              <p className="mt-2 text-muted">{g.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
