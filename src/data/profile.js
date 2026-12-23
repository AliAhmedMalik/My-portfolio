/**
 * PERSONAL DETAILS — every section reads from this file.
 * Edit the text inside the quotes; keep the quotes and commas.
 */
import portrait from '../assets/images/portrait.webp';

export const profile = {
  firstName: 'Ali',
  lastName: 'Ahmed',

  title: 'Supplies & Procurement Management student',
  school: 'University of Kigali',
  location: 'Kigali, Rwanda',
  classOf: '2028',

  intro:
    'I am researching how public institutions in Rwanda can judge their suppliers on evidence, and developing software to put the idea to the test.',

  about: [
    'Hi, I’m Ali Ahmed, a Pakistani national studying for a Bachelor of Science with Honours in Supplies & Procurement Management at the University of Kigali.',
    'I grew up in Rwanda and completed my high school diploma in Türkiye, which sparked my interest in supply chain, procurement and business operations. I have also lived and worked in Antwerp, Belgium.',
    'My multicultural background and experiences have shaped my perspective, and I speak English, Urdu and Turkish.',
  ],

  portrait: {
    src: portrait,
    alt: 'Portrait of Ali Ahmed',
  },

  email: 'aliahmedicca@gmail.com',
};

export const fullName = `${profile.firstName} ${profile.lastName}`;
