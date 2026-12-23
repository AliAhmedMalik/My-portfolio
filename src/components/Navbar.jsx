import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { gsap, ScrollTrigger, useGSAP } from '../utils/motion';
import Logo from './Logo';
import { navLinks } from '../data/navigation';
import { fullName } from '../data/profile';
import { useScroll } from '../hooks/useLenis';

export default function Navbar() {
  const { scrollTo } = useScroll();
  const progress = useRef(null);
  const [active, setActive] = useState(null);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useGSAP(() => {
    navLinks.forEach(({ id }) => {
      ScrollTrigger.create({
        trigger: `#${id}`,
        start: 'top 40%',
        end: 'bottom 40%',
        onToggle: (self) => setActive((now) => (self.isActive ? id : now === id ? null : now)),
      });
    });
    ScrollTrigger.create({ start: 40, end: 'max', onToggle: (self) => setScrolled(self.isActive) });

    // thin reading-progress line under the bar
    gsap.fromTo(
      progress.current,
      { scaleX: 0 },
      { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } },
    );
  });

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const go = (e, target) => {
    e.preventDefault();
    setOpen(false);
    scrollTo(target, { offset: -64 });
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || open ? 'border-b border-line bg-paper/95 backdrop-blur' : 'bg-transparent'
      }`}
    >
      <nav aria-label="Primary" className="container-page flex h-16 items-center justify-between">
        <a href="#top" onClick={(e) => go(e, 0)} className="flex items-center gap-2.5 font-serif text-lg font-semibold">
          <Logo />
          {fullName}
        </a>

        <ul className="hidden gap-5 text-[0.95rem] md:flex lg:gap-7">
          {navLinks.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={(e) => go(e, `#${id}`)}
                aria-current={active === id ? 'true' : undefined}
                className={`border-b-2 pb-1 transition-colors ${
                  active === id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="-mr-2 p-2 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {open && (
        <ul id="mobile-menu" className="container-page flex flex-col pb-4 md:hidden">
          {navLinks.map(({ id, label }) => (
            <li key={id} className="border-t border-line">
              <a href={`#${id}`} onClick={(e) => go(e, `#${id}`)} className="block py-3 text-lg">
                {label}
              </a>
            </li>
          ))}
        </ul>
      )}
      <span
        ref={progress}
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-px h-0.5 origin-left scale-x-0 bg-accent"
      />
    </header>
  );
}
