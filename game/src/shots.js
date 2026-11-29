// Deterministic screenshot staging for Jembatan Nusantara. Each scene is
// built with the game's own build API (buildBeam / placeSingle /
// spawnCrate) and then stepped a fixed number of fixed timesteps, so the
// screenshot is a real render of the game running — never a mockup.
// Called from main.js only when the page loads with ?shot=<name>&seed=N.

import { contractById } from './contracts.js';
import { islandById } from './world.js';

/** Build one shot scene on the game, then leave it drawn. */
export function stageShotScene(game, shot, seed) {
  game.time = 12; // fixed visual clock: same clouds, same lighthouse beam
  if (shot === 'bridge') return stageBridge(game);
  if (shot === 'collapse') return stageCollapse(game);
  if (shot === 'rocket') return stageRocket(game);
  if (shot === 'contracts') return stageContracts(game);
  return stageBridge(game);
}

/** A bamboo truss bridge across the Bambu–Karang strait, crates crossing. */
function stageBridge(game) {
  const contract = contractById('c02');
  game.startContract(contract);
  game.shotMode = 'bridge';
  game.coins = 342;
  game.clearCrates(); // the contract's starter crates would sit on the beach
  // Deck: a clear downhill run from Pulau Bambu to Pulau Karang, the truss
  // hanging BELOW the deck so crates slide unobstructed.
  const deck = [
    [288, 530, 318, 538], [318, 538, 348, 546], [348, 546, 378, 556],
  ];
  const underTruss = [
    [288, 530, 303, 574], [303, 574, 318, 538],
    [318, 538, 333, 578], [333, 578, 348, 546],
    [348, 546, 363, 580], [363, 580, 378, 556],
    [303, 574, 333, 578], [333, 578, 363, 580],
  ];
  const posts = [
    [318, 538, 318, 578], [348, 546, 348, 580],
  ];
  for (const [x0, y0, x1, y1] of [...deck, ...underTruss, ...posts]) {
    game.selectedPart = 'bamboo';
    game.buildBeam('bamboo', x0, y0, x1, y1);
  }
  // approach beams tying the deck ends to the island anchors
  game.buildBeam('bamboo', 272, 562, 288, 530);
  game.buildBeam('bamboo', 378, 556, 396, 544);
  // rope handrails above the deck (ropes never block crates)
  game.buildBeam('rope', 288, 516, 318, 522);
  game.buildBeam('rope', 318, 522, 348, 528);
  game.buildBeam('rope', 348, 528, 378, 538);
  // two crates on the deck, sliding toward Karang
  game.spawnCrate(300, 500, 0);
  game.spawnCrate(330, 506, 0);
  game.runSimulation();
  for (let i = 0; i < 200; i++) game.stepSim();
  game.toast('Peti beras menyeberang — jembatan bambu menahan!', 99);
}

/** A tall wooden watchtower on Karang, mid-collapse in a monsoon storm. */
function stageCollapse(game) {
  const contract = contractById('c03');
  game.startContract(contract);
  game.shotMode = 'collapse';
  game.storm = true;
  game.coins = 218;
  // A narrow 5-storey bamboo tower: two posts + cross braces, deliberately thin.
  const x0 = 446, x1 = 474;
  const floors = [540, 496, 452, 408, 364, 320];
  for (let f = 0; f < floors.length - 1; f++) {
    const yTop = floors[f + 1], yBot = floors[f];
    game.buildBeam('bamboo', x0, yBot, x0, yTop);
    game.buildBeam('bamboo', x1, yBot, x1, yTop);
    game.buildBeam('bamboo', x0, yBot, x1, yBot);
    game.buildBeam('bamboo', x0, yTop, x1, yTop);
    // one diagonal only — the tower is under-braced on purpose
    game.buildBeam('bamboo', x0, yBot, x1, yTop);
  }
  // a heavy steel lookout platform on top to load the tower
  game.buildBeam('steel', x0 - 8, floors[5], x1 + 8, floors[5]);
  game.buildBeam('steel', x0, floors[5], x1, floors[5] - 18);
  // a rope guy-line that has already gone slack
  game.buildBeam('rope', x1, floors[2], x1 + 60, 540);
  game.runSimulation();
  // storm gusts batter the tower until beams strain red and snap
  for (let i = 0; i < 110; i++) game.stepSim();
  game.toast('BADAI! Menara Karang runtuh — balok memerah sebelum patah.', 99);
}

/** A bamboo rocket frame on Mercusuar, ignited, climbing past the beacon. */
function stageRocket(game) {
  const contract = contractById('c11');
  game.startContract(contract);
  game.shotMode = 'rocket';
  game.coins = 410;
  // Launch pad: a light bamboo tripod on the lighthouse hill.
  const bx = 940, by = 540;
  game.buildBeam('bamboo', bx - 30, by, bx, by - 46);
  game.buildBeam('bamboo', bx + 30, by, bx, by - 46);
  game.buildBeam('bamboo', bx - 30, by, bx + 30, by);
  game.buildBeam('bamboo', bx - 18, by - 24, bx + 18, by - 24);
  // the rocket, aimed straight up from the pad apex
  game.placeSingle('rocket', bx, by - 46);
  game.placeSingle('rocket', bx, by - 120);
  // a second small rocket frame beside it, for the twin-launch look
  game.buildBeam('bamboo', bx + 66, by, bx + 66, by - 40);
  game.buildBeam('bamboo', bx + 52, by - 20, bx + 80, by - 20);
  game.placeSingle('rocket', bx + 66, by - 40);
  game.placeSingle('rocket', bx + 66, by - 96);
  game.runSimulation();
  for (let i = 0; i < 45; i++) game.stepSim();
  game.toast('ROKET MELUNCUR! Menuju zona suar mercusuar.', 99);
}

/** The career board: 18 contracts, coins, feats and the workshop upgrades. */
function stageContracts(game) {
  game.mode = 'board';
  game.coins = 486;
  game.completed = new Set(['c01', 'c02', 'c03', 'c04', 'c05', 'c06']);
  game.feats = new Set(['f-first-bridge', 'f-no-break', 'f-cheap', 'f-rocket']);
  game.upgrades = new Set(['u-bamboo', 'u-wind', 'u-budget']);
  game.addLog('Kontrak #6 selesai: Roket Suar Pertama (+120 koin).');
  game.addLog('FEAT: Roket ke Mercusuar — Roket mencapai zona suar.');
  game.addLog('Kontrak #5 selesai: Gerobak Belerang (+100 koin).');
  game.addLog('Peningkatan dibeli: Bambu Tua (−80 koin).');
  game.addLog('Kontrak #4 selesai: Jembatan Gantung Selat (+110 koin).');
  void islandById;
}
