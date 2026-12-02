# void-harvest-arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/hlm428/void-harvest-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/hlm428/void-harvest-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

VOID HARVEST is a neon arcade harvest game that runs offline in a desktop browser from its own static files: fly a harvest ship through an asteroid belt, shatter rocks to spill stardust, vacuum it up in chains for up to x8, and shoot down the golden comet for +500. Three lives, 45-second waves that get faster and denser, a wave bonus of +100 per life left, and a game-over screen that prints the score as its sum — stardust + comet + wave bonuses. All art is drawn in code, all sound is synthesized with WebAudio: no external assets, no network requests, no libraries.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or just open `game/index.html` in a browser. No build step, no network requests, no account.

**Controls** — WASD / arrows fly, mouse aims, hold click or Space to fire, P or Esc pauses, M mutes, Enter starts, R flies again after game over.

**Scoring** — Stardust pays 10 x combo multiplier (every 5 chained pickups raise it, up to x8; gold dust from comets pays 5x). Big rocks take 3 hits and split into 2 small ones; small rocks take 1. Clearing a wave pays 100 per life left. Best score is kept in localStorage.

**Files** — `game/src/config.js` tunes everything, `random.js` seeds the field, `input.js` reads keys and mouse, `world.js` holds the rules, `render.js` paints it, `audio.js` synthesizes the sound, `shots.js` stages the four screenshots, `main.js` boots the loop. `main.ts` hands the entry in with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=400yns85&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
