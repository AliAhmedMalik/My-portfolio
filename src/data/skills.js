/**
 * SKILLS — click a skill on the site to see what it means and where it was used.
 * research: true links the skill to the Supplier360 research section.
 * usedIn: ids of entries in journey.js (experience). Leave empty for skills from the degree.
 */
export const skillGroups = [
  {
    title: 'Field of study',
    items: [
      {
        name: 'Procurement',
        text: 'Deciding what an organisation needs, choosing who to buy it from and agreeing the terms.',
        research: true,
        usedIn: [],
      },
      {
        name: 'Supply Chain Management',
        text: 'Coordinating every step between a supplier and the final customer, so goods arrive on time and at the right cost.',
        usedIn: [],
      },
      {
        name: 'Supplier evaluation',
        text: 'Judging how well a supplier delivers, from recorded evidence on time, quality and compliance.',
        research: true,
        usedIn: [],
      },
      {
        name: 'Logistics',
        text: 'Moving and storing goods, and getting them to the right place at the right time.',
        usedIn: ['earthquake-relief', 'reselling'],
      },
      {
        name: 'Sourcing',
        text: 'Finding and comparing suppliers or goods worth buying.',
        usedIn: ['reselling'],
      },
      {
        name: 'Purchasing',
        text: 'Placing the order: price, quantity, payment and delivery.',
        usedIn: ['reselling'],
      },
      {
        name: 'Inventory Management',
        text: 'Keeping the right amount of stock: enough to serve customers, without waste.',
        usedIn: ['neighborhood-bagels', 'reselling'],
      },
    ],
  },
  {
    title: 'From experience',
    items: [
      { name: 'Staff coordination', text: 'Coordinating kitchen and floor staff.', usedIn: ['neighborhood-bagels'] },
      {
        name: 'Customer service',
        text: 'Serving customers during busy shifts and helping athletes with registration and information.',
        usedIn: ['prep-kitchen', 'ironman'],
      },
      {
        name: 'Event support',
        text: 'Setup, service and breakdown at catering events, and running aid stations at a race.',
        usedIn: ['baroque', 'ironman', 'runtalya'],
      },
      {
        name: 'Registration & information desks',
        text: 'Registering athletes from around the world and answering their questions.',
        usedIn: ['ironman', 'runtalya'],
      },
      { name: 'Negotiating', text: 'Agreeing prices when buying and reselling goods.', usedIn: ['reselling'] },
      { name: 'Packaging & delivery', text: 'Packing sold items and organising their delivery.', usedIn: ['reselling'] },
      { name: 'Leading a project', text: 'Creating and leading an awareness organisation at school.', usedIn: ['mens-mental'] },
      { name: 'Translation', text: 'Translating for athletes and staff at an international race.', usedIn: ['ironman'] },
    ],
  },
];

export const languages = [
  { name: 'English', level: 'Full professional proficiency. IELTS 7.0 overall (C1), Jan 2024' },
  { name: 'Urdu', level: 'Native or bilingual proficiency' },
  { name: 'Turkish', level: 'Limited working proficiency' },
];
