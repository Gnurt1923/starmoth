// The rules of a run of Starmoth, stepped in fixed 1/60 s ticks: the moth and its shots, the wave
// flow (banner, fight, clear), spawns, collisions, grazes, bursts and hits. It draws nothing and
// reads no device: it takes a controls object (from input.js or the autopilot) and leaves events
// (hits, kills, grazes...) in world.events for the sound and the screen to react to.
import { BURST, ENEMY, FIELD, GRAZE, PLAYER, SCORE, SPAWN_WARNING, WAVE } from './config.js';
import { createRng, dist2 } from './rng.js';
import { updateBullets } from './bullets.js';
import { CAUSES, createEnemy, onEnemyDeath, updateEnemy } from './enemies.js';
import { planWave, spawnPoint, waveIntro, waveScale } from './waves.js';
import { award, canBurst, coolHeat, createScore, graze, loseHeat, multiplier } from './scoring.js';
import { burstSparks, createEffects, floatText, shake, shockRing, updateEffects } from './particles.js';

export const PHASE_BANNER = 'banner';
export const PHASE_FIGHT = 'fight';
export const PHASE_CLEAR = 'clear';
export const PHASE_OVER = 'over';

const CLEAR_TIME = 1.4;
const HIT_CLEAR_RADIUS = 170;

export function createWorld(seed) {
  const world = {
    seed,
    rng: createRng(seed),
    fxRng: createRng(seed ^ 0x9e3779b9),
    time: 0,
    wave: 0,
    waveScale: waveScale(1),
    phase: PHASE_BANNER,
    phaseT: 0,
    groups: [],
    groupIndex: 0,
    waveT: 0,
    hitThisWave: false,
    intro: null,
    player: {
      x: FIELD.w / 2,
      y: FIELD.h - 110,
      lives: PLAYER.lives,
      inv: 1.2,
      fireCool: 0,
      focus: false,
      aim: -Math.PI / 2,
      tilt: 0,
    },
    shots: [],
    enemies: [],
    spawnQueue: [],
    bullets: [],
    score: createScore(),
    effects: createEffects(),
    events: [],
    cause: null,
    slow: 0,
    lastClear: null,
  };
  world.queueSpawn = (kind, x, y) => world.spawnQueue.push({ kind, x, y, t: SPAWN_WARNING });
  world.addEnemy = (kind, x, y) => world.enemies.push(createEnemy(world, kind, x, y));
  startWave(world, 1);
  return world;
}

function startWave(world, n) {
  world.wave = n;
  world.waveScale = waveScale(n);
  world.groups = planWave(n, world.rng);
  world.groupIndex = 0;
  world.waveT = 0;
  world.hitThisWave = false;
  world.intro = waveIntro(n);
  setPhase(world, PHASE_BANNER);
  world.events.push({ type: 'wave', wave: n });
}

function setPhase(world, phase) {
  world.phase = phase;
  world.phaseT = 0;
}

export function stepWorld(world, controls, dt) {
  world.events.length = 0;
  world.time += dt;
  world.phaseT += dt;
  // a burst slows the world, never the moth: the moment to reposition
  const wdt = world.slow > 0 ? dt * 0.35 : dt;
  world.slow = Math.max(0, world.slow - dt);
  updateEffects(world, dt);
  if (world.phase === PHASE_OVER) {
    updateBullets(world, wdt * 0.3);
    return;
  }

  stepFlow(world, wdt);
  stepPlayer(world, controls, dt);
  if (controls.burst) tryBurst(world);
  stepShots(world, dt);
  stepSpawns(world, wdt);
  for (const e of world.enemies) updateEnemy(world, e, wdt);
  updateBullets(world, wdt);
  stepContacts(world);
  coolHeat(world.score, dt);
}

function stepFlow(world, dt) {
  if (world.phase === PHASE_BANNER) {
    if (world.phaseT >= WAVE.bannerTime) setPhase(world, PHASE_FIGHT);
    return;
  }
  if (world.phase === PHASE_CLEAR) {
    if (world.phaseT >= CLEAR_TIME) startWave(world, world.wave + 1);
    return;
  }
  world.waveT += dt;
  const quiet = world.enemies.length === 0 && world.spawnQueue.length === 0;
  while (world.groupIndex < world.groups.length) {
    const g = world.groups[world.groupIndex];
    if (g.at > world.waveT && !quiet) break;
    world.waveT = Math.max(world.waveT, g.at);
    for (const kind of g.kinds) {
      const p = spawnPoint(kind, world.player, world.rng);
      world.queueSpawn(kind, p.x, p.y);
    }
    world.groupIndex++;
    break;
  }
  if (quiet && world.groupIndex >= world.groups.length) clearWave(world);
}

function clearWave(world) {
  const bonus = SCORE.waveClear * world.wave + (world.hitThisWave ? 0 : SCORE.noHitWave);
  const gained = award(world, bonus);
  world.lastClear = { wave: world.wave, gained, flawless: !world.hitThisWave };
  floatText(world, FIELD.w / 2, FIELD.h / 2 + 40, `WAVE ${world.wave} CLEAR  +${gained.toLocaleString('en-US')}`, '#ffffff', 22);
  world.events.push({ type: 'clear', wave: world.wave });
  setPhase(world, PHASE_CLEAR);
}

function stepPlayer(world, c, dt) {
  const p = world.player;
  p.focus = !!c.focus;
  const speed = p.focus ? PLAYER.focusSpeed : PLAYER.speed;
  let mx = c.moveX;
  let my = c.moveY;
  if (mx && my) {
    mx *= Math.SQRT1_2;
    my *= Math.SQRT1_2;
  }
  p.x = Math.min(FIELD.w - FIELD.margin - 8, Math.max(FIELD.margin + 8, p.x + mx * speed * dt));
  p.y = Math.min(FIELD.h - FIELD.margin - 8, Math.max(FIELD.top + 10, p.y + my * speed * dt));
  p.tilt += (mx - p.tilt) * Math.min(1, dt * 10);
  if (p.inv > 0) p.inv -= dt;

  // aim: at the pointer when there is one, else at the nearest enemy, else straight up
  if (c.aimX !== null && c.aimX !== undefined) p.aim = Math.atan2(c.aimY - p.y, c.aimX - p.x);
  else {
    let best = Infinity;
    for (const e of world.enemies) {
      const d = dist2(p.x, p.y, e.x, e.y);
      if (d < best) {
        best = d;
        p.aim = Math.atan2(e.y - p.y, e.x - p.x);
      }
    }
    if (best === Infinity) p.aim = -Math.PI / 2;
  }

  p.fireCool -= dt;
  if (c.fire && p.fireCool <= 0) {
    p.fireCool = PLAYER.fireEvery;
    for (const s of [-1, 1]) {
      const a = p.aim + s * PLAYER.spread * (p.focus ? 0.4 : 1);
      world.shots.push({ x: p.x + Math.cos(a) * 10, y: p.y + Math.sin(a) * 10, vx: Math.cos(a) * PLAYER.shotSpeed, vy: Math.sin(a) * PLAYER.shotSpeed, life: 1 });
    }
    world.events.push({ type: 'shoot' });
  }
}

function tryBurst(world) {
  const s = world.score;
  if (!canBurst(s) || world.phase === PHASE_OVER) {
    world.events.push({ type: 'burst-empty' });
    return;
  }
  const count = world.bullets.length;
  const mult = multiplier(s);
  for (const b of world.bullets) burstSparks(world, b.x, b.y, '#ffd84d', 2, 90, 0.5);
  world.bullets.length = 0;
  const gained = award(world, count * BURST.pointsPerBullet);
  loseHeat(s);
  world.slow = BURST.slow;
  const p = world.player;
  shockRing(world, p.x, p.y, '#ffd84d', 520, 0.7);
  floatText(world, p.x, p.y - 30, `BURST x${mult}  +${gained.toLocaleString('en-US')}`, '#ffd84d', 18);
  world.effects.flash = 0.5;
  shake(world, 6);
  world.events.push({ type: 'burst', count, gained });
}

function stepShots(world, dt) {
  const keep = [];
  for (const s of world.shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.life <= 0 || s.x < 0 || s.x > FIELD.w || s.y < FIELD.top || s.y > FIELD.h) continue;
    let hit = null;
    for (const e of world.enemies) {
      if (e.hp > 0 && dist2(s.x, s.y, e.x, e.y) < (e.r + 4) * (e.r + 4)) {
        hit = e;
        break;
      }
    }
    if (!hit) {
      keep.push(s);
      continue;
    }
    hit.hp -= PLAYER.shotDamage;
    hit.flash = 0.06;
    if (hit.hp <= 0) killEnemy(world, hit);
    else if (world.fxRng.chance(0.3)) burstSparks(world, s.x, s.y, '#ffe9a8', 1, 120, 0.25);
  }
  world.shots = keep;
  world.enemies = world.enemies.filter((e) => e.hp > 0);
}

function killEnemy(world, e) {
  const spec = ENEMY[e.kind];
  const gained = award(world, spec.points);
  world.score.kills++;
  const color = { mite: '#ff4f8b', spinner: '#39e6ff', lancer: '#ff7a2f', splitter: '#b66bff', warden: '#7dff8a' }[e.kind];
  burstSparks(world, e.x, e.y, color, e.kind === 'warden' ? 120 : 18, e.kind === 'warden' ? 420 : 240);
  shockRing(world, e.x, e.y, color, e.r * 3);
  floatText(world, e.x, e.y - e.r, `+${gained.toLocaleString('en-US')}`, multiplier(world.score) > 1 ? '#ffd84d' : '#ffffff', e.kind === 'warden' ? 24 : 14);
  shake(world, e.kind === 'warden' ? 14 : 2);
  if (e.kind === 'warden') {
    // the hive falls: its light goes out with it
    for (const b of world.bullets) burstSparks(world, b.x, b.y, '#7dff8a', 1, 60, 0.4);
    world.bullets.length = 0;
    world.effects.flash = 0.8;
  }
  onEnemyDeath(world, e);
  world.events.push({ type: 'kill', kind: e.kind });
}

function stepSpawns(world, dt) {
  const due = [];
  world.spawnQueue = world.spawnQueue.filter((s) => {
    s.t -= dt;
    if (s.t <= 0) {
      due.push(s);
      return false;
    }
    return true;
  });
  for (const s of due) {
    world.addEnemy(s.kind, s.x, s.y);
    if (s.kind === 'warden') world.events.push({ type: 'boss' });
  }
}

function stepContacts(world) {
  const p = world.player;
  if (p.inv > 0) return;
  const hitR = PLAYER.radius;
  for (const b of world.bullets) {
    const d = dist2(b.x, b.y, p.x, p.y);
    const rr = b.r + hitR;
    if (d < rr * rr) return hitPlayer(world, b.source);
    const gr = b.r + GRAZE.radius;
    if (!b.grazed && d < gr * gr) {
      b.grazed = true;
      const gained = graze(world);
      burstSparks(world, (b.x + p.x) / 2, (b.y + p.y) / 2, '#ffe9a8', 3, 140, 0.3);
      if (world.score.grazes % 5 === 0) floatText(world, p.x + 18, p.y - 18, `+${gained}`, '#ffe9a8', 11);
      world.events.push({ type: 'graze' });
    }
  }
  for (const e of world.enemies) {
    const rr = e.r * 0.8 + hitR;
    if (dist2(e.x, e.y, p.x, p.y) < rr * rr) return hitPlayer(world, e.kind === 'lancer' && e.state === 'dash' ? 'lancer-ram' : 'body');
  }
}

function hitPlayer(world, source) {
  const p = world.player;
  p.lives--;
  p.inv = PLAYER.invulnerable;
  world.hitThisWave = true;
  loseHeat(world.score);
  world.cause = CAUSES[source] ?? 'a stray light';
  // the bullets around the moth go out, so a hit is never followed by a second unfair one
  world.bullets = world.bullets.filter((b) => dist2(b.x, b.y, p.x, p.y) > HIT_CLEAR_RADIUS * HIT_CLEAR_RADIUS);
  burstSparks(world, p.x, p.y, '#ffcf6b', 40, 320, 0.9);
  shockRing(world, p.x, p.y, '#ff3b5c', HIT_CLEAR_RADIUS, 0.5);
  shake(world, 12);
  world.effects.flash = 0.35;
  world.events.push({ type: 'hit', source });
  if (p.lives <= 0) {
    setPhase(world, PHASE_OVER);
    world.events.push({ type: 'over' });
  }
}
