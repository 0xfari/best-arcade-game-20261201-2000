// The game's rules and state, with no drawing and no browser in it: the player's ship, the
// pool of falling meteors, stars and power-ups, spawning, collisions, score, lives, level,
// combo and the timers behind shield, slow-mo, magnet and double points. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns:
// items, particles and popups are preallocated pools, reused for the whole run.

import { BANNER, BLOCK, COIN, COMBO, FIELD, LEVEL, LIVES, PARTICLE_POOL, PLAYER, POOL_SIZE, POPUP_POOL, POWERUP } from './config.js';

export const KIND_BLOCK = 0;
export const KIND_COIN = 1;
export const KIND_POWERUP = 2;

export const POWER_SHIELD = 0;
export const POWER_SLOW = 1;
export const POWER_MAGNET = 2;
export const POWER_DOUBLE = 3;

export const EVENT_HIT = 1;
export const EVENT_COIN = 2;
export const EVENT_OVER = 4;
export const EVENT_LEVEL = 8;
export const EVENT_POWERUP = 16;

const POWERUP_NAMES = ['SHIELD', 'SLOW-MO', 'MAGNET', 'DOUBLE POINTS'];
const POWERUP_COLORS = ['#38bdf8', '#c084fc', '#f472b6', '#facc15'];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = { x: 0, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height, invulnerable: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_BLOCK, sub: 0, x: 0, y: 0, width: 0, height: 0, speed: 0, angle: 0, spin: 0 });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#ffffff' });
  }
  const popups = [];
  for (let index = 0; index < POPUP_POOL; index += 1) {
    popups.push({ active: false, x: 0, y: 0, life: 0, max: 1, text: '', color: '#ffffff' });
  }
  const state = {
    player, items, particles, popups,
    score: 0, lives: LIVES, level: 1, elapsed: 0,
    blockTimer: 0, coinTimer: 0, powerTimer: 0,
    combo: 0, comboTimer: 0,
    slowTimer: 0, magnetTimer: 0, doubleTimer: 0, shield: false,
    shake: 0, banner: '', bannerTimer: 0, lastPowerup: '',
  };

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.invulnerable = 0;
    for (const item of items) item.active = false;
    for (const particle of particles) particle.active = false;
    for (const popup of popups) popup.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.blockTimer = BLOCK.interval;
    state.coinTimer = COIN.interval;
    state.powerTimer = POWERUP.interval;
    state.combo = 0;
    state.comboTimer = 0;
    state.slowTimer = 0;
    state.magnetTimer = 0;
    state.doubleTimer = 0;
    state.shield = false;
    state.shake = 0;
    state.banner = '';
    state.bannerTimer = 0;
    state.lastPowerup = '';
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function burst(x, y, color, count, speed) {
    let left = count;
    for (let index = 0; index < particles.length && left > 0; index += 1) {
      const particle = particles[index];
      if (particle.active) continue;
      const angle = random() * Math.PI * 2;
      const push = speed * (0.3 + random() * 0.7);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * push;
      particle.vy = Math.sin(angle) * push - speed * 0.25;
      particle.max = 0.4 + random() * 0.5;
      particle.life = particle.max;
      particle.size = 2 + random() * 3;
      particle.color = color;
      left -= 1;
    }
  }

  function popup(x, y, text, color) {
    for (let index = 0; index < popups.length; index += 1) {
      const note = popups[index];
      if (note.active) continue;
      note.active = true;
      note.x = x;
      note.y = y;
      note.max = 0.9;
      note.life = note.max;
      note.text = text;
      note.color = color;
      return;
    }
  }

  function spawnBlock() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_BLOCK;
    item.sub = 0;
    item.width = BLOCK.minWidth + random() * (BLOCK.maxWidth - BLOCK.minWidth);
    item.height = BLOCK.height;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = BLOCK.speed + BLOCK.speedPerLevel * (state.level - 1) + random() * BLOCK.speedJitter;
    item.angle = random() * Math.PI * 2;
    item.spin = (random() - 0.5) * 2.4;
  }

  function spawnCoin() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_COIN;
    item.sub = 0;
    item.width = COIN.size;
    item.height = COIN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = COIN.speed + COIN.speedPerLevel * (state.level - 1);
    item.angle = random() * Math.PI * 2;
    item.spin = 2.2 + random() * 1.2;
  }

  function spawnPowerup() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_POWERUP;
    item.sub = Math.floor(random() * 4);
    item.width = POWERUP.size;
    item.height = POWERUP.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = POWERUP.speed;
    item.angle = 0;
    item.spin = 0;
  }

  function blockInterval() {
    return Math.max(BLOCK.minInterval, BLOCK.interval * BLOCK.intervalScale ** (state.level - 1));
  }

  /** The score multiplier from the current combo streak, before double points. */
  function comboMultiplier() {
    return Math.min(COMBO.maxTier, 1 + Math.floor(state.combo / COMBO.perTier));
  }

  function applyPowerup(item) {
    const kind = item.sub;
    state.lastPowerup = POWERUP_NAMES[kind];
    if (kind === POWER_SHIELD) state.shield = true;
    else if (kind === POWER_SLOW) state.slowTimer = POWERUP.slowSeconds;
    else if (kind === POWER_MAGNET) state.magnetTimer = POWERUP.magnetSeconds;
    else state.doubleTimer = POWERUP.doubleSeconds;
    popup(item.x + item.width / 2, item.y, POWERUP_NAMES[kind], POWERUP_COLORS[kind]);
    burst(item.x + item.width / 2, item.y + item.height / 2, POWERUP_COLORS[kind], 14, 200);
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right). With `harmless` set (the title
   * screen's backdrop) things fall but nothing touches the player and nothing scores.
   */
  function step(dt, direction, harmless) {
    let events = 0;
    state.elapsed += dt;
    const nextLevel = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    if (nextLevel > state.level) {
      state.level = nextLevel;
      state.banner = `WAVE ${state.level}`;
      state.bannerTimer = BANNER.seconds;
      burst(player.x + player.width / 2, player.y, '#22d3ee', 26, 300);
      events |= EVENT_LEVEL;
    }

    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.slowTimer > 0) state.slowTimer = Math.max(0, state.slowTimer - dt);
    if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    if (state.doubleTimer > 0) state.doubleTimer = Math.max(0, state.doubleTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) state.combo = 0;
    }

    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    state.blockTimer -= dt;
    if (state.blockTimer <= 0) {
      spawnBlock();
      state.blockTimer += blockInterval();
    }
    state.coinTimer -= dt;
    if (state.coinTimer <= 0) {
      spawnCoin();
      state.coinTimer += COIN.interval + random() * COIN.intervalJitter;
    }
    state.powerTimer -= dt;
    if (state.powerTimer <= 0) {
      spawnPowerup();
      state.powerTimer += POWERUP.interval + random() * POWERUP.intervalJitter;
    }

    const speedMul = state.slowTimer > 0 ? POWERUP.slowFactor : 1;
    const playerCentre = player.x + player.width / 2;

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      // The magnet bends nearby stars and power-ups toward the ship.
      if (state.magnetTimer > 0 && item.kind !== KIND_BLOCK) {
        const centre = item.x + item.width / 2;
        const gap = playerCentre - centre;
        if (Math.abs(gap) < POWERUP.magnetRange) {
          item.x += Math.max(-POWERUP.magnetPull * dt, Math.min(POWERUP.magnetPull * dt, gap));
        }
      }
      item.y += item.speed * speedMul * dt;
      item.angle += item.spin * dt;
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (!harmless) {
          if (item.kind === KIND_BLOCK) state.score += BLOCK.dodgePoints;
          else if (item.kind === KIND_COIN) {
            // A star that reaches the ground breaks the combo streak.
            state.combo = 0;
            state.comboTimer = 0;
          }
        }
        continue;
      }
      if (harmless || !overlaps(item, player)) continue;
      if (item.kind === KIND_COIN) {
        item.active = false;
        state.combo += 1;
        state.comboTimer = COMBO.window;
        let multiplier = comboMultiplier();
        if (state.doubleTimer > 0) multiplier *= 2;
        const points = COIN.points * multiplier;
        state.score += points;
        popup(item.x + item.width / 2, item.y, multiplier > 1 ? `+${points} x${multiplier}` : `+${points}`, '#fbbf24');
        burst(item.x + item.width / 2, item.y + item.height / 2, '#fbbf24', 10, 180);
        events |= EVENT_COIN;
      } else if (item.kind === KIND_POWERUP) {
        item.active = false;
        applyPowerup(item);
        events |= EVENT_POWERUP;
      } else if (state.shield) {
        // The shield eats the meteor and shatters, costing no life.
        item.active = false;
        state.shield = false;
        state.shake = 0.6;
        state.lastPowerup = 'SHIELD BLOCK';
        popup(playerCentre, player.y - 12, 'SHIELD BLOCK', '#38bdf8');
        burst(playerCentre, player.y, '#38bdf8', 18, 260);
        events |= EVENT_POWERUP;
      } else if (player.invulnerable === 0) {
        item.active = false;
        state.lives -= 1;
        state.combo = 0;
        state.comboTimer = 0;
        player.invulnerable = PLAYER.invulnerable;
        state.shake = 1;
        burst(playerCentre, player.y, '#fb4d6d', 22, 320);
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }

    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 300 * dt;
    }
    for (let index = 0; index < popups.length; index += 1) {
      const note = popups[index];
      if (!note.active) continue;
      note.life -= dt;
      if (note.life <= 0) {
        note.active = false;
        continue;
      }
      note.y -= 34 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
