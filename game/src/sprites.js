// Pre-drawn glow sprites: a bullet is a soft coloured halo around a hot white core, drawn once per
// colour onto a small offscreen canvas and then stamped, so hundreds of bullets stay cheap.

const cache = new Map();

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

/** A bullet sprite for `color` at radius `r` (the drawn image is 4r across, the halo included). */
export function bulletSprite(color, r) {
  const key = `${color}|${r}`;
  let c = cache.get(key);
  if (c) return c;
  const size = Math.ceil(r * 4) * 2;
  c = makeCanvas(size);
  const g = c.getContext('2d');
  const m = size / 2;
  const halo = g.createRadialGradient(m, m, r * 0.4, m, m, m);
  halo.addColorStop(0, color);
  halo.addColorStop(0.35, color + 'aa');
  halo.addColorStop(1, color + '00');
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);
  g.beginPath();
  g.arc(m, m, r, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  g.beginPath();
  g.arc(m, m, r * 0.55, 0, Math.PI * 2);
  g.fillStyle = '#fff6fa';
  g.fill();
  cache.set(key, c);
  return c;
}

/** A soft round glow, white at the centre fading to `color` and then to nothing. */
export function glowSprite(color, radius) {
  const key = `glow|${color}|${radius}`;
  let c = cache.get(key);
  if (c) return c;
  const size = Math.ceil(radius) * 2;
  c = makeCanvas(size);
  const g = c.getContext('2d');
  const m = size / 2;
  const grad = g.createRadialGradient(m, m, 0, m, m, m);
  grad.addColorStop(0, color + 'cc');
  grad.addColorStop(0.4, color + '44');
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  cache.set(key, c);
  return c;
}
