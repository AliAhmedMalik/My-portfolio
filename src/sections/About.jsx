import { useRef } from 'react';
import { profile } from '../data/profile';
import { useReveal } from '../hooks/useReveal';
import ScrollReveal from '../components/reactbits/ScrollReveal';
import PlacesMap from '../components/PlacesMap';
import SectionTitle from '../components/SectionTitle';

const [lead, ...rest] = profile.about;

export default function About({ onShow }) {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="about" ref={root} aria-labelledby="about-title" className="border-t border-line bg-white section-y">
      <div className="container-page grid gap-6 md:grid-cols-[1fr_2fr] md:gap-16">
        <SectionTitle id="about-title" eyebrow="About" title="Who I am" />
        <div className="space-y-6 text-lg leading-relaxed">
          <ScrollReveal
            baseRotation={0}
            enableBlur={false}
            baseOpacity={0.18}
            wordAnimationEnd="bottom 65%"
            textClassName="font-serif text-2xl leading-snug md:text-[2rem]"
          >
            {lead}
          </ScrollReveal>
          {rest.map((p) => (
            <p key={p} data-reveal>
              {p}
            </p>
          ))}
        </div>
      </div>
      <div className="container-page mt-16 md:mt-24">
        <h3 className="mb-8 text-2xl md:text-3xl" data-reveal>
          Places that shaped me
        </h3>
        <PlacesMap onShow={onShow} />
      </div>
    </section>
  );
}
