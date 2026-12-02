// Enemy bullets: the light the moth flies close to. Each one remembers which enemy fired it (so
// a death can name its cause) and whether it has been grazed yet (each bullet pays once). The
// pattern helpers (aimed, fan, ring) are the whole vocabulary the enemies speak in.
import { BULLET, COLORS, FIELD } from './config.js';
import { TAU } from './rng.js';

export function createBullets() {
  return [];
}

export function spawnBullet(world, x, y, angle, speed, source, opts = {}) {
  if (world.bullets.length >= BULLET.max) return;
  const scale = world.waveScale.speed;
  world.bullets.push({
    x,
    y,
    vx: Math.cos(angle) * speed * scale,
    vy: Math.sin(angle) * speed * scale,
    accel: opts.accel ?? 0, // a slow bullet that speeds up reads as a different threat
    r: opts.radius ?? BULLET.radius,
    color: opts.color ?? COLORS.bulletBy[source] ?? COLORS.bullet,
    source,
    grazed: false,
    age: 0,
  });
}

/** One bullet straight at the moth. */
export function aimed(world, x, y, speed, source, opts) {
  const a = Math.atan2(world.player.y - y, world.player.x - x);
  spawnBullet(world, x, y, a, speed, source, opts);
}

/** `count` bullets fanned across `spread` radians, centred on `angle`. */
export function fan(world, x, y, angle, count, spread, speed, source, opts) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    spawnBullet(world, x, y, angle + t * spread, speed, source, opts);
  }
}

/** A full ring of `count` bullets, the first at `offset`. */
export function ring(world, x, y, count, offset, speed, source, opts) {
  for (let i = 0; i < count; i++) spawnBullet(world, x, y, offset + (i / count) * TAU, speed, source, opts);
}

export function updateBullets(world, dt) {
  const list = world.bullets;
  const pad = 40;
  let w = 0;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    b.age += dt;
    if (b.accel) {
      const k = 1 + (b.accel * dt);
      b.vx *= k;
      b.vy *= k;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -pad || b.x > FIELD.w + pad || b.y < FIELD.top - pad || b.y > FIELD.h + pad) continue;
    list[w++] = b;
  }
  list.length = w;
}
