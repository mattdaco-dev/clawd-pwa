import { FRAME_W } from './sprites.js';
import { CLAWD } from './gba-palette.js';

export const BODY = '#d77757';

const INKS = {
  E: '#1d1d1b',
  K: '#2a2725',
  W: '#ffffff',
  G: '#8f8b82',
  L: '#c9c5b9',
  R: '#e5484d',
  B: '#3b6fd8',
  N: '#2f4a8a',
  H: '#9a6b3f',
  Y: '#f2c14e',
  S: '#bfe0ff',
  // Office furniture
  O: '#d1a06a',
  D: '#8a5d3b',
  A: '#b8b3a7',
  P: '#6aa863',
  Q: '#3f7a44',
  // Upholstery and pots, light and dark tone of each fabric
  I: '#5b7bb0',
  T: '#c8664a',
  U: '#8f4632',
  M: '#d9a441',
  V: '#a07425',
  F: '#8fae8b',
  J: '#5c7a59',
  X: '#d9a0a0',
  Z: '#a56b6b',
  // Sword blade, a warm cream like Kirby's
  w: '#f6ecd2',
  // Pumpkins
  o: '#e98a2f',
  n: '#b5611d',
  // Halloween purple, Christmas greenery
  v: '#6e4a9e',
  g: '#2f6b3a',
  // Easter pastels, and the light blue of the Luxembourg flag
  q: '#f4b6c8',
  y: '#f6e08a',
  b: '#a9cdee',
  l: '#b5dfa6',
  c: '#00a1de',
  // Portal gun: the blue and the orange portal
  e: '#27a7ff',
  f: '#ff9a1f',
};

const rgb = (colour) => {
  if (colour[0] === '#') {
    const n = parseInt(colour.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  return colour.match(/\d+/g).slice(0, 3).map(Number);
};
const css = (c) => `rgb(${c.map(Math.round).join(', ')})`;
const mix = (colour, target, amount) => css(rgb(colour).map((c, i) => c + (target[i] - c) * amount));

function lighten(hex, amount) {
  return mix(hex, [255, 255, 255], amount);
}

// GBA tones of any colour (see gba-palette.js): h highlight, l light, d dark,
// o outline (a dark shade of the colour, never black). Darker tones lean warm,
// lighter ones cool a little less, like the hand-made ramps.
export function toneOf(colour, tone) {
  switch (tone) {
    case 'h': return mix(colour, [255, 250, 240], 0.45);
    case 'l': return mix(colour, [255, 248, 236], 0.22);
    case 'd': return mix(colour, [40, 20, 40], 0.3);
    case 'o': return mix(colour, [24, 12, 20], 0.62);
    default: return colour;
  }
}

// Body tones by frame key; a costume recolours the body through these.
const BODY_TONE = { Ch: 'h', Cl: 'l', C: '', Cd: 'd', Co: 'o' };
export const bodyTone = (colour, key) => toneOf(colour, BODY_TONE[key]);

// Light, dark and outline keys for every ink (see gbaPass in sprites.js).
const TONED = Object.fromEntries(Object.entries(INKS).flatMap(([k, c]) =>
  ['l', 'd', 'o'].map((t) => [`${k}${t}`, toneOf(c, t)])));

const SUB_BODY = (c) => lighten(c, 0.38);

export const PALETTES = {
  main: { ...INKS, ...TONED, C: BODY, Ch: CLAWD.hi, Cl: CLAWD.light, Cd: CLAWD.dark, Co: CLAWD.line },
  sub: {
    ...INKS,
    ...TONED,
    C: SUB_BODY(BODY),
    Ch: SUB_BODY(CLAWD.hi),
    Cl: SUB_BODY(CLAWD.light),
    Cd: SUB_BODY(CLAWD.dark),
    // A lighter outline than the body's ramp, so it still reads as one.
    Co: lighten(CLAWD.line, 0.2),
  },
};

export function drawFrame(ctx, frame, x, y, scale, palette, flip = false) {
  for (const [px, py, c] of frame) {
    ctx.fillStyle = palette[c];
    const fx = flip ? FRAME_W - 1 - px : px;
    ctx.fillRect(x + fx * scale, y + py * scale, scale, scale);
  }
}

export function frameIndex(anim, ms) {
  // rAF timestamps can predate a performance.now() taken in the same frame.
  const i = Math.max(0, Math.floor((ms * anim.fps) / 1000));
  return anim.loop ? i % anim.frames.length : Math.min(i, anim.frames.length - 1);
}

export function cycleDone(anim, ms, cycles = 1) {
  return (ms * anim.fps) / 1000 >= anim.frames.length * cycles;
}

// Sizes a canvas to its CSS box at device resolution and returns its context.
export function fitCanvas(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
