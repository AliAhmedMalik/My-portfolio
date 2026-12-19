import { useRef } from 'react';
import { ArrowUp } from 'lucide-react';
import { gsap } from '../utils/motion';
import { useGsap } from '../hooks/useGsap';
import { useScroll } from '../hooks/useLenis';
import { profile, fullName } from '../data/profile';
import { socialLinks } from '../data/socialLinks';
import MagneticButton from './MagneticButton';
import StatusIndicator from './StatusIndicator';
import LocalTime from './LocalTime';

export default function Footer() {
  const root = useRef(null);
  const { scrollTo } = useScroll();

  useGsap(
    ({ reduced }) => {
      if (reduced) return;
      // footer slides out from "behind" the page
      gsap.from('.ft-inner', {
        yPercent: -35,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom bottom', scrub: true },
      });
      gsap.from('.ft-char', {
        yPercent: 100,
        duration: 1.2,
        stagger: 0.04,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.ft-word', start: 'top 95%', once: true },
      });
    },
    { scope: root },
  );

  const year = new Date().getFullYear();

  return (
    <footer ref={root} className="relative overflow-hidden border-t border-bone/10 bg-ink-2">
      <div className="ft-inner container-x pb-6 pt-16 md:pt-24">
        <div className="flex flex-wrap items-start justify-between gap-8">
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-bone font-display text-xl font-extrabold text-ink [font-stretch:75%]">
              {profile.monogram}
            </span>
            <div className="text-sm">
              <p className="font-medium">{fullName}</p>
              <p className="text-bone/60">Designer · Animator · Creative developer</p>
            </div>
          </div>

          <MagneticButton
            onClick={() => scrollTo(0, { duration: 2 })}
            className="group items-center gap-3 rounded-full border border-bone/25 py-2 pl-5 pr-2 text-sm"
            aria-label="Back to top"
          >
            <span data-magnetic-inner className="flex items-center gap-3">
              Back to top
              <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-bone text-ink">
                <ArrowUp size={16} className="transition-transform duration-500 group-hover:-translate-y-8" />
                <ArrowUp size={16} className="absolute translate-y-8 transition-transform duration-500 group-hover:translate-y-0" />
              </span>
            </span>
          </MagneticButton>
        </div>

        <p className="ft-word display mt-16 flex overflow-hidden text-[clamp(4.5rem,20.5vw,22rem)] leading-[0.78] text-bone" aria-hidden="true">
          {fullName.toUpperCase().split('').map((c, i) => (
            <span key={i} className={`ft-char inline-block ${c === ' ' ? 'w-[0.25em]' : ''} ${i > 3 ? 'text-outline' : ''}`}>
              {c === ' ' ? '\u00a0' : c}
            </span>
          ))}
        </p>

        <div className="label mt-10 grid gap-6 border-t border-bone/10 pt-6 text-bone/60 md:grid-cols-12">
          <p className="md:col-span-3">
            © {year} {fullName}
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 md:col-span-4">
            {socialLinks.map((s) => (
              <li key={s.label}>
                <a href={s.url} target="_blank" rel="noreferrer" className="link-line hover:text-bone">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="md:col-span-3">
            {profile.study.schoolShort} · {profile.location.city} <LocalTime />
          </p>
          <p className="md:col-span-2 md:justify-self-end">
            <StatusIndicator short />
          </p>
        </div>
      </div>
    </footer>
  );
}
