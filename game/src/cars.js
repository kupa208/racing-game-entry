// Cars: one arcade physics step shared by the player and the AI, so a rival
// obeys the same grip, drag and grass as you do. The player reads the
// keyboard; each rival steers for a point on the racing line, brakes for the
// bend ahead and lifts off instead of rear-ending the car in front.

import { CAR, GRASS, CAR_PAINTS } from './config.js';
import { SAMPLES, TRACK_LENGTH, nearestSample, onTrack, pointAt, cornerSpeed } from './track.js';

const TAU = Math.PI * 2;

/** Wrap an angle to -PI..PI. */
function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

/** A car on the grid. `unwrapped` is its race distance in pixels: negative before the line. */
export function createCar(index, isPlayer) {
  const paint = CAR_PAINTS[index % CAR_PAINTS.length];
  return {
    index,
    isPlayer,
    name: paint.name,
    body: paint.body,
    trim: paint.trim,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    sample: 0,
    unwrapped: 0,
    offTrack: false,
    drifting: false,
    slip: 0,
    finished: false,
    finishTime: 0,
    // AI temperament: how much of the corner speed it dares use, and its lane.
    skill: 0.9 + index * 0.045,
    lane: [-20, 14, -6, 22][index % 4],
    laneShift: 0,
    bumped: false,
  };
}

/** Put a car on the starting grid: two columns of slots just behind the start line. */
export function placeOnGrid(car, slot) {
  const total = SAMPLES.length;
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const idx = ((total - 10 - row * 13) % total + total) % total;
  const s = SAMPLES[idx];
  const lateral = col === 0 ? -23 : 23;
  car.x = s.x - Math.sin(s.angle) * lateral;
  car.y = s.y + Math.cos(s.angle) * lateral;
  car.angle = s.angle;
  car.vx = 0;
  car.vy = 0;
  car.sample = idx;
  car.unwrapped = s.dist - TRACK_LENGTH;
  car.offTrack = false;
  car.drifting = false;
  car.finished = false;
  car.finishTime = 0;
  car.laneShift = 0;
}

/** Signed speed along the nose, px/s (negative when reversing). */
export function forwardSpeed(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}

/** Total speed, px/s. */
export function speedOf(car) {
  return Math.hypot(car.vx, car.vy);
}

/** Refresh a car's track sample, race distance and surface after it moves. */
function updateProgress(car) {
  const before = SAMPLES[car.sample].dist;
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  let delta = SAMPLES[car.sample].dist - before;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  car.unwrapped += delta;
  car.offTrack = !onTrack(car.x, car.y, car.sample);
}

/**
 * Move one car for dt seconds under `controls` ({throttle: -1..1, steer: -1..1, drift: bool}).
 * The model: engine pushes along the nose, grip bleeds sideways velocity
 * away (less of it while the handbrake is held, which is what makes a
 * drift), drag and the surface set the top speed.
 */
export function stepCar(car, controls, dt) {
  const fwd = forwardSpeed(car);
  const speed = speedOf(car);
  const surface = car.offTrack ? GRASS : null;
  const topSpeed = surface ? GRASS.topSpeed : CAR.topSpeed;

  // Steering bites once the car rolls, and fades a little at full speed.
  const steerAuthority = Math.max(-1, Math.min(1, fwd / 55));
  const fade = 1 - CAR.steerFade * Math.min(1, Math.abs(fwd) / CAR.topSpeed);
  car.angle += controls.steer * CAR.steerRate * steerAuthority * fade * dt;

  // Engine, brake and reverse share one pedal axis.
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  if (controls.throttle > 0) {
    const headroom = Math.max(0, 1 - Math.max(0, fwd) / topSpeed);
    car.vx += cos * CAR.engineForce * headroom * controls.throttle * dt;
    car.vy += sin * CAR.engineForce * headroom * controls.throttle * dt;
  } else if (controls.throttle < 0) {
    if (fwd > 6) {
      car.vx -= cos * CAR.brakeForce * dt;
      car.vy -= sin * CAR.brakeForce * dt;
    } else {
      const headroom = Math.max(0, 1 - Math.max(0, -fwd) / CAR.topReverse);
      car.vx -= cos * CAR.reverseForce * headroom * dt;
      car.vy -= sin * CAR.reverseForce * headroom * dt;
    }
  }

  // Grip: split velocity into along-nose and sideways, then bleed the sideways part.
  const along = car.vx * cos + car.vy * sin;
  let sideX = car.vx - along * cos;
  let sideY = car.vy - along * sin;
  const baseGrip = surface ? GRASS.grip : CAR.grip;
  const grip = controls.drift && !surface ? CAR.driftGrip : baseGrip;
  const keep = Math.exp(-grip * dt);
  sideX *= keep;
  sideY *= keep;
  car.vx = along * cos + sideX;
  car.vy = along * sin + sideY;
  car.slip = Math.hypot(sideX, sideY);
  car.drifting = controls.drift && speed > 90 && car.slip > 26;

  // Drag: gentle on asphalt, heavy in the grass, plus a whisper of rolling drag.
  const dragRate = CAR.drag + (surface ? GRASS.drag : 0);
  const dragKeep = Math.exp(-dragRate * dt * Math.min(1, speed / 160));
  car.vx *= dragKeep;
  car.vy *= dragKeep;
  if (speed > 0.01) {
    const roll = Math.max(0, speed - CAR.rollingDrag * dt) / speed;
    car.vx *= roll;
    car.vy *= roll;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  updateProgress(car);
}

/** The controls the player car reads from the keyboard state. */
export function playerControls(input) {
  return {
    throttle: (input.up ? 1 : 0) - (input.down ? 1 : 0),
    steer: (input.right ? 1 : 0) - (input.left ? 1 : 0),
    drift: input.drift,
  };
}

/** Pick the AI's controls for this step: chase the line, brake for bends, mind the car ahead. */
export function aiControls(car, cars, playerDist) {
  const speed = speedOf(car);
  const look = Math.round(9 + speed / 13);
  car.laneShift *= 0.985;
  let lane = car.lane + car.laneShift;

  // A car close ahead in my lane: match its pace and step aside.
  let throttleCap = 1;
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = -dx * Math.sin(car.angle) + dy * Math.cos(car.angle);
    if (ahead > 2 && ahead < 52 && Math.abs(side) < 17) {
      const otherSpeed = speedOf(other);
      if (otherSpeed < speed) throttleCap = Math.min(throttleCap, Math.max(0.1, otherSpeed / speed - 0.06));
      car.laneShift += (side > 0 ? -1 : 1) * 0.9;
    }
  }
  lane = Math.max(-30, Math.min(30, lane));

  const target = pointAt(car.sample, look, lane);
  const want = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = Math.max(-1, Math.min(1, wrapAngle(want - car.angle) * 2.4));

  // Brake for the bend the nose will meet shortly, not the one under the wheels.
  const bendSpeed = Math.min(cornerSpeed(car.sample + 12), cornerSpeed(car.sample + 26));
  let skill = car.skill;
  const gap = car.unwrapped - playerDist;
  if (gap < -300) skill *= 1.055;
  if (gap > 300) skill *= 0.945;
  const goal = bendSpeed * skill;
  let throttle;
  if (speed < goal) throttle = 1;
  else if (speed > goal * 1.1) throttle = -0.75;
  else throttle = 0.25;
  return { throttle: Math.min(throttle, throttleCap), steer, drift: false };
}

/** Bump cars apart when their bodies overlap; returns true if the player was touched. */
export function collideCars(cars) {
  let playerTouched = false;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = 26;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (minDist - dist) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.55;
        a.vx -= nx * impulse;
        a.vy -= ny * impulse;
        b.vx += nx * impulse;
        b.vy += ny * impulse;
      }
      if (a.isPlayer || b.isPlayer) playerTouched = true;
    }
  }
  return playerTouched;
}
