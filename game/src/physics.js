// Verlet physics core for Jembatan Nusantara: point masses, distance
// constraints (beams, ropes, pistons, axles), wheels that roll on the
// islands, rockets, balloons and sails that catch the monsoon wind.
// Fixed timestep (1/60 s), seeded RNG only, no wall-clock in the sim.
// Stress is measured as constraint strain; a beam glows red as it nears
// its breaking strain, then snaps.

import { makeRng, smoothNoise1D } from './rng.js';

export const STEP = 1 / 60;
export const GRAVITY = 900; // px / s^2

// Material table: how heavy a part is, how far it stretches before it
// snaps, and how stiff its constraints solve.
export const MATERIALS = {
  bamboo: { density: 0.9, breakStrain: 0.075, stiffness: 1.0, colour: '#c9a227' },
  wood: { density: 1.4, breakStrain: 0.055, stiffness: 1.0, colour: '#8a5a2b' },
  steel: { density: 2.6, breakStrain: 0.035, stiffness: 1.0, colour: '#7d8aa0' },
  rope: { density: 0.3, breakStrain: 0.22, stiffness: 0.9, colour: '#d8c49a' },
  piston: { density: 1.8, breakStrain: 0.05, stiffness: 1.0, colour: '#b3541e' },
};

/** One verlet point mass. */
export function makeParticle(x, y, options = {}) {
  return {
    x, y, px: x, py: y,
    invMass: options.fixed ? 0 : 1 / (options.mass ?? 1),
    r: options.r ?? 3,
    fixed: !!options.fixed,
    kind: options.kind ?? 'joint',
    // visual / gameplay tags
    material: options.material ?? null,
    id: options.id ?? 0,
    group: options.group ?? 0, // crate / vehicle id, 0 = loose
    heat: 0, // rocket exhaust heat, fades
  };
}

/** One distance constraint between two particles. */
export function makeConstraint(a, b, options = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rest = options.rest ?? Math.hypot(dx, dy);
  return {
    a, b, rest,
    kind: options.kind ?? 'beam', // beam | rope | piston | axle
    material: options.material ?? 'bamboo',
    breakStrain: options.breakStrain ?? MATERIALS[options.material ?? 'bamboo'].breakStrain,
    stiffness: options.stiffness ?? 1,
    strain: 0, // measured each step, 0..1 of breakStrain
    overSteps: 0, // consecutive steps past the break strain
    broken: false,
    // piston animation
    pistonBase: rest,
    pistonAmp: options.pistonAmp ?? 0,
    pistonPhase: options.pistonPhase ?? 0,
    pistonSpeed: options.pistonSpeed ?? 1.6,
    // rendering
    width: options.width ?? 5,
    id: options.id ?? 0,
  };
}

/** The physics world: particles, constraints, wheels, rockets, wind. */
export class PhysicsWorld {
  constructor(seed = 1) {
    this.rng = makeRng(seed);
    this.particles = [];
    this.constraints = [];
    this.wheels = []; // { p, r, motor, grounded }
    this.rockets = []; // { p, dirX, dirY, fuel, maxFuel, thrust, lit }
    this.balloons = []; // { p, lift }
    this.sails = []; // constraints that catch wind
    this.time = 0;
    this.wind = 0; // current wind, px/s^2 sideways push
    this.windBase = 0;
    this.windGust = 0;
    this.gustSeed = 12345;
    this.groundY = null; // function(x) -> y of terrain, or Infinity over sea
    this.seaY = 668;
    this.events = []; // {type, x, y, ...} consumed by render/audio each step
    this.nextId = 1;
    this.brokenCount = 0;
  }

  nextParticleId() { return this.nextId++; }

  addParticle(p) { this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }

  removeConstraint(c) {
    const i = this.constraints.indexOf(c);
    if (i >= 0) this.constraints.splice(i, 1);
  }

  /** Wind model: a slow base breeze plus monsoon gusts from smooth noise. */
  updateWind(time, storm) {
    const base = smoothNoise1D(this.gustSeed, time * 0.08) * 60;
    const gust = smoothNoise1D(this.gustSeed + 7, time * 0.35);
    const gustAmp = storm ? 260 : 90;
    const gustEnv = Math.max(0, gust);
    this.windBase = base;
    this.windGust = gustEnv * gustAmp * (storm ? 1.6 : 1);
    this.wind = base + this.windGust * (gust > 0 ? 1 : -0.4);
  }

  /** One fixed step of the whole simulation. */
  step(dt, options = {}) {
    const storm = !!options.storm;
    this.time += dt;
    this.updateWind(this.time, storm);
    const wind = this.wind;
    const gravity = GRAVITY * (options.gravityScale ?? 1);

    for (const p of this.particles) {
      if (p.fixed || p.invMass === 0) continue;
      const vx = (p.x - p.px) * 0.985;
      const vy = (p.y - p.py) * 0.985;
      p.px = p.x; p.py = p.y;
      let ax = wind * windAreaOf(p) * 0.12;
      let ay = gravity;
      // rockets push their particle (and, through constraints, the vehicle)
      const rocket = this.rockets.find((r) => r.p === p);
      if (rocket && rocket.lit && rocket.fuel > 0) {
        ax += rocket.dirX * rocket.thrust;
        ay += rocket.dirY * rocket.thrust;
        rocket.fuel -= dt * 14;
        // The launch clamp releases a few steps after ignition, so the
        // rocket flies free instead of dragging its pad into the sky.
        if (rocket.clamp && !rocket.clamp.broken) {
          rocket.clampTicks = (rocket.clampTicks ?? 0) + 1;
          if (rocket.clampTicks >= 3) {
            rocket.clamp.broken = true;
            this.events.push({ type: 'break', x: p.x, y: p.y, material: 'rope' });
          }
        }
        if (this.rng() < 0.7) {
          this.events.push({ type: 'exhaust', x: p.x - rocket.dirX * 10, y: p.y - rocket.dirY * 10, vx: -rocket.dirX * 40, vy: -rocket.dirY * 40 });
        }
        if (rocket.fuel <= 0) this.events.push({ type: 'rocketEmpty', x: p.x, y: p.y });
      }
      const balloon = this.balloons.find((b) => b.p === p);
      if (balloon) ay -= balloon.lift;
      // sea: drag + a little buoyancy, and a splash when entering fast
      if (p.y > this.seaY) {
        ax *= 0.4; ay = ay * 0.25 + 60;
        if (Math.abs(vy) > 160 && this.rng() < 0.3) {
          this.events.push({ type: 'splash', x: p.x, y: this.seaY });
        }
      }
      p.x += vx + ax * dt * dt;
      p.y += vy + ay * dt * dt;
    }

    // Pistons breathe: their rest length oscillates with the clock.
    for (const c of this.constraints) {
      if (c.kind === 'piston' && !c.broken) {
        c.rest = c.pistonBase + c.pistonAmp * Math.sin(this.time * c.pistonSpeed + c.pistonPhase);
      }
    }

    // Solve constraints several passes so structures hold their shape.
    for (let iter = 0; iter < 12; iter++) {
      for (const c of this.constraints) {
        if (c.broken) continue;
        solveBeamConstraint(c);
      }
    }

    // Measure strain after solving and snap over-stressed beams: a beam
    // glows red as its strain nears the break, then snaps. (Strain is
    // read post-solve so a sound structure at rest never breaks from its
    // own weight; a launch clamp releases by its own rule, below.)
    for (const c of this.constraints) {
      if (c.broken) continue;
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const len = Math.hypot(dx, dy) || 0.0001;
      const strain = Math.abs(len - c.rest) / c.rest;
      c.strain = strain / c.breakStrain;
      if (strain > c.breakStrain) {
        c.overSteps += 1;
        if (c.overSteps >= 3) {
          c.broken = true;
          this.brokenCount += 1;
          this.events.push({ type: 'break', x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, material: c.material });
        }
      } else {
        c.overSteps = 0;
      }
    }
    // Drop broken constraints so the structure really falls apart.
    for (let i = this.constraints.length - 1; i >= 0; i--) {
      if (this.constraints[i].broken) this.constraints.splice(i, 1);
    }

    // Terrain + sea collision for every particle.
    for (const p of this.particles) {
      if (p.fixed) continue;
      collideTerrainParticle(p, this.groundY, this.seaY);
    }
    // Crates and wheels rest on beams: push them out of any beam segment
    // that is not one of their own (a crate's own box beams are skipped).
    for (const p of this.particles) {
      if (p.fixed) continue;
      if (p.kind !== 'crate' && p.kind !== 'wheel') continue;
      for (const c of this.constraints) {
        if (c.kind === 'rope' || c.kind === 'sail' || c.kind === 'axle') continue;
        if (c.a === p || c.b === p) continue;
        if (p.group !== 0 && c.a.group === p.group && c.b.group === p.group) continue;
        const dx = c.b.x - c.a.x;
        const dy = c.b.y - c.a.y;
        const len2 = dx * dx + dy * dy || 0.0001;
        let t = ((p.x - c.a.x) * dx + (p.y - c.a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = c.a.x + dx * t;
        const cy = c.a.y + dy * t;
        const ox = p.x - cx;
        const oy = p.y - cy;
        const dist = Math.hypot(ox, oy) || 0.0001;
        const minDist = p.r + (c.width / 2) + 1;
        if (dist < minDist) {
          const push = minDist - dist;
          p.x += (ox / dist) * push;
          p.y += (oy / dist) * push;
          // friction along the beam
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          p.px = p.x - vx * 0.7;
          p.py = p.y - vy * 0.7;
        }
      }
    }

    // Wheels roll: circle collision + motor torque at the contact point.
    for (const w of this.wheels) {
      const p = w.p;
      const gy = this.groundY ? this.groundY(p.x) : Infinity;
      if (p.y + w.r >= gy && gy < Infinity) {
        w.grounded = true;
        p.y = gy - w.r;
        if (w.motor) {
          p.x += w.motor * dt * 26;
        }
        // rolling friction on the axle velocity
        p.px += (p.x - p.px) * 0.02;
      } else {
        w.grounded = false;
      }
      if (p.y + w.r > this.seaY) {
        p.y = this.seaY - w.r;
      }
    }

    // Sails catch the wind: a sail beam pushes its two ends sideways.
    for (const c of this.sails) {
      if (c.broken) continue;
      const push = wind * 0.9;
      const w = c.stiffness;
      c.a.x += push * dt * dt * 14 * w * c.a.invMass;
      c.b.x += push * dt * dt * 14 * w * c.b.invMass;
    }
  }
}

// smoothNoise1D is imported at the top; the wind model reads it directly.

/** Wind-catching area of a particle: sails and balloons catch far more. */
export function windAreaOf(p) {
  if (p.kind === 'sail') return 2.2;
  if (p.kind === 'balloon') return 1.8;
  if (p.kind === 'crate') return 0.7;
  if (p.kind === 'wheel') return 0.25;
  return 0.35;
}

/** One positional solve of a distance constraint. Ropes only pull, never push. */
export function solveBeamConstraint(c) {
  const { a, b } = c;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  if (c.kind === 'rope' && dist < c.rest) return; // slack rope does nothing
  const diff = (dist - c.rest) / dist;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const k = c.stiffness;
  const ox = dx * diff * k;
  const oy = dy * diff * k;
  const wa = a.invMass / totalInv;
  const wb = b.invMass / totalInv;
  a.x += ox * wa;
  a.y += oy * wa;
  b.x -= ox * wb;
  b.y -= oy * wb;
}

/** Push a particle out of the terrain heightfield; friction on the way. */
export function collideTerrainParticle(p, groundY, seaY) {
  if (!groundY) return;
  const gy = groundY(p.x);
  if (gy === Infinity) return;
  if (p.y + p.r > gy) {
    const vx = p.x - p.px;
    p.y = gy - p.r;
    // friction: kill most of the tangential slide, keep a little bounce
    p.px = p.x - vx * 0.55;
    if (p.y - p.py > 2) p.py = p.y + (p.y - p.py) * 0.1;
  }
}
