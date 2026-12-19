import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../utils/motion';
import { useGsap } from '../hooks/useGsap';
import { useScroll } from '../hooks/useLenis';
import { designerSkills, designerTools, animatorSkills } from '../data/skills';
import SectionHeading from '../components/SectionHeading';
import SkillCategory from '../components/SkillCategory';
import SkillPreview from '../components/SkillPreview';
import AnimatorStage from '../components/AnimatorStage';
import LibraryIndex from '../components/LibraryIndex';

const CHAPTERS = [
  { id: 'skill-designer', no: '01', name: 'Designer' },
  { id: 'skill-animator', no: '02', name: 'Animator' },
  { id: 'skill-library', no: '03', name: 'Library' },
];

/* ---------------- 01 — Designer ---------------- */
function DesignerChapter() {
  const [active, setActive] = useState(0);
  const frame = useRef(null);
  const skill = designerSkills[active];

  // swap animation for the preview frame
  useEffect(() => {
    if (prefersReducedMotion() || !frame.current) return;
    gsap.fromTo(
      frame.current,
      { clipPath: 'inset(0% 0% 100% 0%)', scale: 1.04 },
      { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 0.7, ease: 'expo.out', overwrite: true },
    );
  }, [active]);

  return (
    <SkillCategory
      id="skill-designer"
      no="01"
      name="Designer"
      focus="Visual communication, digital design, and user experience."
      className="bg-bone text-ink"
      aside={<span>{designerSkills.length} disciplines</span>}
    >
      <div className="grid gap-12 md:grid-cols-12 md:gap-8">
        {/* sticky preview */}
        <div className="md:col-span-5">
          <div className="md:sticky md:top-28">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-ink/10 bg-bone-2 p-[7%]">
              <div ref={frame} className="h-full w-full" aria-hidden="true">
                <SkillPreview type={skill.preview} />
              </div>
              <span className="label absolute left-4 top-4 text-ink/50">Preview</span>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <p className="font-display text-2xl font-bold uppercase [font-stretch:80%]" aria-live="polite">
                {skill.name}
              </p>
              <span className="label text-ink/50">
                {String(active + 1).padStart(2, '0')} / {String(designerSkills.length).padStart(2, '0')}
              </span>
            </div>
            <div className="mt-8 border-t border-ink/15 pt-4">
              <p className="label mb-3 text-ink/50">Tools</p>
              <ul className="flex flex-wrap gap-2">
                {designerTools.map((t) => (
                  <li key={t} className="rounded-full border border-ink/20 px-3 py-1 text-sm">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* list */}
        <ul className="designer-list md:col-span-7" aria-label="Designer skills">
          {designerSkills.map((s, i) => (
            <li
              key={s.name}
              tabIndex={0}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              className={`designer-row group flex cursor-default items-baseline gap-4 border-t border-ink/15 py-4 transition-colors duration-500 last:border-b md:py-5 ${
                active === i ? 'text-ink' : 'text-ink/35'
              }`}
            >
              <span className="label w-8 shrink-0 text-ink/50">{String(i + 1).padStart(2, '0')}</span>
              <span
                className={`display flex-1 text-[clamp(2rem,4.6vw,4.75rem)] transition-transform duration-700 ease-[var(--ease-expo)] ${
                  active === i ? 'translate-x-3 md:translate-x-6' : ''
                }`}
              >
                {s.name}
              </span>
              <span className={`label hidden shrink-0 transition-opacity duration-500 sm:block ${active === i ? 'opacity-100' : 'opacity-40'}`}>
                {s.tag}
              </span>
              <span
                className={`h-2.5 w-2.5 shrink-0 self-center rounded-full bg-accent transition-transform duration-500 ${active === i ? 'scale-100' : 'scale-0'}`}
                aria-hidden="true"
              />
            </li>
          ))}
        </ul>
      </div>
    </SkillCategory>
  );
}

/* ---------------- 02 — Animator ---------------- */
function AnimatorChapter() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const root = useRef(null);
  const timecode = useRef(null);
  const skill = animatorSkills[active];

  // auto-advance demos while visible and not being hovered
  useEffect(() => {
    if (prefersReducedMotion() || paused) return undefined;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(root.current);
    const id = setInterval(() => visible && setActive((a) => (a + 1) % animatorSkills.length), 3200);
    return () => {
      clearInterval(id);
      io.disconnect();
    };
  }, [paused]);

  // running timecode in the stage HUD
  useEffect(() => {
    const start = performance.now();
    const tick = () => {
      if (!timecode.current) return;
      const t = (performance.now() - start) / 1000;
      const s = Math.floor(t % 60);
      const f = Math.floor((t % 1) * 24);
      timecode.current.textContent = `00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div ref={root}>
      <SkillCategory
        id="skill-animator"
        no="02"
        name="Animator"
        focus="Motion design, animation, and visual storytelling."
        className="bg-[#11120d] text-bone"
        nameClassName="text-lime"
        aside={<span>Hover a skill to play it</span>}
      >
        <div className="grid gap-12 md:grid-cols-12 md:gap-10">
          <div className="md:col-span-6">
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-bone/15 bg-ink">
              <AnimatorStage demo={skill.demo} />
              {/* HUD */}
              <div className="label pointer-events-none absolute inset-x-4 top-4 flex justify-between text-bone/60">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-lime" aria-hidden="true" /> Live demo
                </span>
                <span ref={timecode} className="tabular-nums">
                  00:00:00
                </span>
              </div>
              <div className="label pointer-events-none absolute inset-x-4 bottom-4 flex justify-between text-bone/60">
                <span aria-live="polite">Now playing — {skill.name}</span>
                <span>24 fps</span>
              </div>
              {['left-2 top-2 border-l border-t', 'right-2 top-2 border-r border-t', 'left-2 bottom-2 border-l border-b', 'right-2 bottom-2 border-r border-b'].map((c) => (
                <span key={c} className={`absolute h-4 w-4 border-lime/70 ${c}`} aria-hidden="true" />
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-12 md:col-span-6">
            <ul
              className="flex flex-wrap gap-2.5"
              aria-label="Animator skills"
              onPointerEnter={() => setPaused(true)}
              onPointerLeave={() => setPaused(false)}
            >
              {animatorSkills.map((s, i) => (
                <li key={s.name}>
                  <button
                    type="button"
                    onPointerEnter={() => setActive(i)}
                    onFocus={() => {
                      setPaused(true);
                      setActive(i);
                    }}
                    onBlur={() => setPaused(false)}
                    onClick={() => setActive(i)}
                    aria-pressed={active === i}
                    className={`rounded-full border px-5 py-2.5 text-[clamp(1rem,1.5vw,1.35rem)] transition-all duration-500 ${
                      active === i
                        ? '-rotate-2 border-lime bg-lime text-ink'
                        : 'border-bone/20 text-bone/80 hover:border-bone/60'
                    }`}
                  >
                    {s.name}
                  </button>
                </li>
              ))}
            </ul>

            {/* scroll-linked demonstration */}
            <div className="animator-scrub">
              <div className="label mb-3 flex justify-between text-bone/50">
                <span>Scroll-linked timeline</span>
                <span>ScrollTrigger · scrub</span>
              </div>
              <div className="relative h-14 border-y border-bone/15">
                <div className="absolute inset-0 flex items-end justify-between" aria-hidden="true">
                  {Array.from({ length: 41 }).map((_, i) => (
                    <span key={i} className={`w-px bg-bone/30 ${i % 5 ? 'h-2' : 'h-4'}`} />
                  ))}
                </div>
                <span className="scrub-head absolute top-0 h-full w-px bg-lime" aria-hidden="true">
                  <span className="absolute -left-[5px] -top-[5px] h-[11px] w-[11px] rotate-45 bg-lime" />
                </span>
              </div>
              <p className="mt-3 text-sm text-bone/50">This playhead is driven by your scroll position.</p>
            </div>
          </div>
        </div>
      </SkillCategory>
    </div>
  );
}

/* ---------------- 03 — Library ---------------- */
function LibraryChapter() {
  return (
    <SkillCategory
      id="skill-library"
      no="03"
      name="Library"
      focus="Technologies, frameworks, tools, and reusable resources I work with — my creative toolkit."
      className="bg-ink text-bone"
      nameClassName="library-name relative"
      aside={<span>Filter the index</span>}
    >
      <LibraryIndex />
    </SkillCategory>
  );
}

/* ---------------- Section ---------------- */
export default function Skills() {
  const root = useRef(null);
  const pill = useRef(null);
  const highlight = useRef(null);
  const btnRefs = useRef([]);
  const [chapter, setChapter] = useState(0);
  const { scrollTo } = useScroll();

  useGsap(
    ({ reduced }) => {
      // track the active chapter + show the chapter pill only inside the chapters
      CHAPTERS.forEach((c, i) => {
        ScrollTrigger.create({
          trigger: `#${c.id}`,
          start: 'top 55%',
          end: 'bottom 55%',
          onToggle: (self) => self.isActive && setChapter(i),
        });
      });
      ScrollTrigger.create({
        trigger: '.skill-chapters',
        start: 'top 70%',
        end: 'bottom 85%',
        onToggle: (self) =>
          gsap.to(pill.current, { autoAlpha: self.isActive ? 1 : 0, y: self.isActive ? 0 : 20, duration: 0.5, ease: 'expo.out' }),
      });

      if (reduced) return;

      // 01 — letters rise in, one by one
      gsap.from('#skill-designer .chapter-char', {
        yPercent: 100,
        opacity: 0,
        duration: 1.2,
        stagger: 0.05,
        ease: 'expo.out',
        scrollTrigger: { trigger: '#skill-designer', start: 'top 70%', once: true },
      });
      gsap.from('.designer-row', {
        x: -30,
        autoAlpha: 0,
        duration: 1,
        stagger: 0.05,
        scrollTrigger: { trigger: '.designer-list', start: 'top 80%', once: true },
      });

      // 02 — kinetic letters: scrubbed wave + skew tied to scroll
      gsap.fromTo(
        '#skill-animator .chapter-char',
        { yPercent: (i) => (i % 2 ? 60 : -60), skewX: -20, opacity: 0.2 },
        {
          yPercent: 0,
          skewX: 0,
          opacity: 1,
          ease: 'none',
          stagger: 0.04,
          scrollTrigger: { trigger: '#skill-animator', start: 'top 85%', end: 'top 25%', scrub: 1 },
        },
      );
      gsap.fromTo(
        '.scrub-head',
        { left: '0%' },
        { left: '100%', ease: 'none', scrollTrigger: { trigger: '.animator-scrub', start: 'top 95%', end: 'bottom 30%', scrub: true } },
      );

      // 03 — letters assemble from scattered positions
      gsap.from('#skill-library .chapter-char', {
        x: () => gsap.utils.random(-120, 120),
        y: () => gsap.utils.random(-80, 80),
        rotate: () => gsap.utils.random(-40, 40),
        opacity: 0,
        duration: 1.4,
        stagger: 0.04,
        ease: 'expo.out',
        scrollTrigger: { trigger: '#skill-library', start: 'top 70%', once: true },
      });
    },
    { scope: root },
  );

  // slide the pill highlight under the active chapter button
  useEffect(() => {
    const b = btnRefs.current[chapter];
    if (!b || !highlight.current) return;
    gsap.to(highlight.current, {
      x: b.offsetLeft,
      width: b.offsetWidth,
      duration: prefersReducedMotion() ? 0 : 0.7,
      ease: 'expo.out',
    });
  }, [chapter]);

  return (
    <section id="skills" ref={root} aria-labelledby="skills-title" className="relative">
      <div className="section-y container-x !pb-[clamp(4rem,8vw,7rem)]">
        <SectionHeading
          id="skills-title"
          index="03"
          label="Skills"
          aside="Three disciplines"
          title={['Design.', { text: 'Motion.', outline: true, className: 'md:pl-[16%]' }, { text: 'Code.', className: 'md:pl-[32%]' }]}
        />
        <div className="mt-14 grid gap-8 md:grid-cols-12">
          <p className="max-w-[40ch] text-[clamp(1.15rem,1.7vw,1.5rem)] leading-snug text-bone/80 md:col-span-6 md:col-start-7">
            Three categories, one practice. I design how things look, animate how they behave and keep a well-stocked library
            of tools to build them.
          </p>
        </div>
        <ol className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-bone/10 bg-bone/10 sm:grid-cols-3">
          {CHAPTERS.map((c) => (
            <li key={c.id}>
              <a
                href={`#${c.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollTo(`#${c.id}`);
                }}
                className="group flex h-full items-center justify-between bg-ink px-6 py-6 transition-colors duration-500 hover:bg-ink-3"
              >
                <span className="flex items-baseline gap-4">
                  <span className="label text-mute">{c.no}</span>
                  <span className="display text-4xl transition-colors duration-500 group-hover:text-accent">{c.name}</span>
                </span>
                <span className="label text-mute transition-transform duration-500 group-hover:translate-y-1" aria-hidden="true">
                  ↓
                </span>
              </a>
            </li>
          ))}
        </ol>
      </div>

      <div className="skill-chapters relative">
        <DesignerChapter />
        <AnimatorChapter />
        <LibraryChapter />

        {/* floating chapter switcher */}
        <div className="pointer-events-none sticky bottom-5 z-30 -mt-16 flex h-16 items-end justify-center">
          <nav
            ref={pill}
            aria-label="Skill categories"
            className="pointer-events-auto invisible relative flex rounded-full border border-bone/15 bg-ink/85 p-1 text-bone opacity-0 backdrop-blur-md"
          >
            <span ref={highlight} className="absolute left-0 top-1 h-[calc(100%-0.5rem)] rounded-full bg-bone" aria-hidden="true" />
            {CHAPTERS.map((c, i) => (
              <button
                key={c.id}
                ref={(el) => (btnRefs.current[i] = el)}
                type="button"
                onClick={() => scrollTo(`#${c.id}`)}
                aria-current={chapter === i ? 'true' : undefined}
                className={`relative z-10 flex items-baseline gap-1.5 rounded-full px-4 py-2 text-sm transition-colors duration-500 ${
                  chapter === i ? 'text-ink' : 'text-bone/70 hover:text-bone'
                }`}
              >
                <span className="font-mono text-[0.6rem] opacity-60">{c.no}</span>
                {c.name}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
