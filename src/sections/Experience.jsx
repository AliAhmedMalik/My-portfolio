import { useRef } from 'react';
import { experience } from '../data/journey';
import { useReveal } from '../hooks/useReveal';
import Deal from '../components/Deal';
import MediaGrid from '../components/MediaGrid';
import PhotoStrip from '../components/PhotoStrip';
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
          intro="Work in Antwerp, volunteering, an organisation I started, and some buying and selling of my own."
        />
        <ul className="divide-y divide-line border-y border-line">
          {experience.map((x) => (
            <li key={x.title} data-reveal={x.gallery !== 'strip' || undefined} data-strip-entry={x.gallery === 'strip' || undefined} className="grid gap-3 py-8 md:grid-cols-[11rem_1fr] md:gap-10">
              <p className="text-sm font-semibold text-accent md:pt-1.5">{x.dates}</p>
              <div className="min-w-0">
                <h3 className="text-xl md:text-2xl">{x.title}</h3>
                <p className="mt-1 text-muted">{x.role}</p>
                <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-5 marker:text-accent">
                  {x.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
                {x.deal && <Deal {...x.deal} />}
                {(x.video || x.images) && x.gallery !== 'strip' && <MediaGrid video={x.video} images={x.images} />}
                {x.gallery === 'strip' && <PhotoStrip images={x.images} label={`Photos from ${x.title}`} />}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
