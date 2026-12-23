import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { skillGroups, languages } from '../data/skills';
import { experience } from '../data/journey';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';
import { useReveal } from '../hooks/useReveal';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import SectionTitle from '../components/SectionTitle';
import { useScroll } from '../hooks/useLenis';

export default function Skills({ onShow }) {
  const root = useRef(null);
  const [skill, setSkill] = useState(skillGroups[0].items[0]);
  useReveal(root);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.utils.toArray('[data-pills]', root.current).forEach((list) => {
        gsap.from(list.children, {
          y: 14,
          opacity: 0,
          duration: 0.5,
          stagger: 0.05,
          ease: 'power2.out',
          scrollTrigger: { trigger: list, start: 'top 88%', once: true },
        });
      });
    },
    { scope: root },
  );

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-detail] > *', { y: 10, opacity: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' });
    },
    { scope: root, dependencies: [skill.name], revertOnUpdate: true },
  );

  return (
    <section id="skills" ref={root} aria-labelledby="skills-title" className="section-y">
      <div className="container-page">
        <SectionTitle
          id="skills-title"
          title="Skills and languages"
          intro="Choose a skill to see what it means and where I have used it."
        />
        <div className="md:grid md:grid-cols-[1.3fr_1fr] md:gap-14">
          <div className="space-y-9">
            {skillGroups.map((g) => (
              <div key={g.title}>
                <h3 className="text-lg">{g.title}</h3>
                <ul data-pills className="mt-4 flex flex-wrap gap-2.5">
                  {g.items.map((s) => (
                    <li key={s.name}>
                      <button
                        type="button"
                        aria-pressed={s === skill}
                        onClick={() => setSkill(s)}
                        className={`rounded-full border px-4 py-1.5 transition-colors ${
                          s === skill ? 'border-accent bg-accent text-paper' : 'border-line bg-white hover:border-ink/40'
                        }`}
                      >
                        {s.name}
                      </button>
                    </li>
                  ))}
                </ul>
                {/* on phones the explanation opens right under the group that was tapped */}
                {g.items.includes(skill) && (
                  <div className="mt-5 md:hidden">
                    <SkillDetail skill={skill} onShow={onShow} />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden md:block" data-reveal>
            <SkillDetail skill={skill} onShow={onShow} />
          </div>
        </div>

        <div className="mt-14" data-reveal>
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

function SkillDetail({ skill, onShow }) {
  const { scrollTo } = useScroll();
  const used = skill.usedIn.map((id) => experience.find((x) => x.id === id)).filter(Boolean);

  return (
    <SpotlightCard
      theme="light"
      spotlightColor="#1f5a46"
      intensity={0.4}
      className="!rounded-lg !p-6 md:min-h-72"
      style={{ '--spotlight-card-border': 'var(--color-line)' }}
    >
      <div data-detail aria-live="polite">
        <h3 className="text-xl md:text-2xl">{skill.name}</h3>
        <p className="mt-2 text-muted">{skill.text}</p>
        <p className="mt-4 text-sm font-semibold text-accent">Where I have used it</p>
        {skill.research && (
          <button
            type="button"
            onClick={() => scrollTo('#research', { offset: -64 })}
            className="group mt-1 flex w-full items-center justify-between gap-4 border-b border-line py-2 text-left hover:text-accent"
          >
            Supplier360 Rwanda, my research project
            <ArrowRight
              size={16}
              aria-hidden="true"
              className="shrink-0 text-accent transition-transform group-hover:translate-x-1"
            />
          </button>
        )}
        {used.length > 0 ? (
          <ul className="mt-1 divide-y divide-line">
            {used.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => onShow(x.id)}
                  className="group flex w-full items-center justify-between gap-4 py-2 text-left hover:text-accent"
                >
                  {x.title}
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-accent transition-transform group-hover:translate-x-1"
                  />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 py-2">In my degree at the University of Kigali.</p>
        )}
      </div>
    </SpotlightCard>
  );
}
