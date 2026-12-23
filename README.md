# Ali Ahmed — Personal & Academic Portfolio

Personal and academic portfolio of **Ali Ahmed**, a Procurement & Supply Chain Management student at the University of Kigali, Rwanda.

Built with React + Vite, Tailwind CSS, GSAP (gentle scroll fade-ins), Lenis (smooth scrolling) and Lucide icons.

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
| Academic journey and experience & activities | `src/data/journey.js` |
| Skills | `src/data/skills.js` |
| Projects | `src/data/projects.js` |
| Looking ahead (goals) | `src/data/goals.js` |
| Social links | `src/data/socialLinks.js` |
| Menu links | `src/data/navigation.js` |

To remove a whole section, delete its line (for example `<Goals />`) in `src/App.jsx`, and its menu entry in `navigation.js` if it has one.

## Deploy

`.github/workflows/deploy.yml` builds the site and deploys it to GitHub Pages on every push to `main`.
