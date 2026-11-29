// The archipelago of Jembatan Nusantara: seven islands in one fixed view,
// a heightfield the physics collides with, a volcano that breathes ash and
// a lighthouse beacon the rockets fly to. Everything is placed by seed, so
// the same world replays identically every load.

import { makeRng, smoothNoise1D } from './rng.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const SEA_Y = 668;

/** The seven islands, left to right. topY is the plateau height. */
export const ISLANDS = [
  { id: 'bambu', name: 'Pulau Bambu', x0: 16, x1: 296, topY: 566, kind: 'home',
    grass: '#5da24a', dirt: '#7a5230', blurb: 'Desa nelayan — pangkal semua jembatan.' },
  { id: 'karang', name: 'Pulau Karang', x0: 372, x1: 556, topY: 548, kind: 'rock',
    grass: '#6f9e4e', dirt: '#6d5a44', blurb: 'Tebing karang tempat menara diuji angin.' },
  { id: 'api', name: 'Pulau Api', x0: 612, x1: 812, topY: 486, kind: 'volcano',
    grass: '#4c7a3f', dirt: '#4a3a34', blurb: 'Gunung Merapi kecil — abunya menutupi langit.' },
  { id: 'mercusuar', name: 'Pulau Mercusuar', x0: 876, x1: 1052, topY: 552, kind: 'beacon',
    grass: '#5da24a', dirt: '#7a5230', blurb: 'Mercusuar tua — suar untuk roket dan kapal.' },
  { id: 'terapung', name: 'Pulau Terapung', x0: 1108, x1: 1264, topY: 584, kind: 'jungle',
    grass: '#3f8f5f', dirt: '#5d4630', blurb: 'Hutan lebat di ujung timur.' },
  { id: 'kecil-barat', name: 'Batu Kecil', x0: 316, x1: 356, topY: 612, kind: 'islet',
    grass: '#6f9e4e', dirt: '#6d5a44', blurb: 'Batu loncat di tengah selat.' },
  { id: 'kecil-timur', name: 'Batu Timur', x0: 1064, x1: 1096, topY: 618, kind: 'islet',
    grass: '#6f9e4e', dirt: '#6d5a44', blurb: 'Batu loncat di timur mercusuar.' },
];

export function islandById(id) {
  return ISLANDS.find((i) => i.id === id) ?? ISLANDS[0];
}

/**
 * Heightfield: the ground height at world x. Each island is a plateau
 * with gentle seeded bumps and cosine-falloff cliffs at its edges; over
 * the sea it returns Infinity (no ground, only water).
 */
export function makeGroundY(seed = 1) {
  const bumps = ISLANDS.map((isl, i) => ({
    a: 6 + ((seed * 7 + i * 13) % 11),
    b: 4 + ((seed * 3 + i * 5) % 7),
    c: 0.011 + (i % 3) * 0.004,
  }));
  return function groundY(x) {
    let best = Infinity;
    for (let i = 0; i < ISLANDS.length; i++) {
      const isl = ISLANDS[i];
      if (x < isl.x0 - 26 || x > isl.x1 + 26) continue;
      // cosine falloff from the plateau down to the sea at the cliffs
      let edge = 1;
      if (x < isl.x0) edge = 0.5 + 0.5 * Math.cos(((isl.x0 - x) / 26) * Math.PI);
      if (x > isl.x1) edge = 0.5 + 0.5 * Math.cos(((x - isl.x1) / 26) * Math.PI);
      const b = bumps[i];
      const hill = Math.sin(x * b.c + i * 2.1) * b.a + Math.sin(x * 0.031 + i) * b.b;
      const y = isl.topY + hill * edge + (1 - edge) * (SEA_Y - isl.topY + 6);
      if (y < best) best = y;
    }
    return best;
  };
}

/** Volcano cone peak (the ash source) on Pulau Api. */
export const VOLCANO = { x: 712, y: 430, craterR: 26 };

/** Lighthouse beacon on Pulau Mercusuar — the rocket target. */
export const BEACON = { x: 968, y: 470, zoneR: 70 };

/** A drifting cloud, seeded so the sky is the same every load. */
export function makeClouds(seed = 1) {
  const rng = makeRng(seed * 31 + 5);
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    clouds.push({
      x: rng() * WORLD_W,
      y: 40 + rng() * 130,
      s: 0.6 + rng() * 1.1,
      speed: 6 + rng() * 14,
    });
  }
  return clouds;
}

/** Seagulls that circle the strait, purely visual. */
export function makeBirds(seed = 1) {
  const rng = makeRng(seed * 17 + 3);
  const birds = [];
  for (let i = 0; i < 6; i++) {
    birds.push({
      x: rng() * WORLD_W,
      y: 90 + rng() * 160,
      phase: rng() * Math.PI * 2,
      speed: 0.4 + rng() * 0.5,
    });
  }
  return birds;
}

/** One monsoon gust front: when it crosses, the wind spikes and the sky darkens. */
export function gustStrengthAt(time, storm) {
  const n = smoothNoise1D(99, time * 0.22);
  const base = Math.max(0, n);
  return storm ? base * 1.8 + 0.25 : base * 0.7;
}
