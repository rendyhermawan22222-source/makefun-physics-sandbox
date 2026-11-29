// Seeded randomness for Jembatan Nusantara. The simulation never calls
// Math.random() or Date.now(): every random draw comes from a mulberry32
// stream created here, so a scene staged from a seed replays identically.

/** A small fast seeded PRNG (mulberry32). */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random float in [min, max) from a stream. */
export function rangeRandom(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random integer in [min, max] from a stream. */
export function intRandom(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of an array from a stream. */
export function pickRandom(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Smooth 1-D value noise in [-1, 1] from a stream and a coordinate. */
export function smoothNoise1D(seed, x) {
  const i = Math.floor(x);
  const f = x - i;
  const hash = (n) => {
    let h = (seed ^ Math.imul(n, 374761393)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1;
  };
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
}
