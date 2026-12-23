import { useRef } from 'react';
import { skillGroups, languages } from '../data/skills';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Skills() {
  const root = useRef(null);
  useReveal(root);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.utils.toArray('[data-pills]', root.current).forEach((list) => {
        gsap.from(list.children, {
          y: 14,
          autoAlpha: 0,
          duration: 0.5,
          stagger: 0.05,
          ease: 'power2.out',
          scrollTrigger: { trigger: list, start: 'top 88%', once: true },
        });
      });
    },
    { scope: root },
  );
  return (
    <section id="skills" ref={root} aria-labelledby="skills-title" className="section-y">
      <div className="container-page">
        <SectionTitle id="skills-title" eyebrow="Skills & languages" title="What I know and practise" />
        <div className="grid gap-10 md:grid-cols-2">
          {skillGroups.map((g) => (
            <div key={g.title}>
              <h3 className="text-lg">{g.title}</h3>
              <ul data-pills className="mt-4 flex flex-wrap gap-2.5">
                {g.items.map((s) => (
                  <li key={s} className="rounded-full border border-line bg-white px-4 py-1.5">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12" data-reveal>
          <h3 className="text-lg">Languages</h3>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {languages.map((l) => (
              <div key={l.name} className="rounded-lg border border-line bg-white p-5">
                <dt className="font-semibold">{l.name}</dt>
                <dd className="mt-1 text-sm text-muted">{l.level}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
