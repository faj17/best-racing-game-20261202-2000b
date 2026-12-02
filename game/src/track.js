// Kiln Rush — track geometry: the closed circuit as a baked spline.
// Builds the centreline samples once, then answers the questions the
// cars and the renderer ask every frame: where am I on the track, how
// far ahead is the next corner, and am I still on the road?

import { ROAD_HALF, TRACK_POINTS, TRACK_SAMPLES, WORLD } from './config.js';

const TAU = Math.PI * 2;

/** Catmull-Rom point on the closed loop through the control points. */
function splinePoint(points, t) {
  const count = points.length;
  const seg = Math.floor(t) % count;
  const u = t - Math.floor(t);
  const p0 = points[(seg - 1 + count) % count];
  const p1 = points[seg];
  const p2 = points[(seg + 1) % count];
  const p3 = points[(seg + 2) % count];
  const u2 = u * u;
  const u3 = u2 * u;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3),
  ];
}

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a <= -Math.PI) a += TAU;
  return a;
}

/** Deterministic seeded random, so the scenery is the same every visit. */
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrack() {
  const count = TRACK_SAMPLES;
  const samples = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * TRACK_POINTS.length;
    const [x, y] = splinePoint(TRACK_POINTS, t);
    samples.push({ x, y, angle: 0, curve: 0 });
  }
  // Heading and curvature per sample, from its neighbours.
  for (let i = 0; i < count; i += 1) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    const here = samples[i];
    here.angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    const ahead = samples[(i + 6) % count];
    here.curve = wrapAngle(Math.atan2(ahead.y - here.y, ahead.x - here.x) - here.angle);
  }
  // Total centreline length, for lap progress in world units.
  let length = 0;
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }

  /** Nearest sample index to (x, y), searching around a hint first. */
  function nearestIndex(x, y, hint) {
    let best = hint;
    let bestD = Infinity;
    const window = 48;
    for (let k = -window; k <= window; k += 1) {
      const i = (hint + k + count) % count;
      const s = samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    // If the hint was stale (teleport / shot staging), fall back to a full scan.
    if (bestD > ROAD_HALF * ROAD_HALF * 4) {
      for (let i = 0; i < count; i += 1) {
        const s = samples[i];
        const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  /** Centreline point at fractional progress p (0..1 around the loop). */
  function pointAt(p) {
    const f = ((p % 1) + 1) % 1;
    const i = Math.floor(f * count) % count;
    return samples[i];
  }

  /** Sample index at fractional progress p. */
  function indexAt(p) {
    const f = ((p % 1) + 1) % 1;
    return Math.floor(f * count) % count;
  }

  /** Signed lateral offset of (x, y) from the centreline at sample i. */
  function lateralOffset(x, y, i) {
    const s = samples[i];
    const dx = x - s.x;
    const dy = y - s.y;
    return -Math.sin(s.angle) * dx + Math.cos(s.angle) * dy;
  }

  // Scenery, placed once: trees clear of the road, tyre stacks on the
  // outside of the sharpest corners, a grandstand on the start straight.
  const rng = mulberry32(20261202);
  const trees = [];
  for (let i = 0; i < 260; i += 1) {
    const x = 120 + rng() * (WORLD.width - 240);
    const y = 120 + rng() * (WORLD.height - 240);
    const near = nearestIndex(x, y, 0);
    if (near.dist > ROAD_HALF + 130) trees.push({ x, y, r: 16 + rng() * 14 });
  }
  const tyreStacks = [];
  for (let i = 0; i < count; i += 8) {
    if (Math.abs(samples[i].curve) > 0.10) {
      const s = samples[i];
      const side = samples[i].curve > 0 ? 1 : -1;
      const nx = Math.cos(s.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2));
      const ny = Math.sin(s.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2));
      tyreStacks.push({ x: s.x + nx * (ROAD_HALF + 42), y: s.y + ny * (ROAD_HALF + 42) });
    }
  }

  return {
    samples, count, length,
    nearestIndex, pointAt, indexAt, lateralOffset,
    trees, tyreStacks,
    startAngle: samples[0].angle,
  };
}
