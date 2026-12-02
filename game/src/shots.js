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
    // Late-run highlight: big score, maxed combo, the golden comet crossing
    // upper-right as the second focal point, the ship mid-field harvesting.
    // Numbers are coherent: 9000 + 500 + 600 = 10,100; 36 chained = x8.
    world.setBreakdown(9000, 500, 600, 96, 36, 8, 3);
    s.waveTimer = 32;
    s.ship.x = 600;
    s.ship.y = 440;
    s.ship.angle = -0.7;
    s.ship.thrust = true;
    world.spawnCometAt(980, 200, -120);
    ringRocks(world, 12, 640, 440, 300, 3);
    world.spawnRock(true, 180, 180, 20, 12);
    world.spawnRock(false, 1120, 480, -18, 10);
    scatterDust(world, 26, 640, 420, 340, false);
    world.spawnDustAt(900, 260, 4, true);
    world.spawnDustAt(720, 350, 3, true);
    world.burstAt(820, 300, '#c9b8ff', 18, 240);
    world.burstAt(430, 520, '#ff7ad9', 12, 200);
    for (let i = 0; i < 3; i++) {
      s.bolts.push({ x: 660 + i * 30, y: 400 - i * 24, vx: 560, vy: -260, life: 0.7 });
    }
    s.mode = 'play';
    return { screen: 'play', best: BEST_SHOT };
  }

  if (name === 'comet') {
    // The kill frame, exactly as real play produces it: the comet is gone,
    // its gold burst is still expanding, COMET +500 is on screen, gold dust
    // spills out, and the ship is still firing into the burst.
    // Numbers are coherent: 7600 + 500 + 600 = 8,700; 36 chained = x8.
    world.setBreakdown(7600, 500, 600, 88, 36, 6, 3);
    s.waveTimer = 28;
    s.ship.x = 470;
    s.ship.y = 520;
    s.ship.angle = -0.65;
    s.ship.thrust = true;
    world.burstAt(760, 300, '#ffcf3d', 40, 340);
    s.texts.push({ x: 760, y: 238, text: 'COMET +500', life: 1.2, color: '#ffcf3d' });
    world.spawnDustAt(760, 300, 8, true);
    for (let i = 0; i < 2; i++) {
      s.bolts.push({ x: 600 + i * 34, y: 420 - i * 26, vx: 528, vy: -396, life: 0.7 });
    }
    ringRocks(world, 5, 640, 360, 360, 2);
    scatterDust(world, 14, 640, 360, 320, false);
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
