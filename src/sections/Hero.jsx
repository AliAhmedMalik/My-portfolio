import { useRef } from 'react';
import { MapPin, GraduationCap } from 'lucide-react';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';
import { profile, fullName } from '../data/profile';
import SplitText from '../components/reactbits/SplitText';
import { useScroll } from '../hooks/useLenis';

export default function Hero() {
  const root = useRef(null);
  const { scrollTo } = useScroll();

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;

      const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
      intro
        .from('[data-hero]', { y: 22, autoAlpha: 0, duration: 0.9, stagger: 0.09 }, 0.25)
        .fromTo(
          '[data-portrait]',
          { clipPath: 'inset(100% 0% 0% 0% round 8px)' },
          { clipPath: 'inset(0% 0% 0% 0% round 8px)', duration: 1.3, ease: 'power4.inOut' },
          0.1,
        )
        .from('[data-portrait] img', { scale: 1.25, duration: 1.6 }, 0.3);

      // on devices with a mouse, the portrait leans slightly towards the pointer
      const mm = gsap.matchMedia();
      mm.add('(hover: hover) and (pointer: fine)', () => {
        const card = root.current.querySelector('[data-portrait]');
        gsap.set(card, { transformPerspective: 700 });
        const rx = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' });
        const ry = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' });
        const move = (e) => {
          rx(gsap.utils.mapRange(0, window.innerHeight, 6, -6, e.clientY));
          ry(gsap.utils.mapRange(0, window.innerWidth, -8, 8, e.clientX));
        };
        const el = root.current;
        el.addEventListener('pointermove', move);
        return () => el.removeEventListener('pointermove', move);
      });

      // the portrait drifts a little slower than the page
      gsap.to('[data-portrait-wrap]', {
        yPercent: 14,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
      });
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
          <h1 id="hero-title" aria-label={fullName} className="mt-4 text-5xl md:text-7xl">
            <SplitText
              tag="span"
              text={fullName}
              trigger="load"
              textAlign="left"
              delay={45}
              duration={1}
              className="pb-[0.12em]"
            />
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

        <div data-portrait-wrap className="mx-auto w-52 md:w-64">
          <div data-portrait className="overflow-hidden rounded-lg">
            <img src={profile.portrait.src} alt={profile.portrait.alt} width="270" height="329" className="w-full" />
          </div>
        </div>
      </div>
    </section>
  );
}
