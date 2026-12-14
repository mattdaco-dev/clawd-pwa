// Little 8-bit sounds for the interface and the Clawds, made on the spot with
// the Web Audio API: no files. Off with the « Interface sounds » setting.
// Browsers keep audio muted until the page gets a click or a key: sounds
// asked for before that are dropped.

let ctx = null;
let enabled = true;
const lastPlayed = new Map();
const THROTTLE = 70; // ms: the same sound asked again sooner is dropped
const MASTER = 0.5;

export function setSfx(on) {
  enabled = on;
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// A first gesture unlocks the audio, in this window and in a floating one.
export function unlockOn(win) {
  const unlock = () => audio();
  win.addEventListener('pointerdown', unlock, { capture: true });
  win.addEventListener('keydown', unlock, { capture: true });
}
unlockOn(window);

// One note: a wave sliding from f0 to f1 Hz, with a quick attack and decay.
function tone(a, t, { type = 'square', f0, f1 = f0, dur, vol = 0.05, slide = 'exp' }) {
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) {
    if (slide === 'exp') osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    else osc.frequency.linearRampToValueAtTime(f1, t + dur);
  }
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol * MASTER, t + Math.min(0.01, dur / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// A burst of noise through a filter: puffs, claps, thuds, scribbles.
let noiseBuffer = null;
function noise(a, t, { dur, vol = 0.05, filter = 'bandpass', freq = 1200, q = 1 }) {
  if (!noiseBuffer) {
    noiseBuffer = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = a.createBufferSource();
  src.buffer = noiseBuffer;
  const f = a.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  const gain = a.createGain();
  gain.gain.setValueAtTime(vol * MASTER, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(gain).connect(a.destination);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

const notes = (a, t, list, opts) => list.forEach(([f, at, dur = 0.08], i) => tone(a, t + at, { f0: f, dur, ...opts, ...(list[i][3] ?? {}) }));
const jitter = (f, spread = 0.08) => f * (1 + (Math.random() * 2 - 1) * spread);

// The catalog: [label, what plays it, how it sounds].
export const SOUNDS = {
  menuOpen: ['Menu opens', 'menu button', (a, t) => notes(a, t, [[523, 0, 0.05], [784, 0.05, 0.07]], { vol: 0.035 })],
  menuClose: ['Menu closes', 'menu button', (a, t) => notes(a, t, [[784, 0, 0.05], [523, 0.05, 0.07]], { vol: 0.03 })],
  panelOpen: ['Trophies open', 'trophy button', (a, t) => notes(a, t, [[1047, 0, 0.05], [1319, 0.04, 0.05], [1568, 0.08, 0.12]], { type: 'triangle', vol: 0.06 })],
  panelClose: ['Trophies close', 'trophy button', (a, t) => notes(a, t, [[1319, 0, 0.05], [988, 0.05, 0.08]], { type: 'triangle', vol: 0.05 })],
  tab: ['Tab', 'trophy panel tabs', (a, t) => tone(a, t, { type: 'triangle', f0: 1568, dur: 0.04, vol: 0.04 })],
  pop: ['Bubble pops out', 'a gain leaves a Clawd', (a, t) => tone(a, t, { type: 'sine', f0: jitter(380), f1: jitter(900), dur: 0.07, vol: 0.07 })],
  coin: ['Bubble lands', 'a gain reaches its counter', (a, t) => notes(a, t, [[jitter(988, 0.03), 0, 0.04], [jitter(1319, 0.03), 0.04, 0.09]], { vol: 0.025 })],
  hover: ['Hop', 'pointer over a Clawd', (a, t) => tone(a, t, { type: 'triangle', f0: 600, f1: 900, dur: 0.05, vol: 0.025 })],
  boing: ['Jump', 'click on a Clawd', (a, t) => tone(a, t, { type: 'triangle', f0: 180, f1: 620, dur: 0.16, vol: 0.08 })],
  grab: ['Picked up', 'drag a Clawd', (a, t) => {
    tone(a, t, { f0: 500, f1: 1300, dur: 0.12, vol: 0.04 });
    tone(a, t + 0.1, { f0: 1300, f1: 1100, dur: 0.08, vol: 0.03 });
  }],
  squeak: ['Struggles', 'held in the air', (a, t) => tone(a, t, { f0: jitter(900, 0.15), f1: jitter(1400, 0.15), dur: 0.07, vol: 0.025 })],
  fall: ['Falls', 'let go', (a, t) => tone(a, t, { type: 'sine', f0: 1400, f1: 500, dur: 0.25, vol: 0.05 })],
  thud: ['Lands', 'back on the floor', (a, t) => {
    tone(a, t, { type: 'sine', f0: 160, f1: 50, dur: 0.14, vol: 0.18 });
    noise(a, t, { dur: 0.08, vol: 0.12, filter: 'lowpass', freq: 500 });
  }],
  grumble: ['Swears at you', 'after landing', (a, t) => {
    for (let i = 0; i < 9; i++) {
      const f = 140 + Math.random() * 160;
      tone(a, t + i * 0.085, { type: i % 2 ? 'square' : 'sawtooth', f0: f, f1: f * (0.7 + Math.random() * 0.6), dur: 0.07, vol: 0.035, slide: 'lin' });
    }
  }],
  arrive: ['Arrives', 'a session or a subagent starts', (a, t) => {
    noise(a, t, { dur: 0.15, vol: 0.06, freq: 1800 });
    tone(a, t + 0.05, { type: 'triangle', f0: 523, f1: 1047, dur: 0.12, vol: 0.05 });
  }],
  leave: ['Leaves', 'a session or a subagent ends', (a, t) => {
    noise(a, t, { dur: 0.18, vol: 0.06, freq: 1200 });
    tone(a, t + 0.03, { type: 'triangle', f0: 1047, f1: 392, dur: 0.16, vol: 0.05 });
  }],
  celebrate: ['Celebrates', 'Stop after some work', (a, t) => notes(a, t, [[523, 0, 0.07], [659, 0.07, 0.07], [784, 0.14, 0.07], [1047, 0.21, 0.2]], { type: 'triangle', vol: 0.06 })],
  oops: ['Oops', 'a tool failed', (a, t) => {
    tone(a, t, { f0: 440, f1: 160, dur: 0.16, vol: 0.05 });
    tone(a, t + 0.18, { type: 'triangle', f0: 330, f1: 300, dur: 0.1, vol: 0.04 });
  }],
  commit: ['Commit', 'git commit went through', (a, t) => {
    noise(a, t, { dur: 0.05, vol: 0.08, filter: 'lowpass', freq: 800 });
    notes(a, t + 0.08, [[1319, 0, 0.12], [988, 0.12, 0.22]], { type: 'triangle', vol: 0.06 });
  }],
  'tests-green': ['Tests pass', 'a green test run', (a, t) => notes(a, t, [[784, 0, 0.06], [988, 0.06, 0.06], [1175, 0.12, 0.06], [1568, 0.18, 0.16]], { type: 'square', vol: 0.03 })],
  'tests-red': ['Tests fail', 'a red test run', (a, t) => {
    tone(a, t, { type: 'sawtooth', f0: 330, f1: 294, dur: 0.22, vol: 0.04, slide: 'lin' });
    tone(a, t + 0.26, { type: 'sawtooth', f0: 277, f1: 220, dur: 0.4, vol: 0.04, slide: 'lin' });
  }],
  'high-five': ['High five', 'two Clawds slap hands', (a, t) => {
    noise(a, t, { dur: 0.06, vol: 0.14, filter: 'highpass', freq: 1800 });
    noise(a, t + 0.015, { dur: 0.04, vol: 0.08, freq: 3000 });
  }],
  handoff: ['Hands its report over', 'a subagent is done', (a, t) => {
    noise(a, t, { dur: 0.12, vol: 0.05, freq: 4000, q: 0.7 });
    tone(a, t + 0.1, { type: 'triangle', f0: 880, f1: 1175, dur: 0.1, vol: 0.04 });
  }],
  summon: ['Summons', 'a subagent rises from a pentacle', (a, t) => tone(a, t, { type: 'sawtooth', f0: 70, f1: 220, dur: 0.9, vol: 0.03 })],
  clank: ['Sword clash', 'a duel', (a, t) => {
    tone(a, t, { f0: 2093, f1: 1760, dur: 0.07, vol: 0.02 });
    noise(a, t, { dur: 0.05, vol: 0.05, filter: 'highpass', freq: 3500 });
  }],
  wipe: ['Memory wipe', '/clear', (a, t) => {
    for (let i = 0; i < 6; i++) noise(a, t + 0.3 + i * 0.09, { dur: 0.06, vol: 0.06, freq: 2400 + (i % 2) * 900, q: 3 });
  }],
};

// Which animation of a Clawd sounds like what.
export const ANIM_SOUNDS = {
  celebrate: 'celebrate',
  oops: 'oops',
  commit: 'commit',
  'tests-green': 'tests-green',
  'tests-red': 'tests-red',
  'high-five': 'high-five',
  handoff: 'handoff',
  summon: 'summon',
  'sword-strike': 'clank',
  grumble: 'grumble',
};

// Plays a sound now, or after `delay` seconds. `force` plays it even when the
// setting is off (the gallery's sound board).
export function play(name, { delay = 0, force = false } = {}) {
  if (!enabled && !force) return;
  const sound = SOUNDS[name];
  if (!sound) return;
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? -Infinity) < THROTTLE) return;
  const a = audio();
  if (!a || a.state !== 'running') return;
  lastPlayed.set(name, now);
  try {
    sound[2](a, a.currentTime + 0.01 + delay);
  } catch {}
}
