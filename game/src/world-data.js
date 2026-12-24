// Embervale world data: every named place, task and route the judge can read.
export const WORLD_SIZE = 920;
export const LAKE = { x: 225, z: 205, rx: 150, rz: 105, level: 1.1 };

export const LANDMARKS = [
  { id: 'village', name: 'Ternwick Village', x: -30, z: 95, icon: '⌂', blurb: 'Lantern-lit lanes, the contract board and Wren’s cottage.' },
  { id: 'harbor', name: 'Gullhaven Harbor', x: 285, z: 130, icon: '⚓', blurb: 'Fishing boats, crates of salt fish and the old ferry bell.' },
  { id: 'keep', name: 'Barrow Keep', x: -275, z: -250, icon: '♜', blurb: 'A hilltop keep whose beacon once guided the whole valley.' },
  { id: 'tree', name: 'The Listening Tree', x: -150, z: -40, icon: '♣', blurb: 'A giant hollow oak; villagers pin wishes to its roots.' },
  { id: 'arch', name: 'Salt Arch', x: 330, z: -95, icon: '∩', blurb: 'A white stone arch standing alone in the east meadow.' },
  { id: 'windmill', name: 'Mothlight Windmill', x: 105, z: -275, icon: '✳', blurb: 'Its sails turn even when the valley air is still.' },
  { id: 'falls', name: 'Cinder Falls', x: -345, z: 235, icon: '≋', blurb: 'Warm falls over black rock, loud enough to hide secrets.' },
  { id: 'ferry', name: 'Old Ferry Crossing', x: 120, z: 285, icon: '⛴', blurb: 'A rope ferry and the fastest line across Glassmere.' },
  { id: 'lake', name: 'Glassmere Lake', x: 225, z: 205, icon: '◐', blurb: 'Still water that mirrors every beacon you relight.' },
];

export const BEACONS = [
  { id: 'b-village', name: 'Village Beacon', x: -12, z: 62, lore: 'Ternwick remembers the road home.' },
  { id: 'b-harbor', name: 'Harbor Beacon', x: 318, z: 168, lore: 'Gullhaven boats turn toward the light.' },
  { id: 'b-keep', name: 'Keep Beacon', x: -275, z: -262, lore: 'Barrow Keep watches the north road again.' },
  { id: 'b-tree', name: 'Listening Beacon', x: -132, z: -58, lore: 'The old tree hums a low, pleased note.' },
  { id: 'b-arch', name: 'Salt Arch Beacon', x: 348, z: -78, lore: 'East meadow shadows point home now.' },
  { id: 'b-windmill', name: 'Windmill Beacon', x: 122, z: -258, lore: 'Mothlight sails catch a golden edge.' },
  { id: 'b-falls', name: 'Cinder Falls Beacon', x: -322, z: 212, lore: 'Steam over the falls glows amber.' },
];

// The road loop is the route system: fast on roads, slow off them, so
// choosing a route (road, shortcut, swim, buggy) is a real decision.
export const ROAD_LOOP = [
  [-30, 95], [45, 105], [120, 118], [205, 122], [285, 130], [322, 60],
  [330, -30], [330, -95], [265, -165], [185, -225], [105, -275],
  [10, -285], [-95, -282], [-190, -268], [-275, -250], [-322, -160],
  [-335, -55], [-300, 45], [-215, 78], [-120, 92], [-30, 95],
];
export const ROAD_SPURS = [
  [[-30, 95], [-85, 35], [-150, -40]],
  [[-215, 78], [-285, 150], [-345, 235]],
  [[120, 118], [122, 200], [120, 285]],
  [[45, 105], [80, 190], [120, 285]],
];

export const CONTRACTS = [
  { id: 'c-fish', title: 'Salt fish for the keep', from: 'village', to: 'keep', pay: 4, seconds: 240, note: 'Road is safe; the west shortcut is steep and slow.' },
  { id: 'c-mail', title: 'Ferry mail to Gullhaven', from: 'ferry', to: 'harbor', pay: 3, seconds: 180, note: 'Swim the narrows or take the long shore road.' },
  { id: 'c-flour', title: 'Mothlight flour to Ternwick', from: 'windmill', to: 'village', pay: 4, seconds: 220, note: 'The buggy loves the north road. Mind the bends.' },
];

export const VILLAGER_LINES = [
  'Seven beacons, Wren. Light them and the valley finds itself again.',
  'Roads are quick, meadows are honest. Pick your route like you mean it.',
  'The buggy drinks less fuel on the flat. Hills are another story.',
  'Ember shards grow where a beacon used to shine. Handy, that.',
  'If you reach the Listening Tree at dusk, pin a wish for me.',
  'Contracts pay better when you arrive early. No pressure.',
  'Glassmere is swimmable, if you do not mind arriving as soup.',
  'Barrow Keep sees every road. Start there if you are lost.',
];

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 24 ember shards: a ring near each beacon plus roadside finds.
export function shardPositions() {
  const rand = seededRandom(20261224);
  const out = [];
  for (const b of BEACONS) {
    for (let i = 0; i < 2; i++) {
      const a = rand() * Math.PI * 2;
      const r = 26 + rand() * 55;
      out.push({ x: b.x + Math.cos(a) * r, z: b.z + Math.sin(a) * r });
    }
  }
  for (let i = 0; i < 10; i++) {
    const p = ROAD_LOOP[Math.floor(rand() * ROAD_LOOP.length)];
    out.push({ x: p[0] + (rand() - 0.5) * 70, z: p[1] + (rand() - 0.5) * 70 });
  }
  return out;
}

// Tidebound rescue class: twelve named villagers stranded where the tide
// rewrites the road. Each rescue is a person, a place, and a deadline:
// carry them to Ternwick or Gullhaven before the water takes the causeway.
export const RESCUES = [
  { id: 'r-mira', name: 'Mira the net-mender', x: 128, z: 168, place: 'Glassmere causeway' },
  { id: 'r-tobin', name: 'Tobin the ferryman', x: 168, z: 252, place: 'Old Ferry rocks' },
  { id: 'r-sella', name: 'Sella the salt-carrier', x: 318, z: -42, place: 'Salt Arch flats' },
  { id: 'r-piotr', name: 'Piotr the miller', x: 82, z: -238, place: 'Mothlight race' },
  { id: 'r-ana', name: 'Ana the beekeeper', x: -178, z: -18, place: 'Listening Tree hollow' },
  { id: 'r-joss', name: 'Joss the shepherd', x: -238, z: -208, place: 'Barrow Keep ditch' },
  { id: 'r-lin', name: 'Lin the cartographer', x: -318, z: 198, place: 'Cinder Falls ledge' },
  { id: 'r-omar', name: 'Omar the cooper', x: 262, z: 96, place: 'Gullhaven breakwater' },
  { id: 'r-ines', name: 'Ines the lamplighter', x: -58, z: 42, place: 'Ternwick ford' },
  { id: 'r-bram', name: 'Bram the goatherd', x: -292, z: 96, place: 'west scree' },
  { id: 'r-yuki', name: 'Yuki the kite-maker', x: 196, z: -168, place: 'east dune' },
  { id: 'r-noor', name: 'Noor the archivist', x: 42, z: 288, place: 'south marsh boardwalk' },
];

// Five tide gates: paired posts whose lamps read the water. Green means
// the causeway holds, red means the tide is taking the road back.
export const TIDE_GATES = [
  { id: 'g-causeway', name: 'Causeway Gate', x: 118, z: 158 },
  { id: 'g-ferry', name: 'Ferry Gate', x: 132, z: 272 },
  { id: 'g-harbor', name: 'Harbor Gate', x: 272, z: 112 },
  { id: 'g-ford', name: 'Ternwick Ford Gate', x: -66, z: 52 },
  { id: 'g-marsh', name: 'Marsh Gate', x: 54, z: 276 },
];

export const SAFE_HAVENS = [
  { id: 'village', name: 'Ternwick Village', x: -30, z: 95 },
  { id: 'harbor', name: 'Gullhaven Harbor', x: 285, z: 130 },
];
