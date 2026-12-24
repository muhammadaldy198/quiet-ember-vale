// Living valley: forests, the Listening Tree, meadows, clouds, birds,
// deer and drifting ember motes. Instanced where the count is high.
import { seededRandom } from './world-data.js';
import { heightAt, distanceToRoad, isWater } from './terrain.js';

function scatter(rand, count, accept) {
  const out = [];
  let guard = count * 30;
  while (out.length < count && guard-- > 0) {
    const x = (rand() - 0.5) * 860;
    const z = (rand() - 0.5) * 860;
    if (accept(x, z)) out.push([x, z]);
  }
  return out;
}

export function buildForest() {
  const rand = seededRandom(9107);
  const spots = scatter(rand, 780, (x, z) => {
    const h = heightAt(x, z);
    return h > 2.4 && h < 40 && distanceToRoad(x, z) > 14
      && Math.hypot(x + 30, z - 95) > 88 && Math.hypot(x - 285, z - 130) > 72
      && Math.hypot(x + 78, z - 148) > 34;
  });
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.5, 3.4, 6);
  const pineGeo = new THREE.ConeGeometry(2.6, 8.5, 8);
  const leafGeo = new THREE.IcosahedronGeometry(3.1, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5d4030 });
  const pineMat = new THREE.MeshLambertMaterial({ color: 0x2d5d3a });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x4d8a3d });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, spots.length);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  let pineCount = 0, leafCount = 0;
  spots.forEach(([x, z], i) => {
    const y = heightAt(x, z);
    const scale = 0.62 + rand() * 0.85;
    e.set(0, rand() * Math.PI * 2, 0); q.setFromEuler(e);
    v.set(x, y + 1.7 * scale, z); s.set(scale, scale, scale);
    m.compose(v, q, s); trunks.setMatrixAt(i, m);
    if (rand() > 0.45) {
      v.set(x, y + (3.4 + 4.2) * scale, z); m.compose(v, q, s);
      pines.setMatrixAt(pineCount++, m);
    } else {
      v.set(x, y + 6.4 * scale, z); m.compose(v, q, s);
      leaves.setMatrixAt(leafCount++, m);
    }
  });
  pines.count = pineCount;
  leaves.count = leafCount;
  trunks.castShadow = pines.castShadow = leaves.castShadow = false;
  const group = new THREE.Group();
  group.add(trunks, pines, leaves);
  group.name = 'embervale-forest-780-trees';
  return group;
}

export function buildListeningTree() {
  const group = new THREE.Group();
  const x = -150, z = -40, y = heightAt(x, z);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4e3626 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 6.5, 26, 10), trunkMat);
  trunk.position.set(x, y + 13, z);
  trunk.castShadow = true;
  group.add(trunk);
  const rand = seededRandom(5150);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.6, 17, 7), trunkMat);
    branch.position.set(x + Math.cos(a) * 8, y + 27, z + Math.sin(a) * 8);
    branch.rotation.z = Math.cos(a) * 0.85;
    branch.rotation.x = -Math.sin(a) * 0.85;
    branch.castShadow = true;
    group.add(branch);
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(9 + rand() * 4, 1),
      new THREE.MeshLambertMaterial({ color: i % 2 ? 0x5d9440 : 0x477a38 }),
    );
    crown.position.set(x + Math.cos(a) * 15, y + 34 + rand() * 4, z + Math.sin(a) * 15);
    crown.castShadow = true;
    group.add(crown);
  }
  const top = new THREE.Mesh(
    new THREE.IcosahedronGeometry(13, 1),
    new THREE.MeshLambertMaterial({ color: 0x6aa84a }),
  );
  top.position.set(x, y + 40, z);
  top.castShadow = true;
  group.add(top);
  // Wish ribbons pinned around the roots.
  const ribbonColors = [0xd94f3d, 0xf2c14e, 0x4e8fd9, 0xe8e3d5, 0x9b59b6];
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 1.7, 0.06),
      new THREE.MeshBasicMaterial({ color: ribbonColors[i % ribbonColors.length] }),
    );
    ribbon.position.set(x + Math.cos(a) * 6.2, y + 2.4 + rand() * 2.5, z + Math.sin(a) * 6.2);
    ribbon.rotation.y = -a;
    group.add(ribbon);
  }
  group.name = 'the-listening-tree-giant-oak';
  return group;
}

export function buildMeadowDetails() {
  const rand = seededRandom(3301);
  const group = new THREE.Group();
  const flowerSpots = scatter(rand, 900, (x, z) => heightAt(x, z) > 2.6 && heightAt(x, z) < 26 && distanceToRoad(x, z) > 7);
  const flowerGeo = new THREE.SphereGeometry(0.34, 6, 5);
  const flowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerSpots.length);
  const palette = [new THREE.Color(0xf6d860), new THREE.Color(0xe87aa1), new THREE.Color(0xf4f1e6), new THREE.Color(0x9b7ed9)];
  const m = new THREE.Matrix4();
  flowerSpots.forEach(([x, z], i) => {
    m.makeTranslation(x, heightAt(x, z) + 0.55, z);
    flowers.setMatrixAt(i, m);
    flowers.setColorAt(i, palette[i % palette.length]);
  });
  group.add(flowers);
  const rockSpots = scatter(rand, 240, (x, z) => heightAt(x, z) > 1.8 && distanceToRoad(x, z) > 8);
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.3),
    new THREE.MeshLambertMaterial({ color: 0x7d7a84 }),
    rockSpots.length,
  );
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  rockSpots.forEach(([x, z], i) => {
    const scale = 0.5 + rand() * 2.1;
    e.set(rand() * 3, rand() * 3, rand() * 3); q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(x, heightAt(x, z) + 0.4 * scale, z), q,
      new THREE.Vector3(scale, scale * 0.75, scale),
    );
    rocks.setMatrixAt(i, m);
  });
  rocks.castShadow = false;
  group.add(rocks);
  group.name = 'meadow-flowers-and-rocks';
  return group;
}

export function buildClouds() {
  const rand = seededRandom(777);
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, fog: false });
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < puffs; j++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(7 + rand() * 8, 0), mat);
      puff.position.set(j * 10 - puffs * 5, rand() * 3, (rand() - 0.5) * 8);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set((rand() - 0.5) * 1000, 125 + rand() * 55, (rand() - 0.5) * 1000);
    cloud.userData.drift = 1.1 + rand() * 1.6;
    group.add(cloud);
  }
  group.name = 'drifting-clouds';
  return group;
}

export function buildBirdFlock() {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x2e3440, side: THREE.DoubleSide });
  for (let i = 0; i < 18; i++) {
    const bird = new THREE.Group();
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.7), mat);
      wing.position.x = side * 1.2;
      wing.rotation.x = -Math.PI / 2;
      wing.name = side < 0 ? 'wing-left' : 'wing-right';
      bird.add(wing);
    }
    bird.userData = { phase: i * 0.7, radius: 90 + (i % 5) * 26, height: 62 + (i % 4) * 9, speed: 0.05 + (i % 3) * 0.012 };
    group.add(bird);
  }
  group.name = 'bird-flock-over-the-valley';
  return group;
}

export function buildDeerHerd() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xa9744f });
  const paleMat = new THREE.MeshLambertMaterial({ color: 0xe6d3ae });
  const rand = seededRandom(2468);
  for (let i = 0; i < 9; i++) {
    const deer = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 1.2), bodyMat);
    body.position.y = 1.7; body.castShadow = true;
    deer.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 0.55), bodyMat);
    neck.position.set(1.45, 2.6, 0); neck.rotation.z = -0.5;
    deer.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.6, 0.6), paleMat);
    head.position.set(2.05, 3.25, 0);
    deer.add(head);
    for (const [lx, lz] of [[-1, -0.42], [-1, 0.42], [1, -0.42], [1, 0.42]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.7, 0.3), bodyMat);
      leg.position.set(lx, 0.85, lz);
      leg.name = 'deer-leg';
      deer.add(leg);
    }
    const x = -190 + rand() * 300, z = -170 + rand() * 240;
    deer.position.set(x, heightAt(x, z), z);
    deer.userData = { homeX: x, homeZ: z, phase: rand() * 9, flee: 0 };
    deer.name = 'valley-deer';
    group.add(deer);
  }
  group.name = 'deer-herd';
  return group;
}

export function buildEmberMotes() {
  const count = 420;
  const positions = new Float32Array(count * 3);
  const rand = seededRandom(1123);
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * 820;
    const z = (rand() - 0.5) * 820;
    positions.set([x, Math.max(heightAt(x, z), 2) + 1 + rand() * 9, z], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffc46b, size: 0.85, transparent: true, opacity: 0.75,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  points.name = 'drifting-ember-motes';
  return points;
}

export function buildShardCrystals(positions) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xff9a3d });
  for (const p of positions) {
    if (isWater(p.x, p.z)) continue;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.95), mat);
    crystal.position.set(p.x, heightAt(p.x, p.z) + 1.6, p.z);
    crystal.userData.shard = p;
    crystal.name = 'ember-shard';
    group.add(crystal);
  }
  group.name = 'ember-shards-to-collect';
  return group;
}
