// Draws the world: the night field, spawn warnings, enemies, the moth, its shots, the bullets of
// light and the sparks, then hands the top layer to hud.js. The field keeps its 960x640 shape and
// is scaled to fit the window, letterboxed, so every screen shows the same play area.
import { COLORS, FIELD, GRAZE, PLAYER, SPAWN_WARNING } from './config.js';
import { TAU } from './rng.js';
import { bulletSprite, glowSprite } from './sprites.js';
import { drawHud } from './hud.js';

const KIND_COLOR = {
  mite: COLORS.mite,
  spinner: COLORS.spinner,
  lancer: COLORS.lancer,
  splitter: COLORS.splitter,
  warden: COLORS.warden,
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, dpr: 1 };

  function resize() {
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * view.dpr);
    canvas.height = Math.round(h * view.dpr);
    view.scale = Math.min(w / FIELD.w, h / FIELD.h);
    view.x = (w - FIELD.w * view.scale) / 2;
    view.y = (h - FIELD.h * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  return {
    toField(cx, cy) {
      return { x: (cx - view.x) / view.scale, y: (cy - view.y) / view.scale };
    },
    draw(world, ui) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#05040d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const s = view.scale * view.dpr;
      const fx = world.effects;
      const shakeX = fx.shake ? (world.fxRng.next() - 0.5) * fx.shake : 0;
      const shakeY = fx.shake ? (world.fxRng.next() - 0.5) * fx.shake : 0;
      ctx.setTransform(s, 0, 0, s, (view.x + shakeX) * view.dpr, (view.y + shakeY) * view.dpr);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, FIELD.w, FIELD.h);
      ctx.clip();
      drawField(ctx, world);
      if (ui.showWorld) {
        drawSpawns(ctx, world);
        drawEnemies(ctx, world);
        drawShots(ctx, world);
        if (ui.showPlayer) drawMoth(ctx, world);
        drawBullets(ctx, world);
        drawEffects(ctx, world);
      }
      if (fx.flash > 0) {
        ctx.fillStyle = `rgba(255, 240, 210, ${fx.flash * 0.35})`;
        ctx.fillRect(0, 0, FIELD.w, FIELD.h);
      }
      drawHud(ctx, world, ui);
      ctx.restore();
    },
  };
}

function drawField(ctx, world) {
  const g = ctx.createRadialGradient(FIELD.w / 2, FIELD.h * 0.45, 40, FIELD.w / 2, FIELD.h / 2, FIELD.w * 0.7);
  g.addColorStop(0, COLORS.skyEdge);
  g.addColorStop(1, COLORS.sky);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  // a lattice of faint dots, like a moth's view of a lit window screen
  ctx.fillStyle = COLORS.grid;
  for (let y = FIELD.top + 16; y < FIELD.h; y += 32) {
    for (let x = ((y / 32) % 2) * 16 + 8; x < FIELD.w; x += 32) ctx.fillRect(x - 1, y - 1, 2, 2);
  }
  // slow motes of dust that drift up through the dark
  ctx.fillStyle = 'rgba(255, 220, 160, 0.25)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 211.7 + Math.sin(world.time * 0.3 + i) * 14) % FIELD.w;
    const y = FIELD.h - ((i * 97.3 + world.time * (8 + (i % 5) * 3)) % (FIELD.h - FIELD.top));
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.strokeStyle = 'rgba(160, 130, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(FIELD.margin / 2, FIELD.top, FIELD.w - FIELD.margin, FIELD.h - FIELD.top - FIELD.margin / 2);
}

function drawSpawns(ctx, world) {
  for (const s of world.spawnQueue) {
    const color = KIND_COLOR[s.kind];
    const k = 1 - s.t / SPAWN_WARNING; // 0 when it appears, 1 when the enemy arrives
    const r = (s.kind === 'warden' ? 140 : 46) * (1 - k) + 10;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35 + 0.6 * k;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
}

function drawEnemies(ctx, world) {
  for (const e of world.enemies) {
    const color = e.flash > 0 ? '#ffffff' : KIND_COLOR[e.kind];
    ctx.globalCompositeOperation = 'lighter';
    const glow = glowSprite(KIND_COLOR[e.kind], e.r * 2.4);
    ctx.drawImage(glow, e.x - glow.width / 2, e.y - glow.height / 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.kind === 'mite') drawMite(ctx, e, color);
    else if (e.kind === 'spinner') drawSpinner(ctx, e, color);
    else if (e.kind === 'lancer') drawLancer(ctx, e, color);
    else if (e.kind === 'splitter') drawSplitter(ctx, e, color);
    else drawWarden(ctx, e, color);
    ctx.restore();
  }
}

function drawMite(ctx, e, color) {
  const wob = Math.sin(e.t * 9) * 0.25;
  ctx.rotate(Math.sin(e.t * 2) * 0.3);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, e.r, e.r * 0.8, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 5, -e.r * 0.6);
    ctx.lineTo(s * (9 + wob * 8), -e.r - 6);
    ctx.stroke();
  }
  ctx.fillStyle = '#1a0612';
  ctx.beginPath();
  ctx.arc(-4, -1, 3, 0, TAU);
  ctx.arc(4, -1, 3, 0, TAU);
  ctx.fill();
}

function drawSpinner(ctx, e, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, e.r * 0.62, 0, TAU);
  ctx.fill();
  ctx.rotate(e.angle);
  const arms = 3;
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < arms; i++) {
    ctx.rotate(TAU / arms);
    ctx.beginPath();
    ctx.moveTo(e.r * 0.5, 0);
    ctx.quadraticCurveTo(e.r * 1.0, e.r * 0.5, e.r * 1.25, e.r * 0.15);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = e.state === 'rest' ? '#0b2f38' : '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, e.r * 0.28, 0, TAU);
  ctx.fill();
}

function drawLancer(ctx, e, color) {
  if (e.state === 'aim') {
    // the warning line: dashed while it tracks, solid and red once it has locked
    const locked = e.stateT > 1.0 - 0.35;
    ctx.save();
    ctx.rotate(e.angle);
    ctx.strokeStyle = locked ? COLORS.danger : 'rgba(255, 122, 47, 0.55)';
    ctx.lineWidth = locked ? 3 : 1.5;
    if (!locked) ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(e.r, 0);
    ctx.lineTo(1200, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.rotate(e.angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(e.r * 1.5, 0);
  ctx.lineTo(-e.r, e.r * 0.85);
  ctx.lineTo(-e.r * 0.45, 0);
  ctx.lineTo(-e.r, -e.r * 0.85);
  ctx.closePath();
  ctx.fill();
  if (e.state === 'dash') {
    ctx.fillStyle = 'rgba(255, 160, 90, 0.5)';
    ctx.fillRect(-e.r * 4, -3, e.r * 3, 6);
  }
}

function drawSplitter(ctx, e, color) {
  ctx.rotate(e.angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    ctx.lineTo(Math.cos(a) * e.r, Math.sin(a) * e.r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a0f45';
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU - e.angle * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * e.r * 0.42, Math.sin(a) * e.r * 0.42, e.r * 0.26, 0, TAU);
    ctx.fill();
  }
}

function drawWarden(ctx, e, color) {
  const hurt = 1 - e.hp / e.maxHp;
  for (let layer = 0; layer < 3; layer++) {
    const r = e.r * (1 - layer * 0.28);
    ctx.save();
    ctx.rotate(e.angle * (layer % 2 ? -1.4 : 1) + layer);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = layer === 0 ? '#123d1c' : layer === 1 ? '#1f6b30' : color;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  // cracks open as it is hurt
  ctx.strokeStyle = '#eaffef';
  ctx.lineWidth = 2;
  const cracks = Math.floor(hurt * 8);
  for (let i = 0; i < cracks; i++) {
    const a = i * 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * e.r * 0.3, Math.sin(a) * e.r * 0.3);
    ctx.lineTo(Math.cos(a + 0.3) * e.r * 0.7, Math.sin(a + 0.3) * e.r * 0.7);
    ctx.lineTo(Math.cos(a + 0.1) * e.r * 0.98, Math.sin(a + 0.1) * e.r * 0.98);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 7 + hurt * 6, 0, TAU);
  ctx.fill();
}

function drawShots(ctx, world) {
  ctx.strokeStyle = COLORS.shot;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const s of world.shots) {
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.018, s.y - s.vy * 0.018);
  }
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawMoth(ctx, world) {
  const p = world.player;
  if (p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0) return; // blinks while it cannot be hit
  const heat = world.score.heat / 100;
  const glowR = 40 + heat * 50;
  ctx.globalCompositeOperation = 'lighter';
  const glow = glowSprite(heat > 0.8 ? '#ffffff' : COLORS.moth, Math.round(glowR / 5) * 5);
  ctx.drawImage(glow, p.x - glow.width / 2, p.y - glow.height / 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt * 0.25);
  const flap = 0.75 + Math.sin(world.time * 28) * 0.25;
  const wing = heat > 0.8 ? COLORS.mothHot : COLORS.moth;
  const r = PLAYER.bodyRadius;
  for (const s of [-1, 1]) {
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.ellipse(s * r * 0.75 * flap, -r * 0.2, r * 0.95 * flap, r * 0.6, s * -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 180, 80, 0.85)';
    ctx.beginPath();
    ctx.ellipse(s * r * 0.55 * flap, r * 0.5, r * 0.55 * flap, r * 0.4, s * 0.6, 0, TAU);
    ctx.fill();
    // the eye spots on the wings
    ctx.fillStyle = '#3a1d05';
    ctx.beginPath();
    ctx.arc(s * r * 0.85 * flap, -r * 0.25, 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#4a2a08';
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.5, r * 0.75, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = wing;
  ctx.lineWidth = 1.5;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.6);
    ctx.quadraticCurveTo(s * 5, -r * 1.2, s * 9, -r * 1.25);
    ctx.stroke();
  }
  ctx.restore();
  // the core, the only part that can be hit: always drawn, ringed by the graze zone when focused
  ctx.fillStyle = COLORS.core;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = COLORS.danger;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (p.focus) {
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.45)';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, GRAZE.radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // the aim tick
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.aim) * 24, p.y + Math.sin(p.aim) * 24);
  ctx.lineTo(p.x + Math.cos(p.aim) * 34, p.y + Math.sin(p.aim) * 34);
  ctx.stroke();
}

function drawBullets(ctx, world) {
  ctx.globalCompositeOperation = 'lighter';
  for (const b of world.bullets) {
    const img = bulletSprite(b.color, b.r);
    ctx.drawImage(img, b.x - img.width / 2, b.y - img.height / 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  // a white core on top of the glow so every bullet's hit edge reads clearly
  ctx.fillStyle = COLORS.bulletCore;
  ctx.beginPath();
  for (const b of world.bullets) {
    ctx.moveTo(b.x + b.r * 0.5, b.y);
    ctx.arc(b.x, b.y, b.r * 0.5, 0, TAU);
  }
  ctx.fill();
}

function drawEffects(ctx, world) {
  const fx = world.effects;
  ctx.globalCompositeOperation = 'lighter';
  for (const p of fx.sparks) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  for (const r of fx.rings) {
    const k = 1 - r.life / r.max;
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius * (0.2 + 0.8 * k), 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.textAlign = 'center';
  for (const t of fx.texts) {
    ctx.globalAlpha = Math.min(1, t.life / t.max * 2);
    ctx.font = `800 ${t.size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.fillStyle = '#05040d';
    ctx.fillText(t.text, t.x + 1.5, t.y + 1.5);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

