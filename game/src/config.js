// Kiln Rush — configuration: track shape, cars, physics and race rules.
// Every tunable number for the game lives here so the other files stay
// focused on behaviour, not magic numbers.

export const GAME_NAME = 'Kiln Rush';
export const LAPS_TOTAL = 3;

// World size in world units. The camera shows a window of this world.
export const WORLD = { width: 3600, height: 2400 };

// Half the drivable road width (world units).
export const ROAD_HALF = 88;

// Closed-loop control points for the circuit, in order of travel.
// Sample 0 is mid-way along the start/finish straight, so the grid
// behind the line sits on straight tarmac with a clean east heading.
// Shape: long start/finish straight along the bottom, a sweeping right
// hander, a tight hairpin at the top-right, an S-curve across the top,
// then a fast downhill run down the left side back onto the straight.
export const TRACK_POINTS = [
  [1500, 1920], [2400, 1920], [3050, 1900], [3300, 1720],
  [3360, 1380], [3260, 1020], [3000, 760], [2620, 660],
  [2320, 760], [2140, 1040], [1960, 1180], [1680, 1000],
  [1420, 700], [1120, 560], [760, 620], [480, 860],
  [360, 1240], [420, 1620], [520, 1860], [620, 1920],
];

// How many samples the spline is baked into (higher = smoother lap math).
export const TRACK_SAMPLES = 720;

// Arcade handling numbers (speeds in world units per second).
export const PHYSICS = {
  accel: 460,        // full-throttle acceleration
  brake: 780,        // brake pedal strength
  reverseAccel: 260, // reversing out of a spin or a wall
  maxSpeed: 560,     // flat-out on the straight
  reverseMax: 170,
  steerRate: 2.7,    // radians per second at full lock, scaled by speed
  grip: 5.2,         // how fast sideways slide is scrubbed off
  offTrackDrag: 1.2, // extra deceleration per second on the grass
  wallSlow: 0.55,    // speed kept after a barrier scrape (once per hit)
};

// The four cars on the grid. The player is index 0; the rest are AI.
// Silhouettes differ by length/width so each car reads apart at a glance.
export const CAR_DEFS = [
  { name: 'YOU',    color: '#ffc93c', dark: '#b8860b', len: 46, wid: 24, ai: false, topSpeed: 1.0,   number: 7  },
  { name: 'MIRA',   color: '#e5484d', dark: '#8f1d20', len: 44, wid: 23, ai: true,  topSpeed: 0.985, number: 12 },
  { name: 'JUNO',   color: '#3e9bff', dark: '#1c4f8f', len: 48, wid: 22, ai: true,  topSpeed: 0.965, number: 23 },
  { name: 'KETTLE', color: '#37c978', dark: '#176b3c', len: 42, wid: 25, ai: true,  topSpeed: 0.945, number: 5  },
];

// Grid slots behind the start/finish line: [samples behind line, lateral offset].
export const GRID_SLOTS = [
  { back: 10, side: -42 },
  { back: 10, side: 42 },
  { back: 26, side: -42 },
  { back: 26, side: 42 },
];

// Speed shown on the HUD: world units per second -> km/h.
export const SPEED_TO_KMH = 0.5;
