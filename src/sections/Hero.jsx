import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { gsap, SplitText, hasFinePointer, prefersReducedMotion } from '../utils/motion';
import { useGsap, useReady } from '../hooks/useGsap';
import { useScroll } from '../hooks/useLenis';
import { profile, fullName } from '../data/profile';
import TextPressure from '../components/reactbits/TextPressure';
import StatusIndicator from '../components/StatusIndicator';
import LocalTime from '../components/LocalTime';
import MagneticButton from '../components/MagneticButton';

/** Floating geometric objects (decorative). `data-depth` drives mouse + scroll parallax. */
function FloatingObjects() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* ring */}
      <div data-depth="0.6" className="hero-obj absolute right-[8%] top-[22%] md:right-[14%] md:top-[18%]">
        <div className="hero-float h-[clamp(5rem,12vw,11rem)] w-[clamp(5rem,12vw,11rem)] rounded-full border border-bone/25" />
      </div>
      {/* accent asterisk */}
      <div data-depth="1.2" className="hero-obj absolute right-[30%] top-[14%] hidden md:block">
        <svg className="hero-float spin-slow h-14 w-14 text-accent" viewBox="0 0 100 100" fill="currentColor">
          {[0, 30, 60, 90, 120, 150].map((r) => (
            <rect key={r} x="45" y="2" width="10" height="96" rx="5" transform={`rotate(${r} 50 50)`} />
          ))}
        </svg>
      </div>
      {/* lime pill */}
      <div data-depth="0.9" className="hero-obj absolute left-[52%] top-[52%] hidden lg:block">
        <div className="hero-float h-6 w-16 rotate-[-18deg] rounded-full bg-lime" />
      </div>
      {/* plus */}
      <div data-depth="1.6" className="hero-obj absolute left-[6%] top-[46%] md:left-[44%] md:top-[30%]">
        <svg className="hero-float h-5 w-5 text-bone/60" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.5">
          <path d="M10 0v20M0 10h20" />
        </svg>
      </div>
      {/* square outline */}
      <div data-depth="0.4" className="hero-obj absolute bottom-[38%] right-[6%] hidden md:block">
        <div className="hero-float h-10 w-10 rotate-12 border border-accent/70" />
      </div>
    </div>
  );
}

export default function Hero() {
  const ready = useReady();
  // TextPressure reacts to a mouse; touch devices get a static, heavy wordmark instead
  const [pressure] = useState(() => hasFinePointer() && !prefersReducedMotion());
  const root = useRef(null);
  const bgRef = useRef(null);
  const { scrollTo } = useScroll();

  // interactive background: dotted spotlight follows the pointer (CSS variables, no re-render)
  useEffect(() => {
    const el = root.current;
    const bg = bgRef.current;
    if (!el || !bg || !hasFinePointer()) return undefined;
    const xTo = gsap.quickTo(bg, '--mx', { duration: 0.6, ease: 'power3.out' });
    const yTo = gsap.quickTo(bg, '--my', { duration: 0.6, ease: 'power3.out' });
    const objs = gsap.utils.toArray('.hero-obj', el).map((o) => ({
      x: gsap.quickTo(o, 'x', { duration: 1.2, ease: 'power3.out' }),
      y: gsap.quickTo(o, 'y', { duration: 1.2, ease: 'power3.out' }),
      d: parseFloat(o.dataset.depth),
    }));
    const move = (e) => {
      const r = el.getBoundingClientRect();
      xTo(((e.clientX - r.left) / r.width) * 100);
      yTo(((e.clientY - r.top) / r.height) * 100);
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      objs.forEach((o) => {
        o.x(nx * 60 * o.d);
        o.y(ny * 60 * o.d);
      });
    };
    el.addEventListener('pointermove', move);
    return () => el.removeEventListener('pointermove', move);
  }, []);

  useGsap(
    ({ reduced }) => {
      if (!ready || reduced) return;

      const roles = SplitText.create('.hero-role', { type: 'chars', mask: 'chars' });
      const intro = SplitText.create('.hero-intro', { type: 'lines', mask: 'lines' });

      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.from('.hero-name-inner', { yPercent: 102, duration: 1.6 }, 0)
        .from(roles.chars, { yPercent: 115, duration: 1.2, stagger: 0.022 }, 0.15)
        .from(intro.lines, { yPercent: 105, duration: 1.1, stagger: 0.08 }, 0.5)
        .from('.hero-meta', { autoAlpha: 0, y: 16, duration: 1, stagger: 0.06 }, 0.4)
        .from('.hero-obj > *', { scale: 0, autoAlpha: 0, duration: 1.4, stagger: 0.08, ease: 'back.out(1.6)' }, 0.6)
        .from(bgRef.current, { autoAlpha: 0, duration: 1.6, ease: 'power2.out' }, 0.2);

      // idle floating
      gsap.utils.toArray('.hero-float').forEach((f, i) => {
        gsap.to(f, { y: i % 2 ? 14 : -14, duration: 2.6 + i * 0.4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      });

      // scroll parallax: name drifts slower, content lifts and fades as you leave
      const st = { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('.hero-name', { yPercent: 28, ease: 'none', scrollTrigger: st });
      gsap.to('.hero-top', { yPercent: -40, autoAlpha: 0.15, ease: 'none', scrollTrigger: st });
      gsap.utils.toArray('.hero-obj').forEach((o) => {
        gsap.to(o, { yPercent: -120 * parseFloat(o.dataset.depth), ease: 'none', scrollTrigger: st });
      });
    },
    { scope: root, deps: [ready] },
  );

  return (
    <section
      id="home"
      ref={root}
      aria-label="Introduction"
      className="relative flex min-h-[100svh] flex-col overflow-hidden pt-24 md:pt-28"
    >
      {/* interactive dotted background revealed around the pointer */}
      <div
        ref={bgRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          '--mx': 70,
          '--my': 40,
          backgroundImage: 'radial-gradient(rgba(236,233,226,0.22) 1px, transparent 1.2px)',
          backgroundSize: '22px 22px',
          maskImage:
            'radial-gradient(circle 30vmax at calc(var(--mx) * 1%) calc(var(--my) * 1%), #000 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0.06) 100%)',
          WebkitMaskImage:
            'radial-gradient(circle 30vmax at calc(var(--mx) * 1%) calc(var(--my) * 1%), #000 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0.06) 100%)',
        }}
      />
      <FloatingObjects />

      <div className="hero-top relative container-x flex flex-1 flex-col">
        {/* meta row */}
        <div className="label grid grid-cols-2 gap-y-3 text-bone/70 md:grid-cols-12">
          <span className="hero-meta md:col-span-3">(Portfolio) ©{new Date().getFullYear()}</span>
          <span className="hero-meta text-right md:col-span-4 md:text-left">
            Based in {profile.location.city}, {profile.location.country} — <LocalTime />
          </span>
          <span className="hero-meta col-span-2 md:col-span-5 md:justify-self-end">
            <StatusIndicator />
          </span>
        </div>

        {/* roles + intro */}
        <div className="mt-auto grid gap-10 pb-8 pt-16 md:grid-cols-12 md:items-end md:pb-10">
          <h2
            className="display text-[clamp(2.6rem,7.4vw,7.5rem)] md:col-span-8"
            aria-label={`${profile.roles.join('. ')}. ${profile.headline}`}
          >
            {profile.roles.map((r, i) => (
              <span
                key={r}
                aria-hidden="true"
                className={`hero-role block ${i === 1 ? 'pl-[12%] text-outline' : ''} ${i === 2 ? 'pl-[24%]' : ''}`}
              >
                {r}
                <span className="text-accent">.</span>
              </span>
            ))}
          </h2>

          <div className="flex flex-col gap-6 md:col-span-4 md:pb-2">
            <p className="hero-intro max-w-[34ch] text-[clamp(1.05rem,1.35vw,1.3rem)] leading-snug text-bone/85">
              {profile.intro}
            </p>
            <p className="hero-meta label flex flex-col gap-1 text-bone/60">
              <span className="text-bone">{profile.headline}</span>
              <span>
                Student — {profile.study.degree}, {profile.study.school} ’{profile.study.graduation.slice(2)}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* oversized name — React Bits TextPressure (variable-font pressure on hover) */}
      <div className="hero-name relative container-x">
        <div className="overflow-hidden">
          <div className="hero-name-inner h-[clamp(5rem,21vw,22rem)]">
            {pressure ? (
            <TextPressure
              text={fullName.toUpperCase()}
              fontFamily="Roboto Flex Variable"
              fontUrl=""
              textColor="#ece9e2"
              width
              weight
              italic={false}
              radius={0.45}
              minFontSize={40}
              clickRipple
            />
            ) : (
              <h1
                aria-label={fullName}
                className="flex h-full items-end justify-between font-flex text-[21vw] font-extrabold uppercase leading-[0.8] [font-stretch:60%]"
              >
                {fullName
                  .toUpperCase()
                  .split('')
                  .map((c, i) => (
                    <span key={i} aria-hidden="true" className={c === ' ' ? 'w-[0.15em]' : ''}>
                      {c === ' ' ? '' : c}
                    </span>
                  ))}
              </h1>
            )}
          </div>
        </div>
      </div>

      {/* bottom row */}
      <div className="relative container-x flex items-center justify-between border-t hairline py-4">
        <MagneticButton
          as="a"
          href="#about"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('#about');
          }}
          className="hero-meta label group items-center gap-3 text-bone/80"
          aria-label="Scroll to the about section"
        >
          <span data-magnetic-inner className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-bone/30">
            <ArrowDown size={14} className="transition-transform duration-500 group-hover:translate-y-0.5" />
          </span>
          <span>Scroll to explore</span>
        </MagneticButton>
        <span className="hero-meta label hidden items-center gap-3 text-bone/50 md:flex">
          <span className="relative block h-8 w-px overflow-hidden bg-bone/15">
            <span className="scroll-line absolute inset-0 bg-bone" />
          </span>
          Design · Motion · Code
        </span>
      </div>
    </section>
  );
}
