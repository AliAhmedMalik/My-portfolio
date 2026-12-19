import { useRef } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../utils/motion';

/**
 * Live motion demos for the Animator category. Each demo is a small looping GSAP timeline;
 * switching `demo` reverts the previous one (useGSAP revertOnUpdate).
 */
const EASE_PATH = (() => {
  const ease = gsap.parseEase('expo.inOut');
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    pts.push(`${(10 + t * 180).toFixed(1)},${(190 - ease(t) * 180).toFixed(1)}`);
  }
  return `M${pts.join(' L')}`;
})();

const build = {
  orbit: (q) => {
    const tl = gsap.timeline({ repeat: -1 });
    q('.orb').forEach((o, i) => {
      gsap.to(o, { rotate: 360, duration: 3 + i * 1.6, ease: 'none', repeat: -1 });
    });
    tl.to(q('.core'), { scale: 1.25, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: 1 });
    return tl;
  },
  bounce: (q) =>
    gsap
      .timeline({ repeat: -1 })
      .fromTo(q('.ball'), { y: -150 }, { y: 0, duration: 0.55, ease: 'power2.in' })
      .to(q('.ball'), { scaleX: 1.35, scaleY: 0.65, duration: 0.09, transformOrigin: '50% 100%', yoyo: true, repeat: 1 })
      .to(q('.ball'), { y: -150, duration: 0.55, ease: 'power2.out' })
      .fromTo(q('.shadow'), { scale: 0.4, opacity: 0.2 }, { scale: 1, opacity: 0.6, duration: 0.55, ease: 'power2.in' }, 0)
      .to(q('.shadow'), { scale: 0.4, opacity: 0.2, duration: 0.55, ease: 'power2.out' }, 0.73),
  cube: (q) => gsap.timeline({ repeat: -1 }).to(q('.cube'), { rotateX: 360, rotateY: 720, duration: 6, ease: 'none' }),
  kinetic: (q) =>
    gsap
      .timeline({ repeat: -1, repeatDelay: 0.3 })
      .from(q('.k-char'), { yPercent: 120, rotate: 12, duration: 0.8, stagger: 0.05, ease: 'expo.out' })
      .to(q('.k-char'), { scaleY: 1.6, transformOrigin: '50% 100%', duration: 0.35, stagger: 0.04, ease: 'power2.out', yoyo: true, repeat: 1 })
      .to(q('.k-char'), { yPercent: -120, duration: 0.6, stagger: 0.04, ease: 'expo.in' }, '+=0.4'),
  toggle: (q) =>
    gsap
      .timeline({ repeat: -1, repeatDelay: 0.4, yoyo: true })
      .to(q('.knob'), { x: 64, duration: 0.6, ease: 'expo.inOut' })
      .to(q('.track'), { backgroundColor: '#d7ff3a', duration: 0.6, ease: 'expo.inOut' }, 0)
      .fromTo(q('.check'), { strokeDashoffset: 30 }, { strokeDashoffset: 0, duration: 0.4 }, 0.35)
      .to(q('.state'), { yPercent: -100, duration: 0.5, ease: 'expo.inOut' }, 0),
  morph: (q) =>
    gsap
      .timeline({ repeat: -1, yoyo: true, repeatDelay: 0.2 })
      .to(q('.blob'), { borderRadius: '50%', rotate: 180, scale: 0.7, backgroundColor: '#ff5a1f', duration: 1, ease: 'expo.inOut' })
      .to(q('.blob'), { borderRadius: '50% 0% 50% 0%', rotate: 360, scale: 1, backgroundColor: '#d7ff3a', duration: 1, ease: 'expo.inOut' }),
  scroll: (q) =>
    gsap
      .timeline({ repeat: -1, repeatDelay: 0.3 })
      .fromTo(q('.sc-card'), { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.25, ease: 'expo.out' })
      .fromTo(q('.sc-bar'), { scaleY: 0 }, { scaleY: 1, duration: 1.4, ease: 'none' }, 0)
      .to(q('.sc-list'), { y: -60, duration: 1, ease: 'power2.inOut' }, '+=0.2')
      .to(q('.sc-card'), { opacity: 0, duration: 0.3 }),
  path: (q) => {
    const proxy = { t: 0 };
    const ease = gsap.parseEase('expo.inOut');
    const dot = q('.e-dot')[0];
    const bar = q('.e-bar')[0];
    return gsap
      .timeline({ repeat: -1, repeatDelay: 0.6 })
      .fromTo(q('.e-curve'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1, ease: 'power2.inOut' })
      .fromTo(
        proxy,
        { t: 0 },
        {
          t: 1,
          duration: 1.6,
          ease: 'none',
          onUpdate: () => {
            const e = ease(proxy.t);
            dot.setAttribute('cx', 10 + proxy.t * 180);
            dot.setAttribute('cy', 190 - e * 180);
            gsap.set(bar, { scaleX: e });
          },
        },
      );
  },
  story: (q) =>
    gsap
      .timeline({ repeat: -1, repeatDelay: 0.8 })
      .fromTo(q('.horizon'), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: 'expo.inOut' })
      .fromTo(q('.sun'), { yPercent: 160 }, { yPercent: 0, duration: 1.4, ease: 'expo.out' })
      .fromTo(q('.st-text'), { yPercent: 110 }, { yPercent: 0, duration: 0.8, stagger: 0.12, ease: 'expo.out' }, '-=0.8')
      .to(q('.sun, .st-text, .horizon'), { autoAlpha: 0, duration: 0.5 }, '+=1.2'),
};

function DemoMarkup({ demo }) {
  switch (demo) {
    case 'orbit':
      return (
        <div className="relative grid h-full w-full place-items-center">
          <span className="core h-10 w-10 rounded-full bg-lime" />
          {[38, 62, 86].map((s, i) => (
            <div key={s} className="orb absolute rounded-full border border-bone/15" style={{ width: `${s}%`, height: `${s}%` }}>
              <span className={`absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full ${i === 1 ? 'bg-accent' : 'bg-bone'}`} />
            </div>
          ))}
        </div>
      );
    case 'bounce':
      return (
        <div className="relative flex h-full w-full flex-col items-center justify-end pb-[18%]">
          <span className="ball h-14 w-14 rounded-full bg-accent" />
          <span className="shadow mt-2 h-2 w-16 rounded-full bg-bone/40 blur-[2px]" />
        </div>
      );
    case 'cube':
      return (
        <div className="grid h-full w-full place-items-center [perspective:600px]">
          <div className="cube relative h-28 w-28 [transform-style:preserve-3d]">
            {['rotateY(0deg)', 'rotateY(90deg)', 'rotateY(180deg)', 'rotateY(-90deg)', 'rotateX(90deg)', 'rotateX(-90deg)'].map((t, i) => (
              <span
                key={t}
                className={`absolute inset-0 border border-bone/60 ${i === 0 ? 'bg-lime/80' : i === 4 ? 'bg-accent/70' : 'bg-bone/5'}`}
                style={{ transform: `${t} translateZ(56px)` }}
              />
            ))}
          </div>
        </div>
      );
    case 'kinetic':
      return (
        <div className="grid h-full w-full place-items-center overflow-hidden">
          <span className="display flex overflow-hidden text-[clamp(3rem,7vw,6rem)] text-lime">
            {'MOTION'.split('').map((c, i) => (
              <span key={i} className="k-char inline-block">
                {c}
              </span>
            ))}
          </span>
        </div>
      );
    case 'toggle':
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-6">
          <div className="track relative h-14 w-[7.5rem] rounded-full bg-bone/15 p-2">
            <span className="knob grid h-10 w-10 place-items-center rounded-full bg-bone">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="#0b0b0a" strokeWidth="3">
                <path className="check" d="M5 12l5 5 9-10" strokeDasharray="30" strokeDashoffset="30" />
              </svg>
            </span>
          </div>
          <span className="label h-4 overflow-hidden text-bone/70">
            <span className="state flex flex-col">
              <span>Off</span>
              <span className="text-lime">On</span>
            </span>
          </span>
        </div>
      );
    case 'morph':
      return (
        <div className="grid h-full w-full place-items-center">
          <span className="blob h-32 w-32 bg-lime" style={{ borderRadius: '50% 0% 50% 0%' }} />
        </div>
      );
    case 'scroll':
      return (
        <div className="relative flex h-full w-full items-center justify-center gap-6 overflow-hidden">
          <div className="sc-list flex w-1/2 flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className={`sc-card h-14 rounded-lg ${i === 1 ? 'bg-lime' : 'bg-bone/15'}`} />
            ))}
          </div>
          <div className="h-1/2 w-1 rounded-full bg-bone/15">
            <div className="sc-bar h-full w-full origin-top rounded-full bg-accent" />
          </div>
        </div>
      );
    case 'path':
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-[8%]">
          <svg viewBox="0 0 200 200" className="h-[78%] w-auto overflow-visible">
            <path d="M10 10 V190 H190" fill="none" stroke="rgba(236,233,226,.25)" />
            <path className="e-curve" d={EASE_PATH} fill="none" stroke="#d7ff3a" strokeWidth="2" pathLength="1" strokeDasharray="1" />
            <circle className="e-dot" cx="10" cy="190" r="6" fill="#ff5a1f" />
          </svg>
          <div className="h-1 w-3/4 rounded-full bg-bone/15">
            <div className="e-bar h-full w-full origin-left scale-x-0 rounded-full bg-lime" />
          </div>
          <span className="label text-bone/60">ease: expo.inOut</span>
        </div>
      );
    case 'story':
    default:
      return (
        <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden">
          <div className="relative h-24 w-full overflow-hidden">
            <span className="sun absolute bottom-0 left-1/2 h-24 w-24 -translate-x-1/2 rounded-full bg-accent" />
          </div>
          <span className="horizon block h-px w-3/4 bg-bone" />
          <div className="mt-6 flex flex-col items-center">
            {['Once upon', 'a frame…'].map((t) => (
              <span key={t} className="overflow-hidden">
                <span className="st-text display block text-3xl">{t}</span>
              </span>
            ))}
          </div>
        </div>
      );
  }
}

export default function AnimatorStage({ demo }) {
  const root = useRef(null);
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const q = gsap.utils.selector(root);
      (build[demo] ?? build.story)(q);
    },
    { scope: root, dependencies: [demo], revertOnUpdate: true },
  );
  return (
    <div ref={root} className="h-full w-full" aria-hidden="true">
      <DemoMarkup key={demo} demo={demo} />
    </div>
  );
}
