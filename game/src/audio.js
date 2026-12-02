// Every sound is synthesised on the spot with Web Audio (no sound files): a soft tick for the
// shots, a rising chime for each graze (higher as the multiplier climbs), thumps for kills and
// hits, a swell for a burst. The context starts on the first key or click, as browsers require.
// M mutes.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let lastShot = 0;
  let lastGraze = 0;

  function ensure() {
    if (ctx) return ctx.state === 'running';
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, { type = 'sine', gain = 0.3, slide = 0, delay = 0 } = {}) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, gain = 0.3, cutoff = 1200) {
    if (!ctx || muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(master);
    src.start();
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state !== 'running') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** React to the world's events for this step. */
    play(events, mult) {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      for (const e of events) {
        switch (e.type) {
          case 'shoot':
            if (now - lastShot > 0.07) {
              lastShot = now;
              tone(880, 0.04, { type: 'square', gain: 0.03, slide: 0.7 });
            }
            break;
          case 'graze':
            if (now - lastGraze > 0.03) {
              lastGraze = now;
              tone(520 + mult * 120, 0.08, { type: 'triangle', gain: 0.12, slide: 1.5 });
            }
            break;
          case 'multiplier':
            tone(660, 0.12, { type: 'triangle', gain: 0.2 });
            tone(990, 0.18, { type: 'triangle', gain: 0.2, delay: 0.08 });
            break;
          case 'kill':
            noise(e.kind === 'warden' ? 1.2 : 0.18, e.kind === 'warden' ? 0.6 : 0.25, e.kind === 'warden' ? 600 : 1800);
            tone(e.kind === 'warden' ? 90 : 220, 0.2, { type: 'sawtooth', gain: 0.08, slide: 0.4 });
            break;
          case 'hit':
            noise(0.5, 0.5, 900);
            tone(300, 0.5, { type: 'sawtooth', gain: 0.2, slide: 0.2 });
            break;
          case 'burst':
            tone(220, 0.6, { type: 'sine', gain: 0.35, slide: 4 });
            noise(0.6, 0.3, 3000);
            break;
          case 'burst-empty':
            tone(140, 0.08, { type: 'square', gain: 0.06 });
            break;
          case 'lance':
            tone(400, 0.25, { type: 'sawtooth', gain: 0.06, slide: 2.2 });
            break;
          case 'wave':
          case 'clear':
            tone(440, 0.15, { type: 'triangle', gain: 0.15 });
            tone(660, 0.25, { type: 'triangle', gain: 0.15, delay: 0.12 });
            break;
          case 'boss':
          case 'phase':
            tone(110, 0.8, { type: 'sawtooth', gain: 0.15, slide: 0.5 });
            break;
          case 'life':
            [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.15, { type: 'triangle', gain: 0.15, delay: i * 0.08 }));
            break;
          case 'over':
            [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.2, delay: i * 0.18 }));
            break;
        }
      }
    },
  };
}
