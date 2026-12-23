import { useRef } from 'react';
import { experience, experienceTypes } from '../data/journey';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../utils/motion';
import { useReveal } from '../hooks/useReveal';
import Deal from '../components/Deal';
import MediaGrid from '../components/MediaGrid';
import PhotoStrip from '../components/PhotoStrip';
import SectionTitle from '../components/SectionTitle';

export default function Experience({ filter, onFilter }) {
  const root = useRef(null);
  useReveal(root);

  const shown = experience.filter((x) => filter === 'all' || x.type === filter);
  const count = (id) => (id === 'all' ? experience.length : experience.filter((x) => x.type === id).length);

  // entries fade in as they arrive; runs again whenever the filter changes
  useGSAP(
    () => {
      if (!prefersReducedMotion()) {
        gsap.utils.toArray('[data-entry]', root.current).forEach((el) => {
          gsap.from(el, {
            y: 18,
            opacity: 0,
            duration: 0.6,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          });
        });
      }
      ScrollTrigger.refresh();
    },
    { scope: root, dependencies: [filter], revertOnUpdate: true },
  );

  return (
    <section id="experience" ref={root} aria-labelledby="experience-title" className="border-t border-line bg-white section-y">
      <div className="container-page">
        <SectionTitle
          id="experience-title"
          eyebrow="Experience & volunteering"
          title="What I have done"
          intro="Work in Antwerp, volunteering, an organisation I started, and some buying and selling of my own."
        />

        <div role="group" aria-label="Filter experience" className="mb-8 flex flex-wrap gap-2">
          {experienceTypes.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={filter === t.id}
              onClick={() => onFilter(t.id)}
              className={`rounded-full border px-4 py-1.5 transition-colors ${
                filter === t.id ? 'border-accent bg-accent text-paper' : 'border-line bg-white hover:border-ink/40'
              }`}
            >
              {t.label} <span className="ml-1 text-sm opacity-70">{count(t.id)}</span>
            </button>
          ))}
        </div>

        <ul className="divide-y divide-line border-y border-line">
          {shown.map((x) => (
            <li key={x.id} id={`exp-${x.id}`}>
              {/* the photo strip pins this inner block, never the <li>, so React can add and remove entries safely */}
              <div
                data-entry={x.gallery !== 'strip' || undefined}
                data-strip-entry={x.gallery === 'strip' || undefined}
                className="grid gap-3 py-8 md:grid-cols-[11rem_1fr] md:gap-10"
              >
                <p className="text-sm font-semibold text-accent md:pt-1.5">{x.dates}</p>
                <div className="min-w-0">
                  <h3 tabIndex={-1} className="text-xl outline-none md:text-2xl">{x.title}</h3>
                  <p className="mt-1 text-muted">{x.role}</p>
                  <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-5 marker:text-accent">
                    {x.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                  {x.deal && <Deal {...x.deal} />}
                  {x.images && x.gallery !== 'strip' && <MediaGrid images={x.images} />}
                  {x.gallery === 'strip' && <PhotoStrip images={x.images} label={`Photos from ${x.title}`} />}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
