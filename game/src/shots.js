// The screenshot scenes behind ?shot=start|play|overtake|end. Each one plays
// the real rules forward from a fresh race for a fixed number of steps,
// steered by a simple autopilot (follow the road, dodge the car ahead,
// nitro on the straights), so the frame is what a real race looks like and
// the same seed always gives the same frame.
import { CONFIG } from './config.js';
import { clamp } from './random.js';
import { CAR_LENGTH, SCREEN_FINISH, SCREEN_RACE, resetRace, stepWorld } from './world.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 24;
const OVERTAKE_SECONDS = 12;
const END_LIMIT_SECONDS = 600;

/** Steer toward the road centre, swerving around the nearest car ahead.
 * Proportional steering comes through mouseSteer, so the wheel moves
 * smoothly instead of banging left and right; when the way past is blocked
 * the pilot lifts off and brakes instead of ramming the car ahead.
 * Two things the first version got wrong, fixed here: the threat window is
 * wider than two cars together (0.95, not 0.55 — a car 0.8 to the side is
 * still a car you will hit), and while a pass is on the pilot holds its
 * line until the car is fully behind, instead of steering back to the
 * centre mid-pass. The way past is always a full car-width clear of the
 * car ahead: two cars are 0.84 of a road half-width wide together, so the
 * pilot aims 0.95 to the side of the car it passes, never just beside it. */
export function autopilot(world) {
  const SEG = CONFIG.segmentLength;
  const L = world.track.trackLength;
  const cars = [...world.rivals, ...world.traffic];
  // Signed distance along the loop, so a car just past the lap line still
  // counts as ahead instead of a whole lap behind.
  const signedDz = (car) => {
    let dz = car.z - world.playerZ;
    if (dz > L / 2) dz -= L;
    if (dz < -L / 2) dz += L;
    return dz;
  };
  let target = 0;
  let brake = false;
  // Nearest car we could hit: ahead within 70 segments, or just alongside.
  let threat = null;
  let threatDz = Infinity;
  for (const car of cars) {
    const dz = signedDz(car);
    if (dz > -CAR_LENGTH * 2 && dz < 70 * SEG && Math.abs(car.offset - world.playerX) < 0.95 && dz < threatDz) {
      threat = car;
      threatDz = dz;
    }
  }
  if (threat) {
    if (threatDz >= 0) {
      target = clamp(threat.offset >= 0 ? threat.offset - 0.95 : threat.offset + 0.95, -0.85, 0.85);
      // The way past is blocked by another car: stay behind and brake.
      for (const car of cars) {
        const dz = signedDz(car);
        if (dz > 0 && dz < 25 * SEG && Math.abs(car.offset - target) < 0.5) {
          target = world.playerX;
          if (threatDz < 18 * SEG) brake = true;
        }
      }
    } else {
      target = world.playerX; // hold the line until fully past
    }
  }
  const diff = target - world.playerX;
  const steer = clamp(diff * 2.0, -1, 1);
  const segment = world.track.segments[Math.floor(world.playerZ / SEG) % world.track.segments.length];
  return {
    up: !brake,
    down: brake,
    left: false,
    right: false,
    nitro: Math.abs(segment.curve) < 1.0 && world.nitro > 20 && threatDz > 8 * SEG,
    mouseDown: true,
    mouseSteer: steer,
  };
}

/** Run the world forward with the autopilot, in fixed steps. */
function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (world.screen === SCREEN_FINISH) break;
    stepWorld(world, autopilot(world), STEP, null);
  }
}

/**
 * Build one shot's scene and return the world to render. The caller renders
 * one frame and sets window.__shotReady.
 */
export function buildShot(world, shot) {
  const seed = CONFIG.seed;
  if (shot === 'start') {
    // Title screen over the road, camera parked on the start straight.
    world.screen = 'title';
    world.playerZ = 600;
    world.playerX = 0;
    world.speed = 0;
    return world;
  }
  resetRace(world);
  // The countdown runs on real time; jump straight past it for the shot.
  world.screen = SCREEN_RACE;
  world.countdown = 0;
  if (shot === 'play') {
    simulate(world, PLAY_SECONDS);
  } else if (shot === 'overtake') {
    // Twelve seconds of clean racing, then stage the pass: two rivals
    // wheel-to-wheel with the player, nitro lit, so the frame catches the
    // overtake mid-move. The cars are placed from the simulated race state,
    // the renderer draws them where they stand.
    simulate(world, OVERTAKE_SECONDS);
    const rivalA = world.rivals[0];
    const rivalB = world.rivals[1];
    rivalA.z = world.playerZ + 3 * CONFIG.segmentLength;
    rivalA.offset = clamp(world.playerX - 0.55, -0.85, 0.85);
    rivalA.speed = CONFIG.maxSpeed * 0.66;
    rivalB.z = world.playerZ + 7 * CONFIG.segmentLength;
    rivalB.offset = clamp(world.playerX + 0.5, -0.85, 0.85);
    rivalB.speed = CONFIG.maxSpeed * 0.7;
    world.nitro = 62;
    world.nitroActive = true;
    world.speed = CONFIG.maxSpeed * 0.92;
  } else if (shot === 'end') {
    // A cautious autopilot that never crashes: run the whole race out.
    simulate(world, END_LIMIT_SECONDS);
    if (world.screen !== SCREEN_FINISH) {
      // Fallback: place the player just before the line on the last lap.
      world.lap = CONFIG.laps;
      world.playerZ = world.track.trackLength - 30;
      world.speed = CONFIG.maxSpeed * 0.9;
      simulate(world, 2);
    }
    // Roll a little past the line so the finish gantry is behind the
    // camera instead of filling the frame with its chequers.
    world.playerZ += 20 * CONFIG.segmentLength;
    if (world.playerZ >= world.track.trackLength) world.playerZ -= world.track.trackLength;
  }
  return world;
}
