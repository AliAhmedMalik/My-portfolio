import { useRef, useState } from 'react';
import { gsap, ScrollTrigger } from '../utils/motion';
import { useGsap } from '../hooks/useGsap';
import { processSteps } from '../data/process';
import SectionHeading from '../components/SectionHeading';

/**
 * Creative process timeline: a sticky counter on the left, steps on the right,
 * and a vertical progress line scrubbed by scroll.
 */
export default function Process() {
  const root = useRef(null);
  const [active, setActive] = useState(0);

  useGsap(
    ({ reduced }) => {
      gsap.utils.toArray('.process-step', root.current).forEach((step, i) => {
        ScrollTrigger.create({
          trigger: step,
          start: 'top 60%',
          end: 'bottom 60%',
          onToggle: (self) => self.isActive && setActive(i),
        });
      });
      if (reduced) return;
      gsap.fromTo(
        '.process-fill',
        { scaleY: 0 },
        { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.process-list', start: 'top 60%', end: 'bottom 60%', scrub: true } },
      );
      gsap.utils.toArray('.process-step', root.current).forEach((step) => {
        gsap.from(step.querySelectorAll('.ps-reveal'), {
          y: 50,
          autoAlpha: 0,
          duration: 1.1,
          stagger: 0.08,
          scrollTrigger: { trigger: step, start: 'top 80%', once: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section id="process" ref={root} aria-labelledby="process-title" className="relative section-y container-x">
      <div className="grid gap-16 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-5">
          <div className="md:sticky md:top-28">
            <SectionHeading
              id="process-title"
              index="04"
              label="Creative process"
              title={['How I', { text: 'Work', outline: true }]}
              titleClassName="!text-[clamp(3.25rem,9vw,9rem)]"
            />
            <p className="mt-8 max-w-[34ch] text-lg leading-snug text-bone/70">
              Five stages that take an idea from a conversation to a living, breathing experience.
            </p>
            <div className="mt-12 hidden items-end gap-4 md:flex" aria-hidden="true">
              <span className="display relative h-[0.86em] overflow-hidden text-[clamp(6rem,12vw,11rem)] text-accent">
                <span
                  className="flex flex-col transition-transform duration-700 ease-[var(--ease-expo)]"
                  style={{ transform: `translateY(-${active * 0.86}em)` }}
                >
                  {processSteps.map((s) => (
                    <span key={s.no} className="block h-[0.86em]">
                      {s.no}
                    </span>
                  ))}
                </span>
              </span>
              <span className="label mb-3 text-mute">/ 0{processSteps.length}</span>
            </div>
          </div>
        </div>

        <ol className="process-list relative md:col-span-6 md:col-start-7">
          <span className="absolute bottom-0 left-[0.4rem] top-0 w-px bg-bone/15" aria-hidden="true">
            <span className="process-fill absolute inset-0 origin-top bg-accent" />
          </span>
          {processSteps.map((s, i) => (
            <li
              key={s.no}
              className={`process-step relative pb-20 pl-12 transition-opacity duration-700 last:pb-0 md:pb-28 ${
                active === i ? 'opacity-100' : 'opacity-35'
              }`}
            >
              <span
                className={`absolute left-0 top-3 h-[0.85rem] w-[0.85rem] rounded-full border-2 transition-colors duration-500 ${
                  active >= i ? 'border-accent bg-accent' : 'border-bone/40 bg-ink'
                }`}
                aria-hidden="true"
              />
              <p className="ps-reveal label text-mute">Step {s.no}</p>
              <h3 className="ps-reveal display mt-3 text-[clamp(3rem,7vw,6.5rem)]">{s.title}</h3>
              <p className="ps-reveal mt-5 text-[clamp(1.15rem,1.6vw,1.45rem)] leading-snug">{s.text}</p>
              <p className="ps-reveal mt-3 max-w-[46ch] text-bone/60">{s.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
