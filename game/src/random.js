// A small seedable RNG (mulberry32) so the track, the traffic and every
// staged screenshot scene come out the same from the same seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max). */
export function intBetween(rng, min, max) {
  return min + Math.floor(rng() * (max - min));
}

/** Pick one element of an array. */
export function pick(rng, array) {
  return array[Math.floor(rng() * array.length)];
}

/** Smoothstep-style easing used for road curves and hills. */
export function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}

export function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Linear interpolation. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Overlap test on one axis: |a - b| < half-widths summed. */
export function overlap(x1, w1, x2, w2) {
  return Math.abs(x1 - x2) < (w1 + w2) / 2;
}

/** Format seconds as M:SS.t for the timer and the lap board. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

/** "1st", "2nd", "3rd", "4th" … for the position readout. */
export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
