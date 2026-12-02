// The whole game state and its rules: the harvest ship, its bolts, the asteroids, the
// stardust, the golden comet, the waves and the score. One fixed step at a time; the
// renderer only paints what is here, and main.js only drives the screens around it.
import {
  BEST_KEY, BOLT, COMBO_MAX, COMBO_STEP, COMET, DUST, FIELD, LIVES, ROCK, SHIP, WAVE,
} from './config.js';

export function multFor(combo) {
  return Math.min(COMBO_MAX, 1 + Math.floor(combo / COMBO_STEP));
}

function wrap(value, max) {
  if (value < 0) return value + max;
  if (value >= max) return value - max;
  return value;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const state = {
    mode: 'title',
    time: 0,
    ship: { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, angle: -Math.PI / 2, fireCd: 0, invuln: 0, thrust: false },
    bolts: [],
    rocks: [],
    dust: [],
    particles: [],
    texts: [],
    comet: null,
    cometTimer: random.range(COMET.minGap, COMET.maxGap),
    wave: 1,
    waveTimer: WAVE.duration,
    waveBanner: 0,
    waveBannerText: '',
    wavePending: false,
    lives: LIVES,
    dustPoints: 0,
    cometPoints: 0,
    wavePoints: 0,
    pickups: 0,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    shake: 0,
    finalScore: 0,
    best: 0,
  };

  function score() {
    return state.dustPoints + state.cometPoints + state.wavePoints;
  }

  function makeRock(big, x, y, vx, vy) {
    const verts = [];
    const count = big ? 11 : 8;
    for (let i = 0; i < count; i++) verts.push(random.range(0.72, 1.12));
    return {
      x, y, vx, vy,
      radius: big ? random.range(ROCK.bigRadius - 6, ROCK.bigRadius + 8) : random.range(ROCK.smallRadius - 4, ROCK.smallRadius + 4),
      hp: big ? ROCK.bigHp : ROCK.smallHp,
      big,
      rot: random.angle(),
      vr: random.range(-0.9, 0.9),
      verts,
    };
  }

  function spawnRockAtEdge(big) {
    const side = random.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = -50; y = random.range(0, FIELD.height); }
    else if (side === 1) { x = FIELD.width + 50; y = random.range(0, FIELD.height); }
    else if (side === 2) { x = random.range(0, FIELD.width); y = -50; }
    else { x = random.range(0, FIELD.width); y = FIELD.height + 50; }
    const angle = Math.atan2(FIELD.height / 2 - y, FIELD.width / 2 - x) + random.range(-0.7, 0.7);
    const speed = random.range(ROCK.speedBase, ROCK.speedBase + 30) + (state.wave - 1) * ROCK.speedPerWave;
    return makeRock(big, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed);
  }

  function startWave(n) {
    state.wave = n;
    state.waveTimer = WAVE.duration;
    state.rocks.length = 0;
    const total = WAVE.baseRocks + WAVE.rocksPerWave * n;
    const bigCount = Math.min(total, Math.max(0, n - 1));
    for (let i = 0; i < total; i++) state.rocks.push(spawnRockAtEdge(i < bigCount));
    state.waveBanner = WAVE.bannerTime;
    state.waveBannerText = `WAVE ${n}`;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = random.angle();
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: random.range(0.35, 0.8), max: 0.8,
        size: random.range(1.5, 3.5), color, spark: random.next() < 0.5,
      });
    }
  }

  function addText(x, y, text, color) {
    state.texts.push({ x, y, text, life: 1.2, color });
  }

  function spawnDust(x, y, count, gold) {
    for (let i = 0; i < count; i++) {
      const a = random.angle();
      const v = random.range(20, 90);
      state.dust.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: DUST.life, gold: !!gold,
        pulse: random.range(0, Math.PI * 2),
      });
    }
  }

  function shatter(rock, index) {
    state.rocks.splice(index, 1);
    burst(rock.x, rock.y, rock.big ? '#c9b8ff' : '#8d7fb8', rock.big ? 22 : 12, rock.big ? 260 : 200);
    if (rock.big) {
      for (let i = 0; i < 2; i++) {
        const a = random.angle();
        const speed = random.range(60, 130);
        state.rocks.push(makeRock(false, rock.x, rock.y, Math.cos(a) * speed + rock.vx * 0.5, Math.sin(a) * speed + rock.vy * 0.5));
      }
      spawnDust(rock.x, rock.y, ROCK.dustFromBig, false);
    } else {
      spawnDust(rock.x, rock.y, ROCK.dustFromSmall, false);
    }
  }

  function collectDust(mote, index) {
    state.dust.splice(index, 1);
    state.combo += 1;
    state.comboTimer = DUST.comboWindow;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    const mult = multFor(state.combo);
    const value = DUST.value * mult * (mote.gold ? 5 : 1);
    state.dustPoints += value;
    state.pickups += 1;
    addText(mote.x, mote.y - 10, `+${value}`, mote.gold ? '#ffd94d' : '#7dfcd6');
    burst(mote.x, mote.y, mote.gold ? '#ffd94d' : '#7dfcd6', 5, 120);
  }

  function damageShip(rockIndex) {
    const rock = state.rocks[rockIndex];
    shatter(rock, rockIndex);
    state.lives -= 1;
    state.ship.invuln = SHIP.invulnerable;
    state.shake = 14;
    state.combo = 0;
    state.comboTimer = 0;
    burst(state.ship.x, state.ship.y, '#ff4d6d', 26, 300);
    // Shove the field clear of the ship so the next hit is the player's own fault.
    for (const r of state.rocks) {
      const dx = r.x - state.ship.x;
      const dy = r.y - state.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 160) {
        r.vx += (dx / d) * 160;
        r.vy += (dy / d) * 160;
      }
    }
    if (state.lives <= 0) {
      state.lives = 0;
      state.finalScore = score();
      state.mode = 'over';
      return 'over';
    }
    return 'hit';
  }

  function spawnComet() {
    const fromLeft = random.next() < 0.5;
    const y = random.range(90, FIELD.height - 90);
    state.comet = {
      x: fromLeft ? -40 : FIELD.width + 40,
      y,
      vx: (fromLeft ? 1 : -1) * COMET.speed,
      vy: random.range(-40, 40),
      hp: COMET.hp,
      life: 12,
    };
  }

  function reset() {
    state.ship.x = FIELD.width / 2;
    state.ship.y = FIELD.height / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -Math.PI / 2;
    state.ship.fireCd = 0;
    state.ship.invuln = 0;
    state.bolts.length = 0;
    state.dust.length = 0;
    state.particles.length = 0;
    state.texts.length = 0;
    state.comet = null;
    state.cometTimer = random.range(COMET.minGap, COMET.maxGap);
    state.lives = LIVES;
    state.dustPoints = 0;
    state.cometPoints = 0;
    state.wavePoints = 0;
    state.pickups = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.maxCombo = 0;
    state.shake = 0;
    state.finalScore = 0;
    state.wavePending = false;
    startWave(1);
  }

  function update(dt, input) {
    const events = [];
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.waveBanner > 0) state.waveBanner -= dt;

    // --- ship ---
    const ship = state.ship;
    const axes = input.axes();
    ship.thrust = axes.x !== 0 || axes.y !== 0;
    if (ship.thrust) {
      const len = Math.hypot(axes.x, axes.y) || 1;
      ship.vx += (axes.x / len) * SHIP.accel * dt;
      ship.vy += (axes.y / len) * SHIP.accel * dt;
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = wrap(ship.x + ship.vx * dt, FIELD.width);
    ship.y = wrap(ship.y + ship.vy * dt, FIELD.height);
    // Turn the nose toward the mouse, shortest way round.
    const aim = input.aim();
    const want = Math.atan2(aim.y - ship.y, aim.x - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
    ship.angle += turn;
    if (ship.fireCd > 0) ship.fireCd -= dt;
    if (ship.invuln > 0) ship.invuln -= dt;
    if (input.firing() && ship.fireCd <= 0) {
      ship.fireCd = SHIP.fireInterval;
      const nx = ship.x + Math.cos(ship.angle) * 22;
      const ny = ship.y + Math.sin(ship.angle) * 22;
      state.bolts.push({
        x: nx, y: ny,
        vx: Math.cos(ship.angle) * BOLT.speed + ship.vx * 0.4,
        vy: Math.sin(ship.angle) * BOLT.speed + ship.vy * 0.4,
        life: BOLT.life,
      });
      events.push('shoot');
    }

    // --- bolts ---
    for (let i = state.bolts.length - 1; i >= 0; i--) {
      const b = state.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        state.bolts.splice(i, 1);
      }
    }

    // --- rocks drift and spin ---
    for (const r of state.rocks) {
      r.x = wrap(r.x + r.vx * dt, FIELD.width);
      r.y = wrap(r.y + r.vy * dt, FIELD.height);
      r.rot += r.vr * dt;
    }

    // --- bolts vs rocks ---
    for (let i = state.bolts.length - 1; i >= 0; i--) {
      const b = state.bolts[i];
      let consumed = false;
      for (let j = state.rocks.length - 1; j >= 0; j--) {
        const r = state.rocks[j];
        if (dist2(b.x, b.y, r.x, r.y) < (r.radius + BOLT.radius) * (r.radius + BOLT.radius)) {
          state.bolts.splice(i, 1);
          consumed = true;
          r.hp -= 1;
          burst(b.x, b.y, '#ffe066', 4, 140);
          if (r.hp <= 0) {
            const wasBig = r.big;
            shatter(r, j);
            events.push(wasBig ? 'shatter-big' : 'shatter-small');
          }
          break;
        }
      }
      if (consumed) continue;
      // Bolts vs the comet.
      const c = state.comet;
      if (c && dist2(b.x, b.y, c.x, c.y) < (COMET.radius + BOLT.radius) * (COMET.radius + BOLT.radius)) {
        state.bolts.splice(i, 1);
        c.hp -= 1;
        burst(b.x, b.y, '#ffcf3d', 6, 180);
        if (c.hp <= 0) {
          state.cometPoints += COMET.bonus;
          addText(c.x, c.y, `COMET +${COMET.bonus}`, '#ffcf3d');
          burst(c.x, c.y, '#ffcf3d', 40, 340);
          spawnDust(c.x, c.y, 8, true);
          state.comet = null;
          events.push('comet');
        }
      }
    }

    // --- comet ---
    if (state.comet) {
      const c = state.comet;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0 || c.x < -80 || c.x > FIELD.width + 80) state.comet = null;
    } else {
      state.cometTimer -= dt;
      if (state.cometTimer <= 0) {
        spawnComet();
        state.cometTimer = random.range(COMET.minGap, COMET.maxGap);
      }
    }

    // --- stardust drift, magnet, collect ---
    for (let i = state.dust.length - 1; i >= 0; i--) {
      const d = state.dust[i];
      d.life -= dt;
      d.pulse += dt * 5;
      const dx = ship.x - d.x;
      const dy = ship.y - d.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < DUST.magnet * DUST.magnet) {
        const dist = Math.sqrt(d2) || 1;
        const pull = 900 * (1 - dist / DUST.magnet) + 200;
        d.vx += (dx / dist) * pull * dt;
        d.vy += (dy / dist) * pull * dt;
      }
      d.vx *= Math.exp(-0.8 * dt);
      d.vy *= Math.exp(-0.8 * dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.life <= 0) {
        state.dust.splice(i, 1);
        continue;
      }
      if (d2 < DUST.collect * DUST.collect) {
        collectDust(d, i);
        events.push('pickup');
      }
    }

    // --- combo clock ---
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    // --- rocks vs ship ---
    if (ship.invuln <= 0) {
      for (let j = state.rocks.length - 1; j >= 0; j--) {
        const r = state.rocks[j];
        const rr = r.radius + SHIP.radius - 4;
        if (dist2(ship.x, ship.y, r.x, r.y) < rr * rr) {
          const result = damageShip(j);
          events.push(result);
          if (result === 'over') return events;
          break;
        }
      }
    }

    // --- particles and floating texts ---
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-1.5 * dt);
      p.vy *= Math.exp(-1.5 * dt);
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.texts.length - 1; i >= 0; i--) {
      const t = state.texts[i];
      t.life -= dt;
      t.y -= 28 * dt;
      if (t.life <= 0) state.texts.splice(i, 1);
    }

    // --- wave clock ---
    state.waveTimer -= dt;
    if (state.rocks.length === 0 && !state.wavePending) {
      state.wavePending = true;
      const bonus = state.lives * WAVE.bonusPerLife;
      state.wavePoints += bonus;
      addText(FIELD.width / 2, 200, `WAVE BONUS +${bonus}`, '#ffd94d');
      state.waveBanner = WAVE.bannerTime;
      state.waveBannerText = `WAVE ${state.wave} CLEAR`;
      events.push('wave');
    }
    if (state.wavePending && state.waveBanner <= 0) {
      state.wavePending = false;
      startWave(state.wave + 1);
    }
    if (state.waveTimer <= 0 && !state.wavePending) {
      state.wavePending = true;
      for (const r of state.rocks) burst(r.x, r.y, '#8d7fb8', 6, 160);
      state.rocks.length = 0;
      state.waveBanner = WAVE.bannerTime;
      state.waveBannerText = 'TIME UP';
    }
    return events;
  }

  // --- staging helpers: screenshots set these fields directly, never through play ---
  function setBreakdown(dustPoints, cometPoints, wavePoints, pickups, maxCombo, wave, lives) {
    state.dustPoints = dustPoints;
    state.cometPoints = cometPoints;
    state.wavePoints = wavePoints;
    state.pickups = pickups;
    state.maxCombo = maxCombo;
    state.combo = maxCombo;
    state.comboTimer = DUST.comboWindow;
    state.wave = wave;
    state.lives = lives;
    state.finalScore = dustPoints + cometPoints + wavePoints;
  }

  return {
    state,
    score,
    reset,
    startWave,
    update,
    mult() {
      return multFor(state.combo);
    },
    setBreakdown,
    spawnRock(big, x, y, vx, vy) {
      state.rocks.push(makeRock(big, x, y, vx, vy));
    },
    spawnDustAt(x, y, count, gold) {
      spawnDust(x, y, count, gold);
    },
    spawnCometAt(x, y, vx) {
      state.comet = { x, y, vx, vy: 0, hp: COMET.hp, life: 12 };
    },
    burstAt(x, y, color, count, speed) {
      burst(x, y, color, count, speed);
    },
    readBest() {
      try {
        return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
      } catch {
        return 0;
      }
    },
    saveBest(value) {
      try {
        window.localStorage.setItem(BEST_KEY, String(value));
      } catch {
        // Storage can be off: the best score then lasts this visit only.
      }
    },
  };
}
