// Keyboard and mouse, read into one controls object each frame: the same shape the autopilot
// (pilot.js) fills in, so the world never knows who is flying. Movement is WASD or the arrows,
// Shift flies slow and precise, the mouse aims and its left button (or Space, Z or J) fires; E,
// X or the right button bursts. With no mouse in play, the moth aims itself at the nearest enemy.
// Presses (confirm, pause, mute, burst) are latched so a tap shorter than a frame is never lost.

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};
const FIRE_KEYS = new Set(['Space', 'KeyZ', 'KeyJ']);
const BURST_KEYS = new Set(['KeyE', 'KeyX', 'KeyK']);
const CONFIRM_KEYS = new Set(['Enter', 'Space', 'KeyR']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(canvas, toField) {
  const down = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, used: false, fire: false };

  const press = (name) => pressed.add(name);

  window.addEventListener('keydown', (e) => {
    if (MOVE_KEYS[e.code] || FIRE_KEYS.has(e.code) || e.code === 'Tab') e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    if (CONFIRM_KEYS.has(e.code)) press('confirm');
    if (PAUSE_KEYS.has(e.code)) press('pause');
    if (BURST_KEYS.has(e.code)) press('burst');
    if (e.code === 'KeyM') press('mute');
    press('any');
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => {
    down.clear();
    mouse.fire = false;
    press('blur');
  });

  const track = (e) => {
    const p = toField(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.used = true;
  };
  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerdown', (e) => {
    track(e);
    if (e.button === 2) press('burst');
    else {
      mouse.fire = true;
      press('confirm');
    }
    press('any');
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button !== 2) mouse.fire = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** The controls for this frame; presses are consumed by the read. */
    read() {
      let mx = 0;
      let my = 0;
      for (const code of down) {
        const m = MOVE_KEYS[code];
        if (m) {
          mx += m[0];
          my += m[1];
        }
      }
      let fire = mouse.fire;
      for (const code of FIRE_KEYS) if (down.has(code)) fire = true;
      const controls = {
        moveX: Math.sign(mx),
        moveY: Math.sign(my),
        focus: down.has('ShiftLeft') || down.has('ShiftRight'),
        fire,
        aimX: mouse.used ? mouse.x : null,
        aimY: mouse.used ? mouse.y : null,
        burst: pressed.has('burst'),
        confirm: pressed.has('confirm'),
        pause: pressed.has('pause'),
        mute: pressed.has('mute'),
        any: pressed.has('any'),
        blur: pressed.has('blur'),
      };
      pressed.clear();
      return controls;
    },
  };
}
