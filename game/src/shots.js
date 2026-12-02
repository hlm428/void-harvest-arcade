// Deterministic staged scenes for the screenshots: each one builds a moment of the game
// from its own code (never a still image) and hands the screen back to main.js, which
// paints it twice and raises window.__shotReady.
import { FIELD } from './config.js';

const BEST_SHOT = 12800;

function scatterDust(world, count, cx, cy, spread, gold) {
  for (let i = 0; i < count; i++) {
    const x = cx + (Math.random() - 0.5) * spread * 2;
    const y = cy + (Math.random() - 0.5) * spread * 1.4;
    world.spawnDustAt(Math.max(30, Math.min(FIELD.width - 30, x)), Math.max(110, Math.min(FIELD.height - 40, y)), 1, gold && i % 4 === 0);
  }
}

function ringRocks(world, count, cx, cy, radius, bigEvery) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius * 0.7;
    world.spawnRock(i % bigEvery === 0, x, y, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40);
  }
}

export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  s.rocks.length = 0;
  s.dust.length = 0;
  s.bolts.length = 0;
  s.particles.length = 0;
  s.texts.length = 0;
  s.comet = null;
  s.waveBanner = 0;
  s.wavePending = false;

  if (name === 'cover') {
    // Mid-combat, wave 3: the ship firing, rocks closing in, stardust everywhere.
    world.setBreakdown(1840, 500, 200, 46, 12, 3, 3);
    s.waveTimer = 32;
    s.ship.x = 640;
    s.ship.y = 400;
    s.ship.angle = -0.6;
    s.ship.thrust = true;
    ringRocks(world, 7, 640, 380, 300, 3);
    world.spawnRock(true, 220, 180, 20, 12);
    world.spawnRock(false, 1060, 200, -18, 10);
    scatterDust(world, 26, 640, 380, 340, false);
    world.spawnDustAt(760, 300, 4, true);
    world.burstAt(820, 300, '#c9b8ff', 18, 240);
    world.burstAt(430, 520, '#ff7ad9', 12, 200);
    for (let i = 0; i < 3; i++) {
      s.bolts.push({ x: 700 + i * 26, y: 380 - i * 14, vx: 560, vy: -260, life: 0.7 });
    }
    s.mode = 'play';
    return { screen: 'play', best: BEST_SHOT };
  }

  if (name === 'comet') {
    // The golden comet crossing a rich stardust field, combo maxed at x8.
    world.setBreakdown(3120, 500, 100, 74, 36, 2, 3);
    s.waveTimer = 28;
    s.ship.x = 300;
    s.ship.y = 560;
    s.ship.angle = -0.9;
    s.ship.thrust = true;
    world.spawnCometAt(700, 250, 300);
    scatterDust(world, 30, 700, 300, 380, true);
    ringRocks(world, 4, 640, 360, 380, 2);
    s.mode = 'play';
    return { screen: 'play', best: BEST_SHOT };
  }

  if (name === 'storm') {
    // Wave 7, one life left: the rock rain, the red frame, the timer nearly gone.
    world.setBreakdown(5480, 1000, 600, 96, 18, 7, 1);
    s.waveTimer = 8;
    s.ship.x = 640;
    s.ship.y = 600;
    s.ship.angle = -Math.PI / 2;
    s.ship.invuln = 1.2;
    ringRocks(world, 12, 640, 420, 320, 4);
    world.spawnRock(true, 180, 150, 30, 20);
    world.spawnRock(true, 1100, 140, -25, 18);
    scatterDust(world, 10, 640, 420, 300, false);
    world.burstAt(500, 300, '#ff4d6d', 14, 220);
    s.mode = 'play';
    return { screen: 'play', best: BEST_SHOT };
  }

  if (name === 'end') {
    // The game-over panel with its printed score breakdown.
    world.setBreakdown(6420, 1000, 200, 87, 41, 8, 0);
    s.mode = 'over';
    return { screen: 'over', best: BEST_SHOT };
  }

  // Unknown shot: the title screen.
  s.mode = 'title';
  return { screen: 'title', best: BEST_SHOT };
}
