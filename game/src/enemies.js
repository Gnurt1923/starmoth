// The five enemies, each one rule a player reads at a glance and then learns to exploit:
//   Mite      drifts after the moth and spits one aimed shot now and then.
//   Spinner   settles, then turns slow arms of light; it rests between bursts.
//   Lancer    draws a line at the moth, locks it, and charges along it.
//   Splitter  rings the field with light, and bursts into three Mites when it dies.
//   Warden    the boss of every fifth wave, three phases as its shell cracks.
// createEnemy builds one, updateEnemy runs its rule for a step; the world does the collisions.
import { ENEMY, FIELD } from './config.js';
import { aimed, fan, ring } from './bullets.js';
import { TAU, angleTo, clamp } from './rng.js';

/** What the game-over screen says hit you, by bullet or enemy source. */
export const CAUSES = {
  mite: "a Mite's aimed shot",
  spinner: "a Spinner's spiral arm",
  lancer: "a Lancer's spark fan",
  'lancer-ram': "a Lancer's charge",
  splitter: "a Splitter's ring",
  warden: "the Warden's barrage",
  body: 'flying into an enemy',
};

export const NAMES = { mite: 'Mite', spinner: 'Spinner', lancer: 'Lancer', splitter: 'Splitter', warden: 'Warden' };

export function createEnemy(world, kind, x, y) {
  const spec = ENEMY[kind];
  const rng = world.rng;
  const e = {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    r: spec.radius,
    hp: spec.hp * (kind === 'warden' ? 1 + 0.35 * (world.wave / 5 - 1) : 1),
    maxHp: 0,
    t: 0,
    cool: rng.range(0.6, 1.4) * (spec.fireEvery ?? 1),
    state: 'enter',
    stateT: 0,
    angle: rng.range(0, TAU),
    flash: 0,
    // where a spinner or the warden settles
    homeX: clamp(x, 120, FIELD.w - 120),
    homeY: clamp(y, FIELD.top + 90, FIELD.h - 150),
    lockX: 0,
    lockY: 0,
  };
  e.maxHp = e.hp;
  if (kind === 'spinner') {
    e.homeX = rng.range(160, FIELD.w - 160);
    e.homeY = rng.range(FIELD.top + 100, FIELD.h * 0.55);
  }
  if (kind === 'warden') {
    e.homeX = FIELD.w / 2;
    e.homeY = FIELD.top + 140;
  }
  return e;
}

export function updateEnemy(world, e, dt) {
  e.t += dt;
  e.stateT += dt;
  if (e.flash > 0) e.flash -= dt;
  const fireRate = world.waveScale.fire;
  switch (e.kind) {
    case 'mite':
      return updateMite(world, e, dt, fireRate);
    case 'spinner':
      return updateSpinner(world, e, dt, fireRate);
    case 'lancer':
      return updateLancer(world, e, dt);
    case 'splitter':
      return updateSplitter(world, e, dt, fireRate);
    case 'warden':
      return updateWarden(world, e, dt, fireRate);
  }
}

function seek(e, tx, ty, speed, dt, ease = 2.5) {
  const a = Math.atan2(ty - e.y, tx - e.x);
  e.vx += (Math.cos(a) * speed - e.vx) * Math.min(1, ease * dt);
  e.vy += (Math.sin(a) * speed - e.vy) * Math.min(1, ease * dt);
  e.x += e.vx * dt;
  e.y += e.vy * dt;
}

function keepInside(e) {
  e.x = clamp(e.x, FIELD.margin + e.r, FIELD.w - FIELD.margin - e.r);
  e.y = clamp(e.y, FIELD.top + e.r, FIELD.h - FIELD.margin - e.r);
}

function updateMite(world, e, dt, fireRate) {
  const spec = ENEMY.mite;
  const p = world.player;
  // drift after the moth, but hold off at arm's length and weave so it never simply rams
  const d = Math.hypot(p.x - e.x, p.y - e.y);
  const wobble = Math.sin(e.t * 2.3 + e.angle) * 90;
  const away = d < 150 ? -1 : 1;
  seek(e, e.x + (p.x - e.x) * away + wobble, e.y + (p.y - e.y) * away - wobble * 0.5, spec.speed, dt);
  keepInside(e);
  e.cool -= dt * fireRate;
  if (e.cool <= 0) {
    e.cool = spec.fireEvery;
    aimed(world, e.x, e.y, spec.bulletSpeed, 'mite');
    if (world.wave >= 7) aimed(world, e.x, e.y, spec.bulletSpeed * 0.7, 'mite');
  }
}

function updateSpinner(world, e, dt, fireRate) {
  const spec = ENEMY.spinner;
  seek(e, e.homeX + Math.sin(e.t * 0.6) * 40, e.homeY, spec.speed + 60, dt, 1.2);
  e.angle += spec.turn * dt * (e.homeX < FIELD.w / 2 ? 1 : -1);
  // fire for 2.6 s, rest for 1.4 s: the rest is the gap a player learns to cross in
  const cycle = (e.t + 1) % 4;
  e.state = cycle < 2.6 ? 'fire' : 'rest';
  if (e.state !== 'fire' || e.t < 1) return;
  e.cool -= dt * fireRate;
  if (e.cool <= 0) {
    e.cool = spec.fireEvery;
    const arms = spec.arms + (world.wave >= 8 ? 1 : 0);
    ring(world, e.x, e.y, arms, e.angle, spec.bulletSpeed, 'spinner');
  }
}

function updateLancer(world, e, dt) {
  const spec = ENEMY.lancer;
  const p = world.player;
  if (e.state === 'enter') {
    seek(e, e.homeX, e.homeY, 160, dt);
    keepInside(e);
    if (e.stateT > 0.9) setState(e, 'aim');
  } else if (e.state === 'aim') {
    // track the moth, then lock for the last 0.35 s: the line goes solid, the charge is coming
    e.vx *= 0.9;
    e.vy *= 0.9;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.stateT < spec.aim - 0.35) e.angle = angleTo(e.x, e.y, p.x, p.y);
    if (e.stateT >= spec.aim) {
      setState(e, 'dash');
      e.vx = Math.cos(e.angle) * spec.speed;
      e.vy = Math.sin(e.angle) * spec.speed;
      world.events.push({ type: 'lance', x: e.x, y: e.y });
    }
  } else if (e.state === 'dash') {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    const out = e.x < FIELD.margin + e.r || e.x > FIELD.w - FIELD.margin - e.r || e.y < FIELD.top + e.r || e.y > FIELD.h - FIELD.margin - e.r;
    if (out || e.stateT > 0.85) {
      keepInside(e);
      setState(e, 'rest');
      // the spark fan it throws back where it came from, wider from wave 6
      fan(world, e.x, e.y, e.angle + Math.PI, world.wave >= 6 ? 5 : 3, 0.9, 150, 'lancer');
    }
  } else if (e.state === 'rest') {
    e.vx = 0;
    e.vy = 0;
    if (e.stateT > spec.rest) setState(e, 'aim');
  }
}

function updateSplitter(world, e, dt, fireRate) {
  const spec = ENEMY.splitter;
  const p = world.player;
  seek(e, p.x + Math.cos(e.t * 0.5) * 220, p.y - 160 + Math.sin(e.t * 0.7) * 60, spec.speed, dt, 0.8);
  keepInside(e);
  e.angle += dt * 0.8;
  e.cool -= dt * fireRate;
  if (e.cool <= 0) {
    e.cool = 3.1;
    ring(world, e.x, e.y, spec.ring, e.angle, spec.bulletSpeed, 'splitter', { accel: 0.25, radius: 6 });
  }
}

function updateWarden(world, e, dt, fireRate) {
  const spec = ENEMY.warden;
  const p = world.player;
  const phase = e.hp > e.maxHp * 0.6 ? 1 : e.hp > e.maxHp * 0.25 ? 2 : 3;
  if (phase !== e.phase) {
    if (e.phase) world.events.push({ type: 'phase', x: e.x, y: e.y, phase });
    e.phase = phase;
    e.cool = 1.2;
  }
  seek(e, e.homeX + Math.sin(e.t * 0.45) * 260, e.homeY + Math.sin(e.t * 0.9) * 30, spec.speed + 50, dt, 0.7);
  e.angle += dt * (phase === 2 ? 1.1 : 0.7);
  e.cool -= dt * fireRate;
  e.spin = (e.spin ?? 0) - dt * fireRate;
  if (phase === 1) {
    if (e.spin <= 0) {
      e.spin = 0.17;
      ring(world, e.x, e.y, 4, e.angle, 130, 'warden');
    }
    if (e.cool <= 0) {
      e.cool = 1.6;
      fan(world, e.x, e.y, angleTo(e.x, e.y, p.x, p.y), 5, 0.6, 210, 'warden', { color: '#7dff8a' });
    }
  } else if (phase === 2) {
    if (e.spin <= 0) {
      e.spin = 0.2;
      ring(world, e.x, e.y, 3, e.angle, 130, 'warden');
      ring(world, e.x, e.y, 3, -e.angle * 1.3, 115, 'warden', { color: '#7dff8a' });
    }
    if (e.cool <= 0) {
      e.cool = 2.4;
      world.queueSpawn('mite', e.x - 70, e.y + 40);
      world.queueSpawn('mite', e.x + 70, e.y + 40);
    }
  } else {
    // cracked open: dense rings with one gap that turns toward the moth, and aimed lances of light
    if (e.cool <= 0) {
      e.cool = 1.05;
      const gap = angleTo(e.x, e.y, p.x, p.y) + Math.sin(e.t) * 0.8;
      const n = 24;
      for (let i = 0; i < n; i++) {
        const a = gap + 0.45 + (i / n) * (Math.PI * 2 - 0.9);
        ring(world, e.x, e.y, 1, a, 150, 'warden');
      }
    }
    if (e.spin <= 0) {
      e.spin = 0.5;
      aimed(world, e.x, e.y, 260, 'warden', { color: '#7dff8a', radius: 7 });
    }
  }
}

function setState(e, state) {
  e.state = state;
  e.stateT = 0;
}

/** What an enemy leaves behind when it dies (a Splitter's Mites and ring). */
export function onEnemyDeath(world, e) {
  if (e.kind === 'splitter') {
    for (let i = 0; i < 3; i++) {
      const a = e.angle + (i / 3) * TAU;
      world.addEnemy('mite', e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 26);
    }
    ring(world, e.x, e.y, 10, e.angle + 0.3, 120, 'splitter');
  }
}
