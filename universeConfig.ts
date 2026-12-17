import type { DoorId, DoorInfo, SongTrack, UniverseConfig } from '../types/universe';

export const UNIVERSE_CONFIG: UniverseConfig = {
  start: '2026-03-16T00:00:00',
  letter:
    'Boo Boo ye  maine aapke liye bhutt pyar aur time dekar bnaya hope aapko aacha lagega , i know ki hamra long distance hai lakin fir bhe me apni traf se har vo koshis krunga ki aapko kabhi aisa na lage aur ham hamesha aise hi khush rahe , mere sare effort hamesha aapke liye hi hai aur hamesha aapke liye hi rahenge , me hamesha aapke sath hi rehna chahta hun , i loveee youu alot 🩷',
  quotes: [
    "In every dream, in every thought, in every beat of my heart… it's always you.",
    'You are my today and all of my tomorrows.',
    'Wherever you are is my favourite place to be.',
    'Of all the stars in my universe, you shine the brightest.',
    "I'd choose you, in a hundred lifetimes, in a hundred worlds.",
  ],
  songs: [],
};

export const SCENE_IMAGES = {
  sky: '/assets/scene/sky.webp',
  tree: '/assets/scene/cherry-tree.webp',
  envelope: '/assets/scene/envelope.webp',
  doorsBg: '/assets/scene/doors-bg.webp',
  storyLibraryRoom: '/assets/story/library-room.png',
} as const;

export const DOOR_IMAGES: Record<DoorId, string> = {
  story: '/assets/doors/story.webp',
  dreams: '/assets/doors/dreams.webp',
  moments: '/assets/doors/moments.webp',
  forever: '/assets/doors/forever.webp',
};

export const DOORS: DoorInfo[] = [
  {
    id: 'story',
    name: 'Our Story',
    symbol: '♥',
    color: 'var(--gold)',
    desc: 'Our words. Our melodies. Our shared little library.',
  },
  {
    id: 'dreams',
    name: 'Our Little Library',
    symbol: '❀',
    color: 'var(--rose)',
    desc: 'Our 3D photo album & favourite songs.',
  },
  {
    id: 'moments',
    name: 'Our Moments',
    symbol: '☾',
    color: 'var(--sky)',
    desc: 'Words, memories, and melodies we share.',
  },
  {
    id: 'forever',
    name: 'Our Forever',
    symbol: '∞',
    color: 'var(--violet)',
    desc: 'Every date has a story worth remembering.',
  },
];

export const SOFT_SONGS: SongTrack[] = [
  { title: 'Moonlight ♡', src: '/assets/audio/moonlight.mp3' },
  { title: 'Little Stars ♡', src: '/assets/audio/little-stars.mp3' },
];
