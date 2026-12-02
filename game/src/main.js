// Kiln Rush — boot and the one loop: input every frame, the race
// advancing in fixed 1/60 s steps, the renderer painting what is there.
// Screens: title, countdown, race, paused, finished. Laps are counted
// from unwrapped track progress, so cutting a corner cannot fake one.
//
// ?shot=start|play|straight|end stages that scene for a screenshot and
// sets window.__shotReady once it has painted. window.__kiln exposes
// the live race for playtesting (position, speed, lap, start/restart).

import { CAR_DEFS, LAPS_TOTAL } from './config.js';
import { buildTrack } from './track.js';
import { createCar, lapLabel, updateAiCar, updatePlayerCar, updateProgress } from './car.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_FINISHED, SCREEN_PAUSED, SCREEN_RACE, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const COUNTDOWN_START = 3;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = buildTrack();
const renderer = createRenderer(canvas, track);
const sound = createSound();
const input = createInput(canvas);

const race = {
  cars: [],
  screen: SCREEN_TITLE,
  countdown: COUNTDOWN_START,
  raceTime: 0,
  lapStart: 0,
  position: 4,
  results: [],
  muted: false,
  reset,
  startCountdown,
  finishResults,
};

function reset() {
  race.cars = CAR_DEFS.map((def, i) => createCar(def, track, i));
  race.screen = SCREEN_TITLE;
  race.countdown = COUNTDOWN_START;
  race.raceTime = 0;
  race.lapStart = 0;
  race.position = 4;
  race.results = [];
}

function startCountdown() {
  reset();
  race.screen = SCREEN_COUNTDOWN;
  race.countdown = COUNTDOWN_START;
  announce('Kiln Rush. 3, 2, 1, go!');
}

function rankCars() {
  const order = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return order;
}

function finishResults() {
  const order = rankCars();
  race.results = order.map((car, i) => ({
    place: i + 1,
    name: car.def.name,
    time: car.finished ? car.finishTime : race.raceTime,
    best: car.bestLap,
  }));
  race.position = order.indexOf(race.cars[0]) + 1;
}

/** One fixed step of the race: cars, laps, positions, sound. */
function step(dt, now) {
  if (race.screen === SCREEN_COUNTDOWN) {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (after !== before && after > 0) sound.countBeep(false);
    if (race.countdown <= 0) {
      race.screen = SCREEN_RACE;
      race.countdown = 0;
      race.raceTime = 0;
      race.lapStart = 0;
      sound.countBeep(true);
    }
    return;
  }
  if (race.screen !== SCREEN_RACE) return;
  race.raceTime += dt;
  const player = race.cars[0];
  // In a staged screenshot scene nobody holds the keys, so the player
  // car drives itself on the racing line and the frame stays on the road.
  if (shotName) updateAiCar(player, track, dt, now, race.raceTime);
  else updatePlayerCar(player, track, dt, input.drive(), now);
  for (let i = 1; i < race.cars.length; i += 1) updateAiCar(race.cars[i], track, dt, now, race.raceTime);

  for (const car of race.cars) {
    const boundary = updateProgress(car, track);
    if (boundary > 0) {
      const lapTime = race.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStart = race.raceTime;
      car.lap = boundary + 1;
      if (boundary >= LAPS_TOTAL) {
        car.finished = true;
        car.finishTime = race.raceTime;
        if (car === player) {
          race.screen = SCREEN_FINISHED;
          finishResults();
          sound.finishJingle();
          announce(`Finished P${race.position} in ${race.raceTime.toFixed(3)} seconds.`);
        }
      } else if (car === player) {
        announce(`Lap ${lapLabel(car)} of ${LAPS_TOTAL}.`);
      }
    }
  }
  race.position = rankCars().indexOf(player) + 1;
  const top = 560 * player.def.topSpeed;
  sound.update(Math.min(Math.abs(player.speed) / top, 1), player.scraping, player.drifting, true);
}

function announce(message) {
  status.textContent = message;
}

function handleActions() {
  const actions = input.takeActions();
  if (actions & ACTION_MUTE) {
    race.muted = sound.toggleMute();
  }
  if (actions & ACTION_RESTART) {
    if (race.screen !== SCREEN_TITLE) startCountdown();
    return;
  }
  if (actions & ACTION_PAUSE) {
    if (race.screen === SCREEN_RACE || race.screen === SCREEN_COUNTDOWN) {
      race.pausedFrom = race.screen;
      race.screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (race.screen === SCREEN_PAUSED) {
      race.screen = race.pausedFrom || SCREEN_RACE;
      announce('Racing.');
    }
    return;
  }
  if (actions & ACTION_CONFIRM) {
    sound.unlock();
    if (race.screen === SCREEN_TITLE || race.screen === SCREEN_FINISHED) startCountdown();
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  handleActions();
  const dtMs = Math.min(now - frame.last, MAX_FRAME * 1000);
  frame.last = now;
  frame.acc += dtMs / 1000;
  while (frame.acc >= STEP) {
    step(STEP, now / 1000);
    frame.acc -= STEP;
  }
  renderer.draw(race, race.screen, race.countdown);
  if (shotName && !window.__shotReady) window.__shotReady = true;
}
frame.last = performance.now();
frame.acc = 0;

// Leaving the tab pauses a running race rather than letting it run unseen.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && race.screen === SCREEN_RACE) {
    race.screen = SCREEN_PAUSED;
    announce('Paused.');
  }
});

reset();
if (shotName) {
  stageShot(shotName, race, track);
  announce(`Kiln Rush screenshot scene: ${shotName}.`);
} else {
  announce('Kiln Rush. Press Enter or click to start. 3 laps, 4 cars.');
}

// Playtest hook: live state, never a mockup.
window.__kiln = {
  race, track,
  player() { return race.cars[0]; },
  start() { startCountdown(); },
  state() {
    const p = race.cars[0];
    return {
      screen: race.screen, lap: p.lap, position: race.position,
      speed: Math.round(p.speed), x: Math.round(p.x), y: Math.round(p.y),
      progress: p.progress, raceTime: race.raceTime,
      ai: race.cars.slice(1).map((c) => ({ x: Math.round(c.x), y: Math.round(c.y), progress: c.progress })),
    };
  },
};

requestAnimationFrame(frame);
