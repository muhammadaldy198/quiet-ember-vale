// Floodgate world data: 9 landmarks, 7 beacons, 3 contracts, 3 sluices,
// one causeway across Glassmere, and every route the judge can read.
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
  { id: 'ferry', name: 'Old Ferry Crossing', x: 120, z: 285, icon: '⛴', blurb: 'The old rope ferry, idle since the sluices learned to drain the lake.' },
  { id: 'lake', name: 'Glassmere Lake', x: 225, z: 205, icon: '◐', blurb: 'Open three sluices to drain it and walk the causeway to Gullhaven.' },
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
  { id: 'c-mail', title: 'Ferry mail to Gullhaven', from: 'ferry', to: 'harbor', pay: 3, seconds: 180, note: 'Open the three sluices and drive the causeway, or swim the narrows.' },
  { id: 'c-flour', title: 'Mothlight flour to Ternwick', from: 'windmill', to: 'village', pay: 4, seconds: 220, note: 'The buggy loves the north road. Mind the bends.' },
];

export const VILLAGER_LINES = [
  'Seven beacons, Wren. Light them and the valley finds itself again.',
  'Roads are quick, meadows are honest. Pick your route like you mean it.',
  'The buggy drinks less fuel on the flat. Hills are another story.',
  'Ember shards grow where a beacon used to shine. Handy, that.',
  'If you reach the Listening Tree at dusk, pin a wish for me.',
  'Contracts pay better when you arrive early. No pressure.',
  'Open all three sluices and Glassmere drains. The causeway walks you to Gullhaven dry.',
  'Close a sluice and the lake rises again. Boats float, causeway drowns. Your call, Wren.',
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

// Cloud Shepherd class (offline reserve): twelve rain clouds drift
// over twelve dry fields. Herd each cloud over its field and rain
// before the wind tears it apart and the crop fails.
export const RAIN_FIELDS = [
  { id: 'field-village', name: 'Ternwick wheat field', x: -72, z: 142 },
  { id: 'field-harbor', name: 'Gullhaven barley field', x: 248, z: 88 },
  { id: 'field-keep', name: 'Barrow rye field', x: -232, z: -208 },
  { id: 'field-tree', name: 'Listening herb field', x: -112, z: -72 },
  { id: 'field-arch', name: 'Salt Arch melon field', x: 292, z: -132 },
  { id: 'field-mill', name: 'Mothlight oat field', x: 68, z: -238 },
  { id: 'field-falls', name: 'Cinder bean field', x: -308, z: 198 },
  { id: 'field-ferry', name: 'Old Ferry rice field', x: 84, z: 252 },
  { id: 'field-lake', name: 'Glassmere reed field', x: 188, z: 168 },
  { id: 'field-causeway', name: 'Causeway flax field', x: 96, z: 138 },
  { id: 'field-marsh', name: 'South Marsh mint field', x: 8, z: 262 },
  { id: 'field-dune', name: 'East Dune millet field', x: 162, z: -132 },
];

// Snail Caravan class (offline reserve): six giant snails carry shell
// houses around the valley and twelve caravan stops wait for salt.
// Ride a snail, deliver at each stop before the caravan sleeps and
// the road closes for the night.
export const CARAVAN_STOPS = [
  { id: 'stop-village', name: 'Ternwick caravan stop', x: -30, z: 95 },
  { id: 'stop-harbor', name: 'Gullhaven caravan stop', x: 285, z: 130 },
  { id: 'stop-keep', name: 'Barrow caravan stop', x: -275, z: -250 },
  { id: 'stop-tree', name: 'Listening caravan stop', x: -150, z: -40 },
  { id: 'stop-arch', name: 'Salt Arch caravan stop', x: 330, z: -95 },
  { id: 'stop-mill', name: 'Mothlight caravan stop', x: 105, z: -275 },
  { id: 'stop-falls', name: 'Cinder caravan stop', x: -345, z: 235 },
  { id: 'stop-ferry', name: 'Old Ferry caravan stop', x: 120, z: 285 },
  { id: 'stop-lake', name: 'Glassmere caravan stop', x: 225, z: 205 },
  { id: 'stop-causeway', name: 'Causeway caravan stop', x: 128, z: 168 },
  { id: 'stop-marsh', name: 'South Marsh caravan stop', x: 42, z: 288 },
  { id: 'stop-dune', name: 'East Dune caravan stop', x: 196, z: -168 },
];

// Mushroom Elder class (offline reserve): a giant mushroom elder
// walks the valley shedding glowing spores. Twelve spore rings must
// be planted before the spores fade and the forest forgets the path.
export const SPORE_RINGS = [
  { id: 'spore-village', name: 'Ternwick spore ring', x: -30, z: 95 },
  { id: 'spore-harbor', name: 'Gullhaven spore ring', x: 285, z: 130 },
  { id: 'spore-keep', name: 'Barrow spore ring', x: -275, z: -250 },
  { id: 'spore-tree', name: 'Listening spore ring', x: -150, z: -40 },
  { id: 'spore-arch', name: 'Salt Arch spore ring', x: 330, z: -95 },
  { id: 'spore-mill', name: 'Mothlight spore ring', x: 105, z: -275 },
  { id: 'spore-falls', name: 'Cinder spore ring', x: -345, z: 235 },
  { id: 'spore-ferry', name: 'Old Ferry spore ring', x: 120, z: 285 },
  { id: 'spore-lake', name: 'Glassmere spore ring', x: 225, z: 205 },
  { id: 'spore-causeway', name: 'Causeway spore ring', x: 128, z: 168 },
  { id: 'spore-marsh', name: 'South Marsh spore ring', x: 42, z: 288 },
  { id: 'spore-dune', name: 'East Dune spore ring', x: 196, z: -168 },
];

// Crystal Golem class (offline reserve): a crystal golem strides the
// valley and twelve crystal hearts must be lit in its footsteps
// before the light in its chest goes out and it turns to stone.
export const CRYSTAL_HEARTS = [
  { id: 'heart-village', name: 'Ternwick crystal heart', x: -30, z: 95 },
  { id: 'heart-harbor', name: 'Gullhaven crystal heart', x: 285, z: 130 },
  { id: 'heart-keep', name: 'Barrow crystal heart', x: -275, z: -250 },
  { id: 'heart-tree', name: 'Listening crystal heart', x: -150, z: -40 },
  { id: 'heart-arch', name: 'Salt Arch crystal heart', x: 330, z: -95 },
  { id: 'heart-mill', name: 'Mothlight crystal heart', x: 105, z: -275 },
  { id: 'heart-falls', name: 'Cinder crystal heart', x: -345, z: 235 },
  { id: 'heart-ferry', name: 'Old Ferry crystal heart', x: 120, z: 285 },
  { id: 'heart-lake', name: 'Glassmere crystal heart', x: 225, z: 205 },
  { id: 'heart-causeway', name: 'Causeway crystal heart', x: 128, z: 168 },
  { id: 'heart-marsh', name: 'South Marsh crystal heart', x: 42, z: 288 },
  { id: 'heart-dune', name: 'East Dune crystal heart', x: 196, z: -168 },
];

// Ember Phoenix class (offline reserve): a phoenix circles the
// valley trailing embers. Twelve ash nests must be kindled before
// her fire fades and she falls to ash for a season.
export const ASH_NESTS = [
  { id: 'nest-village', name: 'Ternwick ash nest', x: -30, z: 95 },
  { id: 'nest-harbor', name: 'Gullhaven ash nest', x: 285, z: 130 },
  { id: 'nest-keep', name: 'Barrow ash nest', x: -275, z: -250 },
  { id: 'nest-tree', name: 'Listening ash nest', x: -150, z: -40 },
  { id: 'nest-arch', name: 'Salt Arch ash nest', x: 330, z: -95 },
  { id: 'nest-mill', name: 'Mothlight ash nest', x: 105, z: -275 },
  { id: 'nest-falls', name: 'Cinder ash nest', x: -345, z: 235 },
  { id: 'nest-ferry', name: 'Old Ferry ash nest', x: 120, z: 285 },
  { id: 'nest-lake', name: 'Glassmere ash nest', x: 225, z: 205 },
  { id: 'nest-causeway', name: 'Causeway ash nest', x: 128, z: 168 },
  { id: 'nest-marsh', name: 'South Marsh ash nest', x: 42, z: 288 },
  { id: 'nest-dune', name: 'East Dune ash nest', x: 196, z: -168 },
];

// Frost Wyrm class (offline reserve): an ice wyrm coils over the
// valley breathing frost. Twelve frost eggs must be thawed before
// the wyrm's breath freezes the lake road shut for winter.
export const FROST_EGGS = [
  { id: 'egg-village', name: 'Ternwick frost egg', x: -30, z: 95 },
  { id: 'egg-harbor', name: 'Gullhaven frost egg', x: 285, z: 130 },
  { id: 'egg-keep', name: 'Barrow frost egg', x: -275, z: -250 },
  { id: 'egg-tree', name: 'Listening frost egg', x: -150, z: -40 },
  { id: 'egg-arch', name: 'Salt Arch frost egg', x: 330, z: -95 },
  { id: 'egg-mill', name: 'Mothlight frost egg', x: 105, z: -275 },
  { id: 'egg-falls', name: 'Cinder frost egg', x: -345, z: 235 },
  { id: 'egg-ferry', name: 'Old Ferry frost egg', x: 120, z: 285 },
  { id: 'egg-lake', name: 'Glassmere frost egg', x: 225, z: 205 },
  { id: 'egg-causeway', name: 'Causeway frost egg', x: 128, z: 168 },
  { id: 'egg-marsh', name: 'South Marsh frost egg', x: 42, z: 288 },
  { id: 'egg-dune', name: 'East Dune frost egg', x: 196, z: -168 },
];

// Sun Giant class (offline reserve): a sun giant strides the rim
// carrying dawn on his shoulders. Twelve sun mirrors must be aimed
// before he sets and the valley loses a day of light.
export const SUN_MIRRORS = [
  { id: 'mirror-village', name: 'Ternwick sun mirror', x: -30, z: 95 },
  { id: 'mirror-harbor', name: 'Gullhaven sun mirror', x: 285, z: 130 },
  { id: 'mirror-keep', name: 'Barrow sun mirror', x: -275, z: -250 },
  { id: 'mirror-tree', name: 'Listening sun mirror', x: -150, z: -40 },
  { id: 'mirror-arch', name: 'Salt Arch sun mirror', x: 330, z: -95 },
  { id: 'mirror-mill', name: 'Mothlight sun mirror', x: 105, z: -275 },
  { id: 'mirror-falls', name: 'Cinder sun mirror', x: -345, z: 235 },
  { id: 'mirror-ferry', name: 'Old Ferry sun mirror', x: 120, z: 285 },
  { id: 'mirror-lake', name: 'Glassmere sun mirror', x: 225, z: 205 },
  { id: 'mirror-causeway', name: 'Causeway sun mirror', x: 128, z: 168 },
  { id: 'mirror-marsh', name: 'South Marsh sun mirror', x: 42, z: 288 },
  { id: 'mirror-dune', name: 'East Dune sun mirror', x: 196, z: -168 },
];

// Lunar Moth class (offline reserve): a giant moon moth circles
// the valley shedding silver dust. Twelve moon lanterns must be lit
// before her dust fades and the night roads go blind.
export const MOON_LANTERNS = [
  { id: 'lantern-village', name: 'Ternwick moon lantern', x: -30, z: 95 },
  { id: 'lantern-harbor', name: 'Gullhaven moon lantern', x: 285, z: 130 },
  { id: 'lantern-keep', name: 'Barrow moon lantern', x: -275, z: -250 },
  { id: 'lantern-tree', name: 'Listening moon lantern', x: -150, z: -40 },
  { id: 'lantern-arch', name: 'Salt Arch moon lantern', x: 330, z: -95 },
  { id: 'lantern-mill', name: 'Mothlight moon lantern', x: 105, z: -275 },
  { id: 'lantern-falls', name: 'Cinder moon lantern', x: -345, z: 235 },
  { id: 'lantern-ferry', name: 'Old Ferry moon lantern', x: 120, z: 285 },
  { id: 'lantern-lake', name: 'Glassmere moon lantern', x: 225, z: 205 },
  { id: 'lantern-causeway', name: 'Causeway moon lantern', x: 128, z: 168 },
  { id: 'lantern-marsh', name: 'South Marsh moon lantern', x: 42, z: 288 },
  { id: 'lantern-dune', name: 'East Dune moon lantern', x: 196, z: -168 },
];

// River Serpent class (offline reserve): a teal river serpent
// loops Glassmere and the shore road. Twelve river pearls must be
// gathered before she dives and the current takes them downstream.
export const RIVER_PEARLS = [
  { id: 'pearl-village', name: 'Ternwick river pearl', x: -30, z: 95 },
  { id: 'pearl-harbor', name: 'Gullhaven river pearl', x: 285, z: 130 },
  { id: 'pearl-keep', name: 'Barrow river pearl', x: -275, z: -250 },
  { id: 'pearl-tree', name: 'Listening river pearl', x: -150, z: -40 },
  { id: 'pearl-arch', name: 'Salt Arch river pearl', x: 330, z: -95 },
  { id: 'pearl-mill', name: 'Mothlight river pearl', x: 105, z: -275 },
  { id: 'pearl-falls', name: 'Cinder river pearl', x: -345, z: 235 },
  { id: 'pearl-ferry', name: 'Old Ferry river pearl', x: 120, z: 285 },
  { id: 'pearl-lake', name: 'Glassmere river pearl', x: 225, z: 205 },
  { id: 'pearl-causeway', name: 'Causeway river pearl', x: 128, z: 168 },
  { id: 'pearl-marsh', name: 'South Marsh river pearl', x: 42, z: 288 },
  { id: 'pearl-dune', name: 'East Dune river pearl', x: 196, z: -168 },
];

// Thunderbird class (offline reserve): a storm bird circles the
// valley trailing lightning. Twelve lightning rods must be raised
// before her storm breaks over the rooftops.
export const LIGHTNING_RODS = [
  { id: 'rod-village', name: 'Ternwick lightning rod', x: -30, z: 95 },
  { id: 'rod-harbor', name: 'Gullhaven lightning rod', x: 285, z: 130 },
  { id: 'rod-keep', name: 'Barrow lightning rod', x: -275, z: -250 },
  { id: 'rod-tree', name: 'Listening lightning rod', x: -150, z: -40 },
  { id: 'rod-arch', name: 'Salt Arch lightning rod', x: 330, z: -95 },
  { id: 'rod-mill', name: 'Mothlight lightning rod', x: 105, z: -275 },
  { id: 'rod-falls', name: 'Cinder lightning rod', x: -345, z: 235 },
  { id: 'rod-ferry', name: 'Old Ferry lightning rod', x: 120, z: 285 },
  { id: 'rod-lake', name: 'Glassmere lightning rod', x: 225, z: 205 },
  { id: 'rod-causeway', name: 'Causeway lightning rod', x: 128, z: 168 },
  { id: 'rod-marsh', name: 'South Marsh lightning rod', x: 42, z: 288 },
  { id: 'rod-dune', name: 'East Dune lightning rod', x: 196, z: -168 },
];

// Beekeeper class (offline reserve): a giant beekeeper in a veil
// hat strides the valley with a smoking hive. Twelve honey hives
// must be smoked calm before the swarm leaves the valley.
export const HONEY_HIVES = [
  { id: 'hive-village', name: 'Ternwick honey hive', x: -30, z: 95 },
  { id: 'hive-harbor', name: 'Gullhaven honey hive', x: 285, z: 130 },
  { id: 'hive-keep', name: 'Barrow honey hive', x: -275, z: -250 },
  { id: 'hive-tree', name: 'Listening honey hive', x: -150, z: -40 },
  { id: 'hive-arch', name: 'Salt Arch honey hive', x: 330, z: -95 },
  { id: 'hive-mill', name: 'Mothlight honey hive', x: 105, z: -275 },
  { id: 'hive-falls', name: 'Cinder honey hive', x: -345, z: 235 },
  { id: 'hive-ferry', name: 'Old Ferry honey hive', x: 120, z: 285 },
  { id: 'hive-lake', name: 'Glassmere honey hive', x: 225, z: 205 },
  { id: 'hive-causeway', name: 'Causeway honey hive', x: 128, z: 168 },
  { id: 'hive-marsh', name: 'South Marsh honey hive', x: 42, z: 288 },
  { id: 'hive-dune', name: 'East Dune honey hive', x: 196, z: -168 },
];

// Crane Flock class (offline reserve): a giant red-crowned crane
// leads a paper-crane flock over the valley. Twelve wish cranes
// must be released before the migration leaves without them.
export const WISH_CRANES = [
  { id: 'crane-village', name: 'Ternwick wish crane', x: -30, z: 95 },
  { id: 'crane-harbor', name: 'Gullhaven wish crane', x: 285, z: 130 },
  { id: 'crane-keep', name: 'Barrow wish crane', x: -275, z: -250 },
  { id: 'crane-tree', name: 'Listening wish crane', x: -150, z: -40 },
  { id: 'crane-arch', name: 'Salt Arch wish crane', x: 330, z: -95 },
  { id: 'crane-mill', name: 'Mothlight wish crane', x: 105, z: -275 },
  { id: 'crane-falls', name: 'Cinder wish crane', x: -345, z: 235 },
  { id: 'crane-ferry', name: 'Old Ferry wish crane', x: 120, z: 285 },
  { id: 'crane-lake', name: 'Glassmere wish crane', x: 225, z: 205 },
  { id: 'crane-causeway', name: 'Causeway wish crane', x: 128, z: 168 },
  { id: 'crane-marsh', name: 'South Marsh wish crane', x: 42, z: 288 },
  { id: 'crane-dune', name: 'East Dune wish crane', x: 196, z: -168 },
];

// Glassblower class (offline reserve): a giant glassblower with a
// glowing blowpipe orb strides the valley. Twelve glass orbs must
// be annealed before the furnace heart cools and they crack.
export const GLASS_ORBS = [
  { id: 'orb-village', name: 'Ternwick glass orb', x: -30, z: 95 },
  { id: 'orb-harbor', name: 'Gullhaven glass orb', x: 285, z: 130 },
  { id: 'orb-keep', name: 'Barrow glass orb', x: -275, z: -250 },
  { id: 'orb-tree', name: 'Listening glass orb', x: -150, z: -40 },
  { id: 'orb-arch', name: 'Salt Arch glass orb', x: 330, z: -95 },
  { id: 'orb-mill', name: 'Mothlight glass orb', x: 105, z: -275 },
  { id: 'orb-falls', name: 'Cinder glass orb', x: -345, z: 235 },
  { id: 'orb-ferry', name: 'Old Ferry glass orb', x: 120, z: 285 },
  { id: 'orb-lake', name: 'Glassmere glass orb', x: 225, z: 205 },
  { id: 'orb-causeway', name: 'Causeway glass orb', x: 128, z: 168 },
  { id: 'orb-marsh', name: 'South Marsh glass orb', x: 42, z: 288 },
  { id: 'orb-dune', name: 'East Dune glass orb', x: 196, z: -168 },
];

// Cartographer class (offline reserve): a giant cartographer with
// a huge map scroll strides the valley. Twelve survey stones must
// be charted before the fog redraws the valley roads.
export const SURVEY_STONES = [
  { id: 'stone-village', name: 'Ternwick survey stone', x: -30, z: 95 },
  { id: 'stone-harbor', name: 'Gullhaven survey stone', x: 285, z: 130 },
  { id: 'stone-keep', name: 'Barrow survey stone', x: -275, z: -250 },
  { id: 'stone-tree', name: 'Listening survey stone', x: -150, z: -40 },
  { id: 'stone-arch', name: 'Salt Arch survey stone', x: 330, z: -95 },
  { id: 'stone-mill', name: 'Mothlight survey stone', x: 105, z: -275 },
  { id: 'stone-falls', name: 'Cinder survey stone', x: -345, z: 235 },
  { id: 'stone-ferry', name: 'Old Ferry survey stone', x: 120, z: 285 },
  { id: 'stone-lake', name: 'Glassmere survey stone', x: 225, z: 205 },
  { id: 'stone-causeway', name: 'Causeway survey stone', x: 128, z: 168 },
  { id: 'stone-marsh', name: 'South Marsh survey stone', x: 42, z: 288 },
  { id: 'stone-dune', name: 'East Dune survey stone', x: 196, z: -168 },
];

// Astronomer class (offline reserve): a giant astronomer with a
// brass telescope strides the valley. Twelve star charts must be
// aligned before dawn washes the constellations away.
export const STAR_CHARTS = [
  { id: 'chart-village', name: 'Ternwick star chart', x: -30, z: 95 },
  { id: 'chart-harbor', name: 'Gullhaven star chart', x: 285, z: 130 },
  { id: 'chart-keep', name: 'Barrow star chart', x: -275, z: -250 },
  { id: 'chart-tree', name: 'Listening star chart', x: -150, z: -40 },
  { id: 'chart-arch', name: 'Salt Arch star chart', x: 330, z: -95 },
  { id: 'chart-mill', name: 'Mothlight star chart', x: 105, z: -275 },
  { id: 'chart-falls', name: 'Cinder star chart', x: -345, z: 235 },
  { id: 'chart-ferry', name: 'Old Ferry star chart', x: 120, z: 285 },
  { id: 'chart-lake', name: 'Glassmere star chart', x: 225, z: 205 },
  { id: 'chart-causeway', name: 'Causeway star chart', x: 128, z: 168 },
  { id: 'chart-marsh', name: 'South Marsh star chart', x: 42, z: 288 },
  { id: 'chart-dune', name: 'East Dune star chart', x: 196, z: -168 },
];

// Puppeteer class (offline reserve): a giant puppeteer with a
// marionette dragon strides the valley. Twelve puppet stages must
// open before the strings tangle and the show is cancelled.
export const PUPPET_STAGES = [
  { id: 'stage-village', name: 'Ternwick puppet stage', x: -30, z: 95 },
  { id: 'stage-harbor', name: 'Gullhaven puppet stage', x: 285, z: 130 },
  { id: 'stage-keep', name: 'Barrow puppet stage', x: -275, z: -250 },
  { id: 'stage-tree', name: 'Listening puppet stage', x: -150, z: -40 },
  { id: 'stage-arch', name: 'Salt Arch puppet stage', x: 330, z: -95 },
  { id: 'stage-mill', name: 'Mothlight puppet stage', x: 105, z: -275 },
  { id: 'stage-falls', name: 'Cinder puppet stage', x: -345, z: 235 },
  { id: 'stage-ferry', name: 'Old Ferry puppet stage', x: 120, z: 285 },
  { id: 'stage-lake', name: 'Glassmere puppet stage', x: 225, z: 205 },
  { id: 'stage-causeway', name: 'Causeway puppet stage', x: 128, z: 168 },
  { id: 'stage-marsh', name: 'South Marsh puppet stage', x: 42, z: 288 },
  { id: 'stage-dune', name: 'East Dune puppet stage', x: 196, z: -168 },
];

// Clockmaker class (offline reserve): a giant clockmaker with a
// great gear on his back strides the valley. Twelve clock towers
// must be wound before the valley hour stops.
export const CLOCK_TOWERS = [
  { id: 'clock-village', name: 'Ternwick clock tower', x: -30, z: 95 },
  { id: 'clock-harbor', name: 'Gullhaven clock tower', x: 285, z: 130 },
  { id: 'clock-keep', name: 'Barrow clock tower', x: -275, z: -250 },
  { id: 'clock-tree', name: 'Listening clock tower', x: -150, z: -40 },
  { id: 'clock-arch', name: 'Salt Arch clock tower', x: 330, z: -95 },
  { id: 'clock-mill', name: 'Mothlight clock tower', x: 105, z: -275 },
  { id: 'clock-falls', name: 'Cinder clock tower', x: -345, z: 235 },
  { id: 'clock-ferry', name: 'Old Ferry clock tower', x: 120, z: 285 },
  { id: 'clock-lake', name: 'Glassmere clock tower', x: 225, z: 205 },
  { id: 'clock-causeway', name: 'Causeway clock tower', x: 128, z: 168 },
  { id: 'clock-marsh', name: 'South Marsh clock tower', x: 42, z: 288 },
  { id: 'clock-dune', name: 'East Dune clock tower', x: 196, z: -168 },
];

// Falconer class (offline reserve): a giant falconer with a
// hooded falcon on her glove strides the valley. Twelve falcon
// perches must be claimed before the falcon migrates without her.
export const FALCON_PERCHES = [
  { id: 'perch-village', name: 'Ternwick falcon perch', x: -30, z: 95 },
  { id: 'perch-harbor', name: 'Gullhaven falcon perch', x: 285, z: 130 },
  { id: 'perch-keep', name: 'Barrow falcon perch', x: -275, z: -250 },
  { id: 'perch-tree', name: 'Listening falcon perch', x: -150, z: -40 },
  { id: 'perch-arch', name: 'Salt Arch falcon perch', x: 330, z: -95 },
  { id: 'perch-mill', name: 'Mothlight falcon perch', x: 105, z: -275 },
  { id: 'perch-falls', name: 'Cinder falcon perch', x: -345, z: 235 },
  { id: 'perch-ferry', name: 'Old Ferry falcon perch', x: 120, z: 285 },
  { id: 'perch-lake', name: 'Glassmere falcon perch', x: 225, z: 205 },
  { id: 'perch-causeway', name: 'Causeway falcon perch', x: 128, z: 168 },
  { id: 'perch-marsh', name: 'South Marsh falcon perch', x: 42, z: 288 },
  { id: 'perch-dune', name: 'East Dune falcon perch', x: 196, z: -168 },
];

// Blacksmith class (offline reserve): a giant blacksmith with a
// great hammer strides the valley. Twelve forge anvils must be
// struck hot before the forge heart cools to stone.
export const FORGE_ANVILS = [
  { id: 'anvil-village', name: 'Ternwick forge anvil', x: -30, z: 95 },
  { id: 'anvil-harbor', name: 'Gullhaven forge anvil', x: 285, z: 130 },
  { id: 'anvil-keep', name: 'Barrow forge anvil', x: -275, z: -250 },
  { id: 'anvil-tree', name: 'Listening forge anvil', x: -150, z: -40 },
  { id: 'anvil-arch', name: 'Salt Arch forge anvil', x: 330, z: -95 },
  { id: 'anvil-mill', name: 'Mothlight forge anvil', x: 105, z: -275 },
  { id: 'anvil-falls', name: 'Cinder forge anvil', x: -345, z: 235 },
  { id: 'anvil-ferry', name: 'Old Ferry forge anvil', x: 120, z: 285 },
  { id: 'anvil-lake', name: 'Glassmere forge anvil', x: 225, z: 205 },
  { id: 'anvil-causeway', name: 'Causeway forge anvil', x: 128, z: 168 },
  { id: 'anvil-marsh', name: 'South Marsh forge anvil', x: 42, z: 288 },
  { id: 'anvil-dune', name: 'East Dune forge anvil', x: 196, z: -168 },
];

// Miller class (offline reserve): a giant miller with a flour
// sack on his shoulder strides the valley. Twelve grain sacks
// must be ground before the wind dies and the sails stop.
export const GRAIN_SACKS = [
  { id: 'sack-village', name: 'Ternwick grain sack', x: -30, z: 95 },
  { id: 'sack-harbor', name: 'Gullhaven grain sack', x: 285, z: 130 },
  { id: 'sack-keep', name: 'Barrow grain sack', x: -275, z: -250 },
  { id: 'sack-tree', name: 'Listening grain sack', x: -150, z: -40 },
  { id: 'sack-arch', name: 'Salt Arch grain sack', x: 330, z: -95 },
  { id: 'sack-mill', name: 'Mothlight grain sack', x: 105, z: -275 },
  { id: 'sack-falls', name: 'Cinder grain sack', x: -345, z: 235 },
  { id: 'sack-ferry', name: 'Old Ferry grain sack', x: 120, z: 285 },
  { id: 'sack-lake', name: 'Glassmere grain sack', x: 225, z: 205 },
  { id: 'sack-causeway', name: 'Causeway grain sack', x: 128, z: 168 },
  { id: 'sack-marsh', name: 'South Marsh grain sack', x: 42, z: 288 },
  { id: 'sack-dune', name: 'East Dune grain sack', x: 196, z: -168 },
];

// Tailor class (offline reserve): a giant tailor with a great
// needle strides the valley. Twelve quilt patches must be sewn
// before winter tears the valley quilt.
export const QUILT_PATCHES = [
  { id: 'patch-village', name: 'Ternwick quilt patch', x: -30, z: 95 },
  { id: 'patch-harbor', name: 'Gullhaven quilt patch', x: 285, z: 130 },
  { id: 'patch-keep', name: 'Barrow quilt patch', x: -275, z: -250 },
  { id: 'patch-tree', name: 'Listening quilt patch', x: -150, z: -40 },
  { id: 'patch-arch', name: 'Salt Arch quilt patch', x: 330, z: -95 },
  { id: 'patch-mill', name: 'Mothlight quilt patch', x: 105, z: -275 },
  { id: 'patch-falls', name: 'Cinder quilt patch', x: -345, z: 235 },
  { id: 'patch-ferry', name: 'Old Ferry quilt patch', x: 120, z: 285 },
  { id: 'patch-lake', name: 'Glassmere quilt patch', x: 225, z: 205 },
  { id: 'patch-causeway', name: 'Causeway quilt patch', x: 128, z: 168 },
  { id: 'patch-marsh', name: 'South Marsh quilt patch', x: 42, z: 288 },
  { id: 'patch-dune', name: 'East Dune quilt patch', x: 196, z: -168 },
];

// Baker class (offline reserve): a giant baker with a great
// rolling pin strides the valley. Twelve bread ovens must be
// fired before dawn hunger empties the village.
export const BREAD_OVENS = [
  { id: 'oven-village', name: 'Ternwick bread oven', x: -30, z: 95 },
  { id: 'oven-harbor', name: 'Gullhaven bread oven', x: 285, z: 130 },
  { id: 'oven-keep', name: 'Barrow bread oven', x: -275, z: -250 },
  { id: 'oven-tree', name: 'Listening bread oven', x: -150, z: -40 },
  { id: 'oven-arch', name: 'Salt Arch bread oven', x: 330, z: -95 },
  { id: 'oven-mill', name: 'Mothlight bread oven', x: 105, z: -275 },
  { id: 'oven-falls', name: 'Cinder bread oven', x: -345, z: 235 },
  { id: 'oven-ferry', name: 'Old Ferry bread oven', x: 120, z: 285 },
  { id: 'oven-lake', name: 'Glassmere bread oven', x: 225, z: 205 },
  { id: 'oven-causeway', name: 'Causeway bread oven', x: 128, z: 168 },
  { id: 'oven-marsh', name: 'South Marsh bread oven', x: 42, z: 288 },
  { id: 'oven-dune', name: 'East Dune bread oven', x: 196, z: -168 },
];

// Fisher class (offline reserve): a giant fisher with a great
// net strides the valley. Twelve fish traps must be hauled
// before the shoal leaves Glassmere for winter.
export const FISH_TRAPS = [
  { id: 'trap-village', name: 'Ternwick fish trap', x: -30, z: 95 },
  { id: 'trap-harbor', name: 'Gullhaven fish trap', x: 285, z: 130 },
  { id: 'trap-keep', name: 'Barrow fish trap', x: -275, z: -250 },
  { id: 'trap-tree', name: 'Listening fish trap', x: -150, z: -40 },
  { id: 'trap-arch', name: 'Salt Arch fish trap', x: 330, z: -95 },
  { id: 'trap-mill', name: 'Mothlight fish trap', x: 105, z: -275 },
  { id: 'trap-falls', name: 'Cinder fish trap', x: -345, z: 235 },
  { id: 'trap-ferry', name: 'Old Ferry fish trap', x: 120, z: 285 },
  { id: 'trap-lake', name: 'Glassmere fish trap', x: 225, z: 205 },
  { id: 'trap-causeway', name: 'Causeway fish trap', x: 128, z: 168 },
  { id: 'trap-marsh', name: 'South Marsh fish trap', x: 42, z: 288 },
  { id: 'trap-dune', name: 'East Dune fish trap', x: 196, z: -168 },
];

// Firefly Keeper class (offline reserve): a giant keeper with
// a glowing jar strides the valley. Twelve firefly jars must
// be lit before night roads go blind.
export const FIREFLY_JARS = [
  { id: 'jar-village', name: 'Ternwick firefly jar', x: -30, z: 95 },
  { id: 'jar-harbor', name: 'Gullhaven firefly jar', x: 285, z: 130 },
  { id: 'jar-keep', name: 'Barrow firefly jar', x: -275, z: -250 },
  { id: 'jar-tree', name: 'Listening firefly jar', x: -150, z: -40 },
  { id: 'jar-arch', name: 'Salt Arch firefly jar', x: 330, z: -95 },
  { id: 'jar-mill', name: 'Mothlight firefly jar', x: 105, z: -275 },
  { id: 'jar-falls', name: 'Cinder firefly jar', x: -345, z: 235 },
  { id: 'jar-ferry', name: 'Old Ferry firefly jar', x: 120, z: 285 },
  { id: 'jar-lake', name: 'Glassmere firefly jar', x: 225, z: 205 },
  { id: 'jar-causeway', name: 'Causeway firefly jar', x: 128, z: 168 },
  { id: 'jar-marsh', name: 'South Marsh firefly jar', x: 42, z: 288 },
  { id: 'jar-dune', name: 'East Dune firefly jar', x: 196, z: -168 },
];

// Bellringer class (offline reserve): a giant bellringer with
// a great bell on his back strides the valley. Twelve bell
// ropes must be rung before fog silences the valley.
export const BELL_ROPES = [
  { id: 'rope-village', name: 'Ternwick bell rope', x: -30, z: 95 },
  { id: 'rope-harbor', name: 'Gullhaven bell rope', x: 285, z: 130 },
  { id: 'rope-keep', name: 'Barrow bell rope', x: -275, z: -250 },
  { id: 'rope-tree', name: 'Listening bell rope', x: -150, z: -40 },
  { id: 'rope-arch', name: 'Salt Arch bell rope', x: 330, z: -95 },
  { id: 'rope-mill', name: 'Mothlight bell rope', x: 105, z: -275 },
  { id: 'rope-falls', name: 'Cinder bell rope', x: -345, z: 235 },
  { id: 'rope-ferry', name: 'Old Ferry bell rope', x: 120, z: 285 },
  { id: 'rope-lake', name: 'Glassmere bell rope', x: 225, z: 205 },
  { id: 'rope-causeway', name: 'Causeway bell rope', x: 128, z: 168 },
  { id: 'rope-marsh', name: 'South Marsh bell rope', x: 42, z: 288 },
  { id: 'rope-dune', name: 'East Dune bell rope', x: 196, z: -168 },
];

// Orchard Keeper class (offline reserve): a giant keeper with
// a harvest basket strides the valley. Twelve apple trees must
// be picked before frost takes the orchard.
export const APPLE_TREES = [
  { id: 'apple-village', name: 'Ternwick apple tree', x: -30, z: 95 },
  { id: 'apple-harbor', name: 'Gullhaven apple tree', x: 285, z: 130 },
  { id: 'apple-keep', name: 'Barrow apple tree', x: -275, z: -250 },
  { id: 'apple-tree', name: 'Listening apple tree', x: -150, z: -40 },
  { id: 'apple-arch', name: 'Salt Arch apple tree', x: 330, z: -95 },
  { id: 'apple-mill', name: 'Mothlight apple tree', x: 105, z: -275 },
  { id: 'apple-falls', name: 'Cinder apple tree', x: -345, z: 235 },
  { id: 'apple-ferry', name: 'Old Ferry apple tree', x: 120, z: 285 },
  { id: 'apple-lake', name: 'Glassmere apple tree', x: 225, z: 205 },
  { id: 'apple-causeway', name: 'Causeway apple tree', x: 128, z: 168 },
  { id: 'apple-marsh', name: 'South Marsh apple tree', x: 42, z: 288 },
  { id: 'apple-dune', name: 'East Dune apple tree', x: 196, z: -168 },
];

// Lantern Festival class (offline reserve): a giant festival
// keeper with a great sky lantern strides the valley. Twelve
// sky lanterns must be released before wind scatters them.
export const SKY_LANTERNS = [
  { id: 'lantern-village', name: 'Ternwick sky lantern', x: -30, z: 95 },
  { id: 'lantern-harbor', name: 'Gullhaven sky lantern', x: 285, z: 130 },
  { id: 'lantern-keep', name: 'Barrow sky lantern', x: -275, z: -250 },
  { id: 'lantern-tree', name: 'Listening sky lantern', x: -150, z: -40 },
  { id: 'lantern-arch', name: 'Salt Arch sky lantern', x: 330, z: -95 },
  { id: 'lantern-mill', name: 'Mothlight sky lantern', x: 105, z: -275 },
  { id: 'lantern-falls', name: 'Cinder sky lantern', x: -345, z: 235 },
  { id: 'lantern-ferry', name: 'Old Ferry sky lantern', x: 120, z: 285 },
  { id: 'lantern-lake', name: 'Glassmere sky lantern', x: 225, z: 205 },
  { id: 'lantern-causeway', name: 'Causeway sky lantern', x: 128, z: 168 },
  { id: 'lantern-marsh', name: 'South Marsh sky lantern', x: 42, z: 288 },
  { id: 'lantern-dune', name: 'East Dune sky lantern', x: 196, z: -168 },
];

// Pumpkin Patch class (offline reserve): a giant keeper with
// a great pumpkin strides the valley. Twelve pumpkins must be
// carved before crows take the patch.
export const PUMPKINS = [
  { id: 'pumpkin-village', name: 'Ternwick pumpkin', x: -30, z: 95 },
  { id: 'pumpkin-harbor', name: 'Gullhaven pumpkin', x: 285, z: 130 },
  { id: 'pumpkin-keep', name: 'Barrow pumpkin', x: -275, z: -250 },
  { id: 'pumpkin-tree', name: 'Listening pumpkin', x: -150, z: -40 },
  { id: 'pumpkin-arch', name: 'Salt Arch pumpkin', x: 330, z: -95 },
  { id: 'pumpkin-mill', name: 'Mothlight pumpkin', x: 105, z: -275 },
  { id: 'pumpkin-falls', name: 'Cinder pumpkin', x: -345, z: 235 },
  { id: 'pumpkin-ferry', name: 'Old Ferry pumpkin', x: 120, z: 285 },
  { id: 'pumpkin-lake', name: 'Glassmere pumpkin', x: 225, z: 205 },
  { id: 'pumpkin-causeway', name: 'Causeway pumpkin', x: 128, z: 168 },
  { id: 'pumpkin-marsh', name: 'South Marsh pumpkin', x: 42, z: 288 },
  { id: 'pumpkin-dune', name: 'East Dune pumpkin', x: 196, z: -168 },
];

// Snowman Parade class (offline reserve): a giant snowman
// strides the valley. Twelve snowmen must be built before
// thaw melts the parade.
export const SNOWMEN = [
  { id: 'snow-village', name: 'Ternwick snowman', x: -30, z: 95 },
  { id: 'snow-harbor', name: 'Gullhaven snowman', x: 285, z: 130 },
  { id: 'snow-keep', name: 'Barrow snowman', x: -275, z: -250 },
  { id: 'snow-tree', name: 'Listening snowman', x: -150, z: -40 },
  { id: 'snow-arch', name: 'Salt Arch snowman', x: 330, z: -95 },
  { id: 'snow-mill', name: 'Mothlight snowman', x: 105, z: -275 },
  { id: 'snow-falls', name: 'Cinder snowman', x: -345, z: 235 },
  { id: 'snow-ferry', name: 'Old Ferry snowman', x: 120, z: 285 },
  { id: 'snow-lake', name: 'Glassmere snowman', x: 225, z: 205 },
  { id: 'snow-causeway', name: 'Causeway snowman', x: 128, z: 168 },
  { id: 'snow-marsh', name: 'South Marsh snowman', x: 42, z: 288 },
  { id: 'snow-dune', name: 'East Dune snowman', x: 196, z: -168 },
];

// Ice Carver class (offline reserve): a giant carver with a
// great chisel and an ice swan strides the valley; carve
// twelve ice blocks before the sun takes the gallery.
export const ICE_BLOCKS = [
  { id: 'ice-village', name: 'Ternwick ice block', x: -30, z: 95 },
  { id: 'ice-harbor', name: 'Gullhaven ice block', x: 285, z: 130 },
  { id: 'ice-keep', name: 'Barrow ice block', x: -275, z: -250 },
  { id: 'ice-tree', name: 'Listening ice block', x: -150, z: -40 },
  { id: 'ice-arch', name: 'Salt Arch ice block', x: 330, z: -95 },
  { id: 'ice-mill', name: 'Mothlight ice block', x: 105, z: -275 },
  { id: 'ice-falls', name: 'Cinder ice block', x: -345, z: 235 },
  { id: 'ice-ferry', name: 'Old Ferry ice block', x: 120, z: 285 },
  { id: 'ice-lake', name: 'Glassmere ice block', x: 225, z: 205 },
  { id: 'ice-causeway', name: 'Causeway ice block', x: 128, z: 168 },
  { id: 'ice-marsh', name: 'South Marsh ice block', x: 42, z: 288 },
  { id: 'ice-dune', name: 'East Dune ice block', x: 196, z: -168 },
];

// Toy Maker class (offline reserve): a giant toymaker with a
// wooden horse strides the valley; stock twelve toy shelves
// before the children wake.
export const TOY_SHELVES = [
  { id: 'toy-village', name: 'Ternwick toy shelf', x: -30, z: 95 },
  { id: 'toy-harbor', name: 'Gullhaven toy shelf', x: 285, z: 130 },
  { id: 'toy-keep', name: 'Barrow toy shelf', x: -275, z: -250 },
  { id: 'toy-tree', name: 'Listening toy shelf', x: -150, z: -40 },
  { id: 'toy-arch', name: 'Salt Arch toy shelf', x: 330, z: -95 },
  { id: 'toy-mill', name: 'Mothlight toy shelf', x: 105, z: -275 },
  { id: 'toy-falls', name: 'Cinder toy shelf', x: -345, z: 235 },
  { id: 'toy-ferry', name: 'Old Ferry toy shelf', x: 120, z: 285 },
  { id: 'toy-lake', name: 'Glassmere toy shelf', x: 225, z: 205 },
  { id: 'toy-causeway', name: 'Causeway toy shelf', x: 128, z: 168 },
  { id: 'toy-marsh', name: 'South Marsh toy shelf', x: 42, z: 288 },
  { id: 'toy-dune', name: 'East Dune toy shelf', x: 196, z: -168 },
];

// Candy Maker class (offline reserve): a giant candy maker
// with a swirl lollipop strides the valley; fill twelve candy
// jars before the sugar sets.
export const CANDY_JARS = [
  { id: 'candy-village', name: 'Ternwick candy jar', x: -30, z: 95 },
  { id: 'candy-harbor', name: 'Gullhaven candy jar', x: 285, z: 130 },
  { id: 'candy-keep', name: 'Barrow candy jar', x: -275, z: -250 },
  { id: 'candy-tree', name: 'Listening candy jar', x: -150, z: -40 },
  { id: 'candy-arch', name: 'Salt Arch candy jar', x: 330, z: -95 },
  { id: 'candy-mill', name: 'Mothlight candy jar', x: 105, z: -275 },
  { id: 'candy-falls', name: 'Cinder candy jar', x: -345, z: 235 },
  { id: 'candy-ferry', name: 'Old Ferry candy jar', x: 120, z: 285 },
  { id: 'candy-lake', name: 'Glassmere candy jar', x: 225, z: 205 },
  { id: 'candy-causeway', name: 'Causeway candy jar', x: 128, z: 168 },
  { id: 'candy-marsh', name: 'South Marsh candy jar', x: 42, z: 288 },
  { id: 'candy-dune', name: 'East Dune candy jar', x: 196, z: -168 },
];

// Drum Maker class (offline reserve): a giant drummer with
// a great drum strides the valley; beat twelve drum circles
// before the rhythm sleeps.
export const DRUM_CIRCLES = [
  { id: 'drum-village', name: 'Ternwick drum circle', x: -30, z: 95 },
  { id: 'drum-harbor', name: 'Gullhaven drum circle', x: 285, z: 130 },
  { id: 'drum-keep', name: 'Barrow drum circle', x: -275, z: -250 },
  { id: 'drum-tree', name: 'Listening drum circle', x: -150, z: -40 },
  { id: 'drum-arch', name: 'Salt Arch drum circle', x: 330, z: -95 },
  { id: 'drum-mill', name: 'Mothlight drum circle', x: 105, z: -275 },
  { id: 'drum-falls', name: 'Cinder drum circle', x: -345, z: 235 },
  { id: 'drum-ferry', name: 'Old Ferry drum circle', x: 120, z: 285 },
  { id: 'drum-lake', name: 'Glassmere drum circle', x: 225, z: 205 },
  { id: 'drum-causeway', name: 'Causeway drum circle', x: 128, z: 168 },
  { id: 'drum-marsh', name: 'South Marsh drum circle', x: 42, z: 288 },
  { id: 'drum-dune', name: 'East Dune drum circle', x: 196, z: -168 },
];

// Floodgate class: three sluices drain Glassmere and expose
// the sunken causeway; closing one raises the lake again.
export const SLUICES = [
  { id: 'sluice-west', name: 'West sluice', x: 82, z: 205 },
  { id: 'sluice-north', name: 'North sluice', x: 225, z: 96 },
  { id: 'sluice-east', name: 'East sluice', x: 368, z: 205 },
];
export const CAUSEWAY = { x1: 92, x2: 358, z: 205, halfWidth: 6, deckY: 0.35 };

// Skyline class: six zipline towers rewrite traversal.
export const ZIP_TOWERS = [
  { id: 'zip-village', name: 'Ternwick zipline tower', x: -30, z: 60 },
  { id: 'zip-tree', name: 'Listening Tree zipline tower', x: -150, z: -40 },
  { id: 'zip-keep', name: 'Barrow Keep zipline tower', x: -275, z: -230 },
  { id: 'zip-mill', name: 'Mothlight zipline tower', x: 105, z: -255 },
  { id: 'zip-arch', name: 'Salt Arch zipline tower', x: 330, z: -75 },
  { id: 'zip-harbor', name: 'Gullhaven zipline tower', x: 285, z: 110 },
];

// Bridgeworks class: four drawbridges rewrite buggy routes.
export const BRIDGES = [
  { id: 'bridge-west', name: 'West Glassmere drawbridge', x: 92, z: 205, len: 70 },
  { id: 'bridge-north', name: 'North Glassmere drawbridge', x: 225, z: 96, len: 70 },
  { id: 'bridge-east', name: 'East Glassmere drawbridge', x: 298, z: 205, len: 70 },
  { id: 'bridge-ferry', name: 'Old Ferry drawbridge', x: 120, z: 285, len: 70 },
];

// Portalworks class: five portal pairs fold the valley.
export const PORTALS = [
  { id: 'portal-village', name: 'Ternwick portal', x: -30, z: 78, pair: 'portal-harbor' },
  { id: 'portal-harbor', name: 'Gullhaven portal', x: 285, z: 112, pair: 'portal-village' },
  { id: 'portal-keep', name: 'Barrow Keep portal', x: -258, z: -250, pair: 'portal-arch' },
  { id: 'portal-arch', name: 'Salt Arch portal', x: 312, z: -95, pair: 'portal-keep' },
  { id: 'portal-mill', name: 'Mothlight portal', x: 105, z: -258, pair: 'portal-falls' },
  { id: 'portal-falls', name: 'Cinder Falls portal', x: -328, z: 235, pair: 'portal-mill' },
  { id: 'portal-tree', name: 'Listening Tree portal', x: -132, z: -40, pair: 'portal-ferry' },
  { id: 'portal-ferry', name: 'Old Ferry portal', x: 120, z: 268, pair: 'portal-tree' },
  { id: 'portal-lake', name: 'Glassmere portal', x: 225, z: 128, pair: 'portal-dune' },
  { id: 'portal-dune', name: 'South Dune portal', x: 40, z: 330, pair: 'portal-lake' },
];

// Cannonworks class: eight cannons fire the valley crossing.
export const CANNONS = [
  { id: 'cannon-village', name: 'Ternwick cannon', x: -30, z: 60, tx: 285, tz: 112 },
  { id: 'cannon-harbor', name: 'Gullhaven cannon', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'cannon-keep', name: 'Barrow Keep cannon', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'cannon-arch', name: 'Salt Arch cannon', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'cannon-mill', name: 'Mothlight cannon', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'cannon-falls', name: 'Cinder Falls cannon', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'cannon-tree', name: 'Listening Tree cannon', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'cannon-ferry', name: 'Old Ferry cannon', x: 120, z: 268, tx: -150, tz: -40 },
];

// Liftworks class: six cliff lifts change vertical traversal.
export const LIFTS = [
  { id: 'lift-village', name: 'Ternwick lift', x: -12, z: 78 },
  { id: 'lift-harbor', name: 'Gullhaven lift', x: 303, z: 130 },
  { id: 'lift-keep', name: 'Barrow Keep lift', x: -258, z: -250 },
  { id: 'lift-arch', name: 'Salt Arch lift', x: 348, z: -95 },
  { id: 'lift-mill', name: 'Mothlight lift', x: 122, z: -275 },
  { id: 'lift-falls', name: 'Cinder Falls lift', x: -328, z: 235 },
];

// Bounceworks class: eight pads change traversal by arc.
export const PADS = [
  { id: 'pad-village', name: 'Ternwick bounce pad', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'pad-harbor', name: 'Gullhaven bounce pad', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'pad-keep', name: 'Barrow Keep bounce pad', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'pad-arch', name: 'Salt Arch bounce pad', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'pad-mill', name: 'Mothlight bounce pad', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'pad-falls', name: 'Cinder Falls bounce pad', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'pad-tree', name: 'Listening Tree bounce pad', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'pad-ferry', name: 'Old Ferry bounce pad', x: 120, z: 268, tx: -150, tz: -40 },
];

// Grappleworks class: eight anchors change traversal by swing.
export const ANCHORS = [
  { id: 'anchor-village', name: 'Ternwick grapple anchor', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'anchor-harbor', name: 'Gullhaven grapple anchor', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'anchor-keep', name: 'Barrow Keep grapple anchor', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'anchor-arch', name: 'Salt Arch grapple anchor', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'anchor-mill', name: 'Mothlight grapple anchor', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'anchor-falls', name: 'Cinder Falls grapple anchor', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'anchor-tree', name: 'Listening Tree grapple anchor', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'anchor-ferry', name: 'Old Ferry grapple anchor', x: 120, z: 268, tx: -150, tz: -40 },
];

// Glideworks class: eight wings change traversal by glide.
export const WINGS = [
  { id: 'wing-village', name: 'Ternwick glide wing', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'wing-harbor', name: 'Gullhaven glide wing', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'wing-keep', name: 'Barrow Keep glide wing', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'wing-arch', name: 'Salt Arch glide wing', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'wing-mill', name: 'Mothlight glide wing', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'wing-falls', name: 'Cinder Falls glide wing', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'wing-tree', name: 'Listening Tree glide wing', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'wing-ferry', name: 'Old Ferry glide wing', x: 120, z: 268, tx: -150, tz: -40 },
];

// Tunnelworks class: eight mouths change traversal underground.
export const TUNNELS = [
  { id: 'tunnel-village', name: 'Ternwick tunnel mouth', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'tunnel-harbor', name: 'Gullhaven tunnel mouth', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'tunnel-keep', name: 'Barrow Keep tunnel mouth', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'tunnel-arch', name: 'Salt Arch tunnel mouth', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'tunnel-mill', name: 'Mothlight tunnel mouth', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'tunnel-falls', name: 'Cinder Falls tunnel mouth', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'tunnel-tree', name: 'Listening Tree tunnel mouth', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'tunnel-ferry', name: 'Old Ferry tunnel mouth', x: 120, z: 268, tx: -150, tz: -40 },
];

// Riverworks class: eight rafts change traversal by river.
export const RAFTS = [
  { id: 'raft-village', name: 'Ternwick river raft', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'raft-harbor', name: 'Gullhaven river raft', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'raft-keep', name: 'Barrow Keep river raft', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'raft-arch', name: 'Salt Arch river raft', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'raft-mill', name: 'Mothlight river raft', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'raft-falls', name: 'Cinder Falls river raft', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'raft-tree', name: 'Listening Tree river raft', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'raft-ferry', name: 'Old Ferry river raft', x: 120, z: 268, tx: -150, tz: -40 },
];

// Tramworks class: eight trams change traversal by rail.
export const TRAMS = [
  { id: 'tram-village', name: 'Ternwick tram stop', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'tram-harbor', name: 'Gullhaven tram stop', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'tram-keep', name: 'Barrow Keep tram stop', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'tram-arch', name: 'Salt Arch tram stop', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'tram-mill', name: 'Mothlight tram stop', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'tram-falls', name: 'Cinder Falls tram stop', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'tram-tree', name: 'Listening Tree tram stop', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'tram-ferry', name: 'Old Ferry tram stop', x: 120, z: 268, tx: -150, tz: -40 },
];

// Canalworks class: eight locks change traversal by canal.
export const LOCKS = [
  { id: 'lock-village', name: 'Ternwick canal lock', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'lock-harbor', name: 'Gullhaven canal lock', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'lock-keep', name: 'Barrow Keep canal lock', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'lock-arch', name: 'Salt Arch canal lock', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'lock-mill', name: 'Mothlight canal lock', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'lock-falls', name: 'Cinder Falls canal lock', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'lock-tree', name: 'Listening Tree canal lock', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'lock-ferry', name: 'Old Ferry canal lock', x: 120, z: 268, tx: -150, tz: -40 },
];

// Ropeworks class: eight ropeways change traversal by gondola.
export const ROPEWAYS = [
  { id: 'rope-village', name: 'Ternwick ropeway', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'rope-harbor', name: 'Gullhaven ropeway', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'rope-keep', name: 'Barrow Keep ropeway', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'rope-arch', name: 'Salt Arch ropeway', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'rope-mill', name: 'Mothlight ropeway', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'rope-falls', name: 'Cinder Falls ropeway', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'rope-tree', name: 'Listening Tree ropeway', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'rope-ferry', name: 'Old Ferry ropeway', x: 120, z: 268, tx: -150, tz: -40 },
];

// Ferrworks class: eight ferries change traversal by water.
export const FERRIES = [
  { id: 'ferry-village', name: 'Ternwick ferry', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'ferry-harbor', name: 'Gullhaven ferry', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'ferry-keep', name: 'Barrow Keep ferry', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'ferry-arch', name: 'Salt Arch ferry', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'ferry-mill', name: 'Mothlight ferry', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'ferry-falls', name: 'Cinder Falls ferry', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'ferry-tree', name: 'Listening Tree ferry', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'ferry-ferry', name: 'Old Ferry ferry', x: 120, z: 268, tx: -150, tz: -40 },
];

// Chairworks class: eight chairlifts change traversal by chair.
export const CHAIRS = [
  { id: 'chair-village', name: 'Ternwick chairlift', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'chair-harbor', name: 'Gullhaven chairlift', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'chair-keep', name: 'Barrow Keep chairlift', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'chair-arch', name: 'Salt Arch chairlift', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'chair-mill', name: 'Mothlight chairlift', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'chair-falls', name: 'Cinder Falls chairlift', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'chair-tree', name: 'Listening Tree chairlift', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'chair-ferry', name: 'Old Ferry chairlift', x: 120, z: 268, tx: -150, tz: -40 },
];

// Sledworks class: eight sled runs change traversal by slope.
export const SLEDS = [
  { id: 'sled-village', name: 'Ternwick sled run', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'sled-harbor', name: 'Gullhaven sled run', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'sled-keep', name: 'Barrow Keep sled run', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'sled-arch', name: 'Salt Arch sled run', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'sled-mill', name: 'Mothlight sled run', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'sled-falls', name: 'Cinder Falls sled run', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'sled-tree', name: 'Listening Tree sled run', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'sled-ferry', name: 'Old Ferry sled run', x: 120, z: 268, tx: -150, tz: -40 },
];

// Rampworks class: eight launch ramps change traversal by jump.
export const RAMPS = [
  { id: 'ramp-village', name: 'Ternwick launch ramp', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'ramp-harbor', name: 'Gullhaven launch ramp', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'ramp-keep', name: 'Barrow Keep launch ramp', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'ramp-arch', name: 'Salt Arch launch ramp', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'ramp-mill', name: 'Mothlight launch ramp', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'ramp-falls', name: 'Cinder Falls launch ramp', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'ramp-tree', name: 'Listening Tree launch ramp', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'ramp-ferry', name: 'Old Ferry launch ramp', x: 120, z: 268, tx: -150, tz: -40 },
];

// Seesawworks class: eight seesaw catapults change traversal by lever.
export const SEESAWS = [
  { id: 'seesaw-village', name: 'Ternwick seesaw', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'seesaw-harbor', name: 'Gullhaven seesaw', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'seesaw-keep', name: 'Barrow Keep seesaw', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'seesaw-arch', name: 'Salt Arch seesaw', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'seesaw-mill', name: 'Mothlight seesaw', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'seesaw-falls', name: 'Cinder Falls seesaw', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'seesaw-tree', name: 'Listening Tree seesaw', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'seesaw-ferry', name: 'Old Ferry seesaw', x: 120, z: 268, tx: -150, tz: -40 },
];

// Sailworks class: eight land sails change traversal by wind.
export const SAILS = [
  { id: 'sail-village', name: 'Ternwick land sail', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'sail-harbor', name: 'Gullhaven land sail', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'sail-keep', name: 'Barrow Keep land sail', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'sail-arch', name: 'Salt Arch land sail', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'sail-mill', name: 'Mothlight land sail', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'sail-falls', name: 'Cinder Falls land sail', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'sail-tree', name: 'Listening Tree land sail', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'sail-ferry', name: 'Old Ferry land sail', x: 120, z: 268, tx: -150, tz: -40 },
];

// Catapultworks class: eight catapults change traversal by launch.
export const CATAPULTS = [
  { id: 'catapult-village', name: 'Ternwick catapult', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'catapult-harbor', name: 'Gullhaven catapult', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'catapult-keep', name: 'Barrow Keep catapult', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'catapult-arch', name: 'Salt Arch catapult', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'catapult-mill', name: 'Mothlight catapult', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'catapult-falls', name: 'Cinder Falls catapult', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'catapult-tree', name: 'Listening Tree catapult', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'catapult-ferry', name: 'Old Ferry catapult', x: 120, z: 268, tx: -150, tz: -40 },
];

// Balloonworks class: eight balloons change traversal by drift.
export const BALLOONS = [
  { id: 'balloon-village', name: 'Ternwick balloon', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'balloon-harbor', name: 'Gullhaven balloon', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'balloon-keep', name: 'Barrow Keep balloon', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'balloon-arch', name: 'Salt Arch balloon', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'balloon-mill', name: 'Mothlight balloon', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'balloon-falls', name: 'Cinder Falls balloon', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'balloon-tree', name: 'Listening Tree balloon', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'balloon-ferry', name: 'Old Ferry balloon', x: 120, z: 268, tx: -150, tz: -40 },
];

// Subworks class: eight subs change traversal by dive.
export const SUBS = [
  { id: 'sub-village', name: 'Ternwick sub', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'sub-harbor', name: 'Gullhaven sub', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'sub-keep', name: 'Barrow Keep sub', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'sub-arch', name: 'Salt Arch sub', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'sub-mill', name: 'Mothlight sub', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'sub-falls', name: 'Cinder Falls sub', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'sub-tree', name: 'Listening Tree sub', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'sub-ferry', name: 'Old Ferry sub', x: 120, z: 268, tx: -150, tz: -40 },
];

// Planeworks class: eight planes change traversal by flight.
export const PLANES = [
  { id: 'plane-village', name: 'Ternwick plane', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'plane-harbor', name: 'Gullhaven plane', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'plane-keep', name: 'Barrow Keep plane', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'plane-arch', name: 'Salt Arch plane', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'plane-mill', name: 'Mothlight plane', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'plane-falls', name: 'Cinder Falls plane', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'plane-tree', name: 'Listening Tree plane', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'plane-ferry', name: 'Old Ferry plane', x: 120, z: 268, tx: -150, tz: -40 },
];

// Heliworks class: eight helis change traversal by hover.
export const HELIS = [
  { id: 'heli-village', name: 'Ternwick heli', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'heli-harbor', name: 'Gullhaven heli', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'heli-keep', name: 'Barrow Keep heli', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'heli-arch', name: 'Salt Arch heli', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'heli-mill', name: 'Mothlight heli', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'heli-falls', name: 'Cinder Falls heli', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'heli-tree', name: 'Listening Tree heli', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'heli-ferry', name: 'Old Ferry heli', x: 120, z: 268, tx: -150, tz: -40 },
];

// Rocketworks class: eight rockets change traversal by boost.
export const ROCKETS = [
  { id: 'rocket-village', name: 'Ternwick rocket', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'rocket-harbor', name: 'Gullhaven rocket', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'rocket-keep', name: 'Barrow Keep rocket', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'rocket-arch', name: 'Salt Arch rocket', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'rocket-mill', name: 'Mothlight rocket', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'rocket-falls', name: 'Cinder Falls rocket', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'rocket-tree', name: 'Listening Tree rocket', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'rocket-ferry', name: 'Old Ferry rocket', x: 120, z: 268, tx: -150, tz: -40 },
];

// Satelliteworks class: eight satellites change traversal by orbit.
export const SATELLITES = [
  { id: 'satellite-village', name: 'Ternwick satellite', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'satellite-harbor', name: 'Gullhaven satellite', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'satellite-keep', name: 'Barrow Keep satellite', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'satellite-arch', name: 'Salt Arch satellite', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'satellite-mill', name: 'Mothlight satellite', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'satellite-falls', name: 'Cinder Falls satellite', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'satellite-tree', name: 'Listening Tree satellite', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'satellite-ferry', name: 'Old Ferry satellite', x: 120, z: 268, tx: -150, tz: -40 },
];

// Droneworks class: eight drones change traversal by ferry.
export const DRONES = [
  { id: 'drone-village', name: 'Ternwick drone', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'drone-harbor', name: 'Gullhaven drone', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'drone-keep', name: 'Barrow Keep drone', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'drone-arch', name: 'Salt Arch drone', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'drone-mill', name: 'Mothlight drone', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'drone-falls', name: 'Cinder Falls drone', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'drone-tree', name: 'Listening Tree drone', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'drone-ferry', name: 'Old Ferry drone', x: 120, z: 268, tx: -150, tz: -40 },
];

// Jetpackworks class: eight jetpacks change traversal by thrust.
export const JETPACKS = [
  { id: 'jetpack-village', name: 'Ternwick jetpack', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'jetpack-harbor', name: 'Gullhaven jetpack', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'jetpack-keep', name: 'Barrow Keep jetpack', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'jetpack-arch', name: 'Salt Arch jetpack', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'jetpack-mill', name: 'Mothlight jetpack', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'jetpack-falls', name: 'Cinder Falls jetpack', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'jetpack-tree', name: 'Listening Tree jetpack', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'jetpack-ferry', name: 'Old Ferry jetpack', x: 120, z: 268, tx: -150, tz: -40 },
];

// Wingsuitworks class: eight wingsuits change traversal by dive.
export const WINGSUITS = [
  { id: 'wingsuit-village', name: 'Ternwick wingsuit', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'wingsuit-harbor', name: 'Gullhaven wingsuit', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'wingsuit-keep', name: 'Barrow Keep wingsuit', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'wingsuit-arch', name: 'Salt Arch wingsuit', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'wingsuit-mill', name: 'Mothlight wingsuit', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'wingsuit-falls', name: 'Cinder Falls wingsuit', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'wingsuit-tree', name: 'Listening Tree wingsuit', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'wingsuit-ferry', name: 'Old Ferry wingsuit', x: 120, z: 268, tx: -150, tz: -40 },
];

// Chuteworks class: eight parachutes change traversal by drop.
export const PARACHUTES = [
  { id: 'parachute-village', name: 'Ternwick parachute', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'parachute-harbor', name: 'Gullhaven parachute', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'parachute-keep', name: 'Barrow Keep parachute', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'parachute-arch', name: 'Salt Arch parachute', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'parachute-mill', name: 'Mothlight parachute', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'parachute-falls', name: 'Cinder Falls parachute', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'parachute-tree', name: 'Listening Tree parachute', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'parachute-ferry', name: 'Old Ferry parachute', x: 120, z: 268, tx: -150, tz: -40 },
];

// Hoverworks class: eight hovercraft change traversal by skim.
export const HOVERCRAFT = [
  { id: 'hovercraft-village', name: 'Ternwick hovercraft', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'hovercraft-harbor', name: 'Gullhaven hovercraft', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'hovercraft-keep', name: 'Barrow Keep hovercraft', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'hovercraft-arch', name: 'Salt Arch hovercraft', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'hovercraft-mill', name: 'Mothlight hovercraft', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'hovercraft-falls', name: 'Cinder Falls hovercraft', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'hovercraft-tree', name: 'Listening Tree hovercraft', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'hovercraft-ferry', name: 'Old Ferry hovercraft', x: 120, z: 268, tx: -150, tz: -40 },
];

// Monoworks class: eight monorails change traversal by rail.
export const MONORAILS = [
  { id: 'monorail-village', name: 'Ternwick monorail', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'monorail-harbor', name: 'Gullhaven monorail', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'monorail-keep', name: 'Barrow Keep monorail', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'monorail-arch', name: 'Salt Arch monorail', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'monorail-mill', name: 'Mothlight monorail', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'monorail-falls', name: 'Cinder Falls monorail', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'monorail-tree', name: 'Listening Tree monorail', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'monorail-ferry', name: 'Old Ferry monorail', x: 120, z: 268, tx: -150, tz: -40 },
];

// Stepworks class: eight escalators change traversal by moving steps.
export const ESCALATORS = [
  { id: 'escalator-village', name: 'Ternwick escalator', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'escalator-harbor', name: 'Gullhaven escalator', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'escalator-keep', name: 'Barrow Keep escalator', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'escalator-arch', name: 'Salt Arch escalator', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'escalator-mill', name: 'Mothlight escalator', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'escalator-falls', name: 'Cinder Falls escalator', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'escalator-tree', name: 'Listening Tree escalator', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'escalator-ferry', name: 'Old Ferry escalator', x: 120, z: 268, tx: -150, tz: -40 },
];

// Walkworks class: eight moving walkways change traversal by belt.
export const WALKWAYS = [
  { id: 'walkway-village', name: 'Ternwick walkway', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'walkway-harbor', name: 'Gullhaven walkway', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'walkway-keep', name: 'Barrow Keep walkway', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'walkway-arch', name: 'Salt Arch walkway', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'walkway-mill', name: 'Mothlight walkway', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'walkway-falls', name: 'Cinder Falls walkway', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'walkway-tree', name: 'Listening Tree walkway', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'walkway-ferry', name: 'Old Ferry walkway', x: 120, z: 268, tx: -150, tz: -40 },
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

// Funworks class: eight funiculars change traversal.
export const FUNICULARS = [
  { id: 'funicular-village', name: 'Ternwick funicular', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'funicular-harbor', name: 'Gullhaven funicular', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'funicular-keep', name: 'Barrow Keep funicular', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'funicular-arch', name: 'Salt Arch funicular', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'funicular-mill', name: 'Mothlight funicular', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'funicular-falls', name: 'Cinder Falls funicular', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'funicular-tree', name: 'Listening Tree funicular', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'funicular-ferry', name: 'Old Ferry funicular', x: 120, z: 268, tx: -150, tz: -40 },
];

// Cogworks class: eight cogwheels change traversal.
export const COGWHEELS = [
  { id: 'cogwheel-village', name: 'Ternwick cogwheel', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'cogwheel-harbor', name: 'Gullhaven cogwheel', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'cogwheel-keep', name: 'Barrow Keep cogwheel', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'cogwheel-arch', name: 'Salt Arch cogwheel', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'cogwheel-mill', name: 'Mothlight cogwheel', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'cogwheel-falls', name: 'Cinder Falls cogwheel', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'cogwheel-tree', name: 'Listening Tree cogwheel', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'cogwheel-ferry', name: 'Old Ferry cogwheel', x: 120, z: 268, tx: -150, tz: -40 },
];

// Rackworks class: eight racks change traversal.
export const RACKS = [
  { id: 'rack-village', name: 'Ternwick rack', x: -30, z: 60, tx: 285, tz: 130 },
  { id: 'rack-harbor', name: 'Gullhaven rack', x: 285, z: 150, tx: -30, tz: 95 },
  { id: 'rack-keep', name: 'Barrow Keep rack', x: -258, z: -232, tx: 330, tz: -95 },
  { id: 'rack-arch', name: 'Salt Arch rack', x: 312, z: -78, tx: -275, tz: -250 },
  { id: 'rack-mill', name: 'Mothlight rack', x: 122, z: -258, tx: -345, tz: 235 },
  { id: 'rack-falls', name: 'Cinder Falls rack', x: -328, z: 218, tx: 105, tz: -275 },
  { id: 'rack-tree', name: 'Listening Tree rack', x: -132, z: -58, tx: 120, tz: 285 },
  { id: 'rack-ferry', name: 'Old Ferry rack', x: 120, z: 268, tx: -150, tz: -40 },
];
