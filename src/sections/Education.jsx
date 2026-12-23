import { useRef } from 'react';
import { education } from '../data/journey';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Education() {
  const root = useRef(null);
  useReveal(root);

  // the timeline draws itself, and each dot fills in as the line reaches it
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-line]', {
        scaleY: 0,
        ease: 'none',
        scrollTrigger: { trigger: '[data-timeline]', start: 'top 65%', end: 'bottom 65%', scrub: 0.4 },
      });
      gsap.utils.toArray('[data-dot]', root.current).forEach((dot) => {
        gsap.from(dot, {
          scale: 0.4,
          backgroundColor: '#fbfaf7',
          duration: 0.4,
          ease: 'back.out(3)',
          scrollTrigger: { trigger: dot, start: 'top 65%', toggleActions: 'play none none reverse' },
        });
      });
    },
    { scope: root },
  );
  return (
    <section id="education" ref={root} aria-labelledby="education-title" className="section-y">
      <div className="container-page">
        <SectionTitle id="education-title" eyebrow="Education" title="My academic journey" />
        <div data-timeline className="relative border-l border-line pl-8 md:ml-2">
          <span data-line aria-hidden="true" className="absolute -left-px top-0 h-full w-0.5 origin-top bg-accent" />
          <ol>
          {education.map((e) => (
            <li key={e.title} data-reveal className="relative pb-10 last:pb-0">
              <span
                data-dot
                aria-hidden="true"
                className="absolute -left-[2.375rem] top-1.5 h-3 w-3 rounded-full border-2 border-accent bg-accent"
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
      </div>
    </section>
  );
}
