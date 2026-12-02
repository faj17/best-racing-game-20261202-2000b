// Kiln Rush — screenshot scenes behind ?shot=start|play|straight|end.
// Each scene sets the real race state (cars, laps, speed, timer) and
// lets the normal loop draw it, so the frame is the game itself, not
// a mockup. The same name always stages the same scene.

import { placeCarAt } from './car.js';
import { LAPS_TOTAL } from './config.js';

/**
 * Stage a scene on a fresh race. Returns the screen to draw and the
 * countdown value for the start scene. `race` is the state object
 * main.js owns: { cars, raceTime, ... } plus its control functions.
 */
export function stageShot(name, race, track) {
  race.reset();
  const cars = race.cars;
  if (name === 'play') {
    // Lap 1, hairpin exit: the player mid-pack, rivals bumper to bumper.
    race.screen = 'race';
    race.raceTime = 32.4;
    race.lapStart = 32.4;
    const spots = [0.36, 0.368, 0.352, 0.375];
    const speeds = [390, 402, 385, 410];
    for (let i = 0; i < cars.length; i += 1) {
      placeCarAt(cars[i], track, spots[i], speeds[i]);
      cars[i].lap = 1;
      cars[i].progress = Math.floor(spots[i] * track.count);
      cars[i].lapTimes = [];
      cars[i].bestLap = 0;
    }
    return { screen: 'race', countdown: 0 };
  }
  if (name === 'straight') {
    // Lap 2, flat out down the main straight with the field in sight.
    // Staged just past the line so the shot still shows full speed
    // before the autopilot brakes for the turn at the straight's end.
    race.screen = 'race';
    race.raceTime = 68.9;
    race.lapStart = 41.2;
    const spots = [0.012, 0.019, 0.005, 0.025];
    const speeds = [545, 548, 530, 540];
    const bests = [27.7, 28.1, 27.9, 28.4];
    for (let i = 0; i < cars.length; i += 1) {
      placeCarAt(cars[i], track, spots[i], speeds[i]);
      cars[i].lap = 2;
      cars[i].progress = track.count + Math.floor(spots[i] * track.count);
      cars[i].lapTimes = [bests[i]];
      cars[i].bestLap = bests[i];
    }
    return { screen: 'race', countdown: 0 };
  }
  if (name === 'end') {
    // Race over: the results panel, player first by a whisker.
    race.screen = 'finished';
    race.raceTime = 87.342;
    for (let i = 0; i < cars.length; i += 1) {
      placeCarAt(cars[i], track, 0.995 - i * 0.004, 0);
      cars[i].lap = LAPS_TOTAL;
      cars[i].progress = LAPS_TOTAL * track.count - i * 3;
      cars[i].finished = true;
      cars[i].finishTime = [87.342, 87.911, 89.204, 90.873][i];
      cars[i].bestLap = [27.912, 28.104, 28.377, 28.901][i];
      cars[i].lapTimes = [28.412, 27.912, 28.903];
    }
    race.finishResults();
    return { screen: 'finished', countdown: 0 };
  }
  // Default: 'start' — cars on the grid, countdown about to show 3.
  race.screen = 'countdown';
  race.countdown = 2.9;
  race.raceTime = 0;
  return { screen: 'countdown', countdown: 2.9 };
}
