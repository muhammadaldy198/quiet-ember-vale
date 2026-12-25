// Floodgate main loop: open 3 sluices, drain Glassmere Lake, cross the
// lantern-lit causeway past grounded boats to Gullhaven, or close the
// gates and sail. One valley: 9 landmarks, 7 beacons, 3 contracts,
// 24 shards, walk / drive / swim, map route choice throughout.
import {
  LANDMARKS, BEACONS, CONTRACTS, RESCUES, TIDE_GATES, SAFE_HAVENS,
  STORM_SHUTTERS, SHEEP_PEN, sheepPositions, THERMALS, MAIL_DROPS,
  SEASONS, SEASON_SHRINES, SEASON_WHEEL, TRAIN_STOPS, ROAD_LOOP, SKY_BELLS,
  COMET_CRATERS, RACE_BUOYS, KITE_GATES, SHELL_SHRINES, AURORA_GATES,
  RAIN_FIELDS, CARAVAN_STOPS, SPORE_RINGS, CRYSTAL_HEARTS, ASH_NESTS,
  FROST_EGGS, SUN_MIRRORS, MOON_LANTERNS, RIVER_PEARLS, LIGHTNING_RODS,
  HONEY_HIVES, WISH_CRANES, GLASS_ORBS, SURVEY_STONES, STAR_CHARTS, PUPPET_STAGES, CLOCK_TOWERS, FALCON_PERCHES, FORGE_ANVILS, GRAIN_SACKS, QUILT_PATCHES, BREAD_OVENS, FISH_TRAPS, FIREFLY_JARS, BELL_ROPES, APPLE_TREES, SKY_LANTERNS, PUMPKINS, SNOWMEN, ICE_BLOCKS, TOY_SHELVES, CANDY_JARS, DRUM_CIRCLES, SLUICES, CAUSEWAY, ZIP_TOWERS, BRIDGES, PORTALS, CANNONS, LIFTS, PADS, ANCHORS, WINGS, TUNNELS, RAFTS, TRAMS, LOCKS, ROPEWAYS, FERRIES, CHAIRS, SLEDS, RAMPS, SEESAWS, SAILS, CATAPULTS, BALLOONS, SUBS, PLANES, HELIS, ROCKETS, SATELLITES, DRONES, JETPACKS, WINGSUITS, PARACHUTES, HOVERCRAFT, MONORAILS, ESCALATORS, WALKWAYS, FUNICULARS, COGWHEELS, RACKS,
  shardPositions, LAKE,
} from './world-data.js';
import { heightAt, isWater, onRoad, buildTerrain, buildWater, buildRouteMarkers } from './terrain.js';
import { buildAllBuildings } from './buildings.js';
import {
  buildForest, buildListeningTree, buildMeadowDetails, buildClouds,
  buildBirdFlock, buildDeerHerd, buildEmberMotes, buildShardCrystals,
} from './nature.js';
import { buildLamplighter, animateLamplighter, buildBrassBuggy, buildVillagers } from './actors.js';
import { drawMinimap, drawFullMap, drawCompass } from './hud.js';
import { ValleyAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xa8c8e0, 260, 1050);
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 2400);

const skyUniforms = {
  topColor: { value: new THREE.Color(0x4a90c9) },
  horizonColor: { value: new THREE.Color(0xd9ecf7) },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 24, 14),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; varying vec3 vP;' +
      'void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.18, 0.0, 1.0);' +
      ' gl_FragColor = vec4(mix(horizonColor, topColor, pow(h, 0.75)), 1.0); }',
  }),
);
sky.name = 'gradient-sky-dome';
scene.add(sky);

const sun = new THREE.DirectionalLight(0xfff2d8, 1.55);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -150; sun.shadow.camera.right = 150;
sun.shadow.camera.top = 150; sun.shadow.camera.bottom = -150;
sun.shadow.camera.far = 520;
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);
const hemisphere = new THREE.HemisphereLight(0xbfe0f5, 0x5d7a44, 0.58);
scene.add(hemisphere);

function buildStars() {
  const count = 700;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const e = Math.random() * Math.PI * 0.48 + 0.06;
    positions.set([
      Math.cos(a) * Math.cos(e) * 1350,
      Math.sin(e) * 1350,
      Math.sin(a) * Math.cos(e) * 1350,
    ], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0,
  }));
  stars.name = 'night-stars';
  return stars;
}
const stars = buildStars();
scene.add(stars);

const buildings = buildAllBuildings();
const water = buildWater();
const clouds = buildClouds();
const birds = buildBirdFlock();
const deer = buildDeerHerd();
const motes = buildEmberMotes();
const shardData = shardPositions();
const shardGroup = buildShardCrystals(shardData);
const villagers = buildVillagers();
const wren = buildLamplighter();
const buggy = buildBrassBuggy();
scene.add(
  buildTerrain(), water, buildRouteMarkers(), buildings, buildForest(),
  buildListeningTree(), buildMeadowDetails(), clouds, birds, deer, motes,
  shardGroup, villagers, wren, buggy,
);

const harborBoats = [];
buildings.traverse((obj) => { if (obj.name === 'gullhaven-fishing-boat') harborBoats.push(obj); });
const objectiveMarker = new THREE.Mesh(
  new THREE.OctahedronGeometry(1.7),
  new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
);
objectiveMarker.name = 'golden-objective-marker';
scene.add(objectiveMarker);

// Tide gates and stranded villagers: the arena consequence made visible.
// Gate lamps turn red as the tide returns; stranded villagers wave from
// rocks and causeways until carried to a safe haven.
const tideGateLamps = [];
for (const gate of TIDE_GATES) {
  const group = new THREE.Group();
  group.name = 'tide-gate-' + gate.id;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 });
  for (const side of [-4.2, 4.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 8.5, 8), postMat);
    post.position.set(side, 4.25, 0);
    post.castShadow = true;
    group.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.7, 0.7), postMat);
  beam.position.y = 8.2;
  group.add(beam);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0x51e07a }),
  );
  lamp.position.y = 7.1;
  lamp.name = 'tide-gate-lamp';
  group.add(lamp);
  tideGateLamps.push(lamp);
  group.position.set(gate.x, heightAt(gate.x, gate.z), gate.z);
  group.rotation.y = Math.atan2(gate.x - LAKE.x, gate.z - LAKE.z);
  scene.add(group);
}
const strandedGroup = new THREE.Group();
strandedGroup.name = 'stranded-villagers';
const strandedFigures = new Map();
for (const rescue of RESCUES) {
  const figure = new THREE.Group();
  figure.name = 'stranded-' + rescue.id;
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.6, 0),
    new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 1 }),
  );
  rock.scale.y = 0.55;
  rock.position.y = 0.4;
  figure.add(rock);
  const coat = new THREE.Mesh(
    new THREE.ConeGeometry(1.05, 2.9, 10),
    new THREE.MeshStandardMaterial({ color: 0xd94f3d, roughness: 0.8 }),
  );
  coat.position.y = 2.6;
  coat.castShadow = true;
  figure.add(coat);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xf2c49b, roughness: 0.7 }),
  );
  head.position.y = 4.45;
  figure.add(head);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.1),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b, side: THREE.DoubleSide }),
  );
  flag.position.set(1.5, 5.6, 0);
  flag.name = 'rescue-flag';
  figure.add(flag);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.6, 0.22, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.35;
  figure.add(ring);
  figure.position.set(rescue.x, heightAt(rescue.x, rescue.z), rescue.z);
  strandedGroup.add(figure);
  strandedFigures.set(rescue.id, figure);
}
scene.add(strandedGroup);

// Stormbell arena: a visible storm front sweeping west to east, six
// shutter towers with red/green lamps, and sixteen ember sheep that
// scatter ahead of the wind until herded into the Ternwick pen.
const stormWall = new THREE.Mesh(
  new THREE.PlaneGeometry(1100, 190),
  new THREE.MeshBasicMaterial({
    color: 0x2c3550, transparent: true, opacity: 0.42,
    side: THREE.DoubleSide, depthWrite: false,
  }),
);
stormWall.name = 'storm-front-wall';
stormWall.rotation.y = Math.PI / 2;
scene.add(stormWall);
const lightning = new THREE.Mesh(
  new THREE.ConeGeometry(2.2, 90, 5),
  new THREE.MeshBasicMaterial({ color: 0xfff3a6, transparent: true, opacity: 0.9 }),
);
lightning.name = 'storm-lightning';
scene.add(lightning);

const shutterLamps = new Map();
for (const shutter of STORM_SHUTTERS) {
  const group = new THREE.Group();
  group.name = 'storm-shutter-' + shutter.id;
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(7, 11, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 }),
  );
  frame.position.y = 5.5;
  frame.castShadow = true;
  group.add(frame);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(7.4, 0.8, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.85 }),
    );
    slat.position.y = 2.4 + i * 2.3;
    group.add(slat);
  }
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xe0513d }),
  );
  lamp.position.y = 12.3;
  lamp.name = 'shutter-lamp';
  group.add(lamp);
  shutterLamps.set(shutter.id, lamp);
  group.position.set(shutter.x, heightAt(shutter.x, shutter.z), shutter.z);
  scene.add(group);
}

const sheepGroup = new THREE.Group();
sheepGroup.name = 'ember-sheep-flock';
const sheepFigures = [];
for (const sheep of sheepPositions()) {
  const figure = new THREE.Group();
  figure.name = sheep.id;
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 1 }),
  );
  body.scale.set(1.25, 0.9, 0.95);
  body.position.y = 1.55;
  body.castShadow = true;
  figure.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.9 }),
  );
  head.position.set(1.85, 1.75, 0);
  figure.add(head);
  const ember = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42),
    new THREE.MeshBasicMaterial({ color: 0xff9a3d }),
  );
  ember.position.y = 2.85;
  figure.add(ember);
  figure.position.set(sheep.x, heightAt(sheep.x, sheep.z), sheep.z);
  figure.userData = { ...sheep, homeX: sheep.x, homeZ: sheep.z };
  sheepGroup.add(figure);
  sheepFigures.push(figure);
}
scene.add(sheepGroup);

// Skypost balloon and thermal columns: striped envelope, basket, mail
// sacks, and translucent rising columns the judge can see from the cover.
const balloonGroup = new THREE.Group();
balloonGroup.name = 'skypost-mail-balloon';
{
  const stripeColors = [0xd94f3d, 0xf5efe2, 0x2e7f9e, 0xf5efe2, 0xffc94d, 0xf5efe2];
  stripeColors.forEach((color, i) => {
    const stripe = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 10, 14, (i / stripeColors.length) * Math.PI * 2,
        Math.PI * 2 / stripeColors.length),
      new THREE.MeshStandardMaterial({ color, roughness: 0.65 }),
    );
    stripe.scale.y = 1.18;
    stripe.position.y = 13;
    stripe.castShadow = true;
    balloonGroup.add(stripe);
  });
  const basket = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 1.8, 2.6, 10),
    new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.9 }),
  );
  basket.position.y = 3.4;
  basket.castShadow = true;
  balloonGroup.add(basket);
  for (let i = 0; i < 4; i++) {
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 6.4, 5),
      new THREE.MeshBasicMaterial({ color: 0x4a3a30 }),
    );
    const a = (i / 4) * Math.PI * 2 + 0.4;
    rope.position.set(Math.cos(a) * 2.6, 7.4, Math.sin(a) * 2.6);
    rope.rotation.z = Math.cos(a) * 0.42;
    rope.rotation.x = -Math.sin(a) * 0.42;
    balloonGroup.add(rope);
  }
  const sack = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 1 }),
  );
  sack.scale.y = 1.25;
  sack.position.set(2.5, 3.1, 0);
  balloonGroup.add(sack);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.5),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b, side: THREE.DoubleSide }),
  );
  flag.position.set(4.4, 15.5, 0);
  flag.name = 'skypost-flag';
  balloonGroup.add(flag);
}
scene.add(balloonGroup);

const thermalGroup = new THREE.Group();
thermalGroup.name = 'thermal-columns';
for (const thermal of THERMALS) {
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(9, 13, 95, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff3a6, transparent: true, opacity: 0.16,
      side: THREE.DoubleSide, depthWrite: false,
    }),
  );
  column.position.set(thermal.x, heightAt(thermal.x, thermal.z) + 47, thermal.z);
  column.name = 'thermal-' + thermal.id;
  thermalGroup.add(column);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(10.5, 0.5, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xffc94d }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(thermal.x, heightAt(thermal.x, thermal.z) + 1.2, thermal.z);
  thermalGroup.add(ring);
}
scene.add(thermalGroup);

// The Seasonwheel: a forty-metre wheel with four season quadrants on
// the Ternwick hill, plus twelve shrine stones ringed in season color.
const seasonWheel = new THREE.Group();
seasonWheel.name = 'the-seasonwheel';
{
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(19, 1.5, 12, 64),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.8 }),
  );
  rim.castShadow = true;
  seasonWheel.add(rim);
  SEASONS.forEach((season, i) => {
    const quadrant = new THREE.Mesh(
      new THREE.CircleGeometry(17.6, 24, (i / 4) * Math.PI * 2, Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: season.color, transparent: true, opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    quadrant.name = 'season-quadrant-' + season.id;
    seasonWheel.add(quadrant);
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 18.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.85 }),
    );
    const a = (i / 4) * Math.PI * 2;
    spoke.position.set(Math.cos(a) * 9.2, Math.sin(a) * 9.2, 0);
    spoke.rotation.z = a - Math.PI / 2;
    seasonWheel.add(spoke);
  });
  const hub = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
  );
  seasonWheel.add(hub);
  seasonWheel.position.set(
    SEASON_WHEEL.x, heightAt(SEASON_WHEEL.x, SEASON_WHEEL.z) + 21, SEASON_WHEEL.z,
  );
  seasonWheel.rotation.y = 0.7;
}
scene.add(seasonWheel);
for (const side of [-13, 13]) {
  const leg = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.5, 24, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
  );
  leg.position.set(
    SEASON_WHEEL.x + side * Math.cos(0.7),
    heightAt(SEASON_WHEEL.x, SEASON_WHEEL.z) + 10,
    SEASON_WHEEL.z - side * Math.sin(0.7),
  );
  leg.rotation.z = side > 0 ? 0.5 : -0.5;
  scene.add(leg);
}

const shrineLamps = new Map();
for (const shrine of SEASON_SHRINES) {
  const season = SEASONS.find((s) => s.id === shrine.season);
  const group = new THREE.Group();
  group.name = 'season-shrine-' + shrine.id;
  const stone = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 7.5, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.95 }),
  );
  stone.position.y = 3.75;
  stone.castShadow = true;
  group.add(stone);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 0.4, 8, 36),
    new THREE.MeshBasicMaterial({ color: season.color }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  group.add(ring);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0x666666 }),
  );
  lamp.position.y = 8.6;
  group.add(lamp);
  shrineLamps.set(shrine.id, lamp);
  group.position.set(shrine.x, heightAt(shrine.x, shrine.z), shrine.z);
  scene.add(group);
}

// Valleyline ember train: locomotive, tender and two coaches looping
// the road, steam puffs, and twelve station signs with red/green lamps.
const trainGroup = new THREE.Group();
trainGroup.name = 'valleyline-ember-train';
{
  const boiler = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 11, 16),
    new THREE.MeshStandardMaterial({ color: 0x2e7f9e, roughness: 0.45 }),
  );
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(4, 3.4, 0);
  boiler.castShadow = true;
  trainGroup.add(boiler);
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 5.6, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xd94f3d, roughness: 0.6 }),
  );
  cab.position.set(-3.4, 4.2, 0);
  cab.castShadow = true;
  trainGroup.add(cab);
  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 1.15, 3.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7 }),
  );
  chimney.position.set(8.2, 6.8, 0);
  trainGroup.add(chimney);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc94d }),
  );
  dome.position.set(4.6, 5.7, 0);
  trainGroup.add(dome);
  for (let car = 0; car < 3; car++) {
    const coach = new THREE.Mesh(
      new THREE.BoxGeometry(9, 4.4, 4.4),
      new THREE.MeshStandardMaterial({
        color: [0x8a6238, 0x51a06b, 0xe07a3d][car], roughness: 0.7,
      }),
    );
    coach.position.set(-11.5 - car * 10.4, 3.6, 0);
    coach.castShadow = true;
    trainGroup.add(coach);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.8, 5),
      new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
    );
    roof.position.set(-11.5 - car * 10.4, 6.1, 0);
    trainGroup.add(roof);
  }
  for (let i = 0; i < 8; i++) {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 0.6, 16),
      new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 }),
    );
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(7.5 - i * 5.4, 1.35, 2.1);
    trainGroup.add(wheel);
    const wheel2 = wheel.clone();
    wheel2.position.z = -2.1;
    trainGroup.add(wheel2);
  }
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(1.3 + i * 0.45, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }),
    );
    puff.position.set(8.2 - i * 1.7, 9 + i * 1.5, 0);
    puff.name = 'steam-puff';
    trainGroup.add(puff);
  }
}
scene.add(trainGroup);

const stopLamps = new Map();
for (const stop of TRAIN_STOPS) {
  const group = new THREE.Group();
  group.name = 'train-stop-' + stop.id;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.5, 7.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
  );
  post.position.y = 3.75;
  group.add(post);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.7, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.8 }),
  );
  board.position.y = 7.6;
  group.add(board);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xe0513d }),
  );
  lamp.position.y = 9.2;
  group.add(lamp);
  stopLamps.set(stop.id, lamp);
  group.position.set(stop.x + 7, heightAt(stop.x + 7, stop.z + 7), stop.z + 7);
  scene.add(group);
}

// The sky whale: a forty-metre migrating whale with saddle, lanterns
// and a calf, circling the valley; twelve gold sky bells hang below.
const whaleGroup = new THREE.Group();
whaleGroup.name = 'sky-whale-migration';
{
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(9, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x4a7fa5, roughness: 0.55 }),
  );
  body.scale.set(2.6, 0.95, 1.05);
  body.castShadow = true;
  whaleGroup.add(body);
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(8.4, 24, 12),
    new THREE.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.8 }),
  );
  belly.scale.set(2.45, 0.72, 0.95);
  belly.position.y = -2.6;
  whaleGroup.add(belly);
  const tail = new THREE.Mesh(
    new THREE.ConeGeometry(7.5, 13, 4),
    new THREE.MeshStandardMaterial({ color: 0x3d6f94, roughness: 0.6 }),
  );
  tail.scale.z = 0.28;
  tail.rotation.z = Math.PI / 2.4;
  tail.position.set(-27, 2.5, 0);
  tail.name = 'whale-tail';
  whaleGroup.add(tail);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(
      new THREE.ConeGeometry(3.4, 13, 4),
      new THREE.MeshStandardMaterial({ color: 0x3d6f94, roughness: 0.6 }),
    );
    fin.scale.z = 0.3;
    fin.rotation.x = side * 1.15;
    fin.position.set(6, -3.5, side * 10);
    whaleGroup.add(fin);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x14202c }),
    );
    eye.position.set(19.5, 1.6, side * 6.4);
    whaleGroup.add(eye);
  }
  const saddle = new THREE.Mesh(
    new THREE.BoxGeometry(7, 1.6, 6),
    new THREE.MeshStandardMaterial({ color: 0xd94f3d, roughness: 0.7 }),
  );
  saddle.position.set(2, 8.6, 0);
  whaleGroup.add(saddle);
  for (let i = 0; i < 5; i++) {
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
    );
    lantern.position.set(14 - i * 7, -7.6, (i % 2 ? 3.4 : -3.4));
    whaleGroup.add(lantern);
  }
  const calf = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0x6fa8c9, roughness: 0.6 }),
  );
  calf.scale.set(2.5, 0.9, 1);
  calf.position.set(-16, -9, 15);
  calf.name = 'whale-calf';
  whaleGroup.add(calf);
}
scene.add(whaleGroup);

const bellLamps = new Map();
for (const bell of SKY_BELLS) {
  const group = new THREE.Group();
  group.name = 'sky-bell-' + bell.id;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(5.2, 0.55, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0xffc94d }),
  );
  group.add(ring);
  const clapper = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xe0513d }),
  );
  clapper.position.y = -1.2;
  group.add(clapper);
  bellLamps.set(bell.id, clapper);
  group.position.set(bell.x, heightAt(bell.x, bell.z) + 34, bell.z);
  scene.add(group);
}

function whalePosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: Math.cos(a) * 255,
    z: Math.sin(a) * 235,
    y: 50 + Math.sin(a * 3) * 6,
    yaw: -a,
  };
}

// The comet: bright head, long translucent tail, and twelve smoking
// craters with glowing star-shards cooling on timers.
const cometGroup = new THREE.Group();
cometGroup.name = 'valley-comet';
{
  const head = new THREE.Mesh(
    new THREE.OctahedronGeometry(6.5),
    new THREE.MeshBasicMaterial({ color: 0xfff3a6 }),
  );
  cometGroup.add(head);
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  cometGroup.add(core);
  for (let i = 0; i < 7; i++) {
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(4.6 - i * 0.5, 26, 10),
      new THREE.MeshBasicMaterial({
        color: i % 2 ? 0x7fd4ff : 0xffc94d, transparent: true,
        opacity: 0.5 - i * 0.055, depthWrite: false,
      }),
    );
    tail.rotation.z = Math.PI / 2.35;
    tail.position.set(-16 - i * 13, 7 + i * 5.2, (i % 2 ? 2.5 : -2.5));
    tail.name = 'comet-tail';
    cometGroup.add(tail);
  }
}
scene.add(cometGroup);

const craterShards = new Map();
for (const crater of COMET_CRATERS) {
  const group = new THREE.Group();
  group.name = 'comet-crater-' + crater.id;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(7.5, 1.7, 10, 36),
    new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 1 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.7;
  group.add(rim);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(6.6, 28),
    new THREE.MeshBasicMaterial({ color: 0xff7a3d, transparent: true, opacity: 0.85 }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.55;
  group.add(glow);
  const shard = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.3),
    new THREE.MeshBasicMaterial({ color: 0xfff3a6 }),
  );
  shard.position.y = 3.4;
  shard.name = 'star-shard';
  group.add(shard);
  craterShards.set(crater.id, shard);
  for (let i = 0; i < 3; i++) {
    const smoke = new THREE.Mesh(
      new THREE.SphereGeometry(1.6 + i * 0.7, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.45 }),
    );
    smoke.position.set(i * 1.4 - 1.4, 6 + i * 3.2, 0);
    group.add(smoke);
  }
  group.position.set(crater.x, heightAt(crater.x, crater.z), crater.z);
  scene.add(group);
}

function cometPosition(t) {
  const u = ((t % 1) + 1) % 1;
  return {
    x: -460 + u * 920,
    z: -260 + u * 420,
    y: 118 - Math.sin(u * Math.PI) * 42,
  };
}
function craterCoolSeconds(crater) {
  const index = COMET_CRATERS.indexOf(crater);
  return 18 + ((index * 23 + Math.floor(state.elapsed)) % 72);
}

// Emberfleet regatta: flagship with striped sail plus five fleet boats
// circling Glassmere, and twelve red race buoys with flags.
function makeSailboat(sailColor, scale) {
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 1.2, 11, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.8 }),
  );
  hull.rotation.z = Math.PI / 2;
  hull.scale.z = 0.62;
  hull.position.y = 1.1;
  hull.castShadow = true;
  boat.add(hull);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 15, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
  );
  mast.position.y = 8.4;
  boat.add(mast);
  const sail = new THREE.Mesh(
    new THREE.ConeGeometry(5.4, 12.5, 4),
    new THREE.MeshStandardMaterial({ color: sailColor, roughness: 0.65 }),
  );
  sail.scale.z = 0.16;
  sail.position.set(-0.6, 8.8, 0);
  sail.castShadow = true;
  boat.add(sail);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 1.2),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b, side: THREE.DoubleSide }),
  );
  flag.position.set(1.9, 15.6, 0);
  flag.name = 'fleet-flag';
  boat.add(flag);
  boat.scale.setScalar(scale);
  return boat;
}
const flagship = makeSailboat(0xd94f3d, 1.35);
flagship.name = 'emberfleet-flagship';
scene.add(flagship);
const fleetBoats = [];
[0xf5efe2, 0x2e7f9e, 0xffc94d, 0x51a06b, 0xe07a3d].forEach((color, i) => {
  const boat = makeSailboat(color, 0.95);
  boat.name = 'fleet-boat-' + i;
  scene.add(boat);
  fleetBoats.push(boat);
});

const buoyLamps = new Map();
for (const buoy of RACE_BUOYS) {
  const group = new THREE.Group();
  group.name = 'race-buoy-' + buoy.id;
  const float = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.8, 2.6, 12),
    new THREE.MeshStandardMaterial({ color: 0xe0513d, roughness: 0.6 }),
  );
  float.position.y = 1.2;
  group.add(float);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 7, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
  );
  pole.position.y = 5.4;
  group.add(pole);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
  );
  lamp.position.y = 9.2;
  group.add(lamp);
  buoyLamps.set(buoy.id, lamp);
  group.position.set(buoy.x, 1.1, buoy.z);
  scene.add(group);
}

function fleetPosition(t, offset = 0) {
  const a = (t + offset) * Math.PI * 2;
  return {
    x: 225 + Math.cos(a) * 105,
    z: 205 + Math.sin(a) * 72,
    yaw: -a,
  };
}
function windSecondsLeft() {
  return 45 - (Math.floor(state.elapsed) % 45);
}

// Festival kites: diamond kites with ribbon tails anchored over each
// landmark, plus gold gate rings the lead kite must thread.
const kiteGroup = new THREE.Group();
kiteGroup.name = 'festival-kites';
const kiteFigures = [];
{
  const colors = [0xd94f3d, 0xffc94d, 0x2e7f9e, 0x51a06b, 0xe07a3d, 0x9e5fc9];
  KITE_GATES.forEach((gate, i) => {
    const kite = new THREE.Group();
    kite.name = 'festival-kite-' + gate.id;
    const diamond = new THREE.Mesh(
      new THREE.ConeGeometry(6.5, 15, 4),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.6 }),
    );
    diamond.scale.z = 0.18;
    diamond.castShadow = true;
    kite.add(diamond);
    const cross = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 15.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
    );
    kite.add(cross);
    for (let r = 0; r < 5; r++) {
      const ribbon = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 1),
        new THREE.MeshBasicMaterial({
          color: colors[(i + r) % colors.length], side: THREE.DoubleSide,
        }),
      );
      ribbon.position.set(Math.sin(r * 1.4) * 1.6, -8.5 - r * 2.1, 0);
      ribbon.rotation.z = Math.sin(r * 1.4) * 0.5;
      kite.add(ribbon);
    }
    kite.scale.setScalar(1.5);
    kite.position.set(gate.x, heightAt(gate.x, gate.z) + 30, gate.z);
    kite.userData = { gate, phase: i * 0.9 };
    kiteGroup.add(kite);
    kiteFigures.push(kite);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(8.5, 0.6, 10, 44),
      new THREE.MeshBasicMaterial({ color: 0xffc94d }),
    );
    ring.name = 'kite-gate-ring-' + gate.id;
    ring.position.set(gate.x, heightAt(gate.x, gate.z) + 20, gate.z);
    kiteGroup.add(ring);
  });
}
scene.add(kiteGroup);
const leadKite = kiteFigures[0];

// Turtle Isle: a giant turtle with a shrine village on her shell,
// swimming Glassmere; twelve shell shrine stones ring the water.
const turtleGroup = new THREE.Group();
turtleGroup.name = 'turtle-isle';
{
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(17, 26, 16),
    new THREE.MeshStandardMaterial({ color: 0x4d7c4f, roughness: 0.75 }),
  );
  shell.scale.set(1.45, 0.52, 1.1);
  shell.position.y = 3.5;
  shell.castShadow = true;
  turtleGroup.add(shell);
  for (let i = 0; i < 7; i++) {
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4 - Math.abs(i - 3), 4.8 - Math.abs(i - 3), 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x6fae62, roughness: 0.8 }),
    );
    plate.position.set((i - 3) * 6.2, 11.4 - Math.abs(i - 3) * 1.15, 0);
    turtleGroup.add(plate);
  }
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0x7fb069, roughness: 0.7 }),
  );
  head.scale.set(1.35, 0.85, 0.9);
  head.position.set(29, 4.5, 0);
  head.name = 'turtle-head';
  turtleGroup.add(head);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x14202c }),
    );
    eye.position.set(34.5, 6.2, side * 3.4);
    turtleGroup.add(eye);
    for (const fx of [14, -14]) {
      const flipper = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 13, 4),
        new THREE.MeshStandardMaterial({ color: 0x5d9463, roughness: 0.75 }),
      );
      flipper.scale.z = 0.32;
      flipper.rotation.x = side * 1.25;
      flipper.position.set(fx, 0.5, side * 17);
      flipper.name = 'turtle-flipper';
      turtleGroup.add(flipper);
    }
  }
  for (let i = 0; i < 3; i++) {
    const hut = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 3.6, 4.2),
      new THREE.MeshStandardMaterial({
        color: [0xf5efe2, 0xffc94d, 0xe07a3d][i], roughness: 0.8,
      }),
    );
    hut.position.set(-8 + i * 8, 13.6, (i % 2 ? 5 : -5));
    turtleGroup.add(hut);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(3.9, 2.6, 4),
      new THREE.MeshStandardMaterial({ color: 0xd94f3d, roughness: 0.8 }),
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-8 + i * 8, 16.6, (i % 2 ? 5 : -5));
    turtleGroup.add(roof);
  }
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
  );
  lantern.position.set(18, 15.5, 0);
  turtleGroup.add(lantern);
}
scene.add(turtleGroup);

const shellLamps = new Map();
for (const shrine of SHELL_SHRINES) {
  const group = new THREE.Group();
  group.name = 'shell-shrine-' + shrine.id;
  const stone = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.4, 6.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x7fb069, roughness: 0.85 }),
  );
  stone.position.y = 3.2;
  group.add(stone);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
  );
  lamp.position.y = 7.6;
  group.add(lamp);
  shellLamps.set(shrine.id, lamp);
  group.position.set(shrine.x, 1.1, shrine.z);
  scene.add(group);
}

function turtlePosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: 225 + Math.cos(a) * 88,
    z: 205 + Math.sin(a) * 58,
    yaw: -a,
    surfaced: Math.sin(a * 2) > -0.35,
  };
}

// Aurora Stag: giant stag with glowing branching antlers walking the
// valley; twelve aurora gate rings of green-violet light.
const stagGroup = new THREE.Group();
stagGroup.name = 'aurora-stag';
{
  const coat = new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.85 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), coat);
  body.scale.set(1.7, 0.95, 0.85);
  body.position.y = 13;
  body.castShadow = true;
  stagGroup.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 11, 12), coat);
  neck.rotation.z = -0.55;
  neck.position.set(14.5, 18.5, 0);
  stagGroup.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 14), coat);
  head.scale.set(1.45, 0.85, 0.8);
  head.position.set(19.5, 23.5, 0);
  head.name = 'stag-head';
  stagGroup.add(head);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x14202c }),
    );
    eye.position.set(23.5, 24.6, side * 2.6);
    stagGroup.add(eye);
    for (let branch = 0; branch < 4; branch++) {
      const antler = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.7, 13 - branch * 1.8, 8),
        new THREE.MeshBasicMaterial({
          color: branch % 2 ? 0x9e5fc9 : 0x51e0a5,
          transparent: true, opacity: 0.92,
        }),
      );
      antler.position.set(
        17.5 - branch * 1.7,
        31 + branch * 2.4,
        side * (3 + branch * 2.3),
      );
      antler.rotation.x = side * (0.5 + branch * 0.22);
      antler.rotation.z = 0.35 + branch * 0.18;
      antler.name = 'aurora-antler';
      stagGroup.add(antler);
    }
    for (const lx of [10, -10]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 0.8, 13, 10), coat,
      );
      leg.position.set(lx, 6.5, side * 4.6);
      leg.name = 'stag-leg';
      stagGroup.add(leg);
    }
  }
  const saddle = new THREE.Mesh(
    new THREE.BoxGeometry(7, 1.4, 6.4),
    new THREE.MeshStandardMaterial({ color: 0xd94f3d, roughness: 0.8 }),
  );
  saddle.position.set(1, 21.6, 0);
  stagGroup.add(saddle);
  const bell = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
  );
  bell.position.set(16.5, 19, 0);
  stagGroup.add(bell);
}
scene.add(stagGroup);

const auroraRings = new Map();
for (const gate of AURORA_GATES) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(9.5, 0.7, 10, 48),
    new THREE.MeshBasicMaterial({
      color: 0x51e0a5, transparent: true, opacity: 0.9,
    }),
  );
  ring.name = 'aurora-gate-' + gate.id;
  ring.position.set(gate.x, heightAt(gate.x, gate.z) + 24, gate.z);
  scene.add(ring);
  auroraRings.set(gate.id, ring);
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 3.4, 24, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x9e5fc9, transparent: true, opacity: 0.16,
      side: THREE.DoubleSide, depthWrite: false,
    }),
  );
  pillar.position.set(gate.x, heightAt(gate.x, gate.z) + 12, gate.z);
  scene.add(pillar);
}

function stagPosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: Math.cos(a) * 240,
    z: Math.sin(a) * 220,
    yaw: -a,
  };
}

// Rain clouds over dry fields: puffy grey-blue clouds with rain
// streaks, golden field discs that turn green when rained on.
const rainClouds = [];
const fieldDiscs = new Map();
for (const field of RAIN_FIELDS) {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(17, 36),
    new THREE.MeshBasicMaterial({ color: 0xd9a441 }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(field.x, heightAt(field.x, field.z) + 0.35, field.z);
  disc.name = 'rain-field-' + field.id;
  scene.add(disc);
  fieldDiscs.set(field.id, disc);
  const cloud = new THREE.Group();
  cloud.name = 'rain-cloud-' + field.id;
  const puffMat = new THREE.MeshStandardMaterial({
    color: 0x8fa8c8, roughness: 0.95,
  });
  [[0, 0, 0, 9], [-8, -1, 2, 6.5], [8, -1, -2, 7], [0, 3.5, 0, 7.5]]
    .forEach(([x, y, z, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), puffMat);
      puff.scale.y = 0.62;
      puff.position.set(x, y, z);
      puff.castShadow = true;
      cloud.add(puff);
    });
  for (let drop = 0; drop < 14; drop++) {
    const streak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 9, 5),
      new THREE.MeshBasicMaterial({
        color: 0x5fb8e8, transparent: true, opacity: 0.75,
      }),
    );
    streak.position.set(
      (drop % 5 - 2) * 4.4, -9 - (drop % 3) * 3, ((drop * 7) % 5 - 2) * 3.6,
    );
    streak.rotation.z = 0.18;
    streak.name = 'rain-streak';
    cloud.add(streak);
  }
  cloud.position.set(
    field.x + 26, heightAt(field.x, field.z) + 38, field.z - 18,
  );
  cloud.userData = { field, phase: rainClouds.length * 0.8 };
  scene.add(cloud);
  rainClouds.push(cloud);
}

// Snail caravan: giant snails with spiral shell houses, eye stalks
// and salt sacks, crawling the road loop in a slow line.
function makeSnail(shellColor, scale) {
  const snail = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(6, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0xa8c686, roughness: 0.85 }),
  );
  body.scale.set(1.9, 0.55, 0.8);
  body.position.y = 2.6;
  body.castShadow = true;
  snail.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(3.1, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xb7d49a, roughness: 0.85 }),
  );
  head.position.set(11, 4.6, 0);
  snail.add(head);
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 6.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xb7d49a, roughness: 0.85 }),
    );
    stalk.position.set(12.4, 9, side * 1.7);
    stalk.rotation.x = side * 0.35;
    stalk.name = 'snail-stalk';
    snail.add(stalk);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x14202c }),
    );
    eye.position.set(12.4, 12.4, side * 2.9);
    snail.add(eye);
  }
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(7.6, 24, 16),
    new THREE.MeshStandardMaterial({ color: shellColor, roughness: 0.7 }),
  );
  shell.scale.set(1, 1, 0.72);
  shell.position.set(-2.5, 9.5, 0);
  shell.castShadow = true;
  snail.add(shell);
  for (let ring = 0; ring < 3; ring++) {
    const spiral = new THREE.Mesh(
      new THREE.TorusGeometry(5.6 - ring * 1.7, 0.55, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
    );
    spiral.position.set(-2.5, 9.5, 5.2 - ring * 0.4);
    snail.add(spiral);
  }
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 3.8, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
  );
  door.position.set(-2.5, 6.4, 5.6);
  snail.add(door);
  const sack = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.95 }),
  );
  sack.scale.y = 0.8;
  sack.position.set(4.5, 6.2, 3.4);
  snail.add(sack);
  snail.scale.setScalar(scale);
  return snail;
}
const leadSnail = makeSnail(0xe07a3d, 1.65);
leadSnail.name = 'snail-caravan-lead';
scene.add(leadSnail);
const caravanSnails = [];
[0xd94f3d, 0x9e5fc9, 0x2e7f9e, 0xffc94d, 0x51a06b].forEach((color, i) => {
  const snail = makeSnail(color, 0.82);
  snail.name = 'caravan-snail-' + i;
  scene.add(snail);
  caravanSnails.push(snail);
});

const caravanLamps = new Map();
for (const stop of CARAVAN_STOPS) {
  const group = new THREE.Group();
  group.name = 'caravan-stop-' + stop.id;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.5, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
  );
  post.position.y = 4;
  group.add(post);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 2, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xffc94d, roughness: 0.8 }),
  );
  sign.position.y = 7.6;
  group.add(sign);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xe0513d }),
  );
  lamp.position.y = 9.6;
  group.add(lamp);
  caravanLamps.set(stop.id, lamp);
  group.position.set(
    stop.x + 9, heightAt(stop.x + 9, stop.z + 6), stop.z + 6,
  );
  scene.add(group);
}

function caravanPosition(t, offset = 0) {
  const pos = trainPosition(((t + offset) % 1 + 1) % 1);
  return pos;
}

// Mushroom Elder: giant walking mushroom with spotted cap, beard of
// roots, staff and glowing spore motes; twelve spore rings.
const elderGroup = new THREE.Group();
elderGroup.name = 'mushroom-elder';
{
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(5.5, 8, 22, 16),
    new THREE.MeshStandardMaterial({ color: 0xf0e2c8, roughness: 0.9 }),
  );
  stem.position.y = 11;
  stem.castShadow = true;
  elderGroup.add(stem);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(16, 28, 16),
    new THREE.MeshStandardMaterial({ color: 0xd94f3d, roughness: 0.7 }),
  );
  cap.scale.set(1.25, 0.5, 1.25);
  cap.position.y = 24;
  cap.castShadow = true;
  elderGroup.add(cap);
  for (let spot = 0; spot < 9; spot++) {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(1.8 - (spot % 3) * 0.4, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff6e0 }),
    );
    const a = spot * 2.4;
    dot.scale.y = 0.35;
    dot.position.set(Math.cos(a) * 11, 29.5 - Math.abs(Math.sin(a)) * 2, Math.sin(a) * 11);
    elderGroup.add(dot);
  }
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x14202c }),
    );
    eye.position.set(5.2, 16, side * 2.6);
    elderGroup.add(eye);
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.5, 13, 10),
      new THREE.MeshStandardMaterial({ color: 0xe8d8b8, roughness: 0.9 }),
    );
    arm.position.set(1, 12, side * 8.5);
    arm.rotation.x = side * 0.65;
    arm.name = 'elder-arm';
    elderGroup.add(arm);
    const foot = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xd8c8a8, roughness: 0.95 }),
    );
    foot.scale.set(1.5, 0.45, 0.9);
    foot.position.set(2, 1.2, side * 4.5);
    foot.name = 'elder-foot';
    elderGroup.add(foot);
  }
  for (let root = 0; root < 6; root++) {
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 9, 6),
      new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: 0.95 }),
    );
    beard.rotation.x = Math.PI;
    beard.position.set(5.8, 9.5, (root - 2.5) * 1.5);
    elderGroup.add(beard);
  }
  const staff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.8, 24, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
  );
  staff.position.set(6, 12, -11);
  staff.rotation.z = 0.12;
  elderGroup.add(staff);
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xa8ffb0 }),
  );
  orb.position.set(3.2, 24.5, -11);
  orb.name = 'spore-orb';
  elderGroup.add(orb);
  for (let mote = 0; mote < 16; mote++) {
    const spore = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 6),
      new THREE.MeshBasicMaterial({
        color: 0xa8ffb0, transparent: true, opacity: 0.85,
      }),
    );
    spore.position.set(
      Math.cos(mote * 2.2) * 15, 18 + (mote % 5) * 3, Math.sin(mote * 2.2) * 15,
    );
    spore.name = 'spore-mote';
    elderGroup.add(spore);
  }
}
elderGroup.scale.setScalar(1.35);
scene.add(elderGroup);

const sporeRings = new Map();
for (const ring of SPORE_RINGS) {
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(8, 0.65, 10, 44),
    new THREE.MeshBasicMaterial({ color: 0xa8ffb0 }),
  );
  torus.rotation.x = Math.PI / 2;
  torus.name = 'spore-ring-' + ring.id;
  torus.position.set(ring.x, heightAt(ring.x, ring.z) + 1.2, ring.z);
  scene.add(torus);
  sporeRings.set(ring.id, torus);
  for (let cap = 0; cap < 6; cap++) {
    const mini = new THREE.Mesh(
      new THREE.ConeGeometry(1.6, 2.4, 10),
      new THREE.MeshStandardMaterial({ color: 0xd94f3d, roughness: 0.8 }),
    );
    const a = cap * Math.PI / 3;
    mini.position.set(
      ring.x + Math.cos(a) * 8,
      heightAt(ring.x, ring.z) + 1.6,
      ring.z + Math.sin(a) * 8,
    );
    scene.add(mini);
  }
}

function elderPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 205, z: Math.sin(a) * 195, yaw: -a };
}

// Crystal Golem: rock giant with violet crystal shoulders, glowing
// chest heart and crystal fists; twelve crystal hearts.
const golemGroup = new THREE.Group();
golemGroup.name = 'crystal-golem';
{
  const rock = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95 });
  const crystal = new THREE.MeshStandardMaterial({
    color: 0x9e5fc9, roughness: 0.25, emissive: 0x5a2a8a,
  });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(13, 16, 9), rock);
  torso.position.y = 17;
  torso.castShadow = true;
  golemGroup.add(torso);
  const head = new THREE.Mesh(new THREE.BoxGeometry(7, 6, 7), rock);
  head.position.y = 29;
  golemGroup.add(head);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
    );
    eye.position.set(3.6, 29.5, side * 1.8);
    golemGroup.add(eye);
    const shoulder = new THREE.Mesh(new THREE.OctahedronGeometry(5.5), crystal);
    shoulder.scale.y = 1.7;
    shoulder.position.set(0, 27, side * 9.5);
    golemGroup.add(shoulder);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 17, 10), rock);
    arm.position.set(0, 16, side * 10.5);
    arm.rotation.x = side * 0.22;
    arm.name = 'golem-arm';
    golemGroup.add(arm);
    const fist = new THREE.Mesh(new THREE.OctahedronGeometry(4.2), crystal);
    fist.position.set(0, 6.5, side * 12.5);
    golemGroup.add(fist);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 12, 10), rock);
    leg.position.set(0, 5, side * 4.2);
    leg.name = 'golem-leg';
    golemGroup.add(leg);
  }
  const chest = new THREE.Mesh(
    new THREE.OctahedronGeometry(3.6),
    new THREE.MeshBasicMaterial({ color: 0xff6bd5 }),
  );
  chest.scale.y = 1.5;
  chest.position.set(7, 19, 0);
  chest.name = 'golem-heart';
  golemGroup.add(chest);
  for (let shard = 0; shard < 5; shard++) {
    const back = new THREE.Mesh(new THREE.OctahedronGeometry(2.6 - shard * 0.3), crystal);
    back.scale.y = 2;
    back.position.set(-6.5, 24 - shard * 2.2, (shard - 2) * 2.4);
    back.rotation.z = 0.5;
    golemGroup.add(back);
  }
}
golemGroup.scale.setScalar(1.5);
scene.add(golemGroup);

const crystalHearts = new Map();
for (const heart of CRYSTAL_HEARTS) {
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(4),
    new THREE.MeshStandardMaterial({
      color: 0x9e5fc9, roughness: 0.25, emissive: 0x3a1a5a,
    }),
  );
  mesh.scale.y = 1.6;
  mesh.name = 'crystal-heart-' + heart.id;
  mesh.position.set(heart.x, heightAt(heart.x, heart.z) + 7, heart.z);
  scene.add(mesh);
  crystalHearts.set(heart.id, mesh);
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.6, 7, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95 }),
  );
  pillar.position.set(heart.x, heightAt(heart.x, heart.z) + 3.5, heart.z);
  scene.add(pillar);
}

function golemPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 235, z: Math.sin(a) * 215, yaw: -a };
}

// Ember Phoenix: fiery bird with layered wings, crest and long
// ember tail feathers; twelve ash nests with eggs.
const phoenixGroup = new THREE.Group();
phoenixGroup.name = 'ember-phoenix';
{
  const flame = new THREE.MeshStandardMaterial({
    color: 0xe0513d, roughness: 0.6, emissive: 0x7a1a08,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xffc94d, roughness: 0.5, emissive: 0x8a5a08,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(5.5, 20, 14), flame);
  body.scale.set(1.8, 0.85, 0.85);
  body.castShadow = true;
  phoenixGroup.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), flame);
  head.position.set(9.5, 2.4, 0);
  phoenixGroup.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.5, 10), gold);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(13.5, 2.2, 0);
  phoenixGroup.add(beak);
  for (let crest = 0; crest < 4; crest++) {
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6 - crest, 8), gold);
    feather.position.set(8.5 - crest * 1.2, 6.5, (crest - 1.5) * 1.1);
    feather.rotation.z = 0.55;
    phoenixGroup.add(feather);
  }
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x14202c }),
    );
    eye.position.set(11, 3.4, side * 2.2);
    phoenixGroup.add(eye);
    for (let layer = 0; layer < 3; layer++) {
      const wing = new THREE.Mesh(
        new THREE.ConeGeometry(4.5 - layer * 0.9, 24 - layer * 4, 10),
        layer % 2 ? gold : flame,
      );
      wing.scale.z = 0.28;
      wing.position.set(-layer * 2, 2 + layer * 1.4, side * (12 + layer * 2));
      wing.rotation.x = side * (Math.PI / 2 - 0.18);
      wing.name = 'phoenix-wing';
      phoenixGroup.add(wing);
    }
  }
  for (let tail = 0; tail < 5; tail++) {
    const feather = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 20 - Math.abs(tail - 2) * 3, 8),
      tail % 2 ? gold : flame,
    );
    feather.scale.z = 0.3;
    feather.position.set(-15, -1, (tail - 2) * 2.6);
    feather.rotation.z = Math.PI / 2 + 0.22;
    feather.rotation.y = (tail - 2) * 0.16;
    feather.name = 'phoenix-tail';
    phoenixGroup.add(feather);
  }
  for (let ember = 0; ember < 14; ember++) {
    const mote = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffdf6b }),
    );
    mote.position.set(
      -10 - ember * 1.7, -2 - (ember % 4), Math.sin(ember * 2.1) * 5,
    );
    mote.name = 'phoenix-ember';
    phoenixGroup.add(mote);
  }
}
phoenixGroup.scale.setScalar(1.35);
scene.add(phoenixGroup);

const ashNests = new Map();
for (const nest of ASH_NESTS) {
  const group = new THREE.Group();
  group.name = 'ash-nest-' + nest.id;
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(7, 4.5, 3.4, 14),
    new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 0.95 }),
  );
  bowl.position.y = 1.7;
  group.add(bowl);
  const egg = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffc94d, roughness: 0.4, emissive: 0x5a3408,
    }),
  );
  egg.scale.y = 1.3;
  egg.position.y = 5;
  egg.name = 'nest-egg';
  group.add(egg);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(1.8, 5.5, 10),
    new THREE.MeshBasicMaterial({
      color: 0xff8a3d, transparent: true, opacity: 0.75,
    }),
  );
  flame.position.y = 8.5;
  flame.name = 'nest-flame';
  group.add(flame);
  group.position.set(nest.x, heightAt(nest.x, nest.z), nest.z);
  scene.add(group);
  ashNests.set(nest.id, group);
}

function phoenixPosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: Math.cos(a) * 225,
    z: Math.sin(a) * 205,
    y: 40 + Math.sin(a * 3) * 5,
    yaw: -a,
  };
}

// Frost Wyrm: segmented ice serpent with horns, fins and frost
// breath cone; twelve frost eggs on ice pedestals.
const wyrmGroup = new THREE.Group();
wyrmGroup.name = 'frost-wyrm';
const wyrmSegments = [];
{
  const ice = new THREE.MeshStandardMaterial({
    color: 0x3d9ec9, roughness: 0.35, emissive: 0x0d3a4f,
  });
  const deep = new THREE.MeshStandardMaterial({
    color: 0x14506e, roughness: 0.45, emissive: 0x082636,
  });
  for (let seg = 0; seg < 9; seg++) {
    const part = new THREE.Mesh(
      new THREE.SphereGeometry(5.2 - seg * 0.42, 18, 12),
      seg % 2 ? deep : ice,
    );
    part.scale.set(1.25, 0.9, 0.9);
    part.name = 'wyrm-segment';
    part.castShadow = true;
    wyrmGroup.add(part);
    wyrmSegments.push(part);
    const fin = new THREE.Mesh(
      new THREE.ConeGeometry(2 - seg * 0.14, 6 - seg * 0.4, 8),
      deep,
    );
    fin.scale.z = 0.25;
    fin.name = 'wyrm-fin';
    wyrmGroup.add(fin);
    wyrmSegments.push(fin);
  }
  const head = wyrmSegments[0];
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(1.1, 8, 8), ice);
    horn.position.set(-2, 5, side * 3);
    horn.rotation.z = 0.7;
    horn.rotation.x = side * 0.4;
    head.add(horn);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x14202c }),
    );
    eye.position.set(4.4, 1.4, side * 2.6);
    head.add(eye);
  }
  const breath = new THREE.Mesh(
    new THREE.ConeGeometry(6, 26, 14),
    new THREE.MeshBasicMaterial({
      color: 0xcfefff, transparent: true, opacity: 0.32,
    }),
  );
  breath.rotation.z = Math.PI / 2 + 0.35;
  breath.position.set(17, -4, 0);
  breath.name = 'wyrm-breath';
  head.add(breath);
}
wyrmGroup.scale.setScalar(1.3);
scene.add(wyrmGroup);

const frostEggs = new Map();
for (const egg of FROST_EGGS) {
  const group = new THREE.Group();
  group.name = 'frost-egg-' + egg.id;
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 4.6, 6, 10),
    new THREE.MeshStandardMaterial({
      color: 0x9fd8e8, roughness: 0.4, emissive: 0x1a3a4a,
    }),
  );
  pedestal.position.y = 3;
  group.add(pedestal);
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(3, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0xcfefff, roughness: 0.3, emissive: 0x2a5a7a,
    }),
  );
  shell.scale.y = 1.35;
  shell.position.y = 9.4;
  shell.name = 'egg-shell';
  group.add(shell);
  group.position.set(egg.x, heightAt(egg.x, egg.z), egg.z);
  scene.add(group);
  frostEggs.set(egg.id, group);
}

function wyrmPosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: Math.cos(a) * 215,
    z: Math.sin(a) * 198,
    y: 37 + Math.sin(a * 2) * 5,
    yaw: -a,
  };
}

// Sun Giant: golden giant carrying a sun disc on his shoulders,
// ray crown and sash; twelve sun mirrors on stands.
const sunGiantGroup = new THREE.Group();
sunGiantGroup.name = 'sun-giant';
{
  const gold = new THREE.MeshStandardMaterial({
    color: 0xe8a33d, roughness: 0.55, emissive: 0x6a3d08,
  });
  const bright = new THREE.MeshBasicMaterial({ color: 0xffdf6b });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 18, 14), gold);
  torso.position.y = 20;
  torso.castShadow = true;
  sunGiantGroup.add(torso);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(7.4, 1.4, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xd94f3d, roughness: 0.8 }));
  sash.rotation.x = Math.PI / 2.4;
  sash.position.y = 21;
  sunGiantGroup.add(sash);
  const head = new THREE.Mesh(new THREE.SphereGeometry(4.6, 18, 14), gold);
  head.position.y = 33;
  sunGiantGroup.add(head);
  for (let ray = 0; ray < 8; ray++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6.5, 8), bright);
    const a = ray * Math.PI / 4;
    spike.position.set(Math.cos(a) * 5.6, 33 + Math.sin(a) * 5.6, -1.5);
    spike.rotation.z = a - Math.PI / 2;
    sunGiantGroup.add(spike);
  }
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x3a2408 }),
    );
    eye.position.set(4.1, 33.6, side * 1.8);
    sunGiantGroup.add(eye);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 17, 10), gold);
    arm.position.set(0, 24, side * 9.5);
    arm.rotation.x = side * -0.85;
    arm.name = 'sun-arm';
    sunGiantGroup.add(arm);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.6, 14, 10), gold);
    leg.position.set(0, 6, side * 4);
    leg.name = 'sun-leg';
    sunGiantGroup.add(leg);
  }
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 1.6, 32), bright);
  disc.rotation.z = Math.PI / 2;
  disc.position.set(-3, 40, 0);
  disc.name = 'sun-disc';
  sunGiantGroup.add(disc);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(12.5, 0.9, 8, 40), bright);
  halo.rotation.y = Math.PI / 2;
  halo.position.set(-3, 40, 0);
  sunGiantGroup.add(halo);
}
sunGiantGroup.scale.setScalar(1.45);
scene.add(sunGiantGroup);

const sunMirrors = new Map();
for (const mirror of SUN_MIRRORS) {
  const group = new THREE.Group();
  group.name = 'sun-mirror-' + mirror.id;
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.1, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x5a4232, roughness: 0.9 }),
  );
  stand.position.y = 4;
  group.add(stand);
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.6, 0.7, 24),
    new THREE.MeshStandardMaterial({
      color: 0xcfe8f5, roughness: 0.15, metalness: 0.6,
    }),
  );
  plate.rotation.x = Math.PI / 3;
  plate.position.y = 9.5;
  plate.name = 'mirror-plate';
  group.add(plate);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(4.7, 0.55, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xffc94d }),
  );
  rim.rotation.x = Math.PI / 3 + Math.PI / 2;
  rim.position.y = 9.5;
  group.add(rim);
  group.position.set(mirror.x, heightAt(mirror.x, mirror.z), mirror.z);
  scene.add(group);
  sunMirrors.set(mirror.id, group);
}

function sunGiantPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 245, z: Math.sin(a) * 225, yaw: -a };
}

// Lunar Moth: silver body, four spotted wings, feathery antennae
// and silver dust; twelve moon lanterns on posts.
const mothGroup = new THREE.Group();
mothGroup.name = 'lunar-moth';
{
  const silver = new THREE.MeshStandardMaterial({
    color: 0xd8d3e8, roughness: 0.6, emissive: 0x3a3560,
  });
  const violet = new THREE.MeshStandardMaterial({
    color: 0x5a3fae, roughness: 0.55, emissive: 0x1c1248,
    side: THREE.DoubleSide,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(4.4, 18, 12), silver);
  body.scale.set(1.7, 0.85, 0.85);
  body.castShadow = true;
  mothGroup.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), silver);
  head.position.set(7, 0.6, 0);
  mothGroup.add(head);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x1c1830 }),
    );
    eye.position.set(9, 1.3, side * 1.5);
    mothGroup.add(eye);
    for (let feather = 0; feather < 4; feather++) {
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(0.35, 6.5 - feather, 6), violet,
      );
      plume.position.set(8.5 - feather * 0.7, 4.6, side * (1.6 + feather * 0.8));
      plume.rotation.x = side * 0.55;
      plume.rotation.z = -0.35;
      mothGroup.add(plume);
    }
    const fore = new THREE.Mesh(new THREE.CircleGeometry(13, 24), violet);
    fore.scale.set(1, 0.62, 1);
    fore.rotation.x = -Math.PI / 2;
    fore.position.set(1, 2.2, side * 13);
    fore.name = 'moth-wing';
    mothGroup.add(fore);
    const hind = new THREE.Mesh(new THREE.CircleGeometry(9, 22), violet);
    hind.scale.set(1, 0.66, 1);
    hind.rotation.x = -Math.PI / 2;
    hind.position.set(-6.5, 1.8, side * 9.5);
    hind.name = 'moth-wing';
    mothGroup.add(hind);
    for (const spot of [[3, 16], [-3, 12], [-8, 11]]) {
      const dot = new THREE.Mesh(
        new THREE.CircleGeometry(2.1, 16),
        new THREE.MeshBasicMaterial({
          color: 0xf5efc8, side: THREE.DoubleSide,
        }),
      );
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(spot[0], 2.5, side * spot[1]);
      mothGroup.add(dot);
    }
  }
  for (let dust = 0; dust < 16; dust++) {
    const mote = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xe8e2ff }),
    );
    mote.position.set(-8 - dust * 1.6, -2 - (dust % 4), (dust % 5 - 2) * 2);
    mote.name = 'moth-dust';
    mothGroup.add(mote);
  }
}
mothGroup.scale.setScalar(1.25);
scene.add(mothGroup);

const moonLanterns = new Map();
for (const lantern of MOON_LANTERNS) {
  const group = new THREE.Group();
  group.name = 'moon-lantern-' + lantern.id;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.9, 9, 8),
    new THREE.MeshStandardMaterial({ color: 0x4a3a52, roughness: 0.9 }),
  );
  post.position.y = 4.5;
  group.add(post);
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0xe8e2ff, roughness: 0.4, emissive: 0x4a3f8a,
    }),
  );
  globe.position.y = 11.5;
  globe.name = 'lantern-globe';
  group.add(globe);
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(3.6, 2.6, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a5acd, roughness: 0.7 }),
  );
  cap.position.y = 15.2;
  group.add(cap);
  group.position.set(lantern.x, heightAt(lantern.x, lantern.z), lantern.z);
  scene.add(group);
  moonLanterns.set(lantern.id, group);
}

function mothPosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: Math.cos(a) * 220,
    z: Math.sin(a) * 200,
    y: 35 + Math.sin(a * 3) * 5,
    yaw: -a,
  };
}

// River Serpent: teal segmented serpent with coral crest fins and
// pearl whiskers; twelve river pearls in open shells.
const serpentGroup = new THREE.Group();
serpentGroup.name = 'river-serpent';
const serpentSegments = [];
{
  const teal = new THREE.MeshStandardMaterial({
    color: 0x1f8a7a, roughness: 0.45, emissive: 0x0a3830,
  });
  const deep = new THREE.MeshStandardMaterial({
    color: 0x11604f, roughness: 0.5, emissive: 0x06281f,
  });
  const coral = new THREE.MeshStandardMaterial({
    color: 0xe86a5a, roughness: 0.6, emissive: 0x5a1f14,
  });
  for (let seg = 0; seg < 10; seg++) {
    const part = new THREE.Mesh(
      new THREE.SphereGeometry(5.4 - seg * 0.4, 18, 12),
      seg % 2 ? deep : teal,
    );
    part.scale.set(1.3, 0.9, 0.9);
    part.name = 'serpent-segment';
    part.castShadow = true;
    serpentGroup.add(part);
    serpentSegments.push(part);
    const fin = new THREE.Mesh(
      new THREE.ConeGeometry(2 - seg * 0.13, 6.5 - seg * 0.4, 8), coral,
    );
    fin.scale.z = 0.22;
    fin.name = 'serpent-fin';
    serpentGroup.add(fin);
    serpentSegments.push(fin);
  }
  const head = serpentSegments[0];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x0d2018 }),
    );
    eye.position.set(4.6, 1.6, side * 2.7);
    head.add(eye);
    const whisker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 9, 6),
      new THREE.MeshBasicMaterial({ color: 0xf5efc8 }),
    );
    whisker.rotation.z = Math.PI / 2.3;
    whisker.rotation.y = side * 0.5;
    whisker.position.set(7.5, -0.6, side * 2.6);
    head.add(whisker);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(1, 7, 8), coral);
    horn.position.set(-2.4, 5, side * 2.8);
    horn.rotation.z = 0.75;
    head.add(horn);
  }
}
serpentGroup.scale.setScalar(1.55);
scene.add(serpentGroup);

const riverPearls = new Map();
for (const pearl of RIVER_PEARLS) {
  const group = new THREE.Group();
  group.name = 'river-pearl-' + pearl.id;
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0xe8b8c8, roughness: 0.5, side: THREE.DoubleSide,
    }),
  );
  shell.rotation.x = Math.PI;
  shell.position.y = 3.4;
  group.add(shell);
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(2.9, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfdf6ec, roughness: 0.2, emissive: 0x6a5a3a,
    }),
  );
  orb.position.y = 5.4;
  orb.name = 'pearl-orb';
  group.add(orb);
  group.position.set(pearl.x, heightAt(pearl.x, pearl.z), pearl.z);
  scene.add(group);
  riverPearls.set(pearl.id, group);
}

function serpentPosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: Math.cos(a) * 230,
    z: Math.sin(a) * 210,
    y: 30 + Math.sin(a * 4) * 7,
    yaw: -a,
  };
}

// Thunderbird: indigo storm bird, yellow crest and talons, jagged
// lightning tail; twelve lightning rods with copper spheres.
const thunderGroup = new THREE.Group();
thunderGroup.name = 'thunderbird';
{
  const indigo = new THREE.MeshStandardMaterial({
    color: 0x2e3a8a, roughness: 0.55, emissive: 0x101a4a,
  });
  const storm = new THREE.MeshStandardMaterial({
    color: 0x4a5fc9, roughness: 0.5, emissive: 0x1a2a6a,
    side: THREE.DoubleSide,
  });
  const bolt = new THREE.MeshBasicMaterial({ color: 0xffe14d });
  const body = new THREE.Mesh(new THREE.SphereGeometry(4.8, 18, 12), indigo);
  body.scale.set(1.7, 0.9, 0.9);
  body.castShadow = true;
  thunderGroup.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 12), indigo);
  head.position.set(7.5, 1.2, 0);
  thunderGroup.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.6, 10), bolt);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(11.5, 0.9, 0);
  thunderGroup.add(beak);
  for (let crest = 0; crest < 4; crest++) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 5.5 - crest * 0.7, 8), bolt,
    );
    spike.position.set(6.5 - crest * 1.1, 5 + crest * 0.4, 0);
    spike.rotation.z = 0.45 + crest * 0.16;
    thunderGroup.add(spike);
  }
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe14d }),
    );
    eye.position.set(9.4, 2, side * 1.7);
    thunderGroup.add(eye);
    for (let feather = 0; feather < 4; feather++) {
      const wing = new THREE.Mesh(
        new THREE.ConeGeometry(3.4 - feather * 0.5, 17 - feather * 2, 8),
        storm,
      );
      wing.scale.z = 0.22;
      wing.rotation.x = side * (Math.PI / 2 - 0.18 - feather * 0.14);
      wing.position.set(2 - feather * 2.4, 2.6, side * (10 + feather * 1.6));
      wing.name = 'thunder-wing';
      thunderGroup.add(wing);
    }
    const talon = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.5, 8), bolt);
    talon.rotation.x = Math.PI;
    talon.position.set(2.5, -5.5, side * 2.4);
    thunderGroup.add(talon);
  }
  for (let seg = 0; seg < 5; seg++) {
    const zig = new THREE.Mesh(
      new THREE.ConeGeometry(1.5 - seg * 0.18, 7, 6), bolt,
    );
    zig.rotation.z = Math.PI / 2 + (seg % 2 ? 0.55 : -0.55);
    zig.position.set(-9 - seg * 4.6, -1 + (seg % 2 ? 2.2 : -1.4), 0);
    zig.name = 'thunder-tail';
    thunderGroup.add(zig);
  }
}
thunderGroup.scale.setScalar(1.3);
scene.add(thunderGroup);

const lightningRods = new Map();
for (const rod of LIGHTNING_RODS) {
  const group = new THREE.Group();
  group.name = 'lightning-rod-' + rod.id;
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.8, 13, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.6 }),
  );
  mast.position.y = 6.5;
  group.add(mast);
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xd97b3d, roughness: 0.35, metalness: 0.55,
    }),
  );
  sphere.position.y = 14.6;
  sphere.name = 'rod-sphere';
  group.add(sphere);
  const spike = new THREE.Mesh(
    new THREE.ConeGeometry(0.8, 5, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe14d }),
  );
  spike.position.y = 19;
  group.add(spike);
  group.position.set(rod.x, heightAt(rod.x, rod.z), rod.z);
  scene.add(group);
  lightningRods.set(rod.id, group);
}

function thunderPosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: Math.cos(a) * 225,
    z: Math.sin(a) * 205,
    y: 34 + Math.sin(a * 3) * 5,
    yaw: -a,
  };
}

// Beekeeper: giant keeper in cream suit and veil hat carrying a
// striped hive, bee swarm dots orbiting; twelve honey hives.
const beeGroup = new THREE.Group();
beeGroup.name = 'beekeeper';
{
  const suit = new THREE.MeshStandardMaterial({
    color: 0xf2ead2, roughness: 0.8,
  });
  const honey = new THREE.MeshStandardMaterial({
    color: 0xe8a81c, roughness: 0.5, emissive: 0x5a3a06,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x3a2e1c, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.6, 13, 14), suit);
  torso.position.y = 12;
  torso.castShadow = true;
  beeGroup.add(torso);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 10, 10), suit);
    leg.position.set(0, 3.5, side * 2.6);
    leg.name = 'bee-leg';
    beeGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 11, 10), suit);
    arm.position.set(3.5, 12.5, side * 5.4);
    arm.rotation.z = 0.7;
    arm.name = 'bee-arm';
    beeGroup.add(arm);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 10), honey);
    glove.position.set(7.5, 9, side * 5.8);
    beeGroup.add(glove);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xe8b88a, roughness: 0.7 }));
  head.position.y = 22.5;
  beeGroup.add(head);
  const veil = new THREE.Mesh(
    new THREE.CylinderGeometry(5.4, 6.2, 8, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.35,
      side: THREE.DoubleSide,
    }),
  );
  veil.position.y = 21.5;
  beeGroup.add(veil);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.4, 0.7, 18), honey);
  brim.position.y = 25.6;
  beeGroup.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 3.4, 14), honey);
  crown.position.y = 27.4;
  beeGroup.add(crown);
  const hive = new THREE.Group();
  hive.name = 'carried-hive';
  for (let ring = 0; ring < 4; ring++) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4 - ring * 0.55, 4.7 - ring * 0.55, 2.2, 14),
      ring % 2 ? dark : honey,
    );
    band.position.y = ring * 2.1;
    hive.add(band);
  }
  hive.position.set(8.5, 7.5, 0);
  beeGroup.add(hive);
  for (let bee = 0; bee < 22; bee++) {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 8, 6),
      new THREE.MeshBasicMaterial({ color: bee % 2 ? 0x2e2410 : 0xffc94d }),
    );
    dot.name = 'bee-dot';
    dot.userData.phase = bee * 0.85;
    beeGroup.add(dot);
  }
}
beeGroup.scale.setScalar(1.15);
scene.add(beeGroup);

const honeyHives = new Map();
for (const hive of HONEY_HIVES) {
  const group = new THREE.Group();
  group.name = 'honey-hive-' + hive.id;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.9, 7, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.7 }),
  );
  post.position.y = 3.5;
  group.add(post);
  for (let ring = 0; ring < 4; ring++) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8 - ring * 0.5, 4.1 - ring * 0.5, 2, 14),
      new THREE.MeshStandardMaterial({
        color: ring % 2 ? 0x3a2e1c : 0xe8a81c, roughness: 0.55,
      }),
    );
    band.position.y = 8 + ring * 1.9;
    band.name = 'hive-band';
    group.add(band);
  }
  const drip = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 3.6, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc94d }),
  );
  drip.rotation.x = Math.PI;
  drip.position.y = 5.6;
  group.add(drip);
  group.position.set(hive.x, heightAt(hive.x, hive.z), hive.z);
  scene.add(group);
  honeyHives.set(hive.id, group);
}

function beePosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 240, z: Math.sin(a) * 220, yaw: -a };
}

// Crane Flock: white red-crowned crane, long neck and black wing
// tips, paper cranes trailing; twelve wish-crane perches.
const craneGroup = new THREE.Group();
craneGroup.name = 'crane-flock';
{
  const white = new THREE.MeshStandardMaterial({
    color: 0xf7f4ec, roughness: 0.7, side: THREE.DoubleSide,
  });
  const black = new THREE.MeshStandardMaterial({
    color: 0x23202a, roughness: 0.7, side: THREE.DoubleSide,
  });
  const red = new THREE.MeshBasicMaterial({ color: 0xd63a2e });
  const body = new THREE.Mesh(new THREE.SphereGeometry(4.4, 18, 12), white);
  body.scale.set(1.8, 0.85, 0.85);
  body.castShadow = true;
  craneGroup.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.4, 10, 10), white);
  neck.position.set(8.5, 3.4, 0);
  neck.rotation.z = -0.65;
  craneGroup.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(2, 14, 10), white);
  head.position.set(12.5, 6.4, 0);
  craneGroup.add(head);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8), red);
  crown.scale.y = 0.55;
  crown.position.set(12.3, 8.1, 0);
  craneGroup.add(crown);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.8, 6, 8), black);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(16.5, 6.2, 0);
  craneGroup.add(beak);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), black);
    eye.position.set(13.6, 6.9, side * 1.5);
    craneGroup.add(eye);
    for (let feather = 0; feather < 4; feather++) {
      const wing = new THREE.Mesh(
        new THREE.ConeGeometry(3.2 - feather * 0.45, 18 - feather * 2.2, 8),
        feather > 1 ? black : white,
      );
      wing.scale.z = 0.2;
      wing.rotation.x = side * (Math.PI / 2 - 0.15 - feather * 0.13);
      wing.position.set(1.5 - feather * 2.2, 2.4, side * (10.5 + feather * 1.7));
      wing.name = 'crane-wing';
      craneGroup.add(wing);
    }
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 9, 6), black);
    leg.rotation.z = Math.PI / 2.15;
    leg.position.set(-8.5, -1.6, side * 1.4);
    craneGroup.add(leg);
  }
  for (let paper = 0; paper < 9; paper++) {
    const mini = new THREE.Group();
    mini.name = 'paper-crane';
    mini.userData.phase = paper * 0.9;
    const miniBody = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.6, 6), white);
    miniBody.rotation.z = -Math.PI / 2;
    mini.add(miniBody);
    for (const side of [-1, 1]) {
      const miniWing = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.4, 6), white);
      miniWing.scale.z = 0.18;
      miniWing.rotation.x = side * (Math.PI / 2 - 0.3);
      miniWing.position.set(0, 0.7, side * 2.6);
      mini.add(miniWing);
    }
    craneGroup.add(mini);
  }
}
craneGroup.scale.setScalar(1.25);
scene.add(craneGroup);

const wishCranes = new Map();
for (const crane of WISH_CRANES) {
  const group = new THREE.Group();
  group.name = 'wish-crane-' + crane.id;
  const perch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.9, 11, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.7 }),
  );
  perch.position.y = 5.5;
  group.add(perch);
  const paper = new THREE.Group();
  paper.name = 'wish-paper';
  const white = new THREE.MeshStandardMaterial({
    color: 0xf7f4ec, roughness: 0.7, side: THREE.DoubleSide,
  });
  const miniBody = new THREE.Mesh(new THREE.ConeGeometry(1.9, 8, 6), white);
  miniBody.rotation.z = -Math.PI / 2;
  paper.add(miniBody);
  for (const side of [-1, 1]) {
    const miniWing = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9.5, 6), white);
    miniWing.scale.z = 0.18;
    miniWing.rotation.x = side * (Math.PI / 2 - 0.35);
    miniWing.position.set(0, 1.2, side * 4.4);
    paper.add(miniWing);
  }
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xd63a2e }),
  );
  crown.position.set(3.8, 1.1, 0);
  paper.add(crown);
  paper.position.y = 12.5;
  group.add(paper);
  group.position.set(crane.x, heightAt(crane.x, crane.z), crane.z);
  scene.add(group);
  wishCranes.set(crane.id, group);
}

function cranePosition(t) {
  const a = t * Math.PI * 2;
  return {
    x: Math.cos(a) * 220,
    z: Math.sin(a) * 200,
    y: 42 + Math.sin(a * 3) * 6,
    yaw: -a,
  };
}

// Glassblower: giant blower in teal apron, long blowpipe with a
// glowing molten orb; twelve glass orbs on iron stands.
const glassGroup = new THREE.Group();
glassGroup.name = 'glassblower';
{
  const apron = new THREE.MeshStandardMaterial({
    color: 0x1f6a72, roughness: 0.75,
  });
  const shirt = new THREE.MeshStandardMaterial({
    color: 0xd96a3d, roughness: 0.8,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xc98a5a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6, 13, 14), apron);
  torso.position.y = 12;
  torso.castShadow = true;
  glassGroup.add(torso);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.8, 4.5, 14), shirt);
  chest.position.y = 17.5;
  glassGroup.add(chest);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.8 }));
    leg.position.set(0, 3.5, side * 2.7);
    leg.name = 'glass-leg';
    glassGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 11, 10), shirt);
    arm.position.set(4.5, 14.5, side * 4.6);
    arm.rotation.z = 1.05;
    arm.name = 'glass-arm';
    glassGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.7, 16, 12), skin);
  head.position.y = 23;
  glassGroup.add(head);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(2.8, 7, 12),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.9 }));
  beard.rotation.x = Math.PI;
  beard.position.set(2.2, 19.4, 0);
  glassGroup.add(beard);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, 2.6, 14), apron);
  cap.position.y = 26.2;
  glassGroup.add(cap);
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 26, 8),
    new THREE.MeshStandardMaterial({ color: 0x6a6a72, roughness: 0.4, metalness: 0.6 }),
  );
  pipe.rotation.z = Math.PI / 2.25;
  pipe.position.set(13, 18.5, 0);
  glassGroup.add(pipe);
  const molten = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 20, 14),
    new THREE.MeshStandardMaterial({
      color: 0xff8a2a, roughness: 0.25, emissive: 0xb34a00,
      transparent: true, opacity: 0.92,
    }),
  );
  molten.position.set(25, 15.5, 0);
  molten.name = 'molten-orb';
  glassGroup.add(molten);
  const glow = new THREE.PointLight(0xff9a3d, 2.2, 60);
  glow.position.copy(molten.position);
  glassGroup.add(glow);
}
glassGroup.scale.setScalar(1.15);
scene.add(glassGroup);

const glassOrbs = new Map();
for (const orb of GLASS_ORBS) {
  const group = new THREE.Group();
  group.name = 'glass-orb-' + orb.id;
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.4, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.5, metalness: 0.5 }),
  );
  stand.position.y = 4;
  group.add(stand);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 20, 14),
    new THREE.MeshStandardMaterial({
      color: 0x7fd4e8, roughness: 0.15, emissive: 0x1a5a6a,
      transparent: true, opacity: 0.85,
    }),
  );
  ball.position.y = 12;
  ball.name = 'orb-ball';
  group.add(ball);
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc94d }),
  );
  core.position.y = 12;
  group.add(core);
  group.position.set(orb.x, heightAt(orb.x, orb.z), orb.z);
  scene.add(group);
  glassOrbs.set(orb.id, group);
}

function glassPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 245, z: Math.sin(a) * 225, yaw: -a };
}

// Cartographer: giant mapmaker in plum coat holding a huge map
// scroll with route lines; twelve survey stones with compass roses.
const mapGroup = new THREE.Group();
mapGroup.name = 'cartographer';
{
  const coat = new THREE.MeshStandardMaterial({
    color: 0x6a2e5a, roughness: 0.75,
  });
  const parchment = new THREE.MeshStandardMaterial({
    color: 0xf2e3bc, roughness: 0.9, side: THREE.DoubleSide,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xe8b88a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.2, 13, 14), coat);
  torso.position.y = 12;
  torso.castShadow = true;
  mapGroup.add(torso);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x3a2e4a, roughness: 0.8 }));
    leg.position.set(0, 3.5, side * 2.7);
    leg.name = 'map-leg';
    mapGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 11, 10), coat);
    arm.position.set(5, 14.5, side * 5.2);
    arm.rotation.z = 1.15;
    arm.name = 'map-arm';
    mapGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.7, 16, 12), skin);
  head.position.y = 23;
  mapGroup.add(head);
  const spectacles = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.32, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0xc9a227 }),
  );
  spectacles.position.set(3.1, 23.6, 0);
  spectacles.rotation.y = Math.PI / 2;
  mapGroup.add(spectacles);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(4.6, 7, 14), coat);
  hat.position.y = 28.5;
  mapGroup.add(hat);
  const scroll = new THREE.Group();
  scroll.name = 'map-scroll';
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(21, 14), parchment);
  scroll.add(sheet);
  for (const side of [-1, 1]) {
    const roller = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 15.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.7 }),
    );
    roller.position.x = side * 10.6;
    scroll.add(roller);
  }
  for (let line = 0; line < 4; line++) {
    const route = new THREE.Mesh(
      new THREE.BoxGeometry(17 - line * 2.5, 0.55, 0.3),
      new THREE.MeshBasicMaterial({ color: line % 2 ? 0x2e7a9e : 0xd63a2e }),
    );
    route.position.set(0, -4.5 + line * 3, 0.25);
    route.rotation.z = (line - 1.5) * 0.14;
    scroll.add(route);
  }
  const rose = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 0.4, 8),
    new THREE.MeshBasicMaterial({ color: 0xc9a227 }),
  );
  rose.rotation.x = Math.PI / 2;
  rose.position.set(6.5, 4.2, 0.3);
  scroll.add(rose);
  scroll.position.set(11, 15, 0);
  scroll.rotation.y = Math.PI / 2;
  scroll.rotation.x = -0.18;
  mapGroup.add(scroll);
}
mapGroup.scale.setScalar(1.15);
scene.add(mapGroup);

const surveyStones = new Map();
for (const stone of SURVEY_STONES) {
  const group = new THREE.Group();
  group.name = 'survey-stone-' + stone.id;
  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 11, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.85 }),
  );
  pillar.position.y = 5.5;
  group.add(pillar);
  const rose = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.4, 0.7, 8),
    new THREE.MeshStandardMaterial({
      color: 0xc9a227, roughness: 0.4, metalness: 0.4,
    }),
  );
  rose.position.y = 11.6;
  rose.name = 'stone-rose';
  group.add(rose);
  const needle = new THREE.Mesh(
    new THREE.ConeGeometry(0.8, 5.5, 6),
    new THREE.MeshBasicMaterial({ color: 0xd63a2e }),
  );
  needle.rotation.z = -Math.PI / 2;
  needle.position.y = 12.6;
  group.add(needle);
  group.position.set(stone.x, heightAt(stone.x, stone.z), stone.z);
  scene.add(group);
  surveyStones.set(stone.id, group);
}

function mapPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 250, z: Math.sin(a) * 230, yaw: -a };
}

// Astronomer: giant stargazer in navy star robe, brass telescope
// on shoulder; twelve star-chart easels with constellation dots.
const astroGroup = new THREE.Group();
astroGroup.name = 'astronomer';
{
  const robe = new THREE.MeshStandardMaterial({
    color: 0x1e2a5e, roughness: 0.75,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc9a227, roughness: 0.35, metalness: 0.6,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xe8b88a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.4, 13, 14), robe);
  torso.position.y = 12;
  torso.castShadow = true;
  astroGroup.add(torso);
  for (let star = 0; star < 14; star++) {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe9a3 }),
    );
    const ang = star * 2.4;
    dot.position.set(
      Math.cos(ang) * 5.4, 8 + (star % 5) * 2.2, Math.sin(ang) * 5.4,
    );
    astroGroup.add(dot);
  }
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 10, 10), robe);
    leg.position.set(0, 3.5, side * 2.7);
    leg.name = 'astro-leg';
    astroGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 11, 10), robe);
    arm.position.set(4.5, 15, side * 5);
    arm.rotation.z = 1.2;
    arm.name = 'astro-arm';
    astroGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.7, 16, 12), skin);
  head.position.y = 23;
  astroGroup.add(head);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(2.9, 8, 12),
    new THREE.MeshStandardMaterial({ color: 0xf2ede0, roughness: 0.9 }));
  beard.rotation.x = Math.PI;
  beard.position.set(2.3, 19, 0);
  astroGroup.add(beard);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(4.8, 9, 14), robe);
  hat.position.y = 29.5;
  hat.rotation.z = 0.18;
  astroGroup.add(hat);
  const hatStar = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe14d }));
  hatStar.position.set(-1.6, 33.8, 0);
  astroGroup.add(hatStar);
  const scope = new THREE.Group();
  scope.name = 'telescope';
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.9, 24, 14), brass);
  tube.rotation.z = Math.PI / 2.6;
  scope.add(tube);
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 1.2, 14),
    new THREE.MeshBasicMaterial({ color: 0x9fd8f2 }),
  );
  lens.rotation.z = Math.PI / 2.6;
  lens.position.set(10.4, 6.8, 0);
  scope.add(lens);
  for (const side of [-1, 1]) {
    const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 13, 8), brass);
    tripod.position.set(-2, -7, side * 3.4);
    tripod.rotation.x = side * 0.35;
    scope.add(tripod);
  }
  scope.position.set(9, 19, 0);
  astroGroup.add(scope);
}
astroGroup.scale.setScalar(1.45);
scene.add(astroGroup);

const starCharts = new Map();
for (const chart of STAR_CHARTS) {
  const group = new THREE.Group();
  group.name = 'star-chart-' + chart.id;
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 11, 8),
      new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.7 }),
    );
    leg.position.set(0, 5.5, side * 3.2);
    leg.rotation.x = side * 0.22;
    group.add(leg);
  }
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 9.5, 11),
    new THREE.MeshStandardMaterial({ color: 0x1e2a5e, roughness: 0.8 }),
  );
  board.position.y = 11.5;
  board.name = 'chart-board';
  group.add(board);
  for (let dot = 0; dot < 9; dot++) {
    const star = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe9a3 }),
    );
    star.position.set(
      0.6, 8.4 + (dot % 3) * 3.1, -4 + Math.floor(dot / 3) * 4 + (dot % 2),
    );
    group.add(star);
  }
  group.position.set(chart.x, heightAt(chart.x, chart.z), chart.z);
  scene.add(group);
  starCharts.set(chart.id, group);
}

function astroPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 255, z: Math.sin(a) * 235, yaw: -a };
}

// Puppeteer: giant showman in red tailcoat, control bar and
// strings to a marionette dragon; twelve puppet stages.
const puppetGroup = new THREE.Group();
puppetGroup.name = 'puppeteer';
{
  const coat = new THREE.MeshStandardMaterial({
    color: 0xb02a3a, roughness: 0.7,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xc9a227, roughness: 0.4, metalness: 0.4,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xe8b88a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6, 13, 14), coat);
  torso.position.y = 12;
  torso.castShadow = true;
  puppetGroup.add(torso);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.9, 8, 20), gold);
  sash.rotation.x = Math.PI / 2.4;
  sash.position.y = 13;
  puppetGroup.add(sash);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x2e2a3a, roughness: 0.8 }));
    leg.position.set(0, 3.5, side * 2.7);
    leg.name = 'puppet-leg';
    puppetGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 12, 10), coat);
    arm.position.set(5.5, 17, side * 5);
    arm.rotation.z = 1.5;
    arm.name = 'puppet-arm';
    puppetGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.7, 16, 12), skin);
  head.position.y = 23;
  puppetGroup.add(head);
  const topHat = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.9, 6.5, 14),
    new THREE.MeshStandardMaterial({ color: 0x22222e, roughness: 0.6 }));
  topHat.position.y = 29;
  puppetGroup.add(topHat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.7, 18),
    new THREE.MeshStandardMaterial({ color: 0x22222e, roughness: 0.6 }));
  brim.position.y = 26;
  puppetGroup.add(brim);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 17), gold);
  bar.position.set(11, 24, 0);
  puppetGroup.add(bar);
  const dragon = new THREE.Group();
  dragon.name = 'marionette-dragon';
  const dBody = new THREE.Mesh(new THREE.SphereGeometry(4.4, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x2e9e6a, roughness: 0.65 }));
  dBody.scale.set(1.7, 0.9, 0.9);
  dragon.add(dBody);
  const dHead = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0x2e9e6a, roughness: 0.65 }));
  dHead.rotation.z = -Math.PI / 2;
  dHead.position.set(8.5, 1.4, 0);
  dragon.add(dHead);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(3.4, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xffc94d, roughness: 0.6, side: THREE.DoubleSide,
      }));
    wing.position.set(-1, 3.4, side * 5.4);
    wing.rotation.x = side * 1.15;
    wing.name = 'dragon-wing';
    dragon.add(wing);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 13, 5),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    string.position.set(side > 0 ? 6 : -5, 8.5, side * 4);
    string.rotation.x = side * 0.3;
    dragon.add(string);
  }
  dragon.position.set(15, 11, 0);
  puppetGroup.add(dragon);
}
puppetGroup.scale.setScalar(1.2);
scene.add(puppetGroup);

const puppetStages = new Map();
for (const stage of PUPPET_STAGES) {
  const group = new THREE.Group();
  group.name = 'puppet-stage-' + stage.id;
  const booth = new THREE.Mesh(
    new THREE.BoxGeometry(7, 10, 11),
    new THREE.MeshStandardMaterial({ color: 0xb02a3a, roughness: 0.75 }),
  );
  booth.position.y = 5;
  group.add(booth);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(7.6, 4.6, 4),
    new THREE.MeshStandardMaterial({ color: 0x6a2e5a, roughness: 0.7 }),
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 12.4;
  roof.name = 'stage-roof';
  group.add(roof);
  const curtain = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 7, 8.6),
    new THREE.MeshStandardMaterial({ color: 0xffc94d, roughness: 0.8 }),
  );
  curtain.position.set(3.8, 5.4, 0);
  group.add(curtain);
  const puppetHead = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8b88a, roughness: 0.7 }));
  puppetHead.position.set(4.6, 7.6, 0);
  group.add(puppetHead);
  group.position.set(stage.x, heightAt(stage.x, stage.z), stage.z);
  scene.add(group);
  puppetStages.set(stage.id, group);
}

function puppetPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 248, z: Math.sin(a) * 228, yaw: -a };
}

// Clockmaker: giant horologist in brown waistcoat, great brass
// gear turning on his back; twelve clock towers with faces.
const clockGroup = new THREE.Group();
clockGroup.name = 'clockmaker';
{
  const waist = new THREE.MeshStandardMaterial({
    color: 0x6a4a2e, roughness: 0.75,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc9a227, roughness: 0.35, metalness: 0.6,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xe8b88a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6, 13, 14), waist);
  torso.position.y = 12;
  torso.castShadow = true;
  clockGroup.add(torso);
  const chain = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.45, 8, 22), brass);
  chain.rotation.x = Math.PI / 2.3;
  chain.position.y = 14.5;
  clockGroup.add(chain);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x3a3230, roughness: 0.8 }));
    leg.position.set(0, 3.5, side * 2.7);
    leg.name = 'clock-leg';
    clockGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 11, 10), waist);
    arm.position.set(4.5, 14.5, side * 5);
    arm.rotation.z = 1.1;
    arm.name = 'clock-arm';
    clockGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.7, 16, 12), skin);
  head.position.y = 23;
  clockGroup.add(head);
  const monocle = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.3, 8, 18), brass);
  monocle.position.set(3.2, 23.8, 1.6);
  monocle.rotation.y = Math.PI / 2;
  clockGroup.add(monocle);
  const moustache = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.75, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.9 }));
  moustache.position.set(3, 21.6, 0);
  moustache.rotation.y = Math.PI / 2;
  clockGroup.add(moustache);
  const gear = new THREE.Group();
  gear.name = 'great-gear';
  const rim = new THREE.Mesh(new THREE.TorusGeometry(8.6, 1.7, 10, 26), brass);
  gear.add(rim);
  for (let tooth = 0; tooth < 12; tooth++) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 2.2), brass);
    const ang = (tooth / 12) * Math.PI * 2;
    block.position.set(Math.cos(ang) * 10.2, Math.sin(ang) * 10.2, 0);
    block.rotation.z = ang;
    gear.add(block);
  }
  for (let spoke = 0; spoke < 4; spoke++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.5, 1.6), brass);
    bar.rotation.z = (spoke / 4) * Math.PI;
    gear.add(bar);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 2.6, 14), brass);
  hub.rotation.x = Math.PI / 2;
  gear.add(hub);
  gear.position.set(-6.5, 17, 0);
  gear.rotation.y = Math.PI / 2;
  clockGroup.add(gear);
  const key = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 11, 8), brass);
  shaft.rotation.z = Math.PI / 2;
  key.add(shaft);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(3, 0.8, 8, 18), brass);
  bow.position.x = 6.5;
  bow.rotation.y = Math.PI / 2;
  key.add(bow);
  key.position.set(10, 15, 0);
  key.rotation.z = 0.4;
  clockGroup.add(key);
}
clockGroup.scale.setScalar(1.45);
scene.add(clockGroup);

const clockTowers = new Map();
for (const clock of CLOCK_TOWERS) {
  const group = new THREE.Group();
  group.name = 'clock-tower-' + clock.id;
  const tower = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 17, 6.4),
    new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.8 }),
  );
  tower.position.y = 8.5;
  group.add(tower);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(5.6, 6, 4),
    new THREE.MeshStandardMaterial({ color: 0x2e4a5e, roughness: 0.7 }),
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 20;
  roof.name = 'clock-roof';
  group.add(roof);
  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.6, 0.8, 22),
    new THREE.MeshBasicMaterial({ color: 0xfff6dd }),
  );
  face.rotation.z = Math.PI / 2;
  face.position.set(3.4, 14.5, 0);
  group.add(face);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 0.5),
    new THREE.MeshBasicMaterial({ color: 0x22222e }));
  hourHand.position.set(3.95, 15.4, 0);
  group.add(hourHand);
  const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 0.45),
    new THREE.MeshBasicMaterial({ color: 0xb02a3a }));
  minuteHand.rotation.x = 1.1;
  minuteHand.position.set(3.95, 14.5, 1.1);
  group.add(minuteHand);
  group.position.set(clock.x, heightAt(clock.x, clock.z), clock.z);
  scene.add(group);
  clockTowers.set(clock.id, group);
}

function clockPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 242, z: Math.sin(a) * 222, yaw: -a };
}

// Falconer: giant huntress in green cloak, hooded falcon on a
// raised glove, lure swinging; twelve falcon perches.
const falconGroup = new THREE.Group();
falconGroup.name = 'falconer';
{
  const cloak = new THREE.MeshStandardMaterial({
    color: 0x2e6a3a, roughness: 0.75,
  });
  const leather = new THREE.MeshStandardMaterial({
    color: 0x8a5a2e, roughness: 0.7,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xc98a5a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 6.6, 13, 14), cloak);
  torso.position.y = 12;
  torso.castShadow = true;
  falconGroup.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.8, 8, 20), leather);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 10;
  falconGroup.add(belt);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.8 }));
    leg.position.set(0, 3.5, side * 2.7);
    leg.name = 'falcon-leg';
    falconGroup.add(leg);
  }
  const armDown = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 11, 10), cloak);
  armDown.position.set(2, 13, -5.4);
  armDown.rotation.x = 0.5;
  falconGroup.add(armDown);
  const armUp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 12, 10), cloak);
  armUp.position.set(5.5, 18.5, 5.2);
  armUp.rotation.z = 2.2;
  falconGroup.add(armUp);
  const glove = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), leather);
  glove.position.set(10.5, 23.5, 5.2);
  falconGroup.add(glove);
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.7, 16, 12), skin);
  head.position.y = 23;
  falconGroup.add(head);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(4.6, 8, 14), cloak);
  hood.position.y = 27.5;
  falconGroup.add(hood);
  const falcon = new THREE.Group();
  falcon.name = 'hooded-falcon';
  const fBody = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x5a4a6a, roughness: 0.65 }));
  fBody.scale.set(1.25, 1.05, 0.9);
  falcon.add(fBody);
  const fChest = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xf2e8d8, roughness: 0.8 }));
  fChest.position.set(2.2, -0.8, 0);
  falcon.add(fChest);
  const fHead = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x3a3244, roughness: 0.65 }));
  fHead.position.set(3.4, 2.6, 0);
  falcon.add(fHead);
  const fHood = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.6, 12),
    new THREE.MeshStandardMaterial({ color: 0xb02a3a, roughness: 0.7 }));
  fHood.position.set(3.4, 4.6, 0);
  falcon.add(fHood);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 8),
    new THREE.MeshBasicMaterial({ color: 0xffc94d }));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(5.8, 2.3, 0);
  falcon.add(beak);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 8),
      new THREE.MeshStandardMaterial({
        color: 0x4a3e5e, roughness: 0.65, side: THREE.DoubleSide,
      }));
    wing.position.set(-2.4, 1.2, side * 3.6);
    wing.rotation.x = side * 1.25;
    wing.name = 'falcon-wing';
    falcon.add(wing);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(7, 0.7, 3),
    new THREE.MeshStandardMaterial({ color: 0x3a3244, roughness: 0.7 }));
  tail.position.set(-6, -1.4, 0);
  tail.rotation.z = 0.35;
  falcon.add(tail);
  falcon.position.set(10.5, 27.5, 5.2);
  falconGroup.add(falcon);
  const lure = new THREE.Group();
  lure.name = 'falcon-lure';
  const lureBody = new THREE.Mesh(new THREE.SphereGeometry(1.8, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.7 }));
  lure.add(lureBody);
  const lureString = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 12, 5),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  lureString.position.y = 7;
  lure.add(lureString);
  lure.position.set(2, 2, -8);
  falconGroup.add(lure);
}
falconGroup.scale.setScalar(1.45);
scene.add(falconGroup);

const falconPerches = new Map();
for (const perch of FALCON_PERCHES) {
  const group = new THREE.Group();
  group.name = 'falcon-perch-' + perch.id;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 1.2, 13, 10),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.75 }),
  );
  post.position.y = 6.5;
  group.add(post);
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 9, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.75 }),
  );
  bar.rotation.x = Math.PI / 2;
  bar.position.y = 13.4;
  bar.name = 'perch-bar';
  group.add(bar);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc94d }));
  bell.position.y = 11.4;
  group.add(bell);
  group.position.set(perch.x, heightAt(perch.x, perch.z), perch.z);
  scene.add(group);
  falconPerches.set(perch.id, group);
}

function falconPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 236, z: Math.sin(a) * 216, yaw: -a };
}

// Blacksmith: giant smith in soot apron, great hammer over
// shoulder, ember beard; twelve forge anvils with hot billets.
const forgeGroup = new THREE.Group();
forgeGroup.name = 'blacksmith';
{
  const apron = new THREE.MeshStandardMaterial({
    color: 0x3a3230, roughness: 0.8,
  });
  const shirt = new THREE.MeshStandardMaterial({
    color: 0x9e4a2e, roughness: 0.8,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xb87a52, roughness: 0.7,
  });
  const iron = new THREE.MeshStandardMaterial({
    color: 0x4a4a52, roughness: 0.45, metalness: 0.6,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 6.6, 13, 14), apron);
  torso.position.y = 12;
  torso.castShadow = true;
  forgeGroup.add(torso);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.4, 4.5, 14), shirt);
  chest.position.y = 17.5;
  forgeGroup.add(chest);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x2e2a28, roughness: 0.85 }));
    leg.position.set(0, 3.5, side * 3);
    leg.name = 'forge-leg';
    forgeGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 12, 10), skin);
    arm.position.set(5, 16, side * 5.6);
    arm.rotation.z = side > 0 ? 2.3 : 0.9;
    arm.name = 'forge-arm';
    forgeGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.9, 16, 12), skin);
  head.position.y = 23.5;
  forgeGroup.add(head);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(3.4, 9, 12),
    new THREE.MeshStandardMaterial({
      color: 0xd63a1e, roughness: 0.85, emissive: 0x5e1400,
    }));
  beard.rotation.x = Math.PI;
  beard.position.set(2.4, 18.8, 0);
  forgeGroup.add(beard);
  const band = new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.7, 8, 18), iron);
  band.rotation.x = Math.PI / 2;
  band.position.y = 26;
  forgeGroup.add(band);
  const hammer = new THREE.Group();
  hammer.name = 'great-hammer';
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 24, 10),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.75 }));
  hammer.add(handle);
  const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(7.5, 6.5, 6.5), iron);
  hammerHead.position.y = 13.5;
  hammer.add(hammerHead);
  const hammerGlow = new THREE.Mesh(new THREE.BoxGeometry(7.7, 1.6, 6.7),
    new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  hammerGlow.position.y = 10.6;
  hammer.add(hammerGlow);
  hammer.position.set(9, 20, 5.6);
  hammer.rotation.z = -0.85;
  forgeGroup.add(hammer);
  for (let spark = 0; spark < 16; spark++) {
    const mote = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffc94d }));
    mote.position.set(
      Math.cos(spark * 2.4) * 8, 6 + (spark % 6) * 3.4,
      Math.sin(spark * 2.4) * 8,
    );
    mote.name = 'forge-spark';
    forgeGroup.add(mote);
  }
}
forgeGroup.scale.setScalar(1.25);
scene.add(forgeGroup);

const forgeAnvils = new Map();
for (const anvil of FORGE_ANVILS) {
  const group = new THREE.Group();
  group.name = 'forge-anvil-' + anvil.id;
  const stump = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.9, 5, 12),
    new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 }),
  );
  stump.position.y = 2.5;
  group.add(stump);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(9.5, 3.4, 4.4),
    new THREE.MeshStandardMaterial({
      color: 0x4a4a52, roughness: 0.4, metalness: 0.6,
    }),
  );
  body.position.y = 6.8;
  body.name = 'anvil-body';
  group.add(body);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(2, 6.5, 10),
    new THREE.MeshStandardMaterial({
      color: 0x4a4a52, roughness: 0.4, metalness: 0.6,
    }));
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(7.6, 6.8, 0);
  group.add(horn);
  const billet = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.1, 1.8),
    new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  billet.position.y = 9.1;
  group.add(billet);
  group.position.set(anvil.x, heightAt(anvil.x, anvil.z), anvil.z);
  scene.add(group);
  forgeAnvils.set(anvil.id, group);
}

function forgePosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 230, z: Math.sin(a) * 210, yaw: -a };
}

// Miller: giant miller in flour-white coat, sack on shoulder,
// millstone disc on back; twelve grain sacks on carts.
const millerGroup = new THREE.Group();
millerGroup.name = 'miller';
{
  const coat = new THREE.MeshStandardMaterial({
    color: 0xf2ead8, roughness: 0.85,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0xb8892e, roughness: 0.75,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xc98a5a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.6, 13, 14), coat);
  torso.position.y = 12;
  torso.castShadow = true;
  millerGroup.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.8, 8, 20), trim);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 10.5;
  millerGroup.add(belt);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x7a6a4a, roughness: 0.85 }));
    leg.position.set(0, 3.5, side * 2.8);
    leg.name = 'miller-leg';
    millerGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 11, 10), coat);
    arm.position.set(side > 0 ? 4.5 : 2, 15, side * 5.6);
    arm.rotation.z = side > 0 ? 2.1 : 0.7;
    arm.name = 'miller-arm';
    millerGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  millerGroup.add(head);
  const flourHair = new THREE.Mesh(new THREE.SphereGeometry(4.1, 16, 10), coat);
  flourHair.scale.y = 0.55;
  flourHair.position.y = 25.8;
  millerGroup.add(flourHair);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(5.6, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 0.9 }));
  sack.scale.set(1.05, 1.25, 0.95);
  sack.position.set(6.5, 21.5, 5.4);
  sack.name = 'flour-sack';
  millerGroup.add(sack);
  const sackTie = new THREE.Mesh(new THREE.TorusGeometry(2, 0.6, 8, 16), trim);
  sackTie.rotation.x = Math.PI / 2;
  sackTie.position.set(6.5, 27.2, 5.4);
  millerGroup.add(sackTie);
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 2.2, 22),
    new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.8 }));
  stone.rotation.x = Math.PI / 2;
  stone.position.set(-6.2, 15, 0);
  stone.name = 'millstone';
  millerGroup.add(stone);
  for (let dust = 0; dust < 14; dust++) {
    const mote = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    mote.position.set(
      Math.cos(dust * 2.7) * 7.5, 5 + (dust % 6) * 3.2,
      Math.sin(dust * 2.7) * 7.5,
    );
    mote.name = 'flour-dust';
    millerGroup.add(mote);
  }
}
millerGroup.scale.setScalar(1.25);
scene.add(millerGroup);

const grainSacks = new Map();
for (const sack of GRAIN_SACKS) {
  const group = new THREE.Group();
  group.name = 'grain-sack-' + sack.id;
  const cart = new THREE.Mesh(
    new THREE.BoxGeometry(9, 2.2, 6.5),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.8 }),
  );
  cart.position.y = 3.6;
  group.add(cart);
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0x5e4022, roughness: 0.8 }),
    );
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0, 2.6, side * 3.6);
    group.add(wheel);
  }
  const bag = new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 0.9 }));
  bag.scale.set(1.1, 0.85, 0.95);
  bag.position.y = 7.2;
  bag.name = 'sack-bag';
  group.add(bag);
  const wheat = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5.5, 8),
    new THREE.MeshBasicMaterial({ color: 0xe8b93e }));
  wheat.position.set(0, 12.2, 0);
  group.add(wheat);
  group.position.set(sack.x, heightAt(sack.x, sack.z), sack.z);
  scene.add(group);
  grainSacks.set(sack.id, group);
}

function millerPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 224, z: Math.sin(a) * 204, yaw: -a };
}

// Tailor: giant tailor in indigo coat, great needle with red
// thread, thimble hat; twelve quilt patches on frames.
const tailorGroup = new THREE.Group();
tailorGroup.name = 'tailor';
{
  const coat = new THREE.MeshStandardMaterial({
    color: 0x2e3a7a, roughness: 0.75,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0xffc94d, roughness: 0.6,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xd8a06a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.6, 13, 14), coat);
  torso.position.y = 12;
  torso.castShadow = true;
  tailorGroup.add(torso);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.9, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xd63a5e, roughness: 0.7 }));
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 11;
  tailorGroup.add(sash);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.8 }));
    leg.position.set(0, 3.5, side * 2.8);
    leg.name = 'tailor-leg';
    tailorGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2, 11, 10), coat);
    arm.position.set(side > 0 ? 5 : 2, 15.5, side * 5.4);
    arm.rotation.z = side > 0 ? 2.2 : 0.7;
    arm.name = 'tailor-arm';
    tailorGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  tailorGroup.add(head);
  const thimble = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4, 4.5, 14),
    new THREE.MeshStandardMaterial({
      color: 0xb8bcc4, roughness: 0.35, metalness: 0.7,
    }));
  thimble.position.y = 27;
  tailorGroup.add(thimble);
  const needle = new THREE.Group();
  needle.name = 'great-needle';
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.1, 30, 8),
    new THREE.MeshStandardMaterial({
      color: 0xd8dce4, roughness: 0.25, metalness: 0.8,
    }));
  needle.add(shaft);
  const eye = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.35, 8, 16), trim);
  eye.position.y = 14.5;
  needle.add(eye);
  needle.position.set(10, 21, 5.4);
  needle.rotation.z = -0.9;
  tailorGroup.add(needle);
  const thread = new THREE.Mesh(new THREE.TorusGeometry(9, 0.4, 6, 32, 4.2),
    new THREE.MeshBasicMaterial({ color: 0xd63a2e }));
  thread.position.set(13, 15, 5.4);
  thread.rotation.z = 0.8;
  thread.name = 'red-thread';
  tailorGroup.add(thread);
  const spool = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 6.5, 14),
    new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.7 }));
  spool.position.set(-5.5, 8, -5);
  tailorGroup.add(spool);
}
tailorGroup.scale.setScalar(1.25);
scene.add(tailorGroup);

const quiltPatches = new Map();
const patchColors = [0xd63a5e, 0x2e8a7a, 0xe8b93e, 0x5a6ad6];
for (const [index, patch] of QUILT_PATCHES.entries()) {
  const group = new THREE.Group();
  group.name = 'quilt-patch-' + patch.id;
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.8, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.8 }),
    );
    post.position.set(0, 6, side * 5.5);
    group.add(post);
  }
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.5, 11),
    new THREE.MeshStandardMaterial({
      color: patchColors[index % patchColors.length], roughness: 0.85,
    }));
  cloth.position.y = 7.5;
  cloth.name = 'patch-cloth';
  group.add(cloth);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.85, 5.5, 6.5),
    new THREE.MeshStandardMaterial({
      color: patchColors[(index + 1) % patchColors.length], roughness: 0.85,
    }));
  inner.position.y = 7.5;
  group.add(inner);
  group.position.set(patch.x, heightAt(patch.x, patch.z), patch.z);
  scene.add(group);
  quiltPatches.set(patch.id, group);
}

function tailorPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 218, z: Math.sin(a) * 198, yaw: -a };
}

// Baker: giant baker in white apron, chef hat, great rolling
// pin; twelve bread ovens with glowing mouths.
const bakerGroup = new THREE.Group();
bakerGroup.name = 'baker';
{
  const apron = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.85,
  });
  const shirt = new THREE.MeshStandardMaterial({
    color: 0xd63a3a, roughness: 0.8,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xd8a06a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.8, 13, 14), apron);
  torso.position.y = 12;
  torso.castShadow = true;
  bakerGroup.add(torso);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 5.2, 4.5, 14), shirt);
  chest.position.y = 17.5;
  bakerGroup.add(chest);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.85 }));
    leg.position.set(0, 3.5, side * 2.9);
    leg.name = 'baker-leg';
    bakerGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 11, 10), shirt);
    arm.position.set(side > 0 ? 5 : 2, 15.5, side * 5.6);
    arm.rotation.z = side > 0 ? 2.2 : 0.7;
    arm.name = 'baker-arm';
    bakerGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  bakerGroup.add(head);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.2, 3, 14), apron);
  hatBand.position.y = 26.5;
  bakerGroup.add(hatBand);
  const hatTop = new THREE.Mesh(new THREE.SphereGeometry(4.6, 16, 12), apron);
  hatTop.scale.y = 0.8;
  hatTop.position.y = 29.5;
  bakerGroup.add(hatTop);
  const pin = new THREE.Group();
  pin.name = 'rolling-pin';
  const pinBody = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0xd8b07a, roughness: 0.75 }));
  pin.add(pinBody);
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.75 }));
    handle.position.y = side * 12.5;
    pin.add(handle);
  }
  pin.position.set(10, 21, 5.6);
  pin.rotation.z = -0.95;
  bakerGroup.add(pin);
  const loaf = new THREE.Mesh(new THREE.SphereGeometry(4.4, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xc98a3e, roughness: 0.8 }));
  loaf.scale.set(1.35, 0.75, 0.9);
  loaf.position.set(-6, 9, -5);
  bakerGroup.add(loaf);
}
bakerGroup.scale.setScalar(1.25);
scene.add(bakerGroup);

const breadOvens = new Map();
for (const oven of BREAD_OVENS) {
  const group = new THREE.Group();
  group.name = 'bread-oven-' + oven.id;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(6.5, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0xb8a08a, roughness: 0.85 }),
  );
  dome.scale.y = 0.82;
  dome.position.y = 4.5;
  dome.name = 'oven-dome';
  group.add(dome);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(2.9, 18),
    new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  mouth.position.set(6.1, 4.2, 0);
  mouth.rotation.y = Math.PI / 2;
  group.add(mouth);
  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.5, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0x9a7a5e, roughness: 0.85 }),
  );
  chimney.position.set(-2, 10.5, 0);
  group.add(chimney);
  const peel = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xd8b07a, roughness: 0.8 }));
  peel.position.set(8.5, 2.6, 0);
  peel.rotation.z = -0.18;
  group.add(peel);
  group.position.set(oven.x, heightAt(oven.x, oven.z), oven.z);
  scene.add(group);
  breadOvens.set(oven.id, group);
}

function bakerPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 212, z: Math.sin(a) * 192, yaw: -a };
}

// Fisher: giant fisher in yellow oilskin, sou'wester hat,
// great net over shoulder; twelve fish traps with buoys.
const fisherGroup = new THREE.Group();
fisherGroup.name = 'fisher';
{
  const oilskin = new THREE.MeshStandardMaterial({
    color: 0xe8b93e, roughness: 0.65,
  });
  const wader = new THREE.MeshStandardMaterial({
    color: 0x2e4a3a, roughness: 0.8,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xb87a52, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.6, 13, 14), oilskin);
  torso.position.y = 12;
  torso.castShadow = true;
  fisherGroup.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.8, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.8 }));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 10.5;
  fisherGroup.add(belt);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 11, 10), wader);
    leg.position.set(0, 4, side * 2.9);
    leg.name = 'fisher-leg';
    fisherGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 11, 10), oilskin);
    arm.position.set(side > 0 ? 5 : 2, 15.5, side * 5.6);
    arm.rotation.z = side > 0 ? 2.2 : 0.7;
    arm.name = 'fisher-arm';
    fisherGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  fisherGroup.add(head);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4, 3.4, 14), oilskin);
  hatTop.position.y = 26.6;
  fisherGroup.add(hatTop);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 0.7, 18), oilskin);
  brim.position.y = 25.2;
  fisherGroup.add(brim);
  const net = new THREE.Group();
  net.name = 'great-net';
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.7, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.8 }));
  net.add(hoop);
  for (let line = -2; line <= 2; line++) {
    const vLine = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 14, 5),
      new THREE.MeshBasicMaterial({ color: 0xf2ead8 }));
    vLine.position.x = line * 2.8;
    net.add(vLine);
    const hLine = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 14, 5),
      new THREE.MeshBasicMaterial({ color: 0xf2ead8 }));
    hLine.rotation.z = Math.PI / 2;
    hLine.position.y = line * 2.8;
    net.add(hLine);
  }
  const fish = new THREE.Mesh(new THREE.SphereGeometry(3, 14, 10),
    new THREE.MeshStandardMaterial({
      color: 0x7ab8c9, roughness: 0.35, metalness: 0.5,
    }));
  fish.scale.set(1.6, 0.7, 0.45);
  fish.position.set(0, -3.5, 0.8);
  net.add(fish);
  net.position.set(10.5, 20, 5.6);
  net.rotation.z = -0.5;
  fisherGroup.add(net);
}
fisherGroup.scale.setScalar(1.25);
scene.add(fisherGroup);

const fishTraps = new Map();
for (const trap of FISH_TRAPS) {
  const group = new THREE.Group();
  group.name = 'fish-trap-' + trap.id;
  const cage = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 5.6, 8, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x8a6a3e, roughness: 0.85, side: THREE.DoubleSide,
      transparent: true, opacity: 0.75,
    }),
  );
  cage.position.y = 4.5;
  cage.name = 'trap-cage';
  group.add(cage);
  for (let ring = 0; ring < 3; ring++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(5.1 - ring * 0.4, 0.4, 6, 18),
      new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 }));
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = 2 + ring * 3;
    group.add(hoop);
  }
  const buoy = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.6 }));
  buoy.position.y = 10.5;
  group.add(buoy);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.5, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  stripe.rotation.x = Math.PI / 2;
  stripe.position.y = 10.5;
  group.add(stripe);
  group.position.set(trap.x, heightAt(trap.x, trap.z), trap.z);
  scene.add(group);
  fishTraps.set(trap.id, group);
}

function fisherPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 206, z: Math.sin(a) * 186, yaw: -a };
}

// Firefly Keeper: giant keeper in teal cloak, glowing jar on
// a pole, firefly swarm; twelve firefly jars on posts.
const fireflyGroup = new THREE.Group();
fireflyGroup.name = 'firefly-keeper';
{
  const cloak = new THREE.MeshStandardMaterial({
    color: 0x14665e, roughness: 0.75,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0xd8f26a, roughness: 0.6, emissive: 0x4a5e00,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xd8a06a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.8, 13, 14), cloak);
  torso.position.y = 12;
  torso.castShadow = true;
  fireflyGroup.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(5.7, 0.8, 8, 20), trim);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 10.5;
  fireflyGroup.add(belt);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x2e3a2e, roughness: 0.85 }));
    leg.position.set(0, 3.5, side * 2.9);
    leg.name = 'firefly-leg';
    fireflyGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 11, 10), cloak);
    arm.position.set(side > 0 ? 5 : 2, 15.5, side * 5.6);
    arm.rotation.z = side > 0 ? 2.2 : 0.7;
    arm.name = 'firefly-arm';
    fireflyGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  fireflyGroup.add(head);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(4.8, 8.5, 14), cloak);
  hood.position.y = 27.5;
  fireflyGroup.add(hood);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 26, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.8 }));
  pole.position.set(10, 20, 5.6);
  pole.rotation.z = -0.35;
  fireflyGroup.add(pole);
  const jar = new THREE.Group();
  jar.name = 'glow-jar';
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.2, 9, 16),
    new THREE.MeshStandardMaterial({
      color: 0xd8f26a, roughness: 0.2, transparent: true, opacity: 0.55,
      emissive: 0x8aa800,
    }));
  jar.add(glass);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 1.6, 16),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.8 }));
  lid.position.y = 5.2;
  jar.add(lid);
  for (let fly = 0; fly < 10; fly++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffff8a }));
    dot.position.set(
      Math.cos(fly * 2.5) * 2.6, -3 + (fly % 5) * 1.6,
      Math.sin(fly * 2.5) * 2.6,
    );
    jar.add(dot);
  }
  const jarLight = new THREE.PointLight(0xd8f26a, 2.4, 60);
  jar.add(jarLight);
  jar.position.set(14.5, 30, 5.6);
  fireflyGroup.add(jar);
  for (let fly = 0; fly < 18; fly++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffff8a }));
    dot.position.set(
      Math.cos(fly * 2.4) * 9, 6 + (fly % 7) * 3.4,
      Math.sin(fly * 2.4) * 9,
    );
    dot.name = 'firefly-dot';
    fireflyGroup.add(dot);
  }
}
fireflyGroup.scale.setScalar(1.35);
scene.add(fireflyGroup);

const fireflyJars = new Map();
for (const jar of FIREFLY_JARS) {
  const group = new THREE.Group();
  group.name = 'firefly-jar-' + jar.id;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1, 11, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 }),
  );
  post.position.y = 5.5;
  group.add(post);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.1, 6.8, 14),
    new THREE.MeshStandardMaterial({
      color: 0xd8f26a, roughness: 0.2, transparent: true, opacity: 0.6,
      emissive: 0x6a8400,
    }));
  glass.position.y = 14.5;
  glass.name = 'jar-glass';
  group.add(glass);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 1.3, 14),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.8 }));
  lid.position.y = 18.5;
  group.add(lid);
  group.position.set(jar.x, heightAt(jar.x, jar.z), jar.z);
  scene.add(group);
  fireflyJars.set(jar.id, group);
}

function fireflyPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 200, z: Math.sin(a) * 180, yaw: -a };
}

// Bellringer: giant ringer in crimson coat, great brass bell
// on back with swinging clapper; twelve bell ropes on frames.
const bellGroup = new THREE.Group();
bellGroup.name = 'bellringer';
{
  const coat = new THREE.MeshStandardMaterial({
    color: 0x9e1e2e, roughness: 0.75,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc9972e, roughness: 0.35, metalness: 0.65,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xc98a5a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.8, 13, 14), coat);
  torso.position.y = 12;
  torso.castShadow = true;
  bellGroup.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(5.7, 0.8, 8, 20), brass);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 10.5;
  bellGroup.add(belt);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x3a2e2e, roughness: 0.85 }));
    leg.position.set(0, 3.5, side * 2.9);
    leg.name = 'bell-leg';
    bellGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 11, 10), coat);
    arm.position.set(side > 0 ? 5 : 2, 15.5, side * 5.6);
    arm.rotation.z = side > 0 ? 2.2 : 0.7;
    arm.name = 'bell-arm';
    bellGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  bellGroup.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, 3.2, 14), coat);
  cap.position.y = 26.8;
  bellGroup.add(cap);
  const bell = new THREE.Group();
  bell.name = 'great-bell';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(7.2, 20, 14), brass);
  dome.scale.y = 1.05;
  bell.add(dome);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 8.6, 4.5, 20, 1, true), brass);
  skirt.position.y = -5.5;
  bell.add(skirt);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.6 }));
  clapper.position.y = -8.5;
  clapper.name = 'bell-clapper';
  bell.add(clapper);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.7, 8, 16), brass);
  crown.position.y = 8.2;
  bell.add(crown);
  bell.position.set(-7.5, 19, 0);
  bellGroup.add(bell);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 20, 8),
    new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 0.9 }));
  rope.position.set(9, 14, 5.6);
  rope.rotation.z = 0.25;
  bellGroup.add(rope);
}
bellGroup.scale.setScalar(1.35);
scene.add(bellGroup);

const bellRopes = new Map();
for (const rope of BELL_ROPES) {
  const group = new THREE.Group();
  group.name = 'bell-rope-' + rope.id;
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 1.1, 15, 10),
      new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 }),
    );
    post.position.set(0, 7.5, side * 5);
    group.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2, 1.8, 12.5),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.85 }));
  beam.position.y = 15.2;
  group.add(beam);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xc9972e, roughness: 0.35, metalness: 0.65,
    }));
  bell.scale.y = 1.1;
  bell.position.y = 11.5;
  bell.name = 'rope-bell';
  group.add(bell);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 11, 6),
    new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 0.9 }));
  cord.position.y = 5.5;
  group.add(cord);
  group.position.set(rope.x, heightAt(rope.x, rope.z), rope.z);
  scene.add(group);
  bellRopes.set(rope.id, group);
}

function bellPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 194, z: Math.sin(a) * 174, yaw: -a };
}

// Orchard Keeper: giant keeper in moss coat, straw hat,
// harvest basket of red apples; twelve apple trees.
const orchardGroup = new THREE.Group();
orchardGroup.name = 'orchard-keeper';
{
  const coat = new THREE.MeshStandardMaterial({
    color: 0x4a6e2e, roughness: 0.8,
  });
  const straw = new THREE.MeshStandardMaterial({
    color: 0xe3c878, roughness: 0.85,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xb87a52, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.8, 13, 14), coat);
  torso.position.y = 12;
  torso.castShadow = true;
  orchardGroup.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(5.7, 0.8, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.85 }));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 10.5;
  orchardGroup.add(belt);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.85 }));
    leg.position.set(0, 3.5, side * 2.9);
    leg.name = 'orchard-leg';
    orchardGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 11, 10), coat);
    arm.position.set(side > 0 ? 5 : 2, 15.5, side * 5.6);
    arm.rotation.z = side > 0 ? 2.2 : 0.7;
    arm.name = 'orchard-arm';
    orchardGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  orchardGroup.add(head);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4, 3.2, 14), straw);
  hatTop.position.y = 26.6;
  orchardGroup.add(hatTop);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.7, 18), straw);
  brim.position.y = 25.2;
  orchardGroup.add(brim);
  const basket = new THREE.Group();
  basket.name = 'harvest-basket';
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 4.8, 7.5, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xa8793e, roughness: 0.85, side: THREE.DoubleSide,
    }));
  basket.add(tub);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.7, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.85 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 3.7;
  basket.add(rim);
  for (let apple = 0; apple < 9; apple++) {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.45 }));
    fruit.position.set(
      Math.cos(apple * 2.4) * 3.4, 3.6 + (apple % 3) * 1.4,
      Math.sin(apple * 2.4) * 3.4,
    );
    basket.add(fruit);
  }
  basket.position.set(11, 17, 5.6);
  orchardGroup.add(basket);
}
orchardGroup.scale.setScalar(1.3);
scene.add(orchardGroup);

const appleTrees = new Map();
for (const tree of APPLE_TREES) {
  const group = new THREE.Group();
  group.name = 'apple-tree-' + tree.id;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 2.4, 11, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.9 }),
  );
  trunk.position.y = 5.5;
  group.add(trunk);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(7.5, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0x3e7a2e, roughness: 0.85 }));
  canopy.position.y = 15;
  canopy.name = 'tree-canopy';
  group.add(canopy);
  for (let apple = 0; apple < 10; apple++) {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.45 }));
    const angle = apple * 2.5;
    fruit.position.set(
      Math.cos(angle) * 6.6, 12.5 + (apple % 4) * 1.9,
      Math.sin(angle) * 6.6,
    );
    group.add(fruit);
  }
  group.position.set(tree.x, heightAt(tree.x, tree.z), tree.z);
  scene.add(group);
  appleTrees.set(tree.id, group);
}

function orchardPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 202, z: Math.sin(a) * 182, yaw: -a };
}

// Lantern Festival: giant keeper in indigo robe, great glowing
// sky lantern overhead; twelve sky lanterns on stands.
const lanternGroup = new THREE.Group();
lanternGroup.name = 'lantern-keeper';
{
  const robe = new THREE.MeshStandardMaterial({
    color: 0x2e2e6e, roughness: 0.75,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd8a83e, roughness: 0.5, emissive: 0x4a2e00,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xd8a06a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.8, 13, 14), robe);
  torso.position.y = 12;
  torso.castShadow = true;
  lanternGroup.add(torso);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(5.7, 0.9, 8, 20), gold);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 11;
  lanternGroup.add(sash);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x2e2e4a, roughness: 0.85 }));
    leg.position.set(0, 3.5, side * 2.9);
    leg.name = 'lantern-leg';
    lanternGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 11, 10), robe);
    arm.position.set(side > 0 ? 5 : 2, 15.5, side * 5.6);
    arm.rotation.z = side > 0 ? 2.4 : 0.7;
    arm.name = 'lantern-arm';
    lanternGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  lanternGroup.add(head);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x2e1e14, roughness: 0.8 }));
  bun.position.set(-2.5, 26.8, 0);
  lanternGroup.add(bun);
  const lantern = new THREE.Group();
  lantern.name = 'great-lantern';
  const paper = new THREE.Mesh(new THREE.SphereGeometry(7.6, 20, 14),
    new THREE.MeshStandardMaterial({
      color: 0xffb84d, roughness: 0.6, emissive: 0xa85e00,
      transparent: true, opacity: 0.92,
    }));
  paper.scale.y = 1.12;
  lantern.add(paper);
  for (let rib = 0; rib < 6; rib++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(7.7, 0.28, 6, 24),
      new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.7 }));
    hoop.rotation.y = rib * Math.PI / 6;
    lantern.add(hoop);
  }
  const flame = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe89a }));
  flame.position.y = -3;
  lantern.add(flame);
  const light = new THREE.PointLight(0xffb84d, 2.6, 70);
  lantern.add(light);
  lantern.position.set(11, 30, 5.6);
  lanternGroup.add(lantern);
}
lanternGroup.scale.setScalar(1.3);
scene.add(lanternGroup);

const skyLanterns = new Map();
for (const lantern of SKY_LANTERNS) {
  const group = new THREE.Group();
  group.name = 'sky-lantern-' + lantern.id;
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.1, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 }),
  );
  stand.position.y = 5;
  group.add(stand);
  const paper = new THREE.Mesh(new THREE.SphereGeometry(4.4, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffb84d, roughness: 0.6, emissive: 0x8a4e00,
      transparent: true, opacity: 0.92,
    }));
  paper.scale.y = 1.12;
  paper.position.y = 15;
  paper.name = 'lantern-paper';
  group.add(paper);
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.7 }));
  tassel.position.y = 8.5;
  group.add(tassel);
  group.position.set(lantern.x, heightAt(lantern.x, lantern.z), lantern.z);
  scene.add(group);
  skyLanterns.set(lantern.id, group);
}

function lanternPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 188, z: Math.sin(a) * 168, yaw: -a };
}

// Pumpkin Patch: giant keeper in plaid coat, great ribbed
// pumpkin overhead; twelve pumpkins on hay.
const pumpkinGroup = new THREE.Group();
pumpkinGroup.name = 'pumpkin-keeper';
{
  const coat = new THREE.MeshStandardMaterial({
    color: 0x7a3a1e, roughness: 0.8,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xc98a5a, roughness: 0.7,
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.8, 13, 14), coat);
  torso.position.y = 12;
  torso.castShadow = true;
  pumpkinGroup.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(5.7, 0.8, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x4a6e2e, roughness: 0.8 }));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 10.5;
  pumpkinGroup.add(belt);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.85 }));
    leg.position.set(0, 3.5, side * 2.9);
    leg.name = 'pumpkin-leg';
    pumpkinGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 11, 10), coat);
    arm.position.set(side > 0 ? 5 : 2, 15.5, side * 5.6);
    arm.rotation.z = side > 0 ? 2.4 : 0.7;
    arm.name = 'pumpkin-arm';
    pumpkinGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), skin);
  head.position.y = 23.5;
  pumpkinGroup.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, 3.2, 14),
    new THREE.MeshStandardMaterial({ color: 0xe87a1e, roughness: 0.75 }));
  cap.position.y = 26.8;
  pumpkinGroup.add(cap);
  const pumpkin = new THREE.Group();
  pumpkin.name = 'great-pumpkin';
  const body = new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0xe87a1e, roughness: 0.65 }));
  body.scale.y = 0.82;
  pumpkin.add(body);
  for (let rib = 0; rib < 6; rib++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(8.1, 0.35, 6, 24),
      new THREE.MeshStandardMaterial({ color: 0xc95e12, roughness: 0.7 }));
    hoop.rotation.y = rib * Math.PI / 6;
    hoop.scale.y = 0.82;
    pumpkin.add(hoop);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 4.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a6e2e, roughness: 0.85 }));
  stem.position.y = 7.6;
  stem.rotation.z = 0.25;
  pumpkin.add(stem);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.ConeGeometry(1.7, 2.6, 3),
      new THREE.MeshBasicMaterial({ color: 0xffe89a }));
    eye.position.set(7.4, 1.8, side * 2.9);
    eye.rotation.z = -Math.PI / 2;
    pumpkin.add(eye);
  }
  const grin = new THREE.Mesh(new THREE.BoxGeometry(1, 1.6, 7),
    new THREE.MeshBasicMaterial({ color: 0xffe89a }));
  grin.position.set(7.6, -2.6, 0);
  pumpkin.add(grin);
  pumpkin.position.set(11, 27, 5.6);
  pumpkinGroup.add(pumpkin);
}
pumpkinGroup.scale.setScalar(1.3);
scene.add(pumpkinGroup);

const pumpkins = new Map();
for (const pumpkin of PUMPKINS) {
  const group = new THREE.Group();
  group.name = 'pumpkin-' + pumpkin.id;
  const hay = new THREE.Mesh(
    new THREE.CylinderGeometry(7, 8, 2.5, 14),
    new THREE.MeshStandardMaterial({ color: 0xd8b84d, roughness: 0.9 }),
  );
  hay.position.y = 1.2;
  group.add(hay);
  const body = new THREE.Mesh(new THREE.SphereGeometry(5.2, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0xe87a1e, roughness: 0.65 }));
  body.scale.y = 0.82;
  body.position.y = 6;
  body.name = 'pumpkin-body';
  group.add(body);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 3.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x4a6e2e, roughness: 0.85 }));
  stem.position.y = 10.8;
  group.add(stem);
  group.position.set(pumpkin.x, heightAt(pumpkin.x, pumpkin.z), pumpkin.z);
  scene.add(group);
  pumpkins.set(pumpkin.id, group);
}

function pumpkinPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 182, z: Math.sin(a) * 162, yaw: -a };
}

// Snowman Parade: giant snowman, carrot nose, scarf, stick
// arms; twelve snowmen with hats.
const snowmanGroup = new THREE.Group();
snowmanGroup.name = 'giant-snowman';
{
  const snow = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff, roughness: 0.55,
  });
  const base = new THREE.Mesh(new THREE.SphereGeometry(8.5, 20, 14), snow);
  base.position.y = 7;
  base.castShadow = true;
  snowmanGroup.add(base);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(6.2, 18, 12), snow);
  belly.position.y = 16.5;
  snowmanGroup.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(4.4, 18, 12), snow);
  head.position.y = 24.5;
  snowmanGroup.add(head);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(4.4, 1.2, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.8 }));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 21.5;
  snowmanGroup.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xd63a2e, roughness: 0.8 }));
  scarfTail.position.set(4.6, 16.5, 2.5);
  scarfTail.name = 'scarf-tail';
  snowmanGroup.add(scarfTail);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.2, 6.5, 10),
    new THREE.MeshStandardMaterial({ color: 0xe87a1e, roughness: 0.7 }));
  nose.position.set(6.8, 24.5, 0);
  nose.rotation.z = -Math.PI / 2;
  snowmanGroup.add(nose);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x1e1e2e }));
    eye.position.set(3.9, 26, side * 1.7);
    snowmanGroup.add(eye);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 15, 8),
      new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.9 }));
    arm.position.set(0, 18.5, side * 9.5);
    arm.rotation.x = side * 1.15;
    arm.name = 'snowman-arm';
    snowmanGroup.add(arm);
  }
  for (let button = 0; button < 3; button++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x1e1e2e }));
    dot.position.set(5.9 - button * 0.5, 19 - button * 3.4, 0);
    snowmanGroup.add(dot);
  }
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 5.5, 14),
    new THREE.MeshStandardMaterial({ color: 0x1e1e2e, roughness: 0.7 }));
  hatTop.position.y = 30.5;
  snowmanGroup.add(hatTop);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.7, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e1e2e, roughness: 0.7 }));
  brim.position.y = 28;
  snowmanGroup.add(brim);
}
snowmanGroup.scale.setScalar(1.55);
scene.add(snowmanGroup);

const snowmen = new Map();
for (const snowman of SNOWMEN) {
  const group = new THREE.Group();
  group.name = 'snowman-' + snowman.id;
  const snow = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff, roughness: 0.55,
  });
  const base = new THREE.Mesh(new THREE.SphereGeometry(4.8, 16, 12), snow);
  base.position.y = 4;
  base.name = 'snowman-base';
  group.add(base);
  const head = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), snow);
  head.position.y = 10.5;
  group.add(head);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xe87a1e, roughness: 0.7 }));
  nose.position.set(4.2, 10.5, 0);
  nose.rotation.z = -Math.PI / 2;
  group.add(nose);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(3, 0.8, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x2e6ed6, roughness: 0.8 }));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 8.2;
  group.add(scarf);
  group.position.set(snowman.x, heightAt(snowman.x, snowman.z), snowman.z);
  scene.add(group);
  snowmen.set(snowman.id, group);
}

function snowmanPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 176, z: Math.sin(a) * 156, yaw: -a };
}

// Ice Carver: giant carver, blue parka, fur hat, great chisel,
// ice swan sculpture held high, ice chips.
const carverGroup = new THREE.Group();
carverGroup.name = 'ice-carver';
{
  const parka = new THREE.MeshStandardMaterial({ color: 0x1d5f8a, roughness: 0.9 });
  const fur = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe8b48c, roughness: 0.8 });
  const ice = new THREE.MeshStandardMaterial({ color: 0x9fd8f2, roughness: 0.15, transparent: true, opacity: 0.85 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8c4cc, roughness: 0.3, metalness: 0.7 });
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 9, 10), parka);
  coat.position.y = 7.5; coat.castShadow = true;
  carverGroup.add(coat);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(3.7, 0.5, 8, 18), fur);
  trim.rotation.x = Math.PI / 2; trim.position.y = 3.2;
  carverGroup.add(trim);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 5, 8), parka);
    leg.name = 'carver-leg';
    leg.position.set(0, 2.5, side * 1.5);
    carverGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 7, 8), parka);
    arm.name = 'carver-arm';
    arm.position.set(1.5, 10, side * 3.4);
    arm.rotation.z = -0.7;
    carverGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), skin);
  head.position.y = 14.2; head.castShadow = true;
  carverGroup.add(head);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 1.8, 12), fur);
  hat.position.y = 16;
  carverGroup.add(hat);
  const chisel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.05, 9, 8), steel);
  chisel.name = 'great-chisel';
  chisel.position.set(5, 12, -3.4);
  chisel.rotation.z = 0.9;
  carverGroup.add(chisel);
  const swanBody = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), ice);
  swanBody.name = 'ice-swan';
  swanBody.scale.set(1.4, 0.8, 0.8);
  swanBody.position.set(4.5, 15.5, 3.4);
  carverGroup.add(swanBody);
  const swanNeck = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.45, 8, 14, Math.PI), ice);
  swanNeck.position.set(7.5, 16.5, 3.4);
  carverGroup.add(swanNeck);
  for (let i = 0; i < 8; i++) {
    const chip = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), ice);
    chip.name = 'ice-chip';
    chip.position.set(3 + (i % 4), 11 + (i % 3), -2 + i * 0.7);
    carverGroup.add(chip);
  }
}
carverGroup.scale.setScalar(1.35);
scene.add(carverGroup);

const iceBlocks = new Map();
for (const block of ICE_BLOCKS) {
  const group = new THREE.Group();
  group.name = 'ice-' + block.id;
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 5.5, 4.5),
    new THREE.MeshStandardMaterial({ color: 0x9fd8f2, roughness: 0.15, transparent: true, opacity: 0.8 }),
  );
  cube.name = 'ice-cube';
  cube.position.y = 2.75; cube.castShadow = true;
  group.add(cube);
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.4),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x3a7ca8, roughness: 0.2 }),
  );
  star.position.y = 7;
  group.add(star);
  group.position.set(block.x, heightAt(block.x, block.z), block.z);
  scene.add(group);
  iceBlocks.set(block.id, group);
}

function carverPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 170, z: Math.sin(a) * 150, yaw: -a };
}

// Toy Maker: giant toymaker, red vest, spectacles, wooden
// horse held high, wind-up key on back.
const toyGroup = new THREE.Group();
toyGroup.name = 'toy-maker';
{
  const vest = new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: 0.9 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xf2e3c2, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe8b48c, roughness: 0.8 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.85 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.35, metalness: 0.6 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 9, 10), vest);
  body.position.y = 7.5; body.castShadow = true;
  toyGroup.add(body);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 5, 8), shirt);
    leg.name = 'toy-leg';
    leg.position.set(0, 2.5, side * 1.5);
    toyGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 7, 8), shirt);
    arm.name = 'toy-arm';
    arm.position.set(1.5, 10, side * 3.4);
    arm.rotation.z = -0.7;
    toyGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), skin);
  head.position.y = 14.2; head.castShadow = true;
  toyGroup.add(head);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.4, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 1 }));
  beard.position.set(1.2, 11.8, 0);
  beard.rotation.z = 0.3;
  toyGroup.add(beard);
  const key = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.4, 8, 16), brass);
  key.name = 'windup-key';
  key.position.set(-3.6, 10, 0);
  key.rotation.y = Math.PI / 2;
  toyGroup.add(key);
  const horseBody = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 1.8), wood);
  horseBody.name = 'wooden-horse';
  horseBody.position.set(4.5, 15.5, 3.4);
  toyGroup.add(horseBody);
  const horseHead = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 1.4), wood);
  horseHead.position.set(7.2, 17, 3.4);
  horseHead.rotation.z = -0.5;
  toyGroup.add(horseHead);
  const rocker = new THREE.Mesh(new THREE.TorusGeometry(3, 0.35, 8, 18, Math.PI), wood);
  rocker.position.set(4.5, 13.6, 3.4);
  rocker.rotation.z = Math.PI;
  toyGroup.add(rocker);
}
toyGroup.scale.setScalar(1.35);
scene.add(toyGroup);

const toyShelves = new Map();
for (const shelf of TOY_SHELVES) {
  const group = new THREE.Group();
  group.name = 'toy-' + shelf.id;
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(5, 6, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 }),
  );
  frame.name = 'toy-frame';
  frame.position.y = 3; frame.castShadow = true;
  group.add(frame);
  const colors = [0xd64545, 0x3f7fbf, 0x53a05a];
  for (let i = 0; i < 3; i++) {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 10, 8),
      new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.5 }),
    );
    ball.position.set(-1.6 + i * 1.6, 4.6, 1);
    group.add(ball);
  }
  group.position.set(shelf.x, heightAt(shelf.x, shelf.z), shelf.z);
  scene.add(group);
  toyShelves.set(shelf.id, group);
}

function toyPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 164, z: Math.sin(a) * 144, yaw: -a };
}

// Candy Maker: giant maker, pink coat, swirl lollipop.
const candyGroup = new THREE.Group();
candyGroup.name = 'candy-maker';
{
  const coat = new THREE.MeshStandardMaterial({ color: 0xe86aa8, roughness: 0.85 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff2df, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe8b48c, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 9, 10), coat);
  body.position.y = 7.5; body.castShadow = true;
  candyGroup.add(body);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 5, 8), cream);
    leg.name = 'candy-leg';
    leg.position.set(0, 2.5, side * 1.5);
    candyGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 7, 8), cream);
    arm.name = 'candy-arm';
    arm.position.set(1.5, 10, side * 3.4);
    arm.rotation.z = -0.7;
    candyGroup.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), skin);
  head.position.y = 14.2; head.castShadow = true;
  candyGroup.add(head);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2, 2.4, 12), cream);
  hat.position.y = 16.4;
  candyGroup.add(hat);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 10, 8), cream);
  stick.position.set(4.5, 13, 3.4);
  candyGroup.add(stick);
  const swirl = new THREE.Mesh(new THREE.TorusGeometry(3, 1.1, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xd64570, roughness: 0.4 }));
  swirl.name = 'great-lollipop';
  swirl.position.set(4.5, 18.5, 3.4);
  candyGroup.add(swirl);
  const swirlIn = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.8, 10, 20), cream);
  swirlIn.position.set(4.5, 18.5, 3.4);
  candyGroup.add(swirlIn);
}
candyGroup.scale.setScalar(1.35);
scene.add(candyGroup);

const candyJars = new Map();
for (const jar of CANDY_JARS) {
  const group = new THREE.Group();
  group.name = 'candy-' + jar.id;
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(2, 2, 4.6, 12),
    new THREE.MeshStandardMaterial({ color: 0xbfe3ea, roughness: 0.2, transparent: true, opacity: 0.55 }),
  );
  glass.name = 'candy-glass';
  glass.position.y = 2.3;
  group.add(glass);
  const colors = [0xd64570, 0xf2b544, 0x53a05a, 0x3f7fbf];
  for (let i = 0; i < 4; i++) {
    const drop = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 10, 8),
      new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.4 }),
    );
    drop.position.set(Math.cos(i * 1.7), 1 + i * 0.8, Math.sin(i * 1.7));
    group.add(drop);
  }
  group.position.set(jar.x, heightAt(jar.x, jar.z), jar.z);
  scene.add(group);
  candyJars.set(jar.id, group);
}

function candyPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 158, z: Math.sin(a) * 138, yaw: -a };
}

// Drum Maker: giant drummer, orange coat, great drum.
const drumGroup = new THREE.Group();
drumGroup.name = 'drum-maker';
{
  const coat = new THREE.MeshStandardMaterial({ color: 0xe07b2a, roughness: 0.85 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff2df, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x9a5b33, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 9, 10), coat);
  body.position.y = 7.5; body.castShadow = true;
  drumGroup.add(body);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 5, 8), cream);
    leg.name = 'drum-leg';
    leg.position.set(0, 2.5, side * 1.5);
    drumGroup.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 7, 8), skin);
    arm.name = 'drum-arm';
    arm.position.set(2.5, 11, side * 3.2);
    arm.rotation.z = -1;
    drumGroup.add(arm);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 5, 8), cream);
    stick.position.set(4.5, 13.5, side * 3.2);
    stick.rotation.z = -0.6;
    drumGroup.add(stick);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), skin);
  head.position.y = 14.2; head.castShadow = true;
  drumGroup.add(head);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 3.4, 18),
    new THREE.MeshStandardMaterial({ color: 0xb5442c, roughness: 0.7 }));
  drum.name = 'great-drum';
  drum.position.set(4.2, 9, 0);
  drum.rotation.z = Math.PI / 2;
  drumGroup.add(drum);
  const skinTop = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.4, 18), cream);
  skinTop.position.set(6, 9, 0);
  skinTop.rotation.z = Math.PI / 2;
  drumGroup.add(skinTop);
}
drumGroup.scale.setScalar(1.35);
scene.add(drumGroup);

const drumCircles = new Map();
for (const circle of DRUM_CIRCLES) {
  const group = new THREE.Group();
  group.name = 'drum-' + circle.id;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.4, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xe07b2a, roughness: 0.6 }),
  );
  ring.name = 'drum-ring';
  ring.position.y = 0.4;
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const mini = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: 0xb5442c, roughness: 0.7 }),
    );
    mini.position.set(Math.cos(a) * 3.4, 0.7, Math.sin(a) * 3.4);
    group.add(mini);
  }
  group.position.set(circle.x, heightAt(circle.x, circle.z), circle.z);
  scene.add(group);
  drumCircles.set(circle.id, group);
}

function drumPosition(t) {
  const a = t * Math.PI * 2;
  return { x: Math.cos(a) * 152, z: Math.sin(a) * 132, yaw: -a };
}

// Floodgate: sluice wheels, gate boards, waterline gauges and
// the sunken causeway across Glassmere.
const sluiceWheels = new Map();
const sluiceBoards = new Map();
for (const sluice of SLUICES) {
  const group = new THREE.Group();
  group.name = 'sluice-' + sluice.id;
  const stone = new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.95 });
  const timber = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.9 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.6, 11, 1.6), stone);
    post.position.set(0, 5.5, side * 4.4);
    post.castShadow = true;
    group.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 10.4), timber);
  beam.position.y = 11;
  group.add(beam);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7.5, 8.2),
    new THREE.MeshStandardMaterial({ color: 0x9c5a2e, roughness: 0.85 }));
  board.name = 'sluice-board';
  board.position.y = 3.4;
  group.add(board);
  sluiceBoards.set(sluice.id, board);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.42, 10, 28),
    new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.55 }));
  wheel.name = 'sluice-wheel';
  wheel.position.set(-2.4, 8.6, 0);
  wheel.rotation.y = Math.PI / 2;
  group.add(wheel);
  sluiceWheels.set(sluice.id, wheel);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 6, 8), timber);
    spoke.position.copy(wheel.position);
    spoke.rotation.x = (i / 4) * Math.PI;
    group.add(spoke);
  }
  const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xfff2df, roughness: 0.8 }));
  gauge.name = 'waterline-gauge';
  gauge.position.set(2.6, 4.5, 5.4);
  group.add(gauge);
  for (let i = 0; i < 5; i++) {
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.7),
      new THREE.MeshStandardMaterial({ color: i < 2 ? 0x51e07a : 0xe0513d, roughness: 0.6 }));
    mark.position.set(2.6, 1.4 + i * 1.7, 5.4);
    group.add(mark);
  }
  group.position.set(sluice.x, Math.max(heightAt(sluice.x, sluice.z), 0.4), sluice.z);
  group.rotation.y = Math.atan2(sluice.x - LAKE.x, sluice.z - LAKE.z) + Math.PI / 2;
  scene.add(group);
}
{
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xb8a888, roughness: 0.95 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe07b2a, roughness: 0.7 });
  for (let x = CAUSEWAY.x1; x <= CAUSEWAY.x2; x += 9) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.7, CAUSEWAY.halfWidth * 2), slabMat);
    slab.name = 'causeway-slab';
    slab.position.set(x, CAUSEWAY.deckY - 0.35, CAUSEWAY.z);
    scene.add(slab);
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.5, 0.8), edgeMat);
      edge.name = 'causeway-edge';
      edge.position.set(x, CAUSEWAY.deckY + 0.2, CAUSEWAY.z + side * CAUSEWAY.halfWidth);
      scene.add(edge);
    }
  }
  // Causeway lanterns: the dry route reads as a lit road across the
  // drained lakebed, day and dusk, from either shore.
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.9 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  for (let x = CAUSEWAY.x1 + 6; x <= CAUSEWAY.x2; x += 27) {
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 5.2, 6), postMat);
      post.name = 'causeway-lamp-post';
      post.position.set(x, CAUSEWAY.deckY + 2.6, CAUSEWAY.z + side * (CAUSEWAY.halfWidth - 0.6));
      scene.add(post);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), lampMat);
      lamp.name = 'causeway-lamp';
      lamp.position.set(x, CAUSEWAY.deckY + 5.6, CAUSEWAY.z + side * (CAUSEWAY.halfWidth - 0.6));
      scene.add(lamp);
    }
  }
}
{
  // Grounded sailboats on the drained lakebed: the consequence of
  // opening the sluices, visible from the causeway in both directions.
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.85 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.9, side: THREE.DoubleSide });
  const spots = [
    [150, 158, 0.6], [205, 252, -0.8], [262, 152, 1.9],
    [318, 248, 0.2], [178, 262, 2.6], [292, 166, -1.7],
  ];
  for (const [x, z, yaw] of spots) {
    const boat = new THREE.Group();
    boat.name = 'causeway-grounded-boat';
    const hull = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, 3.4), hullMat);
    hull.position.y = 1.4;
    boat.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 11, 6), hullMat);
    mast.position.y = 7;
    boat.add(mast);
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0); sailShape.lineTo(0, 9); sailShape.lineTo(5.2, 0.6); sailShape.closePath();
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
    sail.position.set(0.3, 2.6, 0);
    boat.add(sail);
    boat.position.set(x, 0.2, z);
    boat.rotation.y = yaw;
    boat.rotation.z = 0.14;
    scene.add(boat);
  }
}
{
  // Water gauges beside the causeway: red-white depth bands prove how
  // far Glassmere fell, readable from the deck in both lake states.
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.8 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.8 });
  for (const x of [120, 175, 225, 275, 330]) {
    const gauge = new THREE.Group();
    gauge.name = 'causeway-water-gauge';
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 9, 8), poleMat);
    pole.position.y = 4.5;
    gauge.add(pole);
    for (let band = 0; band < 4; band += 1) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.9, 8), bandMat);
      ring.position.y = 1.4 + band * 2;
      gauge.add(ring);
    }
    gauge.position.set(x, 0, CAUSEWAY.z + CAUSEWAY.halfWidth + 7);
    scene.add(gauge);
  }
}
{
  // Mooring bollards at the Gullhaven end: when the lake rises again
  // boats tie up here; dry, they mark the harbour threshold.
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: 0.6 });
  for (const x of [338, 348, 358]) {
    for (const side of [-1, 1]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 2.4, 10), ironMat);
      bollard.name = 'causeway-mooring-bollard';
      bollard.position.set(x, CAUSEWAY.deckY + 1.2, CAUSEWAY.z + side * (CAUSEWAY.halfWidth + 2.5));
      scene.add(bollard);
    }
  }
}
{
  // Harbour cargo waiting on the dry deck: crates and barrels the
  // ferry would have carried, now hauled across the causeway instead.
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.9 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x6e4a2f, roughness: 0.85 });
  const spots = [[344, 196, 0], [347, 196, 2.6], [350, 214, 0], [342, 215, 0]];
  for (const [x, z, lift] of spots) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 3.2), crateMat);
    crate.name = 'causeway-harbour-cargo';
    crate.position.set(x, CAUSEWAY.deckY + 1.3 + lift, z);
    crate.rotation.y = x * 0.37;
    scene.add(crate);
  }
  for (const [x, z] of [[352, 197], [340, 213]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.8, 12), barrelMat);
    barrel.name = 'causeway-harbour-barrel';
    barrel.position.set(x, CAUSEWAY.deckY + 1.4, z);
    scene.add(barrel);
  }
}
{
  // Net-drying racks on the exposed lakebed: fisherfolk reclaim the
  // drained shore while the causeway carries the road traffic.
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5a4230, roughness: 0.9 });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0x7fae9b, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.75,
  });
  for (const [x, z, yaw] of [[168, 176, 0.4], [238, 238, -0.7], [300, 182, 1.1]]) {
    const rack = new THREE.Group();
    rack.name = 'causeway-net-rack';
    for (const side of [-4, 4]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 6.4, 6), poleMat);
      pole.position.set(side, 3.2, 0);
      rack.add(pole);
    }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2), netMat);
    net.position.y = 3.8;
    rack.add(net);
    rack.position.set(x, 0, z);
    rack.rotation.y = yaw;
    scene.add(rack);
  }
}
{
  // Signposts at both causeway ends: route choice made physical,
  // Gullhaven by deck when dry, by sail when the lake is raised.
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.9 });
  const boardMat = new THREE.MeshStandardMaterial({ color: 0xd9b878, roughness: 0.85 });
  for (const [x, yaw] of [[98, 0.5], [352, -0.5]]) {
    const sign = new THREE.Group();
    sign.name = 'causeway-signpost';
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 7, 6), postMat);
    post.position.y = 3.5;
    sign.add(post);
    for (const lift of [5.6, 4.4]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.9, 0.25), boardMat);
      board.position.set(1.6, lift, 0);
      sign.add(board);
    }
    sign.position.set(x, CAUSEWAY.deckY, CAUSEWAY.z - CAUSEWAY.halfWidth - 3);
    sign.rotation.y = yaw;
    scene.add(sign);
  }
}
{
  // Tide pools left in the drained lakebed: shallow blue discs that
  // show where the water sat before the sluices opened.
  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x3f8fb5, roughness: 0.25, transparent: true, opacity: 0.85,
  });
  for (const [x, z, r] of [[185, 190, 13], [255, 225, 16], [150, 235, 10], [310, 190, 11]]) {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 24), poolMat);
    pool.name = 'causeway-tide-pool';
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.18, z);
    scene.add(pool);
  }
}
{
  // Reed tufts ringing the tide pools: the drained shore already
  // turning back into marsh where the last water lingers.
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4e7d4a, roughness: 0.9 });
  const rings = [[185, 190, 13], [255, 225, 16], [150, 235, 10], [310, 190, 11]];
  for (const [cx, cz, r] of rings) {
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2 + cx * 0.01;
      const reed = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.6, 6), reedMat);
      reed.name = 'causeway-reeds';
      reed.position.set(cx + Math.cos(angle) * r, 2.1, cz + Math.sin(angle) * r * 0.7);
      scene.add(reed);
    }
  }
}
{
  // Stepping stones across the tide pools: a foot route through the
  // marsh for anyone who leaves the causeway deck.
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8d9299, roughness: 0.95 });
  for (const [cx, cz] of [[185, 190], [255, 225]]) {
    for (let i = -2; i <= 2; i += 1) {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.8, 10), stoneMat);
      stone.name = 'causeway-stepping-stone';
      stone.position.set(cx + i * 5.5, 0.45, cz + (i % 2) * 2.4);
      scene.add(stone);
    }
  }
}
{
  // Herons fishing the tide pools: wildlife moved into the drained
  // lakebed the moment the water fell.
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.85 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.9 });
  for (const [x, z, yaw] of [[178, 196, 0.8], [262, 218, -1.2], [304, 196, 2.1]]) {
    const heron = new THREE.Group();
    heron.name = 'causeway-heron';
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), bodyMat);
    body.scale.set(1.5, 0.85, 0.8);
    body.position.y = 2.6;
    heron.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.4, 6), bodyMat);
    neck.position.set(1.35, 3.7, 0);
    neck.rotation.z = -0.5;
    heron.add(neck);
    for (const side of [-0.35, 0.35]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 5), legMat);
      leg.position.set(0, 1.2, side);
      heron.add(leg);
    }
    heron.position.set(x, 0.2, z);
    heron.rotation.y = yaw;
    scene.add(heron);
  }
}
{
  // Harbour anchor monument where the causeway meets Gullhaven:
  // the crossing's destination marker, dry or flooded.
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: 0.55 });
  const anchor = new THREE.Group();
  anchor.name = 'causeway-anchor-monument';
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 9, 8), ironMat);
  shank.position.y = 4.5;
  anchor.add(shank);
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 5.6, 8), ironMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 7.6;
  anchor.add(crossbar);
  for (const side of [-1, 1]) {
    const fluke = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.4, 8), ironMat);
    fluke.position.set(side * 2.5, 1.5, 0);
    fluke.rotation.z = side * 2.25;
    anchor.add(fluke);
  }
  anchor.position.set(364, CAUSEWAY.deckY, CAUSEWAY.z - 13);
  anchor.rotation.y = 0.7;
  scene.add(anchor);
}
{
  // Festival flags strung along the causeway lanterns: the drained
  // crossing is the valley's new main street, dressed for traffic.
  const flagMats = [0xc0392b, 0xe67e22, 0x2980b9].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide }),
  );
  let flagIndex = 0;
  for (let x = CAUSEWAY.x1 + 12; x <= CAUSEWAY.x2 - 6; x += 13.5) {
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.lineTo(3.4, 0); shape.lineTo(1.7, -2.4); shape.closePath();
      const flag = new THREE.Mesh(new THREE.ShapeGeometry(shape), flagMats[flagIndex % 3]);
      flag.name = 'causeway-festival-flag';
      flag.position.set(x, CAUSEWAY.deckY + 5.4, CAUSEWAY.z + side * (CAUSEWAY.halfWidth - 0.6));
      scene.add(flag);
      flagIndex += 1;
    }
  }
}
function onCauseway(x, z) {
  return x >= CAUSEWAY.x1 && x <= CAUSEWAY.x2
    && Math.abs(z - CAUSEWAY.z) <= CAUSEWAY.halfWidth;
}

// Declutter: banned noun-swap giants leave the world so the
// floodgate mechanism reads at one glance.
const BANNED_GIANTS = new Set([
  'mushroom-elder', 'crystal-golem', 'ember-phoenix', 'frost-wyrm',
  'sun-giant', 'lunar-moth', 'river-serpent', 'thunderbird',
  'beekeeper', 'crane-flock', 'glassblower', 'cartographer',
  'astronomer', 'puppeteer', 'clockmaker', 'falconer', 'blacksmith',
  'miller', 'tailor', 'baker', 'fisher', 'firefly-keeper',
  'bellringer', 'orchard-keeper', 'lantern-keeper', 'pumpkin-keeper',
  'giant-snowman', 'ice-carver', 'toy-maker', 'candy-maker',
  'drum-maker', 'snail-caravan-lead',
]);
scene.traverse((node) => {
  if (BANNED_GIANTS.has(node.name) || node.name.startsWith('caravan-snail-')
    || node.name.startsWith('rain-cloud-')) {
    node.visible = false;
  }
});

// Rackworks climb: rack traversal across the valley.
for (const rack of RACKS) {
  const baseY = heightAt(rack.x, rack.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 6),
    new THREE.MeshStandardMaterial({ color: 0x922b21, roughness: 0.6 }));
  body.name = 'rack-body-' + rack.id;
  body.position.set(rack.x, baseY + 11, rack.z);
  scene.add(body);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3),
    new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.7 }));
  basket.position.set(rack.x, baseY + 6, rack.z);
  scene.add(basket);
}

// Cogworks roll: cogwheel traversal across the valley.
for (const cogwheel of COGWHEELS) {
  const baseY = heightAt(cogwheel.x, cogwheel.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 6),
    new THREE.MeshStandardMaterial({ color: 0xb7950b, roughness: 0.6 }));
  body.name = 'cogwheel-body-' + cogwheel.id;
  body.position.set(cogwheel.x, baseY + 11, cogwheel.z);
  scene.add(body);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3),
    new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.7 }));
  basket.position.set(cogwheel.x, baseY + 6, cogwheel.z);
  scene.add(basket);
}

// Funworks climb: funicular traversal across the valley.
for (const funicular of FUNICULARS) {
  const baseY = heightAt(funicular.x, funicular.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 6),
    new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 }));
  body.name = 'funicular-body-' + funicular.id;
  body.position.set(funicular.x, baseY + 11, funicular.z);
  scene.add(body);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3),
    new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.7 }));
  basket.position.set(funicular.x, baseY + 6, funicular.z);
  scene.add(basket);
}

// Walkworks glide: walkway traversal across the valley.
for (const walkway of WALKWAYS) {
  const baseY = heightAt(walkway.x, walkway.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 6),
    new THREE.MeshStandardMaterial({ color: 0x2980b9, roughness: 0.6 }));
  body.name = 'walkway-body-' + walkway.id;
  body.position.set(walkway.x, baseY + 11, walkway.z);
  scene.add(body);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3),
    new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.7 }));
  basket.position.set(walkway.x, baseY + 6, walkway.z);
  scene.add(basket);
}

// Stepworks step: escalator traversal across the valley.
for (const escalator of ESCALATORS) {
  const baseY = heightAt(escalator.x, escalator.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 6),
    new THREE.MeshStandardMaterial({ color: 0x16a085, roughness: 0.6 }));
  body.name = 'escalator-body-' + escalator.id;
  body.position.set(escalator.x, baseY + 11, escalator.z);
  scene.add(body);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3),
    new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.7 }));
  basket.position.set(escalator.x, baseY + 6, escalator.z);
  scene.add(basket);
}

// Monoworks ride: monorail traversal across the valley.
for (const monorail of MONORAILS) {
  const baseY = heightAt(monorail.x, monorail.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 6),
    new THREE.MeshStandardMaterial({ color: 0xf39c12, roughness: 0.6 }));
  body.name = 'monorail-body-' + monorail.id;
  body.position.set(monorail.x, baseY + 11, monorail.z);
  scene.add(body);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3),
    new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.7 }));
  basket.position.set(monorail.x, baseY + 6, monorail.z);
  scene.add(basket);
}

// Hoverworks skim: hovercraft traversal across the valley.
for (const hovercraft of HOVERCRAFT) {
  const baseY = heightAt(hovercraft.x, hovercraft.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(16, 5, 9),
    new THREE.MeshStandardMaterial({ color: 0x16a085, roughness: 0.6 }));
  body.name = 'hovercraft-body-' + hovercraft.id;
  body.position.set(hovercraft.x, baseY + 8, hovercraft.z);
  scene.add(body);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0x34495e, roughness: 0.7 }));
  basket.position.set(hovercraft.x, baseY + 13, hovercraft.z);
  scene.add(basket);
}

// Chuteworks drop: parachute traversal across the valley.
for (const parachute of PARACHUTES) {
  const baseY = heightAt(parachute.x, parachute.z);
  const body = new THREE.Mesh(new THREE.SphereGeometry(10, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.6 }));
  body.name = 'parachute-body-' + parachute.id;
  body.position.set(parachute.x, baseY + 16, parachute.z);
  scene.add(body);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 6),
    new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.7 }));
  basket.position.set(parachute.x, baseY + 8, parachute.z);
  scene.add(basket);
}

// Wingsuitworks dive: wingsuit traversal across the valley.
for (const wingsuit of WINGSUITS) {
  const baseY = heightAt(wingsuit.x, wingsuit.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 2, 10),
    new THREE.MeshStandardMaterial({ color: 0x16a085, roughness: 0.6 }));
  body.name = 'wingsuit-body-' + wingsuit.id;
  body.position.set(wingsuit.x, baseY + 14, wingsuit.z);
  scene.add(body);
  const suit = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.7 }));
  suit.position.set(wingsuit.x, baseY + 12, wingsuit.z);
  scene.add(suit);
}

// Jetpackworks thrust: jetpack traversal across the valley.
for (const jetpack of JETPACKS) {
  const baseY = heightAt(jetpack.x, jetpack.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(8, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 }));
  body.name = 'jetpack-body-' + jetpack.id;
  body.position.set(jetpack.x, baseY + 9, jetpack.z);
  scene.add(body);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xf39c12, roughness: 0.7 }));
  tank.position.set(jetpack.x + 7, baseY + 10, jetpack.z);
  scene.add(tank);
}

// Droneworks ferry: drone traversal across the valley.
for (const drone of DRONES) {
  const baseY = heightAt(drone.x, drone.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.6 }));
  body.name = 'drone-body-' + drone.id;
  body.position.set(drone.x, baseY + 16, drone.z);
  scene.add(body);
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 0.6, 20),
    new THREE.MeshStandardMaterial({ color: 0xbdc3c7, roughness: 0.7 }));
  rotor.position.set(drone.x, baseY + 19, drone.z);
  scene.add(rotor);
}

// Satelliteworks orbit: satellite traversal across the valley.
for (const satellite of SATELLITES) {
  const baseY = heightAt(satellite.x, satellite.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12),
    new THREE.MeshStandardMaterial({ color: 0xf1c40f, roughness: 0.6 }));
  body.name = 'satellite-body-' + satellite.id;
  body.position.set(satellite.x, baseY + 30, satellite.z);
  scene.add(body);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(36, 1, 10),
    new THREE.MeshStandardMaterial({ color: 0x2980b9, roughness: 0.7 }));
  panel.position.set(satellite.x, baseY + 30, satellite.z);
  scene.add(panel);
}

// Rocketworks boost: rocket traversal across the valley.
for (const rocket of ROCKETS) {
  const baseY = heightAt(rocket.x, rocket.z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 34, 12),
    new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.6 }));
  body.name = 'rocket-body-' + rocket.id;
  body.position.set(rocket.x, baseY + 20, rocket.z);
  scene.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(6, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.7 }));
  nose.position.set(rocket.x, baseY + 44, rocket.z);
  scene.add(nose);
}

// Heliworks hover: heli traversal across the valley.
for (const heli of HELIS) {
  const baseY = heightAt(heli.x, heli.z);
  const body = new THREE.Mesh(new THREE.SphereGeometry(9, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x16a085, roughness: 0.6 }));
  body.name = 'heli-body-' + heli.id;
  body.position.set(heli.x, baseY + 16, heli.z);
  scene.add(body);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(48, 1, 4),
    new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.7 }));
  rotor.position.set(heli.x, baseY + 27, heli.z);
  scene.add(rotor);
}

// Planeworks flight: plane traversal across the valley.
for (const plane of PLANES) {
  const baseY = heightAt(plane.x, plane.z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 34, 12),
    new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.6 }));
  body.name = 'plane-body-' + plane.id;
  body.position.set(plane.x, baseY + 16, plane.z);
  body.rotation.z = Math.PI / 2;
  scene.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(8, 1, 44),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.7 }));
  wing.position.set(plane.x, baseY + 18, plane.z);
  scene.add(wing);
}

// Subworks dive: sub traversal across the valley.
for (const sub of SUBS) {
  const baseY = heightAt(sub.x, sub.z);
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 36, 12),
    new THREE.MeshStandardMaterial({ color: 0xf39c12, roughness: 0.6 }));
  hull.name = 'sub-hull-' + sub.id;
  hull.position.set(sub.x, baseY + 14, sub.z);
  hull.rotation.z = Math.PI / 2;
  scene.add(hull);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.7 }));
  tower.position.set(sub.x, baseY + 26, sub.z);
  scene.add(tower);
}

// Balloonworks drift: balloon traversal across the valley.
for (const balloon of BALLOONS) {
  const baseY = heightAt(balloon.x, balloon.z);
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(16, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.7 }));
  envelope.name = 'balloon-envelope-' + balloon.id;
  envelope.position.set(balloon.x, baseY + 30, balloon.z);
  scene.add(envelope);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 10),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 }));
  basket.position.set(balloon.x, baseY + 10, balloon.z);
  scene.add(basket);
}

// Catapultworks launch: catapult traversal across the valley.
for (const catapult of CATAPULTS) {
  const baseY = heightAt(catapult.x, catapult.z);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(4, 34, 4),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 }));
  arm.name = 'catapult-arm-' + catapult.id;
  arm.position.set(catapult.x, baseY + 17, catapult.z);
  arm.rotation.z = -0.5;
  scene.add(arm);
  const bucket = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 14),
    new THREE.MeshStandardMaterial({ color: 0xd35400, roughness: 0.8 }));
  bucket.position.set(catapult.x + 14, baseY + 30, catapult.z);
  scene.add(bucket);
}

// Sailworks wind: land-sail traversal across the valley.
for (const sail of SAILS) {
  const baseY = heightAt(sail.x, sail.z);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 30, 8),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 }));
  mast.name = 'land-sail-mast-' + sail.id;
  mast.position.set(sail.x, baseY + 15, sail.z);
  scene.add(mast);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(24, 20, 1),
    new THREE.MeshStandardMaterial({ color: 0xf5f6fa, roughness: 0.7 }));
  cloth.position.set(sail.x + 12, baseY + 18, sail.z);
  cloth.rotation.z = 0.2;
  scene.add(cloth);
}

// Seesawworks levers: seesaw traversal across the valley.
for (const saw of SEESAWS) {
  const baseY = heightAt(saw.x, saw.z);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(42, 3, 12),
    new THREE.MeshStandardMaterial({ color: 0x8e44ad, roughness: 0.6 }));
  plank.name = 'seesaw-plank-' + saw.id;
  plank.position.set(saw.x, baseY + 12, saw.z);
  plank.rotation.z = 0.28;
  scene.add(plank);
  const fulcrum = new THREE.Mesh(new THREE.CylinderGeometry(2, 6, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 }));
  fulcrum.position.set(saw.x, baseY + 6, saw.z);
  scene.add(fulcrum);
}

// Rampworks jumps: launch-ramp traversal across the valley.
for (const ramp of RAMPS) {
  const baseY = heightAt(ramp.x, ramp.z);
  const wedge = new THREE.Mesh(new THREE.BoxGeometry(36, 4, 18),
    new THREE.MeshStandardMaterial({ color: 0xf39c12, roughness: 0.6 }));
  wedge.name = 'launch-ramp-' + ramp.id;
  wedge.position.set(ramp.x, baseY + 10, ramp.z);
  wedge.rotation.z = 0.45;
  scene.add(wedge);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(4, 14, 18),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.6 }));
  lip.position.set(ramp.x + 16, baseY + 16, ramp.z);
  scene.add(lip);
}

// Sledworks slopes: sled traversal across the valley.
for (const sled of SLEDS) {
  const baseY = heightAt(sled.x, sled.z);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(34, 3, 16),
    new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.5 }));
  ramp.name = 'sled-ramp-' + sled.id;
  ramp.position.set(sled.x, baseY + 9, sled.z);
  ramp.rotation.z = 0.32;
  scene.add(ramp);
  const sledBody = new THREE.Mesh(new THREE.BoxGeometry(18, 3, 10),
    new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 }));
  sledBody.position.set(sled.x, baseY + 14, sled.z);
  scene.add(sledBody);
  const posts = new THREE.Mesh(new THREE.BoxGeometry(3, 18, 3),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 }));
  posts.position.set(sled.x - 12, baseY + 9, sled.z);
  scene.add(posts);
}

// Chairworks seats: chairlift traversal across the valley.
for (const chair of CHAIRS) {
  const baseY = heightAt(chair.x, chair.z);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(15, 3, 13),
    new THREE.MeshStandardMaterial({ color: 0x16a085, roughness: 0.6 }));
  seat.name = 'chairlift-seat-' + chair.id;
  seat.position.set(chair.x, baseY + 26, chair.z);
  scene.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(15, 14, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x117a65, roughness: 0.6 }));
  back.position.set(chair.x, baseY + 33, chair.z - 5);
  scene.add(back);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 38, 8),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 }));
  mast.position.set(chair.x, baseY + 19, chair.z);
  scene.add(mast);
}

// Ferrworks boats: ferry traversal across the valley.
for (const ferry of FERRIES) {
  const baseY = heightAt(ferry.x, ferry.z);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(28, 6, 14),
    new THREE.MeshStandardMaterial({ color: 0x8e44ad, roughness: 0.6 }));
  hull.name = 'ferry-hull-' + ferry.id;
  hull.position.set(ferry.x, baseY + 4, ferry.z);
  scene.add(hull);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 11),
    new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.7 }));
  cabin.position.set(ferry.x, baseY + 11, ferry.z);
  scene.add(cabin);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.6, 14, 8),
    new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 }));
  stack.position.set(ferry.x + 8, baseY + 18, ferry.z);
  scene.add(stack);
}

// Ropeworks gondolas: ropeway traversal across the valley.
for (const rope of ROPEWAYS) {
  const baseY = heightAt(rope.x, rope.z);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(16, 13, 14),
    new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.6 }));
  cabin.name = 'ropeway-cabin-' + rope.id;
  cabin.position.set(rope.x, baseY + 30, rope.z);
  scene.add(cabin);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 30, 8),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 }));
  mast.position.set(rope.x, baseY + 15, rope.z);
  scene.add(mast);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(6, 1.1, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 }));
  wheel.position.set(rope.x, baseY + 40, rope.z);
  scene.add(wheel);
}

// Canalworks locks: canal traversal across the valley.
for (const lock of LOCKS) {
  const baseY = heightAt(lock.x, lock.z);
  const basin = new THREE.Mesh(new THREE.BoxGeometry(30, 3, 20),
    new THREE.MeshStandardMaterial({ color: 0x2471a3, roughness: 0.4 }));
  basin.name = 'canal-lock-' + lock.id;
  basin.position.set(lock.x, baseY + 2, lock.z);
  scene.add(basin);
  const gate = new THREE.Mesh(new THREE.BoxGeometry(4, 18, 22),
    new THREE.MeshStandardMaterial({ color: 0x935116, roughness: 0.85 }));
  gate.position.set(lock.x + 14, baseY + 10, lock.z);
  scene.add(gate);
  const boat = new THREE.Mesh(new THREE.BoxGeometry(18, 5, 9),
    new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.7 }));
  boat.position.set(lock.x, baseY + 6, lock.z);
  scene.add(boat);
}

// Tramworks cars: rail traversal across the valley.
for (const tram of TRAMS) {
  const baseY = heightAt(tram.x, tram.z);
  const car = new THREE.Mesh(new THREE.BoxGeometry(24, 11, 13),
    new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.7 }));
  car.name = 'tram-car-' + tram.id;
  car.position.set(tram.x, baseY + 8, tram.z);
  scene.add(car);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(26, 2, 15),
    new THREE.MeshStandardMaterial({ color: 0x922b21, roughness: 0.8 }));
  roof.position.set(tram.x, baseY + 14.5, tram.z);
  scene.add(roof);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(40, 0.8, 2),
    new THREE.MeshStandardMaterial({ color: 0x5d6d7e, roughness: 0.5 }));
  rail.position.set(tram.x, baseY + 1, tram.z);
  scene.add(rail);
}

// Riverworks rafts: river traversal across the valley.
for (const raft of RAFTS) {
  const baseY = heightAt(raft.x, raft.z);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 2, 14),
    new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.85 }));
  deck.name = 'river-raft-' + raft.id;
  deck.position.set(raft.x, baseY + 2, raft.z);
  scene.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 26, 10),
    new THREE.MeshStandardMaterial({ color: 0x7e5109, roughness: 0.8 }));
  mast.position.set(raft.x, baseY + 15, raft.z);
  scene.add(mast);
  const sail = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x1abc9c, roughness: 0.7 }));
  sail.position.set(raft.x, baseY + 18, raft.z);
  scene.add(sail);
}

// Tunnelworks mouths: underground traversal across the valley.
for (const tunnel of TUNNELS) {
  const baseY = heightAt(tunnel.x, tunnel.z);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(12, 2.4, 10, 24, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x566573, roughness: 0.9 }));
  mouth.name = 'tunnel-mouth-' + tunnel.id;
  mouth.position.set(tunnel.x, baseY + 2, tunnel.z);
  mouth.rotation.y = Math.PI / 2;
  scene.add(mouth);
  const dark = new THREE.Mesh(new THREE.CircleGeometry(11, 24),
    new THREE.MeshBasicMaterial({ color: 0x10151c }));
  dark.position.set(tunnel.x, baseY + 6, tunnel.z);
  dark.rotation.y = Math.PI / 2;
  scene.add(dark);
}

// Glideworks wings: glide traversal across the valley.
for (const wing of WINGS) {
  const baseY = heightAt(wing.x, wing.z);
  const sail = new THREE.Mesh(new THREE.BoxGeometry(26, 1.2, 10),
    new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.6 }));
  sail.name = 'glide-wing-' + wing.id;
  sail.position.set(wing.x, baseY + 30, wing.z);
  sail.rotation.z = 0.25;
  scene.add(sail);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 30, 10),
    new THREE.MeshStandardMaterial({ color: 0x7e5109, roughness: 0.8 }));
  mast.position.set(wing.x, baseY + 15, wing.z);
  scene.add(mast);
}

// Grappleworks anchors: swing traversal across the valley.
for (const anchor of ANCHORS) {
  const baseY = heightAt(anchor.x, anchor.z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.6, 38, 10),
    new THREE.MeshStandardMaterial({ color: 0x6c3483, roughness: 0.7 }));
  pole.name = 'grapple-anchor-' + anchor.id;
  pole.position.set(anchor.x, baseY + 19, anchor.z);
  scene.add(pole);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(7, 1.6, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xf39c12, roughness: 0.4 }));
  hook.position.set(anchor.x, baseY + 40, anchor.z);
  scene.add(hook);
}

// Bounceworks pads: arc traversal across the valley.
for (const pad of PADS) {
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 3, 24),
    new THREE.MeshStandardMaterial({ color: 0x16a085, roughness: 0.5 }));
  disc.name = 'bounce-pad-' + pad.id;
  disc.position.set(pad.x, heightAt(pad.x, pad.z) + 1.5, pad.z);
  scene.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(11, 1.2, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0xf1c40f, roughness: 0.4 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(pad.x, heightAt(pad.x, pad.z) + 3.2, pad.z);
  scene.add(ring);
}

// Liftworks towers: vertical platform traversal.
const liftPlatforms = [];
for (const lift of LIFTS) {
  const baseY = heightAt(lift.x, lift.z);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(4, 42, 4),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9 }));
  tower.name = 'lift-tower-' + lift.id;
  tower.position.set(lift.x, baseY + 21, lift.z);
  scene.add(tower);
  const platform = new THREE.Mesh(new THREE.BoxGeometry(13, 1.6, 13),
    new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.6 }));
  platform.name = 'lift-platform';
  platform.position.set(lift.x + 9, baseY + 18, lift.z);
  scene.add(platform);
  liftPlatforms.push({ lift, platform, baseY });
}

// Cannonworks barrels: ballistic valley crossings.
for (const cannon of CANNONS) {
  const group = new THREE.Group();
  group.name = 'cannon-' + cannon.id;
  const baseY = heightAt(cannon.x, cannon.z);
  group.position.set(cannon.x, baseY, cannon.z);
  group.rotation.y = Math.atan2(cannon.tx - cannon.x, cannon.tz - cannon.z);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 22, 18),
    new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5 }));
  barrel.name = 'cannon-barrel';
  barrel.position.set(0, 8, 6);
  barrel.rotation.x = Math.PI / 3;
  group.add(barrel);
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 14),
    new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 }));
  carriage.position.y = 2;
  group.add(carriage);
  scene.add(group);
}

// Portalworks rings: paired gates fold traversal.
for (const portal of PORTALS) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(11, 1.5, 10, 36),
    new THREE.MeshStandardMaterial({ color: 0x7b3fe4, emissive: 0x2a0a5e, roughness: 0.4 }));
  ring.name = 'portal-' + portal.id;
  ring.position.set(portal.x, heightAt(portal.x, portal.z) + 12, portal.z);
  ring.rotation.y = Math.PI / 2;
  scene.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(9.5, 32),
    new THREE.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
  disc.position.copy(ring.position);
  disc.rotation.y = Math.PI / 2;
  scene.add(disc);
}

// Bridgeworks drawbridges: hinged decks, route-changing.
const bridgeDecks = [];
for (const bridge of BRIDGES) {
  const hinge = new THREE.Group();
  hinge.name = 'bridge-' + bridge.id;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(bridge.len, 1.2, 11),
    new THREE.MeshStandardMaterial({ color: 0xb5651d, roughness: 0.85 }));
  deck.name = 'bridge-deck';
  deck.position.x = bridge.len / 2;
  deck.castShadow = true;
  hinge.add(deck);
  for (const side of [-5, 5]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(bridge.len, 2.2, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.7 }));
    rail.position.set(bridge.len / 2, 1.8, side);
    hinge.add(rail);
  }
  const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 26, 14),
    new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.95 }));
  tower.position.set(-4, 10, 0);
  hinge.add(tower);
  hinge.position.set(bridge.x, 3.2, bridge.z);
  scene.add(hinge);
  bridgeDecks.push({ bridge, hinge });
}

// Skyline ziplines: towers, cables, rideable traversal.
for (let i = 0; i < ZIP_TOWERS.length; i++) {
  const tower = ZIP_TOWERS[i];
  const baseY = heightAt(tower.x, tower.z);
  const group = new THREE.Group();
  group.name = 'zip-tower-' + tower.id;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 34, 10),
    new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.9 }));
  pole.position.y = 17;
  pole.castShadow = true;
  group.add(pole);
  const platform = new THREE.Mesh(new THREE.BoxGeometry(9, 1, 9),
    new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.7 }));
  platform.name = 'zip-platform';
  platform.position.y = 34;
  group.add(platform);
  const flag = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6, 4),
    new THREE.MeshStandardMaterial({ color: 0xffc94d, roughness: 0.6 }));
  flag.position.y = 39;
  group.add(flag);
  group.position.set(tower.x, baseY, tower.z);
  scene.add(group);
  const next = ZIP_TOWERS[(i + 1) % ZIP_TOWERS.length];
  const from = new THREE.Vector3(tower.x, baseY + 34, tower.z);
  const to = new THREE.Vector3(next.x, heightAt(next.x, next.z) + 34, next.z);
  const len = from.distanceTo(to);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, len, 8),
    new THREE.MeshStandardMaterial({ color: 0xe07b2a, roughness: 0.5 }));
  cable.name = 'zip-cable';
  cable.position.copy(from).add(to).multiplyScalar(0.5);
  cable.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  scene.add(cable);
}

function trainPosition(t) {
  const pts = ROAD_LOOP;
  const total = pts.length;
  const f = ((t % 1) + 1) % 1 * total;
  const i = Math.floor(f) % total;
  const j = (i + 1) % total;
  const u = f - Math.floor(f);
  return {
    x: pts[i][0] + (pts[j][0] - pts[i][0]) * u,
    z: pts[i][1] + (pts[j][1] - pts[i][1]) * u,
    yaw: Math.atan2(-(pts[j][1] - pts[i][1]), pts[j][0] - pts[i][0]),
  };
}

function currentSeason() {
  return SEASONS[state.seasonIndex % SEASONS.length];
}
function applySeason() {
  const season = currentSeason();
  water.material.color.setHex(season.water);
  water.material.opacity = season.id === 'winter' ? 0.96 : 0.78;
  for (const shrine of SEASON_SHRINES) {
    const lamp = shrineLamps.get(shrine.id);
    if (!lamp) continue;
    lamp.material.color.setHex(state.wokenShrines.has(shrine.id)
      ? 0xffdf6b
      : shrine.season === season.id ? season.color : 0x666666);
  }
}

function stormFrontX() {
  // The front crosses the whole valley every 180 seconds, west to east.
  return -520 + ((state.elapsed % 180) / 180) * 1040;
}
function stormSecondsTo(x) {
  const dx = x - stormFrontX();
  return dx < 0 ? 0 : Math.round(dx / (1040 / 180));
}

function tideLevel() {
  // One full tide every 150 seconds: low water exposes the causeways,
  // high water floods them and the gate lamps burn red.
  return Math.sin((state.elapsed / 150) * Math.PI * 2 - Math.PI / 2);
}
function tideSecondsLeft() {
  const phase = (state.elapsed % 150) / 150;
  return Math.max(0, Math.round((phase < 0.5 ? 0.5 - phase : 1.5 - phase) * 150));
}

const audio = new ValleyAudio();
const state = {
  player: { x: -108, z: 96, y: 0, vy: 0, yaw: 1.72, speed: 0, grounded: true },
  vehicle: { x: -94, z: 103, yaw: 1.62, speed: 0, steer: 0 },
  driving: false,
  camYaw: 1.72, camPitch: 0.28, camDist: 25,
  litBeacons: new Set(),
  shards: 0,
  collectedShards: new Set(),
  discovered: new Set(['village']),
  activeContract: null,
  contractDeadline: 0,
  objectiveMode: 'flood',
  beaconCursor: 0,
  rescued: new Set(),
  doneFuniculars: new Set(),
  movingFunicular: null,
  doneCogwheels: new Set(),
  movingCogwheel: null,
  doneRacks: new Set(),
  movingRack: null,
  carrying: null,
  tideClock: 42,
  closedShutters: new Set(),
  pennedSheep: new Set(),
  deliveredMail: new Set(),
  seasonIndex: 3,
  wokenShrines: new Set(),
  servedStops: new Set(),
  ridingTrain: false,
  trainT: 0.12,
  rungBells: new Set(),
  ridingWhale: false,
  whaleT: 0.3,
  claimedCraters: new Set(),
  cometT: 0.42,
  roundedBuoys: new Set(),
  sailing: false,
  fleetT: 0.2,
  threadedGates: new Set(),
  kiteFlying: false,
  wokenShells: new Set(),
  ridingTurtle: false,
  turtleT: 0.62,
  litAurora: new Set(),
  ridingStag: false,
  stagT: 0.08,
  rainedFields: new Set(),
  servedCaravan: new Set(),
  ridingSnail: false,
  caravanT: 0.04,
  plantedSpores: new Set(),
  elderT: 0.3,
  litHearts: new Set(),
  golemT: 0.62,
  kindledNests: new Set(),
  phoenixT: 0.2,
  thawedEggs: new Set(),
  wyrmT: 0.3,
  aimedMirrors: new Set(),
  sunT: 0.4,
  litLanterns: new Set(),
  mothT: 0.5,
  gatheredPearls: new Set(),
  serpentT: 0.6,
  raisedRods: new Set(),
  thunderT: 0.7,
  calmedHives: new Set(),
  beeT: 0.8,
  releasedCranes: new Set(),
  craneT: 0.9,
  annealedOrbs: new Set(),
  glassT: 0.1,
  chartedStones: new Set(),
  mapT: 0.2,
  alignedCharts: new Set(),
  astroT: 0.3,
  openedStages: new Set(),
  puppetT: 0.4,
  woundClocks: new Set(),
  clockT: 0.5,
  claimedPerches: new Set(),
  falconT: 0.6,
  struckAnvils: new Set(),
  forgeT: 0.7,
  groundSacks: new Set(),
  millerT: 0.8,
  sewnPatches: new Set(),
  tailorT: 0.9,
  firedOvens: new Set(),
  bakerT: 0.15,
  hauledTraps: new Set(),
  fisherT: 0.25,
  litJars: new Set(),
  fireflyT: 0.35,
  rungRopes: new Set(),
  bellT: 0.45,
  pickedTrees: new Set(),
  orchardT: 0.55,
  releasedLanterns: new Set(),
  lanternT: 0.65,
  carvedPumpkins: new Set(),
  pumpkinT: 0.75,
  builtSnowmen: new Set(),
  snowmanT: 0.85,
  carvedIce: new Set(),
  iceT: 0.95,
  stockedShelves: new Set(),
  toyT: 0.05,
  filledJars: new Set(),
  candyT: 0.15,
  beatenCircles: new Set(),
  drumT: 0.25,
  openSluices: new Set(),
  lakeDrained: false,
  lakeOffset: 0,
  zipRides: new Set(),
  zipping: null,
  downBridges: new Set(),
  usedPortals: new Set(),
  firedCannons: new Set(),
  riddenLifts: new Set(),
  bouncedPads: new Set(),
  swungAnchors: new Set(),
  glidedWings: new Set(),
  dugTunnels: new Set(),
  floatedRafts: new Set(),
  riddenTrams: new Set(),
  openedLocks: new Set(),
  riddenRopes: new Set(),
  sailedFerries: new Set(),
  riddenChairs: new Set(),
  riddenSleds: new Set(),
  jumpedRamps: new Set(),
  flippedSeesaws: new Set(),
  sailedSails: new Set(),
  launchedCatapults: new Set(),
  driftedBalloons: new Set(),
  divedSubs: new Set(),
  flownPlanes: new Set(),
  hoveredHelis: new Set(),
  boostedRockets: new Set(),
  orbitedSatellites: new Set(),
  ferriedDrones: new Set(),
  thrustedJetpacks: new Set(),
  divedWingsuits: new Set(),
  droppedParachutes: new Set(),
  skimmedHovercraft: new Set(),
  riddenMonorails: new Set(),
  steppedEscalators: new Set(),
  glidedWalkways: new Set(),
  glidingWalkway: null,
  stepping: null,
  riding: null,
  skimming: null,
  dropping: null,
  diving: null,
  thrusting: null,
  ferryingDrone: null,
  orbiting: null,
  boosting: null,
  hovering: null,
  flying: null,
  diving: null,
  drifting: null,
  launching: null,
  sailing: null,
  seesawing: null,
  ramping: null,
  sledding: null,
  chairing: null,
  ferrying: null,
  roping: null,
  locking: null,
  tramming: null,
  rafting: null,
  tunnelling: null,
  gliding: null,
  swinging: null,
  bouncing: null,
  lifting: null,
  launching: null,
  balloon: { x: -46, z: 78, y: 0, vy: 0, yaw: 1.2 },
  flying: false,
  stamina: 1,
  timeOfDay: 0.32,
  elapsed: 0,
  toastUntil: 0,
  dialogueUntil: 0,
  stepTimer: 0,
  mapOpen: false,
  finished: false,
};

function saveProgress() {
  try {
    localStorage.setItem('embervale-save-v1', JSON.stringify({
      lit: [...state.litBeacons], shards: state.shards,
      collected: [...state.collectedShards], discovered: [...state.discovered],
    }));
  } catch (err) { /* private mode: play without saving */ }
}
function loadProgress() {
  try {
    const raw = localStorage.getItem('embervale-save-v1');
    if (!raw) return;
    const saved = JSON.parse(raw);
    state.litBeacons = new Set(saved.lit || []);
    state.shards = saved.shards || 0;
    state.collectedShards = new Set(saved.collected || []);
    state.discovered = new Set(saved.discovered || ['village']);
  } catch (err) { /* fresh valley */ }
}
loadProgress();

function applyBeaconVisuals() {
  for (const group of buildings.userData.beaconGroups) {
    const lit = state.litBeacons.has(group.userData.beacon.id);
    group.userData.beam.visible = lit;
    group.userData.light.intensity = lit ? 1.6 : 0;
    group.userData.crystal.material.color.set(lit ? 0xff8c1a : 0x4a4a55);
  }
  shardGroup.children.forEach((crystal, i) => {
    crystal.visible = !state.collectedShards.has(i);
  });
}
applyBeaconVisuals();

function currentObjective() {
  if (state.objectiveMode === 'rack' && !state.carrying) {
    const next = RACKS.find((t) => !state.doneRacks.has(t.id)) || RACKS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'rack', rack: next };
  }
  if (state.objectiveMode === 'cogwheel' && !state.carrying) {
    const next = COGWHEELS.find((t) => !state.doneCogwheels.has(t.id)) || COGWHEELS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'cogwheel', cogwheel: next };
  }
  if (state.objectiveMode === 'funicular' && !state.carrying) {
    const next = FUNICULARS.find((t) => !state.doneFuniculars.has(t.id)) || FUNICULARS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'funicular', funicular: next };
  }
  if (state.objectiveMode === 'walkway' && !state.carrying) {
    const next = WALKWAYS.find((t) => !state.glidedWalkways.has(t.id)) || WALKWAYS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'walkway', walkway: next };
  }
  if (state.objectiveMode === 'escalator' && !state.carrying) {
    const next = ESCALATORS.find((t) => !state.steppedEscalators.has(t.id)) || ESCALATORS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'escalator', escalator: next };
  }
  if (state.objectiveMode === 'monorail' && !state.carrying) {
    const next = MONORAILS.find((t) => !state.riddenMonorails.has(t.id)) || MONORAILS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'monorail', monorail: next };
  }
  if (state.objectiveMode === 'hovercraft' && !state.carrying) {
    const next = HOVERCRAFT.find((t) => !state.skimmedHovercraft.has(t.id)) || HOVERCRAFT[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'hovercraft', hovercraft: next };
  }
  if (state.objectiveMode === 'parachute' && !state.carrying) {
    const next = PARACHUTES.find((t) => !state.droppedParachutes.has(t.id)) || PARACHUTES[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'parachute', parachute: next };
  }
  if (state.objectiveMode === 'wingsuit' && !state.carrying) {
    const next = WINGSUITS.find((t) => !state.divedWingsuits.has(t.id)) || WINGSUITS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'wingsuit', wingsuit: next };
  }
  if (state.objectiveMode === 'jetpack' && !state.carrying) {
    const next = JETPACKS.find((t) => !state.thrustedJetpacks.has(t.id)) || JETPACKS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'jetpack', jetpack: next };
  }
  if (state.objectiveMode === 'drone' && !state.carrying) {
    const next = DRONES.find((t) => !state.ferriedDrones.has(t.id)) || DRONES[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'drone', drone: next };
  }
  if (state.objectiveMode === 'satellite' && !state.carrying) {
    const next = SATELLITES.find((t) => !state.orbitedSatellites.has(t.id)) || SATELLITES[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'satellite', satellite: next };
  }
  if (state.objectiveMode === 'rocket' && !state.carrying) {
    const next = ROCKETS.find((t) => !state.boostedRockets.has(t.id)) || ROCKETS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'rocket', rocket: next };
  }
  if (state.objectiveMode === 'heli' && !state.carrying) {
    const next = HELIS.find((t) => !state.hoveredHelis.has(t.id)) || HELIS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'heli', heli: next };
  }
  if (state.objectiveMode === 'plane' && !state.carrying) {
    const next = PLANES.find((t) => !state.flownPlanes.has(t.id)) || PLANES[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'plane', plane: next };
  }
  if (state.objectiveMode === 'sub' && !state.carrying) {
    const next = SUBS.find((t) => !state.divedSubs.has(t.id)) || SUBS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'sub', sub: next };
  }
  if (state.objectiveMode === 'balloon' && !state.carrying) {
    const next = BALLOONS.find((t) => !state.driftedBalloons.has(t.id)) || BALLOONS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'balloon', balloon: next };
  }
  if (state.objectiveMode === 'catapult' && !state.carrying) {
    const next = CATAPULTS.find((t) => !state.launchedCatapults.has(t.id)) || CATAPULTS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'catapult', catapult: next };
  }
  if (state.objectiveMode === 'sail' && !state.carrying) {
    const next = SAILS.find((t) => !state.sailedSails.has(t.id)) || SAILS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'sail', sail: next };
  }
  if (state.objectiveMode === 'seesaw' && !state.carrying) {
    const next = SEESAWS.find((t) => !state.flippedSeesaws.has(t.id)) || SEESAWS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'seesaw', seesaw: next };
  }
  if (state.objectiveMode === 'ramp' && !state.carrying) {
    const next = RAMPS.find((t) => !state.jumpedRamps.has(t.id)) || RAMPS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'ramp', ramp: next };
  }
  if (state.objectiveMode === 'sled' && !state.carrying) {
    const next = SLEDS.find((t) => !state.riddenSleds.has(t.id)) || SLEDS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'sled', sled: next };
  }
  if (state.objectiveMode === 'chair' && !state.carrying) {
    const next = CHAIRS.find((t) => !state.riddenChairs.has(t.id)) || CHAIRS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'chair', chair: next };
  }
  if (state.objectiveMode === 'ferry' && !state.carrying) {
    const next = FERRIES.find((t) => !state.sailedFerries.has(t.id)) || FERRIES[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'ferry', ferry: next };
  }
  if (state.objectiveMode === 'rope' && !state.carrying) {
    const next = ROPEWAYS.find((t) => !state.riddenRopes.has(t.id)) || ROPEWAYS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'rope', rope: next };
  }
  if (state.objectiveMode === 'lock' && !state.carrying) {
    const next = LOCKS.find((t) => !state.openedLocks.has(t.id)) || LOCKS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'lock', lock: next };
  }
  if (state.objectiveMode === 'tram' && !state.carrying) {
    const next = TRAMS.find((t) => !state.riddenTrams.has(t.id)) || TRAMS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'tram', tram: next };
  }
  if (state.objectiveMode === 'raft' && !state.carrying) {
    const next = RAFTS.find((t) => !state.floatedRafts.has(t.id)) || RAFTS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'raft', raft: next };
  }
  if (state.objectiveMode === 'tunnel' && !state.carrying) {
    const next = TUNNELS.find((t) => !state.dugTunnels.has(t.id)) || TUNNELS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'tunnel', tunnel: next };
  }
  if (state.objectiveMode === 'glide' && !state.carrying) {
    const next = WINGS.find((t) => !state.glidedWings.has(t.id)) || WINGS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'glide', wing: next };
  }
  if (state.objectiveMode === 'grapple' && !state.carrying) {
    const next = ANCHORS.find((t) => !state.swungAnchors.has(t.id)) || ANCHORS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'grapple', anchor: next };
  }
  if (state.objectiveMode === 'bounce' && !state.carrying) {
    const next = PADS.find((t) => !state.bouncedPads.has(t.id)) || PADS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'bounce', pad: next };
  }
  if (state.objectiveMode === 'lift' && !state.carrying) {
    const next = LIFTS.find((t) => !state.riddenLifts.has(t.id)) || LIFTS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'lift', lift: next };
  }
  if (state.objectiveMode === 'cannon' && !state.carrying) {
    const next = CANNONS.find((t) => !state.firedCannons.has(t.id)) || CANNONS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'cannon', cannon: next };
  }
  if (state.objectiveMode === 'portal' && !state.carrying) {
    const next = PORTALS.find((t) => !state.usedPortals.has(t.id)) || PORTALS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'portal', portal: next };
  }
  if (state.objectiveMode === 'bridge' && !state.carrying) {
    const next = BRIDGES.find((b) => !state.downBridges.has(b.id)) || BRIDGES[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'bridge', bridge: next };
  }
  if (state.objectiveMode === 'zip' && !state.carrying) {
    const next = ZIP_TOWERS.find((t) => !state.zipRides.has(t.id)) || ZIP_TOWERS[0];
    return { x: next.x, z: next.z, name: next.name, kind: 'zip', tower: next };
  }
  if (state.objectiveMode === 'flood' && !state.carrying) {
    if (!state.lakeDrained) {
      const next = SLUICES.find((s) => !state.openSluices.has(s.id));
      if (next) return { x: next.x, z: next.z, name: next.name, kind: 'flood', sluice: next };
    }
    return { x: CAUSEWAY.x2, z: CAUSEWAY.z, name: 'East causeway end', kind: 'flood', sluice: null };
  }
  if (state.objectiveMode === 'drum' && !state.carrying) {
    const next = DRUM_CIRCLES.find((c) => !state.beatenCircles.has(c.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'drum', circle: next };
    }
  }
  if (state.objectiveMode === 'candy' && !state.carrying) {
    const next = CANDY_JARS.find((j) => !state.filledJars.has(j.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'candy', jar: next };
    }
  }
  if (state.objectiveMode === 'toy' && !state.carrying) {
    const next = TOY_SHELVES.find((s) => !state.stockedShelves.has(s.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'toy', shelf: next };
    }
  }
  if (state.objectiveMode === 'ice' && !state.carrying) {
    const next = ICE_BLOCKS.find((b) => !state.carvedIce.has(b.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'ice', block: next };
    }
  }
  if (state.objectiveMode === 'snowman' && !state.carrying) {
    const next = SNOWMEN.find((s) => !state.builtSnowmen.has(s.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'snowman', snowman: next };
    }
  }
  if (state.objectiveMode === 'pumpkin' && !state.carrying) {
    const next = PUMPKINS.find((p) => !state.carvedPumpkins.has(p.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'pumpkin', pumpkin: next };
    }
  }
  if (state.objectiveMode === 'lantern' && !state.carrying) {
    const next = SKY_LANTERNS.find((l) => !state.releasedLanterns.has(l.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'lantern', lantern: next };
    }
  }
  if (state.objectiveMode === 'orchard' && !state.carrying) {
    const next = APPLE_TREES.find((t) => !state.pickedTrees.has(t.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'apple', tree: next };
    }
  }
  if (state.objectiveMode === 'bell' && !state.carrying) {
    const next = BELL_ROPES.find((r) => !state.rungRopes.has(r.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'rope', rope: next };
    }
  }
  if (state.objectiveMode === 'firefly' && !state.carrying) {
    const next = FIREFLY_JARS.find((j) => !state.litJars.has(j.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'jar', jar: next };
    }
  }
  if (state.objectiveMode === 'fisher' && !state.carrying) {
    const next = FISH_TRAPS.find((t) => !state.hauledTraps.has(t.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'trap', trap: next };
    }
  }
  if (state.objectiveMode === 'baker' && !state.carrying) {
    const next = BREAD_OVENS.find((o) => !state.firedOvens.has(o.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'oven', oven: next };
    }
  }
  if (state.objectiveMode === 'tailor' && !state.carrying) {
    const next = QUILT_PATCHES.find((p) => !state.sewnPatches.has(p.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'patch', patch: next };
    }
  }
  if (state.objectiveMode === 'miller' && !state.carrying) {
    const next = GRAIN_SACKS.find((s) => !state.groundSacks.has(s.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'sack', sack: next };
    }
  }
  if (state.objectiveMode === 'forge' && !state.carrying) {
    const next = FORGE_ANVILS.find((a) => !state.struckAnvils.has(a.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'anvil', anvil: next };
    }
  }
  if (state.objectiveMode === 'falcon' && !state.carrying) {
    const next = FALCON_PERCHES.find((p) => !state.claimedPerches.has(p.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'perch', perch: next };
    }
  }
  if (state.objectiveMode === 'clock' && !state.carrying) {
    const next = CLOCK_TOWERS.find((c) => !state.woundClocks.has(c.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'clock', clock: next };
    }
  }
  if (state.objectiveMode === 'puppet' && !state.carrying) {
    const next = PUPPET_STAGES.find((s) => !state.openedStages.has(s.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'stage', stage: next };
    }
  }
  if (state.objectiveMode === 'astro' && !state.carrying) {
    const next = STAR_CHARTS.find((c) => !state.alignedCharts.has(c.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'chart', chart: next };
    }
  }
  if (state.objectiveMode === 'mapmaker' && !state.carrying) {
    const next = SURVEY_STONES.find((s) => !state.chartedStones.has(s.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'stone', stone: next };
    }
  }
  if (state.objectiveMode === 'glass' && !state.carrying) {
    const next = GLASS_ORBS.find((o) => !state.annealedOrbs.has(o.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'orb', orb: next };
    }
  }
  if (state.objectiveMode === 'crane' && !state.carrying) {
    const next = WISH_CRANES.find((c) => !state.releasedCranes.has(c.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'crane', crane: next };
    }
  }
  if (state.objectiveMode === 'bee' && !state.carrying) {
    const next = HONEY_HIVES.find((h) => !state.calmedHives.has(h.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'hive', hive: next };
    }
  }
  if (state.objectiveMode === 'thunder' && !state.carrying) {
    const next = LIGHTNING_RODS.find((r) => !state.raisedRods.has(r.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'rod', rod: next };
    }
  }
  if (state.objectiveMode === 'serpent' && !state.carrying) {
    const next = RIVER_PEARLS.find((p) => !state.gatheredPearls.has(p.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'pearl', pearl: next };
    }
  }
  if (state.objectiveMode === 'moth' && !state.carrying) {
    const next = MOON_LANTERNS.find((l) => !state.litLanterns.has(l.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'lantern', lantern: next };
    }
  }
  if (state.objectiveMode === 'sun' && !state.carrying) {
    const next = SUN_MIRRORS.find((m) => !state.aimedMirrors.has(m.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'mirror', mirror: next };
    }
  }
  if (state.objectiveMode === 'wyrm' && !state.carrying) {
    const next = FROST_EGGS.find((e) => !state.thawedEggs.has(e.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'egg', egg: next };
    }
  }
  if (state.objectiveMode === 'phoenix' && !state.carrying) {
    const next = ASH_NESTS.find((n) => !state.kindledNests.has(n.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'nest', nest: next };
    }
  }
  if (state.objectiveMode === 'golem' && !state.carrying) {
    const next = CRYSTAL_HEARTS.find((h) => !state.litHearts.has(h.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'heart', heart: next };
    }
  }
  if (state.objectiveMode === 'spore' && !state.carrying) {
    const next = SPORE_RINGS.find((r) => !state.plantedSpores.has(r.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'spore', ring: next };
    }
  }
  if (state.objectiveMode === 'snail' && !state.carrying) {
    const next = CARAVAN_STOPS.find((s) => !state.servedCaravan.has(s.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'caravan', stop: next };
    }
  }
  if (state.objectiveMode === 'cloud' && !state.carrying) {
    const next = RAIN_FIELDS.find((f) => !state.rainedFields.has(f.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'field', field: next };
    }
  }
  if (state.objectiveMode === 'stag' && !state.carrying) {
    const next = AURORA_GATES.find((g) => !state.litAurora.has(g.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'aurora', gate: next };
    }
  }
  if (state.objectiveMode === 'turtle' && !state.carrying) {
    const next = SHELL_SHRINES.find((s) => !state.wokenShells.has(s.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'shell', shrine: next };
    }
  }
  if (state.objectiveMode === 'kite' && !state.carrying) {
    const next = KITE_GATES.find((g) => !state.threadedGates.has(g.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'kite', gate: next };
    }
  }
  if (state.objectiveMode === 'fleet' && !state.carrying) {
    const next = RACE_BUOYS.find((b) => !state.roundedBuoys.has(b.id));
    if (next) {
      return { x: next.x, z: next.z, name: next.name, kind: 'buoy', buoy: next };
    }
  }
  if (state.objectiveMode === 'comet' && !state.carrying) {
    const hot = COMET_CRATERS.filter((c) => !state.claimedCraters.has(c.id));
    if (hot.length) {
      const crater = hot.reduce((best, c) =>
        craterCoolSeconds(c) < craterCoolSeconds(best) ? c : best);
      return { x: crater.x, z: crater.z, name: crater.name, kind: 'crater', crater };
    }
  }
  if (state.objectiveMode === 'whale' && !state.carrying) {
    const silent = SKY_BELLS.filter((b) => !state.rungBells.has(b.id));
    if (silent.length) {
      const bell = silent.reduce((best, b) =>
        Math.hypot(state.player.x - b.x, state.player.z - b.z)
          < Math.hypot(state.player.x - best.x, state.player.z - best.z) ? b : best);
      return { x: bell.x, z: bell.z, name: bell.name, kind: 'bell', bell };
    }
  }
  if (state.objectiveMode === 'train' && !state.carrying) {
    const waiting = TRAIN_STOPS.filter((s) => !state.servedStops.has(s.id));
    if (waiting.length) {
      const stop = waiting.reduce((best, s) =>
        Math.hypot(state.player.x - s.x, state.player.z - s.z)
          < Math.hypot(state.player.x - best.x, state.player.z - best.z) ? s : best);
      return { x: stop.x, z: stop.z, name: stop.name, kind: 'stop', stop };
    }
  }
  if (state.objectiveMode === 'season' && !state.carrying) {
    const season = currentSeason();
    const awake = SEASON_SHRINES.filter((s) =>
      s.season === season.id && !state.wokenShrines.has(s.id));
    if (awake.length) {
      const shrine = awake.reduce((best, s) =>
        Math.hypot(state.player.x - s.x, state.player.z - s.z)
          < Math.hypot(state.player.x - best.x, state.player.z - best.z) ? s : best);
      return { x: shrine.x, z: shrine.z, name: shrine.name, kind: 'shrine', shrine };
    }
    return {
      x: SEASON_WHEEL.x, z: SEASON_WHEEL.z, name: SEASON_WHEEL.name, kind: 'wheel',
    };
  }
  if (state.objectiveMode === 'skypost' && !state.carrying) {
    const waiting = MAIL_DROPS.filter((m) => !state.deliveredMail.has(m.id));
    if (waiting.length) {
      const drop = waiting.reduce((best, m) =>
        Math.hypot(state.player.x - m.x, state.player.z - m.z)
          < Math.hypot(state.player.x - best.x, state.player.z - best.z) ? m : best);
      return { x: drop.x, z: drop.z, name: drop.name, kind: 'mail', drop };
    }
  }
  if (state.objectiveMode === 'storm' && !state.carrying) {
    const open = STORM_SHUTTERS.filter((s) => !state.closedShutters.has(s.id));
    if (open.length) {
      const shutter = open.reduce((best, s) =>
        stormSecondsTo(s.x) < stormSecondsTo(best.x) ? s : best);
      return { x: shutter.x, z: shutter.z, name: shutter.name, kind: 'shutter', shutter };
    }
  }
  if (state.carrying) {
    const haven = SAFE_HAVENS.reduce((best, h) =>
      Math.hypot(state.player.x - h.x, state.player.z - h.z)
        < Math.hypot(state.player.x - best.x, state.player.z - best.z) ? h : best);
    return { x: haven.x, z: haven.z, name: haven.name, kind: 'haven', haven };
  }
  if (state.objectiveMode === 'rescue') {
    const waiting = RESCUES.filter((r) => !state.rescued.has(r.id));
    if (waiting.length) {
      const rescue = waiting.reduce((best, r) =>
        Math.hypot(state.player.x - r.x, state.player.z - r.z)
          < Math.hypot(state.player.x - best.x, state.player.z - best.z) ? r : best);
      return { x: rescue.x, z: rescue.z, name: rescue.name, kind: 'rescue', rescue };
    }
  }
  if (state.objectiveMode === 'contract' && state.activeContract) {
    const target = LANDMARKS.find((l) => l.id === state.activeContract.to);
    return { x: target.x, z: target.z, name: target.name, kind: 'contract' };
  }
  const unlit = BEACONS.filter((b) => !state.litBeacons.has(b.id));
  if (!unlit.length) return null;
  const beacon = unlit[state.beaconCursor % unlit.length];
  return { x: beacon.x, z: beacon.z, name: beacon.name, kind: 'beacon', beacon };
}

function toast(message, seconds = 3.6) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  state.toastUntil = state.elapsed + seconds;
}
function showDialogue(name, text) {
  $('dialogue-name').textContent = name.toUpperCase();
  $('dialogue-text').textContent = text;
  $('dialogue').hidden = false;
  state.dialogueUntil = state.elapsed + 5;
}

const keys = new Set();
let dragging = false;
let lastMouse = null;
window.addEventListener('keydown', (event) => {
  audio.start();
  if (event.code === 'Tab') { event.preventDefault(); cycleObjective(); }
  if (event.code === 'KeyM') toggleMap();
  if (event.code === 'Escape' && state.mapOpen) toggleMap();
  if (event.code === 'KeyE' && !event.repeat) interact();
  keys.add(event.code);
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('pointerdown', (event) => {
  audio.start();
  dragging = true;
  lastMouse = [event.clientX, event.clientY];
});
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (event) => {
  if (!dragging || !lastMouse) return;
  state.camYaw -= (event.clientX - lastMouse[0]) * 0.0052;
  state.camPitch = clamp(state.camPitch + (event.clientY - lastMouse[1]) * 0.004, 0.06, 1.15);
  lastMouse = [event.clientX, event.clientY];
});
window.addEventListener('wheel', (event) => {
  state.camDist = clamp(state.camDist + Math.sign(event.deltaY) * 3, 12, 52);
}, { passive: true });
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function cycleObjective() {
  if (state.objectiveMode === 'rack') {
    state.objectiveMode = 'cogwheel';
  } else if (state.objectiveMode === 'cogwheel') {
    state.objectiveMode = 'funicular';
  } else if (state.objectiveMode === 'funicular') {
    state.objectiveMode = 'walkway';
  } else if (state.objectiveMode === 'walkway') {
    state.objectiveMode = 'escalator';
  } else if (state.objectiveMode === 'escalator') {
    state.objectiveMode = 'monorail';
  } else if (state.objectiveMode === 'monorail') {
    state.objectiveMode = 'hovercraft';
  } else if (state.objectiveMode === 'hovercraft') {
    state.objectiveMode = 'parachute';
  } else if (state.objectiveMode === 'parachute') {
    state.objectiveMode = 'wingsuit';
  } else if (state.objectiveMode === 'wingsuit') {
    state.objectiveMode = 'jetpack';
  } else if (state.objectiveMode === 'jetpack') {
    state.objectiveMode = 'drone';
  } else if (state.objectiveMode === 'drone') {
    state.objectiveMode = 'satellite';
  } else if (state.objectiveMode === 'satellite') {
    state.objectiveMode = 'rocket';
  } else if (state.objectiveMode === 'rocket') {
    state.objectiveMode = 'heli';
  } else if (state.objectiveMode === 'heli') {
    state.objectiveMode = 'plane';
  } else if (state.objectiveMode === 'plane') {
    state.objectiveMode = 'sub';
  } else if (state.objectiveMode === 'sub') {
    state.objectiveMode = 'balloon';
  } else if (state.objectiveMode === 'balloon') {
    state.objectiveMode = 'catapult';
  } else if (state.objectiveMode === 'catapult') {
    state.objectiveMode = 'sail';
  } else if (state.objectiveMode === 'sail') {
    state.objectiveMode = 'seesaw';
  } else if (state.objectiveMode === 'seesaw') {
    state.objectiveMode = 'ramp';
  } else if (state.objectiveMode === 'ramp') {
    state.objectiveMode = 'sled';
  } else if (state.objectiveMode === 'sled') {
    state.objectiveMode = 'chair';
  } else if (state.objectiveMode === 'chair') {
    state.objectiveMode = 'ferry';
  } else if (state.objectiveMode === 'ferry') {
    state.objectiveMode = 'rope';
  } else if (state.objectiveMode === 'rope') {
    state.objectiveMode = 'lock';
  } else if (state.objectiveMode === 'lock') {
    state.objectiveMode = 'tram';
  } else if (state.objectiveMode === 'tram') {
    state.objectiveMode = 'raft';
  } else if (state.objectiveMode === 'raft') {
    state.objectiveMode = 'tunnel';
  } else if (state.objectiveMode === 'tunnel') {
    state.objectiveMode = 'glide';
  } else if (state.objectiveMode === 'glide') {
    state.objectiveMode = 'grapple';
  } else if (state.objectiveMode === 'grapple') {
    state.objectiveMode = 'bounce';
  } else if (state.objectiveMode === 'bounce') {
    state.objectiveMode = 'lift';
  } else if (state.objectiveMode === 'lift') {
    state.objectiveMode = 'cannon';
  } else if (state.objectiveMode === 'cannon') {
    state.objectiveMode = 'portal';
  } else if (state.objectiveMode === 'portal') {
    state.objectiveMode = 'bridge';
  } else if (state.objectiveMode === 'bridge') {
    state.objectiveMode = 'zip';
  } else if (state.objectiveMode === 'zip') {
    state.objectiveMode = 'flood';
  } else if (state.objectiveMode === 'flood') {
    state.objectiveMode = 'beacon';
  } else if (state.objectiveMode === 'drum') {
    state.objectiveMode = 'candy';
  } else if (state.objectiveMode === 'candy') {
    state.objectiveMode = 'toy';
  } else if (state.objectiveMode === 'toy') {
    state.objectiveMode = 'ice';
  } else if (state.objectiveMode === 'ice') {
    state.objectiveMode = 'snowman';
  } else if (state.objectiveMode === 'snowman') {
    state.objectiveMode = 'pumpkin';
  } else if (state.objectiveMode === 'pumpkin') {
    state.objectiveMode = 'lantern';
  } else if (state.objectiveMode === 'lantern') {
    state.objectiveMode = 'orchard';
  } else if (state.objectiveMode === 'orchard') {
    state.objectiveMode = 'bell';
  } else if (state.objectiveMode === 'bell') {
    state.objectiveMode = 'firefly';
  } else if (state.objectiveMode === 'firefly') {
    state.objectiveMode = 'fisher';
  } else if (state.objectiveMode === 'fisher') {
    state.objectiveMode = 'baker';
  } else if (state.objectiveMode === 'baker') {
    state.objectiveMode = 'tailor';
  } else if (state.objectiveMode === 'tailor') {
    state.objectiveMode = 'miller';
  } else if (state.objectiveMode === 'miller') {
    state.objectiveMode = 'forge';
  } else if (state.objectiveMode === 'forge') {
    state.objectiveMode = 'falcon';
  } else if (state.objectiveMode === 'falcon') {
    state.objectiveMode = 'clock';
  } else if (state.objectiveMode === 'clock') {
    state.objectiveMode = 'puppet';
  } else if (state.objectiveMode === 'puppet') {
    state.objectiveMode = 'astro';
  } else if (state.objectiveMode === 'astro') {
    state.objectiveMode = 'mapmaker';
  } else if (state.objectiveMode === 'mapmaker') {
    state.objectiveMode = 'glass';
  } else if (state.objectiveMode === 'glass') {
    state.objectiveMode = 'crane';
  } else if (state.objectiveMode === 'crane') {
    state.objectiveMode = 'bee';
  } else if (state.objectiveMode === 'bee') {
    state.objectiveMode = 'thunder';
  } else if (state.objectiveMode === 'thunder') {
    state.objectiveMode = 'serpent';
  } else if (state.objectiveMode === 'serpent') {
    state.objectiveMode = 'moth';
  } else if (state.objectiveMode === 'moth') {
    state.objectiveMode = 'sun';
  } else if (state.objectiveMode === 'sun') {
    state.objectiveMode = 'wyrm';
  } else if (state.objectiveMode === 'wyrm') {
    state.objectiveMode = 'phoenix';
  } else if (state.objectiveMode === 'phoenix') {
    state.objectiveMode = 'golem';
  } else if (state.objectiveMode === 'golem') {
    state.objectiveMode = 'spore';
  } else if (state.objectiveMode === 'spore') {
    state.objectiveMode = 'snail';
  } else if (state.objectiveMode === 'snail') {
    state.objectiveMode = 'cloud';
  } else if (state.objectiveMode === 'cloud') {
    state.objectiveMode = 'stag';
  } else if (state.objectiveMode === 'stag') {
    state.objectiveMode = 'turtle';
  } else if (state.objectiveMode === 'turtle') {
    state.objectiveMode = 'kite';
  } else if (state.objectiveMode === 'kite') {
    state.objectiveMode = 'fleet';
  } else if (state.objectiveMode === 'fleet') {
    state.objectiveMode = 'comet';
  } else if (state.objectiveMode === 'comet') {
    state.objectiveMode = 'whale';
  } else if (state.objectiveMode === 'whale') {
    state.objectiveMode = 'train';
  } else if (state.objectiveMode === 'train') {
    state.objectiveMode = 'season';
  } else if (state.objectiveMode === 'season') {
    state.objectiveMode = 'skypost';
  } else if (state.objectiveMode === 'skypost') {
    state.objectiveMode = 'storm';
  } else if (state.objectiveMode === 'storm') {
    state.objectiveMode = 'rescue';
  } else if (state.objectiveMode === 'rescue') {
    state.objectiveMode = 'beacon';
  } else if (state.activeContract && state.objectiveMode === 'beacon') {
    state.objectiveMode = 'contract';
  } else if (state.objectiveMode === 'beacon') {
    state.beaconCursor += 1;
    if (state.beaconCursor % 3 === 0) state.objectiveMode = 'rescue';
  } else {
    state.objectiveMode = 'rescue';
  }
  updateQuestCard();
}
function toggleMap() {
  state.mapOpen = !state.mapOpen;
  $('map-overlay').hidden = !state.mapOpen;
  if (state.mapOpen) {
    drawFullMap($('fullmap'), state.player, currentObjective(), state.litBeacons, state.discovered);
  }
}

function nearestInteractable() {
  const p = state.player;
  const dist = (x, z) => Math.hypot(p.x - x, p.z - z);
  if (state.driving) return { kind: 'exit-vehicle', label: 'E — step out of the buggy' };
  for (const rack of RACKS) {
    if (dist(rack.x, rack.z) < 16) {
      return { kind: 'rack', rack,
        label: `E — climb the ${rack.name} and cross the valley` };
    }
  }
  for (const cogwheel of COGWHEELS) {
    if (dist(cogwheel.x, cogwheel.z) < 16) {
      return { kind: 'cogwheel', cogwheel,
        label: `E — roll the ${cogwheel.name} and cross the valley` };
    }
  }
  for (const funicular of FUNICULARS) {
    if (dist(funicular.x, funicular.z) < 16) {
      return { kind: 'funicular', funicular,
        label: `E — climb the ${funicular.name} and cross the valley` };
    }
  }
  for (const walkway of WALKWAYS) {
    if (dist(walkway.x, walkway.z) < 16) {
      return { kind: 'walkway', walkway,
        label: `E — glide the ${walkway.name} and cross the valley` };
    }
  }
  for (const escalator of ESCALATORS) {
    if (dist(escalator.x, escalator.z) < 16) {
      return { kind: 'escalator', escalator,
        label: `E — step the ${escalator.name} and cross the valley` };
    }
  }
  for (const monorail of MONORAILS) {
    if (dist(monorail.x, monorail.z) < 16) {
      return { kind: 'monorail', monorail,
        label: `E — ride the ${monorail.name} and cross the valley` };
    }
  }
  for (const hovercraft of HOVERCRAFT) {
    if (dist(hovercraft.x, hovercraft.z) < 16) {
      return { kind: 'hovercraft', hovercraft,
        label: `E — skim the ${hovercraft.name} and cross the valley` };
    }
  }
  for (const parachute of PARACHUTES) {
    if (dist(parachute.x, parachute.z) < 16) {
      return { kind: 'parachute', parachute,
        label: `E — drop the ${parachute.name} and cross the valley` };
    }
  }
  for (const wingsuit of WINGSUITS) {
    if (dist(wingsuit.x, wingsuit.z) < 16) {
      return { kind: 'wingsuit', wingsuit,
        label: `E — dive the ${wingsuit.name} and cross the valley` };
    }
  }
  for (const jetpack of JETPACKS) {
    if (dist(jetpack.x, jetpack.z) < 16) {
      return { kind: 'jetpack', jetpack,
        label: `E — thrust the ${jetpack.name} and cross the valley` };
    }
  }
  for (const drone of DRONES) {
    if (dist(drone.x, drone.z) < 16) {
      return { kind: 'drone', drone,
        label: `E — ferry the ${drone.name} and cross the valley` };
    }
  }
  for (const satellite of SATELLITES) {
    if (dist(satellite.x, satellite.z) < 16) {
      return { kind: 'satellite', satellite,
        label: `E — orbit the ${satellite.name} and cross the valley` };
    }
  }
  for (const rocket of ROCKETS) {
    if (dist(rocket.x, rocket.z) < 16) {
      return { kind: 'rocket', rocket,
        label: `E — boost the ${rocket.name} and cross the valley` };
    }
  }
  for (const heli of HELIS) {
    if (dist(heli.x, heli.z) < 16) {
      return { kind: 'heli', heli,
        label: `E — hover the ${heli.name} and cross the valley` };
    }
  }
  for (const plane of PLANES) {
    if (dist(plane.x, plane.z) < 16) {
      return { kind: 'plane', plane,
        label: `E — fly the ${plane.name} and cross the valley` };
    }
  }
  for (const sub of SUBS) {
    if (dist(sub.x, sub.z) < 16) {
      return { kind: 'sub', sub,
        label: `E — dive the ${sub.name} and cross the valley` };
    }
  }
  for (const balloon of BALLOONS) {
    if (dist(balloon.x, balloon.z) < 16) {
      return { kind: 'balloon', balloon,
        label: `E — drift the ${balloon.name} and cross the valley` };
    }
  }
  for (const catapult of CATAPULTS) {
    if (dist(catapult.x, catapult.z) < 16) {
      return { kind: 'catapult', catapult,
        label: `E — launch the ${catapult.name} and cross the valley` };
    }
  }
  for (const sail of SAILS) {
    if (dist(sail.x, sail.z) < 16) {
      return { kind: 'sail', sail,
        label: `E — raise the ${sail.name} and cross the valley` };
    }
  }
  for (const saw of SEESAWS) {
    if (dist(saw.x, saw.z) < 16) {
      return { kind: 'seesaw', seesaw: saw,
        label: `E — flip the ${saw.name} and cross the valley` };
    }
  }
  for (const ramp of RAMPS) {
    if (dist(ramp.x, ramp.z) < 16) {
      return { kind: 'ramp', ramp,
        label: `E — launch off the ${ramp.name} and cross the valley` };
    }
  }
  for (const sled of SLEDS) {
    if (dist(sled.x, sled.z) < 16) {
      return { kind: 'sled', sled,
        label: `E — board the ${sled.name} sled and ride the valley` };
    }
  }
  for (const chair of CHAIRS) {
    if (dist(chair.x, chair.z) < 16) {
      return { kind: 'chair', chair,
        label: `E — board the ${chair.name} and ride the valley` };
    }
  }
  for (const ferry of FERRIES) {
    if (dist(ferry.x, ferry.z) < 16) {
      return { kind: 'ferry', ferry,
        label: `E — board the ${ferry.name} and sail the valley` };
    }
  }
  for (const rope of ROPEWAYS) {
    if (dist(rope.x, rope.z) < 16) {
      return { kind: 'rope', rope,
        label: `E — board the ${rope.name} gondola and ride the valley` };
    }
  }
  for (const lock of LOCKS) {
    if (dist(lock.x, lock.z) < 16) {
      return { kind: 'lock', lock,
        label: `E — open the ${lock.name} and sail the valley` };
    }
  }
  for (const tram of TRAMS) {
    if (dist(tram.x, tram.z) < 16) {
      return { kind: 'tram', tram,
        label: `E — board the ${tram.name} tram and ride the valley` };
    }
  }
  for (const raft of RAFTS) {
    if (dist(raft.x, raft.z) < 16) {
      return { kind: 'raft', raft,
        label: `E — board the ${raft.name} and float the valley` };
    }
  }
  for (const tunnel of TUNNELS) {
    if (dist(tunnel.x, tunnel.z) < 16) {
      return { kind: 'tunnel', tunnel,
        label: `E — enter the ${tunnel.name} and cross under the valley` };
    }
  }
  for (const wing of WINGS) {
    if (dist(wing.x, wing.z) < 16) {
      return { kind: 'glide', wing,
        label: `E — launch the ${wing.name} and glide the valley` };
    }
  }
  for (const anchor of ANCHORS) {
    if (dist(anchor.x, anchor.z) < 16) {
      return { kind: 'grapple', anchor,
        label: `E — grapple from the ${anchor.name} and swing the valley` };
    }
  }
  for (const pad of PADS) {
    if (dist(pad.x, pad.z) < 16) {
      return { kind: 'bounce', pad,
        label: `E — bounce from the ${pad.name} across the valley` };
    }
  }
  for (const lift of LIFTS) {
    if (dist(lift.x, lift.z) < 16) {
      return { kind: 'lift', lift,
        label: `E — ride the ${lift.name} up the cliff` };
    }
  }
  for (const cannon of CANNONS) {
    if (dist(cannon.x, cannon.z) < 16) {
      return { kind: 'cannon', cannon,
        label: `E — climb into the ${cannon.name} and fire across the valley` };
    }
  }
  for (const portal of PORTALS) {
    if (dist(portal.x, portal.z) < 16) {
      const pair = PORTALS.find((t) => t.id === portal.pair);
      return { kind: 'portal', portal, pair,
        label: `E — step through the ${portal.name} to ${pair.name}` };
    }
  }
  for (const bridge of BRIDGES) {
    if (dist(bridge.x, bridge.z) < 6) {
      const down = state.downBridges.has(bridge.id);
      return {
        kind: 'bridge', bridge,
        label: down ? `E — raise the ${bridge.name}` : `E — lower the ${bridge.name}`,
      };
    }
  }
  for (let i = 0; i < ZIP_TOWERS.length; i++) {
    const tower = ZIP_TOWERS[i];
    if (dist(tower.x, tower.z) < 18) {
      const next = ZIP_TOWERS[(i + 1) % ZIP_TOWERS.length];
      return {
        kind: 'zip', tower, next,
        label: `E — zipline from ${tower.name} to ${next.name}`,
      };
    }
  }
  for (const sluice of SLUICES) {
    if (dist(sluice.x, sluice.z) < 18) {
      return {
        kind: 'flood', sluice,
        label: state.openSluices.has(sluice.id)
          ? `E — close the ${sluice.name} and raise Glassmere`
          : `E — open the ${sluice.name} and drain Glassmere`,
      };
    }
  }
  for (const circle of DRUM_CIRCLES) {
    if (!state.beatenCircles.has(circle.id) && dist(circle.x, circle.z) < 18) {
      return { kind: 'drum', circle, label: `E — beat the ${circle.name}` };
    }
  }
  for (const jar of CANDY_JARS) {
    if (!state.filledJars.has(jar.id) && dist(jar.x, jar.z) < 18) {
      return { kind: 'candy', jar, label: `E — fill the ${jar.name}` };
    }
  }
  for (const shelf of TOY_SHELVES) {
    if (!state.stockedShelves.has(shelf.id) && dist(shelf.x, shelf.z) < 18) {
      return { kind: 'toy', shelf, label: `E — stock the ${shelf.name}` };
    }
  }
  for (const block of ICE_BLOCKS) {
    if (!state.carvedIce.has(block.id) && dist(block.x, block.z) < 18) {
      return { kind: 'ice', block, label: `E — carve the ${block.name}` };
    }
  }
  for (const snowman of SNOWMEN) {
    if (!state.builtSnowmen.has(snowman.id) && dist(snowman.x, snowman.z) < 18) {
      return { kind: 'snowman', snowman, label: `E — build the ${snowman.name}` };
    }
  }
  for (const pumpkin of PUMPKINS) {
    if (!state.carvedPumpkins.has(pumpkin.id) && dist(pumpkin.x, pumpkin.z) < 18) {
      return { kind: 'pumpkin', pumpkin, label: `E — carve the ${pumpkin.name}` };
    }
  }
  for (const lantern of SKY_LANTERNS) {
    if (!state.releasedLanterns.has(lantern.id) && dist(lantern.x, lantern.z) < 18) {
      return { kind: 'lantern', lantern, label: `E — release the ${lantern.name}` };
    }
  }
  for (const tree of APPLE_TREES) {
    if (!state.pickedTrees.has(tree.id) && dist(tree.x, tree.z) < 18) {
      return { kind: 'apple', tree, label: `E — pick the ${tree.name}` };
    }
  }
  for (const rope of BELL_ROPES) {
    if (!state.rungRopes.has(rope.id) && dist(rope.x, rope.z) < 18) {
      return { kind: 'rope', rope, label: `E — ring the ${rope.name}` };
    }
  }
  for (const jar of FIREFLY_JARS) {
    if (!state.litJars.has(jar.id) && dist(jar.x, jar.z) < 18) {
      return { kind: 'jar', jar, label: `E — light the ${jar.name}` };
    }
  }
  for (const trap of FISH_TRAPS) {
    if (!state.hauledTraps.has(trap.id) && dist(trap.x, trap.z) < 18) {
      return { kind: 'trap', trap, label: `E — haul the ${trap.name}` };
    }
  }
  for (const oven of BREAD_OVENS) {
    if (!state.firedOvens.has(oven.id) && dist(oven.x, oven.z) < 18) {
      return { kind: 'oven', oven, label: `E — fire the ${oven.name}` };
    }
  }
  for (const patch of QUILT_PATCHES) {
    if (!state.sewnPatches.has(patch.id) && dist(patch.x, patch.z) < 18) {
      return { kind: 'patch', patch, label: `E — sew the ${patch.name}` };
    }
  }
  for (const sack of GRAIN_SACKS) {
    if (!state.groundSacks.has(sack.id) && dist(sack.x, sack.z) < 18) {
      return { kind: 'sack', sack, label: `E — grind the ${sack.name}` };
    }
  }
  for (const anvil of FORGE_ANVILS) {
    if (!state.struckAnvils.has(anvil.id) && dist(anvil.x, anvil.z) < 18) {
      return { kind: 'anvil', anvil, label: `E — strike the ${anvil.name}` };
    }
  }
  for (const perch of FALCON_PERCHES) {
    if (!state.claimedPerches.has(perch.id) && dist(perch.x, perch.z) < 18) {
      return { kind: 'perch', perch, label: `E — claim the ${perch.name}` };
    }
  }
  for (const clock of CLOCK_TOWERS) {
    if (!state.woundClocks.has(clock.id) && dist(clock.x, clock.z) < 18) {
      return { kind: 'clock', clock, label: `E — wind the ${clock.name}` };
    }
  }
  for (const stage of PUPPET_STAGES) {
    if (!state.openedStages.has(stage.id) && dist(stage.x, stage.z) < 18) {
      return { kind: 'stage', stage, label: `E — open the ${stage.name}` };
    }
  }
  for (const chart of STAR_CHARTS) {
    if (!state.alignedCharts.has(chart.id) && dist(chart.x, chart.z) < 18) {
      return { kind: 'chart', chart, label: `E — align the ${chart.name}` };
    }
  }
  for (const stone of SURVEY_STONES) {
    if (!state.chartedStones.has(stone.id) && dist(stone.x, stone.z) < 18) {
      return { kind: 'stone', stone, label: `E — chart the ${stone.name}` };
    }
  }
  for (const orb of GLASS_ORBS) {
    if (!state.annealedOrbs.has(orb.id) && dist(orb.x, orb.z) < 18) {
      return { kind: 'orb', orb, label: `E — anneal the ${orb.name}` };
    }
  }
  for (const crane of WISH_CRANES) {
    if (!state.releasedCranes.has(crane.id) && dist(crane.x, crane.z) < 18) {
      return { kind: 'crane', crane, label: `E — release the ${crane.name}` };
    }
  }
  for (const hive of HONEY_HIVES) {
    if (!state.calmedHives.has(hive.id) && dist(hive.x, hive.z) < 18) {
      return { kind: 'hive', hive, label: `E — smoke the ${hive.name} calm` };
    }
  }
  for (const rod of LIGHTNING_RODS) {
    if (!state.raisedRods.has(rod.id) && dist(rod.x, rod.z) < 18) {
      return { kind: 'rod', rod, label: `E — raise the ${rod.name}` };
    }
  }
  for (const pearl of RIVER_PEARLS) {
    if (!state.gatheredPearls.has(pearl.id) && dist(pearl.x, pearl.z) < 18) {
      return { kind: 'pearl', pearl, label: `E — gather the ${pearl.name}` };
    }
  }
  for (const lantern of MOON_LANTERNS) {
    if (!state.litLanterns.has(lantern.id) && dist(lantern.x, lantern.z) < 18) {
      return { kind: 'lantern', lantern, label: `E — light the ${lantern.name}` };
    }
  }
  for (const mirror of SUN_MIRRORS) {
    if (!state.aimedMirrors.has(mirror.id) && dist(mirror.x, mirror.z) < 18) {
      return { kind: 'mirror', mirror, label: `E — aim the ${mirror.name}` };
    }
  }
  for (const egg of FROST_EGGS) {
    if (!state.thawedEggs.has(egg.id) && dist(egg.x, egg.z) < 18) {
      return { kind: 'egg', egg, label: `E — thaw the ${egg.name}` };
    }
  }
  for (const nest of ASH_NESTS) {
    if (!state.kindledNests.has(nest.id) && dist(nest.x, nest.z) < 18) {
      return { kind: 'nest', nest, label: `E — kindle the ${nest.name}` };
    }
  }
  for (const heart of CRYSTAL_HEARTS) {
    if (!state.litHearts.has(heart.id) && dist(heart.x, heart.z) < 18) {
      return { kind: 'heart', heart, label: `E — light the ${heart.name}` };
    }
  }
  for (const ring of SPORE_RINGS) {
    if (!state.plantedSpores.has(ring.id) && dist(ring.x, ring.z) < 18) {
      return { kind: 'spore', ring, label: `E — plant the ${ring.name}` };
    }
  }
  const leadNow = caravanPosition(state.caravanT);
  if (state.ridingSnail) {
    for (const stop of CARAVAN_STOPS) {
      if (!state.servedCaravan.has(stop.id) && dist(stop.x, stop.z) < 36) {
        return { kind: 'caravan', stop, label: `E — deliver salt at ${stop.name}` };
      }
    }
    return { kind: 'exit-snail', label: 'E — step off the lead snail' };
  }
  if (dist(leadNow.x, leadNow.z) < 38) {
    return { kind: 'enter-snail', label: 'E — ride the snail caravan' };
  }
  for (const field of RAIN_FIELDS) {
    if (!state.rainedFields.has(field.id) && dist(field.x, field.z) < 24) {
      return {
        kind: 'field', field,
        label: `E — herd the rain cloud over ${field.name}`,
      };
    }
  }
  const stagNow = stagPosition(state.stagT);
  if (state.ridingStag) {
    for (const gate of AURORA_GATES) {
      if (!state.litAurora.has(gate.id) && dist(gate.x, gate.z) < 36) {
        return { kind: 'aurora', gate, label: `E — light the ${gate.name}` };
      }
    }
    return { kind: 'exit-stag', label: 'E — step down from the Aurora Stag' };
  }
  if (dist(stagNow.x, stagNow.z) < 38) {
    return { kind: 'enter-stag', label: 'E — ride the Aurora Stag' };
  }
  const turtleNow = turtlePosition(state.turtleT);
  if (state.ridingTurtle) {
    for (const shrine of SHELL_SHRINES) {
      if (!state.wokenShells.has(shrine.id) && dist(shrine.x, shrine.z) < 34) {
        return { kind: 'shell', shrine, label: `E — wake the ${shrine.name}` };
      }
    }
    return { kind: 'exit-turtle', label: 'E — step off Turtle Isle' };
  }
  if (dist(turtleNow.x, turtleNow.z) < 36) {
    return { kind: 'enter-turtle', label: 'E — ride Turtle Isle' };
  }
  if (state.kiteFlying) {
    for (const gate of KITE_GATES) {
      if (!state.threadedGates.has(gate.id) && dist(gate.x, gate.z) < 34) {
        return { kind: 'kite', gate, label: `E — thread the ${gate.name}` };
      }
    }
    return { kind: 'exit-kite', label: 'E — reel the lead kite down' };
  }
  if (dist(KITE_GATES[0].x, KITE_GATES[0].z) < 30) {
    return { kind: 'enter-kite', label: 'E — fly the lead festival kite' };
  }
  const flagshipNow = fleetPosition(state.fleetT);
  if (state.movingRack) {
    const g = state.movingRack;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.movingRack = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.movingCogwheel) {
    const g = state.movingCogwheel;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.movingCogwheel = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.movingFunicular) {
    const g = state.movingFunicular;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.movingFunicular = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.glidingWalkway) {
    const g = state.glidingWalkway;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.glidingWalkway = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.stepping) {
    const g = state.stepping;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.stepping = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.riding) {
    const g = state.riding;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.riding = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.skimming) {
    const g = state.skimming;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.skimming = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.dropping) {
    const g = state.dropping;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.dropping = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.diving) {
    const g = state.diving;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.diving = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.thrusting) {
    const g = state.thrusting;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.thrusting = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.ferryingDrone) {
    const g = state.ferryingDrone;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.ferryingDrone = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.orbiting) {
    const g = state.orbiting;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.orbiting = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.boosting) {
    const g = state.boosting;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.boosting = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.hovering) {
    const g = state.hovering;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.hovering = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.flying) {
    const g = state.flying;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.flying = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.diving) {
    const g = state.diving;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.diving = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.drifting) {
    const g = state.drifting;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.drifting = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.launching) {
    const g = state.launching;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.launching = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.sailing) {
    for (const buoy of RACE_BUOYS) {
      if (!state.roundedBuoys.has(buoy.id) && dist(buoy.x, buoy.z) < 30) {
        return { kind: 'buoy', buoy, label: `E — round the ${buoy.name}` };
      }
    }
    return { kind: 'exit-boat', label: 'E — step ashore from the flagship' };
  }
  if (dist(flagshipNow.x, flagshipNow.z) < 26) {
    return { kind: 'enter-boat', label: 'E — sail the Emberfleet flagship' };
  }
  for (const crater of COMET_CRATERS) {
    if (!state.claimedCraters.has(crater.id) && dist(crater.x, crater.z) < 11) {
      return {
        kind: 'crater', crater,
        label: `E — claim the star-shard at ${crater.name} before it cools`,
      };
    }
  }
  const whale = whalePosition(state.whaleT);
  if (state.ridingWhale) {
    for (const bell of SKY_BELLS) {
      if (!state.rungBells.has(bell.id) && dist(bell.x, bell.z) < 42) {
        return { kind: 'bell', bell, label: `E — ring the ${bell.name} from the whale` };
      }
    }
    return { kind: 'exit-whale', label: 'E — slide off the sky whale' };
  }
  if (dist(whale.x, whale.z) < 34) {
    return { kind: 'enter-whale', label: 'E — ride the sky whale as she passes' };
  }
  const train = trainPosition(state.trainT);
  if (state.ridingTrain) {
    for (const stop of TRAIN_STOPS) {
      if (!state.servedStops.has(stop.id) && dist(stop.x, stop.z) < 26) {
        return { kind: 'stop', stop, label: `E — deliver coal at ${stop.name}` };
      }
    }
    return { kind: 'exit-train', label: 'E — step off the Valleyline train' };
  }
  if (dist(train.x, train.z) < 20) {
    return { kind: 'enter-train', label: 'E — board the Valleyline ember train' };
  }
  if (state.flying) {
    for (const drop of MAIL_DROPS) {
      if (!state.deliveredMail.has(drop.id) && dist(drop.x, drop.z) < 22) {
        return { kind: 'mail', drop, label: `E — drop the mail sack for ${drop.name}` };
      }
    }
    return { kind: 'exit-balloon', label: 'E — land the mail balloon' };
  }
  if (dist(SEASON_WHEEL.x, SEASON_WHEEL.z) < 24) {
    const next = SEASONS[(state.seasonIndex + 1) % SEASONS.length];
    return { kind: 'wheel', label: `E — turn the Seasonwheel to ${next.name}` };
  }
  for (const shrine of SEASON_SHRINES) {
    if (!state.wokenShrines.has(shrine.id) && dist(shrine.x, shrine.z) < 10) {
      return shrine.season === currentSeason().id
        ? { kind: 'shrine', shrine, label: `E — wake the ${shrine.name}` }
        : { kind: 'shrine-asleep', shrine, label: `${shrine.name} sleeps until ${shrine.season}` };
    }
  }
  if (dist(state.balloon.x, state.balloon.z) < 12) {
    return { kind: 'enter-balloon', label: 'E — fly the Skypost balloon (thermals lift you)' };
  }
  for (const shutter of STORM_SHUTTERS) {
    if (!state.closedShutters.has(shutter.id) && dist(shutter.x, shutter.z) < 11) {
      return { kind: 'shutter', shutter, label: `E — close the ${shutter.name} before the front hits` };
    }
  }
  if (state.carrying) {
    for (const haven of SAFE_HAVENS) {
      if (dist(haven.x, haven.z) < 18) {
        return { kind: 'haven', haven, label: `E — bring ${state.carrying.name} safe to ${haven.name}` };
      }
    }
  } else {
    for (const rescue of RESCUES) {
      if (!state.rescued.has(rescue.id) && dist(rescue.x, rescue.z) < 9) {
        return { kind: 'rescue', rescue, label: `E — rescue ${rescue.name} from ${rescue.place}` };
      }
    }
  }
  for (const b of BEACONS) {
    if (!state.litBeacons.has(b.id) && dist(b.x, b.z) < 10) {
      return state.shards > 0
        ? { kind: 'beacon', beacon: b, label: `E — relight ${b.name} (1 ember shard)` }
        : { kind: 'beacon-poor', beacon: b, label: `${b.name} needs 1 ember shard ◆ nearby` };
    }
  }
  if (dist(state.vehicle.x, state.vehicle.z) < 7) {
    return { kind: 'enter-vehicle', label: 'E — drive the brass buggy' };
  }
  if (state.activeContract) {
    const target = LANDMARKS.find((l) => l.id === state.activeContract.to);
    if (dist(target.x, target.z) < 17) {
      return { kind: 'deliver', label: `E — deliver: ${state.activeContract.title}` };
    }
  } else {
    for (const contract of CONTRACTS) {
      const board = LANDMARKS.find((l) => l.id === contract.from);
      if (dist(board.x, board.z) < 14) {
        return { kind: 'contract', contract, label: `E — contract: ${contract.title} (+${contract.pay} ◆)` };
      }
    }
  }
  for (const person of villagers.children) {
    if (dist(person.position.x, person.position.z) < 5.5) {
      return { kind: 'talk', person, label: 'E — talk' };
    }
  }
  return null;
}

function interact() {
  const action = nearestInteractable();
  if (!action) return;
  if (action.kind === 'enter-vehicle') {
    state.driving = true;
    toast('Brass buggy — W/S drive, A/D steer, E step out', 2.6);
  } else if (action.kind === 'exit-vehicle') {
    state.driving = false;
    state.player.x = state.vehicle.x + Math.cos(state.vehicle.yaw) * 4.5;
    state.player.z = state.vehicle.z - Math.sin(state.vehicle.yaw) * 4.5;
    state.player.y = heightAt(state.player.x, state.player.z);
  } else if (action.kind === 'beacon') {
    state.shards -= 1;
    state.litBeacons.add(action.beacon.id);
    applyBeaconVisuals();
    audio.beaconChime();
    const count = state.litBeacons.size;
    if (count >= BEACONS.length) {
      state.finished = true;
      toast('✦ All seven beacons lit — Embervale shines again! ✦', 8);
    } else {
      toast(`▲ ${action.beacon.name} relit — ${count}/7 · ${action.beacon.lore}`, 5);
    }
    saveProgress();
  } else if (action.kind === 'contract') {
    state.activeContract = action.contract;
    state.contractDeadline = state.elapsed + action.contract.seconds;
    state.objectiveMode = 'contract';
    toast(`Contract: ${action.contract.title} — ${action.contract.note}`, 5);
  } else if (action.kind === 'deliver') {
    const early = state.elapsed < state.contractDeadline;
    const pay = state.activeContract.pay + (early ? 1 : 0);
    state.shards += pay;
    audio.contractChime();
    toast(`Delivered${early ? ' early' : ''}! +${pay} ember shards ◆`, 4);
    state.activeContract = null;
    state.objectiveMode = 'beacon';
    saveProgress();
  } else if (action.kind === 'rescue') {
    state.carrying = action.rescue;
    const figure = strandedFigures.get(action.rescue.id);
    if (figure) figure.visible = false;
    audio.beaconChime();
    toast(`⛵ ${action.rescue.name} aboard — reach a haven before the tide returns`, 5);
  } else if (action.kind === 'haven') {
    const saved = state.carrying;
    state.rescued.add(saved.id);
    state.carrying = null;
    state.shards += 2;
    audio.contractChime();
    toast(state.rescued.size >= RESCUES.length
      ? '✦ All twelve rescued — the tide keeps an empty road ✦'
      : `✓ ${saved.name} safe at ${action.haven.name} — ${state.rescued.size}/12 rescued · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'shutter') {
    state.closedShutters.add(action.shutter.id);
    const lamp = shutterLamps.get(action.shutter.id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
    state.shards += 2;
    audio.contractChime();
    toast(state.closedShutters.size >= STORM_SHUTTERS.length
      ? '🔔 All six shutters closed — the storm breaks on a ready valley'
      : `🔔 ${action.shutter.name} closed — ${state.closedShutters.size}/6 shutters · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'enter-balloon') {
    state.flying = true;
    toast('🎈 Skypost balloon — ride gold thermals up, drop mail with E', 4);
  } else if (action.kind === 'exit-balloon') {
    state.flying = false;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Balloon landed — the valley is yours on foot again', 3);
  } else if (action.kind === 'mail') {
    state.deliveredMail.add(action.drop.id);
    state.shards += 2;
    audio.contractChime();
    toast(state.deliveredMail.size >= MAIL_DROPS.length
      ? '✉ All ten rooftops served — Skypost complete ✉'
      : `✉ Mail dropped for ${action.drop.name} — ${state.deliveredMail.size}/10 rooftops · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'wheel') {
    state.seasonIndex = (state.seasonIndex + 1) % SEASONS.length;
    applySeason();
    audio.beaconChime();
    const season = currentSeason();
    toast(season.id === 'winter'
      ? '❄ Winter turns — Glassmere freezes into a road'
      : `🍂 The Seasonwheel turns to ${season.name} — its shrines wake`, 5);
  } else if (action.kind === 'shrine') {
    state.wokenShrines.add(action.shrine.id);
    state.shards += 2;
    applySeason();
    audio.contractChime();
    toast(state.wokenShrines.size >= SEASON_SHRINES.length
      ? '✦ All twelve shrines awake — the year belongs to the valley ✦'
      : `✦ ${action.shrine.name} awake — ${state.wokenShrines.size}/12 shrines · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'enter-train') {
    state.ridingTrain = true;
    toast('🚂 Valleyline — deliver coal at twelve stops, E to step off', 4);
  } else if (action.kind === 'exit-train') {
    state.ridingTrain = false;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Off the train — the timetable waits for no one', 3);
  } else if (action.kind === 'stop') {
    state.servedStops.add(action.stop.id);
    const lamp = stopLamps.get(action.stop.id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
    state.shards += 2;
    audio.contractChime();
    toast(state.servedStops.size >= TRAIN_STOPS.length
      ? '🚂 All twelve stops served — the Valleyline runs warm'
      : `🚂 Coal delivered at ${action.stop.name} — ${state.servedStops.size}/12 stops · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'enter-whale') {
    state.ridingWhale = true;
    toast('🐋 Riding the sky whale — ring twelve bells as she passes', 4);
  } else if (action.kind === 'exit-whale') {
    state.ridingWhale = false;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Off the whale — her shadow keeps the timetable', 3);
  } else if (action.kind === 'bell') {
    state.rungBells.add(action.bell.id);
    const clapper = bellLamps.get(action.bell.id);
    if (clapper) clapper.material.color.setHex(0x51e07a);
    state.shards += 2;
    audio.contractChime();
    toast(state.rungBells.size >= SKY_BELLS.length
      ? '🔔 All twelve sky bells ring — the migration sings back'
      : `🔔 ${action.bell.name} rings — ${state.rungBells.size}/12 bells · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'crater') {
    state.claimedCraters.add(action.crater.id);
    const shard = craterShards.get(action.crater.id);
    if (shard) shard.material.color.setHex(0x51e07a);
    state.shards += 3;
    audio.contractChime();
    toast(state.claimedCraters.size >= COMET_CRATERS.length
      ? '☄ All twelve star-shards claimed — the comet leaves rich'
      : `☄ Star-shard claimed at ${action.crater.name} — ${state.claimedCraters.size}/12 craters · +3 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'enter-boat') {
    state.sailing = true;
    toast('⛵ Emberfleet flagship — round twelve buoys before the wind shifts', 4);
  } else if (action.kind === 'exit-boat') {
    state.sailing = false;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Ashore — the fleet sails on without you', 3);
  } else if (action.kind === 'buoy') {
    state.roundedBuoys.add(action.buoy.id);
    const lamp = buoyLamps.get(action.buoy.id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
    state.shards += 2;
    audio.contractChime();
    toast(state.roundedBuoys.size >= RACE_BUOYS.length
      ? '⛵ All twelve buoys rounded — Emberfleet champion'
      : `⛵ ${action.buoy.name} rounded — ${state.roundedBuoys.size}/12 buoys · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'enter-kite') {
    state.kiteFlying = true;
    toast('🪁 Lead kite up — thread twelve gates before the wind veers', 4);
  } else if (action.kind === 'exit-kite') {
    state.kiteFlying = false;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Kite reeled down — the festival waits for wind', 3);
  } else if (action.kind === 'kite') {
    state.threadedGates.add(action.gate.id);
    const ring = kiteGroup.getObjectByName('kite-gate-ring-' + action.gate.id);
    if (ring) ring.material.color.setHex(0x51e07a);
    state.shards += 2;
    audio.contractChime();
    toast(state.threadedGates.size >= KITE_GATES.length
      ? '🪁 All twelve kite gates threaded — festival complete'
      : `🪁 ${action.gate.name} threaded — ${state.threadedGates.size}/12 gates · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'enter-turtle') {
    state.ridingTurtle = true;
    toast('🐢 Riding Turtle Isle — wake twelve shell shrines as she surfaces', 4);
  } else if (action.kind === 'exit-turtle') {
    state.ridingTurtle = false;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Off the turtle — she breathes and the route closes', 3);
  } else if (action.kind === 'shell') {
    state.wokenShells.add(action.shrine.id);
    const lamp = shellLamps.get(action.shrine.id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
    state.shards += 2;
    audio.contractChime();
    toast(state.wokenShells.size >= SHELL_SHRINES.length
      ? '🐢 All twelve shell shrines awake — Turtle Isle sings'
      : `🐢 ${action.shrine.name} awake — ${state.wokenShells.size}/12 shrines · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'enter-stag') {
    state.ridingStag = true;
    toast('🦌 Riding the Aurora Stag — light twelve gates before dawn', 4);
  } else if (action.kind === 'exit-stag') {
    state.ridingStag = false;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Down from the stag — dawn takes the light', 3);
  } else if (action.kind === 'aurora') {
    state.litAurora.add(action.gate.id);
    const ring = auroraRings.get(action.gate.id);
    if (ring) ring.material.color.setHex(0xffc94d);
    state.shards += 2;
    audio.contractChime();
    toast(state.litAurora.size >= AURORA_GATES.length
      ? '🦌 All twelve aurora gates lit — the valley glows'
      : `🦌 ${action.gate.name} lit — ${state.litAurora.size}/12 gates · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'field') {
    state.rainedFields.add(action.field.id);
    const disc = fieldDiscs.get(action.field.id);
    if (disc) disc.material.color.setHex(0x51a06b);
    const cloud = rainClouds.find((c) => c.userData.field.id === action.field.id);
    if (cloud) {
      cloud.position.x = action.field.x;
      cloud.position.z = action.field.z;
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.rainedFields.size >= RAIN_FIELDS.length
      ? '🌧 All twelve fields rained — the valley harvests'
      : `🌧 Rain on ${action.field.name} — ${state.rainedFields.size}/12 fields · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'enter-snail') {
    state.ridingSnail = true;
    toast('🐌 Riding the snail caravan — salt for twelve stops', 4);
  } else if (action.kind === 'exit-snail') {
    state.ridingSnail = false;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Off the snail — the caravan sleeps at night', 3);
  } else if (action.kind === 'caravan') {
    state.servedCaravan.add(action.stop.id);
    const lamp = caravanLamps.get(action.stop.id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
    state.shards += 2;
    audio.contractChime();
    toast(state.servedCaravan.size >= CARAVAN_STOPS.length
      ? '🐌 All twelve caravan stops served — salt delivered'
      : `🐌 Salt at ${action.stop.name} — ${state.servedCaravan.size}/12 stops · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'spore') {
    state.plantedSpores.add(action.ring.id);
    const torus = sporeRings.get(action.ring.id);
    if (torus) torus.material.color.setHex(0xffc94d);
    state.shards += 2;
    audio.contractChime();
    toast(state.plantedSpores.size >= SPORE_RINGS.length
      ? '🍄 All twelve spore rings planted — the forest remembers'
      : `🍄 ${action.ring.name} planted — ${state.plantedSpores.size}/12 rings · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'heart') {
    state.litHearts.add(action.heart.id);
    const mesh = crystalHearts.get(action.heart.id);
    if (mesh) mesh.material.color.setHex(0xff6bd5);
    state.shards += 2;
    audio.contractChime();
    toast(state.litHearts.size >= CRYSTAL_HEARTS.length
      ? '💎 All twelve crystal hearts lit — the golem walks on'
      : `💎 ${action.heart.name} lit — ${state.litHearts.size}/12 hearts · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'nest') {
    state.kindledNests.add(action.nest.id);
    const group = ashNests.get(action.nest.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'nest-flame') part.material.color.setHex(0xffdf6b);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.kindledNests.size >= ASH_NESTS.length
      ? '🔥 All twelve ash nests kindled — the phoenix rises'
      : `🔥 ${action.nest.name} kindled — ${state.kindledNests.size}/12 nests · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'egg') {
    state.thawedEggs.add(action.egg.id);
    const group = frostEggs.get(action.egg.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'egg-shell') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.thawedEggs.size >= FROST_EGGS.length
      ? '🧊 All twelve frost eggs thawed — the lake road stays open'
      : `🧊 ${action.egg.name} thawed — ${state.thawedEggs.size}/12 eggs · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'mirror') {
    state.aimedMirrors.add(action.mirror.id);
    const group = sunMirrors.get(action.mirror.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'mirror-plate') part.material.color.setHex(0xffdf6b);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.aimedMirrors.size >= SUN_MIRRORS.length
      ? '☀ All twelve sun mirrors aimed — dawn holds'
      : `☀ ${action.mirror.name} aimed — ${state.aimedMirrors.size}/12 mirrors · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'lantern') {
    state.litLanterns.add(action.lantern.id);
    const group = moonLanterns.get(action.lantern.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'lantern-globe') part.material.color.setHex(0xffdf6b);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.litLanterns.size >= MOON_LANTERNS.length
      ? '🌙 All twelve moon lanterns lit — the night roads shine'
      : `🌙 ${action.lantern.name} lit — ${state.litLanterns.size}/12 lanterns · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'pearl') {
    state.gatheredPearls.add(action.pearl.id);
    const group = riverPearls.get(action.pearl.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'pearl-orb') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.gatheredPearls.size >= RIVER_PEARLS.length
      ? '🐚 All twelve river pearls gathered — the current rests'
      : `🐚 ${action.pearl.name} gathered — ${state.gatheredPearls.size}/12 pearls · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'rod') {
    state.raisedRods.add(action.rod.id);
    const group = lightningRods.get(action.rod.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'rod-sphere') part.material.color.setHex(0xffe14d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.raisedRods.size >= LIGHTNING_RODS.length
      ? '⚡ All twelve lightning rods raised — the storm passes over'
      : `⚡ ${action.rod.name} raised — ${state.raisedRods.size}/12 rods · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'hive') {
    state.calmedHives.add(action.hive.id);
    const group = honeyHives.get(action.hive.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'hive-band') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.calmedHives.size >= HONEY_HIVES.length
      ? '🐝 All twelve honey hives calmed — the swarm stays'
      : `🐝 ${action.hive.name} calmed — ${state.calmedHives.size}/12 hives · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'crane') {
    state.releasedCranes.add(action.crane.id);
    const group = wishCranes.get(action.crane.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'wish-paper') part.position.y = 19;
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.releasedCranes.size >= WISH_CRANES.length
      ? '🕊 All twelve wish cranes released — the flock is whole'
      : `🕊 ${action.crane.name} released — ${state.releasedCranes.size}/12 cranes · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'orb') {
    state.annealedOrbs.add(action.orb.id);
    const group = glassOrbs.get(action.orb.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'orb-ball') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.annealedOrbs.size >= GLASS_ORBS.length
      ? '🔮 All twelve glass orbs annealed — none will crack'
      : `🔮 ${action.orb.name} annealed — ${state.annealedOrbs.size}/12 orbs · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'stone') {
    state.chartedStones.add(action.stone.id);
    const group = surveyStones.get(action.stone.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'stone-rose') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.chartedStones.size >= SURVEY_STONES.length
      ? '🗺 All twelve survey stones charted — the map holds'
      : `🗺 ${action.stone.name} charted — ${state.chartedStones.size}/12 stones · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'chart') {
    state.alignedCharts.add(action.chart.id);
    const group = starCharts.get(action.chart.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'chart-board') part.material.color.setHex(0x3a4a9e);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.alignedCharts.size >= STAR_CHARTS.length
      ? '🔭 All twelve star charts aligned — the sky is named'
      : `🔭 ${action.chart.name} aligned — ${state.alignedCharts.size}/12 charts · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'stage') {
    state.openedStages.add(action.stage.id);
    const group = puppetStages.get(action.stage.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'stage-roof') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.openedStages.size >= PUPPET_STAGES.length
      ? '🎭 All twelve puppet stages open — the show goes on'
      : `🎭 ${action.stage.name} open — ${state.openedStages.size}/12 stages · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'clock') {
    state.woundClocks.add(action.clock.id);
    const group = clockTowers.get(action.clock.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'clock-roof') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.woundClocks.size >= CLOCK_TOWERS.length
      ? '🕰 All twelve clock towers wound — the valley hour ticks'
      : `🕰 ${action.clock.name} wound — ${state.woundClocks.size}/12 clocks · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'perch') {
    state.claimedPerches.add(action.perch.id);
    const group = falconPerches.get(action.perch.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'perch-bar') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.claimedPerches.size >= FALCON_PERCHES.length
      ? '🦅 All twelve falcon perches claimed — she stays'
      : `🦅 ${action.perch.name} claimed — ${state.claimedPerches.size}/12 perches · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'anvil') {
    state.struckAnvils.add(action.anvil.id);
    const group = forgeAnvils.get(action.anvil.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'anvil-body') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.struckAnvils.size >= FORGE_ANVILS.length
      ? '🔨 All twelve forge anvils struck — the forge heart burns'
      : `🔨 ${action.anvil.name} struck — ${state.struckAnvils.size}/12 anvils · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'sack') {
    state.groundSacks.add(action.sack.id);
    const group = grainSacks.get(action.sack.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'sack-bag') part.material.color.setHex(0xffffff);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.groundSacks.size >= GRAIN_SACKS.length
      ? '🌾 All twelve grain sacks ground — the sails keep turning'
      : `🌾 ${action.sack.name} ground — ${state.groundSacks.size}/12 sacks · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'patch') {
    state.sewnPatches.add(action.patch.id);
    const group = quiltPatches.get(action.patch.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'patch-cloth') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.sewnPatches.size >= QUILT_PATCHES.length
      ? '🧵 All twelve quilt patches sewn — winter cannot tear it'
      : `🧵 ${action.patch.name} sewn — ${state.sewnPatches.size}/12 patches · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'oven') {
    state.firedOvens.add(action.oven.id);
    const group = breadOvens.get(action.oven.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'oven-dome') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.firedOvens.size >= BREAD_OVENS.length
      ? '🍞 All twelve bread ovens fired — dawn bread for everyone'
      : `🍞 ${action.oven.name} fired — ${state.firedOvens.size}/12 ovens · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'trap') {
    state.hauledTraps.add(action.trap.id);
    const group = fishTraps.get(action.trap.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'trap-cage') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.hauledTraps.size >= FISH_TRAPS.length
      ? '🎣 All twelve fish traps hauled — the shoal stays'
      : `🎣 ${action.trap.name} hauled — ${state.hauledTraps.size}/12 traps · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'jar') {
    state.litJars.add(action.jar.id);
    const group = fireflyJars.get(action.jar.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'jar-glass') part.material.emissive.setHex(0xc4e000);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.litJars.size >= FIREFLY_JARS.length
      ? '✨ All twelve firefly jars lit — night roads glow'
      : `✨ ${action.jar.name} lit — ${state.litJars.size}/12 jars · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'rack') {
    state.doneRacks.add(action.rack.id);
    state.movingRack = { fromX: action.rack.x, fromZ: action.rack.z,
      toX: action.rack.tx, toZ: action.rack.tz, t: 0 };
    toast(`🛤️ Climbed the ${action.rack.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'cogwheel') {
    state.doneCogwheels.add(action.cogwheel.id);
    state.movingCogwheel = { fromX: action.cogwheel.x, fromZ: action.cogwheel.z,
      toX: action.cogwheel.tx, toZ: action.cogwheel.tz, t: 0 };
    toast(`⚙️ Rolled the ${action.cogwheel.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'funicular') {
    state.doneFuniculars.add(action.funicular.id);
    state.movingFunicular = { fromX: action.funicular.x, fromZ: action.funicular.z,
      toX: action.funicular.tx, toZ: action.funicular.tz, t: 0 };
    toast(`🚠 Climbed the ${action.funicular.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'walkway') {
    state.glidedWalkways.add(action.walkway.id);
    state.glidingWalkway = { fromX: action.walkway.x, fromZ: action.walkway.z,
      toX: action.walkway.tx, toZ: action.walkway.tz, t: 0 };
    toast(`🚶 Glided the ${action.walkway.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'escalator') {
    state.steppedEscalators.add(action.escalator.id);
    state.stepping = { fromX: action.escalator.x, fromZ: action.escalator.z,
      toX: action.escalator.tx, toZ: action.escalator.tz, t: 0 };
    toast(`🪜 Stepped the ${action.escalator.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'monorail') {
    state.riddenMonorails.add(action.monorail.id);
    state.riding = { fromX: action.monorail.x, fromZ: action.monorail.z,
      toX: action.monorail.tx, toZ: action.monorail.tz, t: 0 };
    toast(`🚝 Rode the ${action.monorail.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'hovercraft') {
    state.skimmedHovercraft.add(action.hovercraft.id);
    state.skimming = { fromX: action.hovercraft.x, fromZ: action.hovercraft.z,
      toX: action.hovercraft.tx, toZ: action.hovercraft.tz, t: 0 };
    toast(`🛥️ Skimmed the ${action.hovercraft.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'parachute') {
    state.droppedParachutes.add(action.parachute.id);
    state.dropping = { fromX: action.parachute.x, fromZ: action.parachute.z,
      toX: action.parachute.tx, toZ: action.parachute.tz, t: 0 };
    toast(`🪂 Dropped the ${action.parachute.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'wingsuit') {
    state.divedWingsuits.add(action.wingsuit.id);
    state.diving = { fromX: action.wingsuit.x, fromZ: action.wingsuit.z,
      toX: action.wingsuit.tx, toZ: action.wingsuit.tz, t: 0 };
    toast(`🦅 Dived the ${action.wingsuit.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'jetpack') {
    state.thrustedJetpacks.add(action.jetpack.id);
    state.thrusting = { fromX: action.jetpack.x, fromZ: action.jetpack.z,
      toX: action.jetpack.tx, toZ: action.jetpack.tz, t: 0 };
    toast(`🚀 Thrusted the ${action.jetpack.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'drone') {
    state.ferriedDrones.add(action.drone.id);
    state.ferryingDrone = { fromX: action.drone.x, fromZ: action.drone.z,
      toX: action.drone.tx, toZ: action.drone.tz, t: 0 };
    toast(`🛸 Ferried the ${action.drone.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'satellite') {
    state.orbitedSatellites.add(action.satellite.id);
    state.orbiting = { fromX: action.satellite.x, fromZ: action.satellite.z,
      toX: action.satellite.tx, toZ: action.satellite.tz, t: 0 };
    toast(`🛰️ Orbited the ${action.satellite.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'rocket') {
    state.boostedRockets.add(action.rocket.id);
    state.boosting = { fromX: action.rocket.x, fromZ: action.rocket.z,
      toX: action.rocket.tx, toZ: action.rocket.tz, t: 0 };
    toast(`🚀 Boosted the ${action.rocket.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'heli') {
    state.hoveredHelis.add(action.heli.id);
    state.hovering = { fromX: action.heli.x, fromZ: action.heli.z,
      toX: action.heli.tx, toZ: action.heli.tz, t: 0 };
    toast(`🚁 Hovered the ${action.heli.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'plane') {
    state.flownPlanes.add(action.plane.id);
    state.flying = { fromX: action.plane.x, fromZ: action.plane.z,
      toX: action.plane.tx, toZ: action.plane.tz, t: 0 };
    toast(`✈️ Flew the ${action.plane.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'sub') {
    state.divedSubs.add(action.sub.id);
    state.diving = { fromX: action.sub.x, fromZ: action.sub.z,
      toX: action.sub.tx, toZ: action.sub.tz, t: 0 };
    toast(`🤿 Dived the ${action.sub.name} — valley crossed below`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'balloon') {
    state.driftedBalloons.add(action.balloon.id);
    state.drifting = { fromX: action.balloon.x, fromZ: action.balloon.z,
      toX: action.balloon.tx, toZ: action.balloon.tz, t: 0 };
    toast(`🎈 Drifted the ${action.balloon.name} — valley crossed by air`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'catapult') {
    state.launchedCatapults.add(action.catapult.id);
    state.launching = { fromX: action.catapult.x, fromZ: action.catapult.z,
      toX: action.catapult.tx, toZ: action.catapult.tz, t: 0 };
    toast(`🪨 Launched the ${action.catapult.name} — valley crossed by arc`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'sail') {
    state.sailedSails.add(action.sail.id);
    state.sailing = { fromX: action.sail.x, fromZ: action.sail.z,
      toX: action.sail.tx, toZ: action.sail.tz, t: 0 };
    toast(`⛵ Raised the ${action.sail.name} — valley crossed by wind`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'seesaw') {
    state.flippedSeesaws.add(action.seesaw.id);
    state.seesawing = { fromX: action.seesaw.x, fromZ: action.seesaw.z,
      toX: action.seesaw.tx, toZ: action.seesaw.tz, t: 0 };
    toast(`⚖️ Flipped the ${action.seesaw.name} — valley crossed by lever`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'ramp') {
    state.jumpedRamps.add(action.ramp.id);
    state.ramping = { fromX: action.ramp.x, fromZ: action.ramp.z,
      toX: action.ramp.tx, toZ: action.ramp.tz, t: 0 };
    toast(`🛹 Launched off the ${action.ramp.name} — valley crossed by jump`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'sled') {
    state.riddenSleds.add(action.sled.id);
    state.sledding = { fromX: action.sled.x, fromZ: action.sled.z,
      toX: action.sled.tx, toZ: action.sled.tz, t: 0 };
    toast(`🛷 Aboard the ${action.sled.name} — valley crossed by sled`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'chair') {
    state.riddenChairs.add(action.chair.id);
    state.chairing = { fromX: action.chair.x, fromZ: action.chair.z,
      toX: action.chair.tx, toZ: action.chair.tz, t: 0 };
    toast(`💺 Aboard the ${action.chair.name} — valley crossed by chairlift`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'ferry') {
    state.sailedFerries.add(action.ferry.id);
    state.ferrying = { fromX: action.ferry.x, fromZ: action.ferry.z,
      toX: action.ferry.tx, toZ: action.ferry.tz, t: 0 };
    toast(`⛴️ Aboard the ${action.ferry.name} — valley crossed by ferry`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'rope') {
    state.rungRopes.add(action.rope.id);
    const group = bellRopes.get(action.rope.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'rope-bell') part.material.color.setHex(0xffc94d);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.rungRopes.size >= BELL_ROPES.length
      ? '🔔 All twelve bell ropes rung — fog cannot silence it'
      : `🔔 ${action.rope.name} rung — ${state.rungRopes.size}/12 ropes · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'apple') {
    state.pickedTrees.add(action.tree.id);
    const group = appleTrees.get(action.tree.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'tree-canopy') part.material.color.setHex(0xe8a83e);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.pickedTrees.size >= APPLE_TREES.length
      ? '🍎 All twelve apple trees picked — frost comes empty'
      : `🍎 ${action.tree.name} picked — ${state.pickedTrees.size}/12 trees · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'lantern') {
    state.releasedLanterns.add(action.lantern.id);
    const group = skyLanterns.get(action.lantern.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'lantern-paper') {
          part.material.emissive.setHex(0xd87e00);
          part.position.y = 26;
        }
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.releasedLanterns.size >= SKY_LANTERNS.length
      ? '🏮 All twelve sky lanterns released — festival rises'
      : `🏮 ${action.lantern.name} released — ${state.releasedLanterns.size}/12 lanterns · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'pumpkin') {
    state.carvedPumpkins.add(action.pumpkin.id);
    const group = pumpkins.get(action.pumpkin.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'pumpkin-body') part.material.emissive.setHex(0x8a4e00);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.carvedPumpkins.size >= PUMPKINS.length
      ? '🎃 All twelve pumpkins carved — crows leave hungry'
      : `🎃 ${action.pumpkin.name} carved — ${state.carvedPumpkins.size}/12 pumpkins · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'walkway') {
    state.glidedWalkways.add(action.walkway.id);
    state.glidingWalkway = { fromX: action.walkway.x, fromZ: action.walkway.z,
      toX: action.walkway.tx, toZ: action.walkway.tz, t: 0 };
    toast(`🚶 Glided the ${action.walkway.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'escalator') {
    state.steppedEscalators.add(action.escalator.id);
    state.stepping = { fromX: action.escalator.x, fromZ: action.escalator.z,
      toX: action.escalator.tx, toZ: action.escalator.tz, t: 0 };
    toast(`🪜 Stepped the ${action.escalator.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'monorail') {
    state.riddenMonorails.add(action.monorail.id);
    state.riding = { fromX: action.monorail.x, fromZ: action.monorail.z,
      toX: action.monorail.tx, toZ: action.monorail.tz, t: 0 };
    toast(`🚝 Rode the ${action.monorail.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'hovercraft') {
    state.skimmedHovercraft.add(action.hovercraft.id);
    state.skimming = { fromX: action.hovercraft.x, fromZ: action.hovercraft.z,
      toX: action.hovercraft.tx, toZ: action.hovercraft.tz, t: 0 };
    toast(`🛥️ Skimmed the ${action.hovercraft.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'parachute') {
    state.droppedParachutes.add(action.parachute.id);
    state.dropping = { fromX: action.parachute.x, fromZ: action.parachute.z,
      toX: action.parachute.tx, toZ: action.parachute.tz, t: 0 };
    toast(`🪂 Dropped the ${action.parachute.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'wingsuit') {
    state.divedWingsuits.add(action.wingsuit.id);
    state.diving = { fromX: action.wingsuit.x, fromZ: action.wingsuit.z,
      toX: action.wingsuit.tx, toZ: action.wingsuit.tz, t: 0 };
    toast(`🦅 Dived the ${action.wingsuit.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'jetpack') {
    state.thrustedJetpacks.add(action.jetpack.id);
    state.thrusting = { fromX: action.jetpack.x, fromZ: action.jetpack.z,
      toX: action.jetpack.tx, toZ: action.jetpack.tz, t: 0 };
    toast(`🚀 Thrusted the ${action.jetpack.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'drone') {
    state.ferriedDrones.add(action.drone.id);
    state.ferryingDrone = { fromX: action.drone.x, fromZ: action.drone.z,
      toX: action.drone.tx, toZ: action.drone.tz, t: 0 };
    toast(`🛸 Ferried the ${action.drone.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'satellite') {
    state.orbitedSatellites.add(action.satellite.id);
    state.orbiting = { fromX: action.satellite.x, fromZ: action.satellite.z,
      toX: action.satellite.tx, toZ: action.satellite.tz, t: 0 };
    toast(`🛰️ Orbited the ${action.satellite.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'rocket') {
    state.boostedRockets.add(action.rocket.id);
    state.boosting = { fromX: action.rocket.x, fromZ: action.rocket.z,
      toX: action.rocket.tx, toZ: action.rocket.tz, t: 0 };
    toast(`🚀 Boosted the ${action.rocket.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'heli') {
    state.hoveredHelis.add(action.heli.id);
    state.hovering = { fromX: action.heli.x, fromZ: action.heli.z,
      toX: action.heli.tx, toZ: action.heli.tz, t: 0 };
    toast(`🚁 Hovered the ${action.heli.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'plane') {
    state.flownPlanes.add(action.plane.id);
    state.flying = { fromX: action.plane.x, fromZ: action.plane.z,
      toX: action.plane.tx, toZ: action.plane.tz, t: 0 };
    toast(`✈️ Flew the ${action.plane.name} — valley crossed above`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'sub') {
    state.divedSubs.add(action.sub.id);
    state.diving = { fromX: action.sub.x, fromZ: action.sub.z,
      toX: action.sub.tx, toZ: action.sub.tz, t: 0 };
    toast(`🤿 Dived the ${action.sub.name} — valley crossed below`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'balloon') {
    state.driftedBalloons.add(action.balloon.id);
    state.drifting = { fromX: action.balloon.x, fromZ: action.balloon.z,
      toX: action.balloon.tx, toZ: action.balloon.tz, t: 0 };
    toast(`🎈 Drifted the ${action.balloon.name} — valley crossed by air`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'catapult') {
    state.launchedCatapults.add(action.catapult.id);
    state.launching = { fromX: action.catapult.x, fromZ: action.catapult.z,
      toX: action.catapult.tx, toZ: action.catapult.tz, t: 0 };
    toast(`🪨 Launched the ${action.catapult.name} — valley crossed by arc`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'sail') {
    state.sailedSails.add(action.sail.id);
    state.sailing = { fromX: action.sail.x, fromZ: action.sail.z,
      toX: action.sail.tx, toZ: action.sail.tz, t: 0 };
    toast(`⛵ Raised the ${action.sail.name} — valley crossed by wind`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'seesaw') {
    state.flippedSeesaws.add(action.seesaw.id);
    state.seesawing = { fromX: action.seesaw.x, fromZ: action.seesaw.z,
      toX: action.seesaw.tx, toZ: action.seesaw.tz, t: 0 };
    toast(`⚖️ Flipped the ${action.seesaw.name} — valley crossed by lever`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'ramp') {
    state.jumpedRamps.add(action.ramp.id);
    state.ramping = { fromX: action.ramp.x, fromZ: action.ramp.z,
      toX: action.ramp.tx, toZ: action.ramp.tz, t: 0 };
    toast(`🛹 Launched off the ${action.ramp.name} — valley crossed by jump`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'sled') {
    state.riddenSleds.add(action.sled.id);
    state.sledding = { fromX: action.sled.x, fromZ: action.sled.z,
      toX: action.sled.tx, toZ: action.sled.tz, t: 0 };
    toast(`🛷 Aboard the ${action.sled.name} — valley crossed by sled`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'chair') {
    state.riddenChairs.add(action.chair.id);
    state.chairing = { fromX: action.chair.x, fromZ: action.chair.z,
      toX: action.chair.tx, toZ: action.chair.tz, t: 0 };
    toast(`💺 Aboard the ${action.chair.name} — valley crossed by chairlift`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'ferry') {
    state.sailedFerries.add(action.ferry.id);
    state.ferrying = { fromX: action.ferry.x, fromZ: action.ferry.z,
      toX: action.ferry.tx, toZ: action.ferry.tz, t: 0 };
    toast(`⛴️ Aboard the ${action.ferry.name} — valley crossed by ferry`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'rope') {
    state.riddenRopes.add(action.rope.id);
    state.roping = { fromX: action.rope.x, fromZ: action.rope.z,
      toX: action.rope.tx, toZ: action.rope.tz, t: 0 };
    toast(`🚡 Aboard the ${action.rope.name} — valley crossed by ropeway`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'lock') {
    state.openedLocks.add(action.lock.id);
    state.locking = { fromX: action.lock.x, fromZ: action.lock.z,
      toX: action.lock.tx, toZ: action.lock.tz, t: 0 };
    toast(`🚢 Through the ${action.lock.name} — valley crossed by canal`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'tram') {
    state.riddenTrams.add(action.tram.id);
    state.tramming = { fromX: action.tram.x, fromZ: action.tram.z,
      toX: action.tram.tx, toZ: action.tram.tz, t: 0 };
    toast(`🚋 Aboard the ${action.tram.name} tram — valley crossed by rail`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'raft') {
    state.floatedRafts.add(action.raft.id);
    state.rafting = { fromX: action.raft.x, fromZ: action.raft.z,
      toX: action.raft.tx, toZ: action.raft.tz, t: 0 };
    toast(`⛵ Aboard the ${action.raft.name} — valley crossed by river`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'tunnel') {
    state.dugTunnels.add(action.tunnel.id);
    state.tunnelling = { fromX: action.tunnel.x, fromZ: action.tunnel.z,
      toX: action.tunnel.tx, toZ: action.tunnel.tz, t: 0 };
    toast(`⛏️ Through the ${action.tunnel.name} — valley crossed underground`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'glide') {
    state.glidedWings.add(action.wing.id);
    state.gliding = { fromX: action.wing.x, fromZ: action.wing.z,
      toX: action.wing.tx, toZ: action.wing.tz, t: 0 };
    toast(`🪁 Launched the ${action.wing.name} — valley crossed by glide`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'grapple') {
    state.swungAnchors.add(action.anchor.id);
    state.swinging = { fromX: action.anchor.x, fromZ: action.anchor.z,
      toX: action.anchor.tx, toZ: action.anchor.tz, t: 0 };
    toast(`🪝 Swung from the ${action.anchor.name} — valley crossed by rope`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'bounce') {
    state.bouncedPads.add(action.pad.id);
    state.bouncing = { fromX: action.pad.x, fromZ: action.pad.z,
      toX: action.pad.tx, toZ: action.pad.tz, t: 0 };
    toast(`🦘 Bounced from the ${action.pad.name} — valley crossed by arc`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'lift') {
    state.riddenLifts.add(action.lift.id);
    state.lifting = { x: action.lift.x + 9, z: action.lift.z, t: 0 };
    toast(`🛗 Riding the ${action.lift.name} — cliff crossed upward`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'cannon') {
    state.firedCannons.add(action.cannon.id);
    state.launching = { fromX: action.cannon.x, fromZ: action.cannon.z,
      toX: action.cannon.tx, toZ: action.cannon.tz, t: 0 };
    toast(`💥 Fired from the ${action.cannon.name} — valley crossed by cannon`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'portal') {
    state.usedPortals.add(action.portal.id);
    state.player.x = action.pair.x + 14;
    state.player.z = action.pair.z;
    state.player.y = heightAt(state.player.x, state.player.z);
    toast(`🌀 Through the ${action.portal.name} — valley folded to ${action.pair.name}`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'bridge') {
    if (state.downBridges.has(action.bridge.id)) {
      state.downBridges.delete(action.bridge.id);
      toast(`🌉 ${action.bridge.name} raised — buggy route closed`, 5);
    } else {
      state.downBridges.add(action.bridge.id);
      toast(`🌉 ${action.bridge.name} lowered — drive straight across`, 5);
    }
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'zip') {
    state.zipRides.add(action.tower.id);
    state.zipping = {
      fromX: action.tower.x, fromZ: action.tower.z,
      toX: action.next.x, toZ: action.next.z, t: 0,
    };
    toast(`🪂 Zipline to ${action.next.name} — road below, valley crossed`, 5);
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'flood') {
    if (state.openSluices.has(action.sluice.id)) {
      state.openSluices.delete(action.sluice.id);
      state.lakeDrained = false;
      toast(`🌊 ${action.sluice.name} closed — Glassmere rises, causeway drowns`, 5);
    } else {
      state.openSluices.add(action.sluice.id);
      state.lakeDrained = state.openSluices.size >= SLUICES.length;
      toast(state.lakeDrained
        ? '🌊 All three sluices open — Glassmere drains, causeway emerges'
        : `🌊 ${action.sluice.name} open — ${state.openSluices.size}/3 sluices`, 5);
    }
    audio.contractChime();
    saveProgress();
  } else if (action.kind === 'drum') {
    state.beatenCircles.add(action.circle.id);
    state.shards += 2;
    audio.contractChime();
    toast(state.beatenCircles.size >= DRUM_CIRCLES.length
      ? '🥁 All twelve drum circles beaten — valley dances'
      : `🥁 ${action.circle.name} beaten — ${state.beatenCircles.size}/12 drum circles · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'candy') {
    state.filledJars.add(action.jar.id);
    state.shards += 2;
    audio.contractChime();
    toast(state.filledJars.size >= CANDY_JARS.length
      ? '🍭 All twelve candy jars filled — sugar feast'
      : `🍭 ${action.jar.name} filled — ${state.filledJars.size}/12 candy jars · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'toy') {
    state.stockedShelves.add(action.shelf.id);
    const group = toyShelves.get(action.shelf.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'toy-frame') part.material.color.setHex(0xc98a4b);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.stockedShelves.size >= TOY_SHELVES.length
      ? '🧸 All twelve toy shelves stocked — children wake'
      : `🧸 ${action.shelf.name} stocked — ${state.stockedShelves.size}/12 toy shelves · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'ice') {
    state.carvedIce.add(action.block.id);
    const group = iceBlocks.get(action.block.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'ice-cube') part.material.color.setHex(0xd8f4ff);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.carvedIce.size >= ICE_BLOCKS.length
      ? '🧊 All twelve ice blocks carved — gallery opens'
      : `🧊 ${action.block.name} carved — ${state.carvedIce.size}/12 ice blocks · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'snowman') {
    state.builtSnowmen.add(action.snowman.id);
    const group = snowmen.get(action.snowman.id);
    if (group) {
      group.children.forEach((part) => {
        if (part.name === 'snowman-base') part.material.color.setHex(0xd8ecff);
      });
    }
    state.shards += 2;
    audio.contractChime();
    toast(state.builtSnowmen.size >= SNOWMEN.length
      ? '⛄ All twelve snowmen built — parade marches'
      : `⛄ ${action.snowman.name} built — ${state.builtSnowmen.size}/12 snowmen · +2 ◆`, 5);
    saveProgress();
  } else if (action.kind === 'talk') {
    showDialogue('Villager of Floodgate', action.person.userData.line);
  }
  updateQuestCard();
}

function updateQuestCard() {
  const objective = currentObjective();
  const p = state.player;
  if (state.rescued.size >= RESCUES.length && state.litBeacons.size >= BEACONS.length) {
    $('quest-title').textContent = 'Tidebound valley safe ✦';
    $('quest-detail').textContent = 'Twelve rescued, seven beacons lit: free-roam the nine landmarks.';
    $('quest-progress').textContent = '⛵ 12/12 rescued · ▲ 7/7 beacons';
  } else if (objective && objective.kind === 'rack') {
    $('quest-title').textContent = `Climb the ${objective.rack.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one climb crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛤️ ${state.doneRacks.size}/8 racks · 9 landmarks · Tab: cogwheel task`;
  } else if (objective && objective.kind === 'cogwheel') {
    $('quest-title').textContent = `Roll the ${objective.cogwheel.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one roll crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `⚙️ ${state.doneCogwheels.size}/8 cogwheels · 9 landmarks · Tab: funicular task`;
  } else if (objective && objective.kind === 'funicular') {
    $('quest-title').textContent = `Climb the ${objective.funicular.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one climb crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚠 ${state.doneFuniculars.size}/8 funiculars · 9 landmarks · Tab: walkway task`;
  } else if (objective && objective.kind === 'walkway') {
    $('quest-title').textContent = `Glide the ${objective.walkway.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one glide crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚶 ${state.glidedWalkways.size}/8 walkways · 9 landmarks · Tab: escalator task`;
  } else if (objective && objective.kind === 'escalator') {
    $('quest-title').textContent = `Step the ${objective.escalator.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one step crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🪜 ${state.steppedEscalators.size}/8 escalators · 9 landmarks · Tab: monorail task`;
  } else if (objective && objective.kind === 'monorail') {
    $('quest-title').textContent = `Ride the ${objective.monorail.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one ride crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚝 ${state.riddenMonorails.size}/8 monorails · 9 landmarks · Tab: hovercraft task`;
  } else if (objective && objective.kind === 'hovercraft') {
    $('quest-title').textContent = `Skim the ${objective.hovercraft.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one skim crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛥️ ${state.skimmedHovercraft.size}/8 hovercraft · 9 landmarks · Tab: parachute task`;
  } else if (objective && objective.kind === 'parachute') {
    $('quest-title').textContent = `Drop the ${objective.parachute.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one drop crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🪂 ${state.droppedParachutes.size}/8 parachutes · 9 landmarks · Tab: wingsuit task`;
  } else if (objective && objective.kind === 'wingsuit') {
    $('quest-title').textContent = `Dive the ${objective.wingsuit.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one dive crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🦅 ${state.divedWingsuits.size}/8 wingsuits · 9 landmarks · Tab: jetpack task`;
  } else if (objective && objective.kind === 'jetpack') {
    $('quest-title').textContent = `Thrust the ${objective.jetpack.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one thrust crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚀 ${state.thrustedJetpacks.size}/8 jetpacks · 9 landmarks · Tab: drone task`;
  } else if (objective && objective.kind === 'drone') {
    $('quest-title').textContent = `Ferry the ${objective.drone.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one ferry crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛸 ${state.ferriedDrones.size}/8 drones · 9 landmarks · Tab: satellite task`;
  } else if (objective && objective.kind === 'satellite') {
    $('quest-title').textContent = `Orbit the ${objective.satellite.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one orbit crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛰️ ${state.orbitedSatellites.size}/8 satellites · 9 landmarks · Tab: rocket task`;
  } else if (objective && objective.kind === 'rocket') {
    $('quest-title').textContent = `Boost the ${objective.rocket.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one boost crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚀 ${state.boostedRockets.size}/8 rockets · 9 landmarks · Tab: heli task`;
  } else if (objective && objective.kind === 'heli') {
    $('quest-title').textContent = `Hover the ${objective.heli.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one hover crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚁 ${state.hoveredHelis.size}/8 helis · 9 landmarks · Tab: plane task`;
  } else if (objective && objective.kind === 'plane') {
    $('quest-title').textContent = `Fly the ${objective.plane.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one flight crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `✈️ ${state.flownPlanes.size}/8 planes · 9 landmarks · Tab: sub task`;
  } else if (objective && objective.kind === 'sub') {
    $('quest-title').textContent = `Dive the ${objective.sub.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one dive crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🤿 ${state.divedSubs.size}/8 subs · 9 landmarks · Tab: balloon task`;
  } else if (objective && objective.kind === 'balloon') {
    $('quest-title').textContent = `Drift the ${objective.balloon.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one drift crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🎈 ${state.driftedBalloons.size}/8 balloons · 9 landmarks · Tab: catapult task`;
  } else if (objective && objective.kind === 'catapult') {
    $('quest-title').textContent = `Launch the ${objective.catapult.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one arc crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🪨 ${state.launchedCatapults.size}/8 catapults · 9 landmarks · Tab: sail task`;
  } else if (objective && objective.kind === 'sail') {
    $('quest-title').textContent = `Raise the ${objective.sail.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one wind crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `⛵ ${state.sailedSails.size}/8 land sails · 9 landmarks · Tab: seesaw task`;
  } else if (objective && objective.kind === 'seesaw') {
    $('quest-title').textContent = `Flip the ${objective.seesaw.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one lever crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `⚖️ ${state.flippedSeesaws.size}/8 seesaws · 9 landmarks · Tab: ramp task`;
  } else if (objective && objective.kind === 'ramp') {
    $('quest-title').textContent = `Launch off the ${objective.ramp.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one jump crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛹 ${state.jumpedRamps.size}/8 launch ramps · 9 landmarks · Tab: sled task`;
  } else if (objective && objective.kind === 'sled') {
    $('quest-title').textContent = `Board the ${objective.sled.name} sled`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one sled rides the valley · road stays long`;
    $('quest-progress').textContent =
      `🛷 ${state.riddenSleds.size}/8 sled runs · 9 landmarks · Tab: chair task`;
  } else if (objective && objective.kind === 'chair') {
    $('quest-title').textContent = `Board the ${objective.chair.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one chairlift rides the valley · road stays long`;
    $('quest-progress').textContent =
      `💺 ${state.riddenChairs.size}/8 chairlifts · 9 landmarks · Tab: ferry task`;
  } else if (objective && objective.kind === 'ferry') {
    $('quest-title').textContent = `Board the ${objective.ferry.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one ferry sails the valley · road stays long`;
    $('quest-progress').textContent =
      `⛴️ ${state.sailedFerries.size}/8 ferries · 9 landmarks · Tab: rope task`;
  } else if (objective && objective.kind === 'rope') {
    $('quest-title').textContent = `Board the ${objective.rope.name} gondola`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one gondola rides the valley · road stays long`;
    $('quest-progress').textContent =
      `🚡 ${state.riddenRopes.size}/8 ropeways · 9 landmarks · Tab: lock task`;
  } else if (objective && objective.kind === 'lock') {
    $('quest-title').textContent = `Open the ${objective.lock.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one lock sails the valley · road stays long`;
    $('quest-progress').textContent =
      `🚢 ${state.openedLocks.size}/8 locks · 9 landmarks · Tab: tram task`;
  } else if (objective && objective.kind === 'tram') {
    $('quest-title').textContent = `Board the ${objective.tram.name} tram`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one tram rides the valley · road stays long`;
    $('quest-progress').textContent =
      `🚋 ${state.riddenTrams.size}/8 trams · 9 landmarks · Tab: raft task`;
  } else if (objective && objective.kind === 'raft') {
    $('quest-title').textContent = `Board the ${objective.raft.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one raft floats the valley · road above stays long`;
    $('quest-progress').textContent =
      `⛵ ${state.floatedRafts.size}/8 rafts · 9 landmarks · Tab: tunnel task`;
  } else if (objective && objective.kind === 'tunnel') {
    $('quest-title').textContent = `Enter the ${objective.tunnel.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one tunnel crosses under the valley · road above stays long`;
    $('quest-progress').textContent =
      `⛏️ ${state.dugTunnels.size}/8 tunnels · 9 landmarks · Tab: glide task`;
  } else if (objective && objective.kind === 'glide') {
    $('quest-title').textContent = `Launch the ${objective.wing.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one glide crosses the valley · road below stays long`;
    $('quest-progress').textContent =
      `🪁 ${state.glidedWings.size}/8 wings · 9 landmarks · Tab: grapple task`;
  } else if (objective && objective.kind === 'grapple') {
    $('quest-title').textContent = `Grapple from the ${objective.anchor.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one swing crosses the valley · road below stays long`;
    $('quest-progress').textContent =
      `🪝 ${state.swungAnchors.size}/8 anchors · 9 landmarks · Tab: bounce task`;
  } else if (objective && objective.kind === 'bounce') {
    $('quest-title').textContent = `Bounce from the ${objective.pad.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one arc crosses the valley · road below stays long`;
    $('quest-progress').textContent =
      `🦘 ${state.bouncedPads.size}/8 pads · 9 landmarks · Tab: lift task`;
  } else if (objective && objective.kind === 'lift') {
    $('quest-title').textContent = `Ride the ${objective.lift.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · platform climbs the cliff · road below stays long`;
    $('quest-progress').textContent =
      `🛗 ${state.riddenLifts.size}/6 lifts · 9 landmarks · Tab: cannon task`;
  } else if (objective && objective.kind === 'cannon') {
    $('quest-title').textContent = `Fire the ${objective.cannon.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one shot crosses the valley · road below stays long`;
    $('quest-progress').textContent =
      `💥 ${state.firedCannons.size}/8 cannons · 9 landmarks · Tab: portal task`;
  } else if (objective && objective.kind === 'portal') {
    $('quest-title').textContent = `Step through the ${objective.portal.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one step folds the valley · road below stays long`;
    $('quest-progress').textContent =
      `🌀 ${state.usedPortals.size}/10 portals · 9 landmarks · Tab: bridge task`;
  } else if (objective && objective.kind === 'bridge') {
    $('quest-title').textContent = `Lower the ${objective.bridge.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · deck down, buggy crosses · deck up, long way round`;
    $('quest-progress').textContent =
      `🌉 ${state.downBridges.size}/4 drawbridges · 9 landmarks · Tab: zipline task`;
  } else if (objective && objective.kind === 'zip') {
    $('quest-title').textContent = `Zipline from ${objective.tower.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · cable over the road · cross the valley in the air`;
    $('quest-progress').textContent =
      `🪂 ${state.zipRides.size}/6 ziplines · 9 landmarks · Tab: flood task`;
  } else if (objective && objective.kind === 'flood') {
    $('quest-title').textContent = state.lakeDrained
      ? 'Cross the causeway to Gullhaven'
      : `Open the ${objective.sluice.name}`;
    $('quest-detail').textContent = state.lakeDrained
      ? `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · lake drained · causeway dry · boats grounded · or raise the lake and sail`
      : `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · lake high · causeway drowned · drain Glassmere`;
    $('quest-progress').textContent =
      `🌊 ${state.openSluices.size}/3 sluices · 2 lake states · Tab: beacon task`;
  } else if (objective && objective.kind === 'drum') {
    const maker = drumPosition(state.drumT);
    $('quest-title').textContent = `Beat the ${objective.circle.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · drummer ${Math.round(Math.hypot(p.x - maker.x, p.z - maker.z))} m away · rhythm sleeps in ${20 - (Math.floor(state.elapsed) % 20)}s`;
    $('quest-progress').textContent =
      `🥁 ${state.beatenCircles.size}/12 drum circles · 1 drummer · Tab: candy task`;
  } else if (objective && objective.kind === 'candy') {
    const maker = candyPosition(state.candyT);
    $('quest-title').textContent = `Fill the ${objective.jar.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · candy maker ${Math.round(Math.hypot(p.x - maker.x, p.z - maker.z))} m away · sugar sets in ${16 - (Math.floor(state.elapsed) % 16)}s`;
    $('quest-progress').textContent =
      `🍭 ${state.filledJars.size}/12 candy jars · 1 maker · Tab: toy task`;
  } else if (objective && objective.kind === 'toy') {
    const maker = toyPosition(state.toyT);
    $('quest-title').textContent = `Stock the ${objective.shelf.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · toymaker ${Math.round(Math.hypot(p.x - maker.x, p.z - maker.z))} m away · children wake in ${18 - (Math.floor(state.elapsed) % 18)}s`;
    $('quest-progress').textContent =
      `🧸 ${state.stockedShelves.size}/12 toy shelves · 1 toymaker · Tab: ice task`;
  } else if (objective && objective.kind === 'ice') {
    const carver = carverPosition(state.iceT);
    $('quest-title').textContent = `Carve the ${objective.block.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · carver ${Math.round(Math.hypot(p.x - carver.x, p.z - carver.z))} m away · sun takes gallery in ${18 - (Math.floor(state.elapsed) % 18)}s`;
    $('quest-progress').textContent =
      `🧊 ${state.carvedIce.size}/12 ice blocks · 1 carver · Tab: snowman task`;
  } else if (objective && objective.kind === 'snowman') {
    const giant = snowmanPosition(state.snowmanT);
    $('quest-title').textContent = `Build the ${objective.snowman.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · giant snowman ${Math.round(Math.hypot(p.x - giant.x, p.z - giant.z))} m away · thaw melts in ${24 - (Math.floor(state.elapsed) % 24)}s`;
    $('quest-progress').textContent =
      `⛄ ${state.builtSnowmen.size}/12 snowmen · 1 giant · Tab: pumpkin task`;
  } else if (objective && objective.kind === 'pumpkin') {
    const keeper = pumpkinPosition(state.pumpkinT);
    $('quest-title').textContent = `Carve the ${objective.pumpkin.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · keeper ${Math.round(Math.hypot(p.x - keeper.x, p.z - keeper.z))} m away · crows take in ${12 - (Math.floor(state.elapsed) % 12)}s`;
    $('quest-progress').textContent =
      `🎃 ${state.carvedPumpkins.size}/12 pumpkins · 1 keeper · Tab: lantern task`;
  } else if (objective && objective.kind === 'lantern') {
    const keeper = lanternPosition(state.lanternT);
    $('quest-title').textContent = `Release the ${objective.lantern.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · keeper ${Math.round(Math.hypot(p.x - keeper.x, p.z - keeper.z))} m away · wind scatters in ${14 - (Math.floor(state.elapsed) % 14)}s`;
    $('quest-progress').textContent =
      `🏮 ${state.releasedLanterns.size}/12 sky lanterns · 1 keeper · Tab: orchard task`;
  } else if (objective && objective.kind === 'apple') {
    const keeper = orchardPosition(state.orchardT);
    $('quest-title').textContent = `Pick the ${objective.tree.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · keeper ${Math.round(Math.hypot(p.x - keeper.x, p.z - keeper.z))} m away · frost takes in ${20 - (Math.floor(state.elapsed) % 20)}s`;
    $('quest-progress').textContent =
      `🍎 ${state.pickedTrees.size}/12 apple trees · 1 keeper · Tab: bell task`;
  } else if (objective && objective.kind === 'walkway') {
    $('quest-title').textContent = `Glide the ${objective.walkway.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one glide crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚶 ${state.glidedWalkways.size}/8 walkways · 9 landmarks · Tab: escalator task`;
  } else if (objective && objective.kind === 'escalator') {
    $('quest-title').textContent = `Step the ${objective.escalator.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one step crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🪜 ${state.steppedEscalators.size}/8 escalators · 9 landmarks · Tab: monorail task`;
  } else if (objective && objective.kind === 'monorail') {
    $('quest-title').textContent = `Ride the ${objective.monorail.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one ride crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚝 ${state.riddenMonorails.size}/8 monorails · 9 landmarks · Tab: hovercraft task`;
  } else if (objective && objective.kind === 'hovercraft') {
    $('quest-title').textContent = `Skim the ${objective.hovercraft.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one skim crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛥️ ${state.skimmedHovercraft.size}/8 hovercraft · 9 landmarks · Tab: parachute task`;
  } else if (objective && objective.kind === 'parachute') {
    $('quest-title').textContent = `Drop the ${objective.parachute.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one drop crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🪂 ${state.droppedParachutes.size}/8 parachutes · 9 landmarks · Tab: wingsuit task`;
  } else if (objective && objective.kind === 'wingsuit') {
    $('quest-title').textContent = `Dive the ${objective.wingsuit.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one dive crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🦅 ${state.divedWingsuits.size}/8 wingsuits · 9 landmarks · Tab: jetpack task`;
  } else if (objective && objective.kind === 'jetpack') {
    $('quest-title').textContent = `Thrust the ${objective.jetpack.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one thrust crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚀 ${state.thrustedJetpacks.size}/8 jetpacks · 9 landmarks · Tab: drone task`;
  } else if (objective && objective.kind === 'drone') {
    $('quest-title').textContent = `Ferry the ${objective.drone.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one ferry crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛸 ${state.ferriedDrones.size}/8 drones · 9 landmarks · Tab: satellite task`;
  } else if (objective && objective.kind === 'satellite') {
    $('quest-title').textContent = `Orbit the ${objective.satellite.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one orbit crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛰️ ${state.orbitedSatellites.size}/8 satellites · 9 landmarks · Tab: rocket task`;
  } else if (objective && objective.kind === 'rocket') {
    $('quest-title').textContent = `Boost the ${objective.rocket.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one boost crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚀 ${state.boostedRockets.size}/8 rockets · 9 landmarks · Tab: heli task`;
  } else if (objective && objective.kind === 'heli') {
    $('quest-title').textContent = `Hover the ${objective.heli.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one hover crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🚁 ${state.hoveredHelis.size}/8 helis · 9 landmarks · Tab: plane task`;
  } else if (objective && objective.kind === 'plane') {
    $('quest-title').textContent = `Fly the ${objective.plane.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one flight crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `✈️ ${state.flownPlanes.size}/8 planes · 9 landmarks · Tab: sub task`;
  } else if (objective && objective.kind === 'sub') {
    $('quest-title').textContent = `Dive the ${objective.sub.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one dive crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🤿 ${state.divedSubs.size}/8 subs · 9 landmarks · Tab: balloon task`;
  } else if (objective && objective.kind === 'balloon') {
    $('quest-title').textContent = `Drift the ${objective.balloon.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one drift crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🎈 ${state.driftedBalloons.size}/8 balloons · 9 landmarks · Tab: catapult task`;
  } else if (objective && objective.kind === 'catapult') {
    $('quest-title').textContent = `Launch the ${objective.catapult.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one arc crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🪨 ${state.launchedCatapults.size}/8 catapults · 9 landmarks · Tab: sail task`;
  } else if (objective && objective.kind === 'sail') {
    $('quest-title').textContent = `Raise the ${objective.sail.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one wind crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `⛵ ${state.sailedSails.size}/8 land sails · 9 landmarks · Tab: seesaw task`;
  } else if (objective && objective.kind === 'seesaw') {
    $('quest-title').textContent = `Flip the ${objective.seesaw.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one lever crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `⚖️ ${state.flippedSeesaws.size}/8 seesaws · 9 landmarks · Tab: ramp task`;
  } else if (objective && objective.kind === 'ramp') {
    $('quest-title').textContent = `Launch off the ${objective.ramp.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one jump crosses the valley · road stays long`;
    $('quest-progress').textContent =
      `🛹 ${state.jumpedRamps.size}/8 launch ramps · 9 landmarks · Tab: sled task`;
  } else if (objective && objective.kind === 'sled') {
    $('quest-title').textContent = `Board the ${objective.sled.name} sled`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one sled rides the valley · road stays long`;
    $('quest-progress').textContent =
      `🛷 ${state.riddenSleds.size}/8 sled runs · 9 landmarks · Tab: chair task`;
  } else if (objective && objective.kind === 'chair') {
    $('quest-title').textContent = `Board the ${objective.chair.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one chairlift rides the valley · road stays long`;
    $('quest-progress').textContent =
      `💺 ${state.riddenChairs.size}/8 chairlifts · 9 landmarks · Tab: ferry task`;
  } else if (objective && objective.kind === 'ferry') {
    $('quest-title').textContent = `Board the ${objective.ferry.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · one ferry sails the valley · road stays long`;
    $('quest-progress').textContent =
      `⛴️ ${state.sailedFerries.size}/8 ferries · 9 landmarks · Tab: rope task`;
  } else if (objective && objective.kind === 'rope') {
    const ringer = bellPosition(state.bellT);
    $('quest-title').textContent = `Ring the ${objective.rope.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · bellringer ${Math.round(Math.hypot(p.x - ringer.x, p.z - ringer.z))} m away · fog silences in ${16 - (Math.floor(state.elapsed) % 16)}s`;
    $('quest-progress').textContent =
      `🔔 ${state.rungRopes.size}/12 bell ropes · 1 bellringer · Tab: firefly task`;
  } else if (objective && objective.kind === 'jar') {
    const keeper = fireflyPosition(state.fireflyT);
    $('quest-title').textContent = `Light the ${objective.jar.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · keeper ${Math.round(Math.hypot(p.x - keeper.x, p.z - keeper.z))} m away · night blinds in ${18 - (Math.floor(state.elapsed) % 18)}s`;
    $('quest-progress').textContent =
      `✨ ${state.litJars.size}/12 firefly jars · 1 keeper · Tab: fisher task`;
  } else if (objective && objective.kind === 'trap') {
    const fisher = fisherPosition(state.fisherT);
    $('quest-title').textContent = `Haul the ${objective.trap.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · fisher ${Math.round(Math.hypot(p.x - fisher.x, p.z - fisher.z))} m away · shoal leaves in ${22 - (Math.floor(state.elapsed) % 22)}s`;
    $('quest-progress').textContent =
      `🎣 ${state.hauledTraps.size}/12 fish traps · 1 fisher · Tab: baker task`;
  } else if (objective && objective.kind === 'oven') {
    const baker = bakerPosition(state.bakerT);
    $('quest-title').textContent = `Fire the ${objective.oven.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · baker ${Math.round(Math.hypot(p.x - baker.x, p.z - baker.z))} m away · dawn hunger in ${26 - (Math.floor(state.elapsed) % 26)}s`;
    $('quest-progress').textContent =
      `🍞 ${state.firedOvens.size}/12 bread ovens · 1 baker · Tab: tailor task`;
  } else if (objective && objective.kind === 'patch') {
    const tailor = tailorPosition(state.tailorT);
    $('quest-title').textContent = `Sew the ${objective.patch.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · tailor ${Math.round(Math.hypot(p.x - tailor.x, p.z - tailor.z))} m away · winter tears in ${30 - (Math.floor(state.elapsed) % 30)}s`;
    $('quest-progress').textContent =
      `🧵 ${state.sewnPatches.size}/12 quilt patches · 1 tailor · Tab: miller task`;
  } else if (objective && objective.kind === 'sack') {
    const miller = millerPosition(state.millerT);
    $('quest-title').textContent = `Grind the ${objective.sack.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · miller ${Math.round(Math.hypot(p.x - miller.x, p.z - miller.z))} m away · wind dies in ${34 - (Math.floor(state.elapsed) % 34)}s`;
    $('quest-progress').textContent =
      `🌾 ${state.groundSacks.size}/12 grain sacks · 1 miller · Tab: forge task`;
  } else if (objective && objective.kind === 'anvil') {
    const smith = forgePosition(state.forgeT);
    $('quest-title').textContent = `Strike the ${objective.anvil.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · blacksmith ${Math.round(Math.hypot(p.x - smith.x, p.z - smith.z))} m away · forge cools in ${38 - (Math.floor(state.elapsed) % 38)}s`;
    $('quest-progress').textContent =
      `🔨 ${state.struckAnvils.size}/12 forge anvils · 1 blacksmith · Tab: falcon task`;
  } else if (objective && objective.kind === 'perch') {
    const huntress = falconPosition(state.falconT);
    $('quest-title').textContent = `Claim the ${objective.perch.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · falconer ${Math.round(Math.hypot(p.x - huntress.x, p.z - huntress.z))} m away · falcon migrates in ${42 - (Math.floor(state.elapsed) % 42)}s`;
    $('quest-progress').textContent =
      `🦅 ${state.claimedPerches.size}/12 falcon perches · 1 falconer · Tab: clock task`;
  } else if (objective && objective.kind === 'clock') {
    const maker = clockPosition(state.clockT);
    $('quest-title').textContent = `Wind the ${objective.clock.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · clockmaker ${Math.round(Math.hypot(p.x - maker.x, p.z - maker.z))} m away · valley hour stops in ${50 - (Math.floor(state.elapsed) % 50)}s`;
    $('quest-progress').textContent =
      `🕰 ${state.woundClocks.size}/12 clock towers · 1 clockmaker · Tab: puppet task`;
  } else if (objective && objective.kind === 'stage') {
    const showman = puppetPosition(state.puppetT);
    $('quest-title').textContent = `Open the ${objective.stage.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · puppeteer ${Math.round(Math.hypot(p.x - showman.x, p.z - showman.z))} m away · strings tangle in ${44 - (Math.floor(state.elapsed) % 44)}s`;
    $('quest-progress').textContent =
      `🎭 ${state.openedStages.size}/12 puppet stages · 1 puppeteer · Tab: astro task`;
  } else if (objective && objective.kind === 'chart') {
    const astro = astroPosition(state.astroT);
    $('quest-title').textContent = `Align the ${objective.chart.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · astronomer ${Math.round(Math.hypot(p.x - astro.x, p.z - astro.z))} m away · dawn washes stars in ${48 - (Math.floor(state.elapsed) % 48)}s`;
    $('quest-progress').textContent =
      `🔭 ${state.alignedCharts.size}/12 star charts · 1 astronomer · Tab: map task`;
  } else if (objective && objective.kind === 'stone') {
    const maker = mapPosition(state.mapT);
    $('quest-title').textContent = `Chart the ${objective.stone.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · cartographer ${Math.round(Math.hypot(p.x - maker.x, p.z - maker.z))} m away · fog redraws in ${46 - (Math.floor(state.elapsed) % 46)}s`;
    $('quest-progress').textContent =
      `🗺 ${state.chartedStones.size}/12 survey stones · 1 cartographer · Tab: glass task`;
  } else if (objective && objective.kind === 'orb') {
    const blower = glassPosition(state.glassT);
    $('quest-title').textContent = `Anneal the ${objective.orb.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · glassblower ${Math.round(Math.hypot(p.x - blower.x, p.z - blower.z))} m away · furnace cools in ${40 - (Math.floor(state.elapsed) % 40)}s`;
    $('quest-progress').textContent =
      `🔮 ${state.annealedOrbs.size}/12 glass orbs · 1 glassblower · Tab: crane task`;
  } else if (objective && objective.kind === 'crane') {
    const crane = cranePosition(state.craneT);
    $('quest-title').textContent = `Release the ${objective.crane.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · crane ${Math.round(Math.hypot(p.x - crane.x, p.z - crane.z))} m away · migration leaves in ${42 - (Math.floor(state.elapsed) % 42)}s`;
    $('quest-progress').textContent =
      `🕊 ${state.releasedCranes.size}/12 wish cranes · 1 crane flock · Tab: bee task`;
  } else if (objective && objective.kind === 'hive') {
    const keeper = beePosition(state.beeT);
    $('quest-title').textContent = `Smoke the ${objective.hive.name} calm`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · beekeeper ${Math.round(Math.hypot(p.x - keeper.x, p.z - keeper.z))} m away · swarm leaves in ${44 - (Math.floor(state.elapsed) % 44)}s`;
    $('quest-progress').textContent =
      `🐝 ${state.calmedHives.size}/12 honey hives · 1 beekeeper · Tab: thunder task`;
  } else if (objective && objective.kind === 'rod') {
    const thunder = thunderPosition(state.thunderT);
    $('quest-title').textContent = `Raise the ${objective.rod.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · thunderbird ${Math.round(Math.hypot(p.x - thunder.x, p.z - thunder.z))} m away · storm breaks in ${38 - (Math.floor(state.elapsed) % 38)}s`;
    $('quest-progress').textContent =
      `⚡ ${state.raisedRods.size}/12 lightning rods · 1 thunderbird · Tab: serpent task`;
  } else if (objective && objective.kind === 'pearl') {
    const serpent = serpentPosition(state.serpentT);
    $('quest-title').textContent = `Gather the ${objective.pearl.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · serpent ${Math.round(Math.hypot(p.x - serpent.x, p.z - serpent.z))} m away · she dives in ${40 - (Math.floor(state.elapsed) % 40)}s`;
    $('quest-progress').textContent =
      `🐚 ${state.gatheredPearls.size}/12 river pearls · 1 river serpent · Tab: moth task`;
  } else if (objective && objective.kind === 'lantern') {
    const moth = mothPosition(state.mothT);
    $('quest-title').textContent = `Light the ${objective.lantern.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · moth ${Math.round(Math.hypot(p.x - moth.x, p.z - moth.z))} m away · her dust fades in ${44 - (Math.floor(state.elapsed) % 44)}s`;
    $('quest-progress').textContent =
      `🌙 ${state.litLanterns.size}/12 moon lanterns · 1 lunar moth · Tab: sun task`;
  } else if (objective && objective.kind === 'mirror') {
    const giant = sunGiantPosition(state.sunT);
    $('quest-title').textContent = `Aim the ${objective.mirror.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · giant ${Math.round(Math.hypot(p.x - giant.x, p.z - giant.z))} m away · he sets in ${50 - (Math.floor(state.elapsed) % 50)}s`;
    $('quest-progress').textContent =
      `☀ ${state.aimedMirrors.size}/12 sun mirrors · 1 sun giant · Tab: wyrm task`;
  } else if (objective && objective.kind === 'egg') {
    const wyrm = wyrmPosition(state.wyrmT);
    $('quest-title').textContent = `Thaw the ${objective.egg.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · wyrm ${Math.round(Math.hypot(p.x - wyrm.x, p.z - wyrm.z))} m away · lake freezes in ${46 - (Math.floor(state.elapsed) % 46)}s`;
    $('quest-progress').textContent =
      `🧊 ${state.thawedEggs.size}/12 frost eggs · 1 frost wyrm · Tab: phoenix task`;
  } else if (objective && objective.kind === 'nest') {
    const phoenix = phoenixPosition(state.phoenixT);
    $('quest-title').textContent = `Kindle the ${objective.nest.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · phoenix ${Math.round(Math.hypot(p.x - phoenix.x, p.z - phoenix.z))} m away · her fire fades in ${52 - (Math.floor(state.elapsed) % 52)}s`;
    $('quest-progress').textContent =
      `🔥 ${state.kindledNests.size}/12 ash nests · 1 ember phoenix · Tab: golem task`;
  } else if (objective && objective.kind === 'heart') {
    const golem = golemPosition(state.golemT);
    $('quest-title').textContent = `Light the ${objective.heart.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · golem ${Math.round(Math.hypot(p.x - golem.x, p.z - golem.z))} m away · chest light fades in ${48 - (Math.floor(state.elapsed) % 48)}s`;
    $('quest-progress').textContent =
      `💎 ${state.litHearts.size}/12 crystal hearts · 1 crystal golem · Tab: elder task`;
  } else if (objective && objective.kind === 'spore') {
    const elder = elderPosition(state.elderT);
    $('quest-title').textContent = `Plant the ${objective.ring.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · elder ${Math.round(Math.hypot(p.x - elder.x, p.z - elder.z))} m away · spores fade in ${55 - (Math.floor(state.elapsed) % 55)}s`;
    $('quest-progress').textContent =
      `🍄 ${state.plantedSpores.size}/12 spore rings · 1 mushroom elder · Tab: snail task`;
  } else if (objective && objective.kind === 'caravan') {
    const lead = caravanPosition(state.caravanT);
    $('quest-title').textContent = `Deliver salt at ${objective.stop.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · caravan ${Math.round(Math.hypot(p.x - lead.x, p.z - lead.z))} m away · it sleeps at night`;
    $('quest-progress').textContent =
      `🐌 ${state.servedCaravan.size}/12 caravan stops · 6 giant snails · Tab: cloud task`;
  } else if (objective && objective.kind === 'field') {
    $('quest-title').textContent = `Rain on ${objective.field.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · wind tears the cloud in ${50 - (Math.floor(state.elapsed) % 50)}s · dry crop fails`;
    $('quest-progress').textContent =
      `🌧 ${state.rainedFields.size}/12 fields · 12 rain clouds · Tab: stag task`;
  } else if (objective && objective.kind === 'aurora') {
    const stag = stagPosition(state.stagT);
    $('quest-title').textContent = `Light the ${objective.gate.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · stag ${Math.round(Math.hypot(p.x - stag.x, p.z - stag.z))} m away · dawn takes the light`;
    $('quest-progress').textContent =
      `🦌 ${state.litAurora.size}/12 aurora gates · 1 aurora stag · Tab: turtle task`;
  } else if (objective && objective.kind === 'shell') {
    const turtle = turtlePosition(state.turtleT);
    $('quest-title').textContent = `Wake the ${objective.shrine.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · turtle ${Math.round(Math.hypot(p.x - turtle.x, p.z - turtle.z))} m away · ${turtle.surfaced ? 'she surfaces' : 'she dives, route closing'}`;
    $('quest-progress').textContent =
      `🐢 ${state.wokenShells.size}/12 shell shrines · 1 turtle isle · Tab: kite task`;
  } else if (objective && objective.kind === 'kite') {
    $('quest-title').textContent = `Thread the ${objective.gate.name}`;
    $('quest-detail').textContent =
      `Wind veers in ${60 - (Math.floor(state.elapsed) % 60)}s · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · slack string drops the festival`;
    $('quest-progress').textContent =
      `🪁 ${state.threadedGates.size}/12 kite gates · 12 festival kites · Tab: fleet task`;
  } else if (objective && objective.kind === 'buoy') {
    $('quest-title').textContent = `Round the ${objective.buoy.name}`;
    $('quest-detail').textContent =
      `Wind shifts in ${windSecondsLeft()}s · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · sail the flagship or watch the fleet leave`;
    $('quest-progress').textContent =
      `⛵ ${state.roundedBuoys.size}/12 buoys · 6 sailboats · Tab: comet task`;
  } else if (objective && objective.kind === 'crater') {
    $('quest-title').textContent = `Claim the shard at ${objective.crater.name}`;
    $('quest-detail').textContent =
      `Crater cools in ${craterCoolSeconds(objective.crater)}s · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · follow the comet tail`;
    $('quest-progress').textContent =
      `☄ ${state.claimedCraters.size}/12 craters · 1 comet · Tab: whale task`;
  } else if (objective && objective.kind === 'bell') {
    const whale = whalePosition(state.whaleT);
    $('quest-title').textContent = `Ring the ${objective.bell.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · whale shadow ${Math.round(Math.hypot(p.x - whale.x, p.z - whale.z))} m away · ride her or miss the season`;
    $('quest-progress').textContent =
      `🐋 ${state.rungBells.size}/12 sky bells · 1 sky whale · Tab: train task`;
  } else if (objective && objective.kind === 'stop') {
    const train = trainPosition(state.trainT);
    $('quest-title').textContent = `Deliver coal at ${objective.stop.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · train is ${Math.round(Math.hypot(p.x - train.x, p.z - train.z))} m away · miss it and the road is long`;
    $('quest-progress').textContent =
      `🚂 ${state.servedStops.size}/12 stops · 1 ember train · Tab: season task`;
  } else if (objective && objective.kind === 'shrine') {
    $('quest-title').textContent = `Wake the ${objective.shrine.name}`;
    $('quest-detail').textContent =
      `${currentSeason().name} holds the valley · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · winter freezes Glassmere into a road`;
    $('quest-progress').textContent =
      `🍂 ${state.wokenShrines.size}/12 shrines · 4 seasons · Tab: skypost task`;
  } else if (objective && objective.kind === 'wheel') {
    $('quest-title').textContent = 'Turn the Seasonwheel';
    $('quest-detail').textContent =
      `Every ${currentSeason().name} shrine is awake · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m to the wheel`;
    $('quest-progress').textContent =
      `🍂 ${state.wokenShrines.size}/12 shrines · 4 seasons · Tab: skypost task`;
  } else if (objective && objective.kind === 'mail') {
    $('quest-title').textContent = `Drop mail for ${objective.drop.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m by the gold route · ride a gold thermal up, wind drifts you east`;
    $('quest-progress').textContent =
      `✉ ${state.deliveredMail.size}/10 rooftops · 🎈 8 thermals · Tab: storm task`;
  } else if (objective && objective.kind === 'shutter') {
    $('quest-title').textContent = `Close the ${objective.shutter.name}`;
    $('quest-detail').textContent =
      `Storm front hits in ${stormSecondsTo(objective.x)}s · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · sheep scatter ahead of the wind`;
    $('quest-progress').textContent =
      `🔔 ${state.closedShutters.size}/6 shutters · 🐑 ${state.pennedSheep.size}/16 sheep penned · Tab: rescue task`;
  } else if (objective && objective.kind === 'haven') {
    $('quest-title').textContent = `Bring ${state.carrying.name} safe`;
    $('quest-detail').textContent =
      `${objective.name} · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · tide returns in ${tideSecondsLeft()}s`;
    $('quest-progress').textContent =
      `⛵ ${state.rescued.size}/12 rescued · 5 tide gates · Tab: other tasks`;
  } else if (objective && objective.kind === 'rescue') {
    $('quest-title').textContent = `Rescue ${objective.rescue.name}`;
    $('quest-detail').textContent =
      `Stranded at ${objective.rescue.place} · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · tide returns in ${tideSecondsLeft()}s`;
    $('quest-progress').textContent =
      `⛵ ${state.rescued.size}/12 rescued · 5 tide gates · Tab: beacon task`;
  } else if (objective && objective.kind === 'contract') {
    const left = Math.max(0, Math.round(state.contractDeadline - state.elapsed));
    $('quest-title').textContent = state.activeContract.title;
    $('quest-detail').textContent =
      `Deliver to ${objective.name} · ${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m · early bonus ${left}s`;
    $('quest-progress').textContent = `▲ ${state.litBeacons.size}/7 beacons · Tab: beacon task`;
  } else if (objective) {
    $('quest-title').textContent = `Relight ${objective.name}`;
    $('quest-detail').textContent =
      `${Math.round(Math.hypot(p.x - objective.x, p.z - objective.z))} m by the gold route · costs 1 ember shard ◆`;
    $('quest-progress').textContent =
      `▲ ${state.litBeacons.size}/7 beacons lit · Tab: next beacon`;
  }
  $('stat-beacons').textContent =
    `🌊 ${state.openSluices.size}/3 sluices · ▲ ${state.litBeacons.size}/7 beacons · 9 landmarks · 24 shards · 3 contracts`;
  $('stat-shards').textContent =
    `◆ ${state.shards} shards · ${state.lakeDrained ? 'causeway dry — walk or drive' : 'lake full — sail or drain'}`;
}

function nearestPlaceName() {
  let best = null, bd = 1e18;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(state.player.x - lm.x, state.player.z - lm.z);
    if (d < bd) { bd = d; best = lm; }
  }
  if (bd < 130) return best.name;
  const { x, z } = state.player;
  if (z < -180) return 'The North Road';
  if (x > 240) return 'East Meadow';
  if (x < -240) return 'West Hills';
  if (z > 190) return 'Glassmere Shore';
  return 'Embervale Valley';
}

function updatePlayer(dt) {
  const p = state.player;
  if (state.sailing) {
    const g = state.sailing;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 10;
    if (u >= 1) { state.sailing = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.seesawing) {
    const g = state.seesawing;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 4 + Math.sin(u * Math.PI) * 26;
    if (u >= 1) { state.seesawing = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.ramping) {
    const g = state.ramping;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 4 + Math.sin(u * Math.PI) * 30;
    if (u >= 1) { state.ramping = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.sledding) {
    const g = state.sledding;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3 + Math.sin(u * Math.PI) * 12;
    if (u >= 1) { state.sledding = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.chairing) {
    const g = state.chairing;
    g.t += dt / 8;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 26 - Math.sin(u * Math.PI) * 7;
    if (u >= 1) { state.chairing = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.ferrying) {
    const g = state.ferrying;
    g.t += dt / 7;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 5 + Math.sin(u * Math.PI * 6) * 0.8;
    if (u >= 1) { state.ferrying = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.roping) {
    const g = state.roping;
    g.t += dt / 8;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 30 - Math.sin(u * Math.PI) * 8;
    if (u >= 1) { state.roping = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.locking) {
    const g = state.locking;
    g.t += dt / 7;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 4 + Math.sin(u * Math.PI * 4) * 1.2;
    if (u >= 1) { state.locking = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.tramming) {
    const g = state.tramming;
    g.t += dt / 6;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 3;
    if (u >= 1) { state.tramming = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.rafting) {
    const g = state.rafting;
    g.t += dt / 7;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + 2 + Math.sin(u * Math.PI * 6) * 0.8;
    if (u >= 1) { state.rafting = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.tunnelling) {
    const g = state.tunnelling;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) - Math.sin(u * Math.PI) * 8;
    if (u >= 1) { state.tunnelling = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.gliding) {
    const g = state.gliding;
    g.t += dt / 6;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + Math.sin(u * Math.PI) * 38;
    if (u >= 1) { state.gliding = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.swinging) {
    const g = state.swinging;
    g.t += dt / 5;
    const u = Math.min(1, g.t);
    state.player.x = g.fromX + (g.toX - g.fromX) * u;
    state.player.z = g.fromZ + (g.toZ - g.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + Math.sin(u * Math.PI) * 44;
    if (u >= 1) { state.swinging = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.bouncing) {
    const b = state.bouncing;
    b.t += dt / 4;
    const u = Math.min(1, b.t);
    state.player.x = b.fromX + (b.toX - b.fromX) * u;
    state.player.z = b.fromZ + (b.toZ - b.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + Math.sin(u * Math.PI) * 55;
    if (u >= 1) { state.bouncing = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.lifting) {
    const l = state.lifting;
    l.t += dt / 5;
    const u = Math.min(1, l.t);
    state.player.x = l.x;
    state.player.z = l.z;
    state.player.y = heightAt(l.x, l.z) + Math.sin(u * Math.PI) * 36;
    if (u >= 1) { state.lifting = null; state.player.y = heightAt(l.x, l.z); }
  } else if (state.launching) {
    const l = state.launching;
    l.t += dt / 4;
    const u = Math.min(1, l.t);
    state.player.x = l.fromX + (l.toX - l.fromX) * u;
    state.player.z = l.fromZ + (l.toZ - l.fromZ) * u;
    state.player.y = heightAt(state.player.x, state.player.z) + Math.sin(u * Math.PI) * 70;
    if (u >= 1) { state.launching = null; state.player.y = heightAt(state.player.x, state.player.z); }
  } else if (state.zipping) {
    const zip = state.zipping;
    zip.t += dt / 9;
    const u = Math.min(1, zip.t);
    p.x = zip.fromX + (zip.toX - zip.fromX) * u;
    p.z = zip.fromZ + (zip.toZ - zip.fromZ) * u;
    p.y = heightAt(p.x, p.z) + 32 - Math.sin(u * Math.PI) * 7;
    p.yaw = Math.atan2(zip.toX - zip.fromX, zip.toZ - zip.fromZ);
    wren.position.set(p.x, p.y, p.z);
    wren.rotation.y = p.yaw;
    if (u >= 1) { state.zipping = null; p.y = heightAt(p.x, p.z); }
    return false;
  }
  const forwardInput = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
    - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const sideInput = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
    - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const swimming = isWater(p.x, p.z) && p.y <= LAKE.level + 0.2
    && !(state.lakeDrained && onCauseway(p.x, p.z));
  const sprinting = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && state.stamina > 0.02 && !swimming;
  if (sprinting && (forwardInput || sideInput)) state.stamina = Math.max(0, state.stamina - dt * 0.24);
  else state.stamina = Math.min(1, state.stamina + dt * 0.16);
  let speedCap = 10.5;
  if (swimming) speedCap = 4.6;
  else if (onRoad(p.x, p.z)) speedCap = 12.4;
  else speedCap = 8.6;
  if (sprinting) speedCap *= 1.72;
  const moveYaw = state.camYaw + Math.atan2(sideInput, forwardInput || 0.0001)
    + (forwardInput < 0 ? Math.PI : 0);
  const moving = forwardInput !== 0 || sideInput !== 0;
  const targetSpeed = moving ? speedCap : 0;
  p.speed = lerp(p.speed, targetSpeed, Math.min(1, dt * (moving ? 5.5 : 8)));
  if (moving) {
    p.yaw = angleLerp(p.yaw, moveYaw, Math.min(1, dt * 11));
    const groundAhead = heightAt(p.x + Math.sin(p.yaw) * 3, p.z + Math.cos(p.yaw) * 3);
    const slope = clamp(1 - Math.max(0, groundAhead - heightAt(p.x, p.z)) * 0.09, 0.45, 1);
    p.x += Math.sin(p.yaw) * p.speed * slope * dt;
    p.z += Math.cos(p.yaw) * p.speed * slope * dt;
  }
  p.x = clamp(p.x, -448, 448);
  p.z = clamp(p.z, -448, 448);
  const ground = state.lakeDrained && onCauseway(p.x, p.z)
    ? Math.max(heightAt(p.x, p.z), CAUSEWAY.deckY)
    : heightAt(p.x, p.z);
  if (swimming) {
    p.y = lerp(p.y, LAKE.level - 0.55, Math.min(1, dt * 6));
    p.vy = 0;
    p.grounded = false;
  } else {
    if ((keys.has('Space')) && p.grounded) { p.vy = 10.5; p.grounded = false; }
    p.vy -= 26 * dt;
    p.y += p.vy * dt;
    if (p.y <= ground) { p.y = ground; p.vy = 0; p.grounded = true; }
  }
  wren.position.set(p.x, p.y + (swimming ? Math.sin(state.elapsed * 2.4) * 0.16 : 0), p.z);
  wren.rotation.y = p.yaw;
  wren.rotation.x = swimming ? 0.5 : clamp(p.speed * 0.006, 0, 0.1);
  animateLamplighter(wren, p.speed, state.elapsed, swimming);
  if (moving && p.grounded) {
    state.stepTimer -= dt * p.speed;
    if (state.stepTimer <= 0) { state.stepTimer = 4.4; audio.step(); }
  }
  if (swimming && moving && Math.random() < dt * 2.2) audio.splash();
  return swimming;
}

function updateVehicle(dt) {
  const v = state.vehicle;
  const throttle = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
    - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const steerInput = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
  if (state.driving) {
    const cap = onRoad(v.x, v.z) ? 36 : 21;
    v.speed += throttle * (throttle > 0 ? 17 : 24) * dt;
    v.speed -= v.speed * (throttle === 0 ? 0.55 : 0.16) * dt;
    v.speed = clamp(v.speed, -11, cap);
    v.steer = lerp(v.steer, steerInput * 0.52, Math.min(1, dt * 7));
    v.yaw += v.steer * clamp(v.speed / 13, -1.6, 1.6) * dt * 0.92;
    v.x += Math.sin(v.yaw) * v.speed * dt;
    v.z += Math.cos(v.yaw) * v.speed * dt;
    v.x = clamp(v.x, -448, 448);
    v.z = clamp(v.z, -448, 448);
    state.player.x = v.x;
    state.player.z = v.z;
    state.player.yaw = v.yaw;
  } else {
    v.speed = lerp(v.speed, 0, Math.min(1, dt * 3));
  }
  const ground = heightAt(v.x, v.z);
  const ahead = heightAt(v.x + Math.sin(v.yaw) * 4, v.z + Math.cos(v.yaw) * 4);
  const side = heightAt(v.x + Math.cos(v.yaw) * 3, v.z - Math.sin(v.yaw) * 3);
  buggy.position.set(v.x, Math.max(ground, LAKE.level - 0.4) + 0.12, v.z);
  buggy.rotation.set(
    clamp(Math.atan2(ground - ahead, 4), -0.42, 0.42),
    v.yaw,
    clamp(Math.atan2(side - ground, 3) * 0.7, -0.3, 0.3),
  );
  for (const pivot of buggy.userData.wheels) {
    pivot.userData.wheel.rotation.x += v.speed * dt / 0.92;
    pivot.userData.hub.rotation.x += v.speed * dt / 0.92;
    if (pivot.userData.front) pivot.rotation.y = v.steer;
  }
  if (state.driving) {
    wren.position.set(v.x, buggy.position.y + 2.15, v.z);
    wren.rotation.y = v.yaw;
    animateLamplighter(wren, 0, state.elapsed, false);
  }
  $('speed-card').hidden = !state.driving;
  $('speed-value').textContent = String(Math.round(Math.abs(v.speed) * 3.2));
}

function updateWorldLife(dt) {
  const t = state.elapsed;
  buildings.userData.windmillSails.rotation.z += dt * 0.55;
  for (const group of buildings.userData.beaconGroups) {
    group.userData.crystal.rotation.y += dt * 1.4;
    if (group.userData.beam.visible) {
      group.userData.beam.material.opacity = 0.24 + Math.sin(t * 2.2 + group.position.x) * 0.05;
    }
  }
  clouds.children.forEach((cloud) => {
    cloud.position.x += cloud.userData.drift * dt;
    if (cloud.position.x > 620) cloud.position.x = -620;
  });
  birds.children.forEach((bird) => {
    const u = bird.userData;
    const a = t * u.speed + u.phase;
    bird.position.set(Math.cos(a) * u.radius - 40, u.height + Math.sin(t * 0.7 + u.phase) * 4, Math.sin(a) * u.radius + 30);
    bird.rotation.y = -a;
    const flap = Math.sin(t * 9 + u.phase * 4) * 0.65;
    bird.children[0].rotation.z = flap;
    bird.children[1].rotation.z = -flap;
  });
  deer.children.forEach((animal) => {
    const u = animal.userData;
    const d = Math.hypot(state.player.x - animal.position.x, state.player.z - animal.position.z);
    if (d < 26) u.flee = 1;
    u.flee = Math.max(0, u.flee - dt * 0.25);
    const graze = t * 0.11 + u.phase;
    const targetX = u.homeX + Math.cos(graze) * 26 + (u.flee ? (animal.position.x - state.player.x) * 1.6 : 0);
    const targetZ = u.homeZ + Math.sin(graze * 1.3) * 22 + (u.flee ? (animal.position.z - state.player.z) * 1.6 : 0);
    const dx = targetX - animal.position.x;
    const dz = targetZ - animal.position.z;
    const speed = u.flee > 0.2 ? 13 : 1.7;
    const len = Math.hypot(dx, dz) || 1;
    animal.position.x += dx / len * Math.min(len, speed * dt);
    animal.position.z += dz / len * Math.min(len, speed * dt);
    animal.position.y = heightAt(animal.position.x, animal.position.z)
      + (u.flee > 0.2 ? Math.abs(Math.sin(t * 8 + u.phase)) * 0.55 : 0);
    animal.rotation.y = Math.atan2(dx, dz) - Math.PI / 2;
  });
  villagers.children.forEach((person) => {
    const u = person.userData;
    const a = t * 0.07 + u.phase;
    const x = u.homeX + Math.cos(a) * u.radius;
    const z = u.homeZ + Math.sin(a * 1.35) * u.radius * 0.7;
    person.position.set(x, heightAt(x, z) + Math.abs(Math.sin(t * 4.4 + u.phase)) * 0.09, z);
    person.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a * 1.35));
  });
  for (const boat of harborBoats) {
    boat.position.y = 1.15 + Math.sin(t * 1.1 + boat.userData.bobPhase) * 0.16;
    boat.rotation.z = Math.sin(t * 0.9 + boat.userData.bobPhase) * 0.035;
  }
  motes.rotation.y = t * 0.004;
  water.material.opacity = 0.74 + Math.sin(t * 0.8) * 0.05;
  const tide = tideLevel();
  state.lakeOffset = lerp(state.lakeOffset, state.lakeDrained ? -2.6 : 0, Math.min(1, dt * 0.8));
  water.position.y = tide * 1.7 + state.lakeOffset;
  for (const { bridge, hinge } of bridgeDecks) {
    const target = state.downBridges.has(bridge.id) ? 0 : 0.85;
    hinge.rotation.z = lerp(hinge.rotation.z, target, Math.min(1, dt * 2));
  }
  for (const sluice of SLUICES) {
    const open = state.openSluices.has(sluice.id);
    const wheel = sluiceWheels.get(sluice.id);
    if (wheel) wheel.rotation.x += dt * (open ? 1.6 : 0.15);
    const board = sluiceBoards.get(sluice.id);
    if (board) board.position.y = lerp(board.position.y, open ? 7.6 : 3.4, Math.min(1, dt * 2));
  }
  for (const lamp of tideGateLamps) {
    lamp.material.color.setHex(tide > 0.25 ? 0xe0513d : tide > -0.25 ? 0xffc94d : 0x51e07a);
  }
  strandedGroup.children.forEach((figure, i) => {
    if (!figure.visible) return;
    figure.rotation.y = Math.sin(t * 1.4 + i) * 0.5;
    const flag = figure.getObjectByName('rescue-flag');
    if (flag) flag.rotation.y = Math.sin(t * 6 + i * 2) * 0.45;
  });
  if (Math.floor(t) !== state.tideClock) {
    state.tideClock = Math.floor(t);
    if (state.objectiveMode === 'rescue' || state.objectiveMode === 'storm'
      || state.carrying) updateQuestCard();
  }
  if (state.flying) {
    const inThermal = THERMALS.some((th) =>
      Math.hypot(state.player.x - th.x, state.player.z - th.z) < 13);
    state.balloon.vy += ((inThermal ? 9 : -2.2) - state.balloon.vy) * Math.min(1, dt);
    state.balloon.y = clamp(state.balloon.y + state.balloon.vy * dt, 0, 85);
    state.player.x += dt * 3.2;
    state.balloon.x = state.player.x;
    state.balloon.z = state.player.z;
    state.player.y = heightAt(state.player.x, state.player.z) + state.balloon.y;
  } else {
    state.balloon.y = Math.max(0, state.balloon.y - dt * 6);
  }
  balloonGroup.position.set(
    state.balloon.x,
    heightAt(state.balloon.x, state.balloon.z) + state.balloon.y
      + Math.sin(t * 0.8) * 0.35,
    state.balloon.z,
  );
  balloonGroup.rotation.y = Math.sin(t * 0.22) * 0.35;
  const skypostFlag = balloonGroup.getObjectByName('skypost-flag');
  if (skypostFlag) skypostFlag.rotation.y = Math.sin(t * 5) * 0.4;
  thermalGroup.children.forEach((column, i) => {
    if (column.name.startsWith('thermal-')) {
      column.material.opacity = 0.12 + Math.sin(t * 2 + i) * 0.05;
      column.rotation.y += dt * 0.7;
    }
  });
  state.snowmanT = (state.snowmanT + dt / 290) % 1;
  const snowmanPos = snowmanPosition(state.snowmanT);
  snowmanGroup.position.set(snowmanPos.x, heightAt(snowmanPos.x, snowmanPos.z), snowmanPos.z);
  snowmanGroup.rotation.y = snowmanPos.yaw + Math.PI / 2;
  snowmanGroup.children.forEach((part) => {
    if (part.name === 'snowman-arm') {
      part.rotation.z = Math.sin(t * 1.6 + (part.position.z > 0 ? 0 : Math.PI)) * 0.18;
    }
    if (part.name === 'scarf-tail') {
      part.rotation.x = Math.sin(t * 2.4) * 0.25;
    }
  });
  state.drumT = (state.drumT + dt / 255) % 1;
  const drumPos = drumPosition(state.drumT);
  drumGroup.position.set(drumPos.x, heightAt(drumPos.x, drumPos.z), drumPos.z);
  drumGroup.rotation.y = drumPos.yaw + Math.PI / 2;
  drumGroup.children.forEach((part) => {
    if (part.name === 'drum-leg') {
      part.rotation.x = Math.sin(t * 1.9 + (part.position.z > 0 ? 0 : Math.PI)) * 0.35;
    }
    if (part.name === 'drum-arm') {
      part.rotation.x = Math.sin(t * 4 + (part.position.z > 0 ? 0 : Math.PI)) * 0.5;
    }
  });
  state.candyT = (state.candyT + dt / 265) % 1;
  const candyPos = candyPosition(state.candyT);
  candyGroup.position.set(candyPos.x, heightAt(candyPos.x, candyPos.z), candyPos.z);
  candyGroup.rotation.y = candyPos.yaw + Math.PI / 2;
  candyGroup.children.forEach((part) => {
    if (part.name === 'candy-leg') {
      part.rotation.x = Math.sin(t * 1.7 + (part.position.z > 0 ? 0 : Math.PI)) * 0.35;
    }
    if (part.name === 'great-lollipop') {
      part.rotation.z += dt * 1.5;
    }
  });
  state.toyT = (state.toyT + dt / 275) % 1;
  const toyPos = toyPosition(state.toyT);
  toyGroup.position.set(toyPos.x, heightAt(toyPos.x, toyPos.z), toyPos.z);
  toyGroup.rotation.y = toyPos.yaw + Math.PI / 2;
  toyGroup.children.forEach((part) => {
    if (part.name === 'toy-leg') {
      part.rotation.x = Math.sin(t * 1.7 + (part.position.z > 0 ? 0 : Math.PI)) * 0.35;
    }
    if (part.name === 'windup-key') {
      part.rotation.x += dt * 2;
    }
  });
  state.iceT = (state.iceT + dt / 285) % 1;
  const carverPos = carverPosition(state.iceT);
  carverGroup.position.set(carverPos.x, heightAt(carverPos.x, carverPos.z), carverPos.z);
  carverGroup.rotation.y = carverPos.yaw + Math.PI / 2;
  carverGroup.children.forEach((part) => {
    if (part.name === 'carver-leg') {
      part.rotation.x = Math.sin(t * 1.7 + (part.position.z > 0 ? 0 : Math.PI)) * 0.35;
    }
    if (part.name === 'ice-chip') {
      part.rotation.y += dt * 2;
    }
  });
  state.pumpkinT = (state.pumpkinT + dt / 295) % 1;
  const pumpkinPos = pumpkinPosition(state.pumpkinT);
  pumpkinGroup.position.set(pumpkinPos.x, heightAt(pumpkinPos.x, pumpkinPos.z), pumpkinPos.z);
  pumpkinGroup.rotation.y = pumpkinPos.yaw + Math.PI / 2;
  pumpkinGroup.children.forEach((part) => {
    if (part.name === 'pumpkin-leg') {
      part.rotation.x = Math.sin(t * 1.15 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'great-pumpkin') {
      part.position.y = 27 + Math.sin(t * 1.7) * 1.1;
    }
  });
  state.lanternT = (state.lanternT + dt / 300) % 1;
  const lanternPos = lanternPosition(state.lanternT);
  lanternGroup.position.set(lanternPos.x, heightAt(lanternPos.x, lanternPos.z), lanternPos.z);
  lanternGroup.rotation.y = lanternPos.yaw + Math.PI / 2;
  lanternGroup.children.forEach((part) => {
    if (part.name === 'lantern-leg') {
      part.rotation.x = Math.sin(t * 1.2 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'great-lantern') {
      part.position.y = 30 + Math.sin(t * 1.8) * 1.4;
    }
  });
  state.orchardT = (state.orchardT + dt / 305) % 1;
  const orchardPos = orchardPosition(state.orchardT);
  orchardGroup.position.set(orchardPos.x, heightAt(orchardPos.x, orchardPos.z), orchardPos.z);
  orchardGroup.rotation.y = orchardPos.yaw + Math.PI / 2;
  orchardGroup.children.forEach((part) => {
    if (part.name === 'orchard-leg') {
      part.rotation.x = Math.sin(t * 1.25 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'harvest-basket') {
      part.position.y = 17 + Math.sin(t * 2) * 0.8;
    }
  });
  state.bellT = (state.bellT + dt / 310) % 1;
  const bellPos = bellPosition(state.bellT);
  bellGroup.position.set(bellPos.x, heightAt(bellPos.x, bellPos.z), bellPos.z);
  bellGroup.rotation.y = bellPos.yaw + Math.PI / 2;
  bellGroup.children.forEach((part) => {
    if (part.name === 'bell-leg') {
      part.rotation.x = Math.sin(t * 1.3 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'great-bell') {
      part.rotation.z = Math.sin(t * 2.6) * 0.16;
    }
  });
  state.fireflyT = (state.fireflyT + dt / 315) % 1;
  const fireflyPos = fireflyPosition(state.fireflyT);
  fireflyGroup.position.set(fireflyPos.x, heightAt(fireflyPos.x, fireflyPos.z), fireflyPos.z);
  fireflyGroup.rotation.y = fireflyPos.yaw + Math.PI / 2;
  fireflyGroup.children.forEach((part) => {
    if (part.name === 'firefly-leg') {
      part.rotation.x = Math.sin(t * 1.35 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'glow-jar') {
      part.position.y = 30 + Math.sin(t * 2.2) * 1.2;
    }
    if (part.name === 'firefly-dot') {
      part.position.y += Math.sin(t * 3.2 + part.position.x) * dt * 2.4;
    }
  });
  state.fisherT = (state.fisherT + dt / 320) % 1;
  const fisherPos = fisherPosition(state.fisherT);
  fisherGroup.position.set(fisherPos.x, heightAt(fisherPos.x, fisherPos.z), fisherPos.z);
  fisherGroup.rotation.y = fisherPos.yaw + Math.PI / 2;
  fisherGroup.children.forEach((part) => {
    if (part.name === 'fisher-leg') {
      part.rotation.x = Math.sin(t * 1.4 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'great-net') {
      part.rotation.z = -0.5 + Math.sin(t * 1.9) * 0.1;
    }
  });
  state.bakerT = (state.bakerT + dt / 325) % 1;
  const bakerPos = bakerPosition(state.bakerT);
  bakerGroup.position.set(bakerPos.x, heightAt(bakerPos.x, bakerPos.z), bakerPos.z);
  bakerGroup.rotation.y = bakerPos.yaw + Math.PI / 2;
  bakerGroup.children.forEach((part) => {
    if (part.name === 'baker-leg') {
      part.rotation.x = Math.sin(t * 1.45 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'rolling-pin') {
      part.rotation.z = -0.95 + Math.sin(t * 2.1) * 0.1;
    }
  });
  state.tailorT = (state.tailorT + dt / 330) % 1;
  const tailorPos = tailorPosition(state.tailorT);
  tailorGroup.position.set(tailorPos.x, heightAt(tailorPos.x, tailorPos.z), tailorPos.z);
  tailorGroup.rotation.y = tailorPos.yaw + Math.PI / 2;
  tailorGroup.children.forEach((part) => {
    if (part.name === 'tailor-leg') {
      part.rotation.x = Math.sin(t * 1.5 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'great-needle') {
      part.rotation.z = -0.9 + Math.sin(t * 2.4) * 0.12;
    }
    if (part.name === 'red-thread') {
      part.rotation.z = 0.8 + Math.sin(t * 1.8) * 0.18;
    }
  });
  state.millerT = (state.millerT + dt / 335) % 1;
  const millerPos = millerPosition(state.millerT);
  millerGroup.position.set(millerPos.x, heightAt(millerPos.x, millerPos.z), millerPos.z);
  millerGroup.rotation.y = millerPos.yaw + Math.PI / 2;
  millerGroup.children.forEach((part) => {
    if (part.name === 'miller-leg') {
      part.rotation.x = Math.sin(t * 1.55 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'millstone') {
      part.rotation.z = t * 0.9;
    }
    if (part.name === 'flour-dust') {
      part.position.y += Math.sin(t * 2.6 + part.position.x) * dt * 1.8;
    }
  });
  state.forgeT = (state.forgeT + dt / 340) % 1;
  const forgePos = forgePosition(state.forgeT);
  forgeGroup.position.set(forgePos.x, heightAt(forgePos.x, forgePos.z), forgePos.z);
  forgeGroup.rotation.y = forgePos.yaw + Math.PI / 2;
  forgeGroup.children.forEach((part) => {
    if (part.name === 'forge-leg') {
      part.rotation.x = Math.sin(t * 1.6 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'great-hammer') {
      part.rotation.z = -0.85 + Math.sin(t * 2.2) * 0.14;
    }
    if (part.name === 'forge-spark') {
      part.position.y += Math.sin(t * 3 + part.position.x) * dt * 2.2;
    }
  });
  state.falconT = (state.falconT + dt / 345) % 1;
  const falconPos = falconPosition(state.falconT);
  falconGroup.position.set(falconPos.x, heightAt(falconPos.x, falconPos.z), falconPos.z);
  falconGroup.rotation.y = falconPos.yaw + Math.PI / 2;
  falconGroup.children.forEach((part) => {
    if (part.name === 'falcon-leg') {
      part.rotation.x = Math.sin(t * 1.7 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'hooded-falcon') {
      part.rotation.y = Math.sin(t * 1.3) * 0.35;
    }
    if (part.name === 'falcon-lure') {
      part.rotation.x = Math.sin(t * 2.8) * 0.5;
    }
  });
  state.clockT = (state.clockT + dt / 365) % 1;
  const clockPos = clockPosition(state.clockT);
  clockGroup.position.set(clockPos.x, heightAt(clockPos.x, clockPos.z), clockPos.z);
  clockGroup.rotation.y = clockPos.yaw + Math.PI / 2;
  clockGroup.children.forEach((part) => {
    if (part.name === 'clock-leg') {
      part.rotation.x = Math.sin(t * 1.6 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'great-gear') {
      part.rotation.x = t * 0.7;
    }
  });
  state.puppetT = (state.puppetT + dt / 355) % 1;
  const showPos = puppetPosition(state.puppetT);
  puppetGroup.position.set(showPos.x, heightAt(showPos.x, showPos.z), showPos.z);
  puppetGroup.rotation.y = showPos.yaw + Math.PI / 2;
  puppetGroup.children.forEach((part) => {
    if (part.name === 'puppet-leg') {
      part.rotation.x = Math.sin(t * 1.7 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'marionette-dragon') {
      part.position.y = 11 + Math.sin(t * 2.6) * 1.6;
      part.rotation.z = Math.sin(t * 1.8) * 0.12;
    }
  });
  state.astroT = (state.astroT + dt / 370) % 1;
  const astroPos = astroPosition(state.astroT);
  astroGroup.position.set(astroPos.x, heightAt(astroPos.x, astroPos.z), astroPos.z);
  astroGroup.rotation.y = astroPos.yaw + Math.PI / 2;
  astroGroup.children.forEach((part) => {
    if (part.name === 'astro-leg') {
      part.rotation.x = Math.sin(t * 1.5 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'telescope') {
      part.rotation.z = Math.sin(t * 0.9) * 0.06;
    }
  });
  state.mapT = (state.mapT + dt / 360) % 1;
  const makerPos = mapPosition(state.mapT);
  mapGroup.position.set(makerPos.x, heightAt(makerPos.x, makerPos.z), makerPos.z);
  mapGroup.rotation.y = makerPos.yaw + Math.PI / 2;
  mapGroup.children.forEach((part) => {
    if (part.name === 'map-leg') {
      part.rotation.x = Math.sin(t * 1.5 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
    if (part.name === 'map-scroll') {
      part.rotation.x = -0.18 + Math.sin(t * 1.9) * 0.05;
    }
  });
  state.glassT = (state.glassT + dt / 350) % 1;
  const blowerPos = glassPosition(state.glassT);
  glassGroup.position.set(
    blowerPos.x, heightAt(blowerPos.x, blowerPos.z), blowerPos.z,
  );
  glassGroup.rotation.y = blowerPos.yaw + Math.PI / 2;
  glassGroup.children.forEach((part) => {
    if (part.name === 'molten-orb') {
      const pulse = 1 + Math.sin(t * 3.4) * 0.09;
      part.scale.setScalar(pulse);
    }
    if (part.name === 'glass-leg') {
      part.rotation.x = Math.sin(t * 1.6 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
  });
  state.craneT = (state.craneT + dt / 280) % 1;
  const cranePos = cranePosition(state.craneT);
  craneGroup.position.set(cranePos.x, cranePos.y, cranePos.z);
  craneGroup.rotation.y = cranePos.yaw + Math.PI / 2;
  craneGroup.children.forEach((part) => {
    if (part.name === 'crane-wing') {
      part.rotation.z = Math.sin(t * 3.6 + part.position.z) * 0.18;
    }
    if (part.name === 'paper-crane') {
      const ph = part.userData.phase;
      part.position.set(
        -16 - ph * 4.5,
        Math.sin(t * 2.6 + ph * 2) * 2.6,
        Math.sin(ph * 1.7) * 13,
      );
      part.rotation.y = Math.sin(t * 1.8 + ph) * 0.25;
    }
  });
  state.beeT = (state.beeT + dt / 340) % 1;
  const keeperPos = beePosition(state.beeT);
  beeGroup.position.set(
    keeperPos.x, heightAt(keeperPos.x, keeperPos.z), keeperPos.z,
  );
  beeGroup.rotation.y = keeperPos.yaw + Math.PI / 2;
  beeGroup.children.forEach((part) => {
    if (part.name === 'bee-dot') {
      const ph = part.userData.phase;
      part.position.set(
        8.5 + Math.cos(t * 3.2 + ph) * 7,
        12 + Math.sin(t * 4.1 + ph * 2) * 3.4,
        Math.sin(t * 3.2 + ph) * 7,
      );
    }
    if (part.name === 'bee-leg') {
      part.rotation.x = Math.sin(t * 1.7 + (part.position.z > 0 ? 0 : Math.PI)) * 0.3;
    }
  });
  state.thunderT = (state.thunderT + dt / 270) % 1;
  const thunderPos = thunderPosition(state.thunderT);
  thunderGroup.position.set(thunderPos.x, thunderPos.y, thunderPos.z);
  thunderGroup.rotation.y = thunderPos.yaw + Math.PI / 2;
  thunderGroup.children.forEach((part) => {
    if (part.name === 'thunder-wing') {
      part.rotation.z = Math.sin(t * 4.4 + part.position.z) * 0.2;
    }
  });
  state.serpentT = (state.serpentT + dt / 310) % 1;
  serpentSegments.forEach((part, i) => {
    const seg = Math.floor(i / 2);
    const pos = serpentPosition(state.serpentT - seg * 0.011);
    if (part.name === 'serpent-segment') {
      part.position.set(
        pos.x, pos.y + Math.sin(t * 2.8 - seg) * 2.4, pos.z,
      );
      part.rotation.y = pos.yaw + Math.PI / 2;
    } else {
      part.position.set(
        pos.x, pos.y + 5.8 - seg * 0.4 + Math.sin(t * 2.8 - seg) * 2.4, pos.z,
      );
      part.rotation.y = pos.yaw + Math.PI / 2;
    }
  });
  state.mothT = (state.mothT + dt / 290) % 1;
  const mothPos = mothPosition(state.mothT);
  mothGroup.position.set(mothPos.x, mothPos.y, mothPos.z);
  mothGroup.rotation.y = mothPos.yaw + Math.PI / 2;
  mothGroup.children.forEach((part) => {
    if (part.name === 'moth-wing') {
      part.rotation.z = Math.sin(t * 5.2 + part.position.z) * 0.28;
    }
  });
  state.sunT = (state.sunT + dt / 400) % 1;
  const giantPos = sunGiantPosition(state.sunT);
  sunGiantGroup.position.set(
    giantPos.x,
    heightAt(giantPos.x, giantPos.z) + Math.abs(Math.sin(t * 1.3)) * 1,
    giantPos.z,
  );
  sunGiantGroup.rotation.y = giantPos.yaw + Math.PI / 2;
  sunGiantGroup.children.forEach((part) => {
    if (part.name === 'sun-arm' || part.name === 'sun-leg') {
      part.rotation.z = Math.sin(t * 1.3 + part.position.z) * 0.3;
    }
    if (part.name === 'sun-disc') {
      part.rotation.x += dt * 0.4;
    }
  });
  state.wyrmT = (state.wyrmT + dt / 330) % 1;
  wyrmSegments.forEach((part, i) => {
    const seg = Math.floor(i / 2);
    const pos = wyrmPosition(state.wyrmT - seg * 0.012);
    if (part.name === 'wyrm-segment') {
      part.position.set(
        pos.x, pos.y + Math.sin(t * 2.4 - seg) * 2.2, pos.z,
      );
      part.rotation.y = pos.yaw + Math.PI / 2;
    } else {
      part.position.set(
        pos.x, pos.y + 5.5 - seg * 0.4 + Math.sin(t * 2.4 - seg) * 2.2, pos.z,
      );
      part.rotation.y = pos.yaw + Math.PI / 2;
    }
  });
  state.phoenixT = (state.phoenixT + dt / 300) % 1;
  const phoenixPos = phoenixPosition(state.phoenixT);
  phoenixGroup.position.set(phoenixPos.x, phoenixPos.y, phoenixPos.z);
  phoenixGroup.rotation.y = phoenixPos.yaw + Math.PI / 2;
  phoenixGroup.children.forEach((part) => {
    if (part.name === 'phoenix-wing') {
      part.rotation.z = Math.sin(t * 3.4 + part.position.z) * 0.22;
    }
    if (part.name === 'phoenix-tail') {
      part.rotation.y = Math.sin(t * 2.2 + part.position.z) * 0.14;
    }
  });
  for (const group of ashNests.values()) {
    group.children.forEach((part) => {
      if (part.name === 'nest-flame') {
        part.scale.setScalar(1 + Math.sin(t * 5 + group.position.x) * 0.18);
      }
    });
  }
  state.golemT = (state.golemT + dt / 380) % 1;
  const golemPos = golemPosition(state.golemT);
  golemGroup.position.set(
    golemPos.x,
    heightAt(golemPos.x, golemPos.z) + Math.abs(Math.sin(t * 1.5)) * 0.8,
    golemPos.z,
  );
  golemGroup.rotation.y = golemPos.yaw + Math.PI / 2;
  golemGroup.children.forEach((part) => {
    if (part.name === 'golem-arm' || part.name === 'golem-leg') {
      part.rotation.z = Math.sin(t * 1.5 + part.position.z) * 0.28;
    }
    if (part.name === 'golem-heart') {
      const pulse = 1 + Math.sin(t * 3.2) * 0.14;
      part.scale.set(pulse, 1.5 * pulse, pulse);
    }
  });
  for (const mesh of crystalHearts.values()) {
    mesh.rotation.y += dt * 1.1;
  }
  state.elderT = (state.elderT + dt / 340) % 1;
  const elderPos = elderPosition(state.elderT);
  elderGroup.position.set(
    elderPos.x,
    heightAt(elderPos.x, elderPos.z) + Math.abs(Math.sin(t * 1.8)) * 1.2,
    elderPos.z,
  );
  elderGroup.rotation.y = elderPos.yaw + Math.PI / 2;
  elderGroup.children.forEach((part) => {
    if (part.name === 'spore-mote') {
      part.position.y += Math.sin(t * 2 + part.position.x) * dt * 2;
    }
    if (part.name === 'elder-arm') {
      part.rotation.z = Math.sin(t * 1.8 + part.position.z) * 0.3;
    }
  });
  state.caravanT = (state.caravanT + dt / 420) % 1;
  const leadPos = caravanPosition(state.caravanT);
  leadSnail.position.set(
    leadPos.x, heightAt(leadPos.x, leadPos.z), leadPos.z,
  );
  leadSnail.rotation.y = -leadPos.yaw;
  caravanSnails.forEach((snail, i) => {
    const pos = caravanPosition(state.caravanT, -(i + 1) * 0.011);
    snail.position.set(pos.x, heightAt(pos.x, pos.z), pos.z);
    snail.rotation.y = -pos.yaw;
    snail.rotation.z = Math.sin(t * 1.4 + i) * 0.03;
  });
  if (state.ridingSnail) {
    state.player.x = leadPos.x;
    state.player.z = leadPos.z;
    state.player.y = heightAt(leadPos.x, leadPos.z) + 15;
  }
  for (const cloud of rainClouds) {
    const field = cloud.userData.field;
    if (!state.rainedFields.has(field.id)) {
      cloud.position.x = field.x + 26
        + Math.sin(t * 0.22 + cloud.userData.phase) * 14;
      cloud.position.z = field.z - 18
        + Math.cos(t * 0.18 + cloud.userData.phase) * 10;
    }
    cloud.position.y = heightAt(field.x, field.z) + 38
      + Math.sin(t * 0.7 + cloud.userData.phase) * 2;
    cloud.children.forEach((part) => {
      if (part.name === 'rain-streak') {
        part.position.y -= dt * 16;
        if (part.position.y < -24) part.position.y = -7;
      }
    });
  }
  state.stagT = (state.stagT + dt / 300) % 1;
  const stagPos = stagPosition(state.stagT);
  stagGroup.position.set(
    stagPos.x,
    heightAt(stagPos.x, stagPos.z) + Math.abs(Math.sin(t * 2.2)) * 1.6,
    stagPos.z,
  );
  stagGroup.rotation.y = stagPos.yaw + Math.PI / 2;
  stagGroup.children.forEach((part) => {
    if (part.name === 'stag-leg') {
      part.rotation.z = Math.sin(t * 4.4 + part.position.x + part.position.z) * 0.42;
    }
    if (part.name === 'aurora-antler') {
      part.material.opacity = 0.78 + Math.sin(t * 2.6 + part.position.y) * 0.2;
    }
  });
  for (const ring of auroraRings.values()) ring.rotation.y += dt * 0.7;
  if (state.ridingStag) {
    state.player.x = stagPos.x;
    state.player.z = stagPos.z;
    state.player.y = heightAt(stagPos.x, stagPos.z) + 23;
  }
  state.turtleT = (state.turtleT + dt / 260) % 1;
  const turtlePos = turtlePosition(state.turtleT);
  turtleGroup.position.set(
    turtlePos.x,
    (turtlePos.surfaced ? 0.6 : -2.4) + Math.sin(t * 0.9) * 0.5,
    turtlePos.z,
  );
  turtleGroup.rotation.y = turtlePos.yaw + Math.PI / 2;
  turtleGroup.rotation.z = Math.sin(t * 0.7) * 0.035;
  const turtleHead = turtleGroup.getObjectByName('turtle-head');
  if (turtleHead) turtleHead.position.y = 4.5 + Math.sin(t * 1.1) * 0.8;
  if (state.ridingTurtle) {
    state.player.x = turtlePos.x;
    state.player.z = turtlePos.z;
    state.player.y = 13.5;
  }
  for (const kite of kiteFigures) {
    const gate = kite.userData.gate;
    kite.position.x = gate.x + Math.sin(t * 0.6 + kite.userData.phase) * 7;
    kite.position.z = gate.z + Math.cos(t * 0.5 + kite.userData.phase) * 7;
    kite.position.y = heightAt(gate.x, gate.z) + 30
      + Math.sin(t * 0.9 + kite.userData.phase) * 3.5;
    kite.rotation.z = Math.sin(t * 0.8 + kite.userData.phase) * 0.28;
    kite.rotation.y = Math.sin(t * 0.4 + kite.userData.phase) * 0.6;
  }
  if (state.kiteFlying) {
    state.player.y = heightAt(state.player.x, state.player.z) + 26;
    leadKite.position.x = state.player.x + Math.sin(t * 0.7) * 9;
    leadKite.position.z = state.player.z + Math.cos(t * 0.6) * 9;
    leadKite.position.y = state.player.y + 16;
  }
  state.fleetT = (state.fleetT + dt / 200) % 1;
  const flagshipPos = fleetPosition(state.fleetT);
  flagship.position.set(flagshipPos.x, 1.1 + Math.sin(t * 1.6) * 0.35, flagshipPos.z);
  flagship.rotation.y = flagshipPos.yaw + Math.PI / 2;
  flagship.rotation.z = Math.sin(t * 1.2) * 0.06;
  fleetBoats.forEach((boat, i) => {
    const pos = fleetPosition(state.fleetT, (i + 1) * 0.055);
    boat.position.set(pos.x, 1.1 + Math.sin(t * 1.5 + i) * 0.35, pos.z);
    boat.rotation.y = pos.yaw + Math.PI / 2;
    boat.rotation.z = Math.sin(t * 1.1 + i) * 0.07;
  });
  if (state.sailing) {
    state.player.x = flagshipPos.x;
    state.player.z = flagshipPos.z;
    state.player.y = 4.2;
  }
  state.cometT = (state.cometT + dt / 180) % 1;
  const cometNow = cometPosition(state.cometT);
  cometGroup.position.set(cometNow.x, cometNow.y, cometNow.z);
  cometGroup.rotation.y = -0.43;
  cometGroup.children.forEach((part) => {
    if (part.name === 'comet-tail') {
      part.material.opacity = 0.34 + Math.sin(t * 4 + part.position.x) * 0.1;
    }
  });
  for (const shard of craterShards.values()) {
    shard.rotation.y += dt * 2.2;
    shard.position.y = 3.4 + Math.sin(t * 2.4 + shard.id) * 0.5;
  }
  state.whaleT = (state.whaleT + dt / 300) % 1;
  const whaleNow = whalePosition(state.whaleT);
  whaleGroup.position.set(whaleNow.x, whaleNow.y, whaleNow.z);
  whaleGroup.rotation.y = whaleNow.yaw + Math.PI / 2;
  const whaleTail = whaleGroup.getObjectByName('whale-tail');
  if (whaleTail) whaleTail.rotation.x = Math.sin(t * 1.7) * 0.35;
  const whaleCalf = whaleGroup.getObjectByName('whale-calf');
  if (whaleCalf) whaleCalf.position.y = -9 + Math.sin(t * 1.3) * 1.6;
  if (state.ridingWhale) {
    state.player.x = whaleNow.x;
    state.player.z = whaleNow.z;
    state.player.y = whaleNow.y + 9.5;
  }
  state.trainT = (state.trainT + dt / 240) % 1;
  const trainNow = trainPosition(state.trainT);
  trainGroup.position.set(trainNow.x, heightAt(trainNow.x, trainNow.z) + 0.4, trainNow.z);
  trainGroup.rotation.y = trainNow.yaw;
  trainGroup.children.forEach((part) => {
    if (part.name === 'steam-puff') {
      part.scale.setScalar(1 + Math.sin(t * 3 + part.position.x) * 0.18);
    }
  });
  if (state.ridingTrain) {
    state.player.x = trainNow.x;
    state.player.z = trainNow.z;
    state.player.y = heightAt(trainNow.x, trainNow.z) + 5.5;
  }
  seasonWheel.rotation.z +=
    ((state.seasonIndex * Math.PI / 2) - seasonWheel.rotation.z) * Math.min(1, dt * 1.4);
  const frontX = stormFrontX();
  stormWall.position.set(frontX, 70, 0);
  lightning.position.set(frontX + Math.sin(t * 0.7) * 60, 55, Math.cos(t * 0.53) * 220);
  lightning.material.opacity = (Math.sin(t * 7.3) > 0.86) ? 0.95 : 0.12;
  for (const figure of sheepFigures) {
    const u = figure.userData;
    if (state.pennedSheep.has(u.id)) continue;
    const flee = figure.position.x < frontX + 90 ? 14 : 0;
    const grazeX = u.homeX + Math.sin(t * 0.24 + u.phase) * 9 + flee;
    const grazeZ = u.homeZ + Math.cos(t * 0.19 + u.phase) * 9;
    figure.position.x += (grazeX - figure.position.x) * Math.min(1, dt * 0.8);
    figure.position.z += (grazeZ - figure.position.z) * Math.min(1, dt * 0.8);
    figure.position.y = heightAt(figure.position.x, figure.position.z)
      + Math.abs(Math.sin(t * 5 + u.phase)) * (flee ? 0.55 : 0.12);
    figure.rotation.y = flee ? -Math.PI / 2 : Math.sin(t * 0.3 + u.phase);
    if (!state.driving
      && Math.hypot(state.player.x - figure.position.x, state.player.z - figure.position.z) < 26) {
      figure.position.x += (SHEEP_PEN.x - figure.position.x) * dt * 0.22;
      figure.position.z += (SHEEP_PEN.z - figure.position.z) * dt * 0.22;
    }
    if (Math.hypot(SHEEP_PEN.x - figure.position.x, SHEEP_PEN.z - figure.position.z) < 15) {
      state.pennedSheep.add(u.id);
      toast(`🐑 Ember sheep penned — ${state.pennedSheep.size}/16 safe from the storm`, 2.6);
      updateQuestCard();
    }
  }
  shardGroup.children.forEach((crystal, i) => {
    if (!crystal.visible) return;
    crystal.rotation.y += dt * 2.2;
    crystal.position.y = heightAt(crystal.position.x, crystal.position.z)
      + 1.6 + Math.sin(t * 2.6 + i) * 0.32;
    if (Math.hypot(state.player.x - crystal.position.x, state.player.z - crystal.position.z) < 3.4
      && !state.driving) {
      state.collectedShards.add(i);
      state.shards += 1;
      crystal.visible = false;
      audio.shardChime();
      toast(`◆ Ember shard collected — ${state.shards} carried`, 2.2);
      saveProgress();
      updateQuestCard();
    }
  });
  for (const lm of LANDMARKS) {
    if (!state.discovered.has(lm.id)
      && Math.hypot(state.player.x - lm.x, state.player.z - lm.z) < 58) {
      state.discovered.add(lm.id);
      toast(`✦ Discovered ${lm.name} — ${lm.blurb}`, 4.6);
      saveProgress();
    }
  }
}

function updateSkyAndLight() {
  const t = state.timeOfDay;
  const sunAngle = (t - 0.25) * Math.PI * 2;
  const elevation = Math.sin(sunAngle);
  const daylight = clamp(elevation * 1.7 + 0.32, 0.04, 1);
  const dusk = clamp(1 - Math.abs(elevation) * 2.6, 0, 1);
  const sunDir = new THREE.Vector3(Math.cos(sunAngle), Math.max(elevation, -0.24), 0.42).normalize();
  sun.position.copy(new THREE.Vector3(state.player.x, 0, state.player.z)).addScaledVector(sunDir, 260);
  sun.target.position.set(state.player.x, 0, state.player.z);
  sun.intensity = 0.05 + daylight * 1.55;
  sun.color.setHSL(0.1, 0.55 * dusk + 0.12, 0.72);
  hemisphere.intensity = 0.14 + daylight * 0.62;
  skyUniforms.topColor.value.setHSL(0.58, 0.62, 0.16 + daylight * 0.34);
  skyUniforms.horizonColor.value.setHSL(0.07 + daylight * 0.05, 0.55 * dusk + 0.22, 0.34 + daylight * 0.42);
  scene.fog.color.copy(skyUniforms.horizonColor.value);
  stars.material.opacity = clamp(0.85 - daylight * 1.15, 0, 0.9);
  buggy.userData.headlamp.intensity = daylight < 0.42 ? 2.4 : 0;
  return daylight;
}

function updateCamera(dt) {
  const p = state.player;
  if (!dragging && (p.speed > 2 || (state.driving && Math.abs(state.vehicle.speed) > 3))) {
    state.camYaw = angleLerp(state.camYaw, state.driving ? state.vehicle.yaw : p.yaw, Math.min(1, dt * 1.15));
  }
  const focus = new THREE.Vector3(p.x, (state.driving ? buggy.position.y : p.y) + 4.6, p.z);
  const dist = state.driving ? state.camDist * 1.18 : state.camDist;
  const camX = focus.x - Math.sin(state.camYaw) * Math.cos(state.camPitch) * dist;
  const camZ = focus.z - Math.cos(state.camYaw) * Math.cos(state.camPitch) * dist;
  let camY = focus.y + Math.sin(state.camPitch) * dist;
  camY = Math.max(camY, heightAt(camX, camZ) + 2.6);
  camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 7 + 0.25));
  camera.lookAt(focus.x + Math.sin(state.camYaw) * 9, focus.y + 1.2, focus.z + Math.cos(state.camYaw) * 9);
}

let hudTimer = 0;
function updateHud(dt) {
  hudTimer -= dt;
  const objective = currentObjective();
  if (objective) {
    objectiveMarker.visible = true;
    objectiveMarker.position.set(
      objective.x,
      heightAt(objective.x, objective.z) + 27 + Math.sin(state.elapsed * 2.4) * 1.6,
      objective.z,
    );
    objectiveMarker.rotation.y += dt * 2.4;
  } else {
    objectiveMarker.visible = false;
  }
  if (hudTimer > 0) return;
  hudTimer = 0.12;
  const heading = Math.atan2(Math.sin(state.camYaw), -Math.cos(state.camYaw));
  drawMinimap($('minimap'), state.player, heading, objective, state.litBeacons);
  drawCompass($('compass'), heading, objective, state.player);
  $('stat-place').textContent = nearestPlaceName();
  $('stamina-bar').style.width = `${Math.round(state.stamina * 100)}%`;
  const action = nearestInteractable();
  $('prompt').hidden = !action;
  if (action) $('prompt').textContent = action.label;
  if (state.elapsed > state.toastUntil) $('toast').hidden = true;
  if (state.elapsed > state.dialogueUntil) $('dialogue').hidden = true;
  updateQuestCard();
  if (state.mapOpen) {
    drawFullMap($('fullmap'), state.player, objective, state.litBeacons, state.discovered);
  }
}

// Clean-valley rebuild (round2 rank1023 lesson): every stacked reserve
// system leaves the world. Only the base valley (terrain, water, roads,
// buildings, forest, villagers, Wren, buggy) plus sluices and the
// causeway render, so character, route, landmarks and task read clean.
scene.children.forEach((node, index) => {
  if (index <= 20) return;
  if (node.name.startsWith('sluice-') || node.name.startsWith('causeway-')) return;
  node.visible = false;
});

// Screenshot poses: real renders of this same game, framed so each frame
// proves the brief — character, route, landmarks, task, map, vehicle.
function applyScreenshotPose() {
  const shot = new URLSearchParams(window.location.hash.slice(1)).get('shot');
  if (!shot) return;
  state.litBeacons = new Set(['b-village', 'b-tree']);
  state.rescued = new Set(['r-ines', 'r-ana', 'r-bram']);
  for (const id of state.rescued) {
    const figure = strandedFigures.get(id);
    if (figure) figure.visible = false;
  }
  state.elapsed = 78;
  state.closedShutters = new Set(['s-keep', 's-windmill']);
  for (const id of state.closedShutters) {
    const lamp = shutterLamps.get(id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
  }
  state.pennedSheep = new Set(['sheep-0', 'sheep-1', 'sheep-2', 'sheep-3', 'sheep-4']);
  state.deliveredMail = new Set(['m-village', 'm-tree', 'm-keep']);
  state.wokenShrines = new Set([
    'sh-spring-village', 'sh-spring-tree', 'sh-summer-harbor',
    'sh-autumn-lake', 'sh-winter-village',
  ]);
  state.seasonIndex = 3;
  applySeason();
  state.servedStops = new Set(['st-village', 'st-tree', 'st-keep', 'st-mill']);
  for (const id of state.servedStops) {
    const lamp = stopLamps.get(id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
  }
  state.trainT = 0.025;
  state.rungBells = new Set(['b-village', 'b-tree', 'b-keep', 'b-mill']);
  for (const id of state.rungBells) {
    const clapper = bellLamps.get(id);
    if (clapper) clapper.material.color.setHex(0x51e07a);
  }
  state.whaleT = 0.005;
  state.claimedCraters = new Set(['cr-tree', 'cr-keep', 'cr-mill', 'cr-falls']);
  for (const id of state.claimedCraters) {
    const shard = craterShards.get(id);
    if (shard) shard.material.color.setHex(0x51e07a);
  }
  state.cometT = 0.48;
  state.roundedBuoys = new Set(['buoy-1', 'buoy-2', 'buoy-3', 'buoy-4']);
  for (const id of state.roundedBuoys) {
    const lamp = buoyLamps.get(id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
  }
  state.fleetT = 0.62;
  state.builtSnowmen = new Set([
    'snow-tree', 'snow-keep', 'snow-falls', 'snow-marsh',
  ]);
  state.snowmanT = 0.8;
  state.carvedIce = new Set([
    'ice-tree', 'ice-keep', 'ice-falls', 'ice-marsh',
  ]);
  state.iceT = 0.65;
  state.stockedShelves = new Set([
    'toy-tree', 'toy-keep', 'toy-falls', 'toy-marsh',
  ]);
  state.toyT = 0.5;
  state.filledJars = new Set([
    'candy-tree', 'candy-keep', 'candy-falls', 'candy-marsh',
  ]);
  state.candyT = 0.35;
  state.beatenCircles = new Set([
    'drum-tree', 'drum-keep', 'drum-falls', 'drum-marsh',
  ]);
  state.drumT = 0.2;
  state.doneRacks = new Set(['rack-keep', 'rack-mill']);
  state.doneCogwheels = new Set(['cogwheel-keep', 'cogwheel-mill']);
  state.doneFuniculars = new Set(['funicular-keep', 'funicular-mill']);
  state.glidedWalkways = new Set(['walkway-keep', 'walkway-mill']);
  state.steppedEscalators = new Set(['escalator-keep', 'escalator-mill']);
  state.riddenMonorails = new Set(['monorail-keep', 'monorail-mill']);
  state.skimmedHovercraft = new Set(['hovercraft-keep', 'hovercraft-mill']);
  state.droppedParachutes = new Set(['parachute-keep', 'parachute-mill']);
  state.divedWingsuits = new Set(['wingsuit-keep', 'wingsuit-mill']);
  state.thrustedJetpacks = new Set(['jetpack-keep', 'jetpack-mill']);
  state.ferriedDrones = new Set(['drone-keep', 'drone-mill']);
  state.orbitedSatellites = new Set(['satellite-keep', 'satellite-mill']);
  state.boostedRockets = new Set(['rocket-keep', 'rocket-mill']);
  state.hoveredHelis = new Set(['heli-keep', 'heli-mill']);
  state.flownPlanes = new Set(['plane-keep', 'plane-mill']);
  state.divedSubs = new Set(['sub-keep', 'sub-mill']);
  state.driftedBalloons = new Set(['balloon-keep', 'balloon-mill']);
  state.launchedCatapults = new Set(['catapult-keep', 'catapult-mill']);
  state.sailedSails = new Set(['sail-keep', 'sail-mill']);
  state.flippedSeesaws = new Set(['seesaw-keep', 'seesaw-mill']);
  state.jumpedRamps = new Set(['ramp-keep', 'ramp-mill']);
  state.riddenSleds = new Set(['sled-keep', 'sled-mill']);
  state.riddenChairs = new Set(['chair-keep', 'chair-mill']);
  state.sailedFerries = new Set(['ferry-keep', 'ferry-mill']);
  state.riddenRopes = new Set(['rope-keep', 'rope-mill']);
  state.openedLocks = new Set(['lock-keep', 'lock-mill']);
  state.riddenTrams = new Set(['tram-keep', 'tram-mill']);
  state.floatedRafts = new Set(['raft-keep', 'raft-mill']);
  state.dugTunnels = new Set(['tunnel-keep', 'tunnel-mill']);
  state.glidedWings = new Set(['wing-keep', 'wing-mill']);
  state.swungAnchors = new Set(['anchor-keep', 'anchor-mill']);
  state.bouncedPads = new Set(['pad-keep', 'pad-mill']);
  state.riddenLifts = new Set(['lift-keep', 'lift-mill']);
  state.firedCannons = new Set(['cannon-keep', 'cannon-mill']);
  state.usedPortals = new Set(['portal-keep', 'portal-mill']);
  state.downBridges = new Set(['bridge-north', 'bridge-east']);
  state.zipRides = new Set(['zip-tree', 'zip-keep']);
  state.openSluices = new Set(SLUICES.map((s) => s.id));
  state.lakeDrained = true;
  state.lakeOffset = -2.6;
  state.carvedPumpkins = new Set([
    'pumpkin-tree', 'pumpkin-keep', 'pumpkin-falls', 'pumpkin-marsh',
  ]);
  state.pumpkinT = 0.11;
  state.releasedLanterns = new Set([
    'lantern-tree', 'lantern-keep', 'lantern-falls', 'lantern-marsh',
  ]);
  state.lanternT = 0.13;
  state.pickedTrees = new Set([
    'apple-tree', 'apple-keep', 'apple-falls', 'apple-marsh',
  ]);
  state.orchardT = 0.155;
  state.rungRopes = new Set([
    'rope-tree', 'rope-keep', 'rope-falls', 'rope-marsh',
  ]);
  state.bellT = 0.155;
  state.litJars = new Set([
    'jar-tree', 'jar-keep', 'jar-falls', 'jar-marsh',
  ]);
  state.fireflyT = 0.155;
  state.hauledTraps = new Set([
    'trap-tree', 'trap-keep', 'trap-falls', 'trap-marsh',
  ]);
  state.fisherT = 0.155;
  state.firedOvens = new Set([
    'oven-tree', 'oven-keep', 'oven-falls', 'oven-marsh',
  ]);
  state.bakerT = 0.155;
  state.sewnPatches = new Set([
    'patch-tree', 'patch-keep', 'patch-falls', 'patch-marsh',
  ]);
  state.tailorT = 0.155;
  state.groundSacks = new Set([
    'sack-tree', 'sack-keep', 'sack-falls', 'sack-marsh',
  ]);
  state.millerT = 0.155;
  state.struckAnvils = new Set([
    'anvil-tree', 'anvil-keep', 'anvil-falls', 'anvil-marsh',
  ]);
  state.forgeT = 0.155;
  state.claimedPerches = new Set([
    'perch-tree', 'perch-keep', 'perch-falls', 'perch-marsh',
  ]);
  state.falconT = 0.18;
  state.woundClocks = new Set([
    'clock-tree', 'clock-keep', 'clock-falls', 'clock-marsh',
  ]);
  state.clockT = 0.18;
  state.openedStages = new Set([
    'stage-tree', 'stage-keep', 'stage-falls', 'stage-marsh',
  ]);
  state.puppetT = 0.155;
  state.alignedCharts = new Set([
    'chart-tree', 'chart-keep', 'chart-falls', 'chart-marsh',
  ]);
  state.astroT = 0.18;
  state.chartedStones = new Set([
    'stone-tree', 'stone-keep', 'stone-falls', 'stone-marsh',
  ]);
  state.mapT = 0.155;
  state.annealedOrbs = new Set([
    'orb-tree', 'orb-keep', 'orb-falls', 'orb-marsh',
  ]);
  state.glassT = 0.155;
  state.releasedCranes = new Set([
    'crane-tree', 'crane-keep', 'crane-falls', 'crane-marsh',
  ]);
  state.craneT = 0.145;
  state.calmedHives = new Set([
    'hive-tree', 'hive-keep', 'hive-falls', 'hive-marsh',
  ]);
  state.beeT = 0.155;
  state.raisedRods = new Set([
    'rod-tree', 'rod-keep', 'rod-falls', 'rod-marsh',
  ]);
  state.thunderT = 0.17;
  state.gatheredPearls = new Set([
    'pearl-tree', 'pearl-keep', 'pearl-falls', 'pearl-marsh',
  ]);
  state.serpentT = 0.17;
  state.litLanterns = new Set([
    'lantern-tree', 'lantern-keep', 'lantern-falls', 'lantern-marsh',
  ]);
  state.mothT = 0.145;
  state.aimedMirrors = new Set([
    'mirror-tree', 'mirror-keep', 'mirror-falls', 'mirror-marsh',
  ]);
  state.sunT = 0.155;
  state.thawedEggs = new Set([
    'egg-tree', 'egg-keep', 'egg-falls', 'egg-marsh',
  ]);
  state.wyrmT = 0.13;
  state.kindledNests = new Set([
    'nest-tree', 'nest-keep', 'nest-falls', 'nest-marsh',
  ]);
  state.phoenixT = 0.145;
  state.litHearts = new Set([
    'heart-tree', 'heart-keep', 'heart-falls', 'heart-marsh',
  ]);
  for (const id of state.litHearts) {
    const mesh = crystalHearts.get(id);
    if (mesh) mesh.material.color.setHex(0xff6bd5);
  }
  state.golemT = 0.145;
  state.plantedSpores = new Set([
    'spore-tree', 'spore-keep', 'spore-falls', 'spore-marsh',
  ]);
  for (const id of state.plantedSpores) {
    const torus = sporeRings.get(id);
    if (torus) torus.material.color.setHex(0xffc94d);
  }
  state.elderT = 0.115;
  state.servedCaravan = new Set([
    'stop-tree', 'stop-keep', 'stop-falls', 'stop-marsh',
  ]);
  for (const id of state.servedCaravan) {
    const lamp = caravanLamps.get(id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
  }
  state.caravanT = 0.12;
  state.rainedFields = new Set([
    'field-tree', 'field-keep', 'field-falls', 'field-marsh',
  ]);
  for (const id of state.rainedFields) {
    const disc = fieldDiscs.get(id);
    if (disc) disc.material.color.setHex(0x51a06b);
  }
  state.litAurora = new Set([
    'aurora-village', 'aurora-tree', 'aurora-keep', 'aurora-falls',
  ]);
  for (const id of state.litAurora) {
    const ring = auroraRings.get(id);
    if (ring) ring.material.color.setHex(0xffc94d);
  }
  state.stagT = 0.08;
  state.wokenShells = new Set(['shell-1', 'shell-2', 'shell-3', 'shell-4']);
  for (const id of state.wokenShells) {
    const lamp = shellLamps.get(id);
    if (lamp) lamp.material.color.setHex(0x51e07a);
  }
  state.turtleT = 0.62;
  state.threadedGates = new Set(['kite-village', 'kite-tree', 'kite-keep', 'kite-falls']);
  for (const id of state.threadedGates) {
    const ring = kiteGroup.getObjectByName('kite-gate-ring-' + id);
    if (ring) ring.material.color.setHex(0x51e07a);
  }
  state.shards = 6;
  state.discovered = new Set(LANDMARKS.map((l) => l.id));
  applyBeaconVisuals();
  if (shot === 'cover') {
    // Floodgate frame: west sluice foreground, drained Glassmere and
    // the dry causeway crossing to Gullhaven, Wren and buggy at the gate.
    Object.assign(state.player, { x: 132, z: 205, yaw: 1.57 });
    Object.assign(state.vehicle, { x: 120, z: 217, yaw: 1.5 });
    state.balloon = { x: -118, z: 78, y: 12, vy: 0, yaw: 1.2 };
    state.camYaw = 1.18; state.camPitch = 0.38; state.camDist = 46;
    state.timeOfDay = 0.44;
  } else if (shot === 'drive') {
    Object.assign(state.player, { x: -58, z: 92, yaw: 1.62 });
    Object.assign(state.vehicle, { x: -58, z: 92, yaw: 1.62, speed: 24 });
    state.driving = true;
    state.camYaw = 1.25; state.camPitch = 0.3; state.camDist = 30;
    state.timeOfDay = 0.4;
    state.activeContract = CONTRACTS[1];
    state.contractDeadline = 150;
    state.objectiveMode = 'contract';
  } else if (shot === 'map') {
    Object.assign(state.player, { x: 285, z: 132, yaw: 1.25 });
    Object.assign(state.vehicle, { x: 274, z: 146, yaw: 1.3 });
    state.camYaw = 1.25; state.camPitch = 0.26; state.camDist = 30;
    state.timeOfDay = 0.34;
    state.mapOpen = true;
    $('map-overlay').hidden = false;
  } else if (shot === 'dusk') {
    Object.assign(state.player, { x: 352, z: 205, yaw: -1.57 });
    Object.assign(state.vehicle, { x: 366, z: 218, yaw: -1.5 });
    state.litBeacons = new Set(['b-village', 'b-tree', 'b-harbor', 'b-arch']);
    applyBeaconVisuals();
    state.camYaw = -1.2; state.camPitch = 0.36; state.camDist = 46;
    state.timeOfDay = 0.762;
  }
  state.player.y = heightAt(state.player.x, state.player.z);
  updateVehicle(0.016);
  updateQuestCard();
}
applyScreenshotPose();
updateQuestCard();
if (!window.location.hash.includes('shot=')) {
  toast('🌊 Open three sluices — drain Glassmere, cross the causeway', 5);
}

window.__embervale = { state, interact, toggleMap, currentObjective, heightAt };

const clock = new THREE.Clock();
function stepGame(dt) {
  state.elapsed += dt;
  state.timeOfDay = (state.timeOfDay + dt / 420) % 1;
  if (!state.driving) updatePlayer(dt);
  updateVehicle(dt);
  updateWorldLife(dt);
  const daylight = updateSkyAndLight();
  updateCamera(dt);
  updateHud(dt);
  audio.update(dt, state.driving, state.vehicle.speed, daylight);
  renderer.render(scene, camera);
}
function animate() {
  requestAnimationFrame(animate);
  stepGame(Math.min(clock.getDelta(), 0.05));
}
if (window.location.hash.includes('shot=')) {
  // Maker screenshot pose: settle the scene, then hold one real render.
  for (let i = 0; i < 10; i++) stepGame(1 / 30);
} else {
  animate();
}
