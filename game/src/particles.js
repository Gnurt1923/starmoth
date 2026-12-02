// Sparks, embers, shock rings and floating score numbers: feedback only, never gameplay. They live
// in the world so a staged screenshot shows them, but nothing reads them back.
import { TAU } from './rng.js';

export function createEffects() {
  return { sparks: [], rings: [], texts: [], shake: 0, flash: 0 };
}

export function burstSparks(world, x, y, color, count, speed = 220, life = 0.6) {
  const fx = world.effects;
  const rng = world.fxRng;
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU);
    const v = rng.range(0.25, 1) * speed;
    fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rng.range(0.5, 1) * life, max: life, color, size: rng.range(1.5, 3.5) });
  }
}

export function shockRing(world, x, y, color, radius = 60, life = 0.45) {
  world.effects.rings.push({ x, y, color, radius, life, max: life });
}

export function floatText(world, x, y, text, color, size = 14) {
  world.effects.texts.push({ x, y, text, color, size, life: 0.9, max: 0.9 });
}

export function shake(world, amount) {
  world.effects.shake = Math.max(world.effects.shake, amount);
}

export function updateEffects(world, dt) {
  const fx = world.effects;
  fx.sparks = fx.sparks.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.5 * dt;
    p.vy *= 1 - 2.5 * dt;
    return p.life > 0;
  });
  fx.rings = fx.rings.filter((r) => (r.life -= dt) > 0);
  fx.texts = fx.texts.filter((t) => {
    t.life -= dt;
    t.y -= 38 * dt;
    return t.life > 0;
  });
  fx.shake = Math.max(0, fx.shake - dt * 30);
  fx.flash = Math.max(0, fx.flash - dt * 2.5);
}
