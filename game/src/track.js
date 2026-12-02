// The track: a loop of segments built from CONFIG.TRACK_SECTIONS, with
// roadside scenery seeded along it and a start/finish gantry on segment 0.
// Sprites are plain records ({kind, side, offset}) — render.js draws them.
import { CONFIG, TRACK_SECTIONS } from './config.js';
import { easeIn, easeInOut, makeRng } from './random.js';

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * CONFIG.segmentLength }, camera: {}, screen: {} },
    p2: { world: { x: 0, y: y, z: (n + 1) * CONFIG.segmentLength }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    color: Math.floor(n / CONFIG.rumbleLength) % 2 === 0 ? 'light' : 'dark',
    fog: 0,
    clip: 0,
  });
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * CONFIG.segmentLength;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeIn(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

/** Sprinkle scenery: palms and lamps everywhere, signs and billboards rare. */
function decorate(segments, rng) {
  for (let n = 0; n < segments.length; n++) {
    const segment = segments[n];
    if (n < 4) continue; // keep the start line clean
    if (n % 4 === 0 && rng() < 0.6) {
      segment.sprites.push({ kind: 'palm', side: rng() < 0.5 ? -1 : 1, offset: 1.7 + rng() * 1.8 });
    }
    if (n % 29 === 0) {
      segment.sprites.push({ kind: 'sign', side: rng() < 0.5 ? -1 : 1, offset: 1.9 });
    }
    if (n % 47 === 0) {
      segment.sprites.push({ kind: 'billboard', side: rng() < 0.5 ? -1 : 1, offset: 2.6 });
    }
    if (n % 11 === 0) segment.sprites.push({ kind: 'lamp', side: -1, offset: 1.25 });
    if (n % 11 === 5) segment.sprites.push({ kind: 'lamp', side: 1, offset: 1.25 });
  }
  // The start/finish gantry straddles the road on segment 2.
  segments[2].sprites.push({ kind: 'gantry', side: 0, offset: 0 });
  // Grandstands crowd the home straight.
  for (let n = segments.length - 30; n < segments.length - 4; n += 6) {
    segments[n].sprites.push({ kind: 'grandstand', side: -1, offset: 3.4 });
    segments[n + 3].sprites.push({ kind: 'grandstand', side: 1, offset: 3.4 });
  }
}

export function buildTrack(seed = CONFIG.seed) {
  const rng = makeRng(seed);
  const segments = [];
  for (const section of TRACK_SECTIONS) {
    addRoad(segments, section.enter, section.hold, section.leave, section.curve, section.y);
  }
  decorate(segments, rng);
  const trackLength = segments.length * CONFIG.segmentLength;
  // The minimap's centre line: the same curve accumulation the renderer
  // walks, stored per segment. The projection itself keeps every segment's
  // world.x at 0 and bends the road at render time, so this is only for
  // the map — putting it in world.x would push the road off the screen.
  let x = 0;
  let dx = 0;
  for (const segment of segments) {
    segment.centerX = x;
    dx += segment.curve;
    x += dx;
  }
  return { segments, trackLength };
}

/** The minimap: the track's centre line sampled every 8th segment, in centre-line x/z. */
export function trackOutline(track) {
  const points = [];
  for (let i = 0; i < track.segments.length; i += 8) {
    const s = track.segments[i];
    points.push({ x: s.centerX, z: s.p1.world.z });
  }
  return points;
}

/** Where the two lamp rows and the gantry sit — used by render for the sky. */
export function segmentAt(track, z) {
  const n = Math.floor(z / CONFIG.segmentLength) % track.segments.length;
  return track.segments[n];
}
