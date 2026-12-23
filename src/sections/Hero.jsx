import { useRef } from 'react';
import { MapPin, GraduationCap } from 'lucide-react';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';
import { profile, fullName } from '../data/profile';
import { useScroll } from '../hooks/useLenis';

export default function Hero() {
  const root = useRef(null);
  const { scrollTo } = useScroll();

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-hero]', { y: 18, autoAlpha: 0, duration: 0.8, stagger: 0.08, ease: 'power2.out' });
    },
    { scope: root },
  );

  return (
    <section id="top" ref={root} aria-labelledby="hero-title" className="container-page pb-16 pt-32 md:pb-24 md:pt-40">
      <div className="grid items-center gap-12 md:grid-cols-[1fr_auto] md:gap-16">
        <div>
          <p data-hero className="eyebrow">
            Personal &amp; academic portfolio
          </p>
          <h1 data-hero id="hero-title" className="mt-4 text-5xl md:text-6xl">
            {fullName}
          </h1>
          <p data-hero className="mt-5 max-w-xl text-xl text-ink/85 md:text-2xl md:leading-snug">
            {profile.title} at the {profile.school}.
          </p>
          <p data-hero className="mt-2 text-muted">
            {profile.degreeFocus}
          </p>
          <p data-hero className="mt-5 max-w-xl text-muted">
            {profile.intro}
          </p>
          <ul data-hero className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[0.95rem] text-muted">
            <li className="flex items-center gap-2">
              <MapPin size={16} aria-hidden="true" /> {profile.location}
            </li>
            <li className="flex items-center gap-2">
              <GraduationCap size={16} aria-hidden="true" /> Class of {profile.classOf}
            </li>
          </ul>
          <div data-hero className="mt-9 flex flex-wrap gap-3">
            <a
              href="#about"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('#about', { offset: -64 });
              }}
              className="rounded-md bg-accent px-5 py-2.5 font-medium text-paper transition-opacity hover:opacity-90"
            >
              About me
            </a>
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('#contact', { offset: -64 });
              }}
              className="rounded-md border border-line bg-white px-5 py-2.5 font-medium transition-colors hover:border-ink/40"
            >
              Get in touch
            </a>
          </div>
        </div>

        <img
          data-hero
          src={profile.portrait.src}
          alt={profile.portrait.alt}
          width="591"
          height="709"
          className="mx-auto w-52 rounded-lg border border-line object-cover md:w-64"
        />
      </div>
    </section>
  );
}
