/**
 * PROJECTS — things I have built or worked on. Add new ones to this list.
 * image: import a file from src/assets/images (or set image: null).
 */
import weather from '../assets/images/project-weather.webp';
import watch from '../assets/images/project-watch.webp';

export const projects = [
  {
    title: 'Weather App',
    description:
      'A small weather website: search for any city to see its current temperature, humidity and wind speed.',
    image: weather,
    link: { label: 'View project', url: 'https://aliahmedmalik.github.io/Weather-App/' },
  },
  {
    title: 'Watch Store Website',
    description:
      'A landing page for a luxury watch store, with a full-width product image and simple shop navigation. A personal practice project, not affiliated with any brand.',
    image: watch,
    link: { label: 'View project', url: 'https://aliahmedmalik.github.io/Rolex-watchwebsite/' },
  },
];
