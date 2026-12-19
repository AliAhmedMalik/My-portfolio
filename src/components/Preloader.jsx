import { useRef } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';
import { profile } from '../data/profile';

const WORDS = ['Design', 'Motion', 'Code'];

/** Resolves once web fonts and the window `load` event are done (capped at 4s). */
const assetsReady = () =>
  Promise.race([
    Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise((r) => window.addEventListener('load', r, { once: true })),
    ]),
    new Promise((r) => setTimeout(r, 4000)),
  ]);

/**
 * Cinematic intro: monogram reveal, 0→100 counter, progress line, cycling words,
 * then the panel wipes upwards and `onComplete` fires so the hero can enter.
 */
export default function Preloader({ onComplete }) {
  const root = useRef(null);
  const counter = useRef(null);

  useGSAP(
    () => {
      const done = () => onComplete?.();

      if (prefersReducedMotion()) {
        counter.current.textContent = '100';
        assetsReady().then(() => {
          gsap.to(root.current, { autoAlpha: 0, duration: 0.4, onComplete: done });
        });
        return;
      }

      const progress = { v: 0 };
      const render = () => {
        const v = Math.round(progress.v);
        counter.current.textContent = String(v).padStart(3, '0');
        gsap.set('.pl-bar', { scaleX: progress.v / 100 });
      };

      const intro = gsap.timeline();
      intro
        .from('.pl-mono span', { yPercent: 110, duration: 1.1, stagger: 0.08, ease: 'expo.out' })
        .from('.pl-meta', { autoAlpha: 0, y: 12, duration: 0.8, stagger: 0.06 }, 0.2)
        .to(progress, { v: 72, duration: 1.4, ease: 'power2.inOut', onUpdate: render }, 0.1);

      // cycle the three words while loading
      const words = gsap.utils.toArray('.pl-word');
      gsap.set(words, { yPercent: 110 });
      const cycle = gsap.timeline({ repeat: -1 });
      words.forEach((w) => {
        cycle.to(w, { yPercent: 0, duration: 0.45, ease: 'expo.out' }).to(w, { yPercent: -110, duration: 0.45, ease: 'expo.in' }, '+=0.25');
      });

      let exitTl;
      Promise.all([assetsReady(), new Promise((r) => intro.eventCallback('onComplete', r))]).then(() => {
        exitTl = gsap.timeline();
        exitTl
          .to(progress, { v: 100, duration: 0.5, ease: 'power3.out', onUpdate: render })
          .add(() => cycle.pause())
          .to('.pl-mono span, .pl-counter, .pl-wordbox, .pl-meta', {
            yPercent: -110,
            autoAlpha: 0,
            duration: 0.7,
            stagger: 0.04,
            ease: 'expo.in',
          }, '+=0.1')
          .to('.pl-bar', { scaleY: 0, transformOrigin: 'bottom', duration: 0.3 }, '<')
          .add(done, '-=0.15')
          .to(root.current, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.1, ease: 'expo.inOut' }, '-=0.25')
          .set(root.current, { display: 'none' });
      });

      return () => {
        cycle.kill();
        exitTl?.kill();
      };
    },
    { scope: root },
  );

  return (
    <div
      ref={root}
      role="status"
      aria-live="polite"
      aria-label="Loading portfolio"
      className="fixed inset-0 z-[150] flex flex-col justify-between bg-ink text-bone container-x py-6 md:py-8"
      style={{ clipPath: 'inset(0% 0% 0% 0%)' }}
    >
      <div className="flex items-start justify-between">
        <span className="pl-meta label text-mute">{profile.firstName} {profile.lastName} — Portfolio</span>
        <span className="pl-meta label text-mute">©{new Date().getFullYear()}</span>
      </div>

      <div className="flex flex-col items-start gap-6 md:flex-row md:items-end md:justify-between">
        <div className="pl-mono display flex overflow-hidden text-[clamp(7rem,28vw,24rem)] leading-[0.8]">
          {profile.monogram.split('').map((c, i) => (
            <span key={i} className={`inline-block ${i === 1 ? 'text-outline' : ''}`}>
              {c}
            </span>
          ))}
        </div>
        <div className="pl-wordbox relative h-[1.1em] w-[7ch] overflow-hidden text-[clamp(1.5rem,3vw,2.5rem)] font-display font-semibold uppercase [font-stretch:80%] md:mb-6">
          {WORDS.map((w) => (
            <span key={w} className="pl-word absolute left-0 top-0 block">
              {w}
            </span>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-end justify-between">
          <span className="pl-meta label max-w-[22ch] text-mute">
            Designer · Animator · Creative developer
          </span>
          <span className="overflow-hidden">
            <span
              ref={counter}
              className="pl-counter block font-display text-[clamp(3rem,9vw,8rem)] font-extrabold leading-[0.85] tabular-nums [font-stretch:75%]"
            >
              000
            </span>
          </span>
        </div>
        <div className="mt-4 h-px w-full bg-bone/15">
          <div className="pl-bar h-full w-full origin-left scale-x-0 bg-accent" />
        </div>
      </div>
    </div>
  );
}
