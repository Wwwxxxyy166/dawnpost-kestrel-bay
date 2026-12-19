// Kestrel Bay: a ring of islets around a sheltered bay, Gullstrip runway
// on the home island, lighthouse, harbour town and the dawn ring course.
import { clamp, lerp } from './config.js';

const ISLETS = [
  { x: 0, z: 0, r: 620, h: 74, name: 'Gull Island' },
  { x: -1250, z: 850, r: 520, h: 118, name: 'Kestrel Head' },
  { x: 1350, z: 1050, r: 560, h: 96, name: 'Tern Isle' },
  { x: -650, z: 2050, r: 640, h: 150, name: 'High Skerry' },
  { x: 900, z: 2350, r: 700, h: 132, name: 'Amber Fell' },
  { x: 60, z: 3350, r: 820, h: 178, name: 'North Crown' },
  { x: -2100, z: -350, r: 560, h: 88, name: 'West Holm' },
  { x: 2150, z: -250, r: 600, h: 104, name: 'East Holm' },
  { x: -1500, z: -1650, r: 680, h: 122, name: 'South Reach' },
  { x: 1550, z: -1750, r: 720, h: 140, name: 'Gale Point' },
  { x: 0, z: -2650, r: 780, h: 160, name: 'Far Beacon' },
];

export const RUNWAY = { x: 0, z: -260, heading: 0, length: 560, width: 46, elev: 14 };
export const LIGHTHOUSE = { x: -430, z: 330, base: 0 };
export const TOWN = { x: 330, z: 120 };

function ridgeNoise(x, z) {
  return Math.sin(x * 0.0041 + z * 0.0023) * 9
    + Math.sin(x * 0.011 - z * 0.007) * 5
    + Math.sin((x + z) * 0.021) * 2.4;
}

export function terrainHeight(x, z) {
  let h = -14;
  for (const isle of ISLETS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isle.r;
    if (d < 1.6) {
      const dome = Math.max(0, 1 - d * d);
      h = Math.max(h, isle.h * dome * dome + ridgeNoise(x, z) * dome - 6);
    }
  }
  // Flatten Gullstrip and its apron so landings are honest.
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z - RUNWAY.z);
  const flat = clamp(1 - Math.max(rx / 190, rz / (RUNWAY.length / 2 + 170)), 0, 1);
  if (flat > 0) h = lerp(h, RUNWAY.elev, Math.min(1, flat * 1.6));
  // Flatten the harbour shelf by the town.
  const td = Math.hypot(x - TOWN.x, z - TOWN.z);
  if (td < 320) h = lerp(h, 10, clamp(1 - td / 320, 0, 1) * 0.85);
  return h;
}

export function isOverRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + 8
    && Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2;
}

// The dawn ring course: a climbing circuit out over the bay and home.
const COURSE = [
  { x: 0, y: 150, z: 650 }, { x: -620, y: 210, z: 1250 },
  { x: -250, y: 300, z: 1950 }, { x: 560, y: 260, z: 2350 },
  { x: 980, y: 190, z: 1500 }, { x: 720, y: 150, z: 620 },
  { x: 180, y: 120, z: -80 }, { x: -520, y: 170, z: -720 },
  { x: 420, y: 230, z: -1250 },
];

export function makeRings(count) {
  return COURSE.slice(0, count).map((p, i) => ({
    ...p, id: i + 1, radius: 42, taken: false,
    low: p.y < 170,
  }));
}

export function treesNear(cx, cz, radius) {
  // Deterministic pine stands: same trees every flight, no stored map.
  const trees = [];
  const step = 95;
  const gx = Math.floor((cx - radius) / step), gz = Math.floor((cz - radius) / step);
  const span = Math.ceil(radius * 2 / step);
  for (let i = 0; i <= span; i++) {
    for (let j = 0; j <= span; j++) {
      const seed = Math.sin((gx + i) * 127.1 + (gz + j) * 311.7) * 43758.5453;
      const frac = seed - Math.floor(seed);
      if (frac < 0.42) continue;
      const x = (gx + i) * step + frac * 60;
      const z = (gz + j) * step + (1 - frac) * 60;
      const h = terrainHeight(x, z);
      if (h > 16 && h < 118 && !isOverRunway(x, z)) {
        trees.push({ x, z, h, s: 0.8 + frac * 0.7 });
      }
    }
  }
  return trees;
}

export function townHouses() {
  const houses = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996;
    const r = 40 + (i % 7) * 34;
    const x = TOWN.x + Math.cos(a) * r;
    const z = TOWN.z + Math.sin(a) * r * 0.8;
    houses.push({
      x, z, h: Math.max(terrainHeight(x, z), 8),
      w: 22 + (i % 4) * 6, tall: 14 + (i % 5) * 5,
      hue: ['#f3e5cf', '#e8b4a0', '#bcd3e8', '#f6d8a8'][i % 4],
      roof: ['#a44a3a', '#5d6d7e', '#8a5a44'][i % 3],
    });
  }
  return houses;
}
LIGHTHOUSE.base = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
