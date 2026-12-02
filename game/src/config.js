// Every tuning number and colour for VOID HARVEST in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The harvest ship: thrust, drag and the nose it aims with. */
export const SHIP = {
  radius: 14,
  accel: 980,
  maxSpeed: 430,
  drag: 1.35,
  fireInterval: 0.15,
  invulnerable: 2,
  turnRate: 9,
};

/** A bolt the ship fires: fast, short-lived, gone at the field edge. */
export const BOLT = { speed: 660, radius: 3, life: 0.85 };

/** Asteroids: big rocks take 3 hits and split into 2 small ones; small rocks take 1 hit. */
export const ROCK = {
  bigRadius: 42,
  smallRadius: 20,
  bigHp: 3,
  smallHp: 1,
  speedBase: 46,
  speedPerWave: 7,
  dustFromBig: 5,
  dustFromSmall: 3,
};

/** Stardust: the harvest. It drifts, is magnetised near the ship, and pays 10 x multiplier. */
export const DUST = {
  value: 10,
  magnet: 120,
  collect: 24,
  comboWindow: 3,
  life: 14,
};

/** The golden comet: a rare streak across the field, worth 500 when shot down. */
export const COMET = {
  bonus: 500,
  hp: 3,
  radius: 22,
  speed: 300,
  minGap: 16,
  maxGap: 26,
};

/** Waves: 45 seconds each, or cleared early. Clearing a wave pays 100 per life left. */
export const WAVE = {
  duration: 45,
  baseRocks: 4,
  rocksPerWave: 2,
  bonusPerLife: 100,
  bannerTime: 2.2,
};

/** Lives, and the combo ladder: every 5 chained pickups raise the multiplier, up to x8. */
export const LIVES = 3;
export const COMBO_STEP = 5;
export const COMBO_MAX = 8;

export const PALETTE = {
  backdrop: '#070a18',
  nebulaA: '#1b1440',
  nebulaB: '#0b2a3a',
  nebulaC: '#3a0f2e',
  ship: '#4de8ff',
  shipCore: '#e8fbff',
  bolt: '#ffe066',
  rock: '#8d7fb8',
  rockRim: '#c9b8ff',
  dust: '#7dfcd6',
  dustGold: '#ffd94d',
  comet: '#ffcf3d',
  cometTail: '#ff9d00',
  particle: '#ff7ad9',
  text: '#eef4ff',
  muted: '#93a0c4',
  danger: '#ff4d6d',
  panel: '#101736',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'void-harvest.best';
