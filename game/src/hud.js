// The top layer: the bar across the top (wave left, score centre, lives in the right corner), the
// heat meter and its multiplier under the score, the boss's shell bar, and the screens laid over
// the field: title, wave banner, pause and game over with the final score and what brought you down.
import { BURST, COLORS, FIELD, GRAZE, MULTIPLIER_STEP } from './config.js';
import { NAMES } from './enemies.js';
import { canBurst, multiplier } from './scoring.js';
import { PHASE_BANNER, PHASE_CLEAR } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

function text(ctx, str, x, y, size, color, { weight = 800, align = 'center', font = SANS, shadow = true } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (shadow) {
    ctx.fillStyle = 'rgba(5, 4, 13, 0.85)';
    ctx.fillText(str, x + 2, y + 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, world, ui) {
  if (ui.screen === SCREEN_TITLE) return drawTitle(ctx, world, ui);
  drawTopBar(ctx, world, ui);
  drawBossBar(ctx, world);
  if (ui.screen === SCREEN_PLAY && world.phase === PHASE_BANNER) drawBanner(ctx, world);
  if (ui.screen === SCREEN_PLAY && world.phase === PHASE_CLEAR && world.lastClear?.flawless) {
    text(ctx, 'FLAWLESS', FIELD.w / 2, FIELD.h / 2 + 4, 30, '#7dff8a');
  }
  if (ui.screen === SCREEN_PAUSED) drawPaused(ctx);
  if (ui.screen === SCREEN_OVER) drawOver(ctx, world, ui);
}

function drawTopBar(ctx, world, ui) {
  ctx.fillStyle = 'rgba(8, 6, 22, 0.92)';
  ctx.fillRect(0, 0, FIELD.w, FIELD.top);
  ctx.fillStyle = 'rgba(160, 130, 255, 0.35)';
  ctx.fillRect(0, FIELD.top - 2, FIELD.w, 2);

  // wave, top left
  text(ctx, 'WAVE', 18, 15, 11, COLORS.dim, { align: 'left', weight: 700 });
  text(ctx, String(world.wave), 18, 31, 20, COLORS.text, { align: 'left', font: MONO });

  // score, top centre
  const score = world.score.points.toLocaleString('en-US');
  text(ctx, score, FIELD.w / 2, 18, 26, COLORS.text, { font: MONO });
  drawHeat(ctx, world, FIELD.w / 2 - 110, 34, 220);

  // best, left of centre
  text(ctx, 'BEST', 100, 15, 11, COLORS.dim, { align: 'left', weight: 700 });
  text(ctx, Math.max(ui.best, world.score.points).toLocaleString('en-US'), 100, 31, 14, COLORS.dim, { align: 'left', font: MONO, weight: 700 });

  // lives, top right corner: one moth per life
  const lives = world.player.lives;
  text(ctx, 'LIVES', FIELD.w - 18, 13, 11, COLORS.dim, { align: 'right', weight: 700 });
  for (let i = 0; i < Math.max(lives, 0); i++) drawLifeMoth(ctx, FIELD.w - 26 - i * 26, 30);

  if (ui.muted) text(ctx, 'MUTED', FIELD.w - 150, 22, 11, COLORS.dim, { weight: 700 });
}

function drawHeat(ctx, world, x, y, w) {
  const s = world.score;
  const h = 6;
  const k = s.heat / GRAZE.heatMax;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(x, y, w, h);
  const step = Math.min(COLORS.heat.length - 1, Math.floor(s.heat / MULTIPLIER_STEP));
  ctx.fillStyle = COLORS.heat[step];
  ctx.fillRect(x, y, w * k, h);
  // the step marks where the multiplier rises, and the burst threshold
  ctx.fillStyle = 'rgba(5, 4, 13, 0.9)';
  for (let i = 1; i < 5; i++) ctx.fillRect(x + (w * i * MULTIPLIER_STEP) / GRAZE.heatMax - 1, y, 2, h);
  ctx.fillStyle = '#ffd84d';
  ctx.fillRect(x + (w * BURST.minHeat) / GRAZE.heatMax - 1, y - 2, 2, h + 4);
  const m = multiplier(s);
  text(ctx, `x${m}`, x + w + 10, y + 3, 15, COLORS.heat[step], { align: 'left', font: MONO });
  if (canBurst(s)) {
    const pulse = 0.6 + 0.4 * Math.sin(world.time * 8);
    ctx.globalAlpha = pulse;
    text(ctx, 'BURST  [E]', x - 12, y + 3, 11, '#ffd84d', { align: 'right' });
    ctx.globalAlpha = 1;
  } else text(ctx, 'HEAT', x - 12, y + 3, 11, COLORS.dim, { align: 'right', weight: 700 });
}

function drawLifeMoth(ctx, x, y) {
  ctx.fillStyle = COLORS.moth;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + s * 6, y - 1, 7, 4.5, s * -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + s * 4, y + 4, 4, 3, s * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y + 1, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawBossBar(ctx, world) {
  const boss = world.enemies.find((e) => e.kind === 'warden');
  if (!boss) return;
  const w = 420;
  const x = (FIELD.w - w) / 2;
  const y = FIELD.top + 12;
  ctx.fillStyle = 'rgba(5, 4, 13, 0.7)';
  ctx.fillRect(x - 2, y - 2, w + 4, 10);
  ctx.fillStyle = COLORS.warden;
  ctx.fillRect(x, y, (w * boss.hp) / boss.maxHp, 6);
  ctx.fillStyle = 'rgba(5, 4, 13, 0.9)';
  ctx.fillRect(x + w * 0.6 - 1, y, 2, 6);
  ctx.fillRect(x + w * 0.25 - 1, y, 2, 6);
  text(ctx, `WARDEN  PHASE ${boss.phase ?? 1}`, FIELD.w / 2, y + 20, 12, COLORS.warden);
}

function drawBanner(ctx, world) {
  const t = world.phaseT;
  const a = Math.min(1, t * 4, (1.6 - t) * 3);
  ctx.globalAlpha = Math.max(0, a);
  text(ctx, `WAVE ${world.wave}`, FIELD.w / 2, FIELD.h / 2 - 40, 54, COLORS.text);
  if (world.intro) {
    const color = { mite: COLORS.mite, spinner: COLORS.spinner, lancer: COLORS.lancer, splitter: COLORS.splitter, warden: COLORS.warden }[world.intro.kind];
    text(ctx, `NEW  ${world.intro.text}`, FIELD.w / 2, FIELD.h / 2 + 10, 18, color);
  } else if (world.wave % 5 === 0) {
    text(ctx, 'The Warden returns', FIELD.w / 2, FIELD.h / 2 + 10, 18, COLORS.warden);
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 6, 22, 0.86)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 207, 107, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function drawPaused(ctx) {
  panel(ctx, FIELD.w / 2 - 170, FIELD.h / 2 - 60, 340, 120);
  text(ctx, 'PAUSED', FIELD.w / 2, FIELD.h / 2 - 18, 36, COLORS.text);
  text(ctx, 'P or Esc to fly on', FIELD.w / 2, FIELD.h / 2 + 26, 15, COLORS.dim, { weight: 600 });
}

function drawTitle(ctx, world, ui) {
  ctx.fillStyle = 'rgba(5, 4, 13, 0.55)';
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  const cx = FIELD.w / 2;
  ctx.save();
  ctx.shadowColor = '#ffcf6b';
  ctx.shadowBlur = 30;
  text(ctx, 'STARMOTH', cx, 150, 92, '#ffcf6b', { weight: 900, shadow: false });
  ctx.restore();
  text(ctx, 'fly close to the light', cx, 212, 22, COLORS.text, { weight: 600 });

  panel(ctx, cx - 300, 262, 600, 220);
  const rows = [
    ['MOVE', 'WASD or arrows', 'Shift: slow, shows your core'],
    ['SHOOT', 'hold mouse or Space', 'aims at the pointer'],
    ['GRAZE', 'let light pass close', 'heat raises the multiplier to x6'],
    ['BURST', 'E or right click', 'spend heat: every bullet pays out'],
  ];
  rows.forEach(([k, a, b], i) => {
    const y = 300 + i * 44;
    text(ctx, k, cx - 270, y, 16, '#ffcf6b', { align: 'left' });
    text(ctx, a, cx - 170, y, 16, COLORS.text, { align: 'left', weight: 700 });
    text(ctx, b, cx - 170, y + 18, 12, COLORS.dim, { align: 'left', weight: 600, shadow: false });
  });
  text(ctx, 'Only the white core can be hit. A hit cools all your heat.', cx, 505, 14, COLORS.dim, { weight: 600 });
  const pulse = 0.55 + 0.45 * Math.sin(ui.time * 4);
  ctx.globalAlpha = pulse;
  text(ctx, 'CLICK OR PRESS ENTER TO FLY', cx, 548, 22, COLORS.text);
  ctx.globalAlpha = 1;
  if (ui.best > 0) text(ctx, `BEST  ${ui.best.toLocaleString('en-US')}`, cx, 590, 16, '#ffd84d', { font: MONO });
}

function drawOver(ctx, world, ui) {
  ctx.fillStyle = 'rgba(5, 4, 13, 0.6)';
  ctx.fillRect(0, FIELD.top, FIELD.w, FIELD.h - FIELD.top);
  const cx = FIELD.w / 2;
  panel(ctx, cx - 280, 120, 560, 400);
  text(ctx, 'GAME OVER', cx, 172, 52, COLORS.danger, { weight: 900 });
  text(ctx, 'FINAL SCORE', cx, 228, 14, COLORS.dim, { weight: 700 });
  text(ctx, world.score.points.toLocaleString('en-US'), cx, 266, 48, COLORS.text, { font: MONO });
  if (ui.newBest) text(ctx, 'NEW BEST', cx, 306, 18, '#ffd84d');
  else text(ctx, `BEST  ${ui.best.toLocaleString('en-US')}`, cx, 306, 16, '#ffd84d', { font: MONO, weight: 700 });
  const s = world.score;
  const stats = [
    ['WAVE', String(world.wave)],
    ['GRAZES', String(s.grazes)],
    ['BEST CHAIN', String(s.bestChain)],
    ['KILLS', String(s.kills)],
  ];
  stats.forEach(([k, v], i) => {
    const x = cx - 210 + i * 140;
    text(ctx, k, x, 350, 11, COLORS.dim, { weight: 700 });
    text(ctx, v, x, 374, 22, COLORS.text, { font: MONO });
  });
  if (world.cause) text(ctx, `Downed by ${world.cause}`, cx, 418, 17, '#ff9db0', { weight: 700 });
  const killer = Object.entries(NAMES).find(([k]) => world.cause?.includes(NAMES[k]));
  if (killer && killer[0] === 'lancer') text(ctx, 'Tip: when the line turns solid red, step off it', cx, 444, 13, COLORS.dim, { weight: 600 });
  else if (killer && killer[0] === 'spinner') text(ctx, 'Tip: cross a Spinner’s arms while its core is dark', cx, 444, 13, COLORS.dim, { weight: 600 });
  else text(ctx, 'Tip: hold Shift near dense light to see your core', cx, 444, 13, COLORS.dim, { weight: 600 });
  const pulse = 0.55 + 0.45 * Math.sin(ui.time * 4);
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER, R OR CLICK TO FLY AGAIN', cx, 488, 18, COLORS.text);
  ctx.globalAlpha = 1;
}
