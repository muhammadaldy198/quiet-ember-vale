// Wren the lamplighter, the brass buggy and the villagers. Built from
// primitives with animated limbs, scarf, lantern and spinning wheels.
import { seededRandom, VILLAGER_LINES } from './world-data.js';
import { heightAt } from './terrain.js';

function part(geo, mat, x, y, z) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

export function buildLamplighter() {
  const wren = new THREE.Group();
  const cloakMat = new THREE.MeshLambertMaterial({ color: 0xb03a2e });
  const tunicMat = new THREE.MeshLambertMaterial({ color: 0x2e6f6a });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xe8b48c });
  const bootMat = new THREE.MeshLambertMaterial({ color: 0x4a3226 });
  const cloak = part(new THREE.ConeGeometry(0.82, 2.7, 10), cloakMat, 0, 1.85, -0.42);
  wren.add(cloak);
  wren.add(part(new THREE.CylinderGeometry(0.52, 0.68, 1.7, 10), tunicMat, 0, 2.05, 0));
  wren.add(part(new THREE.SphereGeometry(0.52, 14, 12), skinMat, 0, 3.35, 0));
  const hat = part(new THREE.ConeGeometry(0.95, 1.25, 12), new THREE.MeshLambertMaterial({ color: 0xe0a83c }), 0, 4.05, 0);
  hat.rotation.z = 0.14;
  wren.add(hat);
  wren.add(part(new THREE.CylinderGeometry(0.92, 0.92, 0.14, 14), new THREE.MeshLambertMaterial({ color: 0xc78f2d }), 0, 3.62, 0));
  const scarf = part(new THREE.TorusGeometry(0.46, 0.17, 8, 16), new THREE.MeshLambertMaterial({ color: 0xf2c14e }), 0, 2.92, 0);
  scarf.rotation.x = Math.PI / 2;
  wren.add(scarf);
  const scarfTail = part(new THREE.BoxGeometry(0.42, 1.5, 0.1), scarf.material, 0.3, 2.3, -0.55);
  scarfTail.name = 'scarf-tail';
  wren.add(scarfTail);
  const limbs = {};
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.72, 2.72, 0);
    arm.add(part(new THREE.CylinderGeometry(0.19, 0.16, 1.45, 8), tunicMat, 0, -0.68, 0));
    arm.add(part(new THREE.SphereGeometry(0.21, 8, 8), skinMat, 0, -1.45, 0));
    wren.add(arm);
    limbs[side < 0 ? 'armL' : 'armR'] = arm;
    const leg = new THREE.Group();
    leg.position.set(side * 0.3, 1.25, 0);
    leg.add(part(new THREE.CylinderGeometry(0.23, 0.19, 1.25, 8), bootMat, 0, -0.6, 0));
    leg.add(part(new THREE.BoxGeometry(0.36, 0.24, 0.72), bootMat, 0, -1.2, 0.16));
    wren.add(leg);
    limbs[side < 0 ? 'legL' : 'legR'] = leg;
  }
  // The lantern Wren carries everywhere: warm light, visible at dusk.
  const lantern = new THREE.Group();
  lantern.add(part(new THREE.BoxGeometry(0.5, 0.66, 0.5), new THREE.MeshLambertMaterial({ color: 0x3a3a42 }), 0, 0, 0));
  const flame = part(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc46b }), 0, 0, 0);
  flame.castShadow = false;
  lantern.add(flame);
  const glow = new THREE.PointLight(0xffa640, 1.15, 34, 1.8);
  lantern.add(glow);
  lantern.position.set(1.05, 1.55, 0.35);
  lantern.name = 'wrens-lantern';
  wren.add(lantern);
  wren.userData = { limbs, scarfTail, lantern };
  wren.name = 'wren-the-lamplighter';
  return wren;
}

export function animateLamplighter(wren, speed, time, swimming) {
  const { limbs, scarfTail } = wren.userData;
  const swing = Math.min(1, speed / 9) * (swimming ? 0.45 : 0.85);
  const phase = time * (4 + speed * 0.75);
  limbs.legL.rotation.x = Math.sin(phase) * swing;
  limbs.legR.rotation.x = Math.sin(phase + Math.PI) * swing;
  limbs.armL.rotation.x = Math.sin(phase + Math.PI) * swing * 0.8;
  limbs.armR.rotation.x = swimming ? Math.sin(phase) * 1.5 : Math.sin(phase) * swing * 0.45 - 0.35;
  wren.position.y += Math.abs(Math.sin(phase)) * 0.07 * Math.min(1, speed / 6);
  scarfTail.rotation.x = -0.35 - Math.min(1, speed / 14) * 0.9 + Math.sin(time * 3.1) * 0.12;
}

export function buildBrassBuggy() {
  const buggy = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xc75b39 });
  const brassMat = new THREE.MeshLambertMaterial({ color: 0xd9a441 });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x33333c });
  const body = part(new THREE.BoxGeometry(3.1, 1.15, 5.6), bodyMat, 0, 1.25, 0);
  buggy.add(body);
  buggy.add(part(new THREE.BoxGeometry(2.7, 0.85, 1.9), brassMat, 0, 1.75, 1.95));
  buggy.add(part(new THREE.BoxGeometry(2.5, 1.5, 2.3), darkMat, 0, 2.35, -0.55));
  const canopy = part(new THREE.SphereGeometry(1.65, 14, 10),
    new THREE.MeshLambertMaterial({ color: 0xf2e3c2 }), 0, 3.15, -0.55);
  canopy.scale.set(0.95, 0.62, 1.35);
  buggy.add(canopy);
  buggy.add(part(new THREE.BoxGeometry(2.9, 0.28, 3.4), brassMat, 0, 2.62, -0.55));
  buggy.add(part(new THREE.CylinderGeometry(0.3, 0.42, 1.7, 10), brassMat, -1.15, 2.6, -2.35));
  buggy.add(part(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), -1.05, 1.55, 2.95));
  buggy.add(part(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), 1.05, 1.55, 2.95));
  const headlamp = new THREE.SpotLight(0xffd98a, 0, 85, 0.5, 0.45, 1.2);
  headlamp.position.set(0, 1.7, 2.9);
  headlamp.target.position.set(0, 0.4, 42);
  buggy.add(headlamp, headlamp.target);
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.55, 16);
  const hubGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.6, 10);
  for (const [x, z, front] of [[-1.62, 1.95, 1], [1.62, 1.95, 1], [-1.62, -1.95, 0], [1.62, -1.95, 0]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.92, z);
    const wheel = part(wheelGeo, darkMat, 0, 0, 0);
    wheel.rotation.z = Math.PI / 2;
    const hub = part(hubGeo, brassMat, 0, 0, 0);
    hub.rotation.z = Math.PI / 2;
    pivot.add(wheel, hub);
    pivot.userData = { wheel, hub, front: !!front };
    buggy.add(pivot);
    wheels.push(pivot);
  }
  buggy.userData = { wheels, headlamp };
  buggy.name = 'brass-buggy-vehicle';
  return buggy;
}

export function buildVillagers() {
  const rand = seededRandom(60606);
  const group = new THREE.Group();
  const homes = [
    [-42, 88], [-18, 104], [-52, 112], [6, 82], [-24, 72],
    [272, 122], [296, 140], [258, 136], [120, 262], [-140, -28],
  ];
  const coatColors = [0x4e7a9b, 0x7a9b4e, 0x9b4e6d, 0x6d4e9b, 0x9b7a4e];
  homes.forEach(([x, z], i) => {
    const person = new THREE.Group();
    const coat = new THREE.MeshLambertMaterial({ color: coatColors[i % coatColors.length] });
    person.add(part(new THREE.ConeGeometry(0.85, 2.5, 9), coat, 0, 1.45, 0));
    person.add(part(new THREE.SphereGeometry(0.46, 12, 10),
      new THREE.MeshLambertMaterial({ color: 0xe8b48c }), 0, 3.05, 0));
    person.add(part(new THREE.CylinderGeometry(0.72, 0.72, 0.16, 12),
      new THREE.MeshLambertMaterial({ color: 0x8a6d3b }), 0, 3.38, 0));
    person.position.set(x, heightAt(x, z), z);
    person.userData = {
      homeX: x, homeZ: z, phase: rand() * 20, radius: 7 + rand() * 13,
      line: VILLAGER_LINES[i % VILLAGER_LINES.length], name: 'Villager',
    };
    person.name = 'embervale-villager';
    group.add(person);
  });
  group.name = 'villagers-of-ternwick-and-gullhaven';
  return group;
}
