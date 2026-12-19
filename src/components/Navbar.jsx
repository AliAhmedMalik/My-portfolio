import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../utils/motion';
import { navLinks } from '../data/navigation';
import { profile } from '../data/profile';
import { socialLinks } from '../data/socialLinks';
import { useScroll } from '../hooks/useLenis';
import { useReady } from '../hooks/useGsap';
import MagneticButton from './MagneticButton';
import RollText from './RollText';
import LocalTime from './LocalTime';

export default function Navbar() {
  const ready = useReady();
  const { scrollTo, stop, start } = useScroll();
  const [active, setActive] = useState('home');
  const [open, setOpen] = useState(false);
  const barRef = useRef(null);
  const menuRef = useRef(null);
  const indicatorRef = useRef(null);
  const linkRefs = useRef({});
  const menuBtnRef = useRef(null);
  const menuTl = useRef(null);

  // ---- active section tracking ----
  useGSAP(
    () => {
      if (!ready) return;
      navLinks.forEach(({ id }) => {
        const el = document.getElementById(id);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 45%',
          end: 'bottom 45%',
          onToggle: (self) => self.isActive && setActive(id),
        });
      });
      // entrance
      if (!prefersReducedMotion()) {
        gsap.from('.nav-item', { yPercent: -120, autoAlpha: 0, duration: 1, stagger: 0.05, delay: 0.4 });
      }
    },
    { dependencies: [ready] },
  );

  // ---- move the active indicator dot under the active link ----
  useEffect(() => {
    const link = linkRefs.current[active];
    const ind = indicatorRef.current;
    if (!link || !ind) return;
    const parent = link.parentElement.parentElement.getBoundingClientRect();
    const r = link.getBoundingClientRect();
    gsap.to(ind, {
      x: r.left - parent.left + r.width / 2 - 3,
      duration: prefersReducedMotion() ? 0 : 0.8,
      ease: 'expo.out',
    });
  }, [active, ready]);

  // ---- mobile menu timeline ----
  useGSAP(
    () => {
      const reduced = prefersReducedMotion();
      menuTl.current = gsap
        .timeline({ paused: true })
        .set(menuRef.current, { display: 'flex' })
        .fromTo(
          menuRef.current,
          { clipPath: 'inset(0% 0% 100% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: reduced ? 0.01 : 0.9, ease: 'expo.inOut' },
        )
        .from('.menu-link', { yPercent: 110, duration: reduced ? 0.01 : 0.9, stagger: 0.06, ease: 'expo.out' }, '-=0.45')
        .from('.menu-foot', { autoAlpha: 0, y: 16, duration: 0.6, stagger: 0.05 }, '-=0.6');
    },
    { scope: menuRef },
  );

  useEffect(() => {
    const tl = menuTl.current;
    if (!tl) return undefined;
    if (open) {
      stop();
      tl.timeScale(1).play();
      const onKey = (e) => e.key === 'Escape' && setOpen(false);
      window.addEventListener('keydown', onKey);
      menuRef.current.querySelector('a')?.focus({ preventScroll: true });
      return () => window.removeEventListener('keydown', onKey);
    }
    tl.timeScale(1.6).reverse();
    start();
    return undefined;
  }, [open, stop, start]);

  // close the menu when resizing to desktop
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const go = (e, id) => {
    e.preventDefault();
    const wasOpen = open;
    setOpen(false);
    // wait one frame so Lenis is restarted before scrolling
    requestAnimationFrame(() => scrollTo(id === 'home' ? 0 : `#${id}`, { duration: wasOpen ? 1.2 : 1.6 }));
    if (wasOpen) menuBtnRef.current?.focus({ preventScroll: true });
  };

  return (
    <header>
      {/* The bar uses mix-blend-difference so it automatically inverts over light sections */}
      <nav
        ref={barRef}
        aria-label="Primary"
        className="fixed inset-x-0 top-0 z-[60] text-bone mix-blend-difference container-x"
      >
        <div className="flex items-center justify-between py-5 md:py-6">
          <a
            href="#home"
            onClick={(e) => go(e, 'home')}
            className="nav-item roll-host flex items-center gap-2 font-display text-xl font-extrabold tracking-tight [font-stretch:75%]"
            aria-label={`${profile.firstName} ${profile.lastName}, back to top`}
          >
            <RollText>{profile.monogram}®</RollText>
            <span className="label hidden font-normal text-bone/70 lg:inline">
              {profile.firstName} {profile.lastName}
            </span>
          </a>

          <div className="relative hidden md:block">
            <ul className="flex items-center gap-1">
              {navLinks.map(({ id, label }, i) => (
                <li key={id} className="nav-item">
                  <a
                    ref={(el) => (linkRefs.current[id] = el)}
                    href={`#${id}`}
                    onClick={(e) => go(e, id)}
                    aria-current={active === id ? 'true' : undefined}
                    className={`roll-host flex items-baseline gap-1 px-3 py-2 text-sm transition-opacity duration-500 ${
                      active === id ? 'opacity-100' : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    <sup className="font-mono text-[0.55rem] opacity-60">0{i}</sup>
                    <RollText>{label}</RollText>
                  </a>
                </li>
              ))}
            </ul>
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="absolute -bottom-1 left-0 h-1.5 w-1.5 rounded-full bg-bone"
            />
          </div>

          <div className="flex items-center gap-3">
            <MagneticButton
              as="a"
              href="#contact"
              onClick={(e) => go(e, 'contact')}
              className="nav-item roll-host items-center gap-2 rounded-full bg-bone px-5 py-2.5 text-sm font-medium text-ink max-md:!hidden"
            >
              <span data-magnetic-inner className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden="true" />
                <RollText>Let&apos;s talk</RollText>
              </span>
            </MagneticButton>

            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              className="nav-item flex items-center gap-3 rounded-full border border-bone/40 py-2 pl-4 pr-3 text-sm md:hidden"
            >
              <span>{open ? 'Close' : 'Menu'}</span>
              <span className="relative block h-2.5 w-5" aria-hidden="true">
                <span
                  className={`absolute left-0 h-px w-full bg-current transition-transform duration-500 ${
                    open ? 'top-1/2 rotate-45' : 'top-0'
                  }`}
                />
                <span
                  className={`absolute left-0 h-px w-full bg-current transition-transform duration-500 ${
                    open ? 'top-1/2 -rotate-45' : 'bottom-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile full-screen menu */}
      <div
        ref={menuRef}
        id="mobile-menu"
        className="fixed inset-0 z-[55] hidden flex-col justify-between bg-ink-2 container-x pb-8 pt-28 md:hidden"
        aria-hidden={!open}
        inert={!open ? true : undefined}
      >
        <ul className="flex flex-col gap-1">
          {navLinks.map(({ id, label }, i) => (
            <li key={id} className="overflow-hidden">
              <a
                href={`#${id}`}
                onClick={(e) => go(e, id)}
                className={`menu-link display flex items-start gap-3 text-[clamp(3.25rem,17vw,6rem)] ${
                  active === id ? 'text-accent' : 'text-bone'
                }`}
              >
                <span className="label mt-3 font-normal text-mute">0{i}</span>
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-5">
          <div className="menu-foot flex flex-wrap gap-x-5 gap-y-2">
            {socialLinks.map((s) => (
              <a key={s.label} href={s.url} target="_blank" rel="noreferrer" className="label text-bone/80">
                {s.label} ↗
              </a>
            ))}
          </div>
          <div className="menu-foot label flex justify-between text-mute">
            <span>
              {profile.location.city}, {profile.location.country}
            </span>
            <LocalTime />
          </div>
        </div>
      </div>
    </header>
  );
}
