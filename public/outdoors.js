import { drawSprite } from './pixels.js';
import { flicker } from './seasons.js';
import {
  BLACK, BLUE, DARK_METAL, DARK_WOOD, GLASS, GOLD, GRASS, GREEN, LEAF, METAL, ORANGE, PINK, PURPLE,
  RED, SAND, SNOW, SOIL, STONE, WATER, WHITE, WOOD, YELLOW,
} from './gba-palette.js';

export const WORLDS = { ville: 'City', village: 'Village', campagne: 'Countryside', mer: 'Seaside', espace: 'Spaceship' };

export function worldOfDay(date, salt = '') {
  const text = `${salt}${date.toDateString()}`;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  const keys = Object.keys(WORLDS);
  return keys[(h >>> 0) % keys.length];
}

// ---------------------------------------------------------------- colours
// Outdoor ramps on top of gba-palette.js (same keys: hi to line).

const AUTUMN = { hi: '#ffe08a', light: '#f8b048', mid: '#e07c2c', dark: '#b0521e', deep: '#7a3414', line: '#401a08' };
const SPRING = { hi: '#e0ffb0', light: '#a0e070', mid: '#6cc050', dark: '#3c8c38', deep: '#28602a', line: '#163a18' };
// Snow on the lit side of the crown, frosted leaves under it.
const FROST = { hi: SNOW.hi, light: SNOW.light, mid: '#c4d8dc', dark: '#5c8c74', deep: '#3a6450', line: '#1c3428' };
const FIR = { hi: '#9ad88a', light: '#5ca866', mid: '#3c8450', dark: '#2a6440', deep: '#1c4630', line: '#0e2618' };
const DIRT = { hi: '#f4dcac', light: '#e4c690', mid: '#d2ac78', dark: '#b48c5c', deep: '#8c6a44', line: '#5a4028' };
const ASPHALT = { hi: '#8a8c94', light: '#74767e', mid: '#66686f', dark: '#585a61', deep: '#45474d', line: '#2a2b30' };
const PAVING = { light: '#eeeadf', mid: '#e0dace', speck: '#d6cfc0', seam: '#bdb5a5' };
const HULL = { hi: '#b4bacc', light: '#959bae', mid: '#7c8296', dark: '#626879', deep: '#454a5a', line: '#1c1f2a' };

// ---------------------------------------------------------------- sprite helpers

// A grid of colours (null = empty) to a sprite, outlined one pixel out in
// `line` when given: the sprite then grows by one pixel on every side.
function cellsOf(grid, line) {
  const h = grid.length;
  const w = grid[0].length;
  const o = line ? 1 : 0;
  const at = (x, y) => grid[y]?.[x] ?? null;
  const cells = [];
  for (let y = -o; y < h + o; y++) {
    for (let x = -o; x < w + o; x++) {
      const c = at(x, y);
      if (c) cells.push([x + o, y + o, c]);
      else if (line && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) cells.push([x + o, y + o, line]);
    }
  }
  return { cells, w: w + 2 * o, h: h + 2 * o };
}

// Painted by code: paint(set, get) on a w×h grid of colours.
function art(w, h, paint, line = null) {
  const grid = Array.from({ length: h }, () => Array(w).fill(null));
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  paint(
    (x, y, c) => {
      x = Math.round(x);
      y = Math.round(y);
      if (inside(x, y)) grid[y][x] = c;
    },
    (x, y) => (inside(x, y) ? grid[y][x] : null),
  );
  return cellsOf(grid, line);
}

// Drawn by hand: rows of palette keys, '.' for nothing.
function pix(rows, palette, line = null) {
  return cellsOf(rows.map((row, y) => [...row].map((k) => {
    if (row.length !== rows[0].length) throw new Error(`row ${y} is ${row.length} wide: ${row}`);
    if (k === '.') return null;
    if (!palette[k]) throw new Error(`no colour for ${k}`);
    return palette[k];
  })), line);
}

// An ellipse lit from the top left: light, mid, dark, then a deep rim at the
// bottom right, and a glint.
function ball(set, cx, cy, rx, ry, r, glint = true) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const s = (dx + dy) * 0.7 + (d - 0.5) * 0.3;
      let c = s < -0.45 ? r.light : s < 0.35 ? r.mid : s < 0.8 ? r.dark : r.deep;
      if (glint && (dx + 0.42) ** 2 + (dy + 0.48) ** 2 < 0.03) c = r.hi;
      set(x, y, c);
    }
  }
}

const memo = (make) => {
  const made = new Map();
  return (key) => {
    if (!made.has(key)) made.set(key, make(key));
    return made.get(key);
  };
};
const mirror = (s) => ({ ...s, cells: s.cells.map(([x, y, c]) => [s.w - 1 - x, y, c]) });

// ---------------------------------------------------------------- tiles
// Ground textures, w×h, wrapped edge to edge; painted as canvas patterns.

function tile(w, h, palette, base, stamps = []) {
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (typeof base === 'function' ? base(x, y) : base)));
  for (const [x, y, shape] of stamps) {
    shape.forEach((r, dy) => [...r].forEach((k, dx) => {
      if (k !== '.') rows[(y + dy) % h][(x + dx) % w] = k;
    }));
  }
  return { w, h, cells: rows.flatMap((r, y) => r.map((k, x) => [x, y, palette[k]])) };
}

const TUFT = ['c.c', 'bcb'];
const DOT = ['b'];
const GLEAM = ['c'];
const TILES = {
  grass: tile(32, 24, { a: '#7ccc5a', b: GRASS.mid, c: '#a0e070' }, 'a',
    [[2, 2, TUFT], [12, 6, TUFT], [5, 13, TUFT], [21, 3, TUFT], [27, 11, TUFT], [17, 18, TUFT], [9, 20, TUFT],
      [14, 1, DOT], [1, 8, DOT], [24, 21, DOT], [30, 4, GLEAM], [19, 12, DOT], [7, 9, GLEAM]]),
  snow: tile(32, 24, { a: SNOW.light, b: '#e6eef8', c: SNOW.hi, d: SNOW.mid }, 'a',
    [[2, 3, ['cbb']], [19, 8, ['.cc', 'bbd']], [8, 15, ['cb']], [26, 18, ['cbb']], [13, 2, GLEAM], [29, 4, ['d']], [4, 21, DOT]]),
  sand: tile(16, 16, { a: SAND.light, b: SAND.mid, c: '#fcf0c4', d: SAND.dark }, 'a',
    [[1, 2, DOT], [6, 1, GLEAM], [11, 3, ['bb']], [3, 7, ['c.', '.b']], [9, 9, DOT], [14, 8, GLEAM], [5, 12, ['bb']],
      [12, 13, ['d']], [0, 14, GLEAM], [8, 5, ['d']]]),
  wetsand: tile(16, 16, { a: SAND.mid, b: SAND.dark, c: SAND.light, d: SAND.deep }, 'a',
    [[2, 3, ['bb']], [10, 2, GLEAM], [6, 9, ['bbb']], [13, 11, DOT], [1, 13, GLEAM], [9, 14, ['d']]]),
  dirt: tile(16, 16, { a: DIRT.light, b: DIRT.mid, c: DIRT.hi, d: DIRT.dark }, 'a',
    [[2, 1, ['cb']], [9, 3, DOT], [13, 6, ['c', 'd']], [4, 8, ['bb']], [10, 11, ['cb', '.d']], [1, 13, DOT], [7, 14, GLEAM]]),
  paving: tile(16, 16, { c: PAVING.light, m: PAVING.mid, n: PAVING.speck, d: PAVING.seam }, (x, y) => {
    const sx = (y >= 8 ? x + 4 : x) % 8;
    const sy = y % 8;
    return sy === 7 || sx === 7 ? 'd' : sy === 0 || sx === 0 ? 'c' : 'm';
  }, [[3, 3, ['n']], [10, 5, ['n.', '.n']], [6, 11, ['n']], [13, 12, ['n']]]),
  asphalt: tile(16, 16, { a: ASPHALT.mid, b: ASPHALT.dark, c: ASPHALT.light }, 'a',
    [[1, 1, DOT], [5, 3, GLEAM], [12, 2, ['bb']], [3, 9, ['cb']], [9, 7, DOT], [14, 10, GLEAM], [7, 13, DOT], [11, 15, ['b']]]),
  gravel: tile(8, 8, { a: '#a29c92', b: '#8c867c', c: '#b8b2a8' }, 'a',
    [[1, 1, DOT], [4, 2, GLEAM], [6, 5, DOT], [2, 6, GLEAM], [5, 7, ['b']]]),
  water: tile(16, 16, { a: WATER.mid, b: WATER.light, c: WATER.hi, d: WATER.dark }, 'a',
    [[1, 2, ['.bb.', 'b..d']], [9, 6, ['.cbb.', 'b...d']], [3, 11, ['.bb', 'b..']], [12, 13, ['bb']], [7, 1, DOT.map(() => 'd')]]),
  shallow: tile(16, 16, { a: WATER.light, b: '#b4e0fa', c: WATER.hi, d: WATER.mid }, 'a',
    [[2, 3, ['.cc.', 'b..d']], [10, 9, ['.bb.', 'b..d']], [5, 13, ['cb']]]),
  pond: tile(16, 16, { a: WATER.mid, b: WATER.light, c: WATER.hi, d: WATER.dark }, 'a',
    [[2, 4, ['bb', '..d']], [10, 10, ['cb.', '..d']]]),
  ice: tile(16, 16, { a: '#c4e0ee', b: '#dcf0f8', c: '#ffffff', d: '#a4c8dc' }, 'a',
    [[2, 2, ['c..', '.b.', '..b']], [9, 8, ['bc']], [5, 12, ['d', '.d']]]),
  plowed: tile(8, 4, { a: SOIL.light, b: SOIL.mid, c: SOIL.dark, d: '#8a6040' }, (x, y) => ['d', 'a', 'b', 'c'][y], [[2, 1, ['b']], [6, 2, ['a']]]),
  wheat: tile(8, 4, { a: GOLD.light, b: GOLD.mid, c: GOLD.dark, d: GOLD.hi }, (x, y) => ['a', 'b', 'b', 'c'][y], [[1, 0, ['d']], [5, 0, ['d', 'a']], [3, 2, ['c']]]),
  crops: tile(8, 4, { a: SOIL.mid, b: SOIL.dark, l: GREEN.light, m: GREEN.mid, d: GREEN.dark }, (x, y) => (y === 3 ? 'b' : 'a'),
    [[0, 0, ['.l.', 'lmd', '.d.']], [4, 0, ['.l.', 'lmd', '.d.']]]),
  snowfield: tile(8, 4, { a: SNOW.light, b: SNOW.mid, c: SNOW.dark, d: SNOW.hi }, (x, y) => ['d', 'a', 'b', 'c'][y]),
  hull: tile(16, 16, { l: HULL.light, m: HULL.mid, d: HULL.dark, r: HULL.hi }, (x, y) => {
    const sx = (y >= 8 ? x + 8 : x) % 16;
    const sy = y % 8;
    return sy === 7 || sx === 15 ? 'd' : sy === 0 || sx === 0 ? 'l' : 'm';
  }, [[2, 2, ['r']], [13, 2, ['r']], [5, 10, ['r']], [10, 13, ['r']]]),
};

const patterns = new Map();
function texture(c, name) {
  const key = `${name}@${c.p}`;
  if (!patterns.has(key)) {
    const s = TILES[name];
    const canvas = document.createElement('canvas');
    canvas.width = s.w * c.p;
    canvas.height = s.h * c.p;
    drawSprite(canvas.getContext('2d'), s, 0, 0, c.p);
    patterns.set(key, c.g.createPattern(canvas, 'repeat'));
  }
  return patterns.get(key);
}

// ---------------------------------------------------------------- plants

const LEAVES = { summer: LEAF, spring: SPRING, autumn: AUTUMN, winter: FROST };
const leavesOf = (season) => {
  if (['automne', 'halloween', 'fete-de', 'kleeschen'].includes(season)) return 'autumn';
  if (['hiver', 'noel', 'nouvel-an', 'buergbrennen', 'fuesend'].includes(season)) return 'winter';
  if (['printemps', 'paques'].includes(season)) return 'spring';
  return 'summer';
};
const snowy = (season) => leavesOf(season) === 'winter';

// A round Pokémon-style tree: clusters of leaves, the higher ones in front.
const tree = memo((leaf) => art(15, 19, (set) => {
  for (let y = 12; y < 19; y++) {
    set(6, y, WOOD.mid);
    set(7, y, y < 14 ? WOOD.deep : WOOD.dark);
    set(8, y, WOOD.deep);
  }
  set(5, 18, WOOD.dark);
  set(9, 18, WOOD.deep);
  for (const [x, y, rx, ry] of [[3.8, 9.2, 3.8, 3.2], [10.2, 9.2, 3.8, 3.2], [7, 10.6, 4.4, 2.8], [4.2, 5.6, 4, 3.5], [9.8, 5.6, 4, 3.5], [7, 3.4, 4.6, 3.4]]) {
    ball(set, x, y, rx, ry, leaf);
  }
  if (leaf === SPRING) for (const [x, y] of [[4, 4], [9, 2], [11, 6], [3, 8], [7, 7], [12, 9], [6, 11]]) set(x, y, PINK.light);
}, leaf.line));

const bush = memo((leaf) => art(11, 7, (set) => {
  for (const [x, y, rx, ry] of [[3.2, 4, 2.9, 2.8], [7.6, 4, 2.9, 2.8], [5.4, 2.6, 3.4, 2.4]]) ball(set, x, y, rx, ry, leaf);
  if (leaf === SPRING) for (const [x, y] of [[3, 3], [7, 2], [8, 5]]) set(x, y, PINK.light);
}, leaf.line));

const fir = memo((snow) => art(13, 21, (set) => {
  for (let y = 17; y < 21; y++) {
    set(6, y, WOOD.mid);
    set(7, y, WOOD.deep);
  }
  [[0, 7], [5, 13], [10, 18]].forEach(([from, to], tier) => {
    for (let y = from; y < to; y++) {
      const half = Math.min(6, Math.floor((y - from) * 0.8) + tier);
      for (let x = 6 - half; x <= 6 + half; x++) {
        const rel = half ? (x - 6) / half : 0;
        let c = y === to - 1 ? FIR.deep : rel < -0.45 ? FIR.light : rel < 0.3 ? FIR.mid : FIR.dark;
        if (x === 6 - half && y % 2 === 0) c = FIR.hi;
        // Snow lies along the lower edge of each tier and on the tip.
        const edge = y === to - 1 || (y === to - 2 && Math.abs(x - 6) >= half - 1);
        if (snow && (edge || (tier === 0 && y < 2))) c = rel < 0.3 ? SNOW.light : SNOW.mid;
        set(x, y, c);
      }
    }
  });
  if (snow) set(6, 0, SNOW.hi);
}, FIR.line));

const PALM = art(19, 24, (set) => {
  for (let y = 7; y < 24; y++) {
    const x = 9 + Math.round(Math.sin((y - 7) / 7) * 1.5);
    set(x, y, y % 3 === 0 ? WOOD.dark : WOOD.light);
    set(x + 1, y, y % 3 === 0 ? WOOD.deep : WOOD.mid);
  }
  for (const dir of [-1, 1]) {
    for (let t = 1; t <= 8; t++) {
      const x = 9.5 + dir * t;
      const y = 5 + (t * t) / 9;
      set(x, y, t < 3 ? LEAF.light : LEAF.mid);
      set(x, y + 1, LEAF.dark);
      if (t > 2 && t < 7) set(x, y - 1, LEAF.hi);
    }
    for (let t = 1; t <= 5; t++) {
      set(9.5 + dir * t * 0.6, 5 - t * 0.9, LEAF.light);
      set(9.5 + dir * (t * 0.6 + 1), 5 - t * 0.9, LEAF.mid);
    }
  }
  set(9, 5, LEAF.dark);
  set(10, 5, LEAF.deep);
  set(9, 7, DARK_WOOD.mid);
  set(11, 7, DARK_WOOD.deep);
}, LEAF.line);

const flower = (r) => pix(['.a.', 'aYb', '.b.'], { a: r.light, b: r.mid, Y: YELLOW.light }, r.deep);
const FLOWERS = [flower(RED), flower(YELLOW), flower(PINK), flower(WHITE), flower(PURPLE)];

const FLOWERBED = art(16, 6, (set) => {
  for (let x = 0; x < 16; x++) {
    set(x, 2, SOIL.light);
    set(x, 3, SOIL.mid);
    set(x, 4, x % 4 === 3 ? WOOD.dark : WOOD.light);
    set(x, 5, WOOD.deep);
  }
  const colors = [RED, YELLOW, PINK, WHITE, PURPLE, ORANGE];
  for (let x = 1; x < 16; x += 3) {
    const r = colors[(x * 7) % colors.length];
    set(x, 2, LEAF.mid);
    set(x + 1, 2, LEAF.dark);
    set(x, 1, r.light);
    set(x + 1, 1, r.mid);
    set(x, 0, r.hi);
  }
}, WOOD.line);

const TALL_GRASS = pix([
  '.h..h..h',
  'hlmhlmhl',
  'lmdlmdlm',
  'mdmmdmmd',
], { h: GRASS.hi, l: GRASS.light, m: GRASS.mid, d: GRASS.dark }, GRASS.line);

// ---------------------------------------------------------------- lights

const LAMP = { y: YELLOW.hi, Y: YELLOW.light, h: DARK_METAL.hi, k: DARK_METAL.light, K: DARK_METAL.mid, d: DARK_METAL.dark };
const STREET_LAMP = Object.assign(pix([
  '.hkK.',
  'hkkKd',
  '.yyY.',
  '.yYY.',
  'hkKKd',
  '..hK.',
  '..hK.',
  '..hK.',
  '..hK.',
  '..hK.',
  '..hK.',
  '..hK.',
  '..hK.',
  '..hK.',
  '..hK.',
  '.hkKd',
  'hkKKd',
], LAMP, DARK_METAL.line), { light: [3, 3] });
const LANTERN = Object.assign(pix([
  '.kkK.',
  'kyyYK',
  'kyYYK',
  '.kKd.',
  '..lm.',
  '..lmm',
  '..lm.',
  '..lm.',
  '..lm.',
  '..lm.',
  '.llmd',
], { ...LAMP, l: WOOD.light, m: WOOD.dark }, WOOD.line), { light: [3, 2] });
// The flame burns over the bowl at `flame` (two pixels above it).
const TIKI = Object.assign(pix([
  '...',
  '...',
  'lmd',
  '.m.',
  '.D.',
  '.m.',
  '.m.',
  '.D.',
  '.m.',
  '.m.',
  '.D.',
  '.m.',
  '.m.',
], { l: WOOD.light, m: WOOD.mid, d: WOOD.dark, D: DARK_WOOD.deep }, WOOD.line), { flame: [2, 3] });

// ---------------------------------------------------------------- city props

const car = memo((r) => pix([
  '......lllllll.....',
  '.....lhhllllld....',
  '....gGGlgGGGGGd...',
  '...gGGGlgGGGGGGd..',
  '.hllllllllllllllm.',
  'yhllllllllllllllmr',
  'mmmmmmmmmmmmmmmmmd',
  '.ddtwtddddddtwtdd.',
  '...tTt......tTt...',
], {
  h: r.hi, l: r.light, m: r.mid, d: r.dark, g: GLASS.light, G: GLASS.dark,
  t: BLACK.mid, T: BLACK.dark, w: METAL.mid, y: YELLOW.hi, r: RED.mid,
}, r.line));
const CAR_COLORS = [RED, BLUE, WHITE, YELLOW, GREEN, ORANGE, PURPLE, BLACK, STONE];

const BENCH = pix([
  'llllllllllllll',
  'mmmmmmmmmmmmmm',
  'dddddddddddddd',
  '.k..........k.',
  'hhhhhhhhhhhhhh',
  'llllllllllllll',
  'eeeeeeeeeeeeee',
  '.kK........kK.',
  '.kK........kK.',
], { h: WOOD.hi, l: WOOD.light, m: WOOD.mid, d: WOOD.dark, e: WOOD.deep, k: DARK_METAL.light, K: DARK_METAL.dark }, WOOD.line);
const HYDRANT = pix([
  '.hl.',
  'lllm',
  '.lm.',
  'hlmd',
  'llmd',
  'lmmd',
  'dddd',
], { h: RED.hi, l: RED.light, m: RED.mid, d: RED.dark }, RED.line);
const BINS = pix([
  'aaaaab..eeeeef',
  'cccccc..gggggg',
  '.abbc....effg.',
  '.abbc....effg.',
  '.abdc....efig.',
  '.cccc....gggg.',
], { a: GREEN.light, b: GREEN.mid, c: GREEN.dark, d: GREEN.deep, e: METAL.light, f: METAL.mid, g: METAL.dark, i: METAL.deep }, '#1e2a24');
const PLANTER = art(10, 9, (set) => {
  for (const [x, y, rx, ry] of [[2.8, 3.6, 2.8, 2.4], [7, 3.6, 2.8, 2.4], [4.8, 2.4, 3.2, 2.4]]) ball(set, x, y, rx, ry, LEAF);
  for (let x = 0; x < 10; x++) {
    set(x, 5, STONE.hi);
    for (let y = 6; y < 8; y++) set(x, y, x === 0 ? STONE.light : x === 9 ? STONE.dark : STONE.mid);
    set(x, 8, STONE.deep);
  }
}, '#22301e');
const ROOF_UNIT = pix([
  'hhhhhhhh',
  'llllllll',
  'mkmkmkmd',
  'mmmmmmmd',
  'mkmkmkmd',
  'dddddddd',
], { h: METAL.hi, l: METAL.light, m: METAL.mid, k: METAL.deep, d: METAL.dark }, METAL.line);

// ---------------------------------------------------------------- country props

const WELL = pix([
  '.rrrrrrrrrr.',
  'rhhhhhhhhhhR',
  'RRRRRRRRRRRR',
  '.p...k....q.',
  '.p...k....q.',
  '.p...b....q.',
  'shhhhhhhhhhs',
  'swwwwwwwwwws',
  'lmdlmdlmdlmd',
  'mdlmdlmdlmdl',
  'dddddddddddd',
], {
  r: RED.light, h: RED.hi, R: RED.dark, p: WOOD.light, q: WOOD.dark, k: DARK_WOOD.mid, b: WOOD.mid,
  s: STONE.light, w: WATER.deep, l: STONE.light, m: STONE.mid, d: STONE.dark,
}, STONE.line);
const HAYBALE = art(11, 9, (set) => {
  ball(set, 5, 4, 5.2, 4.2, GOLD, false);
  for (const [x, y] of [[5, 4], [4, 4], [4, 3], [5, 3], [6, 3], [6, 4], [6, 5], [5, 5], [4, 5], [3, 5], [3, 4]]) set(x, y, GOLD.dark);
  set(5, 4, GOLD.deep);
  set(2, 1, GOLD.hi);
}, GOLD.line);
const rock = memo((big) => art(big ? 10 : 7, big ? 6 : 4, (set, get) => {
  const [w, h] = big ? [10, 6] : [7, 4];
  ball(set, big ? 4.5 : 3, big ? 5.2 : 3.6, big ? 4.8 : 3.3, big ? 5 : 3.5, STONE);
  for (let x = 0; x < w; x++) if (get(x, h - 1)) set(x, h - 1, STONE.deep);
}, STONE.line));
const REEDS = pix([
  '.b..b.',
  '.b..B.',
  '.l.ml.',
  'll.lm.',
  '.mlm.l',
  '.mmlm.',
], { b: DARK_WOOD.mid, B: DARK_WOOD.deep, l: LEAF.light, m: LEAF.mid }, LEAF.line);
const DUCK = pix([
  '...hl.',
  '...llo',
  'hlllm.',
  '.mmmd.',
], { h: WHITE.hi, l: WHITE.light, m: WHITE.mid, d: WHITE.dark, o: ORANGE.mid }, WHITE.line);
const SCARECROW = pix([
  '..YYy..',
  '.yyyyz.',
  '..sss..',
  '..eSe..',
  'wrrRRqw',
  '..rRq..',
  '..rRq..',
  '..b.B..',
  '..p.p..',
  '...p...',
  '...p...',
], {
  Y: GOLD.light, y: GOLD.mid, z: GOLD.dark, s: SAND.light, S: SAND.dark, e: DARK_WOOD.line,
  w: WOOD.mid, r: RED.light, R: RED.mid, q: RED.dark, b: BLUE.mid, B: BLUE.dark, p: WOOD.dark,
}, '#2a1c10');

// ---------------------------------------------------------------- beach props

const parasol = memo((r) => art(15, 16, (set) => {
  const halves = [3, 5, 6, 7, 7];
  halves.forEach((half, y) => {
    for (let x = 7 - half; x <= 7 + half; x++) {
      const ramp = Math.floor((x + 1) / 3) % 2 ? r : WHITE;
      set(x, y, y === 0 || x === 7 - half ? ramp.light : y === 4 ? ramp.dark : x > 7 + half - 2 ? ramp.dark : ramp.mid);
    }
  });
  for (let x = 0; x <= 14; x += 2) set(x, 5, (Math.floor((x + 1) / 3) % 2 ? r : WHITE).deep);
  set(5, 1, WHITE.hi);
  for (let y = 6; y < 16; y++) set(7, y, y % 4 ? METAL.light : METAL.mid);
}, r.line));
const towel = memo((r) => art(10, 5, (set) => {
  for (let y = 0; y < 5; y++) for (let x = 0; x < 10; x++) set(x, y, y % 2 ? WHITE.light : y === 4 ? r.mid : r.light);
}, r.deep));
const DECKCHAIR = pix([
  '.........bw',
  '........bw.',
  '.......bw..',
  'bwbwbwbwB..',
  'd.......d..',
  'd.......d..',
], { b: BLUE.light, B: BLUE.mid, w: WHITE.light, d: WOOD.mid }, WOOD.line);
const SANDCASTLE = pix([
  '..r.....r...',
  '..d.....d...',
  '.hlm...hlm..',
  '.llm...llm..',
  '.llmhhhllm..',
  '.lllmkmlmmd.',
  'hlllmkmllmmd',
  'dddddddddddd',
], { r: RED.mid, d: SAND.dark, h: SAND.hi, l: SAND.light, m: SAND.mid, k: SAND.deep }, SAND.line);
const SHELLS = [
  pix(['.ab', 'aba'], { a: PINK.light, b: PINK.mid }, PINK.deep),
  pix(['.a.', 'aba', 'b.b'], { a: ORANGE.light, b: ORANGE.mid }, ORANGE.deep),
  pix(['aba'], { a: WHITE.light, b: WHITE.dark }, WHITE.deep),
];
const BALL = art(5, 5, (set) => {
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if ((x - 2) ** 2 + (y - 2) ** 2 > 5.3) continue;
      const r = x + y < 3 ? RED : x > y + 1 ? BLUE : WHITE;
      set(x, y, x + y > 5 ? r.dark : r.light);
    }
  }
  set(1, 1, WHITE.hi);
}, BLACK.mid);
const BEACH_GRASS = pix([
  'h..h.',
  '.l.lm',
  'mlml.',
  '.dd..',
], { h: GRASS.hi, l: GRASS.light, m: GRASS.mid, d: GRASS.dark }, GRASS.line);
const BOAT = pix([
  '......p.......',
  '.....hp.......',
  '....hwp.......',
  '...hwwp.w.....',
  '..hwwwpww.....',
  '.hwwwwpwwd....',
  '......p.......',
  'llllllllllllll',
  '.rrrrrrrrrrrR.',
  '..RRRRRRRRRR..',
], { p: WOOD.dark, h: WHITE.hi, w: WHITE.light, d: WHITE.dark, l: WOOD.light, r: RED.mid, R: RED.dark }, '#2a1a12');

// ---------------------------------------------------------------- painting

export function paintOutside(g, env, { width, height, blocks, exits, random }) {
  const { p, u } = env;
  const c = {
    g, env, p, u, width, height, random, blocks, exits,
    frontY: Math.max(...blocks.map((b) => b.y1)),
    backY: Math.min(...blocks.map((b) => b.y0)),
    left: Math.min(...blocks.map((b) => b.x0)),
    right: Math.max(...blocks.map((b) => b.x1)),
    taken: blocks.map((b) => ({ x: b.x0 - u(8), y: b.y0 - u(8), w: b.x1 - b.x0 + u(16), h: b.y1 - b.y0 + u(16) })),
  };
  c.between = (a, b) => a + random() * (b - a);
  c.pick = (list) => list[Math.floor(random() * list.length)];
  c.fill = (color, x, y, w, h) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  c.ground = (name, x, y, w, h) => c.fill(texture(c, name), x, y, w, h);
  c.reserve = (x, y, w, h) => c.taken.push({ x, y, w, h });
  c.free = (x, y, w, h) => x >= 0 && y >= 0 && x + w <= width && y + h <= height &&
    c.taken.every((r) => x + w <= r.x || r.x + r.w <= x || y + h <= r.y || r.y + r.h <= y);
  // A soft shadow on the ground under what stands at `base`.
  c.shadow = (left, base, w, tint = '30 50 20') => {
    const sw = Math.round(w * 0.7 / p) * p;
    c.fill(`rgb(${tint} / 0.22)`, left + Math.round((w - sw) / 2 / p) * p, base - 2 * p, sw, 3 * p);
  };
  c.put = (s, left, base, pad = u(6), shadow = null) => {
    const top = base - s.h * p;
    if (shadow) c.shadow(left, base, s.w * p, shadow);
    drawSprite(g, s, left, top, p);
    c.reserve(left - pad, top - pad, s.w * p + 2 * pad, s.h * p + 2 * pad);
    return { left, top };
  };
  c.place = (s, { x0 = 0, x1 = width, y0 = 0, y1 = height, tries = 40, pad = u(6), shadow = '30 50 20' } = {}) => {
    const w = s.w * p;
    const h = s.h * p;
    while (tries-- > 0) {
      const left = Math.round(c.between(x0, x1 - w));
      const base = Math.round(c.between(y0, y1));
      if (c.free(left - pad, base - h - pad, w + 2 * pad, h + 2 * pad)) return c.put(s, left, base, pad, shadow);
    }
    return null;
  };
  c.many = (per) => Math.round(((width * height) - blocks.reduce((sum, b) => sum + (b.x1 - b.x0) * (b.y1 - b.y0), 0)) / (u(per) * u(per)));
  c.speckle = (colors, x, y, w, h, every) => {
    const n = Math.round((w * h) / (p * p * every));
    for (let i = 0; i < n; i++) c.fill(colors[i % colors.length], x + random() * w, y + random() * h, p, p);
  };
  // Small things strewn on the ground, under everything placed later.
  c.strew = (sprites, every) => {
    const n = Math.round((width * height) / (u(every) * u(every)));
    for (let i = 0; i < n; i++) {
      const s = c.pick(sprites);
      const x = Math.round(random() * (width - s.w * p) / p) * p;
      const y = Math.round(random() * (height - s.h * p) / p) * p;
      if (c.free(x, y, s.w * p, s.h * p)) drawSprite(g, s, x, y, p);
    }
  };
  (PAINTERS[env.world] ?? city)(c);
}

function postLight(c, s, left, base) {
  const { p, env } = c;
  const at = c.put(s, left, base);
  const [lx, ly] = s.light;
  env.lamps.push({ x: at.left + (lx + 0.5) * p, y: at.top + (ly + 0.5) * p, box: { x: at.left, y: at.top, w: s.w * p, h: s.h * p } });
}

function torch(c, left, base) {
  const { p, env } = c;
  const at = c.put(TIKI, left, base);
  const x = at.left + TIKI.flame[0] * p;
  const y = at.top + TIKI.flame[1] * p;
  const seed = left * 0.7 + base * 0.3;
  env.glows.push({
    flame: true, x: x + p / 2, y: y - p, r: 8,
    box: { x: at.left - p, y: at.top - p, w: TIKI.w * p + 2 * p, h: TIKI.h * p + p },
    draw: (ctx, now) => {
      const tall = flicker(now, seed) < 0.7 ? 1 : 2;
      for (let k = 0; k < tall; k++) {
        ctx.fillStyle = k ? YELLOW.light : ORANGE.mid;
        ctx.fillRect(x, y - (k + 1) * p, p, p);
      }
    },
  });
}

// A band edged by a dark line on top and a light one under it, a dark one at
// the bottom: a path sunk a little into the ground around it.
function band(c, name, y, h, ramp) {
  const { p, width } = c;
  c.ground(name, 0, y, width, h);
  c.fill(ramp.deep, 0, y, width, p);
  c.fill(ramp.dark, 0, y + p, width, p);
  c.fill(ramp.hi, 0, y + h - p, width, p);
}

const SNOW_SHADOW = '60 80 130';

const pathEnd = (exit, to) => (exit.dir === 'down' ? to : 0);
const pathRect = (exit, to, grow = 0) => {
  const end = pathEnd(exit, to);
  const y = Math.min(exit.y, end);
  return { x: exit.x - grow, y, w: exit.w + 2 * grow, h: Math.abs(end - exit.y) };
};

function city(c) {
  const { u, p, width, height, env } = c;
  c.ground('paving', 0, 0, width, height);

  const roadH = u(92);
  const roadY = height - roadH;
  // The kerb: a stone edge lit on top.
  c.fill(STONE.hi, 0, roadY - u(6), width, p);
  c.fill(STONE.light, 0, roadY - u(6) + p, width, u(6) - 2 * p);
  c.fill(STONE.dark, 0, roadY - p, width, p);
  c.ground('asphalt', 0, roadY, width, roadH);
  c.fill(ASPHALT.deep, 0, roadY, width, p);
  for (let x = u(10); x < width; x += u(56)) {
    c.fill(WHITE.light, x, roadY + roadH / 2 - p / 2, u(30), p);
    c.fill(WHITE.dark, x, roadY + roadH / 2 + p / 2, u(30), p);
  }
  c.reserve(0, roadY - u(10), width, roadH + u(10));
  const crossings = c.exits.filter((e) => e.dir === 'down').map((e) => ({ x0: e.x - u(14), x1: e.x + e.w + u(14) }));
  for (const { x0, x1 } of crossings) {
    c.ground('asphalt', x0, roadY + u(4), x1 - x0, roadH - u(8));
    for (let x = x0 + u(4); x < x1 - u(6); x += u(14)) {
      c.fill(WHITE.light, x, roadY + u(6), u(8), roadH - u(12));
      c.fill(WHITE.hi, x, roadY + u(6), p, roadH - u(12));
      c.fill(WHITE.dark, x + u(8) - p, roadY + u(6), p, roadH - u(12));
    }
  }
  for (const lane of [roadY + u(36), height - u(4)]) {
    const w = car(RED).w * p;
    for (let x = u(10) + c.between(0, u(60)); x < width - w; x += w + c.between(u(30), u(140))) {
      if (crossings.some((k) => x + w > k.x0 && x < k.x1) || c.random() < 0.55) continue;
      const one = car(c.pick(CAR_COLORS));
      const s = c.random() < 0.5 ? one : mirror(one);
      c.fill('rgb(20 20 30 / 0.25)', x + p, lane - 2 * p, s.w * p - 2 * p, 2 * p);
      drawSprite(c.g, s, x, lane - s.h * p, p);
    }
  }

  // The flat roofs of the neighbours: a parapet lit at the top left, gravel.
  const roof = (x0, x1) => {
    if (x1 - x0 < u(70)) return;
    const y0 = c.backY + u(10);
    const y1 = roadY - u(40);
    c.fill(STONE.line, x0, y0, x1 - x0, y1 - y0);
    c.fill(STONE.dark, x0 + p, y0 + p, x1 - x0 - 2 * p, y1 - y0 - 2 * p);
    c.fill(STONE.light, x0 + p, y0 + p, x1 - x0 - 2 * p, 2 * p);
    c.fill(STONE.light, x0 + p, y0 + p, 2 * p, y1 - y0 - 2 * p);
    c.fill(STONE.deep, x0 + 3 * p, y0 + 3 * p, x1 - x0 - 6 * p, p);
    c.ground('gravel', x0 + 3 * p, y0 + 4 * p, x1 - x0 - 6 * p, y1 - y0 - 7 * p);
    c.reserve(x0, y0, x1 - x0, y1 - y0);
    for (let y = y0 + u(30); y < y1 - u(30); y += u(110)) {
      const x = Math.round(x0 + (x1 - x0) / 2 - ROOF_UNIT.w * p / 2);
      c.fill('rgb(30 30 40 / 0.25)', x + p, y + ROOF_UNIT.h * p - p, ROOF_UNIT.w * p, 2 * p);
      drawSprite(c.g, ROOF_UNIT, x, y, p);
    }
  };
  roof(0, c.left - u(40));
  roof(c.right + u(40), width);

  const kerb = roadY - u(12);
  const t = tree(LEAVES[leavesOf(env.season)]);
  let k = 0;
  for (let x = u(30) + c.between(0, u(60)); x < width - u(30); x += u(170) + c.between(0, u(80)), k++) {
    if (crossings.some((cr) => x + u(20) > cr.x0 && x - u(20) < cr.x1)) continue;
    if (k % 2 === 0) {
      if (c.free(x - p, kerb - STREET_LAMP.h * p, STREET_LAMP.w * p + 2 * p, STREET_LAMP.h * p)) postLight(c, STREET_LAMP, x, kerb);
    } else {
      if (!c.free(x, kerb - t.h * p, t.w * p, t.h * p)) continue;
      // The tree pit: earth in a stone frame.
      c.fill(STONE.dark, x + 3 * p, kerb - 3 * p, 11 * p, 5 * p);
      c.fill(SOIL.mid, x + 4 * p, kerb - 2 * p, 9 * p, 3 * p);
      c.fill(SOIL.dark, x + 4 * p, kerb - 2 * p, 9 * p, p);
      c.put(t, x, kerb);
    }
  }
  for (const s of [BENCH, HYDRANT, BINS, PLANTER]) c.place(s, { shadow: '40 40 50' });
}

// A trodden path down to the lane, sunk a little: dark on its left edge (in
// the grass' shadow), lit on its right one; stepping stones along it.
function footpath(c, r, snow) {
  const { u, p } = c;
  const ramp = snow ? SNOW : DIRT;
  c.ground(snow ? 'snow' : 'dirt', r.x, r.y, r.w, r.h);
  c.fill(ramp.deep, r.x, r.y, p, r.h);
  c.fill(ramp.dark, r.x + p, r.y, p, r.h);
  c.fill(ramp.hi, r.x + r.w - p, r.y, p, r.h);
  const sw = Math.round(r.w * 0.34 / p) * p;
  for (let i = 0, y = r.y + 2 * p; y < r.y + r.h - 5 * p; i++, y += 7 * p) {
    const sx = Math.round((r.x + r.w * (i % 2 ? 0.5 : 0.14)) / p) * p;
    c.fill(STONE.line, sx - p, y - p, sw + 2 * p, 5 * p);
    c.fill(STONE.mid, sx, y, sw, 3 * p);
    c.fill(STONE.light, sx, y, sw - p, p);
    c.fill(STONE.dark, sx, y + 2 * p, sw, p);
  }
}

function village(c) {
  const { u, p, width, height, env } = c;
  const snow = snowy(env.season);
  c.ground(snow ? 'snow' : 'grass', 0, 0, width, height);

  const laneH = u(50);
  const laneY = height - laneH;
  band(c, snow ? 'snow' : 'dirt', laneY, laneH, snow ? SNOW : DIRT);
  if (snow) {
    for (const y of [laneY + u(14), laneY + laneH - u(14)]) c.fill(SNOW.dark, 0, y, width, p); // wheel ruts
  }
  c.reserve(0, laneY - u(16), width, laneH + u(16));

  for (const exit of c.exits) {
    const r = pathRect(exit, laneY);
    footpath(c, r, snow);
    c.reserve(r.x - u(6), r.y, r.w + u(12), r.h);
    const by = exit.dir === 'down' ? exit.y + u(80) : exit.y - u(8);
    if (c.free(r.x + r.w + u(6), by - LANTERN.h * p, LANTERN.w * p, LANTERN.h * p)) postLight(c, LANTERN, r.x + r.w + u(8), by);
  }
  // A white picket fence along the lane, open where the paths come down.
  const fenceBase = laneY - u(2);
  c.reserve(0, fenceBase - 9 * p, width, 9 * p);
  const gaps = c.exits.filter((e) => e.dir === 'down').map((e) => [e.x - u(4), e.x + e.w + u(4)]);
  const open = (x0, x1) => gaps.some(([a, b]) => x1 > a && x0 < b);
  const posts = [];
  for (let x = 0; x < width; x += 5 * p) if (!open(x - p, x + 3 * p)) posts.push(x);
  posts.forEach((x, i) => {
    const next = posts[i + 1] === x + 5 * p ? x + 5 * p : null;
    if (next === null) return;
    c.fill(WHITE.line, x, fenceBase - 6 * p, 5 * p, 3 * p);
    c.fill(WHITE.mid, x, fenceBase - 5 * p, 5 * p, p);
  });
  for (const x of posts) {
    c.fill(WHITE.line, x - p, fenceBase - 8 * p, 4 * p, 8 * p);
    c.fill(WHITE.light, x, fenceBase - 7 * p, p, 6 * p);
    c.fill(WHITE.dark, x + p, fenceBase - 7 * p, p, 6 * p);
    c.fill(WHITE.hi, x, fenceBase - 7 * p, 2 * p, p);
  }

  const leaf = LEAVES[leavesOf(env.season)];
  const shadow = snow ? SNOW_SHADOW : '30 50 20';
  c.place(WELL, { shadow });
  c.place(BENCH, { shadow });
  for (let i = c.many(320); i > 0; i--) {
    c.place(c.pick([tree(leaf), tree(leaf), bush(leaf), snow ? bush(leaf) : FLOWERBED]), { pad: u(20), shadow });
  }
  if (!snow) c.strew(FLOWERS, 130);
}

function countryside(c) {
  const { u, p, width, height, env } = c;
  const snow = snowy(env.season);
  c.ground(snow ? 'snow' : 'grass', 0, 0, width, height);

  const roadH = u(42);
  const roadY = height - roadH;
  band(c, snow ? 'snow' : 'dirt', roadY, roadH, snow ? SNOW : DIRT);
  c.reserve(0, roadY - u(8), width, roadH + u(8));

  for (const exit of c.exits) {
    const r = pathRect(exit, roadY);
    const ramp = snow ? SNOW : DIRT;
    for (let y = r.y; y < r.y + r.h; y += p) {
      const sway = Math.round(Math.sin(y / u(46)) * u(8) / p) * p;
      c.fill(ramp.deep, r.x + sway, y, r.w, p);
      c.ground(snow ? 'snow' : 'dirt', r.x + sway + p, y, r.w - 2 * p, p);
      c.fill(ramp.dark, r.x + sway + r.w - 2 * p, y, p, p);
    }
    c.reserve(r.x - u(16), r.y, r.w + u(32), r.h);
  }

  // Fields: rows of furrows, wheat or crops, in a frame of earth.
  const kinds = snow ? ['snowfield'] : ['plowed', 'wheat', 'crops'];
  for (let i = 0; i < 8; i++) {
    const w = Math.round(c.between(u(120), u(260)) / p) * p;
    const h = Math.round(c.between(u(70), u(160)) / p) * p;
    const x = Math.round(c.between(0, width - w) / p) * p;
    const y = Math.round(c.between(0, height - h) / p) * p;
    if (!c.free(x - u(10), y - u(10), w + u(20), h + u(20))) continue;
    const kind = c.pick(kinds);
    const rim = snow ? SNOW : kind === 'wheat' ? GOLD : SOIL;
    c.fill(snow ? SNOW.deep : SOIL.dark, x - p, y - p, w + 2 * p, h + 2 * p);
    c.ground(kind, x, y, w, h);
    c.fill(snow ? SNOW.hi : rim.light, x, y, w, p);
    c.fill(snow ? SNOW.dark : '#3e2614', x, y + h - p, w, p);
    c.reserve(x - u(10), y - u(10), w + u(20), h + u(20));
  }
  // A pond: a shore of earth, a dark rim, water lit along the far bank.
  for (let i = 0; i < 30; i++) {
    const rx = Math.round(u(c.between(40, 60)) / p) * p;
    const ry = Math.round(rx * 0.55 / p) * p;
    const cx = Math.round(c.between(rx, width - rx) / p) * p;
    const cy = Math.round(c.between(ry, height - ry) / p) * p;
    if (!c.free(cx - rx - u(10), cy - ry - u(10), 2 * rx + u(20), 2 * ry + u(20))) continue;
    const row = (y, grow) => Math.round((rx + grow) * Math.sqrt(Math.max(0, 1 - (y / (ry + grow)) ** 2)) / p) * p;
    for (let y = -ry - 2 * p; y <= ry + 2 * p; y += p) {
      const shore = row(y, 2 * p);
      c.fill(snow ? SNOW.mid : DIRT.mid, cx - shore, cy + y, 2 * shore, p);
      if (y > 0) c.fill(snow ? SNOW.hi : DIRT.light, cx - shore, cy + y, 2 * p, p);
    }
    for (let y = -ry; y <= ry; y += p) {
      const half = row(y, 0);
      c.fill(snow ? '#5a7a90' : WATER.line, cx - half, cy + y, 2 * half, p);
      if (Math.abs(y) < ry - p) c.ground(snow ? 'ice' : 'pond', cx - half + p, cy + y, 2 * half - 2 * p, p);
      if (y < 0 && y > -ry + p && !snow) c.fill(WATER.dark, cx - half + p, cy + y, p, p);
    }
    if (!snow) c.fill(WATER.deep, cx - rx * 0.8, cy - ry + p, rx * 1.6, p); // the far bank's shadow
    c.reserve(cx - rx - u(10), cy - ry - u(10), 2 * rx + u(20), 2 * ry + u(20));
    if (!snow) {
      drawSprite(c.g, REEDS, cx - rx + p, cy - REEDS.h * p, p);
      drawSprite(c.g, DUCK, cx + c.between(-rx / 2, rx / 3), cy - p, p);
    }
    break;
  }
  const leaf = LEAVES[leavesOf(env.season)];
  const shadow = snow ? SNOW_SHADOW : '30 50 20';
  c.place(SCARECROW, { shadow });
  for (let i = c.many(260); i > 0; i--) {
    c.place(c.pick([fir(snow), fir(snow), fir(snow), tree(leaf), rock(true), rock(false), snow ? fir(snow) : HAYBALE]), { pad: u(14), shadow });
  }
  if (!snow) c.strew([TALL_GRASS, FLOWERS[1], FLOWERS[3]], 140);
}

const SAND_SHADOW = '120 90 40';

function seaside(c) {
  const { u, p, width, height, env } = c;
  c.ground('sand', 0, 0, width, height);
  const duneH = Math.min(u(60), c.backY - u(10));
  if (duneH > u(20)) {
    for (let x = 0; x < width; x += p) {
      const h = Math.round(duneH * (0.6 + 0.4 * Math.sin(x / u(60))) / p) * p;
      const slope = Math.cos(x / u(60));
      c.fill(slope > 0 ? SAND.mid : SAND.dark, x, 0, p, h);
      c.fill(slope > 0 ? SAND.light : SAND.mid, x, h - 3 * p, p, 2 * p);
      c.fill(SAND.deep, x, h - p, p, p);
    }
    for (let x = c.between(0, u(40)); x < width; x += c.between(u(30), u(80))) {
      const s = BEACH_GRASS;
      if (c.free(x, duneH - s.h * p - u(10), s.w * p, s.h * p)) drawSprite(c.g, s, x, duneH * 0.5 + c.between(-u(10), u(10)), p);
    }
  }

  const seaH = u(110);
  const seaY = height - seaH;
  c.ground('wetsand', 0, seaY - u(16), width, u(16));
  c.ground('water', 0, seaY, width, seaH);
  c.ground('shallow', 0, seaY, width, u(22));
  c.fill(WATER.mid, 0, seaY + u(22), width, p);
  c.reserve(0, seaY - u(20), width, seaH + u(20));
  env.walls.push((ctx, now) => {
    const shift = Math.sin(now / 1400) * u(5);
    for (let x = 0; x < width; x += 2 * p) {
      const y = Math.round(seaY + shift + Math.sin(x / u(24) + now / 900) * p);
      ctx.fillStyle = WATER.hi;
      ctx.fillRect(x, y, 2 * p, p);
      ctx.fillStyle = WATER.light;
      ctx.fillRect(x, y + p, 2 * p, p);
    }
  });

  // A wooden pier: planks lit on top, a dark gap between them.
  for (const exit of c.exits) {
    const end = exit.dir === 'down' ? seaY + u(60) : 0;
    const y0 = Math.min(exit.y, end);
    const y1 = Math.max(exit.y, end);
    c.fill(WOOD.line, exit.x - p, y0, exit.w + 2 * p, y1 - y0);
    for (let y = y0; y < y1; y += 3 * p) {
      c.fill(WOOD.light, exit.x, y, exit.w, p);
      c.fill(WOOD.mid, exit.x, y + p, exit.w, p);
      c.fill(WOOD.hi, exit.x + Math.round((y / p) % 5) * p * 3, y, p, p);
    }
    c.fill(WOOD.deep, exit.x + exit.w - p, y0, p, y1 - y0);
    if (exit.dir === 'down') {
      for (const x of [exit.x - p, exit.x + exit.w - p]) {
        for (let y = seaY; y < end; y += u(20)) {
          c.fill(WOOD.line, x - p, y - p, 4 * p, 5 * p);
          c.fill(DARK_WOOD.light, x, y, p, 3 * p);
          c.fill(DARK_WOOD.deep, x + p, y, p, 3 * p);
        }
      }
      c.reserve(exit.x - u(30), y0, exit.w + u(60), y1 - y0);
      for (const x of [exit.x - u(16), exit.x + exit.w + u(10)]) torch(c, x, exit.y + u(50));
    } else c.reserve(exit.x - u(10), y0, exit.w + u(20), y1 - y0);
  }
  const boatX = c.between(0, width - BOAT.w * p);
  drawSprite(c.g, BOAT, boatX, seaY + u(40), p);

  for (let i = Math.max(2, c.many(480)); i > 0; i--) {
    const s = parasol(c.pick([RED, BLUE, ORANGE, PURPLE, GREEN]));
    const spot = c.place(s, { pad: u(36), shadow: SAND_SHADOW });
    if (spot) {
      drawSprite(c.g, towel(c.pick([RED, BLUE, YELLOW, PINK, GREEN])), spot.left + 8 * p, spot.top + (s.h + 1) * p, p);
    }
  }
  for (let i = c.many(420); i > 0; i--) {
    c.place(c.pick([PALM, PALM, DECKCHAIR, SANDCASTLE, BALL]), { pad: u(24), shadow: SAND_SHADOW });
  }
  for (let i = c.many(320); i > 0; i--) c.place(c.pick(SHELLS), { pad: u(10), shadow: null });
}

const TURRET = pix([
  '....kkkkkkk',
  '.mmmhhhhhhK',
  'mhhhllldKKK',
  'mhllllld...',
  'mlllllld...',
  '.dddddd....',
], { k: HULL.light, K: HULL.dark, h: HULL.hi, l: HULL.light, m: HULL.mid, d: HULL.deep }, HULL.line);
const STAR = pix(['.a.', 'aba', '.a.'], { a: '#8aa4e0', b: '#ffffff' });

function space(c) {
  const { u, p, width, height, env, random } = c;
  c.fill('#070a18', 0, 0, width, height);
  for (let i = 0; i < 3; i++) {
    const x = random() * width;
    const y = random() * height;
    const r = u(c.between(160, 320));
    const cloud = c.g.createRadialGradient(x, y, 0, x, y, r);
    const tint = c.pick(['120 60 160', '40 110 150', '150 50 90']);
    cloud.addColorStop(0, `rgb(${tint} / 0.28)`);
    cloud.addColorStop(1, `rgb(${tint} / 0)`);
    c.g.fillStyle = cloud;
    c.g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  c.speckle(['#ffffff', '#bfd3ff', '#8090b8', '#8090b8', '#5a6690'], 0, 0, width, height, 420);
  c.strew([STAR], 200);

  const pad = u(34);
  const x0 = c.left - pad;
  const x1 = c.right + pad;
  const y0 = c.backY - pad;
  const y1 = c.frontY + pad;
  const mid = (y0 + y1) / 2;
  const half = (y1 - y0) / 2;
  const nose = Math.min(u(140), width - x1);
  const round = u(30);
  const rowOf = (y) => {
    const t = Math.abs(y - mid) / half; // 0 in the middle, 1 at the top and bottom
    const corner = Math.max(0, (y < mid ? y0 + round - y : y - (y1 - round)) / round);
    const back = x0 + round * (1 - Math.sqrt(Math.max(0, 1 - corner * corner)));
    return { from: back, to: x1 + nose * (1 - t) - round * (corner > 0 ? 1 - Math.sqrt(1 - corner * corner) : 0) };
  };
  const inHull = (x, y) => y >= y0 && y < y1 && x >= rowOf(y).from && x < rowOf(y).to;
  // The hull: plates in an outline, lit along the top, darker along the bottom.
  for (let y = Math.round(y0); y < y1; y += p) {
    const { from, to } = rowOf(y);
    c.fill(HULL.line, from, y, to - from, p);
    c.ground('hull', from + p, y, to - from - 2 * p, p);
    if (y < y0 + 3 * p) c.fill(HULL.hi, from + p, y, to - from - 2 * p, p);
    else if (y >= y1 - 4 * p) c.fill(HULL.deep, from + p, y, to - from - 2 * p, p);
    c.fill(HULL.light, from + p, y, p, p);
    c.fill(HULL.dark, to - 2 * p, y, p, p);
  }
  c.fill(HULL.line, x0 + round, y0, x1 - x0 - 2 * round, p);
  c.fill(HULL.line, x0 + round, y1 - p, x1 - x0 - 2 * round, p);
  for (let x = x0 + u(40); x < x1 + nose - u(20); x += u(48)) {
    for (let y = y0 + 4 * p; y < y1 - 4 * p; y += p) if (inHull(x, y) && inHull(x + p, y)) c.fill(HULL.deep, x, y, p, p);
  }
  for (const y of [y0 + u(12), y1 - u(16)]) {
    const { from, to } = rowOf(y);
    c.fill(RED.line, from + u(14) - p, y - p, to - from - u(28) + 2 * p, u(5) + 2 * p);
    c.fill(RED.mid, from + u(14), y, to - from - u(28), u(5));
    c.fill(RED.light, from + u(14), y, to - from - u(28), p);
    c.fill(RED.dark, from + u(14), y + u(5) - p, to - from - u(28), p);
  }
  c.reserve(x0 - u(40), y0, x1 + nose - x0 + u(40), y1 - y0);

  for (const exit of c.exits) {
    const down = exit.dir === 'down';
    const ya = down ? exit.y : y0;
    const len = down ? y1 - exit.y : exit.y - y0;
    c.fill(DARK_METAL.mid, exit.x, ya, exit.w, len);
    for (let y = ya; y < ya + len; y += 4 * p) c.fill(DARK_METAL.light, exit.x, y, exit.w, p);
    c.fill(ORANGE.light, exit.x, down ? y1 - 2 * p : y0, exit.w, p);
    c.fill(ORANGE.dark, exit.x, down ? y1 - p : y0 + p, exit.w, p);
    c.fill(HULL.line, exit.x - p, ya, p, len);
    c.fill(HULL.line, exit.x + exit.w, ya, p, len);
  }

  const engines = [mid - half * 0.5, mid + half * 0.5].map((y) => ({ x: x0 - u(44), y: Math.round(y - u(34)), w: u(50), h: u(68) }));
  for (const e of engines) {
    c.fill(HULL.line, e.x, e.y, e.w, e.h);
    c.fill(HULL.mid, e.x + p, e.y + p, e.w - p, e.h - 2 * p);
    c.fill(HULL.light, e.x + p, e.y + p, e.w - p, 2 * p);
    c.fill(HULL.deep, e.x + p, e.y + e.h - 3 * p, e.w - p, 2 * p);
    c.fill(HULL.hi, e.x + u(6), e.y + u(6), e.w - u(6), p);
    c.fill(HULL.dark, e.x + u(6), e.y + e.h - u(6), e.w - u(6), p);
  }
  env.walls.push((ctx, now) => {
    for (const [k, e] of engines.entries()) {
      const len = u(46) + u(16) * flicker(now, k * 3.1);
      for (let x = 0; x < len; x += p) {
        const t = x / len;
        const h = Math.round((e.h - u(10)) * (1 - t) / p) * p;
        ctx.fillStyle = t < 0.3 ? '#fff2c0' : t < 0.6 ? '#f2c14e' : '#e98a2f';
        ctx.fillRect(Math.round(e.x - x - p), Math.round(e.y + (e.h - h) / 2), p, h);
      }
    }
  });

  const span = x1 - x0;
  for (const f of [0.3, 0.7]) {
    const x = Math.round(x0 + span * f);
    drawSprite(c.g, TURRET, x, y0 - TURRET.h * p + 3 * p, p);
    drawSprite(c.g, { ...TURRET, cells: TURRET.cells.map(([cx, cy, k]) => [cx, TURRET.h - 1 - cy, k]) }, x, y1 - 3 * p, p);
  }

  const scx = (x0 + x1 + nose) / 2;
  const srx = ((x1 + nose - x0) / 2) * Math.SQRT2 + u(10);
  const sry = half * Math.SQRT2 + u(10);
  const twinkles = Array.from({ length: Math.round((width * height) / (u(140) * u(140))) }, () => ({ x: Math.round(random() * width), y: Math.round(random() * height), phase: random() * 6 }))
    .filter((t) => ((t.x - scx) / srx) ** 2 + ((t.y - mid) / sry) ** 2 > 1);
  env.walls.push((ctx, now) => {
    ctx.save();
    ctx.strokeStyle = `rgb(110 190 255 / ${0.45 + 0.2 * Math.sin(now / 600)})`;
    ctx.lineWidth = p;
    ctx.beginPath();
    ctx.ellipse(scx, mid, srx, sry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgb(110 190 255 / 0.15)';
    ctx.lineWidth = 3 * p;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    for (const s of twinkles) {
      if (Math.sin(now / 700 + s.phase) <= 0.6) continue;
      ctx.fillRect(s.x - p, s.y, 3 * p, p);
      ctx.fillRect(s.x, s.y - p, p, 3 * p);
    }
  });
  c.reserve(scx - srx, mid - sry, 2 * srx, 2 * sry);

  // A banded planet in a free corner, lit from the top left.
  const r = Math.round(u(60) / p) * p;
  const corners = [[r + u(20), r + u(20)], [width - r - u(20), r + u(20)], [r + u(20), height - r - u(20)], [width - r - u(20), height - r - u(20)]];
  const free = corners.filter(([x, y]) => c.free(x - r, y - r, 2 * r, 2 * r));
  if (free.length) {
    const [cx, cy] = c.pick(free);
    const bands = [PURPLE.mid, PURPLE.light, PURPLE.dark, PINK.dark];
    for (let y = -r; y < r; y += p) {
      const w = Math.round(Math.sqrt(r * r - y * y) / p) * p;
      c.fill(PURPLE.line, cx - w - p, cy + y, 2 * w + 2 * p, p);
      c.fill(bands[Math.floor((y + r) / u(16)) % bands.length], cx - w, cy + y, 2 * w, p);
      c.fill('rgb(255 255 255 / 0.18)', cx - w, cy + y, w * 0.5, p);
      c.fill('rgb(10 0 30 / 0.4)', cx + w * 0.3, cy + y, w * 0.7, p);
    }
  }
}

function plain(c) {
  c.fill('#d3ccbc', 0, 0, c.width, c.height);
  for (const exit of c.exits) if (exit.dir === 'down') c.fill('#c9c0ac', exit.x, exit.y, exit.w, Math.max(12, c.u(56)));
}

const PAINTERS = { none: plain, ville: city, village, campagne: countryside, mer: seaside, espace: space };
