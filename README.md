# Ali Ahmed — Portfolio

Personal portfolio for **Ali Ahmed**: designer, animator and creative developer, and Procurement & Supply Chain student at the University of Kigali.

Built with **React + Vite**, **Tailwind CSS v4**, **GSAP + ScrollTrigger + SplitText**, **Lenis**, **React Bits** and **Lucide**.

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
npm run preview  # serve the production build
```

## Edit your content (no component changes needed)

| What | File |
| --- | --- |
| Name, roles, intro, study, location, availability, email, CV, portrait | `src/data/profile.js` |
| Projects (title, category, year, image, description, tech, links) | `src/data/projects.js` |
| Skills: Designer / Animator / Library | `src/data/skills.js` |
| Social links | `src/data/socialLinks.js` |
| Process steps | `src/data/process.js` |
| Nav links | `src/data/navigation.js` |

**Placeholders to replace**
- Projects 03 and 04 in `projects.js` are labelled placeholders. Add an image (`src/assets/images/…`, ideally 16:10 WebP) and set `placeholder: false`.
- Behance and Instagram in `socialLinks.js` point at the sites' home pages. Add your profile URLs and delete `placeholder: true`.
- Years on the two real projects are set to `2024`. Change them if that's wrong.
- `public/cv.pdf` is the CV from the previous site. Replace it with a current one, or set `cv: null` in `profile.js` to hide the link.

## Structure

```
src/
  components/        Navbar, Preloader, CustomCursor, MagneticButton, SectionHeading,
                     ProjectCard, ProjectDetail, SkillCategory, SkillPreview, AnimatorStage,
                     LibraryIndex, Marquee, Footer, …
  components/reactbits/  React Bits: Noise (film grain) and TextPressure (hero name)
  sections/          Hero, About, Projects, Skills, Process, Contact
  hooks/             useLenis (Lenis ↔ GSAP ticker/ScrollTrigger sync), useGsap
  data/              all editable content
  styles/            globals.css (Tailwind theme + utilities), animations.css
  utils/             GSAP plugin registration, reduced-motion helpers, text scramble
```

## Notes
- Lenis is driven by `gsap.ticker` and updates ScrollTrigger on every scroll, so there's a single rAF loop.
- `prefers-reduced-motion` turns off Lenis, the preloader timeline, scroll animations and the custom cursor's easing.
- The custom cursor and magnetic effects only run on devices with a fine pointer (mouse or trackpad).

## Deploy (GitHub Pages)
`.github/workflows/deploy.yml` builds and deploys on every push to `main`.
One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
`vite.config.js` uses `base: './'`, so the site works at `https://<user>.github.io/My-portfolio/`.
