import mensMentalLogo from '../assets/images/mensmental-logo.webp';
import mensMentalInfographic from '../assets/images/mensmental-infographic.webp';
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
 * EXPERIENCE & VOLUNTEERING — most recent first. Taken from the CV.
 * images: optional [{ src, alt }]
 */

export const experience = [
  {
    dates: 'Jun 2024',
    title: 'Reselling',
    role: 'Independent',
    points: [
      'Resold furniture and electronics on a friend’s behalf, then used the proceeds to buy more used goods and sell them on my own — generating 2,000 USD in profit in two weeks.',
      'Built practical skills in networking, communication, negotiating, packaging and the logistics of item delivery.',
    ],
  },
  {
    dates: 'Nov 2023 – Jan 2024',
    title: 'Men’s Mental',
    role: 'Co-founder · short film director, social media manager, video editor',
    points: [
      'Created and led an organisation raising awareness of men’s mental health.',
      'Directed and produced a short film, and published a book on raising awareness that was later displayed in my school’s library.',
    ],
    images: [
      { src: mensMentalLogo, alt: 'Men’s Mental logo: “Break the Silence, Embrace the Strength”' },
      { src: mensMentalInfographic, alt: 'Men’s Mental infographic: five ways to help prevent men’s mental health struggles' },
    ],
  },
  {
    dates: 'Mar 2023',
    title: 'Runtalya Marathon',
    role: 'Registration and awareness helper',
    points: [
      'Helped organise a 2 km run for my classmates to raise awareness for the victims of the Türkiye earthquakes.',
      'Assisted with registration for athletes joining from around the world.',
    ],
  },
  {
    dates: 'Feb 2023',
    title: 'Türkiye Earthquake Aid Relief',
    role: 'Volunteer worker',
    points: [
      'Helped with the logistics of a donation centre set up in a school.',
      'Volunteered at the Cam Piramit Fair and Congress Centre in Antalya.',
    ],
  },
  {
    dates: 'Nov 2022 & Nov 2023',
    title: 'IRONMAN 70.3 Turkey — The IRONMAN Group',
    role: 'Official volunteer · registration, support staff, translator, aid station manager and desk help',
    points: [
      'Supported athletes through registration and information.',
      'Enhanced the event experience through organisation and communication.',
      'Helped organise and run the aid stations.',
    ],
    images: [{ src: ironmanCertificate, alt: 'Official volunteer certificate from the eighth edition of IRONMAN 70.3 Turkey' }],
  },
];
