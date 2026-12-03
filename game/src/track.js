// The Neon Ridge circuit: a closed loop drawn through hand-placed control
// points, smoothed with a Catmull-Rom spline and baked into a dense list of
// centre-line samples. Everything else in the game (drawing, off-track
// tests, lap progress, the AI's racing line) reads these samples, so the
// track has exactly one definition.

import { TRACK_HALF_WIDTH } from './config.js';

/**
 * Control points of the loop, clockwise from the start straight at the
 * bottom. The shape is a lopsided peanut: a fast bottom straight, a tight
 * hairpin at the right, a climbing S through the top and a long left sweep.
 */
const CONTROL_POINTS = [
  [330, 618], [560, 632], [790, 622], [950, 596],
  [1058, 520], [1088, 420], [1010, 348], [900, 330],
  [838, 250], [880, 148], [762, 96], [596, 118],
  [470, 92], [330, 108], [212, 168], [168, 268],
  [222, 348], [168, 448], [196, 548], [248, 600],
];

/** Samples per spline segment: 20 control points become 400 samples. */
const SAMPLES_PER_SEGMENT = 20;

/** One point on the centre line: position, heading and how sharp the bend is. */
function makeSample(x, y) {
  return { x, y, angle: 0, bend: 0, dist: 0 };
}

/** Catmull-Rom interpolation between p1 and p2 with neighbours p0 and p3. */
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

/** Bake the control points into the dense, closed sample list the game uses. */
function bakeSamples() {
  const points = CONTROL_POINTS;
  const count = points.length;
  const samples = [];
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j += 1) {
      const spot = splinePoint(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT);
      samples.push(makeSample(spot.x, spot.y));
    }
  }
  let travelled = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const here = samples[i];
    const next = samples[(i + 1) % samples.length];
    const prev = samples[(i - 1 + samples.length) % samples.length];
    here.angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    const ahead = samples[(i + 6) % samples.length];
    const behind = samples[(i - 6 + samples.length) % samples.length];
    let turn = Math.atan2(ahead.y - behind.y, ahead.x - behind.x) - here.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    here.bend = Math.abs(turn);
    here.dist = travelled;
    travelled += Math.hypot(next.x - here.x, next.y - here.y);
  }
  return { samples, length: travelled };
}

const BAKED = bakeSamples();

/** The centre-line samples, in driving order, closed (last joins back to first). */
export const SAMPLES = BAKED.samples;

/** Total length of one lap in pixels. */
export const TRACK_LENGTH = BAKED.length;

/** Index of the sample where the start/finish line sits. */
export const START_INDEX = 0;

/**
 * The sample nearest to a point, searching near a hint index first so a car
 * can be tracked frame to frame without scanning the whole lap.
 */
export function nearestSample(x, y, hint) {
  const total = SAMPLES.length;
  let best = hint;
  let bestDist = Infinity;
  for (let off = -30; off <= 30; off += 1) {
    const idx = ((hint + off) % total + total) % total;
    const s = SAMPLES[idx];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) { bestDist = d; best = idx; }
  }
  // If the car teleported (reset), the local window misses; fall back to a full scan.
  if (bestDist > 160 * 160) {
    for (let i = 0; i < total; i += 1) {
      const s = SAMPLES[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestDist) { bestDist = d; best = i; }
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

/** Signed sideways offset of a point from the centre line at a sample: + is left of travel. */
export function lateralOffset(x, y, index) {
  const s = SAMPLES[index];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return (x - s.x) * nx + (y - s.y) * ny;
}

/** True when a point is on the asphalt (within the half width, kerb included). */
export function onTrack(x, y, index) {
  const s = SAMPLES[index];
  const dx = x - s.x;
  const dy = y - s.y;
  return dx * dx + dy * dy <= (TRACK_HALF_WIDTH + 4) * (TRACK_HALF_WIDTH + 4);
}

/** A point on the centre line `ahead` samples in front of `index`, shifted sideways by `lateral`. */
export function pointAt(index, ahead, lateral) {
  const total = SAMPLES.length;
  const s = SAMPLES[((index + ahead) % total + total) % total];
  return {
    x: s.x - Math.sin(s.angle) * lateral,
    y: s.y + Math.cos(s.angle) * lateral,
    angle: s.angle,
  };
}

/** The speed the bend at a sample allows, px/s: straights are flat out, the hairpin is not. */
export function cornerSpeed(index) {
  const total = SAMPLES.length;
  const here = ((index % total) + total) % total;
  const s = SAMPLES[here];
  const bend = Math.max(s.bend, SAMPLES[(here + 10) % total].bend, SAMPLES[(here + 20) % total].bend);
  return Math.max(118, 348 - bend * 560);
}
