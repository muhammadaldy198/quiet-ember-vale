// Terrain height field, lake, roads and bridges. One height function is
// shared by rendering, walking, driving, swimming and the map, so the
// map always matches the world the player crosses.
import { WORLD_SIZE, LAKE, ROAD_LOOP, ROAD_SPURS, CAUSEWAY } from './world-data.js';

const CAUSEWAY_LINE = [[CAUSEWAY.x1, CAUSEWAY.z], [225, CAUSEWAY.z], [CAUSEWAY.x2, CAUSEWAY.z]];

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function hill(x, z, cx, cz, radius, height) {
  const d = Math.hypot(x - cx, z - cz) / radius;
  return d >= 1 ? 0 : height * (Math.cos(d * Math.PI) * 0.5 + 0.5);
}

export function heightAt(x, z) {
  let h = 9
    + Math.sin(x * 0.011) * Math.cos(z * 0.013) * 4
    + Math.sin(x * 0.004 + 1.7) * Math.sin(z * 0.005) * 5
    + Math.sin((x + z) * 0.021) * 1.4;
  h += hill(x, z, -275, -250, 210, 34);   // Barrow Keep hill
  h += hill(x, z, 105, -275, 170, 20);    // windmill rise
  h += hill(x, z, -345, 235, 190, 24);    // falls shoulder
  h += hill(x, z, -150, -40, 150, 10);    // listening tree knoll
  h += hill(x, z, 330, -95, 150, 12);     // salt arch meadow
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(360, 470, edge) * 54;   // mountain rim holds the world
  h += smoothstep(390, 470, edge) * Math.sin(Math.atan2(z, x) * 7) * 14;
  const lakeD = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
  h = h * smoothstep(0.55, 1.25, lakeD) + (-3.2) * (1 - smoothstep(0.55, 1.25, lakeD));
  if (lakeD > 1.18) h = Math.max(h, 3.1); // Glassmere is the only lake
  const villageFlat = 1 - smoothstep(55, 130, Math.hypot(x + 30, z - 95));
  h = h * (1 - villageFlat * 0.82) + 5.2 * villageFlat * 0.82;
  const harborFlat = 1 - smoothstep(45, 115, Math.hypot(x - 285, z - 130));
  h = h * (1 - harborFlat * 0.8) + 4.6 * harborFlat * 0.8;
  return h;
}

export function isWater(x, z) {
  return heightAt(x, z) < LAKE.level;
}

const ROAD_SEGMENTS = [];
for (const line of [ROAD_LOOP, ...ROAD_SPURS, CAUSEWAY_LINE]) {
  for (let i = 0; i < line.length - 1; i++) ROAD_SEGMENTS.push([line[i], line[i + 1]]);
}
export function distanceToRoad(x, z) {
  let best = 1e9;
  for (const [[ax, az], [bx, bz]] of ROAD_SEGMENTS) {
    const dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}
export function onRoad(x, z) { return distanceToRoad(x, z) < 6.5; }

// Dijkstra over road nodes: the drawn route on minimap and full map.
const NODES = [];
const NODE_INDEX = new Map();
function nodeId(x, z) {
  const key = x + ',' + z;
  if (!NODE_INDEX.has(key)) { NODE_INDEX.set(key, NODES.length); NODES.push([x, z]); }
  return NODE_INDEX.get(key);
}
const EDGES = new Map();
for (const line of [ROAD_LOOP, ...ROAD_SPURS, CAUSEWAY_LINE]) {
  for (let i = 0; i < line.length - 1; i++) {
    const a = nodeId(line[i][0], line[i][1]);
    const b = nodeId(line[i + 1][0], line[i + 1][1]);
    const w = Math.hypot(line[i][0] - line[i + 1][0], line[i][1] - line[i + 1][1]);
    if (!EDGES.has(a)) EDGES.set(a, []);
    if (!EDGES.has(b)) EDGES.set(b, []);
    EDGES.get(a).push([b, w]); EDGES.get(b).push([a, w]);
  }
}
// Join both causeway ends to the nearest road node so routes can cross.
for (const [ex, ez] of [CAUSEWAY_LINE[0], CAUSEWAY_LINE[2]]) {
  const end = nodeId(ex, ez);
  let best = -1, bd = Infinity;
  NODES.forEach(([nx, nz], i) => {
    if (i === end) return;
    const d = Math.hypot(nx - ex, nz - ez);
    if (d < bd) { bd = d; best = i; }
  });
  EDGES.get(end).push([best, bd]);
  EDGES.get(best).push([end, bd]);
}
function nearestNode(x, z) {
  let best = 0, bd = 1e18;
  NODES.forEach(([nx, nz], i) => {
    const d = (nx - x) ** 2 + (nz - z) ** 2;
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}
export function routeTo(fromX, fromZ, toX, toZ) {
  const start = nearestNode(fromX, fromZ);
  const goal = nearestNode(toX, toZ);
  const dist = new Array(NODES.length).fill(Infinity);
  const prev = new Array(NODES.length).fill(-1);
  const done = new Set();
  dist[start] = 0;
  while (done.size < NODES.length) {
    let u = -1, bd = Infinity;
    for (let i = 0; i < NODES.length; i++) if (!done.has(i) && dist[i] < bd) { bd = dist[i]; u = i; }
    if (u < 0 || u === goal) break;
    done.add(u);
    for (const [v, w] of EDGES.get(u) || []) {
      if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
    }
  }
  const path = [];
  let cur = goal;
  while (cur >= 0) { path.unshift(NODES[cur]); if (cur === start) break; cur = prev[cur]; }
  return [[fromX, fromZ], ...path, [toX, toZ]];
}

function terrainColor(x, z, h) {
  const road = distanceToRoad(x, z);
  if (road < 5.2 && h > LAKE.level + 0.4) return [0.48, 0.34, 0.17];
  if (h < LAKE.level + 0.7) return [0.62, 0.48, 0.26];
  if (h > 64) return [0.82, 0.86, 0.92];
  if (h > 42) return [0.26, 0.25, 0.29];
  if (h > 26) return [0.14, 0.32, 0.15];
  const meadow = 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.037);
  return [0.06 + meadow * 0.05, 0.3 + meadow * 0.1, 0.08];
}

export function buildTerrain() {
  const seg = 190;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const c = terrainColor(x, z, h);
    colors.set(c, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  mesh.name = 'embervale-terrain-with-painted-roads';
  return mesh;
}

export function buildWater() {
  const geo = new THREE.CircleGeometry(1, 64);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhongMaterial({
    color: 0x1f6f9f, transparent: true, opacity: 0.86,
    shininess: 180, specular: 0xbfe8ff,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(LAKE.rx + 26, 1, LAKE.rz + 26);
  mesh.position.set(LAKE.x, LAKE.level, LAKE.z);
  mesh.name = 'glassmere-lake';
  return mesh;
}

export function buildRouteMarkers() {
  // Glowing posts along the road loop: the route reads in-world, not only on the map.
  const group = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 2.4, 6);
  const lampGeo = new THREE.SphereGeometry(0.34, 10, 8);
  const postMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc46b });
  const posts = [];
  for (const line of [ROAD_LOOP, ...ROAD_SPURS]) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (let d = 14; d < len; d += 34) {
        const t = d / len;
        posts.push([ax + (bx - ax) * t + 5.4, az + (bz - az) * t]);
      }
    }
  }
  const postMesh = new THREE.InstancedMesh(postGeo, postMat, posts.length);
  const lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, posts.length);
  const m = new THREE.Matrix4();
  posts.forEach(([x, z], i) => {
    const y = heightAt(x, z);
    m.makeTranslation(x, y + 1.2, z); postMesh.setMatrixAt(i, m);
    m.makeTranslation(x, y + 2.55, z); lampMesh.setMatrixAt(i, m);
  });
  group.add(postMesh, lampMesh);
  group.name = 'lantern-posts-marking-every-road';
  return group;
}
