/**
 * PROJECTS — add, remove or reorder freely.
 *
 * image:  import a file from src/assets/images (recommended: 16:10, WebP, ~1600px wide).
 *         Leave `image: null` to show a generated placeholder artwork.
 * placeholder: true → the project is clearly labelled as a placeholder on the site.
 * links:  [{ label, url }] — shown on the project detail panel.
 */
import weather from '../assets/images/project-weather.webp';
import watch from '../assets/images/project-watch.webp';

export const projects = [
  {
    slug: 'weather-app',
    no: '01',
    title: 'Weather App',
    category: 'Creative Website',
    year: '2024',
    image: weather,
    accent: '#c43bd6',
    description:
      'A functioning weather website: search any city and get its live temperature, humidity and wind speed in a focused, glassy card.',
    role: 'Design & Development',
    tech: ['HTML', 'CSS', 'JavaScript'],
    body: [
      'A compact single-page app built around one interaction: type a city, get the weather. The interface keeps everything in a single card so the data stays readable over any background.',
      'Built with plain HTML, CSS and JavaScript to practise working with live data and DOM rendering.',
    ],
    links: [{ label: 'Live demo', url: 'https://aliahmedmalik.github.io/Weather-App/' }],
  },
  {
    slug: 'watch-store',
    no: '02',
    title: 'Luxury Watch Store',
    category: 'Website Concept',
    year: '2024',
    image: watch,
    accent: '#c9a36a',
    description:
      'A landing-page concept for a luxury watch brand: a full-bleed hero, bold product typography and a clean storefront navigation.',
    role: 'Design & Development',
    tech: ['HTML', 'CSS'],
    body: [
      'A study in premium e-commerce presentation: an immersive hero image, a centred product shot and confident typography that lets the product lead.',
      'A personal practice project, not affiliated with any brand.',
    ],
    links: [{ label: 'Live demo', url: 'https://aliahmedmalik.github.io/Rolex-watchwebsite/' }],
  },
  {
    slug: 'brand-identity',
    no: '03',
    title: 'Brand Identity',
    category: 'Visual Identity',
    year: '20XX',
    image: null,
    placeholder: true,
    accent: '#ff5a1f',
    description: 'Placeholder — replace with a branding project: logo, type system, colour palette and applications.',
    role: 'Your role here',
    tech: ['Figma', 'Illustrator'],
    body: ['Placeholder project. Edit src/data/projects.js to describe the brief, process and outcome.'],
    links: [],
  },
  {
    slug: 'motion-experiment',
    no: '04',
    title: 'Motion Experiment',
    category: 'Interactive Experience',
    year: '20XX',
    image: null,
    placeholder: true,
    accent: '#d7ff3a',
    description: 'Placeholder — replace with a motion or interactive piece: kinetic type, scroll stories or a WebGL toy.',
    role: 'Your role here',
    tech: ['GSAP', 'After Effects'],
    body: ['Placeholder project. Edit src/data/projects.js to describe the brief, process and outcome.'],
    links: [],
  },
];
