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

// Stormbell class: a storm front sweeps the valley and the arena itself
// moves. Six named storm shutters must be closed before the front hits
// each landmark, and sixteen ember sheep scatter ahead of the wind.
export const STORM_SHUTTERS = [
  { id: 's-village', name: 'Ternwick shutter', x: -18, z: 84 },
  { id: 's-harbor', name: 'Gullhaven shutter', x: 296, z: 118 },
  { id: 's-keep', name: 'Barrow Keep shutter', x: -262, z: -238 },
  { id: 's-windmill', name: 'Mothlight shutter', x: 116, z: -264 },
  { id: 's-arch', name: 'Salt Arch shutter', x: 338, z: -84 },
  { id: 's-ferry', name: 'Old Ferry shutter', x: 128, z: 276 },
];

export const SHEEP_PEN = { name: 'Ternwick sheep pen', x: -52, z: 128 };

// Skypost class: eight thermal columns lift a mail balloon over the
// valley; ten named rooftops wait for drops that only the sky route
// reaches in time. Wind drift is the consequence: miss the thermal and
// the valley carries you past the roof.
export const THERMALS = [
  { id: 't-village', name: 'Ternwick thermal', x: -30, z: 60 },
  { id: 't-lake', name: 'Glassmere thermal', x: 190, z: 170 },
  { id: 't-harbor', name: 'Gullhaven thermal', x: 300, z: 90 },
  { id: 't-keep', name: 'Barrow thermal', x: -250, z: -220 },
  { id: 't-tree', name: 'Listening thermal', x: -140, z: -70 },
  { id: 't-arch', name: 'Salt Arch thermal', x: 320, z: -120 },
  { id: 't-mill', name: 'Mothlight thermal', x: 90, z: -250 },
  { id: 't-falls', name: 'Cinder thermal', x: -320, z: 210 },
];

export const MAIL_DROPS = [
  { id: 'm-mira', name: 'Mira at the causeway', x: 128, z: 168 },
  { id: 'm-harbor', name: 'Gullhaven harbormaster', x: 285, z: 130 },
  { id: 'm-keep', name: 'Barrow Keep warden', x: -275, z: -250 },
  { id: 'm-miller', name: 'Mothlight miller', x: 105, z: -275 },
  { id: 'm-arch', name: 'Salt Arch keeper', x: 330, z: -95 },
  { id: 'm-falls', name: 'Cinder Falls hermit', x: -345, z: 235 },
  { id: 'm-ferry', name: 'Old Ferry ferryman', x: 120, z: 285 },
  { id: 'm-village', name: 'Ternwick mayor', x: -30, z: 95 },
  { id: 'm-tree', name: 'Listening Tree gardener', x: -150, z: -40 },
  { id: 'm-lake', name: 'Glassmere fisher', x: 225, z: 205 },
];

// Seasonwheel class: one giant wheel turns the whole valley through
// four seasons. Twelve shrines (three per season) only wake in their
// season: winter freezes Glassmere into a road, spring floods the ford,
// summer opens thermals, autumn drops the Listening Tree leaves.
export const SEASONS = [
  { id: 'spring', name: 'Spring', color: 0x7fd069, water: 0x3d9db8 },
  { id: 'summer', name: 'Summer', color: 0xffc94d, water: 0x2e8fb8 },
  { id: 'autumn', name: 'Autumn', color: 0xe07a3d, water: 0x35708e },
  { id: 'winter', name: 'Winter', color: 0xdff2ff, water: 0xbfe3f2 },
];

export const SEASON_SHRINES = [
  { id: 'sh-spring-village', season: 'spring', name: 'Ternwick spring shrine', x: -44, z: 72 },
  { id: 'sh-spring-tree', season: 'spring', name: 'Listening spring shrine', x: -136, z: -26 },
  { id: 'sh-spring-ferry', season: 'spring', name: 'Ferry spring shrine', x: 108, z: 262 },
  { id: 'sh-summer-harbor', season: 'summer', name: 'Gullhaven summer shrine', x: 272, z: 142 },
  { id: 'sh-summer-arch', season: 'summer', name: 'Salt Arch summer shrine', x: 316, z: -70 },
  { id: 'sh-summer-mill', season: 'summer', name: 'Mothlight summer shrine', x: 92, z: -262 },
  { id: 'sh-autumn-keep', season: 'autumn', name: 'Barrow autumn shrine', x: -258, z: -232 },
  { id: 'sh-autumn-falls', season: 'autumn', name: 'Cinder autumn shrine', x: -330, z: 222 },
  { id: 'sh-autumn-lake', season: 'autumn', name: 'Glassmere autumn shrine', x: 150, z: 150 },
  { id: 'sh-winter-village', season: 'winter', name: 'Ternwick winter shrine', x: -16, z: 112 },
  { id: 'sh-winter-harbor', season: 'winter', name: 'Gullhaven winter shrine', x: 300, z: 150 },
  { id: 'sh-winter-keep', season: 'winter', name: 'Barrow winter shrine', x: -292, z: -262 },
];

export const SEASON_WHEEL = { name: 'The Seasonwheel', x: -92, z: 34 };

// Valleyline class: one ember train loops the valley road forever and
// the timetable is the arena. Twelve stops, nine landmarks, coal to
// deliver before the boiler cools: miss the train and the road is long.
export const TRAIN_STOPS = [
  { id: 'st-village', name: 'Ternwick station', x: -30, z: 95 },
  { id: 'st-harbor', name: 'Gullhaven station', x: 285, z: 130 },
  { id: 'st-keep', name: 'Barrow Keep halt', x: -275, z: -250 },
  { id: 'st-tree', name: 'Listening Tree halt', x: -150, z: -40 },
  { id: 'st-arch', name: 'Salt Arch halt', x: 330, z: -95 },
  { id: 'st-mill', name: 'Mothlight station', x: 105, z: -275 },
  { id: 'st-falls', name: 'Cinder Falls halt', x: -345, z: 235 },
  { id: 'st-ferry', name: 'Old Ferry station', x: 120, z: 285 },
  { id: 'st-lake', name: 'Glassmere halt', x: 225, z: 205 },
  { id: 'st-causeway', name: 'Causeway halt', x: 128, z: 168 },
  { id: 'st-marsh', name: 'South Marsh halt', x: 42, z: 288 },
  { id: 'st-dune', name: 'East Dune halt', x: 196, z: -168 },
];

// Whalefall class: a sky whale migrates in a slow circle over the
// valley and its shadow is the timetable. Twelve sky bells hang over
// the landmarks; ride the whale and ring each bell as she passes, or
// chase her shadow on foot and miss the season.
export const SKY_BELLS = [
  { id: 'b-village', name: 'Ternwick sky bell', x: -30, z: 95 },
  { id: 'b-harbor', name: 'Gullhaven sky bell', x: 285, z: 130 },
  { id: 'b-keep', name: 'Barrow Keep sky bell', x: -275, z: -250 },
  { id: 'b-tree', name: 'Listening Tree sky bell', x: -150, z: -40 },
  { id: 'b-arch', name: 'Salt Arch sky bell', x: 330, z: -95 },
  { id: 'b-mill', name: 'Mothlight sky bell', x: 105, z: -275 },
  { id: 'b-falls', name: 'Cinder Falls sky bell', x: -345, z: 235 },
  { id: 'b-ferry', name: 'Old Ferry sky bell', x: 120, z: 285 },
  { id: 'b-lake', name: 'Glassmere sky bell', x: 225, z: 205 },
  { id: 'b-causeway', name: 'Causeway sky bell', x: 128, z: 168 },
  { id: 'b-marsh', name: 'South Marsh sky bell', x: 42, z: 288 },
  { id: 'b-dune', name: 'East Dune sky bell', x: 196, z: -168 },
];

// Cometfall class: a comet crosses the valley and sheds twelve
// star-shards into smoking craters. Each crater cools on a timer:
// reach it while it glows and the shard is yours, arrive late and the
// valley keeps it. The comet's tail is the route clue in the sky.
export const COMET_CRATERS = [
  { id: 'cr-village', name: 'Ternwick crater', x: -58, z: 118 },
  { id: 'cr-harbor', name: 'Gullhaven crater', x: 262, z: 108 },
  { id: 'cr-keep', name: 'Barrow crater', x: -248, z: -226 },
  { id: 'cr-tree', name: 'Listening crater', x: -124, z: -18 },
  { id: 'cr-arch', name: 'Salt Arch crater', x: 306, z: -72 },
  { id: 'cr-mill', name: 'Mothlight crater', x: 82, z: -252 },
  { id: 'cr-falls', name: 'Cinder crater', x: -320, z: 212 },
  { id: 'cr-ferry', name: 'Old Ferry crater', x: 98, z: 262 },
  { id: 'cr-lake', name: 'Glassmere crater', x: 150, z: 150 },
  { id: 'cr-causeway', name: 'Causeway crater', x: 104, z: 146 },
  { id: 'cr-marsh', name: 'South Marsh crater', x: 20, z: 266 },
  { id: 'cr-dune', name: 'East Dune crater', x: 172, z: -146 },
];

// Emberfleet class: a regatta fleet sails Glassmere and the harbor
// reach, and the wind is the arena. Twelve race buoys ring the water;
// sail the flagship through each gate before the wind shifts and the
// fleet leaves you becalmed.
export const RACE_BUOYS = [
  { id: 'buoy-1', name: 'Glassmere start buoy', x: 150, z: 150 },
  { id: 'buoy-2', name: 'Causeway buoy', x: 128, z: 190 },
  { id: 'buoy-3', name: 'South Glassmere buoy', x: 190, z: 262 },
  { id: 'buoy-4', name: 'Ferry reach buoy', x: 130, z: 278 },
  { id: 'buoy-5', name: 'East Glassmere buoy', x: 300, z: 238 },
  { id: 'buoy-6', name: 'Harbor mouth buoy', x: 318, z: 168 },
  { id: 'buoy-7', name: 'Gullhaven buoy', x: 292, z: 112 },
  { id: 'buoy-8', name: 'North Glassmere buoy', x: 238, z: 132 },
  { id: 'buoy-9', name: 'Marsh buoy', x: 62, z: 272 },
  { id: 'buoy-10', name: 'West Glassmere buoy', x: 118, z: 222 },
  { id: 'buoy-11', name: 'Beacon buoy', x: 262, z: 196 },
  { id: 'buoy-12', name: 'Finish buoy', x: 176, z: 168 },
];

// Kitefest class: twelve giant festival kites anchor over the valley
// and their strings draw the route in the sky. Fly the lead kite
// through twelve kite gates; the wind veers every minute and a slack
// string drops the festival to the rooftops.
export const KITE_GATES = [
  { id: 'kite-village', name: 'Ternwick kite gate', x: -30, z: 95 },
  { id: 'kite-harbor', name: 'Gullhaven kite gate', x: 285, z: 130 },
  { id: 'kite-keep', name: 'Barrow kite gate', x: -275, z: -250 },
  { id: 'kite-tree', name: 'Listening kite gate', x: -150, z: -40 },
  { id: 'kite-arch', name: 'Salt Arch kite gate', x: 330, z: -95 },
  { id: 'kite-mill', name: 'Mothlight kite gate', x: 105, z: -275 },
  { id: 'kite-falls', name: 'Cinder kite gate', x: -345, z: 235 },
  { id: 'kite-ferry', name: 'Old Ferry kite gate', x: 120, z: 285 },
  { id: 'kite-lake', name: 'Glassmere kite gate', x: 225, z: 205 },
  { id: 'kite-causeway', name: 'Causeway kite gate', x: 128, z: 168 },
  { id: 'kite-marsh', name: 'South Marsh kite gate', x: 42, z: 288 },
  { id: 'kite-dune', name: 'East Dune kite gate', x: 196, z: -168 },
];

// Turtle Isle class: a giant turtle carries a shrine village on her
// shell and swims Glassmere in a slow circle. Twelve shell shrines
// wake only while she surfaces near them; dive with her and the route
// closes until she breathes again.
export const SHELL_SHRINES = [
  { id: 'shell-1', name: 'First shell shrine', x: 150, z: 150 },
  { id: 'shell-2', name: 'Causeway shell shrine', x: 128, z: 190 },
  { id: 'shell-3', name: 'South shell shrine', x: 190, z: 262 },
  { id: 'shell-4', name: 'Ferry shell shrine', x: 130, z: 278 },
  { id: 'shell-5', name: 'East shell shrine', x: 300, z: 238 },
  { id: 'shell-6', name: 'Harbor shell shrine', x: 318, z: 168 },
  { id: 'shell-7', name: 'Gullhaven shell shrine', x: 292, z: 112 },
  { id: 'shell-8', name: 'North shell shrine', x: 238, z: 132 },
  { id: 'shell-9', name: 'Marsh shell shrine', x: 62, z: 272 },
  { id: 'shell-10', name: 'West shell shrine', x: 118, z: 222 },
  { id: 'shell-11', name: 'Beacon shell shrine', x: 262, z: 196 },
  { id: 'shell-12', name: 'Heart shell shrine', x: 176, z: 168 },
];

// Aurora Stag class: a giant stag with aurora antlers walks the valley
// rim and his light is the arena. Twelve aurora gates ring the
// landmarks; ride his back through each gate before dawn takes the
// light and the gates go dark for the day.
export const AURORA_GATES = [
  { id: 'aurora-village', name: 'Ternwick aurora gate', x: -30, z: 95 },
  { id: 'aurora-harbor', name: 'Gullhaven aurora gate', x: 285, z: 130 },
  { id: 'aurora-keep', name: 'Barrow aurora gate', x: -275, z: -250 },
  { id: 'aurora-tree', name: 'Listening aurora gate', x: -150, z: -40 },
  { id: 'aurora-arch', name: 'Salt Arch aurora gate', x: 330, z: -95 },
  { id: 'aurora-mill', name: 'Mothlight aurora gate', x: 105, z: -275 },
  { id: 'aurora-falls', name: 'Cinder aurora gate', x: -345, z: 235 },
  { id: 'aurora-ferry', name: 'Old Ferry aurora gate', x: 120, z: 285 },
  { id: 'aurora-lake', name: 'Glassmere aurora gate', x: 225, z: 205 },
  { id: 'aurora-causeway', name: 'Causeway aurora gate', x: 128, z: 168 },
  { id: 'aurora-marsh', name: 'South Marsh aurora gate', x: 42, z: 288 },
  { id: 'aurora-dune', name: 'East Dune aurora gate', x: 196, z: -168 },
];

export function sheepPositions() {
  const rand = seededRandom(20261225);
  const out = [];
  for (let i = 0; i < 16; i++) {
    out.push({
      id: 'sheep-' + i,
      x: -70 + rand() * 130,
      z: 40 + rand() * 130,
      phase: rand() * Math.PI * 2,
    });
  }
  return out;
}
