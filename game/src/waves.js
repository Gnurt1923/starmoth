// What each wave sends, and when. The first five waves teach: each brings in one new enemy, named
// on the wave banner with its rule. From wave 6 a growing budget buys a random mix, and every
// fifth wave is the Warden. A wave comes in groups: the next group arrives on its time or at once
// when the field is clear, so a fast player is never left waiting.
import { FIELD, WAVE } from './config.js';
import { dist2 } from './rng.js';

const COST = { mite: 1, spinner: 3, lancer: 3, splitter: 4 };

const INTRO = {
  1: { kind: 'mite', text: 'MITE  drifts after you, spits aimed shots' },
  2: { kind: 'spinner', text: 'SPINNER  turns arms of light, rests between bursts' },
  3: { kind: 'lancer', text: 'LANCER  locks a line on you, then charges along it' },
  4: { kind: 'splitter', text: 'SPLITTER  rings the field, bursts into three Mites' },
  5: { kind: 'warden', text: 'WARDEN  the hive guard: three phases as its shell cracks' },
};

const OPENING = {
  1: [['mite', 'mite', 'mite'], ['mite', 'mite', 'mite']],
  2: [['spinner', 'mite', 'mite'], ['spinner', 'mite', 'mite', 'mite']],
  3: [['lancer', 'mite', 'mite'], ['spinner', 'lancer', 'mite', 'mite']],
  4: [['splitter', 'mite', 'mite'], ['splitter', 'lancer', 'mite', 'mite']],
};

export function isBossWave(wave) {
  return wave % WAVE.bossEvery === 0;
}

export function waveIntro(wave) {
  return INTRO[wave] ?? null;
}

/** The groups of a wave: [{ at: seconds after the banner, kinds: [...] }]. */
export function planWave(wave, rng) {
  if (isBossWave(wave)) {
    const escorts = wave >= 10 ? [['mite', 'mite', 'lancer']] : [];
    return [{ at: 0, kinds: ['warden'] }, ...escorts.map((kinds, i) => ({ at: 6 + i * 6, kinds }))];
  }
  if (OPENING[wave]) return OPENING[wave].map((kinds, i) => ({ at: i * 7, kinds }));
  let budget = Math.round(8 + wave * 2.2);
  const groups = [];
  const nGroups = wave < 12 ? 3 : 4;
  const kinds = ['mite', 'spinner', 'lancer', 'splitter'];
  for (let g = 0; g < nGroups; g++) {
    const share = Math.ceil(budget / (nGroups - g));
    const group = [];
    let spent = 0;
    while (spent < share) {
      const kind = rng.chance(0.35) ? 'mite' : rng.pick(kinds);
      if (spent + COST[kind] > share + 1) {
        group.push('mite');
        spent += 1;
        continue;
      }
      group.push(kind);
      spent += COST[kind];
    }
    budget -= spent;
    groups.push({ at: g * 6.5, kinds: group });
  }
  return groups;
}

/** A spawn point for a new enemy: on the field's rim, well away from the moth. */
export function spawnPoint(kind, player, rng) {
  if (kind === 'warden') return { x: FIELD.w / 2, y: FIELD.top + 110 };
  for (let tries = 0; tries < 20; tries++) {
    const side = rng.int(0, 3);
    const inset = 50;
    let x;
    let y;
    if (side === 0) {
      x = rng.range(inset, FIELD.w - inset);
      y = FIELD.top + inset;
    } else if (side === 1) {
      x = FIELD.w - inset;
      y = rng.range(FIELD.top + inset, FIELD.h * 0.7);
    } else if (side === 2) {
      x = inset;
      y = rng.range(FIELD.top + inset, FIELD.h * 0.7);
    } else {
      x = rng.range(inset, FIELD.w - inset);
      y = rng.range(FIELD.top + inset, FIELD.top + 200);
    }
    if (dist2(x, y, player.x, player.y) > 260 * 260) return { x, y };
  }
  return { x: FIELD.w / 2, y: FIELD.top + 60 };
}

/** How much faster bullets fly and enemies fire on a given wave. */
export function waveScale(wave) {
  return {
    speed: Math.min(WAVE.maxScale, 1 + (wave - 1) * WAVE.speedPerWave),
    fire: Math.min(WAVE.maxScale, 1 + (wave - 1) * WAVE.fireRatePerWave),
  };
}
