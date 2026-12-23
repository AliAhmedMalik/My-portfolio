import mensMentalLogo from '../assets/images/mensmental-logo.webp';
import mensMentalPoster from '../assets/images/mensmental-poster.webp';
import mensMentalInfographic from '../assets/images/mensmental-infographic.webp';
import ironmanTeam from '../assets/images/ironman-team.webp';
import ironmanFinish from '../assets/images/ironman-finish.webp';
import ironmanDesk from '../assets/images/ironman-desk.webp';
import ironmanCertificate from '../assets/images/ironman-certificate.webp';

/**
 * EDUCATION — most recent first. Taken from LinkedIn and the high school diploma.
 */
export const education = [
  {
    dates: 'Sep 2024 – Sep 2028 (expected)',
    title: 'Bachelor of Science with Honours in Supplies and Procurement Management',
    place: 'University of Kigali · Kigali, Rwanda',
    details: ['Supply Chain Management / Procurement and Logistics.'],
  },
  {
    dates: 'Jun 2020 – Jun 2024',
    title: 'High School Diploma — Turkish Lise Diploması',
    place: 'Antalya Toplum Koleji · Antalya, Türkiye',
    details: [
      'Grades 9–10: Cambridge curriculum alongside the Turkish Lise Diploması.',
      'Grades 11–12: Turkish Lise Diploması alongside IB Diploma Programme (IBDP) course-level classes.',
      'Diploma grade: 86.06 / 100. Grade averages: 86.53 (G9), 79.23 (G10), 86.41 (G11), 92.47 (G12).',
    ],
  },
  {
    dates: '',
    title: 'Cambridge Checkpoint',
    place: 'Wellspring Academy · Rwanda',
    details: [],
  },
];

/**
 * EXPERIENCE & VOLUNTEERING — most recent first. Taken from the CVs.
 *
 * id:   used by the map and the skills to link here
 * type: one of experienceTypes below
 *
 * Optional extras for an entry:
 *   deal:    a small buy/sell example { title, place, text, buy, sell, sold }
 *   images:  [{ src, alt, width, height, caption }]
 *   gallery: 'grid' (default) or 'strip' (moves sideways as you scroll)
 */

export const experienceTypes = [
  { id: 'all', label: 'All' },
  { id: 'work', label: 'Work' },
  { id: 'own', label: 'Own projects' },
  { id: 'volunteering', label: 'Volunteering' },
];

export const experience = [
  {
    dates: 'Feb 2026 – Aug 2026',
    id: 'neighborhood-bagels',
    type: 'work',
    title: 'Neighborhood Bagels',
    role: 'Kitchen manager / floor manager · Antwerp, Belgium',
    points: [
      'Coordinated kitchen and floor staff.',
      'Prepared ingredients and toppings, made bagels and handled inventory.',
    ],
  },
  {
    dates: 'Dec 2025 – Aug 2026',
    id: 'prep-kitchen',
    type: 'work',
    title: 'The Prep Kitchen',
    role: 'Server, prep cook and dishwasher · Antwerp, Belgium',
    points: [
      'Prepared ingredients and supported kitchen staff to ensure fast, consistent service.',
      'Served customers and managed table turnover during busy shifts.',
      'Maintained cleanliness and hygiene standards across kitchen and dining areas.',
    ],
  },
  {
    dates: 'Jan 2026 – Jun 2026',
    id: 'baroque',
    type: 'work',
    title: 'Baroque Baroque Catering',
    role: 'Extra staff · Antwerp, Belgium',
    points: ['Supported catering events with setup, service and breakdown, and assisted in the kitchen.'],
  },
  {
    dates: 'Jun 2024',
    id: 'reselling',
    type: 'own',
    title: 'Reselling',
    role: 'Independent',
    points: [
      'Resold furniture and electronics on a friend’s behalf, then used the proceeds to buy more used goods and sell them on my own — generating 2,000 USD in profit in two weeks.',
      'Built practical skills in networking, communication, negotiating, packaging and the logistics of item delivery.',
    ],
    deal: {
      title: 'Google Maps review cards',
      place: 'Antwerp, Belgium',
      text: 'I bought Google Maps review cards for €3 each and sold 80 of them to restaurants in Antwerp for €30 each.',
      buy: 3,
      sell: 30,
      sold: 80,
    },
  },
  {
    dates: 'Nov 2023 – Jan 2024',
    id: 'mens-mental',
    type: 'own',
    title: 'Men’s Mental',
    role: 'Co-founder · short film director, social media manager, video editor',
    points: [
      'Created and led an organisation raising awareness of men’s mental health.',
      'Directed and produced a short film, and published a book on raising awareness that was later displayed in my school’s library.',
    ],
    images: [
      {
        src: mensMentalPoster,
        width: 929,
        height: 1300,
        alt: 'Men’s Mental awareness poster on a wall, with the message “Together, let’s end the silence and ensure no man battles alone.”',
        caption: 'Awareness poster',
      },
      {
        src: mensMentalLogo,
        width: 1000,
        height: 750,
        alt: 'Men’s Mental logo with the line “Break the Silence, Embrace the Strength”',
        caption: 'Logo',
      },
      {
        src: mensMentalInfographic,
        width: 1400,
        height: 788,
        alt: 'Infographic, “How do we prevent this?”: encourage positive masculinity, youth mentoring programmes, workshops on narrative therapy, technology-free zones and physical activity',
        caption: 'Infographic',
      },
    ],
  },
  {
    dates: 'Mar 2023',
    id: 'runtalya',
    type: 'volunteering',
    title: 'Runtalya Marathon',
    role: 'Registration and awareness helper',
    points: [
      'Helped organise a 2 km run for my classmates to raise awareness for the victims of the Türkiye earthquakes.',
      'Assisted with registration for athletes joining from around the world.',
    ],
  },
  {
    dates: 'Feb 2023',
    id: 'earthquake-relief',
    type: 'volunteering',
    title: 'Türkiye Earthquake Aid Relief',
    role: 'Volunteer worker',
    points: [
      'Helped with the logistics of a donation centre set up in a school.',
      'Volunteered at the Cam Piramit Fair and Congress Centre in Antalya.',
    ],
  },
  {
    dates: 'Nov 2022 & Nov 2023',
    id: 'ironman',
    type: 'volunteering',
    title: 'IRONMAN 70.3 Turkey — The IRONMAN Group',
    role: 'Official volunteer · registration, support staff, translator, aid station manager and desk help',
    points: [
      'Supported athletes through registration and information.',
      'Enhanced the event experience through organisation and communication.',
      'Helped organise and run the aid stations.',
    ],
    gallery: 'strip',
    images: [
      {
        src: ironmanTeam,
        width: 1400,
        height: 985,
        alt: 'Ali with other volunteers at the IRONMAN 70.3 Turkey registration desk',
        caption: 'With the registration team',
      },
      {
        src: ironmanFinish,
        width: 850,
        height: 1122,
        alt: 'Volunteers on the red carpet and rows of medals, seen from under the medal tent',
        caption: 'Medals ready for the athletes',
      },
      {
        src: ironmanDesk,
        width: 775,
        height: 1106,
        alt: 'Ali talking with an event organiser at the trouble desk',
        caption: 'At the trouble desk',
      },
      {
        src: ironmanCertificate,
        width: 900,
        height: 1200,
        alt: 'Official volunteer certificate from the eighth edition of IRONMAN 70.3 Turkey',
        caption: 'Volunteer certificate, November 2022',
      },
    ],
  },
];
