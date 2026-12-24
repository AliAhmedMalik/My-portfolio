// Everything the Christmas page says. Change the text inside the quotes.
import santa from './assets/santa.webp';

// Your friend's name, for example 'David'. While it is empty the page says
// "MY DEAR FRIEND". A link ending in ?to=David also sets it.
export const FRIEND_NAME = '';

// Who the page is from. Shown before the letter, on it, and at the very end.
export const FROM = 'Ali Ahmed in Africa wishes you:';

export const LETTER = {
  title: 'MERRY CHRISTMAS, MY DEAR FRIEND!',
  lines: [
    "Today isn't just about Christmas trees, presents, or beautiful lights. It's about appreciating the wonderful people who make life special.",
    'I just want to remind you how amazing you are. May this Christmas bring you endless happiness, unforgettable memories, genuine laughter, unexpected blessings, and everything your heart wishes for.',
    'May every challenge turn into an opportunity, every dream move closer to reality, and every new day bring you a reason to smile.',
    'Thank you for being such a wonderful person. You deserve all the beautiful things life has to offer.',
    'Keep shining, keep smiling, and never stop being YOU.',
  ],
  close: 'MERRY CHRISTMAS AND AN INCREDIBLE NEW YEAR! 🎅❤️✨',
};

export const GIFTS = [
  {
    label: 'Open the green present',
    title: 'A year of easy laughter',
    text: 'May your home be warm, your phone be full of good news, and your table never have an empty chair. This one is for the peace you give everyone else.',
  },
  {
    label: 'Open the golden present',
    title: 'Santa has been working out',
    text: 'He heard you made the nice list, so he skipped the chimney and came in person. May your new year be this strong, this confident, and this happy to see you.',
    photo: { src: santa, alt: 'A very muscular, shirtless man in a red Santa hat and white jeans, grinning at the camera', width: 750, height: 980 },
  },
  {
    label: 'Open the blue present',
    title: 'The courage to go for it',
    text: 'For the plan you keep putting off and the dream you only mention late at night. This is your year, and I will be cheering the loudest.',
  },
];

export const ORNAMENTS = [
  'Someone smiled today because of you. You probably never noticed.',
  'May good news find you before breakfast.',
  'Think of the last time you laughed until you could not breathe. More of that is coming.',
  'You are allowed to rest. The world will wait for you.',
  'May your worries melt faster than snow in the sun.',
  'You make ordinary days worth remembering.',
  'May the right people always find their way to your door.',
  'Every hard thing you got through is a light on this tree.',
  'May your heart stay soft and your spirit stay strong.',
  'Remember how far you have come. Last Christmas you would be proud.',
  'Blessings are already on their way. Leave the light on.',
  'Of all the friends in the world, I got the good one.',
];

export const SECRET =
  'Out of all the gifts Christmas could bring, having wonderful people like you in this world is already a gift. Never forget how special you are. ❤️';
