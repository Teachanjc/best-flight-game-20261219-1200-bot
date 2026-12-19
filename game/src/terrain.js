export const SEA_LEVEL = 0;

export const ISLANDS = [
  { name: 'home', x: 0, z: 0, radius: 300, peak: 70, trees: 26 },
  { name: 'alder', x: 1500, z: -550, radius: 240, peak: 95, trees: 20 },
  { name: 'brine', x: -1000, z: 950, radius: 220, peak: 80, trees: 18 },
  { name: 'light', x: 650, z: 1500, radius: 200, peak: 60, trees: 12 },
  { name: 'far', x: 2600, z: 700, radius: 260, peak: 120, trees: 22 },
  { name: 'north', x: -1800, z: -1200, radius: 280, peak: 140, trees: 24 },
  { name: 'skerry', x: 950, z: -750, radius: 130, peak: 42, trees: 8 },
  { name: 'skerry2', x: 1750, z: 320, radius: 110, peak: 36, trees: 6 },
];

export const STRIPS = [
  { id: 'home', island: 'home', x: 0, z: 60, heading: 0, length: 260, width: 56 },
  { id: 'alder', island: 'alder', x: 1500, z: -500, heading: 0.5, length: 220, width: 50 },
  { id: 'brine', island: 'brine', x: -1000, z: 1000, heading: -0.4, length: 220, width: 50 },
  { id: 'light', island: 'light', x: 650, z: 1550, heading: 1.1, length: 200, width: 48 },
];

export const LIGHTHOUSE = { x: 650, z: 1330, height: 46 };

export const RINGS = [
  { x: 420, z: -120, alt: 130 },
  { x: 850, z: -320, alt: 160 },
  { x: 1250, z: -420, alt: 185 },
  { x: 1620, z: -260, alt: 160 },
  { x: 1950, z: 40, alt: 130 },
];

export const CLOUDS = [
  { x: 300, z: -900, alt: 320, size: 260 },
  { x: 1100, z: 300, alt: 340, size: 320 },
  { x: -700, z: -600, alt: 300, size: 240 },
  { x: 2000, z: -900, alt: 360, size: 300 },
  { x: -1400, z: 500, alt: 330, size: 280 },
  { x: 900, z: 1200, alt: 310, size: 250 },
];

export function islandAt(x, z) {
  let best = null;
  let bestD = Infinity;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < bestD) {
      bestD = d;
      best = isl;
    }
  }
  return { island: best, dist: bestD };
}

export function rawTerrainHeight(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.radius) {
      const t = 1 - d / isl.radius;
      const ridge = 1 + 0.35 * Math.sin(x * 0.021 + isl.x) * Math.cos(z * 0.017 + isl.z);
      h = Math.max(h, isl.peak * t * t * ridge);
    }
  }
  return h;
}

export function terrainHeight(x, z) {
  let h = rawTerrainHeight(x, z);
  for (const strip of STRIPS) {
    const dx = x - strip.x;
    const dz = z - strip.z;
    const along = dx * Math.sin(strip.heading) + dz * Math.cos(strip.heading);
    const across = dx * Math.cos(strip.heading) - dz * Math.sin(strip.heading);
    const d = Math.max(Math.abs(along) / (strip.length / 2), Math.abs(across) / (strip.width / 2));
    if (d < 2) {
      const base = rawTerrainHeight(strip.x, strip.z);
      let f = d <= 1 ? 1 : 2 - d;
      f = f * f * (3 - 2 * f);
      h = h * (1 - f) + base * f;
    }
  }
  return h;
}

export function stripById(id) {
  return STRIPS.find((s) => s.id === id);
}

export function stripEnds(strip) {
  const dx = Math.sin(strip.heading) * strip.length / 2;
  const dz = Math.cos(strip.heading) * strip.length / 2;
  return {
    a: { x: strip.x - dx, z: strip.z - dz },
    b: { x: strip.x + dx, z: strip.z + dz },
  };
}

export function onStrip(x, z, strip) {
  const dx = x - strip.x;
  const dz = z - strip.z;
  const along = dx * Math.sin(strip.heading) + dz * Math.cos(strip.heading);
  const across = dx * Math.cos(strip.heading) - dz * Math.sin(strip.heading);
  return Math.abs(along) <= strip.length / 2 && Math.abs(across) <= strip.width / 2;
}

export function stripAlignment(x, z, heading, strip) {
  let diff = heading - strip.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}
