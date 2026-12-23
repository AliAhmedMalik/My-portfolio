import { useRef } from 'react';
import { profile } from '../data/profile';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function About() {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="about" ref={root} aria-labelledby="about-title" className="border-t border-line bg-white section-y">
      <div className="container-page grid gap-6 md:grid-cols-[1fr_2fr] md:gap-16">
        <SectionTitle id="about-title" eyebrow="About" title="Who I am" />
        <div className="space-y-5 text-lg leading-relaxed">
          {profile.about.map((p, i) => (
            <p key={i} data-reveal>
              {p}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
