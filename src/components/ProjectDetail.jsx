import { useEffect, useRef } from 'react';
import { ArrowUpRight, ArrowRight, X } from 'lucide-react';
import { gsap, SplitText, useGSAP, prefersReducedMotion } from '../utils/motion';
import { useScroll } from '../hooks/useLenis';
import { projects } from '../data/projects';
import ProjectArtwork from './ProjectArtwork';
import MagneticButton from './MagneticButton';

/**
 * Full-screen project presentation. Slides up over the page (clip-path wipe), pauses Lenis,
 * traps Escape, returns focus to the card that opened it.
 */
export default function ProjectDetail({ project, onClose, onNavigate }) {
  const root = useRef(null);
  const panel = useRef(null);
  const closeBtn = useRef(null);
  const closing = useRef(false);
  const { stop, start } = useScroll();
  const reduced = prefersReducedMotion();

  const idx = projects.findIndex((p) => p.slug === project.slug);
  const next = projects[(idx + 1) % projects.length];

  // lock page scroll while open
  useEffect(() => {
    stop();
    document.body.style.overflow = 'hidden';
    return () => {
      start();
      document.body.style.overflow = '';
    };
  }, [stop, start]);

  // enter animation (re-runs when switching to the next project)
  useGSAP(
    () => {
      panel.current.scrollTop = 0;
      closeBtn.current?.focus({ preventScroll: true });
      if (reduced) return;
      const split = SplitText.create('.pd-title', { type: 'chars', mask: 'chars' });
      gsap
        .timeline()
        .fromTo(root.current, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.inOut' })
        .from(split.chars, { yPercent: 115, duration: 1.1, stagger: 0.02, ease: 'expo.out' }, '-=0.35')
        .from('.pd-fade', { autoAlpha: 0, y: 24, duration: 0.9, stagger: 0.06 }, '-=0.9')
        .fromTo('.pd-media', { clipPath: 'inset(20% 10% 20% 10%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, '-=1')
        .from('.pd-media-inner', { scale: 1.25, duration: 1.6, ease: 'expo.out' }, '<');
    },
    { scope: root, dependencies: [project.slug], revertOnUpdate: true },
  );

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (reduced) return onClose();
    gsap.to(root.current, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'expo.inOut', onComplete: onClose });
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      // simple focus trap
      if (e.key === 'Tab') {
        const f = root.current.querySelectorAll('a[href], button:not([disabled])');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const meta = [
    ['Category', project.category],
    ['Year', project.year],
    ['Role', project.role],
    ['Stack', project.tech.join(', ')],
  ];

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pd-title"
      className="fixed inset-0 z-[120] bg-ink text-bone"
    >
      <div ref={panel} data-lenis-prevent className="h-full overflow-y-auto overscroll-contain">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-ink/85 py-4 backdrop-blur-md container-x">
          <span className="label text-mute">
            Project ({project.no}/{String(projects.length).padStart(2, '0')})
          </span>
          <MagneticButton
            ref={closeBtn}
            onClick={close}
            className="items-center gap-3 rounded-full border border-bone/30 py-2 pl-4 pr-2 text-sm"
            aria-label="Close project"
          >
            <span data-magnetic-inner className="flex items-center gap-3">
              Close
              <span className="grid h-7 w-7 place-items-center rounded-full bg-bone text-ink">
                <X size={14} />
              </span>
            </span>
          </MagneticButton>
        </div>

        {/* keyed so SplitText's revert never writes the previous title back into a reused node */}
        <div key={project.slug} className="container-x pb-24 pt-10 md:pt-16">
          {project.placeholder && (
            <p className="pd-fade label mb-6 w-fit rounded-full bg-accent px-3 py-1 text-ink">Placeholder project</p>
          )}
          <h2 id="pd-title" className="pd-title display text-[clamp(3.5rem,13vw,13rem)]">
            {project.title}
          </h2>

          <dl className="mt-10 grid grid-cols-2 gap-6 border-t hairline pt-6 md:grid-cols-4">
            {meta.map(([k, v]) => (
              <div key={k} className="pd-fade">
                <dt className="label text-mute">{k}</dt>
                <dd className="mt-2">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="pd-media mt-12 aspect-[16/9] overflow-hidden bg-ink-3 md:mt-16">
            <div className="pd-media-inner h-full w-full">
              {project.image ? (
                <img src={project.image} alt={`${project.title} — preview`} className="h-full w-full object-cover" />
              ) : (
                <ProjectArtwork project={project} />
              )}
            </div>
          </div>

          <div className="mt-14 grid gap-10 md:mt-20 md:grid-cols-12">
            <p className="pd-fade label text-mute md:col-span-3">(Overview)</p>
            <div className="flex flex-col gap-6 md:col-span-7">
              <p className="pd-fade text-[clamp(1.35rem,2.2vw,2rem)] leading-snug">{project.description}</p>
              {project.body.map((para, i) => (
                <p key={i} className="pd-fade max-w-[60ch] text-lg leading-relaxed text-bone/70">
                  {para}
                </p>
              ))}
              {project.links.length > 0 && (
                <div className="pd-fade mt-4 flex flex-wrap gap-3">
                  {project.links.map((l) => (
                    <MagneticButton
                      key={l.url}
                      as="a"
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group items-center gap-2 rounded-full bg-bone px-6 py-3 font-medium text-ink"
                    >
                      <span data-magnetic-inner className="flex items-center gap-2">
                        {l.label}
                        <ArrowUpRight size={16} className="transition-transform duration-500 group-hover:rotate-45" />
                      </span>
                    </MagneticButton>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* next project */}
          <button
            type="button"
            onClick={() => onNavigate(next)}
            data-cursor-label="Next"
            className="group mt-24 block w-full border-t hairline pt-8 text-left md:mt-32"
          >
            <span className="label text-mute">Next project — ({next.no})</span>
            <span className="display mt-4 flex items-center justify-between gap-6 text-[clamp(2.75rem,9vw,9rem)] transition-colors duration-500 group-hover:text-accent">
              {next.title}
              <ArrowRight className="h-[0.6em] w-[0.6em] shrink-0 transition-transform duration-700 group-hover:translate-x-4" strokeWidth={1.25} />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
