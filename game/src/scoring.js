// Heat and score: the risk the game pays for. Every bullet that passes close by without touching
// the moth's core is a graze: it pays points and adds heat, and heat sets the multiplier on every
// point scored (x1 cold up to x6 white-hot). Heat cools when you stop grazing, and a hit loses it
// all. A burst spends the heat to turn every bullet on screen into points: cash in now, or keep
// flying close for the bigger multiplier.
import { BURST, GRAZE, MULTIPLIER_STEP, PLAYER, SCORE } from './config.js';

export function createScore() {
  return {
    points: 0,
    heat: 0,
    sinceGraze: 99,
    grazes: 0,
    bestChain: 0,
    chain: 0, // grazes since the last hit
    nextLifeAt: SCORE.extraLifeEvery,
    kills: 0,
  };
}

export function multiplier(score) {
  return 1 + Math.floor(score.heat / MULTIPLIER_STEP);
}

/** Add points times the multiplier; returns what was added. */
export function award(world, base) {
  const s = world.score;
  const gained = Math.round(base * multiplier(s));
  s.points += gained;
  while (s.points >= s.nextLifeAt) {
    s.nextLifeAt += SCORE.extraLifeEvery;
    if (world.player.lives < PLAYER.maxLives) {
      world.player.lives++;
      world.events.push({ type: 'life' });
    }
  }
  return gained;
}

export function graze(world) {
  const s = world.score;
  const before = multiplier(s);
  s.heat = Math.min(GRAZE.heatMax, s.heat + GRAZE.heatPerGraze);
  s.sinceGraze = 0;
  s.grazes++;
  s.chain++;
  s.bestChain = Math.max(s.bestChain, s.chain);
  const gained = award(world, GRAZE.points);
  if (multiplier(s) > before) world.events.push({ type: 'multiplier', value: multiplier(s) });
  return gained;
}

export function coolHeat(score, dt) {
  score.sinceGraze += dt;
  if (score.sinceGraze > GRAZE.decayDelay) score.heat = Math.max(0, score.heat - GRAZE.decayRate * dt);
}

export function loseHeat(score) {
  score.heat = 0;
  score.chain = 0;
}

export function canBurst(score) {
  return score.heat >= BURST.minHeat;
}

export function loadBest(key) {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // private mode or no storage: the best score lasts this visit only
  }
}
