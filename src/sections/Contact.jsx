import { useRef, useState } from 'react';
import { ArrowUpRight, Copy, Check } from 'lucide-react';
import { gsap, SplitText } from '../utils/motion';
import { useGsap } from '../hooks/useGsap';
import { profile } from '../data/profile';
import { socialLinks } from '../data/socialLinks';
import MagneticButton from '../components/MagneticButton';
import StatusIndicator from '../components/StatusIndicator';
import LocalTime from '../components/LocalTime';

export default function Contact() {
  const root = useRef(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  };

  useGsap(
    ({ reduced }) => {
      if (reduced) return;
      const split = SplitText.create('.ct-line', { type: 'chars', mask: 'chars' });
      gsap.from(split.chars, {
        yPercent: 115,
        duration: 1.3,
        stagger: 0.02,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.ct-head', start: 'top 80%', once: true },
      });
      gsap.from('.ct-cta', {
        scale: 0,
        rotate: -90,
        duration: 1.6,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.ct-head', start: 'top 60%', once: true },
      });
      gsap.from('.ct-row', {
        y: 30,
        autoAlpha: 0,
        stagger: 0.06,
        duration: 1,
        scrollTrigger: { trigger: '.ct-rows', start: 'top 85%', once: true },
      });
      gsap.to('.ct-cta-text', { rotate: 360, duration: 18, ease: 'none', repeat: -1 });
    },
    { scope: root },
  );

  return (
    <section id="contact" ref={root} aria-labelledby="contact-title" className="relative overflow-hidden section-y container-x">
      <div className="label mb-10 flex justify-between opacity-70">
        <span>(05) Contact</span>
        <StatusIndicator />
      </div>

      <div className="ct-head relative">
        <h2 id="contact-title" className="display text-[clamp(3.25rem,11.5vw,12rem)]">
          <span className="ct-line block">Have an idea?</span>
          <span className="ct-line block text-outline md:pl-[10%]">Let&apos;s make</span>
          <span className="ct-line block md:pl-[20%]">
            it real<span className="text-accent">.</span>
          </span>
        </h2>

        {/* oversized magnetic CTA */}
        <div className="mt-12 flex justify-end md:absolute md:bottom-[4%] md:right-[2%] md:mt-0">
          <MagneticButton
            as="a"
            href={`mailto:${profile.email}`}
            strength={0.45}
            className="ct-cta group relative grid aspect-square w-[clamp(10rem,19vw,17rem)] place-items-center rounded-full bg-accent text-ink"
            data-cursor-label="Write"
            aria-label={`Send an email to ${profile.email}`}
          >
            <svg viewBox="0 0 200 200" className="ct-cta-text absolute inset-[6%] h-[88%] w-[88%]" aria-hidden="true">
              <defs>
                <path id="cta-path" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" />
              </defs>
              <text className="font-mono text-[11px] uppercase" fill="currentColor" letterSpacing="3">
                <textPath href="#cta-path">Get in touch • Get in touch • Get in touch • </textPath>
              </text>
            </svg>
            <span data-magnetic-inner className="grid place-items-center">
              <ArrowUpRight className="h-[clamp(2.5rem,5vw,4rem)] w-[clamp(2.5rem,5vw,4rem)] transition-transform duration-700 ease-[var(--ease-expo)] group-hover:rotate-45" strokeWidth={1.25} />
            </span>
          </MagneticButton>
        </div>
      </div>

      <div className="ct-rows mt-20 grid gap-12 md:mt-32 md:grid-cols-12 md:gap-8">
        <div className="ct-row md:col-span-6">
          <p className="label mb-4 text-mute">Email</p>
          <div className="flex flex-wrap items-center gap-4">
            <a href={`mailto:${profile.email}`} className="link-line break-all text-[clamp(1.35rem,2.8vw,2.6rem)] font-medium tracking-tight">
              {profile.email}
            </a>
            <button
              type="button"
              onClick={copy}
              className="label flex items-center gap-2 rounded-full border border-bone/25 px-3 py-2 text-bone/80 transition-colors hover:border-bone"
              aria-live="polite"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-8 max-w-[40ch] text-bone/60">
            Freelance projects, collaborations or just a hello — I read everything. Based in {profile.location.city} (
            <LocalTime />
            ), working worldwide.
          </p>
        </div>

        <div className="ct-row md:col-span-5 md:col-start-8">
          <p className="label mb-4 text-mute">Socials</p>
          <ul>
            {socialLinks.map((s) => (
              <li key={s.label} className="border-t border-bone/15 last:border-b">
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-center justify-between py-4 text-xl transition-[padding] duration-500 hover:pl-3"
                >
                  <span className="flex items-center gap-3">
                    {s.label}
                    {s.placeholder && <span className="label rounded-full border border-bone/20 px-2 py-0.5 text-mute">Add link</span>}
                  </span>
                  <ArrowUpRight size={20} className="transition-transform duration-500 group-hover:rotate-45 group-hover:text-accent" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
