import { useRef } from 'react';
import { gsap, ScrollTrigger } from '../utils/motion';
import { useGsap } from '../hooks/useGsap';
import { projects } from '../data/projects';
import SectionHeading from '../components/SectionHeading';
import ProjectCard from '../components/ProjectCard';

/**
 * Selected Work.
 * ≥1024px: the section pins and the project track scrolls horizontally (GSAP ScrollTrigger),
 *          each card's image is revealed with a clip-path tied to the horizontal movement.
 * <1024px or reduced motion: a vertical, image-led stack with clip reveals.
 */
export default function Projects({ onOpen }) {
  const root = useRef(null);
  const pin = useRef(null);
  const track = useRef(null);

  useGsap(
    ({ reduced }) => {
      const mm = gsap.matchMedia();

      mm.add({ desktop: '(min-width: 1024px)', reduced: '(prefers-reduced-motion: reduce)' }, (ctx) => {
        const { desktop } = ctx.conditions;
        if (reduced || ctx.conditions.reduced) return;

        if (desktop) {
          const distance = () => track.current.scrollWidth - window.innerWidth;
          const horizontal = gsap.to(track.current, {
            x: () => -distance(),
            ease: 'none',
            scrollTrigger: {
              trigger: pin.current,
              start: 'top top',
              end: () => `+=${distance()}`,
              pin: true,
              scrub: 1,
              invalidateOnRefresh: true,
              anticipatePin: 1,
            },
          });

          // progress bar
          gsap.fromTo(
            '.work-progress',
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: { trigger: pin.current, start: 'top top', end: () => `+=${distance()}`, scrub: true },
            },
          );

          gsap.utils.toArray('.project-card', track.current).forEach((card) => {
            const media = card.querySelector('.project-media');
            const img = card.querySelector('.project-img');
            gsap.fromTo(
              media,
              { clipPath: 'inset(0% 0% 0% 100%)' },
              {
                clipPath: 'inset(0% 0% 0% 0%)',
                ease: 'expo.out',
                duration: 1.4,
                scrollTrigger: { trigger: card, containerAnimation: horizontal, start: 'left 92%', toggleActions: 'play none none reverse' },
              },
            );
            if (img) {
              gsap.fromTo(
                img,
                { xPercent: -6 },
                {
                  xPercent: 6,
                  ease: 'none',
                  scrollTrigger: { trigger: card, containerAnimation: horizontal, start: 'left right', end: 'right left', scrub: true },
                },
              );
            }
          });
        } else {
          gsap.utils.toArray('.project-card', track.current).forEach((card) => {
            gsap.fromTo(
              card.querySelector('.project-media'),
              { clipPath: 'inset(100% 0% 0% 0%)' },
              {
                clipPath: 'inset(0% 0% 0% 0%)',
                duration: 1.4,
                ease: 'expo.inOut',
                scrollTrigger: { trigger: card, start: 'top 85%', once: true },
              },
            );
          });
        }
      });

      // refresh once images load (heights/widths change)
      const imgs = root.current.querySelectorAll('img');
      const refresh = () => ScrollTrigger.refresh();
      imgs.forEach((i) => !i.complete && i.addEventListener('load', refresh, { once: true }));

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="work" ref={root} aria-labelledby="work-title" className="relative">
      <div className="container-x pt-[clamp(6rem,14vw,12rem)]">
        <SectionHeading
          id="work-title"
          index="02"
          label="Selected work"
          aside={`${String(projects.length).padStart(2, '0')} projects`}
          title={['Selected', { text: 'Work', outline: true, className: 'lg:pl-[30%]' }]}
        />
      </div>

      <div ref={pin} className="relative lg:flex lg:h-[100svh] lg:flex-col lg:justify-center lg:overflow-hidden">
        <div
          ref={track}
          className="flex flex-col gap-24 container-x py-20 lg:w-max lg:flex-row lg:items-center lg:gap-[6vw] lg:py-0"
        >
          <div className="max-w-md shrink-0 lg:w-[26vw]">
            <p className="text-[clamp(1.25rem,1.8vw,1.6rem)] leading-snug text-bone/80">
              A selection of websites, identities and motion experiments. Each piece is a study in how structure, type and
              movement work together.
            </p>
            <p className="label mt-6 text-mute">Click a project to open it →</p>
          </div>

          {projects.map((p, i) => (
            <ProjectCard
              key={p.slug}
              project={p}
              onOpen={onOpen}
              className={`lg:w-[min(52vw,calc((100svh-21rem)*1.6))] lg:shrink-0 ${i % 2 ? 'lg:mt-[8vh]' : 'lg:-mt-[6vh]'}`}
            />
          ))}

          <div className="hidden shrink-0 pr-[10vw] lg:block">
            <p className="display text-outline text-[clamp(4rem,9vw,9rem)]">More soon</p>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-8 hidden container-x lg:block" aria-hidden="true">
          <div className="h-px w-full bg-bone/15">
            <div className="work-progress h-full w-full origin-left bg-accent" />
          </div>
        </div>
      </div>
    </section>
  );
}
