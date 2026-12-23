import { useRef } from 'react';
import { experience } from '../data/journey';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Experience() {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="experience" ref={root} aria-labelledby="experience-title" className="border-t border-line bg-white section-y">
      <div className="container-page">
        <SectionTitle
          id="experience-title"
          eyebrow="Experience & volunteering"
          title="What I have done"
          intro="Volunteering, an organisation I started, and a small business experiment."
        />
        <ul className="divide-y divide-line border-y border-line">
          {experience.map((x) => (
            <li key={x.title} data-reveal className="grid gap-3 py-8 md:grid-cols-[11rem_1fr] md:gap-10">
              <p className="text-sm font-semibold text-accent md:pt-1.5">{x.dates}</p>
              <div>
                <h3 className="text-xl md:text-2xl">{x.title}</h3>
                <p className="mt-1 text-muted">{x.role}</p>
                <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-5 marker:text-accent">
                  {x.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
                {x.images && (
                  <div className="mt-5 flex flex-wrap gap-4">
                    {x.images.map((img) => (
                      <img
                        key={img.alt}
                        src={img.src}
                        alt={img.alt}
                        loading="lazy"
                        className="h-48 w-auto max-w-full rounded-md border border-line object-cover md:h-56"
                      />
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
