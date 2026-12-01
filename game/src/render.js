// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. A neon
// night sky over a lit skyline, a glowing ship, spinning stars and burning meteors, particles
// and floating score notes, a HUD with score, wave and hearts, and panels for the screens.
// Text that holds a number is rebuilt only when the number changes, so a frame allocates nothing.

import { BANNER, COMBO, FIELD, FONT, LIVES, PALETTE, POWERUP } from './config.js';
import { KIND_COIN, KIND_POWERUP, POWER_DOUBLE, POWER_MAGNET, POWER_SHIELD, POWER_SLOW } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 134, line: 34, bottom: 70 };
const HEART_SIZE = 15;

/** A tiny seeded generator for the scenery, so the backdrop is the same every visit. */
function sceneryRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

  // The night sky: two layers of stars and a lit skyline, laid out once from a fixed seed.
  const sky = sceneryRandom(20261201);
  const stars = [];
  for (let index = 0; index < 110; index += 1) {
    stars.push({
      x: sky() * FIELD.width,
      y: sky() * FIELD.groundY,
      r: 0.6 + sky() * 1.6,
      phase: sky() * Math.PI * 2,
      layer: sky() < 0.5 ? 0 : 1,
    });
  }
  const buildings = [];
  let bx = -10;
  while (bx < FIELD.width + 10) {
    const width = 44 + sky() * 36;
    const height = 50 + sky() * 110;
    const windows = [];
    const cols = Math.floor(width / 14);
    const rows = Math.floor(height / 18);
    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows; r += 1) {
        if (sky() < 0.28) windows.push({ x: 6 + c * 14, y: 10 + r * 18, warm: sky() < 0.5 });
      }
    }
    buildings.push({ x: bx, width, height, windows });
    bx += width + 4 + sky() * 10;
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, weight) {
    const key = `${weight}|${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight || 400);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawHeart(x, y, size, filled) {
    context.beginPath();
    context.moveTo(x, y + size * 0.32);
    context.bezierCurveTo(x, y, x - size * 0.55, y - size * 0.1, x - size * 0.55, y + size * 0.28);
    context.bezierCurveTo(x - size * 0.55, y + size * 0.62, x - size * 0.2, y + size * 0.85, x, y + size);
    context.bezierCurveTo(x + size * 0.2, y + size * 0.85, x + size * 0.55, y + size * 0.62, x + size * 0.55, y + size * 0.28);
    context.bezierCurveTo(x + size * 0.55, y - size * 0.1, x, y, x, y + size * 0.32);
    context.closePath();
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.fill();
  }

  function drawStar(cx, cy, outer, inner, rotation, color) {
    context.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const radius = point % 2 === 0 ? outer : inner;
      const angle = rotation + (point * Math.PI) / 4;
      const px = cx + Math.cos(angle) * radius;
      const py = cy + Math.sin(angle) * radius;
      if (point === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }

  function drawField(state, time) {
    const skyGrad = context.createLinearGradient(0, 0, 0, FIELD.height);
    skyGrad.addColorStop(0, PALETTE.skyTop);
    skyGrad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = skyGrad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    for (let index = 0; index < stars.length; index += 1) {
      const star = stars[index];
      const drift = star.layer === 0 ? time * 2 : time * 6;
      const x = (star.x + drift) % FIELD.width;
      context.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 1.7 + star.phase));
      context.fillStyle = '#e0f2fe';
      context.beginPath();
      context.arc(x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    context.fillStyle = PALETTE.skyline;
    for (let index = 0; index < buildings.length; index += 1) {
      const b = buildings[index];
      context.fillRect(b.x, FIELD.groundY - b.height, b.width, b.height);
      for (let w = 0; w < b.windows.length; w += 1) {
        const win = b.windows[w];
        context.fillStyle = win.warm ? 'rgba(251, 191, 36, 0.55)' : 'rgba(34, 211, 238, 0.5)';
        context.fillRect(b.x + win.x, FIELD.groundY - b.height + win.y, 5, 7);
      }
      context.fillStyle = PALETTE.skyline;
    }

    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.strokeStyle = PALETTE.horizon;
    context.lineWidth = 2;
    context.shadowColor = PALETTE.horizon;
    context.shadowBlur = 12;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.lineTo(FIELD.width, FIELD.groundY);
    context.stroke();
    context.shadowBlur = 0;
    context.strokeStyle = 'rgba(34, 211, 238, 0.18)';
    context.lineWidth = 1;
    for (let gx = 80; gx < FIELD.width; gx += 80) {
      context.beginPath();
      context.moveTo(gx, FIELD.groundY);
      context.lineTo(gx - 40, FIELD.height);
      context.stroke();
      context.beginPath();
      context.moveTo(gx, FIELD.groundY);
      context.lineTo(gx + 40, FIELD.height);
      context.stroke();
    }

    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2;
      if (item.kind === KIND_COIN) {
        const pulse = 1 + 0.12 * Math.sin(time * 6 + item.angle);
        context.save();
        context.shadowColor = PALETTE.coin;
        context.shadowBlur = 14;
        drawStar(cx, cy, (item.width / 2) * pulse, (item.width / 2) * 0.42 * pulse, item.angle, PALETTE.coin);
        context.restore();
        context.fillStyle = PALETTE.coinCore;
        context.beginPath();
        context.arc(cx, cy, 3.5, 0, Math.PI * 2);
        context.fill();
      } else if (item.kind === KIND_POWERUP) {
        const bob = Math.sin(time * 3 + item.x * 0.05) * 2;
        const color = item.sub === POWER_SHIELD ? PALETTE.shield
          : item.sub === POWER_SLOW ? PALETTE.slow
          : item.sub === POWER_MAGNET ? PALETTE.magnet : PALETTE.double;
        context.save();
        context.shadowColor = color;
        context.shadowBlur = 16;
        const grad = context.createRadialGradient(cx - 4, cy - 5 + bob, 2, cx, cy + bob, 17);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, color);
        grad.addColorStop(1, 'rgba(0,0,0,0.35)');
        context.fillStyle = grad;
        context.beginPath();
        context.arc(cx, cy + bob, 15, 0, Math.PI * 2);
        context.fill();
        context.restore();
        context.strokeStyle = '#ffffff';
        context.fillStyle = '#ffffff';
        context.lineWidth = 2;
        if (item.sub === POWER_SHIELD) {
          context.beginPath();
          for (let p = 0; p < 6; p += 1) {
            const a = (p * Math.PI) / 3 - Math.PI / 2;
            const px = cx + Math.cos(a) * 8;
            const py = cy + bob + Math.sin(a) * 8;
            if (p === 0) context.moveTo(px, py);
            else context.lineTo(px, py);
          }
          context.closePath();
          context.stroke();
        } else if (item.sub === POWER_SLOW) {
          context.beginPath();
          context.arc(cx, cy + bob, 7, 0, Math.PI * 2);
          context.stroke();
          context.beginPath();
          context.moveTo(cx, cy + bob);
          context.lineTo(cx, cy + bob - 5);
          context.moveTo(cx, cy + bob);
          context.lineTo(cx + 4, cy + bob);
          context.stroke();
        } else if (item.sub === POWER_MAGNET) {
          context.beginPath();
          context.arc(cx, cy + bob - 1, 6, Math.PI * 0.1, Math.PI * 0.9, false);
          context.stroke();
          context.fillRect(cx - 8, cy + bob - 3, 4, 6);
          context.fillRect(cx + 4, cy + bob - 3, 4, 6);
        } else {
          text('x2', cx, cy + bob - 7, 13, '#ffffff', 'center', 800);
        }
      } else {
        // A burning meteor: a glowing rounded slab, tumbling, with an ember trail behind it.
        context.save();
        context.translate(cx, cy);
        context.rotate(item.angle);
        context.shadowColor = PALETTE.block;
        context.shadowBlur = 14;
        const grad = context.createLinearGradient(-item.width / 2, -item.height / 2, item.width / 2, item.height / 2);
        grad.addColorStop(0, PALETTE.blockCore);
        grad.addColorStop(1, '#be123c');
        context.fillStyle = grad;
        context.beginPath();
        context.roundRect(-item.width / 2, -item.height / 2, item.width, item.height, 8);
        context.fill();
        context.restore();
        context.fillStyle = 'rgba(255, 138, 92, 0.5)';
        context.beginPath();
        context.arc(cx - item.width * 0.2, cy - item.height - 6, 3, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = 'rgba(251, 77, 109, 0.35)';
        context.beginPath();
        context.arc(cx + item.width * 0.15, cy - item.height - 14, 2, 0, Math.PI * 2);
        context.fill();
      }
    }

    // The ship: a sleek dart with a cyan glow, a flickering engine flame, and a shield ring.
    const player = state.player;
    const pcx = player.x + player.width / 2;
    const pcy = player.y + player.height / 2;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      const flame = 10 + Math.sin(time * 31) * 4 + Math.sin(time * 47) * 2;
      const flameGrad = context.createLinearGradient(0, player.y + player.height, 0, player.y + player.height + flame + 8);
      flameGrad.addColorStop(0, '#fef08a');
      flameGrad.addColorStop(0.5, PALETTE.flame);
      flameGrad.addColorStop(1, 'rgba(251, 77, 109, 0)');
      context.fillStyle = flameGrad;
      context.beginPath();
      context.moveTo(pcx - 7, player.y + player.height - 2);
      context.lineTo(pcx + 7, player.y + player.height - 2);
      context.lineTo(pcx, player.y + player.height + flame);
      context.closePath();
      context.fill();

      context.save();
      context.shadowColor = PALETTE.player;
      context.shadowBlur = 18;
      const bodyGrad = context.createLinearGradient(player.x, player.y, player.x, player.y + player.height);
      bodyGrad.addColorStop(0, PALETTE.playerCore);
      bodyGrad.addColorStop(1, '#0284c7');
      context.fillStyle = bodyGrad;
      context.beginPath();
      context.moveTo(pcx, player.y);
      context.lineTo(player.x + player.width, player.y + player.height);
      context.lineTo(pcx + 9, player.y + player.height - 6);
      context.lineTo(pcx, player.y + player.height + 1);
      context.lineTo(pcx - 9, player.y + player.height - 6);
      context.lineTo(player.x, player.y + player.height);
      context.closePath();
      context.fill();
      context.restore();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(pcx, player.y + 9, 3, 0, Math.PI * 2);
      context.fill();

      if (state.shield) {
        context.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        context.lineWidth = 3;
        context.shadowColor = PALETTE.shield;
        context.shadowBlur = 14;
        context.beginPath();
        context.arc(pcx, pcy, 46, 0, Math.PI * 2);
        context.stroke();
        context.shadowBlur = 0;
        context.fillStyle = 'rgba(56, 189, 248, 0.08)';
        context.beginPath();
        context.arc(pcx, pcy, 46, 0, Math.PI * 2);
        context.fill();
      }
    }

    // Particles, drawn additively so bursts glow.
    context.save();
    context.globalCompositeOperation = 'lighter';
    for (let index = 0; index < state.particles.length; index += 1) {
      const particle = state.particles[index];
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.max);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    context.globalAlpha = 1;

    // Floating score notes.
    context.textBaseline = 'alphabetic';
    for (let index = 0; index < state.popups.length; index += 1) {
      const note = state.popups[index];
      if (!note.active) continue;
      context.globalAlpha = Math.min(1, (note.life / note.max) * 1.6);
      text(note.text, note.x, note.y, 20, note.color, 'center', 800);
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left', 800);
    text(waveLabel(state.level), FIELD.width / 2, 18, 28, PALETTE.text, 'center', 800);

    const heartGap = 8;
    const totalHearts = LIVES * (HEART_SIZE + heartGap) - heartGap;
    const firstHeart = FIELD.width - 24 - totalHearts;
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(firstHeart + life * (HEART_SIZE + heartGap) + HEART_SIZE / 2, 22, HEART_SIZE, life < state.lives);
    }

    // Combo streak under the score, with the time left to keep it.
    if (state.combo >= 2) {
      const mult = Math.min(COMBO.maxTier, 1 + Math.floor(state.combo / COMBO.perTier));
      text(`COMBO x${mult}  (${state.combo})`, 24, 56, 20, PALETTE.coin, 'left', 800);
      context.fillStyle = 'rgba(251, 191, 36, 0.25)';
      context.fillRect(24, 82, 90, 6);
      context.fillStyle = PALETTE.coin;
      context.fillRect(24, 82, 90 * Math.max(0, state.comboTimer / COMBO.window), 6);
    }

    // Active power-ups as chips under the score.
    const chips = [];
    if (state.shield) chips.push({ label: 'SHIELD', color: PALETTE.shield });
    if (state.slowTimer > 0) chips.push({ label: `SLOW ${Math.ceil(state.slowTimer)}s`, color: PALETTE.slow });
    if (state.magnetTimer > 0) chips.push({ label: `MAGNET ${Math.ceil(state.magnetTimer)}s`, color: PALETTE.magnet });
    if (state.doubleTimer > 0) chips.push({ label: `x2 ${Math.ceil(state.doubleTimer)}s`, color: PALETTE.double });
    let chipX = 24;
    const chipY = state.combo >= 2 ? 96 : 58;
    for (let index = 0; index < chips.length; index += 1) {
      const chip = chips[index];
      context.font = font(15, 700);
      const width = context.measureText(chip.label).width + 18;
      context.fillStyle = 'rgba(21, 15, 46, 0.9)';
      context.beginPath();
      context.roundRect(chipX, chipY, width, 24, 12);
      context.fill();
      context.strokeStyle = chip.color;
      context.lineWidth = 1.5;
      context.stroke();
      text(chip.label, chipX + 9, chipY + 4, 15, chip.color, 'left', 700);
      chipX += width + 8;
    }
  }

  function drawBanner(state) {
    if (state.bannerTimer <= 0 || state.banner === '') return;
    const life = state.bannerTimer / BANNER.seconds;
    const alpha = Math.min(1, life * 2.5);
    const scale = 1 + (1 - life) * 0.06;
    context.save();
    context.globalAlpha = alpha;
    context.translate(FIELD.width / 2, 300);
    context.scale(scale, scale);
    context.shadowColor = PALETTE.horizon;
    context.shadowBlur = 26;
    text(state.banner, 0, -32, 64, PALETTE.text, 'center', 800);
    context.restore();
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.save();
    context.shadowColor = PALETTE.panelEdge;
    context.shadowBlur = 22;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.restore();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    context.shadowColor = PALETTE.panelEdge;
    context.shadowBlur = 16;
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center', 800);
    context.shadowBlur = 0;
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.coin, 'center', 700);
  }

  const TITLE_LINES = [
    'Dodge the meteors. Catch the falling stars.',
    'Fly with ← → or A D — or steer with the mouse. Pause with P.',
    'Power-ups: shield, slow-mo, magnet, double points.',
    '',
  ];
  const PAUSED_LINES = ['The meteors will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    const time = performance.now() / 1000;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 12 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 12 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('NEON FALL', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = state.score > 0 && state.score >= best ? '★ NEW BEST! ★' : '';
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
