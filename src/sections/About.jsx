import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { gsap, SplitText } from '../utils/motion';
import { useGsap } from '../hooks/useGsap';
import { profile } from '../data/profile';
import SectionHeading from '../components/SectionHeading';

const RING_TEXT = 'Design • Motion • Code • Kigali • Design • Motion • Code • Kigali • ';

function Portrait() {
  return (
    <figure className="about-portrait relative mx-auto w-full max-w-[26rem]">
      <div className="relative aspect-square">
        {/* rotating circular text */}
        <svg viewBox="0 0 200 200" className="spin-slow absolute -inset-[9%] h-[118%] w-[118%] text-bone/70" aria-hidden="true">
          <defs>
            <path id="ring-path" d="M100,100 m-88,0 a88,88 0 1,1 176,0 a88,88 0 1,1 -176,0" />
          </defs>
          <text className="font-mono text-[8.6px] uppercase" fill="currentColor" letterSpacing="2.2">
            <textPath href="#ring-path">{RING_TEXT}</textPath>
          </text>
        </svg>
        <div className="about-img-mask absolute inset-0 overflow-hidden rounded-full bg-ink-3">
          <img
            src={profile.portrait.src}
            alt={profile.portrait.alt}
            loading="lazy"
            decoding="async"
            width="788"
            height="788"
            className="about-img h-full w-full scale-[1.15] object-cover grayscale transition-[filter] duration-700 hover:grayscale-0"
          />
        </div>
        <span className="absolute -right-2 bottom-[10%] grid h-16 w-16 place-items-center rounded-full bg-accent font-display text-lg font-extrabold text-ink [font-stretch:75%]">
          {profile.monogram}
        </span>
      </div>
      <figcaption className="label mt-10 flex justify-between text-mute">
        <span>Fig. 01 — Portrait</span>
        <span>
          {profile.location.city}, {profile.location.country}
        </span>
      </figcaption>
    </figure>
  );
}

export default function About() {
  const root = useRef(null);
  const pillars = [
    { title: 'What I do', text: profile.about.whatIDo },
    { title: 'Philosophy', text: profile.about.philosophy },
    { title: 'Approach', text: profile.about.approach },
  ];

  useGsap(
    ({ reduced }) => {
      if (reduced) return;

      // statement: words light up one by one as you scroll
      const split = SplitText.create('.about-statement', { type: 'words' });
      gsap.fromTo(
        split.words,
        { opacity: 0.16 },
        {
          opacity: 1,
          stagger: 0.1,
          ease: 'none',
          scrollTrigger: { trigger: '.about-statement', start: 'top 80%', end: 'bottom 45%', scrub: true },
        },
      );

      // portrait: circular clip reveal + inner parallax
      gsap.fromTo(
        '.about-img-mask',
        { clipPath: 'circle(0% at 50% 50%)' },
        {
          clipPath: 'circle(50% at 50% 50%)',
          duration: 1.6,
          ease: 'expo.inOut',
          scrollTrigger: { trigger: '.about-portrait', start: 'top 80%', once: true },
        },
      );
      gsap.fromTo(
        '.about-img',
        { yPercent: -8 },
        { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.about-portrait', start: 'top bottom', end: 'bottom top', scrub: true } },
      );

      // reveal blocks
      gsap.utils.toArray('.about-reveal').forEach((el) => {
        gsap.from(el, {
          y: 40,
          autoAlpha: 0,
          duration: 1.2,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        });
      });
      gsap.from('.about-pillar-line', {
        scaleX: 0,
        transformOrigin: 'left',
        duration: 1.4,
        ease: 'expo.inOut',
        stagger: 0.12,
        scrollTrigger: { trigger: '.about-pillars', start: 'top 85%', once: true },
      });
    },
    { scope: root },
  );

  return (
    <section id="about" ref={root} aria-labelledby="about-title" className="relative section-y container-x">
      <SectionHeading
        id="about-title"
        index="01"
        label="About"
        aside="Who I am"
        title={['Visual', { text: 'Thinker', outline: true }]}
        titleClassName="[&>span:nth-child(2)]:pl-[18%]"
      />

      <p className="about-statement mt-16 max-w-[24ch] text-[clamp(1.75rem,4.2vw,4rem)] font-medium leading-[1.05] tracking-tight md:mt-24 md:ml-[16.66%]">
        {profile.about.statement}
      </p>

      <div className="mt-20 grid gap-16 md:mt-32 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-5 md:pr-8">
          <div className="md:sticky md:top-28">
            <Portrait />
          </div>
        </div>

        <div className="flex flex-col gap-16 md:col-span-6 md:col-start-7 md:gap-24">
          {/* study */}
          <div className="about-reveal">
            <p className="label mb-5 flex items-center gap-3 text-mute">
              <span className="h-px w-8 bg-accent" aria-hidden="true" /> Currently
            </p>
            <h3 className="font-display text-[clamp(1.75rem,3vw,2.75rem)] font-bold uppercase leading-[0.95] [font-stretch:80%]">
              {profile.study.degree}
              <span className="block text-mute">
                {profile.study.school} — Class of {profile.study.graduation}
              </span>
            </h3>
            <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-bone/75">{profile.about.study}</p>
          </div>

          {/* pillars */}
          <div className="about-pillars grid gap-10 sm:grid-cols-3 sm:gap-6">
            {pillars.map((p, i) => (
              <div key={p.title} className="about-reveal">
                <span className="about-pillar-line mb-5 block h-px w-full bg-bone/20" aria-hidden="true" />
                <p className="label mb-4 flex justify-between text-mute">
                  <span>{p.title}</span>
                  <span>0{i + 1}</span>
                </p>
                <p className="leading-relaxed text-bone/80">{p.text}</p>
              </div>
            ))}
          </div>

          {/* personal statement */}
          <blockquote className="about-reveal border-l-2 border-accent pl-6">
            <p className="font-display text-[clamp(1.6rem,2.8vw,2.6rem)] font-semibold uppercase leading-[0.98] [font-stretch:80%]">
              “Motion should explain, not decorate.”
            </p>
            <footer className="label mt-4 text-mute">— Personal statement</footer>
          </blockquote>

          {profile.cv && (
            <a
              href={profile.cv}
              target="_blank"
              rel="noreferrer"
              className="about-reveal roll-host group inline-flex w-fit items-center gap-3 border-b border-bone/30 pb-2 text-lg"
            >
              Download résumé (PDF)
              <ArrowUpRight size={18} className="transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
