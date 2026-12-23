import { useRef } from 'react';
import { skills } from '../data/skills';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Skills() {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="skills" ref={root} aria-labelledby="skills-title" className="border-t border-line bg-white section-y">
      <div className="container-page">
        <SectionTitle
          id="skills-title"
          eyebrow="Skills"
          title="What I am learning and practising"
          intro="Areas of procurement and supply chain management I focus on through my studies."
        />
        <ul className="flex flex-wrap gap-3" data-reveal>
          {skills.map((s) => (
            <li key={s} className="rounded-full border border-line bg-paper px-4 py-2">
              {s}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
