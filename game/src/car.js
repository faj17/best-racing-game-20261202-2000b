// Kiln Rush — car physics and the AI rivals.
// One Car holds position, heading and speed; the player steers it with
// arcade handling (speed-sensitive steering, a touch of drift, a hard
// penalty for leaving the road), and the AI steers itself by chasing a
// point up the racing line and braking for the corner ahead.

import { GRID_SLOTS, LAPS_TOTAL, PHYSICS, ROAD_HALF } from './config.js';
import { wrapAngle } from './track.js';

export function createCar(def, track, slot) {
  const start = track.samples[(track.count - GRID_SLOTS[slot].back + track.count) % track.count];
  const side = GRID_SLOTS[slot].side;
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  return {
    def,
    x: start.x + nx * side,
    y: start.y + ny * side,
    angle: start.angle,
    speed: 0,
    trackIndex: (track.count - GRID_SLOTS[slot].back + track.count) % track.count,
    progress: -GRID_SLOTS[slot].back, // samples behind the line, unwrapped
    prevIndex: (track.count - GRID_SLOTS[slot].back + track.count) % track.count,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    finished: false,
    finishTime: 0,
    offTrack: false,
    scraping: false,
    drifting: false,
    sparks: [],
    aiLane: (slot % 2 === 0 ? -1 : 1) * (18 + slot * 6),
    aiPace: 0.97 + slot * 0.012,
  };
}

/** Place a car at a fractional lap progress, for screenshot staging. */
export function placeCarAt(car, track, progress, speed) {
  const s = track.pointAt(progress);
  car.x = s.x;
  car.y = s.y;
  car.angle = s.angle;
  car.speed = speed;
  car.trackIndex = track.indexAt(progress);
  car.prevIndex = car.trackIndex;
  car.progress = Math.floor(progress * track.count);
  car.lap = 1;
  car.finished = false;
}

/**
 * Advance one car's track progress from its nearest sample. Returns the
 * lap boundary crossed (1 for the end of lap 1, 2 for lap 2, ...), or 0.
 * The grid sits behind the line, so progress starts negative and the
 * first crossing of 0 is the race start, not a lap.
 */
export function updateProgress(car, track) {
  const near = track.nearestIndex(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = near.dist > ROAD_HALF;
  let delta = near.index - car.prevIndex;
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  car.prevIndex = near.index;
  const before = car.progress;
  car.progress += delta;
  for (let k = 1; k <= LAPS_TOTAL; k += 1) {
    if (before < k * track.count && car.progress >= k * track.count) return k;
  }
  return 0;
}

/** Shared chassis step: steering, throttle/brake, road limits, sparks. */
function stepChassis(car, track, dt, throttle, brake, steer, now) {
  const p = PHYSICS;
  const top = p.maxSpeed * car.def.topSpeed;
  if (throttle > 0) car.speed += p.accel * throttle * dt;
  if (brake > 0) {
    if (car.speed > 5) car.speed -= p.brake * brake * dt;
    else car.speed -= p.reverseAccel * brake * dt;
  }
  if (throttle === 0 && brake === 0) car.speed -= car.speed * 0.25 * dt;
  if (car.speed > top) car.speed = top;
  if (car.speed < -p.reverseMax) car.speed = -p.reverseMax;

  const speedRatio = Math.min(Math.abs(car.speed) / top, 1);
  const steerAuthority = 0.35 + 0.65 * speedRatio;
  car.angle += steer * p.steerRate * steerAuthority * dt * (car.speed >= 0 ? 1 : -1);
  car.drifting = Math.abs(steer) > 0.7 && speedRatio > 0.62 && car.speed > 0;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Off the road: grass drag, and the barrier pushes back with sparks.
  // The hard speed cut happens once per hit, so a car grinding along
  // the wall can still steer away instead of getting pinned to it.
  const near = track.nearestIndex(car.x, car.y, car.trackIndex);
  const s = track.samples[near.index];
  const beyond = near.dist > ROAD_HALF + 30;
  car.scraping = beyond;
  if (beyond) {
    const dx = car.x - s.x;
    const dy = car.y - s.y;
    const d = Math.max(near.dist, 1);
    car.x = s.x + (dx / d) * (ROAD_HALF + 30);
    car.y = s.y + (dy / d) * (ROAD_HALF + 30);
    if (!car.wasOutside) car.speed *= p.wallSlow;
    car.speed *= 1 - 0.5 * dt;
    if (now - (car.lastSpark || 0) > 0.09) {
      car.lastSpark = now;
      car.sparks.push({ x: car.x, y: car.y, life: 0.35, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260 });
    }
  }
  car.wasOutside = beyond;
  // On the grass but inside the barrier: drag, not a wall hit.
  if (!beyond && near.dist > ROAD_HALF) car.speed -= car.speed * p.offTrackDrag * dt;
  for (let i = car.sparks.length - 1; i >= 0; i -= 1) {
    const sp = car.sparks[i];
    sp.life -= dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    if (sp.life <= 0) car.sparks.splice(i, 1);
  }
}

/** Player step: input is { throttle 0..1, brake 0..1, steer -1..1 }. */
export function updatePlayerCar(car, track, dt, input, now) {
  stepChassis(car, track, dt, input.throttle, input.brake, input.steer, now);
}

/** AI step: chase a point up the racing line, brake for the corner ahead. */
export function updateAiCar(car, track, dt, now, raceTime) {
  // Rubber-band lightly so the field stays close for a whole race.
  const pace = car.aiPace + Math.sin(raceTime * 0.35 + car.def.number) * 0.015;
  const look = Math.max(14, Math.floor(car.speed * 0.055));
  const targetIndex = (car.trackIndex + look) % track.count;
  const target = track.samples[targetIndex];
  const s = track.samples[car.trackIndex];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  const tx = target.x + nx * car.aiLane;
  const ty = target.y + ny * car.aiLane;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, wrapAngle(wantAngle - car.angle) * 1.9));

  // Corner ahead: the sharper the bend in the next stretch, the slower.
  let corner = 0;
  for (let k = 4; k < 46; k += 4) corner = Math.max(corner, Math.abs(track.samples[(car.trackIndex + k) % track.count].curve));
  const cornerSpeed = PHYSICS.maxSpeed * car.def.topSpeed * Math.max(0.42, 1 - corner * 5.2);
  const targetSpeed = Math.min(PHYSICS.maxSpeed * car.def.topSpeed * pace, cornerSpeed);
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 40 ? 1 : 0;
  stepChassis(car, track, dt, throttle, brake, steer, now);
}

/** Lap counter text for a car: never above the total while racing. */
export function lapLabel(car) {
  return Math.min(car.lap, LAPS_TOTAL);
}
