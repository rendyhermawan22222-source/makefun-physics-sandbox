// All drawing for Jembatan Nusantara: dawn sky over the strait, seven
// islands, a smoking volcano and a sweeping lighthouse, the player's
// parts glowing green-to-red with their stress, and the build toolbar and
// contract HUD. Pure canvas 2-D, no images, no network.

import { WORLD_W, WORLD_H, SEA_Y, ISLANDS, VOLCANO, BEACON } from './world.js';
import { MATERIALS } from './physics.js';

/** Stress colour: green at rest, yellow, orange, then red at the break. */
export function stressColour(strain) {
  if (strain < 0.25) return '#7ec850';
  if (strain < 0.5) return '#e8c832';
  if (strain < 0.75) return '#e8862e';
  return '#e83a2e';
}

/** Draw the sky, sun, clouds, birds, volcano smoke and the sea. */
export function drawSkySea(ctx, world, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#ffe3b3');
  sky.addColorStop(0.35, '#ffd194');
  sky.addColorStop(0.6, '#ffb27a');
  sky.addColorStop(0.78, '#8fc3e8');
  sky.addColorStop(1, '#3f7fb8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // low dawn sun over the strait
  const sunX = 640, sunY = 150;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
  glow.addColorStop(0.4, 'rgba(255, 200, 120, 0.45)');
  glow.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();

  // drifting clouds
  ctx.fillStyle = 'rgba(255, 250, 240, 0.85)';
  for (const c of world.clouds) {
    const cx = ((c.x + time * c.speed) % (WORLD_W + 240)) - 120;
    drawCloud(ctx, cx, c.y, c.s);
  }

  // seagulls
  ctx.strokeStyle = 'rgba(60, 60, 70, 0.8)';
  ctx.lineWidth = 2;
  for (const b of world.birds) {
    const bx = ((b.x + time * 22 * b.speed) % (WORLD_W + 80)) - 40;
    const by = b.y + Math.sin(time * 0.9 + b.phase) * 14;
    const flap = Math.sin(time * 6 + b.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx, by - 4, bx + 9, by + flap);
    ctx.stroke();
  }

  // volcano smoke column over Pulau Api
  const smokeSeed = 7;
  for (let i = 0; i < 14; i++) {
    const t = ((time * 0.12 + i / 14) % 1);
    const sx = VOLCANO.x + Math.sin(i * 12.9 + time * 0.4) * (8 + t * 46) + t * 30;
    const sy = VOLCANO.y - t * 190;
    const r = 7 + t * 26;
    ctx.fillStyle = `rgba(90, 80, 78, ${0.34 * (1 - t)})`;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  void smokeSeed;

  // the sea: layered waves below the horizon line
  const seaGrad = ctx.createLinearGradient(0, SEA_Y - 26, 0, WORLD_H);
  seaGrad.addColorStop(0, '#5fb2d8');
  seaGrad.addColorStop(0.4, '#2f7fb0');
  seaGrad.addColorStop(1, '#175a86');
  ctx.fillStyle = seaGrad;
  ctx.beginPath();
  ctx.moveTo(0, WORLD_H);
  ctx.lineTo(0, SEA_Y + 4);
  for (let x = 0; x <= WORLD_W; x += 16) {
    ctx.lineTo(x, SEA_Y + Math.sin(x * 0.02 + time * 1.4) * 3 + Math.sin(x * 0.043 - time * 0.9) * 2);
  }
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.closePath();
  ctx.fill();
  // wave sparkles
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const wx = ((i * 173 + time * 26) % (WORLD_W + 120)) - 60;
    const wy = SEA_Y + 18 + (i % 4) * 12;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 14, wy - 4, wx + 30, wy);
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y - 6 * s, 18 * s, 0, Math.PI * 2);
  ctx.arc(x + 48 * s, y, 20 * s, 0, Math.PI * 2);
  ctx.arc(x + 22 * s, y + 8 * s, 18 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw the seven islands: dirt cliffs, grass tops, palms, volcano cone, lighthouse. */
export function drawIslands(ctx, groundY, time) {
  for (const isl of ISLANDS) {
    // dirt body down to the sea
    ctx.beginPath();
    ctx.moveTo(isl.x0 - 26, SEA_Y + 60);
    for (let x = isl.x0 - 26; x <= isl.x1 + 26; x += 8) {
      ctx.lineTo(x, groundY(x));
    }
    ctx.lineTo(isl.x1 + 26, SEA_Y + 60);
    ctx.closePath();
    ctx.fillStyle = isl.dirt;
    ctx.fill();
    // grass cap following the heightfield
    ctx.beginPath();
    for (let x = isl.x0 - 24; x <= isl.x1 + 24; x += 8) {
      const y = groundY(x);
      if (x === isl.x0 - 24) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = isl.x1 + 24; x >= isl.x0 - 24; x -= 8) {
      ctx.lineTo(x, groundY(x) + 12);
    }
    ctx.closePath();
    ctx.fillStyle = isl.grass;
    ctx.fill();
    // cliff speckles
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let i = 0; i < 8; i++) {
      const px = isl.x0 + 10 + ((i * 37 + isl.x0) % (isl.x1 - isl.x0 - 20));
      ctx.fillRect(px, groundY(px) + 16 + (i % 3) * 12, 5, 4);
    }
  }

  // volcano cone on Pulau Api
  ctx.fillStyle = '#5a463e';
  ctx.beginPath();
  ctx.moveTo(VOLCANO.x - 62, 560);
  ctx.lineTo(VOLCANO.x - 20, VOLCANO.y + 8);
  ctx.lineTo(VOLCANO.x + 20, VOLCANO.y + 8);
  ctx.lineTo(VOLCANO.x + 62, 560);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.moveTo(VOLCANO.x - 20, VOLCANO.y + 8);
  ctx.lineTo(VOLCANO.x, VOLCANO.y + 22);
  ctx.lineTo(VOLCANO.x + 20, VOLCANO.y + 8);
  ctx.closePath();
  ctx.fill();

  // lighthouse on Pulau Mercusuar with a sweeping beam
  const lx = BEACON.x, ly = BEACON.y;
  ctx.fillStyle = '#f4ede0';
  ctx.fillRect(lx - 11, ly - 62, 22, 62);
  ctx.fillStyle = '#d84a4a';
  ctx.fillRect(lx - 11, ly - 46, 22, 10);
  ctx.fillRect(lx - 11, ly - 22, 22, 10);
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(lx - 13, ly - 74, 26, 12);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(lx, ly - 68, 5, 0, Math.PI * 2); ctx.fill();
  const beamAngle = time * 0.7;
  const beam = ctx.createLinearGradient(lx, ly - 68, lx + Math.cos(beamAngle) * 260, ly - 68 + Math.sin(beamAngle) * 260);
  beam.addColorStop(0, 'rgba(255, 233, 168, 0.5)');
  beam.addColorStop(1, 'rgba(255, 233, 168, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 68);
  ctx.lineTo(lx + Math.cos(beamAngle - 0.12) * 260, ly - 68 + Math.sin(beamAngle - 0.12) * 260);
  ctx.lineTo(lx + Math.cos(beamAngle + 0.12) * 260, ly - 68 + Math.sin(beamAngle + 0.12) * 260);
  ctx.closePath();
  ctx.fill();
  // beacon target zone for rocket contracts
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.9)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(lx, ly - 68, BEACON.zoneR, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 233, 168, 0.9)';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZONA SUAR', lx, ly - 68 - BEACON.zoneR - 6);
}

/** Draw every live part: beams glow with stress, ropes sag, wheels roll. */
export function drawParts(ctx, sim, time) {
  // constraints first (beams, ropes, pistons, sails, axles)
  for (const c of sim.constraints) {
    const { a, b } = c;
    if (c.kind === 'rope') {
      ctx.strokeStyle = MATERIALS.rope.colour;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) * 0.04);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
      continue;
    }
    if (c.kind === 'sail') {
      ctx.fillStyle = 'rgba(244, 237, 224, 0.92)';
      ctx.strokeStyle = '#b8a888';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x - 6, b.y + 26);
      ctx.lineTo(a.x - 6, a.y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      continue;
    }
    if (c.kind === 'axle') continue; // drawn with the wheel
    const mat = MATERIALS[c.material] ?? MATERIALS.bamboo;
    const stressed = c.strain > 0.25;
    ctx.strokeStyle = stressed ? stressColour(c.strain) : mat.colour;
    ctx.lineWidth = c.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if (c.kind === 'piston') {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      ctx.fillStyle = '#3a3a3a';
      ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2); ctx.fill();
    }
    // joints
    ctx.fillStyle = stressed ? stressColour(c.strain) : '#4a3220';
    ctx.beginPath(); ctx.arc(a.x, a.y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  // wheels with spokes
  for (const w of sim.wheels) {
    const p = w.p;
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath(); ctx.arc(p.x, p.y, w.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, w.r - 2, 0, Math.PI * 2); ctx.stroke();
    const rot = time * 2 + p.x * 0.02;
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = rot + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (w.r - 3), p.y + Math.sin(a) * (w.r - 3));
      ctx.stroke();
    }
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
  }

  // rockets
  for (const r of sim.rockets) {
    const p = r.p;
    const ang = Math.atan2(r.dirY, r.dirX) + Math.PI / 2;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#d84a4a';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(8, 8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4ede0';
    ctx.fillRect(-5, 2, 10, 10);
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath(); ctx.arc(0, -4, 3, 0, Math.PI * 2); ctx.fill();
    if (r.lit && r.fuel > 0) {
      ctx.fillStyle = 'rgba(255, 150, 40, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-5, 12);
      ctx.lineTo(0, 12 + 18 + Math.sin(time * 40) * 6);
      ctx.lineTo(5, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // balloons
  for (const b of sim.balloons) {
    const p = b.p;
    ctx.fillStyle = '#e84a6e';
    ctx.beginPath(); ctx.arc(p.x, p.y - 26, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(p.x - 6, p.y - 32, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y - 12);
    ctx.lineTo(p.x, p.y);
    ctx.moveTo(p.x + 12, p.y - 12);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  // crates
  const crates = new Map();
  for (const p of sim.particles) {
    if (p.kind === 'crate') {
      if (!crates.has(p.group)) crates.set(p.group, []);
      crates.get(p.group).push(p);
    }
  }
  for (const [, pts] of crates) {
    if (pts.length < 4) continue;
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const ang = Math.atan2(pts[0].y - cy, pts[0].x - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang + Math.PI / 4);
    ctx.fillStyle = '#b07a3e';
    ctx.fillRect(-13, -13, 26, 26);
    ctx.strokeStyle = '#6d4a22';
    ctx.lineWidth = 2;
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.beginPath();
    ctx.moveTo(-13, -13); ctx.lineTo(13, 13);
    ctx.moveTo(13, -13); ctx.lineTo(-13, 13);
    ctx.stroke();
    ctx.restore();
  }

  // anchors
  for (const p of sim.particles) {
    if (p.kind === 'anchor') {
      ctx.fillStyle = '#3a3a3a';
      ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** Visual-only particles: splashes, debris, exhaust, ash, sparks. */
export function drawEffects(ctx, effects, time) {
  void time;
  for (const e of effects) {
    if (e.type === 'splash') {
      ctx.strokeStyle = `rgba(255, 255, 255, ${e.life})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, (1 - e.life) * 26 + 4, Math.PI, 0); ctx.stroke();
    } else if (e.type === 'debris') {
      ctx.fillStyle = e.colour;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.rot);
      ctx.fillRect(-e.size / 2, -e.size / 2, e.size, e.size / 2);
      ctx.restore();
    } else if (e.type === 'exhaust') {
      ctx.fillStyle = `rgba(255, ${140 + Math.floor(e.life * 80)}, 40, ${e.life * 0.8})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, 3 + (1 - e.life) * 7, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'ash') {
      ctx.fillStyle = `rgba(80, 70, 66, ${e.life * 0.5})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'spark') {
      ctx.fillStyle = `rgba(255, 210, 74, ${e.life})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** Target zone marker for deliver contracts (a glowing ring on the far island). */
export function drawTargetZone(ctx, x, y, label) {
  ctx.strokeStyle = 'rgba(126, 200, 80, 0.95)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(126, 200, 80, 0.15)';
  ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e6b1e';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - 42);
}
