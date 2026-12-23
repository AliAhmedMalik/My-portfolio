/**
 * PLACES on the map in the About section.
 * x / y: position on the map drawing (see mapPaths.js).
 * items: id links an item to an entry in Experience (optional).
 */
export const places = [
  {
    id: 'rwanda',
    city: 'Kigali',
    country: 'Rwanda',
    x: 368.1,
    y: 583.7,
    text: 'I grew up in Rwanda, and it is where I study today.',
    items: [
      { label: 'Cambridge Checkpoint, Wellspring Academy' },
      { label: 'BSc (Hons) in Supplies and Procurement Management, University of Kigali' },
    ],
  },
  {
    id: 'turkiye',
    city: 'Antalya',
    country: 'Türkiye',
    x: 373.3,
    y: 252.6,
    text: 'I completed high school here, and it is where I started volunteering.',
    items: [
      { label: 'High school diploma, Antalya Toplum Koleji' },
      { label: 'IRONMAN 70.3 Turkey', id: 'ironman' },
      { label: 'Türkiye Earthquake Aid Relief', id: 'earthquake-relief' },
      { label: 'Runtalya Marathon', id: 'runtalya' },
    ],
  },
  {
    id: 'belgium',
    city: 'Antwerp',
    country: 'Belgium',
    x: 164.4,
    y: 93.2,
    text: 'I worked in kitchens, on the floor and at events here, and sold to local restaurants.',
    items: [
      { label: 'Neighborhood Bagels', id: 'neighborhood-bagels' },
      { label: 'The Prep Kitchen', id: 'prep-kitchen' },
      { label: 'Baroque Baroque Catering', id: 'baroque' },
      { label: 'Google Maps review cards', id: 'reselling' },
    ],
  },
];
