// Everything the player sees: the nebula and starfield, the neon ship, the rocks, the
// stardust, the comet, the particles, the HUD and the three screens. It paints what the
// world holds and never changes a rule.
import { COMET, DUST, FIELD, PALETTE, FONT, WAVE } from './config.js';
import { createRandom } from './random.js';
import { multFor } from './world.js';

function fmt(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(seed);

  // The nebula is painted once, offscreen, from the seed: three soft clouds.
  const nebula = document.createElement('canvas');
  nebula.width = FIELD.width;
  nebula.height = FIELD.height;
  const nctx = nebula.getContext('2d');
  const clouds = [
    { x: 240, y: 150, r: 340, color: PALETTE.nebulaA },
    { x: 1050, y: 560, r: 380, color: PALETTE.nebulaB },
    { x: 980, y: 120, r: 300, color: PALETTE.nebulaC },
    { x: 180, y: 600, r: 260, color: PALETTE.nebulaB },
  ];
  for (const c of clouds) {
    const g = nctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
    g.addColorStop(0, c.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
  }

  // Three star layers for parallax depth; the far layer twinkles.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [90, 60, 36][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng.range(0, FIELD.width),
        y: rng.range(0, FIELD.height),
        r: [1, 1.5, 2.2][layer],
        a: rng.range(0.35, 0.9),
        tw: rng.range(0, Math.PI * 2),
        layer,
      });
    }
  }

  function drawShipShape(x, y, angle, scale, color, core) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRockShape(r) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rot);
    ctx.beginPath();
    const n = r.verts.length;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = r.radius * r.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = r.big ? '#241d3d' : '#1a1430';
    ctx.fill();
    ctx.strokeStyle = PALETTE.rockRim;
    ctx.lineWidth = r.big ? 2.5 : 2;
    ctx.shadowColor = PALETTE.rockRim;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // A crack shows how many hits a big rock has left.
    if (r.big && r.hp < 3) {
      ctx.strokeStyle = '#ff8fb0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-r.radius * 0.4, -r.radius * 0.3);
      ctx.lineTo(0, 0);
      ctx.lineTo(r.radius * 0.4, r.radius * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud(s, score, best) {
    const mult = multFor(s.combo);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // Score, top centre.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('S C O R E', FIELD.width / 2, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.shadowColor = '#4de8ff';
    ctx.shadowBlur = 12;
    ctx.fillText(fmt(score), FIELD.width / 2, 60);
    ctx.shadowBlur = 0;
    // Wave, under the score, with its timer bar.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(`WAVE ${s.wave}`, FIELD.width / 2, 86);
    ctx.fillStyle = '#1c2447';
    ctx.fillRect(FIELD.width / 2 - 60, 94, 120, 4);
    ctx.fillStyle = s.waveTimer < 10 ? PALETTE.danger : '#4de8ff';
    ctx.fillRect(FIELD.width / 2 - 60, 94, 120 * Math.max(0, s.waveTimer / WAVE.duration), 4);

    // Lives, top left, as little ships.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('L I V E S', 24, 26);
    for (let i = 0; i < s.lives; i++) {
      drawShipShape(36 + i * 32, 46, -Math.PI / 2, 0.85, PALETTE.ship, PALETTE.shipCore);
    }
    for (let i = s.lives; i < 3; i++) {
      ctx.save();
      ctx.translate(36 + i * 32, 46);
      ctx.strokeStyle = '#3a4066';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-10, -9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, 9);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Combo, top right, with its countdown bar.
    ctx.textAlign = 'right';
    ctx.fillStyle = mult > 1 ? '#ffd94d' : PALETTE.muted;
    ctx.font = `800 30px ${FONT}`;
    ctx.shadowColor = mult > 1 ? '#ffd94d' : 'transparent';
    ctx.shadowBlur = mult > 1 ? 12 : 0;
    ctx.fillText(mult > 1 ? `x${mult}` : 'x1', FIELD.width - 24, 56);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('C O M B O', FIELD.width - 24, 26);
    if (s.combo > 0) {
      ctx.fillStyle = '#1c2447';
      ctx.fillRect(FIELD.width - 144, 66, 120, 4);
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(FIELD.width - 144, 66, 120 * Math.max(0, s.comboTimer / DUST.comboWindow), 4);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText(`${s.combo} chained`, FIELD.width - 24, 86);
    }

    // Best, under the combo.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`BEST ${fmt(best)}`, FIELD.width - 24, 106);

    // Controls, bottom left, quiet.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(147,160,196,0.75)';
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText('WASD move  ·  mouse aim  ·  hold click / Space to fire  ·  P pause  ·  M mute', 24, FIELD.height - 18);
  }

  function drawBanner(s) {
    if (s.waveBanner <= 0) return;
    const alpha = Math.min(1, s.waveBanner / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = `800 44px ${FONT}`;
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 22;
    ctx.fillText(s.waveBannerText, FIELD.width / 2, 320);
    ctx.restore();
  }

  function drawTitle(s, best) {
    ctx.fillStyle = 'rgba(4,6,16,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4de8ff';
    ctx.font = `800 84px ${FONT}`;
    ctx.shadowColor = '#4de8ff';
    ctx.shadowBlur = 30;
    ctx.fillText('VOID HARVEST', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `500 22px ${FONT}`;
    ctx.fillText('Harvest the stardust. Dodge the rocks. Chase the comet.', FIELD.width / 2, 296);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('WASD / arrows to fly  ·  mouse to aim  ·  hold click or Space to fire', FIELD.width / 2, 360);
    ctx.fillText('Shatter rocks to spill stardust  ·  chain pickups for up to x8  ·  3 lives, 45-second waves', FIELD.width / 2, 388);
    ctx.fillText('Golden comet: +500  ·  clearing a wave: +100 per life left', FIELD.width / 2, 416);
    ctx.fillStyle = '#ffd94d';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('Press ENTER to launch', FIELD.width / 2, 478);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `500 16px ${FONT}`;
      ctx.fillText(`Best score: ${fmt(best)}`, FIELD.width / 2, 516);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4,6,16,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 56px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText('Press P or Esc to keep flying', FIELD.width / 2, 372);
  }

  function drawOver(s, best) {
    ctx.fillStyle = 'rgba(4,6,16,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4d6d';
    ctx.font = `800 72px ${FONT}`;
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 26;
    ctx.fillText('GAME OVER', FIELD.width / 2, 170);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText('F I N A L   S C O R E', FIELD.width / 2, 214);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.shadowColor = '#4de8ff';
    ctx.shadowBlur = 18;
    ctx.fillText(fmt(s.finalScore), FIELD.width / 2, 282);
    ctx.shadowBlur = 0;

    // The score, shown as its sum, so the numbers always add up.
    const rows = [
      [`Stardust  ·  ${fmt(s.pickups)} picked`, fmt(s.dustPoints)],
      ['Golden comet bonus', fmt(s.cometPoints)],
      [`Wave bonuses  ·  ${fmt(s.wave - 1)} waves cleared`, fmt(s.wavePoints)],
    ];
    ctx.font = `500 18px ${FONT}`;
    let y = 336;
    for (const [label, value] of rows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, FIELD.width / 2 - 260, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(value, FIELD.width / 2 + 260, y);
      y += 34;
    }
    ctx.strokeStyle = '#2a3358';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(FIELD.width / 2 - 260, y - 8);
    ctx.lineTo(FIELD.width / 2 + 260, y - 8);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('Total', FIELD.width / 2 - 260, y + 22);
    ctx.textAlign = 'right';
    ctx.fillText(fmt(s.finalScore), FIELD.width / 2 + 260, y + 22);

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText(`Reached wave ${s.wave}  ·  best combo x${multFor(s.maxCombo)}  ·  best score ${fmt(Math.max(best, s.finalScore))}`, FIELD.width / 2, y + 66);
    ctx.fillStyle = '#ffd94d';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('Press R to fly again', FIELD.width / 2, y + 108);
  }

  function draw(s, screen, best, aim) {
    ctx.save();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (s.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
    }
    ctx.drawImage(nebula, 0, 0);
    // Stars, with a whisper of parallax from the ship.
    const px = (s.ship.x - FIELD.width / 2) * 0.01;
    const py = (s.ship.y - FIELD.height / 2) * 0.01;
    for (const st of stars) {
      const tw = 0.75 + 0.25 * Math.sin(s.time * 2 + st.tw);
      ctx.globalAlpha = st.a * tw;
      ctx.fillStyle = st.layer === 2 ? '#cfe6ff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(st.x - px * st.layer, st.y - py * st.layer, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Stardust.
    for (const d of s.dust) {
      const blink = d.life < 3 ? (Math.sin(s.time * 10) > 0 ? 1 : 0.35) : 1;
      const pulse = 1 + 0.25 * Math.sin(d.pulse);
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.translate(d.x, d.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = d.gold ? PALETTE.dustGold : PALETTE.dust;
      ctx.shadowColor = d.gold ? PALETTE.dustGold : PALETTE.dust;
      ctx.shadowBlur = 10;
      const r = (d.gold ? 5 : 3.5) * pulse;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // The golden comet, with its tail.
    if (s.comet) {
      const c = s.comet;
      const tail = 90;
      const tx = c.x - Math.sign(c.vx) * tail;
      const grad = ctx.createLinearGradient(c.x, c.y, tx, c.y);
      grad.addColorStop(0, 'rgba(255,207,61,0.9)');
      grad.addColorStop(1, 'rgba(255,157,0,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(tx, c.y - c.vy * 0.25);
      ctx.stroke();
      ctx.fillStyle = PALETTE.comet;
      ctx.shadowColor = PALETTE.comet;
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(c.x, c.y, COMET.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(c.x - 4, c.y - 4, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rocks.
    for (const r of s.rocks) drawRockShape(r);

    // Bolts.
    ctx.strokeStyle = PALETTE.bolt;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.shadowColor = PALETTE.bolt;
    ctx.shadowBlur = 8;
    for (const b of s.bolts) {
      const len = Math.hypot(b.vx, b.vy) || 1;
      ctx.beginPath();
      ctx.moveTo(b.x - (b.vx / len) * 10, b.y - (b.vy / len) * 10);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // The ship, blinking while invulnerable, with a thrust flame.
    if (screen !== 'over') {
      const ship = s.ship;
      if (ship.invuln <= 0 || Math.sin(s.time * 24) > -0.2) {
        if (ship.thrust) {
          ctx.save();
          ctx.translate(ship.x, ship.y);
          ctx.rotate(ship.angle);
          ctx.fillStyle = '#ff9d00';
          ctx.shadowColor = '#ff9d00';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(-12, -5);
          ctx.lineTo(-12 - 14 - Math.random() * 8, 0);
          ctx.lineTo(-12, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        drawShipShape(ship.x, ship.y, ship.angle, 1, PALETTE.ship, PALETTE.shipCore);
      }
      // Aim reticle, so the mouse is visible in play.
      if (screen === 'play' && aim) {
        ctx.strokeStyle = 'rgba(238,244,255,0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(aim.x, aim.y, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(aim.x - 13, aim.y);
        ctx.lineTo(aim.x - 5, aim.y);
        ctx.moveTo(aim.x + 5, aim.y);
        ctx.lineTo(aim.x + 13, aim.y);
        ctx.moveTo(aim.x, aim.y - 13);
        ctx.lineTo(aim.x, aim.y - 5);
        ctx.moveTo(aim.x, aim.y + 5);
        ctx.lineTo(aim.x, aim.y + 13);
        ctx.stroke();
      }
    }

    // Particles.
    for (const p of s.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.spark) {
        ctx.fillRect(p.x - p.size, p.y - 0.75, p.size * 2, 1.5);
        ctx.fillRect(p.x - 0.75, p.y - p.size, 1.5, p.size * 2);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Floating score texts.
    ctx.textAlign = 'center';
    for (const t of s.texts) {
      ctx.globalAlpha = Math.min(1, t.life);
      ctx.fillStyle = t.color;
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    // One life left: a pulsing red frame, so the danger reads at a glance.
    if (screen === 'play' && s.lives === 1) {
      const pulse = 0.35 + 0.2 * Math.sin(s.time * 6);
      ctx.strokeStyle = `rgba(255,77,109,${pulse})`;
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, FIELD.width - 8, FIELD.height - 8);
      ctx.fillStyle = `rgba(255,77,109,${pulse})`;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('LAST LIFE', FIELD.width / 2, FIELD.height - 34);
    }

    if (screen === 'play' || screen === 'paused') drawHud(s, s.dustPoints + s.cometPoints + s.wavePoints, best);
    drawBanner(s);
    if (screen === 'title') drawTitle(s, best);
    if (screen === 'paused') drawPaused();
    if (screen === 'over') drawOver(s, best);
    ctx.restore();
  }

  return { draw, fmt };
}
