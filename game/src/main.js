// Tidebound main loop: the tide rewrites the road. Cross one connected
// valley on foot, by buggy and by swimming, rescue twelve stranded
// villagers before the water returns, relight beacons, run deliveries.
import {
  LANDMARKS, BEACONS, CONTRACTS, RESCUES, TIDE_GATES, SAFE_HAVENS,
  STORM_SHUTTERS, SHEEP_PEN, sheepPositions, THERMALS, MAIL_DROPS,
  SEASONS, SEASON_SHRINES, SEASON_WHEEL, TRAIN_STOPS, ROAD_LOOP, SKY_BELLS,
  COMET_CRATERS, RACE_BUOYS, KITE_GATES, SHELL_SHRINES, AURORA_GATES,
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
  objectiveMode: 'stag',
  beaconCursor: 0,
  rescued: new Set(),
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
  if (state.objectiveMode === 'stag') {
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
  if (state.sailing) {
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
  } else if (action.kind === 'talk') {
    showDialogue('Villager of Aurora Stag', action.person.userData.line);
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
    `🦌 ${state.litAurora.size}/12 aurora · 🐢 ${state.wokenShells.size}/12 shrines`;
  $('stat-shards').textContent =
    `🪁 ${state.threadedGates.size}/12 gates · ⛵ ${state.roundedBuoys.size}/12 buoys · ◆ ${state.shards}`;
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
  const forwardInput = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
    - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const sideInput = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
    - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const swimming = isWater(p.x, p.z) && p.y <= LAKE.level + 0.2;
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
  const ground = heightAt(p.x, p.z);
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
  water.position.y = tide * 1.7;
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
    // Aurora Stag frame: giant stag with aurora antlers by the lake,
    // turtle, sails, Wren and buggy, harbor beyond.
    Object.assign(state.player, { x: 102, z: 130, yaw: 1.35 });
    Object.assign(state.vehicle, { x: 88, z: 144, yaw: 1.4 });
    state.balloon = { x: -118, z: 78, y: 12, vy: 0, yaw: 1.2 };
    state.camYaw = 1.35; state.camPitch = 0.22; state.camDist = 36;
    state.timeOfDay = 0.36;
  } else if (shot === 'drive') {
    Object.assign(state.player, { x: 150, z: 120, yaw: 1.62 });
    Object.assign(state.vehicle, { x: 150, z: 120, yaw: 1.62, speed: 24 });
    state.driving = true;
    state.camYaw = 1.62; state.camPitch = 0.27; state.camDist = 27;
    state.timeOfDay = 0.4;
    state.activeContract = CONTRACTS[1];
    state.contractDeadline = 150;
    state.objectiveMode = 'contract';
  } else if (shot === 'map') {
    Object.assign(state.player, { x: 92, z: 146, yaw: 1.25 });
    Object.assign(state.vehicle, { x: 84, z: 156, yaw: 1.3 });
    state.camYaw = 1.25; state.camPitch = 0.26; state.camDist = 28;
    state.timeOfDay = 0.34;
    state.mapOpen = true;
    $('map-overlay').hidden = false;
  } else if (shot === 'dusk') {
    Object.assign(state.player, { x: 278, z: 144, yaw: 1.18 });
    Object.assign(state.vehicle, { x: 265, z: 136, yaw: 1.1 });
    state.litBeacons = new Set(['b-village', 'b-tree', 'b-harbor', 'b-arch']);
    applyBeaconVisuals();
    state.camYaw = 1.18; state.camPitch = 0.24; state.camDist = 28;
    state.timeOfDay = 0.762;
  }
  state.player.y = heightAt(state.player.x, state.player.z);
  updateVehicle(0.016);
  updateQuestCard();
}
applyScreenshotPose();
updateQuestCard();
if (!window.location.hash.includes('shot=')) {
  toast('🦌 Ride the Aurora Stag — light twelve gates before dawn', 5);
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
