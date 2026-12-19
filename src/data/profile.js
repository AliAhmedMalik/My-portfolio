/**
 * PERSONAL DETAILS — edit everything about "you" here.
 * Every section reads from this file, so you never need to touch components.
 */
import portrait from '../assets/images/portrait.webp';

export const profile = {
  firstName: 'Ali',
  lastName: 'Ahmed',
  monogram: 'AA',
  roles: ['Designer', 'Animator', 'Creator'],
  headline: 'Creative Developer',

  // Studies
  study: {
    degree: 'BSc Procurement & Supply Chain',
    school: 'University of Kigali',
    schoolShort: 'UoK',
    graduation: '2028',
  },

  location: {
    city: 'Kigali',
    country: 'Rwanda',
    timeZone: 'Africa/Kigali', // used for the live local clock
  },

  availability: {
    open: true, // set to false to switch the status dot to "busy"
    label: 'Open to freelance & collaborations',
    busyLabel: 'Currently booked',
  },

  intro:
    'I create digital experiences through design, motion, and code. I turn ideas into meaningful visual experiences.',

  about: {
    statement:
      "I'm a multidisciplinary creative working at the intersection of design, animation, and technology. I enjoy experimenting with visual systems, building interactive experiences, and bringing ideas to life through motion and code.",
    study:
      'By day I study Procurement & Supply Chain at the University of Kigali. It taught me to think in systems: how pieces flow, where friction hides and how small decisions ripple outward. I bring that same thinking to every interface I design.',
    philosophy:
      'Good design is invisible structure. Motion should explain, not decorate. Every pixel, frame and line of code has to earn its place.',
    whatIDo:
      'Interfaces, visual identities and motion systems — designed, animated and built end to end, so nothing gets lost between the idea and the browser.',
    approach:
      'I start with questions, sketch fast, prototype early and refine in the browser — where design, motion and code meet for real.',
  },

  portrait: {
    src: portrait,
    alt: 'Portrait of Ali Ahmed by the sea, wearing sunglasses',
  },

  email: 'aliahmedicca@gmail.com',
  cv: './cv.pdf', // file lives in /public — replace with an up-to-date CV, or set to null to hide the link
};

export const fullName = `${profile.firstName} ${profile.lastName}`;
