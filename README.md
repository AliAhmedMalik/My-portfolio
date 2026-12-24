# Ali Ahmed — Personal & Academic Portfolio

Personal and academic portfolio of **Ali Ahmed**, a Procurement & Supply Chain Management student at the University of Kigali, Rwanda.

Built with React + Vite, Tailwind CSS, GSAP + ScrollTrigger (all animation), Lenis (smooth scrolling, driven by GSAP's ticker), React Bits and Lucide icons.

React Bits components live in `src/components/reactbits/`: `SplitText` (name in the hero), `ScrollReveal` (first About paragraph) and `SpotlightCard` (project cards and skill details). `ScrollReveal` is lightly edited to render a paragraph instead of a heading.

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

## Edit the content

All text lives in `src/data/`. Change the text inside the quotes and keep the quotes and commas.

| What | File |
| --- | --- |
| Name, headline, intro, About paragraphs, email, portrait | `src/data/profile.js` |
| Education, experience & volunteering | `src/data/journey.js` |
| Skills (with explanations and links to experience) | `src/data/skills.js` |
| Places on the map | `src/data/places.js` |
| Projects | `src/data/projects.js` |
| Looking ahead (goals) | `src/data/goals.js` |
| Social links | `src/data/socialLinks.js` |
| Menu links | `src/data/navigation.js` |

To remove a whole section, delete its line (for example `<Goals />`) in `src/App.jsx`, and its menu entry in `navigation.js` if it has one.

## Christmas surprise page

A separate page at `/christmas/`, not linked from the portfolio. It uses Three.js and Framer Motion, and all its music is generated in the browser.

- Text, friend's name, the "from" line and the photo in the golden present: `src/christmas/content.js`
- Personal link without editing anything: add `?to=David` to the address
- 3D scene: `src/christmas/world/`, music and sounds: `src/christmas/audio.js`
- While running `npm run dev`, `/christmas/?at=tree` jumps to a chapter (`letter`, `gifts`, `tree`, `wish`, `last`)

## Deploy

`.github/workflows/deploy.yml` builds the site and deploys it to GitHub Pages on every push to `main`.
