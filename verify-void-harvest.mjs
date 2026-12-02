// Verify VOID HARVEST in a real headless Chromium + take its screenshots.
// Usage: node verify-void-harvest.mjs
// Screenshots come from the deterministic ?shot= staging pages (real renders
// of this game's own code); gameplay checks drive the real inputs.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("/opt/hatch/skills/spaces/ts-runtime/dist/node_modules/playwright-core");

const BASE = "file:///home/hatch/workspace/makefun/void-harvest/game/index.html";
const OUT = "/home/hatch/workspace/makefun/void-harvest/screenshots";
mkdirSync(OUT, { recursive: true });

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail: detail ?? "" });
  console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? "  [" + detail + "]" : ""));
}

const browser = await chromium.launch({
  executablePath: "/opt/meta-chromium/chrome",
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--autoplay-policy=no-user-gesture-required",
    "--allow-file-access-from-files",
    "--hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt",
    "--hatch-webgl-allowed-domains-sha256=8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6",
  ],
});
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("requestfailed", (r) => errors.push("reqfail: " + r.url()));
page.on("request", (r) => { if (!r.url().startsWith("file://")) errors.push("external-request: " + r.url()); });

const G = () => page.evaluate(() => {
  const w = window.__game.Game;
  const s = w.state;
  return {
    mode: s.mode, wave: s.wave, lives: s.lives,
    score: w.score(), dustPoints: s.dustPoints, cometPoints: s.cometPoints, wavePoints: s.wavePoints,
    pickups: s.pickups, combo: s.combo, mult: w.mult(), maxCombo: s.maxCombo,
    shipX: Math.round(s.ship.x), shipY: Math.round(s.ship.y),
    invuln: s.ship.invuln, rocks: s.rocks.length, dust: s.dust.length,
    bolts: s.bolts.length, comet: !!s.comet, finalScore: s.finalScore,
    waveTimer: s.waveTimer, best: s.best,
  };
});
async function waitMode(want, ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await G();
    if (s.mode === want) return s;
    await page.waitForTimeout(100);
  }
  return await G();
}

await page.goto(BASE, { waitUntil: "load" });
await page.waitForTimeout(700);
check("title screen shows", (await G()).mode === "title");
check("game object exposed", await page.evaluate(() => !!window.__game));

await page.keyboard.press("Enter");
let s = await waitMode("play");
check("Enter starts the game", s.mode === "play", "mode=" + s.mode);
check("wave 1 with rocks", s.wave === 1 && s.rocks >= 6, `wave=${s.wave} rocks=${s.rocks}`);
check("3 lives at start", s.lives === 3, `lives=${s.lives}`);

// WASD moves the ship.
const x0 = s.shipX;
await page.keyboard.down("KeyD");
await page.waitForTimeout(900);
await page.keyboard.up("KeyD");
s = await G();
check("WASD moves the ship", s.shipX > x0 + 80, `x ${x0} -> ${s.shipX}`);

// Aim at a rock ahead and fire: a bolt flies and the rock takes a hit.
await page.evaluate(() => {
  const w = window.__game.Game;
  const sh = w.state.ship;
  w.state.rocks.length = 0;
  w.spawnRock(false, sh.x + 220, sh.y, 0, 0);
});
s = await G();
const rocksBefore = s.rocks;
await page.mouse.move(s.shipX + 220, s.shipY);
await page.mouse.down();
await page.waitForTimeout(400);
const firing = await G();
await page.waitForTimeout(500);
await page.mouse.up();
s = await G();
check("holding fire shoots bolts", firing.bolts > 0, `bolts mid-hold=${firing.bolts}`);
check("a bolt shatters the small rock", s.rocks < rocksBefore || s.dust > 0, `rocks ${rocksBefore} -> ${s.rocks}, dust=${s.dust}`);
// Freeze danger for the scoring checks below: an idle ship must not lose a life here.
await page.evaluate(() => { window.__game.Game.state.ship.invuln = 999; });

// Pick up stardust: drop a mote on the ship and watch the score move.
const dustBefore = s.dustPoints;
const pickupsBefore = s.pickups;
await page.evaluate(() => {
  const w = window.__game.Game;
  const sh = w.state.ship;
  w.state.dust.push({ x: sh.x, y: sh.y, vx: 0, vy: 0, life: 14, gold: false, pulse: 0 });
});
await page.waitForTimeout(400);
s = await G();
check("picking up stardust pays 10 x multiplier", s.dustPoints >= dustBefore + 10 && s.pickups > pickupsBefore, `dust ${dustBefore} -> ${s.dustPoints}, pickups ${pickupsBefore} -> ${s.pickups}`);
check("combo counts the pickup", s.combo >= 1 && s.mult >= 1, `combo=${s.combo} mult=${s.mult}`);

// Chained pickups raise the multiplier: drop 5 more motes on the ship.
await page.evaluate(() => {
  const w = window.__game.Game;
  const sh = w.state.ship;
  for (let i = 0; i < 5; i++) {
    w.state.dust.push({ x: sh.x + i * 4, y: sh.y, vx: 0, vy: 0, life: 14, gold: false, pulse: 0 });
  }
});
await page.waitForTimeout(500);
s = await G();
check("chained pickups raise the combo multiplier", s.combo >= 5 && s.mult === 2, `combo=${s.combo} mult=${s.mult}`);

// The shatter cleared the last rock, so wave 1 already paid its bonus and wave 2
// should be starting: wait for it, then clear wave 2 and check its bonus lands.
async function waitWave(want, ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const cur = await G();
    if (cur.wave === want) return cur;
    await page.waitForTimeout(100);
  }
  return await G();
}
s = await waitWave(2);
check("wave 1 clear paid lives x 100 and wave 2 started", s.wave === 2 && s.wavePoints === 300 && s.rocks === 8,
  `wave=${s.wave} wavePoints=${s.wavePoints} rocks=${s.rocks}`);
const wavePointsBefore = s.wavePoints;
const livesNow = s.lives;
await page.evaluate(() => { window.__game.Game.state.rocks.length = 0; });
await page.waitForTimeout(600);
s = await G();
check("clearing a wave pays lives x 100", s.wavePoints === wavePointsBefore + livesNow * 100, `wavePoints ${wavePointsBefore} -> ${s.wavePoints}, lives=${livesNow}`);
s = await waitWave(3);
check("next wave starts with fresh rocks", s.wave === 3 && s.rocks === 10, `wave=${s.wave} rocks=${s.rocks}`);

// A rock hit costs a life and grants invulnerability.
const livesBefore = s.lives;
await page.evaluate(() => {
  const w = window.__game.Game;
  w.state.ship.invuln = 0;
  const sh = w.state.ship;
  w.spawnRock(false, sh.x, sh.y, 0, 0);
});
await page.waitForTimeout(400);
s = await G();
check("a rock hit costs one life", s.lives === livesBefore - 1, `lives ${livesBefore} -> ${s.lives}`);
check("hit grants 2s invulnerability", s.invuln > 0, `invuln=${s.invuln.toFixed(2)}`);

// The golden comet arrives, and shooting it down pays 500. Clear the rocks first so no
// rock eats the bolts on the way, re-centre the ship (it drifted right after the WASD
// test, and a comet parked 180 px past it would be off the field), and aim at the
// comet's placed position, re-read.
await page.evaluate(() => {
  const w = window.__game.Game;
  w.state.rocks.length = 0;
  w.state.ship.x = 640;
  w.state.ship.y = 360;
  w.state.ship.vx = 0;
  w.state.ship.vy = 0;
  w.state.cometTimer = 0.01;
});
await page.waitForTimeout(600);
s = await G();
check("the golden comet arrives", s.comet === true, `comet=${s.comet}`);
const cometBefore = s.cometPoints;
await page.evaluate(() => {
  const w = window.__game.Game;
  const sh = w.state.ship;
  const c = w.state.comet;
  c.hp = 1;
  c.x = sh.x + 180;
  c.y = sh.y;
  c.vx = 0;
  c.vy = 0;
});
s = await G();
const cometPos = await page.evaluate(() => {
  const c = window.__game.Game.state.comet;
  return { x: Math.round(c.x), y: Math.round(c.y) };
});
await page.mouse.move(cometPos.x, cometPos.y);
await page.mouse.down();
await page.waitForTimeout(1000);
await page.mouse.up();
s = await G();
check("shooting the comet pays +500", s.cometPoints === cometBefore + 500, `comet ${cometBefore} -> ${s.cometPoints}`);

// Pause and resume.
await page.keyboard.press("KeyP");
await page.waitForTimeout(200);
s = await G();
check("pause works", s.mode === "paused");
await page.keyboard.press("KeyP");
await page.waitForTimeout(200);
s = await G();
check("resume works", s.mode === "play");

// Death: one life left, one rock on the ship, game over with the printed score.
await page.evaluate(() => {
  const w = window.__game.Game;
  w.state.lives = 1;
  w.state.ship.invuln = 0;
  const sh = w.state.ship;
  w.spawnRock(false, sh.x, sh.y, 0, 0);
});
s = await waitMode("over", 8000);
check("last life lost ends the game", s.mode === "over", `mode=${s.mode}`);
check("game-over score equals dust + comet + wave", s.finalScore === s.dustPoints + s.cometPoints + s.wavePoints,
  `final=${s.finalScore} dust=${s.dustPoints} comet=${s.cometPoints} wave=${s.wavePoints}`);

// R restarts.
await page.keyboard.press("KeyR");
s = await waitMode("play", 5000);
check("R restarts after death", s.mode === "play" && s.lives === 3 && s.score === 0, `mode=${s.mode} lives=${s.lives} score=${s.score}`);

// Screenshots from the deterministic ?shot= staging pages.
async function shoot(query, name) {
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error") errors.push(`console[${name}]: ` + m.text()); });
  p.on("pageerror", (e) => errors.push(`pageerror[${name}]: ` + e.message));
  p.on("request", (r) => { if (!r.url().startsWith("file://")) errors.push(`external-request[${name}]: ` + r.url()); });
  await p.goto(BASE + query, { waitUntil: "load" });
  await p.waitForFunction(() => window.__shotReady === true, null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/${name}`, type: "jpeg", quality: 82 });
  await p.close();
  return true;
}
check("shot 1-cover taken", await shoot("?shot=cover&seed=1", "1-cover.jpg"));
check("shot 2-comet taken", await shoot("?shot=comet&seed=1", "2-comet.jpg"));
check("shot 3-storm taken", await shoot("?shot=storm&seed=1", "3-storm.jpg"));
check("shot 4-end taken", await shoot("?shot=end&seed=1", "4-end.jpg"));

check("zero console/page/request errors", errors.length === 0, errors.slice(0, 5).join(" | "));
await browser.close();

const failed = checks.filter((c) => !c.ok);
console.log(`\n==== ${checks.length - failed.length}/${checks.length} checks passed ====`);
if (failed.length) { console.log("FAILED:", failed.map((f) => f.name).join(", ")); process.exitCode = 1; }
