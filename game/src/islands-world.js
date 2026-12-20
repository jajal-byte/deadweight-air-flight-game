// The archipelago: 32 seeded islands and 24 storm gates, generated the same
// way every run for a given seed so screenshot presets are deterministic.
import { WORLD } from './config.js';

const ISLAND_NAMES = [
  'Pulau Awal', 'Batu Karang', 'Pasir Putih', 'Teluk Sunyi', 'Bukit Angin',
  'Karang Merah', 'Laguna Biru', 'Pohon Tunggal', 'Muara Kecil', 'Tanjung Asap',
  'Pulau Kembar', 'Batu Layar', 'Rawa Bakau', 'Puncak Kabut', 'Gua Laut',
  'Pasir Hitam', 'Bukit Kapur', 'Teluk Bintang', 'Pulau Sunyi', 'Karang Api',
  'Muara Besar', 'Tanjung Emas', 'Pulau Terakhir', 'Sarang Burung',
  'Karang Hijau', 'Teluk Karang', 'Bukit Pasir', 'Pulau Kabut',
  'Muara Sunyi', 'Tanjung Batu', 'Laguna Emas', 'Landasan Terakhir',
];

// Small deterministic RNG (mulberry32) — same seed, same sea.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildWorld(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const islands = [];
  // Island 0 is home, island 23 carries the sinking runway, and one rescue
  // island sits on the natural route north so the first ring teaches the loop.
  islands.push(makeIsland(0, WORLD.start.x, WORLD.start.z, 300, 46, 0, rng));
  islands.push(makeIsland(1, -260, -820, 250, 64, 3, rng));
  for (let i = 2; i < WORLD.islandCount - 1; i++) {
    let x = 0, z = 0, tries = 0;
    do {
      x = -2100 + rng() * 4200;
      z = -2100 + rng() * 3900;
      tries++;
    } while (tries < 40 && islands.some((o) => Math.hypot(o.x - x, o.z - z) < 520));
    islands.push(makeIsland(i, x, z, 170 + rng() * 190, 34 + rng() * 90, 1 + Math.floor(rng() * 3), rng));
  }
  islands.push(makeIsland(WORLD.islandCount - 1, WORLD.runway.x, WORLD.runway.z, 430, 30, 0, rng));

  // 24 storm gates: pillars of sheared wind strung between the islands.
  // Threading one shoves the aircraft sideways; the gold centre pays a bonus.
  const gates = [];
  for (let i = 0; i < WORLD.gateCount; i++) {
    const a = islands[Math.floor(rng() * 22)];
    const b = islands[Math.floor(rng() * 22)];
    gates.push({
      id: i,
      x: (a.x + b.x) / 2 + (rng() - 0.5) * 300,
      z: (a.z + b.z) / 2 + (rng() - 0.5) * 300,
      radius: 150 + rng() * 70,
      wind: (rng() < 0.5 ? -1 : 1) * (14 + rng() * 16),
      threaded: false,
    });
  }
  // One gate guards the runway approach so the endgame always has weather.
  gates[0].x = 620; gates[0].z = -1250; gates[0].radius = 190; gates[0].wind = 26;
  return { islands, gates, runway: { ...WORLD.runway } };
}

function makeIsland(id, x, z, radius, height, waiting, rng) {
  const palms = [];
  const palmCount = 5 + Math.floor(rng() * 7);
  for (let i = 0; i < palmCount; i++) {
    const ang = rng() * Math.PI * 2, dist = radius * (0.25 + rng() * 0.5);
    palms.push({ dx: Math.cos(ang) * dist, dz: Math.sin(ang) * dist, lean: (rng() - 0.5) * 0.7 });
  }
  return {
    id, name: ISLAND_NAMES[id], x, z, radius, height, palms,
    waiting, rescuedHere: 0, hueShift: rng(),
  };
}

export function islandHeightAt(world, x, z) {
  let best = 0;
  for (const isl of world.islands) {
    const d = Math.hypot(isl.x - x, isl.z - z);
    if (d < isl.radius) best = Math.max(best, isl.height * (1 - d / isl.radius));
  }
  return best;
}

export function nearestWaitingIsland(world, x, z) {
  let best = null, bestDist = Infinity;
  for (const isl of world.islands) {
    if (isl.waiting <= 0) continue;
    const d = Math.hypot(isl.x - x, isl.z - z);
    if (d < bestDist) { bestDist = d; best = isl; }
  }
  return best;
}
