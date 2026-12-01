// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 72,
  height: 24,
  speed: 560,
  invulnerable: 1.5,
};

export const LIVES = 3;

export const BLOCK = {
  minWidth: 40,
  maxWidth: 110,
  height: 36,
  speed: 240,
  speedPerLevel: 30,
  speedJitter: 90,
  interval: 0.55,
  intervalScale: 0.88,
  minInterval: 0.14,
  dodgePoints: 1,
};

export const COIN = {
  size: 24,
  speed: 190,
  speedPerLevel: 14,
  interval: 1.4,
  intervalJitter: 0.8,
  points: 10,
};

/** Falling power-ups: one of four kinds, each changing the run for a few seconds. */
export const POWERUP = {
  size: 30,
  speed: 150,
  interval: 9,
  intervalJitter: 4,
  slowSeconds: 5,
  slowFactor: 0.55,
  magnetSeconds: 6,
  magnetRange: 260,
  magnetPull: 420,
  doubleSeconds: 8,
};

/** Combo: catching stars in a row without letting one hit the ground builds a multiplier. */
export const COMBO = { window: 3, perTier: 5, maxTier: 3 };

/** How long a wave banner stays on screen, and how hard the screen shakes on a hit. */
export const BANNER = { seconds: 1.6 };

/** Preallocated pools: nothing in the world allocates after createWorld returns. */
export const POOL_SIZE = 64;
export const PARTICLE_POOL = 128;
export const POPUP_POOL = 12;

/** Seconds of play per level, and the last level: speeds and spawn rates stop growing there. */
export const LEVEL = { seconds: 12, max: 12 };

export const PALETTE = {
  backdrop: '#070312',
  skyTop: '#1a0b33',
  skyBottom: '#070312',
  ground: '#12082b',
  horizon: '#22d3ee',
  skyline: '#0d0620',
  player: '#22d3ee',
  playerCore: '#a5f3fc',
  flame: '#fb923c',
  block: '#fb4d6d',
  blockCore: '#ff8a5c',
  coin: '#fbbf24',
  coinCore: '#fef08a',
  shield: '#38bdf8',
  slow: '#c084fc',
  magnet: '#f472b6',
  double: '#facc15',
  panel: '#150f2e',
  panelEdge: '#22d3ee',
  text: '#f0f9ff',
  muted: '#94a3b8',
  heart: '#fb7185',
  heartEmpty: '#334155',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-fall.best';
