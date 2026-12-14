// Static data: canvas dimensions, species table, gear catalog, spot layout and prices.
// Every tunable of the game lives here so world.js and render.js stay logic-only.

export const VIEW = { width: 1280, height: 720, waterY: 400 };

// The three fishable spots, left to right across the water. Each has its own species pool.
export const SPOTS = [
  { id: 'dock',   name: 'Old Dock',     x: 430,  depth: 0.35, cost: 0   },
  { id: 'reeds',  name: 'Whisper Reeds', x: 760,  depth: 0.55, cost: 0   },
  { id: 'channel',name: 'Deep Channel',  x: 1060, depth: 0.9,  cost: 40  },
];

// Species. bite: base pull strength in the fight; stamina: seconds of fight fuel;
// fight is shaped by pull + dartiness. windows = times of day it will bite.
export const SPECIES = [
  { id: 'sunperch', name: 'Banded Sunperch',  kgMin: 0.2, kgMax: 0.9, value: 7,  pull: 0.35, stamina: 6,  dart: 0.5, spots: ['dock', 'reeds'],  hours: [7, 18], rarity: 3, art: { body: '#c98a3a', belly: '#f2d8a8', fin: '#a45f22', stripes: 4, shape: 'round' } },
  { id: 'darter',   name: 'Rainbow Darter',   kgMin: 0.1, kgMax: 0.4, value: 11, pull: 0.5,  stamina: 4,  dart: 0.9, spots: ['reeds'],          hours: [5, 9],  rarity: 4, art: { body: '#7d5bc0', belly: '#e8d9f4', fin: '#4d2f85', stripes: 7, shape: 'slim' } },
  { id: 'carp',     name: 'Golden Mirror Carp', kgMin: 1.5, kgMax: 6,  value: 6,  pull: 0.6,  stamina: 14, dart: 0.3, spots: ['channel', 'reeds'], hours: [10, 17], rarity: 2, art: { body: '#d8a428', belly: '#f7e9c0', fin: '#9a6c14', stripes: 0, shape: 'deep', scales: true } },
  { id: 'catfish',  name: 'Ghost Whisker Cat', kgMin: 2,  kgMax: 9,   value: 9,  pull: 0.75, stamina: 18, dart: 0.4, spots: ['channel'],        hours: [19, 24], rarity: 2, art: { body: '#5d6b75', belly: '#c8d2d8', fin: '#3c4650', stripes: 0, shape: 'flat', whiskers: true } },
  { id: 'pike',     name: 'Silver Tree Pike',  kgMin: 1.5, kgMax: 7,  value: 13, pull: 0.85, stamina: 12, dart: 1.0, spots: ['reeds', 'channel'], hours: [5, 8], rarity: 2, art: { body: '#8fa5a8', belly: '#e6efec', fin: '#5e7476', stripes: 9, shape: 'long' } },
  { id: 'moonbass', name: 'Moon Bass',         kgMin: 0.8, kgMax: 3,  value: 16, pull: 0.65, stamina: 10, dart: 0.7, spots: ['dock', 'channel'], hours: [19, 24], rarity: 3, art: { body: '#4a6fa5', belly: '#dce8f5', fin: '#2c4870', stripes: 3, shape: 'round', glow: true } },
  { id: 'emberkoi', name: 'Ember Scale',       kgMin: 1,   kgMax: 3.5, value: 28, pull: 0.7, stamina: 12, dart: 0.8, spots: ['dock', 'reeds', 'channel'], hours: [18, 21], rarity: 1, art: { body: '#e05a2b', belly: '#ffd9c2', fin: '#a33512', stripes: 2, shape: 'deep', glow: true } },
];

// The bend's rarest guest. It is never in the normal species pools (spots is
// empty so the roller can't pick it): world.js stages a Gilded Koi visit of its
// own at dawn and dusk, and pays it like a small treasure.
export const GILDED_KOI = {
  id: 'gildedkoi', name: 'Gilded Koi', kgMin: 2.2, kgMax: 5.5, value: 46, pull: 0.8, stamina: 15, dart: 0.6,
  spots: [], hours: [0, 24], rarity: 1,
  art: { body: '#e8b23a', belly: '#fff3c8', fin: '#b57716', stripes: 3, shape: 'deep', scales: true, glow: true },
};

// The Gilded Koi event: a chance per fresh cast, only in the cool hours.
export const KOI = { chance: 0.05, beforeHour: 8.5, afterHour: 16.5 };

// Weather: rolled at dawn, may turn once mid-day. biteScale multiplies how soon
// fish commit to the bait; windScale bends every cast; glow lifts glowing
// species off their usual hours in dim light.
export const WEATHER = [
  { id: 'still',     name: 'Still Air',     windScale: 0.35, biteScale: 0.95, glow: 0,   weight: 3 },
  { id: 'breeze',    name: 'Light Breeze',  windScale: 1.0,  biteScale: 1.0,  glow: 0,   weight: 3 },
  { id: 'overcast',  name: 'Grey Overcast', windScale: 1.25, biteScale: 1.2,  glow: 0.5, weight: 2 },
  { id: 'emberfall', name: 'Emberfall',     windScale: 0.7,  biteScale: 1.45, glow: 1,   weight: 1 },
];

// Gear. Rods shape the cast (power) and the reel; lines decide how hard you can pull;
// lures decide how fast fish commit and which ones favour your bait.
export const RODS = [
  { id: 'willow', name: 'Willow Switch',   price: 0,   power: 62,  reel: 1.0, tolerance: 1.0, blurb: 'Grandfather\'s rod. Casts short, forgives little.' },
  { id: 'heron',  name: 'Heron Rod',       price: 120, power: 88,  reel: 1.45, tolerance: 1.2, blurb: 'Long and whippy. Reaches the far channel.' },
  { id: 'deepreel', name: 'Deepwater Reel', price: 400, power: 115, reel: 1.9, tolerance: 1.35, blurb: 'A winch with a handle. Fights the heavy ones.' },
];

export const LINES = [
  { id: 'horsehair', name: 'Braided Horsehair', price: 0,   maxTension: 80,  blurb: 'Snaps if a carp sneezes at it.' },
  { id: 'silk',      name: 'Twilight Silk',     price: 80,  maxTension: 125, blurb: 'Smooth cast, honest hold.' },
  { id: 'steel',     name: 'Steel Leader',      price: 250, maxTension: 195, blurb: 'Heavy in the air, near unbreakable.' },
];

export const LURES = [
  { id: 'worm',    name: 'Garden Worm', price: 0,   bite: 1.0, fancy: 0,   blurb: 'Everything eats it. Nothing rushes to.' },
  { id: 'spinner', name: 'Copper Spinner', price: 60, bite: 1.3, fancy: ['pike', 'darter'], blurb: 'Flashes like a fleeing minnow.' },
  { id: 'glowfly', name: 'Glowfly Lure', price: 180, bite: 1.5, fancy: ['catfish', 'moonbass', 'emberkoi'], blurb: 'Turns dusk into dinner time.' },
];

// One real second equals these in-game minutes while a cast is live.
export const CLOCK = { startHour: 6, endHour: 20, minutesPerSecond: 0.8 };

// Fight tuning: tension dynamics and landing.
export const FIGHT = {
  reelTension: 30,      // base load cranking puts on the line per second
  reelRelief: 0.5,      // fraction of tension the line sheds per second while cranking
  restReliefEase: 1.0,  // fraction of tension shed per second while easing off
  pullTension: 20,      // extra load the fish's pull adds per second
  reelSpeed: 7.5,       // metres of line gathered per second at pull 0
  fishRun: 9,           // metres the fish can take per second at full pull
  landDistance: 2.2,    // metres at which a played-out fish is landed
  strikeWindow: 0.65,   // seconds a true bite stays hittable
  koiWindowScale: 1.4,  // the Gilded Koi rises slowly: a longer strike window
};

export const SAVE_KEY = 'emberbend.save.v1';
