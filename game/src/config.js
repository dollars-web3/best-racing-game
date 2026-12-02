// Sunset Coast GP — every tunable number lives here, so the race can be
// retuned without touching the simulation or the renderer.
export const CONFIG = {
  // World geometry (units are the classic pseudo-3D racer's: the road is
  // 2000 wide, a segment 200 long, the camera 1000 above the road).
  segmentLength: 200,
  rumbleLength: 3,
  roadWidth: 2000,
  lanes: 3,
  cameraHeight: 1050,
  fieldOfView: 100,
  cameraDepth: 0.84,
  drawDistance: 190,
  fogDensity: 5,

  // Race shape.
  laps: 3,
  rivals: 7,
  seed: 20261203,

  // Player car physics (speeds are world units per second).
  maxSpeed: 12500,
  accel: 12500 / 4.5,
  braking: -26000,
  decel: -6500,
  offRoadDecel: -18000,
  offRoadLimit: 3200,
  centrifugal: 0.31,
  steerRate: 2.6,

  // Nitro boost: hold SPACE, drains the tank, refills slowly.
  nitroMax: 100,
  nitroDrain: 34,
  nitroRefill: 7,
  nitroBoost: 1.32,

  // Traffic and rivals.
  trafficCount: 16,
  rivalSpeedMin: 0.62,
  rivalSpeedMax: 0.8,
  trafficSpeedMin: 0.42,
  trafficSpeedMax: 0.62,

  // Scoring.
  overtakePoints: 100,
  lapBonus: 500,
  finishBonus: [3000, 2200, 1600, 1100, 800, 550, 350, 200],

  // Presentation.
  width: 1280,
  height: 800,
};

// Colours of the sunset coast: sky, sea, sand, road and the eight cars.
export const PALETTE = {
  skyTop: '#1b1440',
  skyMid: '#7a2e6d',
  skyLow: '#ff7e3d',
  sunCore: '#ffe9a8',
  sunGlow: '#ff9a3d',
  sea: '#274b8f',
  sand: '#e8c07a',
  grassLight: '#3f9e4d',
  grassDark: '#35873f',
  roadLight: '#565661',
  roadDark: '#4e4e58',
  rumbleLight: '#e8e4da',
  rumbleDark: '#c63b3b',
  lane: '#f2ede0',
  playerCar: '#ff2e63',
  rivalCars: ['#08d9d6', '#f9ed69', '#ff9f1c', '#7b2ff7', '#2ee66b', '#ff6b9d', '#4cc9f0'],
  trafficCars: ['#c9c9c9', '#8a8f98', '#e07a5f', '#81b29a', '#f2cc8f'],
};

// One stretch of road: how long it lasts and how it bends and climbs.
// enter/hold/leave are segment counts; curve is -6..6, y is elevation.
export const TRACK_SECTIONS = [
  { enter: 40, hold: 60, leave: 40, curve: 0, y: 0 }, // start straight
  { enter: 30, hold: 50, leave: 30, curve: 2, y: 0 }, // gentle right
  { enter: 30, hold: 40, leave: 30, curve: -3, y: 20 }, // left, rising
  { enter: 25, hold: 45, leave: 25, curve: 0, y: -25 }, // dip
  { enter: 40, hold: 60, leave: 40, curve: 4, y: 0 }, // long right
  { enter: 30, hold: 30, leave: 30, curve: -5, y: 15 }, // hairpin left
  { enter: 30, hold: 50, leave: 30, curve: 0, y: 0 }, // coastal straight
  { enter: 35, hold: 55, leave: 35, curve: -2, y: -15 }, // left, falling
  { enter: 30, hold: 40, leave: 30, curve: 3, y: 25 }, // right, climbing
  { enter: 40, hold: 70, leave: 40, curve: 0, y: 0 }, // home straight
];
