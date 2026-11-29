# makefun-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rendyhermawan22222-source/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rendyhermawan22222-source/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Jembatan Nusantara — a physics sandbox career game across seven Indonesian islands at dawn. Build bamboo bridges, launch rockets to the lighthouse beacon, and keep your towers standing through monsoon storms: 18 story contracts, 12 build parts, 8 workshop upgrades, 20 feats, a season log, and a free-play sandbox. Real verlet physics — beams glow green-to-red with stress and snap when overloaded, crates slide down your slopes, rockets fly free of their launch clamps.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network — the game is static files under `game/` (vanilla canvas, no libraries).

To hand the entry in (what the grader runs):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output directory and writes `dossier.json` there. Run it twice — the output is byte-identical.

## Controls

- **Mouse** drag to place beams, ropes, pistons and sails · click to place wheels, rockets, balloons, crates and anchors
- **1–0, C, X** pick a part · **Space** run / pause the physics · **R** reset the contract · **B** back to the contract board · **M** sound on/off

## Contracts

18 named contracts across the seven islands: span the straits with bamboo truss bridges, deliver rice crates to Pulau Karang, keep a watchtower standing 20 seconds in a storm, launch rockets into the lighthouse beacon zone, lift a scout balloon over the jungle, sail the strait on the monsoon wind — up to the final contract, Badai Abad Ini, a 40-second storm plus one medicine crate to the lighthouse. Completing contracts earns coins for workshop upgrades (stronger bamboo, cheaper steel, bigger rockets, a wind forecast) and unlocks feats in the season log.

---

<sub>Entered on [make.fun](https://make.fun/?ref=731kem14&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
