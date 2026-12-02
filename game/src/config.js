// Every tuning number of Starmoth in one place: the field, the moth, the heat meter that turns
// near misses into a score multiplier, the enemies and how each wave scales them. Times are in
// seconds, distances in field pixels (the field is FIELD.w by FIELD.h, scaled to fit the window).

export const STEP = 1 / 60;

export const FIELD = { w: 960, h: 640, top: 44, margin: 14 };

export const PLAYER = {
  radius: 5, // the hitbox: only the bright core of the moth can be hit
  bodyRadius: 15, // what is drawn
  speed: 300,
  focusSpeed: 135, // while Shift is held: slow and precise, the hitbox shown
  fireEvery: 0.085,
  shotSpeed: 820,
  shotDamage: 1,
  spread: 0.07, // radians between the twin shots
  invulnerable: 2.2, // after a hit
  lives: 3,
  maxLives: 5,
};

export const GRAZE = {
  radius: 26, // a bullet passing within this of the core (and not hitting) is a graze
  heatPerGraze: 8,
  heatMax: 100,
  decayDelay: 2.4, // seconds without a graze before heat starts to cool
  decayRate: 9, // heat per second once cooling
  points: 20, // per graze, before the multiplier
};

// The multiplier rises a step for every 20 heat: x1 cold, x6 white-hot.
export const MULTIPLIER_STEP = 20;

export const BURST = {
  minHeat: 40, // a burst needs at least this much heat
  pointsPerBullet: 30, // each bullet the burst turns to embers, times the multiplier
  radius: 2000,
  slow: 0.5, // seconds of slowed time after a burst
};

export const SCORE = {
  waveClear: 1000, // times the wave number
  noHitWave: 2000, // extra when a wave is cleared without losing a life
  extraLifeEvery: 50000,
};

export const ENEMY = {
  mite: { hp: 3, radius: 13, speed: 70, points: 100, fireEvery: 2.4, bulletSpeed: 170 },
  spinner: { hp: 14, radius: 20, speed: 30, points: 350, fireEvery: 0.16, bulletSpeed: 125, arms: 3, turn: 1.7 },
  lancer: { hp: 6, radius: 15, speed: 720, points: 300, aim: 1.0, rest: 1.3 },
  splitter: { hp: 20, radius: 26, speed: 45, points: 500, ring: 14, bulletSpeed: 140 },
  warden: { hp: 420, radius: 54, speed: 40, points: 8000 },
};

export const SPAWN_WARNING = 0.8; // a spawn point glows this long before its enemy arrives

export const WAVE = {
  bannerTime: 1.6,
  bossEvery: 5,
  // how fast enemy bullets get as the waves climb (multiplies bullet speed and fire rate)
  speedPerWave: 0.045,
  fireRatePerWave: 0.05,
  maxScale: 1.8,
};

export const BULLET = { radius: 6, max: 900 };

export const BEST_KEY = 'starmoth.best';

export const COLORS = {
  sky: '#0b0820',
  skyEdge: '#1d1240',
  grid: 'rgba(140, 120, 255, 0.07)',
  moth: '#ffcf6b',
  mothHot: '#fff6d8',
  core: '#ffffff',
  shot: '#ffe9a8',
  mite: '#ff4f8b',
  spinner: '#39e6ff',
  lancer: '#ff7a2f',
  splitter: '#b66bff',
  warden: '#7dff8a',
  bullet: '#ff5fa2',
  // each enemy's light has its own colour, so a glance says who fired it
  bulletBy: { mite: '#ff5fa2', spinner: '#3fd8ff', lancer: '#ff8a3d', splitter: '#c084ff', warden: '#ff5fa2' },
  bulletCore: '#fff0f6',
  heat: ['#5b6cff', '#39e6ff', '#7dff8a', '#ffd84d', '#ff8a3d', '#ffffff'],
  text: '#f4eeff',
  dim: '#9d93c7',
  danger: '#ff3b5c',
};
