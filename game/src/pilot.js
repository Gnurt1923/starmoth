// The autopilot that flies the title screen's attract mode and stages the screenshot scenes. It
// fills the same controls object a player's input does. Each step it tries nine headings (and the
// slow focus speed), plays the bullets forward in straight lines for `horizon` seconds, and keeps
// the heading that stays clear of every core hit while passing close enough to graze, near the
// lower middle of the field. A quarter second ahead flies well; looking much further ahead
// sees every lane as blocked, and that pilot is soon downed.
import { FIELD, GRAZE, PLAYER } from './config.js';

const HEADINGS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function createPilot({ horizon = 0.25, greed = 1, burstAt = 95 } = {}) {
  return {
    controls(world) {
      const p = world.player;
      let best = null;
      let bestCost = Infinity;
      for (const focus of [false, true]) {
        const speed = focus ? PLAYER.focusSpeed : PLAYER.speed;
        for (const [hx, hy] of HEADINGS) {
          const n = hx && hy ? Math.SQRT1_2 : 1;
          const cost = score(world, p.x, p.y, hx * n * speed, hy * n * speed, horizon, greed) + (focus ? 0.5 : 0);
          if (cost < bestCost) {
            bestCost = cost;
            best = { moveX: hx, moveY: hy, focus };
          }
        }
      }
      return {
        ...best,
        fire: true,
        aimX: null,
        aimY: null,
        burst: world.score.heat >= burstAt || (bestCost > 500 && world.score.heat >= 40),
        confirm: false,
        pause: false,
        mute: false,
        any: false,
      };
    },
  };
}

function score(world, x0, y0, vx, vy, horizon, greed) {
  let cost = 0;
  const steps = 6;
  const dt = horizon / steps;
  const hit = PLAYER.radius + 7;
  for (let i = 1; i <= steps; i++) {
    const t = dt * i;
    const x = Math.min(FIELD.w - 24, Math.max(24, x0 + vx * t));
    const y = Math.min(FIELD.h - 24, Math.max(FIELD.top + 20, y0 + vy * t));
    const weight = 1 + (steps - i) * 0.3; // the near future matters most
    for (const b of world.bullets) {
      const dx = b.x + b.vx * t - x;
      const dy = b.y + b.vy * t - y;
      const d2 = dx * dx + dy * dy;
      const r = hit + b.r;
      if (d2 < r * r) cost += 1000 * weight;
      else if (i <= 2 && d2 < (GRAZE.radius + b.r) * (GRAZE.radius + b.r)) cost -= 4 * greed;
    }
    for (const e of world.enemies) {
      const ex = e.x + e.vx * t - x;
      const ey = e.y + e.vy * t - y;
      const r = e.r + 30;
      if (ex * ex + ey * ey < r * r) cost += 800 * weight;
      // the charge line of a lancer that has locked on
      if (e.kind === 'lancer' && e.state === 'aim') {
        const ax = Math.cos(e.angle);
        const ay = Math.sin(e.angle);
        const px = x - e.x;
        const py = y - e.y;
        const along = px * ax + py * ay;
        const side = Math.abs(px * ay - py * ax);
        if (along > 0 && side < e.r + 26) cost += 300;
      }
    }
  }
  const xEnd = x0 + vx * horizon;
  const yEnd = y0 + vy * horizon;
  // home: the lower middle, where there is room to dodge either way
  cost += (Math.abs(xEnd - FIELD.w / 2) / FIELD.w) * 6 + (Math.abs(yEnd - FIELD.h * 0.72) / FIELD.h) * 8;
  if (xEnd < 40 || xEnd > FIELD.w - 40 || yEnd > FIELD.h - 30 || yEnd < FIELD.top + 40) cost += 20;
  return cost;
}
