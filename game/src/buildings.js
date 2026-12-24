// Landmark architecture: village, harbor, keep, windmill, arch, falls and
// the seven beacon towers. Each silhouette is distinct at thumbnail size.
import { LANDMARKS, BEACONS, seededRandom } from './world-data.js';
import { heightAt } from './terrain.js';

const MAT = {
  plaster: new THREE.MeshLambertMaterial({ color: 0xf2e3c2 }),
  plasterRose: new THREE.MeshLambertMaterial({ color: 0xe8b48f }),
  plasterBlue: new THREE.MeshLambertMaterial({ color: 0xa9c6c9 }),
  roofRed: new THREE.MeshLambertMaterial({ color: 0xa8432f }),
  roofSlate: new THREE.MeshLambertMaterial({ color: 0x46586b }),
  roofMoss: new THREE.MeshLambertMaterial({ color: 0x5d7a43 }),
  timber: new THREE.MeshLambertMaterial({ color: 0x6b4a2f }),
  stone: new THREE.MeshLambertMaterial({ color: 0x8d8a94 }),
  stoneDark: new THREE.MeshLambertMaterial({ color: 0x5d5a66 }),
  white: new THREE.MeshLambertMaterial({ color: 0xf4efe2 }),
  brass: new THREE.MeshLambertMaterial({ color: 0xc9973f }),
  windowLit: new THREE.MeshBasicMaterial({ color: 0xffd98a }),
  windowDark: new THREE.MeshLambertMaterial({ color: 0x2c3e50 }),
};

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function roof(w, h, d, mat) {
  const geo = new THREE.ConeGeometry(Math.hypot(w, d) / 2, h, 4);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.y = Math.PI / 4;
  mesh.scale.set(w / Math.hypot(w, d) * Math.SQRT2, 1, d / Math.hypot(w, d) * Math.SQRT2);
  mesh.castShadow = true;
  return mesh;
}

export function buildHouse(rand, scale = 1) {
  const house = new THREE.Group();
  const walls = [MAT.plaster, MAT.plasterRose, MAT.plasterBlue][Math.floor(rand() * 3)];
  const roofs = [MAT.roofRed, MAT.roofSlate, MAT.roofMoss][Math.floor(rand() * 3)];
  const w = 7 + rand() * 4, d = 6 + rand() * 3, h = 4.5 + rand() * 2.5;
  house.add(box(w, h, d, walls, 0, h / 2, 0));
  const top = roof(w + 1.2, 3 + rand() * 1.6, d + 1.2, roofs);
  top.position.y = h + 1.7;
  house.add(top);
  house.add(box(1.4, 2.6, 0.2, MAT.timber, 0, 1.3, d / 2 + 0.08));
  for (const sx of [-1, 1]) {
    const win = box(1.1, 1.1, 0.14, rand() > 0.4 ? MAT.windowLit : MAT.windowDark, sx * w * 0.28, h * 0.58, d / 2 + 0.08);
    win.castShadow = false;
    house.add(win);
  }
  house.add(box(0.7, 2.2, 0.7, MAT.stone, w * 0.3, h + 2.6, 0));
  house.scale.setScalar(scale);
  return house;
}

function buildVillage() {
  const group = new THREE.Group();
  const rand = seededRandom(7101);
  const spots = [
    [-58, 72], [-44, 118], [-8, 122], [14, 92], [-66, 102], [2, 66],
    [-38, 52], [22, 124], [-82, 82], [34, 70], [-18, 140], [-74, 128],
  ];
  for (const [x, z] of spots) {
    const house = buildHouse(rand, 0.95 + rand() * 0.5);
    house.position.set(x, heightAt(x, z), z);
    house.rotation.y = rand() * Math.PI * 2;
    group.add(house);
  }
  // Market stalls with striped awnings around the green.
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const x = -30 + Math.cos(a) * 20, z = 95 + Math.sin(a) * 17;
    const stall = new THREE.Group();
    stall.add(box(4.4, 1.1, 2.4, MAT.timber, 0, 0.8, 0));
    const awning = box(5, 0.18, 3.2, i % 2 ? MAT.roofRed : MAT.plasterBlue, 0, 2.9, 0);
    awning.rotation.z = 0.16;
    stall.add(awning);
    for (const sx of [-2, 2]) stall.add(box(0.18, 2.9, 0.18, MAT.timber, sx, 1.45, 1.2));
    stall.position.set(x, heightAt(x, z), z);
    stall.rotation.y = -a;
    group.add(stall);
  }
  group.name = 'ternwick-village-houses-and-market';
  return group;
}

function buildHarbor() {
  const group = new THREE.Group();
  const rand = seededRandom(7202);
  for (const [x, z] of [[262, 104], [292, 96], [316, 112], [252, 142], [300, 152]]) {
    const house = buildHouse(rand, 0.9 + rand() * 0.4);
    house.position.set(x, heightAt(x, z), z);
    house.rotation.y = -0.7 + rand() * 0.5;
    group.add(house);
  }
  // Pier, boats with sails, crates and barrels.
  const pier = box(46, 0.8, 6, MAT.timber, 318, 2.2, 196);
  pier.rotation.y = 0.5;
  group.add(pier);
  for (let i = 0; i < 4; i++) {
    const boat = new THREE.Group();
    const hull = box(7, 1.8, 2.8, i % 2 ? MAT.roofRed : MAT.plasterBlue, 0, 0.6, 0);
    boat.add(hull);
    boat.add(box(0.22, 7, 0.22, MAT.timber, 0, 4.2, 0));
    const sailGeo = new THREE.BufferGeometry();
    sailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0.2, 7.4, 0, 0.2, 1.8, 0, 3.4, 1.8, 0,
    ]), 3));
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, new THREE.MeshLambertMaterial({ color: 0xf7f1dd, side: THREE.DoubleSide }));
    boat.add(sail);
    const x = 292 + i * 17, z = 214 + (i % 2) * 22;
    boat.position.set(x, 1.15, z);
    boat.rotation.y = rand() * Math.PI;
    boat.userData.bobPhase = rand() * 6;
    boat.name = 'gullhaven-fishing-boat';
    group.add(boat);
  }
  for (let i = 0; i < 14; i++) {
    const x = 268 + rand() * 52, z = 122 + rand() * 42;
    group.add(box(1.6, 1.6, 1.6, MAT.timber, x, heightAt(x, z) + 0.8, z));
  }
  group.name = 'gullhaven-harbor-pier-and-boats';
  return group;
}

function buildKeep() {
  const group = new THREE.Group();
  const x = -275, z = -250, y = heightAt(x, z);
  const keep = new THREE.Group();
  keep.add(box(30, 26, 24, MAT.stone, 0, 13, 0));
  keep.add(box(34, 3, 28, MAT.stoneDark, 0, 27.5, 0));
  for (const [sx, sz] of [[-16, -13], [16, -13], [-16, 13], [16, 13]]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 36, 10), MAT.stone);
    tower.position.set(sx, 18, sz);
    tower.castShadow = true;
    keep.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(6.4, 8, 10), MAT.roofSlate);
    cap.position.set(sx, 40, sz);
    cap.castShadow = true;
    keep.add(cap);
  }
  for (let i = 0; i < 6; i++) {
    const win = box(1.6, 3, 0.2, MAT.windowLit, -11 + i * 4.4, 17, 12.1);
    win.castShadow = false;
    keep.add(win);
  }
  const banner = box(4.5, 11, 0.18, MAT.roofRed, 0, 19, 12.25);
  keep.add(banner);
  keep.position.set(x, y - 1, z);
  group.add(keep);
  group.name = 'barrow-keep-on-its-hill';
  return group;
}

export function buildWindmill() {
  const group = new THREE.Group();
  const x = 105, z = -275, y = heightAt(x, z);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 7, 24, 12), MAT.white);
  tower.position.set(x, y + 12, z);
  tower.castShadow = true;
  group.add(tower);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(6, 6, 12), MAT.roofMoss);
  cap.position.set(x, y + 27, z);
  group.add(cap);
  const sails = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    blade.add(box(0.35, 15, 0.35, MAT.timber, 0, 7.5, 0));
    blade.add(box(3.4, 11, 0.12, MAT.plaster, 1.9, 8.5, 0));
    blade.rotation.z = i * Math.PI / 2;
    sails.add(blade);
  }
  sails.position.set(x, y + 22, z + 6.4);
  sails.name = 'mothlight-windmill-sails';
  group.add(sails);
  group.userData.sails = sails;
  group.name = 'mothlight-windmill';
  return group;
}

function buildSaltArch() {
  const group = new THREE.Group();
  const x = 330, z = -95, y = heightAt(x, z);
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(15, 3.4, 10, 22, Math.PI),
    MAT.white,
  );
  arch.position.set(x, y + 1, z);
  arch.castShadow = true;
  group.add(arch);
  for (const sx of [-15, 15]) group.add(box(6, 7, 6, MAT.white, x + sx, y + 2.5, z));
  group.name = 'salt-arch';
  return group;
}

function buildFalls() {
  const group = new THREE.Group();
  const x = -345, z = 235, y = heightAt(x, z);
  for (let i = 0; i < 7; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + i * 1.7), MAT.stoneDark);
    rock.position.set(x - 14 + i * 5, y + 2 + i * 2.4, z - 12 + (i % 3) * 7);
    rock.castShadow = true;
    group.add(rock);
  }
  const fallMat = new THREE.MeshPhongMaterial({
    color: 0x9fd8ef, transparent: true, opacity: 0.72, shininess: 220,
  });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(13, 30, 1, 8), fallMat);
  fall.position.set(x + 3, y + 13, z + 7);
  fall.rotation.x = 0.24;
  fall.name = 'cinder-falls-water-sheet';
  group.add(fall);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(17, 28), fallMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x + 8, y + 0.6, z + 22);
  group.add(pool);
  group.name = 'cinder-falls';
  return group;
}

export function buildBeaconTower(beacon) {
  const group = new THREE.Group();
  const y = heightAt(beacon.x, beacon.z);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 17, 10), MAT.stone);
  tower.position.y = 8.5;
  tower.castShadow = true;
  group.add(tower);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 1.4, 10), MAT.brass);
  collar.position.y = 17.4;
  group.add(collar);
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.5),
    new THREE.MeshBasicMaterial({ color: 0x4a4a55 }),
  );
  crystal.position.y = 20.6;
  crystal.name = 'beacon-crystal-' + beacon.id;
  group.add(crystal);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.4, 150, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xff8c1a, transparent: true, opacity: 0.26,
      depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  beam.position.y = 95;
  beam.visible = false;
  beam.name = 'beacon-beam-' + beacon.id;
  group.add(beam);
  const light = new THREE.PointLight(0xffa640, 0, 90, 1.6);
  light.position.y = 21;
  group.add(light);
  group.position.set(beacon.x, y, beacon.z);
  group.userData = { crystal, beam, light, beacon };
  group.name = 'beacon-tower-' + beacon.id;
  return group;
}

export function buildAllBuildings() {
  const group = new THREE.Group();
  group.add(buildVillage(), buildHarbor(), buildKeep(), buildSaltArch(), buildFalls());
  const windmill = buildWindmill();
  group.add(windmill);
  group.userData.windmillSails = windmill.userData.sails;
  const beaconGroups = BEACONS.map(buildBeaconTower);
  for (const b of beaconGroups) group.add(b);
  group.userData.beaconGroups = beaconGroups;
  // Signposts naming every landmark at its road junction.
  for (const lm of LANDMARKS) {
    const post = box(0.28, 3.4, 0.28, MAT.timber, lm.x + 6, heightAt(lm.x + 6, lm.z + 4) + 1.7, lm.z + 4);
    const board = box(4.6, 1, 0.16, MAT.plaster, lm.x + 6, heightAt(lm.x + 6, lm.z + 4) + 3.2, lm.z + 4);
    group.add(post, board);
  }
  return group;
}
