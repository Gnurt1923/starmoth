// Boot and the one loop. Input is read every frame and the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one). Four screens: the title (an autopilot flies a
// demo run behind it), play, paused (P, Esc, or the window losing focus) and game over, from
// which Enter, R or a click starts a new run at once.
//
// ?seed=N fixes the run's random waves. ?shot=title|play|boss|over (with &seed=N) stages that
// scene instead of running the loop, paints it and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, PHASE_OVER, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './hud.js';
import { createAudio } from './audio.js';
import { createPilot } from './pilot.js';
import { multiplier, loadBest, saveBest } from './scoring.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const fixedSeed = params.has('seed') ? Number(params.get('seed')) >>> 0 : null;
const renderer = createRenderer(canvas);
const ui = { screen: SCREEN_TITLE, best: loadBest(BEST_KEY), newBest: false, muted: false, time: 0, showWorld: true, showPlayer: true };

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, fixedSeed ?? 1);
  ui.screen = staged.screen;
  ui.time = 0.4;
  // a fresh browser: the staged run's own score is the best there is
  if (staged.screen === SCREEN_OVER) {
    ui.best = staged.world.score.points;
    ui.newBest = true;
  }
  renderer.draw(staged.world, ui);
  requestAnimationFrame(() => {
    renderer.draw(staged.world, ui);
    // the frame as an image, for a headless browser's --dump-dom to hand to the screenshot script
    document.body.dataset.frame = canvas.toDataURL('image/png');
    window.__shotReady = true;
  });
} else {
  start();
}

function newSeed() {
  return fixedSeed ?? ((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0);
}

function start() {
  const input = createInput(canvas, renderer.toField);
  const audio = createAudio();
  const demoPilot = createPilot({ horizon: 0.3, greed: 2 });
  let world = createWorld(newSeed());
  let overT = 0;
  let last = performance.now();
  let acc = 0;

  const say = (msg) => {
    if (status.textContent !== msg) status.textContent = msg;
  };

  function begin() {
    world = createWorld(newSeed());
    ui.screen = SCREEN_PLAY;
    ui.newBest = false;
    acc = 0;
    say('Wave 1. Fly close to the light.');
  }

  function endRun() {
    ui.screen = SCREEN_OVER;
    overT = 0;
    if (world.score.points > ui.best) {
      ui.best = world.score.points;
      ui.newBest = true;
      saveBest(BEST_KEY, ui.best);
    }
    say(`Game over. Final score ${world.score.points}, wave ${world.wave}.`);
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    ui.time += dt;
    const c = input.read();
    if (c.any) audio.unlock();
    if (c.mute) ui.muted = audio.toggleMute();

    if (ui.screen === SCREEN_TITLE) {
      if (c.confirm) begin();
      else {
        acc += dt;
        while (acc >= STEP) {
          stepWorld(world, demoPilot.controls(world), STEP);
          acc -= STEP;
          // the demo run restarts itself when the autopilot is downed
          if (world.phase === PHASE_OVER) world = createWorld(newSeed());
        }
      }
    } else if (ui.screen === SCREEN_PLAY) {
      if (c.pause || c.blur) ui.screen = SCREEN_PAUSED;
      else {
        acc += dt;
        let burst = c.burst;
        while (acc >= STEP) {
          // a burst press counts once, on the first step of the frame
          stepWorld(world, { ...c, burst }, STEP);
          burst = false;
          audio.play(world.events, multiplier(world.score));
          for (const e of world.events) {
            if (e.type === 'wave') say(`Wave ${e.wave}`);
            if (e.type === 'hit') say(`Hit. ${world.player.lives} lives left.`);
          }
          acc -= STEP;
          if (world.phase === PHASE_OVER) {
            endRun();
            break;
          }
        }
      }
    } else if (ui.screen === SCREEN_PAUSED) {
      if (c.pause || c.confirm) {
        ui.screen = SCREEN_PLAY;
        last = now;
      }
    } else if (ui.screen === SCREEN_OVER) {
      overT += dt;
      stepWorld(world, c, dt);
      // a short guard so the shot button held at the moment of death does not skip the screen
      if (c.confirm && overT > 0.35) begin();
    }
    renderer.draw(world, ui);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
