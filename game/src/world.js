// The race itself: the player car, seven rivals, traffic, laps, timing and
// scoring. Pure state — render.js draws it, main.js steps it.
import { CONFIG, PALETTE } from './config.js';
import { buildTrack } from './track.js';
import { clamp, formatTime, intBetween, makeRng, overlap, pick } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISH = 'finish';

const CAR_LENGTH = CONFIG.segmentLength * 0.9; // one car is ~one segment long
const CAR_HALF_WIDTH = 0.42; // in road-half-width units

function makeRival(rng, i, trackLength) {
  return {
    id: `rival-${i}`,
    kind: 'rival',
    color: PALETTE.rivalCars[i % PALETTE.rivalCars.length],
    // Rivals start on the grid ahead of the player, fastest first.
    z: trackLength * 0 + (CONFIG.rivals - i) * CONFIG.segmentLength * 2.2,
    offset: -0.66 + (i % 3) * 0.66,
    speed: CONFIG.maxSpeed * (CONFIG.rivalSpeedMin + rng() * (CONFIG.rivalSpeedMax - CONFIG.rivalSpeedMin)),
    baseSpeed: 0,
    lap: 1,
    totalDistance: 0,
    passed: false,
  };
}

function makeTraffic(rng, i, trackLength) {
  return {
    id: `traffic-${i}`,
    kind: 'traffic',
    color: pick(rng, PALETTE.trafficCars),
    z: trackLength * (0.15 + rng() * 0.8),
    offset: -0.7 + rng() * 1.4,
    speed: CONFIG.maxSpeed * (CONFIG.trafficSpeedMin + rng() * (CONFIG.trafficSpeedMax - CONFIG.trafficSpeedMin)),
    baseSpeed: 0,
    lap: 1,
    totalDistance: 0,
  };
}

export function createWorld(seed = CONFIG.seed) {
  const rng = makeRng(seed);
  const track = buildTrack(seed);
  const world = {
    track,
    screen: SCREEN_TITLE,
    seed,
    // Player state.
    playerZ: 0,
    playerX: 0,
    speed: 0,
    nitro: CONFIG.nitroMax,
    nitroActive: false,
    offRoad: false,
    drifting: false,
    lap: 1,
    lapStart: 0,
    raceTime: 0,
    countdown: 0,
    countdownShown: 3,
    // Rivals and traffic, all moving on the same loop.
    rivals: [],
    traffic: [],
    // Race bookkeeping.
    position: CONFIG.rivals + 1,
    score: 0,
    overtakes: 0,
    bestLap: Infinity,
    lapTimes: [],
    popups: [],
    particles: [],
    finishTime: 0,
    // Crash cooldown so one bump is one bump.
    crashCooldown: 0,
    // What the autopilot (shots.js) steers toward.
    autopilot: false,
  };
  resetGrid(world, rng);
  return world;
}

function resetGrid(world, rng) {
  const { trackLength } = world.track;
  world.rivals = [];
  for (let i = 0; i < CONFIG.rivals; i++) {
    const rival = makeRival(rng, i, trackLength);
    rival.baseSpeed = rival.speed;
    rival.totalDistance = rival.z;
    world.rivals.push(rival);
  }
  world.traffic = [];
  for (let i = 0; i < CONFIG.trafficCount; i++) {
    const car = makeTraffic(rng, i, trackLength);
    car.baseSpeed = car.speed;
    car.totalDistance = car.z;
    world.traffic.push(car);
  }
}

/** Back to the grid: a fresh race, same seed, same rivals. */
export function resetRace(world) {
  const rng = makeRng(world.seed);
  world.playerZ = 0;
  world.playerX = 0;
  world.speed = 0;
  world.nitro = CONFIG.nitroMax;
  world.nitroActive = false;
  world.offRoad = false;
  world.drifting = false;
  world.lap = 1;
  world.lapStart = 0;
  world.raceTime = 0;
  world.countdown = 3.999;
  world.countdownShown = 4;
  world.position = CONFIG.rivals + 1;
  world.score = 0;
  world.overtakes = 0;
  world.bestLap = Infinity;
  world.lapTimes = [];
  world.popups = [];
  world.particles = [];
  world.finishTime = 0;
  world.crashCooldown = 0;
  resetGrid(world, rng);
  world.screen = SCREEN_COUNTDOWN;
}

/** Total distance covered, for the position board (laps + position on lap). */
function totalDistanceOf(world, z, lap) {
  return (lap - 1) * world.track.trackLength + z;
}

function updatePosition(world) {
  const mine = totalDistanceOf(world, world.playerZ, world.lap);
  let ahead = 0;
  for (const rival of world.rivals) {
    if (rival.totalDistance > mine) ahead += 1;
  }
  world.position = ahead + 1;
}

function addPopup(world, text, color = '#ffe9a8') {
  world.popups.push({ text, color, life: 1.6 });
  if (world.popups.length > 4) world.popups.shift();
}

function spawnSparks(world, x, z, color) {
  for (let i = 0; i < 14; i++) {
    world.particles.push({
      x: x + (Math.random() - 0.5) * 0.5,
      z,
      vx: (Math.random() - 0.5) * 1.4,
      vy: Math.random() * 1.2,
      life: 0.5 + Math.random() * 0.4,
      color,
    });
  }
}

function spawnExhaust(world, boosting) {
  if (world.speed < 1000) return;
  world.particles.push({
    x: world.playerX + (Math.random() - 0.5) * 0.14,
    z: world.playerZ - 10,
    vx: (Math.random() - 0.5) * 0.2,
    vy: 0.3 + Math.random() * 0.5,
    life: boosting ? 0.45 : 0.3,
    color: boosting ? '#ff9a3d' : '#9aa0aa',
    boost: boosting,
  });
  if (world.particles.length > 90) world.particles.splice(0, world.particles.length - 90);
}

/** One car passing the player (or the player passing it): traffic +100, a rival +250.
 * Both distances are measured against the player's position BEFORE this
 * step's move: a pass that completes inside one step has the car ahead of
 * the old position and behind the new one. */
function checkOvertake(world, car, carBeforeZ, playerBeforeZ) {
  const relBefore = carBeforeZ - playerBeforeZ;
  const relAfter = car.z - world.playerZ;
  // relAfter must stay near the player: a car wrapping the lap line jumps
  // a whole trackLength backwards and must not count as an overtake.
  if (relBefore > 0 && relAfter <= 0 && relAfter > -CAR_LENGTH * 3) {
    const points = car.kind === 'rival' ? 250 : CONFIG.overtakePoints;
    world.overtakes += 1;
    world.score += points;
    addPopup(world, `OVERTAKE +${points}`);
    return true;
  }
  return false;
}

/** Step the whole race forward by dt seconds. Input is read here. */
export function stepWorld(world, input, dt, audio) {
  if (world.screen === SCREEN_COUNTDOWN) {
    const prev = Math.ceil(world.countdown);
    world.countdown -= dt;
    const now = Math.ceil(world.countdown);
    if (now !== prev && now >= 0) {
      world.countdownShown = now;
      if (audio) audio.countTick(now === 0);
    }
    if (world.countdown <= 0) {
      world.screen = SCREEN_RACE;
      addPopup(world, 'GO!', '#7dff8a');
    }
    return;
  }
  if (world.screen !== SCREEN_RACE) return;

  const playerSegment = Math.floor(world.playerZ / CONFIG.segmentLength) % world.track.segments.length;
  const segment = world.track.segments[playerSegment];
  const speedRatio = world.speed / CONFIG.maxSpeed;

  // --- steering: keys, or the mouse held down and dragged off-centre.
  let steer = 0;
  if (input.left) steer -= 1;
  if (input.right) steer += 1;
  if (input.mouseDown && Math.abs(input.mouseSteer) > 0.12) steer = input.mouseSteer;
  world.steerVisual = steer;
  world.brakingVisual = input.down === true;
  const steerAmount = steer * CONFIG.steerRate * speedRatio;
  world.playerX += steerAmount * dt * 1.6;
  world.drifting = Math.abs(steer) > 0.7 && speedRatio > 0.55;

  // --- curves push the car outward; the player fights it with steering.
  world.playerX -= dt * CONFIG.centrifugal * speedRatio * segment.curve * 0.55;

  // --- nitro: faster, louder, hungrier — refills when not used.
  const wantNitro = input.nitro && world.nitro > 0 && world.speed > 2000;
  world.nitroActive = wantNitro;
  if (wantNitro) world.nitro = Math.max(0, world.nitro - CONFIG.nitroDrain * dt);
  else world.nitro = Math.min(CONFIG.nitroMax, world.nitro + CONFIG.nitroRefill * dt);

  // --- speed: accelerate, brake, coast, and the sand punishes you.
  const topSpeed = CONFIG.maxSpeed * (wantNitro ? CONFIG.nitroBoost : 1);
  world.offRoad = Math.abs(world.playerX) > 1;
  if (input.up) world.speed += CONFIG.accel * dt;
  else if (input.down) world.speed += CONFIG.braking * dt;
  else world.speed += CONFIG.decel * dt;
  if (world.offRoad) {
    if (world.speed > CONFIG.offRoadLimit) world.speed += CONFIG.offRoadDecel * dt;
    world.playerX = clamp(world.playerX, -2.4, 2.4);
  } else {
    world.playerX = clamp(world.playerX, -2.2, 2.2);
  }
  world.speed = clamp(world.speed, 0, topSpeed);

  // --- move forward; wrap the lap.
  const playerZBefore = world.playerZ;
  world.playerZ += world.speed * dt;
  world.raceTime += dt;
  if (world.crashCooldown > 0) world.crashCooldown -= dt;
  if (world.playerZ >= world.track.trackLength) {
    world.playerZ -= world.track.trackLength;
    const lapTime = world.raceTime - world.lapStart;
    world.lapTimes.push(lapTime);
    if (lapTime < world.bestLap) world.bestLap = lapTime;
    world.lap += 1;
    world.lapStart = world.raceTime;
    if (world.lap > CONFIG.laps) {
      finishRace(world);
      return;
    }
    world.score += CONFIG.lapBonus;
    addPopup(world, `LAP ${world.lap}  +${CONFIG.lapBonus}`, '#7dff8a');
    if (audio) audio.countTick(false);
  }

  // --- rivals race their own race: they keep their pace, wobble in their lane.
  for (const rival of world.rivals) {
    const before = rival.z;
    rival.z += rival.speed * dt;
    if (rival.z >= world.track.trackLength) {
      rival.z -= world.track.trackLength;
      rival.lap += 1;
    }
    rival.totalDistance = totalDistanceOf(world, rival.z, rival.lap);
    rival.offset += Math.sin(world.raceTime * 0.7 + rival.id.charCodeAt(6)) * 0.0006;
    rival.offset = clamp(rival.offset, -0.85, 0.85);
    if (checkOvertake(world, rival, before, playerZBefore)) {
      if (audio) audio.overtake();
    }
  }
  // --- traffic cruises; it never laps, it just loops.
  for (const car of world.traffic) {
    const before = car.z;
    car.z += car.speed * dt;
    if (car.z >= world.track.trackLength) car.z -= world.track.trackLength;
    car.totalDistance = totalDistanceOf(world, car.z, car.lap);
    if (checkOvertake(world, car, before, playerZBefore)) {
      if (audio) audio.overtake();
    }
  }
  updatePosition(world);

  // --- collisions: the player is a car-length box, so is every car ahead.
  // The distance is signed along the loop, so a car just past the lap line
  // still counts as ahead instead of a whole lap behind.
  const allCars = [...world.rivals, ...world.traffic];
  for (const car of allCars) {
    let dz = car.z - world.playerZ;
    if (dz > world.track.trackLength / 2) dz -= world.track.trackLength;
    if (dz < -world.track.trackLength / 2) dz += world.track.trackLength;
    if (dz > -CAR_LENGTH && dz < CAR_LENGTH) {
      if (overlap(world.playerX, CAR_HALF_WIDTH * 2, car.offset, CAR_HALF_WIDTH * 2)) {
        if (world.crashCooldown <= 0) {
          world.crashCooldown = 0.9;
          world.speed = Math.min(world.speed, car.speed * 0.85);
          world.playerX += world.playerX < car.offset ? -0.28 : 0.28;
          spawnSparks(world, (world.playerX + car.offset) / 2, world.playerZ + 30, '#ffd23d');
          addPopup(world, 'CRASH!', '#ff5d5d');
          if (audio) audio.crash();
        }
      }
    }
  }

  spawnExhaust(world, wantNitro);

  // --- particles and popups age out.
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.z += world.speed * dt * 0.2;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const p of world.popups) p.life -= dt;
  world.popups = world.popups.filter((p) => p.life > 0);
}

function finishRace(world) {
  world.screen = SCREEN_FINISH;
  world.finishTime = world.raceTime;
  const bonus = CONFIG.finishBonus[world.position - 1] ?? 0;
  world.score += bonus;
  addPopup(world, `FINISH  +${bonus}`, '#7dff8a');
}

/** One line for the screen-reader status and for the playtest to read. */
export function statusText(world) {
  switch (world.screen) {
    case SCREEN_TITLE:
      return 'Sunset Coast GP — press Enter or click to race. 3 laps, 8 cars, Arrow keys or WASD to drive, Space for nitro.';
    case SCREEN_COUNTDOWN:
      return `Sunset Coast GP — starting in ${Math.max(0, Math.ceil(world.countdown))}…`;
    case SCREEN_RACE:
      return `Lap ${Math.min(world.lap, CONFIG.laps)}/${CONFIG.laps}, ${world.position} of ${CONFIG.rivals + 1}, ${Math.round((world.speed / CONFIG.maxSpeed) * 320)} km/h, Score ${world.score}, Time ${formatTime(world.raceTime)}`;
    case SCREEN_PAUSED:
      return `Paused — Lap ${Math.min(world.lap, CONFIG.laps)}/${CONFIG.laps}, Score ${world.score}`;
    case SCREEN_FINISH:
      return `Finished ${world.position} of ${CONFIG.rivals + 1} — Total ${formatTime(world.finishTime)}, Best lap ${formatTime(world.bestLap)}, Final score ${world.score}. Press Enter to race again.`;
    default:
      return 'Sunset Coast GP';
  }
}

export { CAR_LENGTH, CAR_HALF_WIDTH, formatTime, intBetween };
