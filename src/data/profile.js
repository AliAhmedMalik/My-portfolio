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
  degreeFocus: 'Supply Chain Management · Procurement and Logistics',
  location: 'Kigali, Rwanda',
  classOf: '2028',

  intro:
    'This is my personal and academic portfolio: a place to share who I am, what I have studied and worked on, and where I hope to go next.',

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
