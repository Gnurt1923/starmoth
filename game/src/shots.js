// The screenshot scenes behind ?shot=play|title|boss|over (with &seed=N). Each one plays the real
// rules forward from a fresh world, flown by the autopilot, for a fixed number of steps, so the
// frame is what a run really looks like and the same seed always gives the same picture.
import { STEP } from './config.js';
import { createPilot } from './pilot.js';
import { createWorld, PHASE_FIGHT, PHASE_OVER, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './hud.js';

function run(world, pilot, seconds, until) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, pilot.controls(world), STEP);
    if (until && until(world)) return true;
  }
  return false;
}

/** Plays forward to the scene `name`; returns { world, screen } for the renderer. */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name === 'title') {
    run(world, createPilot({ horizon: 0.25 }), 9);
    return { world, screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // a strong pilot deep into a busy wave: heat up, multiplier climbing
    const pilot = createPilot({ horizon: 0.25, greed: 3, burstAt: 101 });
    run(world, pilot, 240, (w) => w.wave >= 7);
    run(world, pilot, 40, (w) => w.phase === PHASE_FIGHT && w.bullets.length > 70 && w.score.heat > 45 && w.enemies.length >= 4);
    return { world, screen: SCREEN_PLAY };
  }
  if (name === 'boss') {
    const pilot = createPilot({ horizon: 0.25, greed: 2 });
    run(world, pilot, 300, (w) => w.wave === 5 && w.enemies.some((e) => e.kind === 'warden' && e.hp < e.maxHp * 0.55));
    return { world, screen: SCREEN_PLAY };
  }
  // over: a pilot that judges the bullets too far ahead (it reads every lane as blocked and
  // freezes), flown until the run ends
  const pilot = createPilot({ horizon: 0.8, greed: 4 });
  run(world, pilot, 900, (w) => w.phase === PHASE_OVER);
  run(world, pilot, 1.2);
  return { world, screen: SCREEN_OVER };
}
