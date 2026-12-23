/**
 * PERSONAL DETAILS — every section reads from this file.
 * Edit the text inside the quotes; keep the quotes and commas.
 */
import portrait from '../assets/images/portrait.webp';

export const profile = {
  firstName: 'Ali',
  lastName: 'Ahmed',
  initials: 'AA',

  title: 'Procurement & Supply Chain Management student',
  school: 'University of Kigali',
  location: 'Kigali, Rwanda',

  intro:
    'This is my personal and academic portfolio: a place to share who I am, what I have studied and worked on, and where I hope to go next.',

  about: [
    'I am a Pakistani student who grew up in Kigali, Rwanda. I have also lived in Antalya, Turkey and Antwerp, Belgium, and moving between countries has shaped how I see the world and how I work with people from different backgrounds.',
    'Today I am studying for a bachelor’s degree in Procurement and Supply Chain Management at the University of Kigali. I am interested in how goods, information and decisions move between organisations — and how good procurement and supply chain practice makes that movement reliable, fair and efficient.',
  ],

  portrait: {
    src: portrait,
    alt: 'Portrait of Ali Ahmed',
  },

  email: 'aliahmedicca@gmail.com',
};

export const fullName = `${profile.firstName} ${profile.lastName}`;
