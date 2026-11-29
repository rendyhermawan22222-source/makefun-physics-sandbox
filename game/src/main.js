// Jembatan Nusantara — a physics sandbox career game across seven
// Indonesian islands. Build bamboo bridges, launch rockets, survive
// monsoon storms: 18 contracts, 12 parts, 8 upgrades, 20 feats, plus a
// free-play sandbox. Fixed-timestep verlet physics, seeded RNG, no
// wall-clock in the sim. Keyboard + mouse, offline, canvas only.
//
// Modes: title -> board (18 contracts) -> build -> running -> done.
// ?shot=bridge|collapse|rocket|contracts&seed=N stages a deterministic
// scene for screenshots (see shots.js).

import { PhysicsWorld, makeParticle, makeConstraint, MATERIALS, STEP, GRAVITY } from './physics.js';
import { PARTS, partById, partByKey, beamCost, placeCost } from './parts.js';
import { CONTRACTS, contractById, UPGRADES, FEATS } from './contracts.js';
import { makeGroundY, makeClouds, makeBirds, ISLANDS, islandById, SEA_Y, WORLD_W, WORLD_H, BEACON, VOLCANO } from './world.js';
import { drawSkySea, drawIslands, drawParts, drawEffects, drawTargetZone, stressColour } from './render.js';
import { InputHandler, snapToGrid } from './input.js';
import { SoundBank } from './audio.js';
import { makeRng } from './rng.js';
import { stageShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export class NusantaraGame {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = makeRng(seed * 101 + 7);
    this.groundY = makeGroundY(seed);
    this.clouds = makeClouds(seed);
    this.birds = makeBirds(seed);
    this.sound = new SoundBank();
    this.mode = 'title'; // title | board | build | running | done
    this.coins = 120;
    this.completed = new Set();
    this.upgrades = new Set();
    this.feats = new Set();
    this.log = [];
    this.contract = null;
    this.sim = null;
    this.effects = [];
    this.time = 0; // visual clock (seconds, advances with rAF)
    this.runTime = 0;
    this.budget = 0;
    this.spent = 0;
    this.selectedPart = 'bamboo';
    this.drag = null; // {x0,y0,x1,y1} beam drag in progress
    this.rocketAim = null; // first click of a rocket placement
    this.message = '';
    this.messageUntil = 0;
    this.result = null; // {win, title, lines[]}
    this.goalHold = 0; // seconds the goal has held continuously
    this.surviveTimer = 0;
    this.storm = false;
    this.stormUntil = 0;
    this.clickables = [];
    this.placedParts = 0;
    this.steelUsed = 0;
    this.maxHeight = 0;
    this.cratesDelivered = 0;
    this.cratesLost = 0;
    this.crateGroups = new Map(); // groupId -> {delivered, lost}
    this.sandbox = false;
    this.shotMode = null;
    this.newGame();
  }

  // ---- career bookkeeping -------------------------------------------------

  addLog(text) {
    this.log.unshift(`[${String(this.log.length + 1).padStart(2, '0')}] ${text}`);
    if (this.log.length > 40) this.log.length = 40;
  }

  awardFeat(id) {
    if (this.feats.has(id)) return;
    const feat = FEATS.find((f) => f.id === id);
    if (!feat) return;
    this.feats.add(id);
    this.addLog(`FEAT: ${feat.name} — ${feat.blurb}`);
    this.toast(`FEAT TERBUKA: ${feat.name}!`);
  }

  toast(text, seconds = 3) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  // ---- scene setup ---------------------------------------------------------

  newGame() {
    this.sim = new PhysicsWorld(this.seed);
    this.sim.groundY = this.groundY;
    this.effects = [];
    this.runTime = 0;
    this.goalHold = 0;
    this.surviveTimer = 0;
    this.cratesDelivered = 0;
    this.cratesLost = 0;
    this.crateGroups = new Map();
    this.placedParts = 0;
    this.steelUsed = 0;
    this.maxHeight = 0;
    this.result = null;
    this.drag = null;
    this.rocketAim = null;
  }

  /** Start a contract: fresh sim, budget, storm flag, helper anchors. */
  startContract(contract, sandbox = false) {
    this.newGame();
    this.contract = contract;
    this.sandbox = sandbox;
    this.spent = 0;
    this.mode = 'build';
    if (sandbox) {
      this.budget = Infinity;
      this.storm = false;
      this.toast('MODE BEBAS — anggaran tak terbatas. Bangun apa saja!', 4);
      this.addLog('Mode bebas dimulai — sandbox tanpa batas.');
    } else {
      this.budget = contract.budget + (this.upgrades.has('u-budget') ? 40 : 0);
      this.storm = contract.goal === 'survive' || contract.id === 'c12' || contract.id === 'c18';
      this.toast(`${contract.name} — anggaran ${this.budget} koin`, 4);
      this.addLog(`Kontrak #${contract.n} dimulai: ${contract.name} (anggaran ${this.budget}).`);
    }
    this.placeContractAnchors(contract);
    if (contract.goal === 'deliver' || contract.goal === 'race') {
      this.placeStartingCrates(contract);
    }
  }

  /** Helper anchors on the from/to islands so the player has a footing. */
  placeContractAnchors(contract) {
    if (!contract) return;
    const from = islandById(contract.from);
    const to = islandById(contract.to);
    const spots = [
      { x: from.x1 - 24, y: this.groundY(from.x1 - 24) - 4 },
      { x: to.x0 + 24, y: this.groundY(to.x0 + 24) - 4 },
    ];
    if (contract.goal === 'survive' || contract.goal === 'launch' || contract.goal === 'lift') {
      spots.length = 1;
      spots[0] = { x: (from.x0 + from.x1) / 2, y: this.groundY((from.x0 + from.x1) / 2) - 4 };
    }
    for (const s of spots) {
      this.sim.addParticle(makeParticle(s.x, s.y, { fixed: true, kind: 'anchor', r: 6, id: this.sim.nextParticleId() }));
    }
  }

  /** Crates start on the from-island, ready to be sent across. */
  placeStartingCrates(contract) {
    const from = islandById(contract.from);
    const count = contract.goal === 'deliver' ? (contract.count ?? 1) : 1;
    for (let i = 0; i < count; i++) {
      const cx = from.x0 + 50 + i * 46;
      const cy = this.groundY(cx) - 30;
      this.spawnCrate(cx, cy, 0);
    }
  }

  // ---- building ------------------------------------------------------------

  /** Nearest buildable particle within radius, else null. */
  nearestParticle(x, y, radius = 18) {
    let best = null;
    let bestD = radius;
    for (const p of this.sim.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  /** A build point: snap to a nearby particle, else a fresh grid point. */
  buildPoint(x, y) {
    const near = this.nearestParticle(x, y, 18);
    if (near) return { particle: near, fresh: false };
    const g = snapToGrid(x, y, 10);
    const p = makeParticle(g.x, g.y, { r: 3, id: this.sim.nextParticleId() });
    this.sim.addParticle(p);
    return { particle: p, fresh: true };
  }

  canAfford(cost) {
    return this.sandbox || this.spent + cost <= this.budget;
  }

  charge(cost, label) {
    if (!this.sandbox) this.spent += cost;
    this.placedParts += 1;
    this.addLog(`Bangun ${label} (−${cost} koin).`);
  }

  /** Drag a beam-like part between two points; returns true when placed. */
  buildBeam(partId, x0, y0, x1, y1) {
    const part = partById(partId);
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 24) return false;
    if (len > 260) { this.toast('Terlalu panjang — maks 260 px per balok.'); return false; }
    const cost = beamCost(part, len);
    if (!this.canAfford(cost)) { this.toast('Anggaran tidak cukup!'); this.sound.fail(); return false; }
    const a = this.buildPoint(x0, y0);
    const b = this.buildPoint(x1, y1);
    if (a.particle === b.particle) return false;
    const mat = MATERIALS[part.material];
    const breakStrain = mat.breakStrain * this.breakMultiplier(part);
    const c = makeConstraint(a.particle, b.particle, {
      kind: part.kind, material: part.material, breakStrain,
      width: part.width, id: this.sim.nextParticleId(),
    });
    if (part.kind === 'piston') {
      c.pistonAmp = 26;
      c.pistonPhase = this.rng() * Math.PI * 2;
    }
    if (part.kind === 'sail') this.sim.sails.push(c);
    this.sim.addConstraint(c);
    if (part.material === 'steel') this.steelUsed += 1;
    this.charge(cost, part.name);
    this.sound.place();
    return true;
  }

  breakMultiplier(part) {
    if (part.material === 'bamboo' && this.upgrades.has('u-bamboo')) return 1.25;
    if (part.material === 'rope' && this.upgrades.has('u-rope')) return 1.4;
    return 1;
  }

  /** Place a single part (wheel, rocket, balloon, crate, anchor). */
  placeSingle(partId, x, y) {
    const part = partById(partId);
    const cost = placeCost(part);
    if (!this.canAfford(cost)) { this.toast('Anggaran tidak cukup!'); this.sound.fail(); return false; }
    if (partId === 'anchor') {
      const g = snapToGrid(x, y, 10);
      this.sim.addParticle(makeParticle(g.x, g.y, { fixed: true, kind: 'anchor', r: 6, id: this.sim.nextParticleId() }));
      this.charge(cost, part.name);
      this.sound.place();
      return true;
    }
    if (partId === 'crate') {
      this.spawnCrate(x, y, 0);
      this.charge(cost, part.name);
      this.sound.place();
      return true;
    }
    // Rockets take two clicks: the first picks the joint, the second aims.
    if (partId === 'rocket') {
      if (!this.rocketAim) {
        const a = this.nearestParticle(x, y, 34) ?? makeParticle(x, y, { r: 3, id: this.sim.nextParticleId() });
        if (!this.sim.particles.includes(a)) this.sim.addParticle(a);
        this.rocketAim = { x, y, anchor: a };
        this.toast('Klik arah dorongan roket (atas = lurus ke langit).');
        return false;
      }
      const dx = x - this.rocketAim.x;
      const dy = y - this.rocketAim.y;
      const len = Math.hypot(dx, dy) || 1;
      const thrust = 1500 * (this.upgrades.has('u-rocket') ? 1.3 : 1);
      // The rocket sits on the joint picked by the FIRST click.
      const anchor = this.rocketAim.anchor;
      const rp = makeParticle(anchor.x, anchor.y, { r: 6, kind: 'rocket', mass: 1.2, id: this.sim.nextParticleId() });
      this.sim.addParticle(rp);
      // A weak launch clamp: it holds the rocket on the pad while aiming,
      // then releases a few steps after ignition so the rocket flies free.
      const clamp = makeConstraint(anchor, rp, { kind: 'beam', material: 'rope', breakStrain: 0.02, rest: 12, width: 2 });
      this.sim.addConstraint(clamp);
      this.sim.rockets.push({ p: rp, dirX: dx / len, dirY: dy / len, fuel: 100, maxFuel: 100, thrust, lit: false, clamp });
      this.rocketAim = null;
      this.charge(cost, part.name);
      this.sound.place();
      return true;
    }
    // wheel / balloon attach to the nearest joint, else float free
    const anchor = this.nearestParticle(x, y, 34) ?? makeParticle(x, y, { r: 3, id: this.sim.nextParticleId() });
    if (!this.sim.particles.includes(anchor)) this.sim.addParticle(anchor);
    if (partId === 'wheel') {
      const wheel = makeParticle(anchor.x, anchor.y + 20, { r: 13, kind: 'wheel', mass: 2, id: this.sim.nextParticleId() });
      this.sim.addParticle(wheel);
      this.sim.addConstraint(makeConstraint(anchor, wheel, { kind: 'axle', material: 'wood', rest: 20, width: 4 }));
      this.sim.wheels.push({ p: wheel, r: 13, motor: 1.4, grounded: false });
      this.charge(cost, part.name);
      this.sound.place();
      return true;
    }
    if (partId === 'balloon') {
      const bp = makeParticle(anchor.x, anchor.y - 30, { r: 5, kind: 'balloon', mass: 0.4, id: this.sim.nextParticleId() });
      this.sim.addParticle(bp);
      this.sim.addConstraint(makeConstraint(anchor, bp, { kind: 'rope', material: 'rope', rest: 30, width: 2 }));
      this.sim.balloons.push({ p: bp, lift: 620 });
      this.charge(cost, part.name);
      this.sound.place();
      return true;
    }
    return false;
  }

  /** A crate: 4 particles + 4 beams forming a rigid-ish box. */
  spawnCrate(x, y, groupId) {
    const group = groupId || this.sim.nextParticleId();
    const s = 13;
    const pts = [];
    for (const [dx, dy] of [[-s, -s], [s, -s], [s, s], [-s, s]]) {
      const p = makeParticle(x + dx, y + dy, { r: 4, kind: 'crate', mass: 1.6, group, id: this.sim.nextParticleId() });
      this.sim.addParticle(p);
      pts.push(p);
    }
    for (let i = 0; i < 4; i++) {
      this.sim.addConstraint(makeConstraint(pts[i], pts[(i + 1) % 4], { kind: 'beam', material: 'wood', breakStrain: 0.09, width: 4 }));
    }
    this.sim.addConstraint(makeConstraint(pts[0], pts[2], { kind: 'beam', material: 'wood', breakStrain: 0.09, width: 3 }));
    this.sim.addConstraint(makeConstraint(pts[1], pts[3], { kind: 'beam', material: 'wood', breakStrain: 0.09, width: 3 }));
    this.crateGroups.set(group, { delivered: false, lost: false, x, y });
    return group;
  }

  /** Remove every crate (used by screenshot staging to clear the starters). */
  clearCrates() {
    this.sim.particles = this.sim.particles.filter((p) => p.kind !== 'crate');
    this.sim.constraints = this.sim.constraints.filter(
      (c) => !(c.a.kind === 'crate' && c.b.kind === 'crate'),
    );
    this.crateGroups.clear();
    this.cratesDelivered = 0;
    this.cratesLost = 0;
  }

  /** Erase the nearest constraint or loose particle; refund half. */
  eraseAt(x, y) {
    let bestC = null;
    let bestD = 22;
    for (const c of this.sim.constraints) {
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { bestC = c; bestD = d; }
    }
    if (bestC) {
      this.sim.removeConstraint(bestC);
      if (!this.sandbox) this.spent = Math.max(0, this.spent - 2);
      this.sound.place();
      return true;
    }
    const p = this.nearestParticle(x, y, 14);
    if (p && !p.fixed && p.kind !== 'crate') {
      this.sim.particles.splice(this.sim.particles.indexOf(p), 1);
      this.sim.constraints = this.sim.constraints.filter((c) => c.a !== p && c.b !== p);
      this.sound.place();
      return true;
    }
    return false;
  }

  // ---- running ---------------------------------------------------------------

  /** Start the physics: rockets light, the clock runs, the goal is watched. */
  runSimulation() {
    if (this.mode !== 'build') return;
    for (const r of this.sim.rockets) r.lit = true;
    this.mode = 'running';
    this.runTime = 0;
    this.goalHold = 0;
    this.surviveTimer = 0;
    this.addLog('Simulasi berjalan — fisika hidup!');
    this.sound.rocket();
  }

  pauseToBuild() {
    if (this.mode !== 'running') return;
    for (const r of this.sim.rockets) r.lit = false;
    this.mode = 'build';
    this.addLog('Jeda — kembali membangun.');
  }

  /** Reset the current contract to a fresh build (budget restored). */
  resetContract() {
    const c = this.contract;
    const sandbox = this.sandbox;
    this.startContract(c, sandbox);
    this.toast('Kontrak diulang — anggaran dipulihkan.');
  }

  /** One fixed sim step + goal checks + event sounds. */
  stepSim() {
    this.sim.step(STEP, { storm: this.storm });
    this.runTime += STEP;
    // drain sim events into effects + sounds
    for (const ev of this.sim.events) {
      if (ev.type === 'break') {
        this.spawnDebris(ev.x, ev.y, ev.material);
        this.sound.snap();
        if (this.runTime < 1) this.sound.creak();
      } else if (ev.type === 'splash') {
        this.effects.push({ type: 'splash', x: ev.x, y: ev.y, life: 1 });
        this.sound.splash();
      } else if (ev.type === 'exhaust') {
        this.effects.push({ type: 'exhaust', x: ev.x, y: ev.y, life: 1 });
      }
    }
    this.sim.events.length = 0;
    this.updateEffects();
    if (!this.shotMode) {
      this.checkContractGoal();
      // timeout
      if (this.contract && !this.sandbox && this.contract.timeLimit > 0 && this.runTime > this.contract.timeLimit) {
        this.finishContract(false, 'Waktu habis — kontrak belum selesai.');
      }
    }
  }

  spawnDebris(x, y, material) {
    const mat = MATERIALS[material] ?? MATERIALS.bamboo;
    for (let i = 0; i < 6; i++) {
      this.effects.push({
        type: 'debris', x, y,
        vx: (this.rng() - 0.5) * 120, vy: -this.rng() * 90,
        rot: this.rng() * Math.PI, size: 4 + this.rng() * 8,
        colour: mat.colour, life: 1,
      });
    }
  }

  updateEffects() {
    for (const e of this.effects) {
      if (e.vx !== undefined) { e.x += e.vx * STEP; e.y += e.vy * STEP; e.vy += 300 * STEP; }
      e.life -= STEP * 0.9;
    }
    this.effects = this.effects.filter((e) => e.life > 0);
    // volcano ash drifts down over Pulau Api
    if (this.rng() < 0.25) {
      this.effects.push({
        type: 'ash', x: VOLCANO.x + (this.rng() - 0.5) * 160, y: VOLCANO.y - 10,
        vx: 12 + this.rng() * 20, vy: 26 + this.rng() * 22, size: 2 + this.rng() * 3, life: 1,
      });
    }
  }

  // ---- contract goals ---------------------------------------------------------

  /** Highest connected particle above the ground at an island (tower height). */
  towerTopHeight(islandId) {
    const isl = islandById(islandId);
    let top = Infinity;
    for (const p of this.sim.particles) {
      if (p.fixed || p.kind === 'crate') continue;
      if (p.x < isl.x0 - 10 || p.x > isl.x1 + 10) continue;
      if (p.y < top) top = p.y;
    }
    if (top === Infinity) return 0;
    return this.groundY((isl.x0 + isl.x1) / 2) - top;
  }

  /** Is there a beam/rope path from any particle near A to any near B? */
  isSpanned(fromId, toId) {
    const from = islandById(fromId);
    const to = islandById(toId);
    const start = new Set();
    const goal = new Set();
    for (const p of this.sim.particles) {
      if (p.x >= from.x0 - 30 && p.x <= from.x1 + 30) start.add(p);
      if (p.x >= to.x0 - 30 && p.x <= to.x1 + 30) goal.add(p);
    }
    const adj = new Map();
    for (const c of this.sim.constraints) {
      if (c.kind === 'axle') continue;
      if (!adj.has(c.a)) adj.set(c.a, []);
      if (!adj.has(c.b)) adj.set(c.b, []);
      adj.get(c.a).push(c.b);
      adj.get(c.b).push(c.a);
    }
    const seen = new Set();
    const queue = [...start];
    for (const p of queue) seen.add(p);
    while (queue.length) {
      const p = queue.shift();
      if (goal.has(p)) return true;
      for (const n of adj.get(p) ?? []) {
        if (!seen.has(n)) { seen.add(n); queue.push(n); }
      }
    }
    return false;
  }

  /** Crate centres, delivery checks, lost crates in the sea. */
  updateCrates() {
    const to = this.contract ? islandById(this.contract.to) : null;
    for (const [group, info] of this.crateGroups) {
      if (info.delivered || info.lost) continue;
      const pts = this.sim.particles.filter((p) => p.group === group && p.kind === 'crate');
      if (pts.length === 0) { info.lost = true; this.cratesLost += 1; continue; }
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      if (cy > SEA_Y + 60) {
        info.lost = true;
        this.cratesLost += 1;
        this.addLog('Sebuah peti tenggelam di laut!');
        this.sound.splash();
        continue;
      }
      if (to && cx >= to.x0 && cx <= to.x1 && cy < this.groundY(cx) + 4) {
        info.delivered = true;
        this.cratesDelivered += 1;
        this.addLog(`Peti ${this.cratesDelivered} sampai di ${to.name}!`);
        this.sound.coin();
      }
    }
  }

  checkContractGoal() {
    if (!this.contract || this.sandbox || this.mode !== 'running') return;
    const c = this.contract;
    this.updateCrates();
    const need = c.count ?? 1;
    if (c.goal === 'deliver') {
      if (this.cratesDelivered >= need) return this.finishContract(true, `${need} peti sampai di ${islandById(c.to).name}.`);
      if (this.cratesLost > 0 && this.cratesDelivered + (this.crateGroups.size - this.cratesLost - this.cratesDelivered) < need) {
        // crates remain that could still make it; only fail when none can
        const alive = [...this.crateGroups.values()].filter((g) => !g.delivered && !g.lost).length;
        if (alive === 0 && this.cratesDelivered < need) return this.finishContract(false, 'Semua peti hilang — tidak ada lagi yang bisa dikirim.');
      }
    } else if (c.goal === 'span') {
      if (this.isSpanned(c.from, c.to)) {
        this.goalHold += STEP;
        if (this.goalHold >= 3) return this.finishContract(true, `Jembatan ${islandById(c.from).name}–${islandById(c.to).name} tersambung dan bertahan 3 detik!`);
      } else this.goalHold = 0;
    } else if (c.goal === 'survive') {
      const h = this.towerTopHeight(c.from);
      if (h > 140) {
        this.surviveTimer += STEP;
        if (this.surviveTimer >= (c.seconds ?? 20)) return this.finishContract(true, `Menara bertahan ${c.seconds} detik dalam badai!`);
      } else this.surviveTimer = Math.max(0, this.surviveTimer - STEP * 2);
    } else if (c.goal === 'launch') {
      for (const r of this.sim.rockets) {
        const alt = SEA_Y - r.p.y;
        if (c.zone === 'beacon') {
          const d = Math.hypot(r.p.x - BEACON.x, (r.p.y) - (BEACON.y - 68));
          if (d < BEACON.zoneR) return this.finishContract(true, 'Roket mencapai zona suar mercusuar!');
        } else if (alt >= (c.height ?? 200)) {
          return this.finishContract(true, `Roket mencapai ketinggian ${Math.round(alt)} px!`);
        }
      }
    } else if (c.goal === 'lift') {
      for (const b of this.sim.balloons) {
        const alt = SEA_Y - b.p.y;
        if (alt >= (c.height ?? 150)) {
          this.surviveTimer += STEP;
          if (this.surviveTimer >= (c.seconds ?? 15)) return this.finishContract(true, `Balon bertahan ${c.seconds} detik di ketinggian!`);
        }
      }
    } else if (c.goal === 'race') {
      const to = islandById(c.to);
      for (const w of this.sim.wheels) {
        if (w.p.x >= to.x0 && w.p.x <= to.x1 && w.p.y < this.groundY(w.p.x) + 4) {
          return this.finishContract(true, 'Kendaraan layar sampai di pulau tujuan!');
        }
      }
    }
  }

  finishContract(win, reason) {
    if (this.mode !== 'running') return;
    this.mode = 'done';
    const c = this.contract;
    const lines = [reason];
    if (win) {
      const reward = c.reward;
      this.coins += reward;
      this.completed.add(c.id);
      lines.push(`Hadiah: +${reward} koin (total ${this.coins}).`);
      if (this.sim.brokenCount === 0) { this.awardFeat('f-no-break'); lines.push('Feat: Tanpa Satu Pun Patah!'); }
      if (!this.sandbox && this.spent <= this.budget * 0.5) { this.awardFeat('f-cheap'); lines.push('Feat: Hemat Desa!'); }
      if (this.runTime <= 30) { this.awardFeat('f-fast'); lines.push('Feat: Secepat Kilat!'); }
      if (c.id === 'c01') this.awardFeat('f-first-bridge');
      if (c.id === 'c06' || c.id === 'c11' || c.id === 'c16') this.awardFeat('f-rocket');
      if (c.id === 'c17') this.awardFeat('f-grand-bridge');
      if (c.id === 'c18') this.awardFeat('f-century');
      if (this.coins >= 1000) this.awardFeat('f-rich');
      const done = this.completed.size;
      if (done >= 5) this.awardFeat('f-perfect');
      this.addLog(`KONTRAK SELESAI: ${c.name} (+${reward} koin).`);
      this.sound.fanfare();
    } else {
      lines.push('Coba lagi — ubah desainnya, perkuat sambungannya.');
      this.addLog(`Kontrak gagal: ${c.name} — ${reason}`);
      this.sound.fail();
    }
    this.result = { win, title: win ? 'KONTRAK SELESAI!' : 'BELUM BERHASIL', lines, contract: c };
  }

  // ---- HUD + screens -----------------------------------------------------------

  drawTopBar() {
    ctx.fillStyle = 'rgba(20, 30, 46, 0.88)';
    ctx.fillRect(0, 0, WORLD_W, 44);
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('JEMBATAN NUSANTARA', 14, 29);
    ctx.fillStyle = '#cfe6ff';
    ctx.font = '13px sans-serif';
    const sub = this.contract ? `#${this.contract.n} ${this.contract.name}` : 'Mode Bebas';
    ctx.fillText(sub, 250, 28);
    // coins / budget
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 15px sans-serif';
    const budgetText = this.sandbox ? `Koin ${this.coins} · ∞` : `Koin ${this.coins} · Anggaran ${this.spent}/${this.budget}`;
    ctx.fillText(budgetText, 860, 29);
    // wind gauge
    const wind = this.sim ? this.sim.wind : 0;
    ctx.fillStyle = '#cfe6ff';
    ctx.font = '13px sans-serif';
    const dir = wind >= 0 ? '→' : '←';
    ctx.fillText(`Angin ${dir} ${Math.abs(Math.round(wind))}`, 1000, 28);
    // storm lamp
    ctx.fillStyle = this.storm ? '#e83a2e' : '#7ec850';
    ctx.beginPath(); ctx.arc(1030, 22, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cfe6ff';
    ctx.textAlign = 'left';
    ctx.fillText(this.storm ? 'BADAI' : 'cerah', 1042, 27);
    // timer
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    const t = this.contract && this.contract.timeLimit > 0 && !this.sandbox
      ? `${Math.max(0, Math.ceil(this.contract.timeLimit - this.runTime))} dtk`
      : `${Math.floor(this.runTime)} dtk`;
    ctx.fillText(t, 1266, 29);
  }

  drawToolbar() {
    const y = WORLD_H - 92;
    ctx.fillStyle = 'rgba(20, 30, 46, 0.92)';
    ctx.fillRect(0, y, WORLD_W, 92);
    this.clickables.push({ x: 0, y, w: WORLD_W, h: 92, action: 'toolbar-bg' });
    const bw = 78, bh = 64, gap = 5;
    PARTS.forEach((part, i) => {
      const x = 10 + i * (bw + gap);
      const selected = this.selectedPart === part.id;
      const afford = this.sandbox || part.cost === 0 || this.spent + part.cost <= this.budget;
      ctx.fillStyle = selected ? '#ffd24a' : afford ? '#2c4a6b' : '#3a3a3a';
      ctx.fillRect(x, y + 8, bw, bh);
      ctx.strokeStyle = selected ? '#fff3c4' : '#5a7ba0';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.strokeRect(x, y + 8, bw, bh);
      ctx.fillStyle = selected ? '#1a1a1a' : '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`[${part.key}] ${part.short}`, x + bw / 2, y + 28);
      ctx.fillStyle = selected ? '#4a3220' : '#ffd24a';
      ctx.font = '11px sans-serif';
      ctx.fillText(part.cost === 0 ? 'gratis' : `${part.cost} koin`, x + bw / 2, y + 46);
      ctx.fillStyle = selected ? '#4a3220' : '#9fc3e8';
      ctx.font = '9px sans-serif';
      ctx.fillText(part.kind === 'beam' || part.kind === 'rope' || part.kind === 'piston' || part.kind === 'sail' ? 'seret: klik-tarik' : 'klik: pasang', x + bw / 2, y + 62);
      this.clickables.push({ x, y: y + 8, w: bw, h: bh, action: `part:${part.id}` });
    });
    // run / pause / reset buttons on the right of the toolbar
    const bx = WORLD_W - 10 - 3 * 80 - 2 * 6;
    const buttons = [
      { label: this.mode === 'running' ? '❚❚ JEDA' : '▶ JALANKAN', action: 'run' },
      { label: '⟲ ULANG', action: 'reset' },
      { label: '☰ PAPAN', action: 'board' },
    ];
    buttons.forEach((b, i) => {
      const x = bx + i * 86;
      ctx.fillStyle = b.action === 'run' ? '#2e8b57' : '#2c4a6b';
      ctx.fillRect(x, y + 8, 80, 64);
      ctx.strokeStyle = '#5a7ba0';
      ctx.strokeRect(x, y + 8, 80, 64);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, x + 40, y + 46);
      this.clickables.push({ x, y: y + 8, w: 80, h: 64, action: b.action });
    });
  }

  drawContractPanel() {
    if (!this.contract || this.sandbox) return;
    const c = this.contract;
    const x = 12, y = 56, w = 330;
    ctx.fillStyle = 'rgba(20, 30, 46, 0.82)';
    ctx.fillRect(x, y, w, 148);
    ctx.strokeStyle = '#5a7ba0';
    ctx.strokeRect(x, y, w, 148);
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Kontrak #${c.n} — ${c.name}`, x + 10, y + 22);
    ctx.fillStyle = '#e8f2ff';
    ctx.font = '12px sans-serif';
    const storyBottom = this.wrapText(c.story, x + 10, y + 42, w - 20, 16);
    ctx.fillStyle = '#9fc3e8';
    ctx.font = '12px sans-serif';
    ctx.fillText(`Tujuan: ${goalText(c)}`, x + 10, storyBottom + 18);
    ctx.fillStyle = '#ffd24a';
    ctx.font = '11px sans-serif';
    this.wrapText(`Tips: ${c.tip}`, x + 10, storyBottom + 36, w - 20, 14);
  }

  wrapText(text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = word;
        yy += lineH;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
    return yy;
  }

  drawBuildLog() {
    const x = WORLD_W - 322, y = 56, w = 310;
    ctx.fillStyle = 'rgba(20, 30, 46, 0.72)';
    ctx.fillRect(x, y, w, 132);
    ctx.strokeStyle = '#5a7ba0';
    ctx.strokeRect(x, y, w, 132);
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('📋 CATATAN PEMBANGUNAN', x + 10, y + 20);
    ctx.fillStyle = '#d8e6f5';
    ctx.font = '11px sans-serif';
    this.log.slice(0, 6).forEach((line, i) => ctx.fillText(line.slice(0, 46), x + 10, y + 40 + i * 15));
    ctx.fillStyle = '#9fc3e8';
    ctx.fillText(`Selesai: ${this.completed.size}/18 kontrak · Feat: ${this.feats.size}/20`, x + 10, y + 122);
  }

  drawMessage() {
    if (!this.message || this.time > this.messageUntil) return;
    ctx.font = 'bold 16px sans-serif';
    const w = ctx.measureText(this.message).width + 36;
    const x = (WORLD_W - w) / 2, y = 56;
    ctx.fillStyle = 'rgba(20, 30, 46, 0.9)';
    ctx.fillRect(x, y, w, 34);
    ctx.strokeStyle = '#ffd24a';
    ctx.strokeRect(x, y, w, 34);
    ctx.fillStyle = '#ffd24a';
    ctx.textAlign = 'center';
    ctx.fillText(this.message, WORLD_W / 2, y + 23);
  }

  drawDragPreview() {
    if (!this.drag) return;
    const part = partById(this.selectedPart);
    ctx.strokeStyle = 'rgba(255, 210, 74, 0.9)';
    ctx.lineWidth = part.width || 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(this.drag.x0, this.drag.y0);
    ctx.lineTo(this.drag.x1, this.drag.y1);
    ctx.stroke();
    ctx.setLineDash([]);
    const len = Math.hypot(this.drag.x1 - this.drag.x0, this.drag.y1 - this.drag.y0);
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${part.name} · ${Math.round(len)} px · ${beamCost(part, len)} koin`, this.drag.x1 + 10, this.drag.y1 - 10);
  }

  drawTitleScreen() {
    drawSkySea(ctx, this, this.time);
    drawIslands(ctx, this.groundY, this.time);
    ctx.fillStyle = 'rgba(20, 30, 46, 0.32)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('JEMBATAN', WORLD_W / 2, 190);
    ctx.fillText('NUSANTARA', WORLD_W / 2, 258);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Bangun jembatan bambu, luncurkan roket, taklukkan badai muson', WORLD_W / 2, 300);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#d8e6f5';
    ctx.fillText('18 kontrak · 12 bagian · 8 peningkatan · 20 prestasi · 7 pulau · mode bebas', WORLD_W / 2, 330);
    ctx.fillText('Fisika verlet nyata — balok memerah sebelum patah, jembatan bisa runtuh', WORLD_W / 2, 354);
    this.drawMenuButton('▶  MULAI KARIR', WORLD_W / 2 - 150, 420, 300, 56, 'career');
    this.drawMenuButton('⛏  SANDBOX BEBAS', WORLD_W / 2 - 150, 492, 300, 56, 'sandbox');
    ctx.fillStyle = '#9fc3e8';
    ctx.font = '13px sans-serif';
    ctx.fillText('Mouse: bangun · Spasi: jalankan · 1–0: pilih bagian · R: ulang · M: suara', WORLD_W / 2, 590);
    ctx.fillText('Sebuah game orisinal — seni, suara, dan nama dibuat sendiri.', WORLD_W / 2, 614);
  }

  drawMenuButton(label, x, y, w, h, action) {
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 6);
    this.clickables.push({ x, y, w, h, action });
  }

  drawBoardScreen() {
    ctx.fillStyle = '#16283e';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PAPAN KONTRAK — MUSIM 2026', 24, 42);
    ctx.fillStyle = '#d8e6f5';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Koin: ${this.coins}   ·   Selesai: ${this.completed.size}/18   ·   Feat: ${this.feats.size}/20   ·   Klik kontrak untuk membangun`, 24, 66);
    const cols = 6, cw = 192, ch = 172, gap = 12;
    CONTRACTS.forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = 24 + col * (cw + gap), y = 82 + row * (ch + gap);
      const done = this.completed.has(c.id);
      ctx.fillStyle = done ? '#1e5c34' : '#24405e';
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = done ? '#7ec850' : '#5a7ba0';
      ctx.lineWidth = done ? 2 : 1;
      ctx.strokeRect(x, y, cw, ch);
      ctx.fillStyle = '#ffd24a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      const titleBottom = this.wrapText(`#${c.n} ${done ? '✓ ' : ''}${c.name}`, x + 10, y + 20, cw - 20, 14);
      ctx.fillStyle = '#d8e6f5';
      ctx.font = '11px sans-serif';
      const goalBottom = this.wrapText(`${islandById(c.island).name} · ${goalText(c)}`, x + 10, titleBottom + 15, cw - 20, 13);
      ctx.fillStyle = '#9fc3e8';
      ctx.font = '11px sans-serif';
      this.wrapText(c.story, x + 10, goalBottom + 15, cw - 20, 13);
      ctx.fillStyle = '#ffd24a';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`Anggaran ${c.budget} · Hadiah +${c.reward}`, x + 10, y + ch - 10);
      this.clickables.push({ x, y, w: cw, h: ch, action: `contract:${c.id}` });
    });
    // upgrades row: 8 chips along the bottom
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PENINGKATAN BENGKEL — klik untuk membeli:', 24, 648);
    UPGRADES.forEach((u, i) => {
      const x = 24 + i * 156, y = 658, w = 148, h = 46;
      const owned = this.upgrades.has(u.id);
      ctx.fillStyle = owned ? '#1e5c34' : '#24405e';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = owned ? '#7ec850' : '#5a7ba0';
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${owned ? '✓ ' : ''}${u.name}`, x + w / 2, y + 18);
      ctx.fillStyle = '#ffd24a';
      ctx.font = '11px sans-serif';
      ctx.fillText(owned ? 'dimiliki' : `${u.cost} koin`, x + w / 2, y + 36);
      this.clickables.push({ x, y, w, h, action: `upgrade:${u.id}` });
    });
  }

  drawDoneScreen() {
    ctx.fillStyle = 'rgba(10, 16, 28, 0.72)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    const r = this.result;
    const w = 560, h = 300, x = (WORLD_W - w) / 2, y = 190;
    ctx.fillStyle = '#16283e';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = r.win ? '#7ec850' : '#e83a2e';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = r.win ? '#7ec850' : '#e83a2e';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.title, WORLD_W / 2, y + 52);
    ctx.fillStyle = '#e8f2ff';
    ctx.font = '15px sans-serif';
    r.lines.forEach((line, i) => ctx.fillText(line.slice(0, 72), WORLD_W / 2, y + 92 + i * 26));
    ctx.fillStyle = '#9fc3e8';
    ctx.font = '13px sans-serif';
    ctx.fillText(`Waktu: ${Math.floor(this.runTime)} dtk · Balok patah: ${this.sim.brokenCount} · Peti sampai: ${this.cratesDelivered}`, WORLD_W / 2, y + 92 + r.lines.length * 26 + 12);
    this.drawMenuButton('⟲  COBA LAGI', x + 30, y + h - 78, 150, 48, 'retry');
    this.drawMenuButton('☰  PAPAN KONTRAK', x + 200, y + h - 78, 180, 48, 'board');
    this.drawMenuButton('▶  LANJUT', x + 400, y + h - 78, 130, 48, 'next');
  }

  // ---- input wiring ------------------------------------------------------------

  handleClick(action) {
    this.sound.ensure();
    if (action.startsWith('part:')) {
      this.selectedPart = action.slice(5);
      this.rocketAim = null;
      this.sound.place();
      return;
    }
    if (action.startsWith('contract:')) {
      this.startContract(contractById(action.slice(9)));
      return;
    }
    if (action.startsWith('upgrade:')) {
      const u = UPGRADES.find((up) => up.id === action.slice(8));
      if (!u) return;
      if (this.upgrades.has(u.id)) { this.toast(`${u.name} sudah dimiliki.`); return; }
      if (this.coins < u.cost) { this.toast('Koin tidak cukup untuk peningkatan ini!'); this.sound.fail(); return; }
      this.coins -= u.cost;
      this.upgrades.add(u.id);
      this.addLog(`Peningkatan dibeli: ${u.name} (−${u.cost} koin).`);
      this.toast(`${u.name} dibeli! ${u.blurb}`);
      this.sound.coin();
      return;
    }
    if (action === 'career') { this.mode = 'board'; return; }
    if (action === 'sandbox') { this.startContract(CONTRACTS[0], true); return; }
    if (action === 'board') { this.mode = 'board'; return; }
    if (action === 'run') {
      if (this.mode === 'build') this.runSimulation();
      else if (this.mode === 'running') this.pauseToBuild();
      return;
    }
    if (action === 'reset') { this.resetContract(); return; }
    if (action === 'retry') { this.resetContract(); return; }
    if (action === 'next') {
      const next = CONTRACTS.find((c) => !this.completed.has(c.id));
      if (next) this.startContract(next);
      else this.mode = 'board';
      return;
    }
  }

  onPointerDown(pos, button) {
    this.sound.ensure();
    if (this.mode === 'title' || this.mode === 'board' || this.mode === 'done') {
      for (const c of this.clickables) {
        if (pos.x >= c.x && pos.x <= c.x + c.w && pos.y >= c.y && pos.y <= c.y + c.h) {
          this.handleClick(c.action);
          return;
        }
      }
      return;
    }
    if (this.mode !== 'build' && this.mode !== 'running') return;
    // toolbar / buttons first
    for (const c of this.clickables) {
      if (pos.x >= c.x && pos.x <= c.x + c.w && pos.y >= c.y && pos.y <= c.y + c.h) {
        if (c.action !== 'toolbar-bg') { this.handleClick(c.action); return; }
      }
    }
    if (this.mode !== 'build') return; // no building while running
    if (pos.y > WORLD_H - 92 || pos.y < 44) return; // HUD zones
    const part = partById(this.selectedPart);
    if (part.kind === 'eraser') { this.eraseAt(pos.x, pos.y); return; }
    if (part.kind === 'beam' || part.kind === 'rope' || part.kind === 'piston' || part.kind === 'sail') {
      this.drag = { x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y };
      return;
    }
    this.placeSingle(part.id, pos.x, pos.y);
  }

  onPointerMove(pos, dragging) {
    if (this.drag && dragging) {
      this.drag.x1 = pos.x;
      this.drag.y1 = pos.y;
    }
  }

  onPointerUp(pos) {
    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;
    if (Math.hypot(pos.x - d.x0, pos.y - d.y0) < 24) return;
    this.buildBeam(this.selectedPart, d.x0, d.y0, pos.x, pos.y);
  }

  onKey(key) {
    this.sound.ensure();
    const part = partByKey(key);
    if (part) { this.selectedPart = part.id; this.rocketAim = null; return; }
    if (key === ' ' || key === 'Enter') {
      if (this.mode === 'title') { this.mode = 'board'; return; }
      if (this.mode === 'build') this.runSimulation();
      else if (this.mode === 'running') this.pauseToBuild();
      return;
    }
    if (key === 'r' || key === 'R') { if (this.mode === 'build' || this.mode === 'running') this.resetContract(); return; }
    if (key === 'm' || key === 'M') { this.toast(this.sound.toggleMute() ? 'Suara mati.' : 'Suara hidup.'); return; }
    if (key === 'Escape') { if (this.mode === 'build' || this.mode === 'running') this.mode = 'board'; return; }
    if (key === 'b' || key === 'B') { if (this.mode === 'build' || this.mode === 'running') this.mode = 'board'; }
  }

  // ---- frame ---------------------------------------------------------------------

  drawFrame() {
    this.clickables = [];
    if (this.mode === 'title') { this.drawTitleScreen(); return; }
    if (this.mode === 'board') { this.drawBoardScreen(); return; }
    drawSkySea(ctx, this, this.time);
    drawIslands(ctx, this.groundY, this.time);
    if (this.contract && (this.contract.goal === 'deliver' || this.contract.goal === 'race')) {
      const to = islandById(this.contract.to);
      drawTargetZone(ctx, (to.x0 + to.x1) / 2, this.groundY((to.x0 + to.x1) / 2) - 40, `KIRIM KE ${to.name.toUpperCase()}`);
    }
    drawParts(ctx, this.sim, this.time);
    drawEffects(ctx, this.effects, this.time);
    this.drawTopBar();
    this.drawContractPanel();
    this.drawBuildLog();
    this.drawToolbar();
    this.drawDragPreview();
    this.drawMessage();
    if (this.mode === 'done' && this.result) this.drawDoneScreen();
  }

  /** One animation frame: advance visual time, step the sim, draw. */
  frame(dt) {
    this.time += dt;
    if (this.mode === 'running') {
      // fixed-step accumulator, capped so a slow frame cannot spiral
      this._acc = (this._acc ?? 0) + dt;
      let n = 0;
      while (this._acc >= STEP && n < 5) {
        this.stepSim();
        this._acc -= STEP;
        n += 1;
        if (this.mode !== 'running') break;
      }
      if (n === 5) this._acc = 0;
    }
    this.drawFrame();
  }
}

/** Short goal sentence for the panel and the board cards. */
export function goalText(c) {
  switch (c.goal) {
    case 'span': return `Sambungkan ${islandById(c.from).name} → ${islandById(c.to).name}`;
    case 'deliver': return `Kirim ${c.count ?? 1} peti ke ${islandById(c.to).name}`;
    case 'survive': return `Menara bertahan ${c.seconds} detik dalam badai`;
    case 'launch': return c.zone === 'beacon' ? 'Roket ke zona suar mercusuar' : `Roket setinggi ${c.height} px`;
    case 'lift': return `Balon ${c.height} px selama ${c.seconds} detik`;
    case 'race': return `Kendaraan sampai ke ${islandById(c.to).name}`;
    default: return c.goal;
  }
}

// ---- boot -----------------------------------------------------------------------

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed') ?? 1) || 1;
const game = new NusantaraGame(seedParam);
window.__game = game;

new InputHandler(canvas, {
  onDown: (pos, button) => game.onPointerDown(pos, button),
  onMove: (pos, dragging) => game.onPointerMove(pos, dragging),
  onUp: (pos) => game.onPointerUp(pos),
  onKey: (key) => game.onKey(key),
});

const shot = params.get('shot');
if (shot) {
  // Deterministic screenshot staging: build the scene, step the sim a
  // fixed number of ticks, draw once. No animation loop, no wall clock.
  game.shotMode = shot;
  stageShotScene(game, shot, seedParam);
  game.drawFrame();
  document.title = `shot:${shot}`;
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
