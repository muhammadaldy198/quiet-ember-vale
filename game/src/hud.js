// HUD: minimap, full map, compass and quest tracker. The map is painted
// from the same height field and road graph as the 3D world, with the
// chosen route drawn dashed to the current objective.
import { LANDMARKS, BEACONS, ROAD_LOOP, ROAD_SPURS, LAKE, WORLD_SIZE, SLUICES, CAUSEWAY } from './world-data.js';
import { heightAt, routeTo } from './terrain.js';

let paintedMap = null;
export function paintWorldMap() {
  if (paintedMap) return paintedMap;
  const size = 760;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cell = 5;
  for (let py = 0; py < size; py += cell) {
    for (let px = 0; px < size; px += cell) {
      const x = (px / size - 0.5) * WORLD_SIZE;
      const z = (py / size - 0.5) * WORLD_SIZE;
      const h = heightAt(x, z);
      let color;
      if (h < LAKE.level) color = '#2e7fa8';
      else if (h < LAKE.level + 0.8) color = '#d9c184';
      else if (h > 52) color = '#eef1f5';
      else if (h > 34) color = '#76727e';
      else if (h > 22) color = '#5d7a4a';
      else color = '#69a854';
      ctx.fillStyle = color;
      ctx.fillRect(px, py, cell, cell);
    }
  }
  const toPx = (x, z) => [(x / WORLD_SIZE + 0.5) * size, (z / WORLD_SIZE + 0.5) * size];
  ctx.strokeStyle = '#e8d5a0';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const line of [ROAD_LOOP, ...ROAD_SPURS]) {
    ctx.beginPath();
    line.forEach(([x, z], i) => {
      const [px, py] = toPx(x, z);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  // Floodgate causeway across Glassmere plus its three sluice gates.
  const [cx1, cy1] = toPx(CAUSEWAY.x1, CAUSEWAY.z);
  const [cx2, cy2] = toPx(CAUSEWAY.x2, CAUSEWAY.z);
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(cx1, cy1); ctx.lineTo(cx2, cy2); ctx.stroke();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx1, cy1); ctx.lineTo(cx2, cy2); ctx.stroke();
  for (const sluice of SLUICES) {
    const [px, py] = toPx(sluice.x, sluice.z);
    ctx.fillStyle = '#c0392b';
    ctx.strokeStyle = '#fff7e0';
    ctx.lineWidth = 2;
    ctx.fillRect(px - 6, py - 6, 12, 12);
    ctx.strokeRect(px - 6, py - 6, 12, 12);
  }
  paintedMap = canvas;
  return canvas;
}

function drawRoute(ctx, size, player, objective) {
  if (!objective) return;
  const route = routeTo(player.x, player.z, objective.x, objective.z);
  const toPx = (x, z) => [(x / WORLD_SIZE + 0.5) * size, (z / WORLD_SIZE + 0.5) * size];
  for (const [style, width] of [['#7a4d12', size / 95], ['#ffdf6b', size / 150]]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = Math.max(2.5, width);
    ctx.setLineDash([size / 55, size / 80]);
    ctx.beginPath();
    route.forEach(([x, z], i) => {
      const [px, py] = toPx(x, z);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

export function drawMinimap(canvas, player, heading, objective, litBeacons) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const map = paintWorldMap();
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
  ctx.clip();
  const view = 330; // world units across the minimap
  const scale = size / view;
  const cx = (player.x / WORLD_SIZE + 0.5) * map.width;
  const cy = (player.z / WORLD_SIZE + 0.5) * map.height;
  const src = view / WORLD_SIZE * map.width;
  ctx.drawImage(map, cx - src / 2, cy - src / 2, src, src, 0, 0, size, size);
  const local = (x, z) => [size / 2 + (x - player.x) * scale, size / 2 + (z - player.z) * scale];
  if (objective) {
    const route = routeTo(player.x, player.z, objective.x, objective.z);
    for (const [style, width] of [['#7a4d12', 5.5], ['#ffdf6b', 3.2]]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      route.forEach(([x, z], i) => {
        const [px, py] = local(x, z);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const [px, py] = local(lm.x, lm.z);
    if (px < -10 || py < -10 || px > size + 10 || py > size + 10) continue;
    ctx.fillStyle = '#fff7e0';
    ctx.strokeStyle = '#5a4230';
    ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  for (const b of BEACONS) {
    const [px, py] = local(b.x, b.z);
    if (px < -10 || py < -10 || px > size + 10 || py > size + 10) continue;
    ctx.fillStyle = litBeacons.has(b.id) ? '#ffb84d' : '#3a3a44';
    ctx.beginPath();
    ctx.moveTo(px, py - 7); ctx.lineTo(px + 5, py + 4); ctx.lineTo(px - 5, py + 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff2cf'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (objective) {
    const [px, py] = local(objective.x, objective.z);
    const clampedX = Math.min(size - 14, Math.max(14, px));
    const clampedY = Math.min(size - 14, Math.max(14, py));
    ctx.fillStyle = '#ffdf6b';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('◆', clampedX, clampedY + 6);
  }
  // Player arrow, rotated to heading.
  ctx.translate(size / 2, size / 2);
  ctx.rotate(heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#8a2f23';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,240,200,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', size / 2, 19);
}

export function drawFullMap(canvas, player, objective, litBeacons, discovered) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(paintWorldMap(), 0, 0, size, size);
  drawRoute(ctx, size, player, objective);
  const toPx = (x, z) => [(x / WORLD_SIZE + 0.5) * size, (z / WORLD_SIZE + 0.5) * size];
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const [px, py] = toPx(lm.x, lm.z);
    ctx.fillStyle = discovered.has(lm.id) ? '#fff7e0' : 'rgba(255,247,224,0.55)';
    ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#2e2418';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(lm.name, px, py - 12);
  }
  for (const b of BEACONS) {
    const [px, py] = toPx(b.x, b.z);
    ctx.fillStyle = litBeacons.has(b.id) ? '#ffb84d' : '#3a3a44';
    ctx.beginPath();
    ctx.moveTo(px, py - 11); ctx.lineTo(px + 8, py + 7); ctx.lineTo(px - 8, py + 7);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff2cf'; ctx.lineWidth = 2; ctx.stroke();
  }
  const [px, py] = toPx(player.x, player.z);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#2e2418';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('You are here', px, py + 28);
}

export function drawCompass(canvas, heading, objective, player) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const points = [[0, 'N'], [Math.PI / 2, 'E'], [Math.PI, 'S'], [-Math.PI / 2, 'W']];
  ctx.textAlign = 'center';
  for (let i = -8; i <= 8; i++) {
    const angle = Math.round((heading + i * 0.22) / 0.22) * 0.22;
    const offset = (angle - heading) / 0.22;
    const x = w / 2 + offset * 26;
    ctx.fillStyle = 'rgba(255,247,224,0.65)';
    ctx.fillRect(x, h - 12, 2, 8);
  }
  for (const [angle, label] of points) {
    let diff = angle - heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const x = w / 2 + diff / 0.22 * 26;
    if (x < 12 || x > w - 12) continue;
    ctx.fillStyle = label === 'N' ? '#ffdf6b' : '#fff7e0';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(label, x, 20);
  }
  if (objective) {
    const target = Math.atan2(objective.x - player.x, -(objective.z - player.z));
    let diff = target - heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const x = Math.min(w - 14, Math.max(14, w / 2 + diff / 0.22 * 26));
    ctx.fillStyle = '#ffdf6b';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('◆', x, h - 2);
  }
}
