// What makes the office feel like the season, on top of the pumpkins and the
// tree placed by office.js: a garland along every wall, something on the door
// and on a bare stretch of wall, a few things on the floor. Seasons: Halloween,
// Christmas, Easter and the Schueberfouer, Luxembourg's big summer funfair.
// Drawn in the GBA style of gba-palette.js: outlined, three to five tones each.
import { INK, drawSprite, sprite } from './pixels.js';
import {
  BLACK, BLUE, DARK_METAL, GLASS, GOLD, GREEN, LEAF, METAL, ORANGE, PAPER, PINK, PURPLE, RED, SCREEN,
  SNOW, TERRACOTTA, WHITE, WOOD, YELLOW,
} from './gba-palette.js';

// A GBA-style sprite: rows of keys looked up in `palette`, ringed by a
// one-pixel `outline`, so it is two pixels wider and taller than its rows.
// Rows can also be arrays of hex colours. Keys that are INK letters and not in
// the palette stay letters (the candles' `E` wicks); keys in `bare` (wicks,
// strings, steam) get no outline of their own.
export function outlined(rows, palette, outline, bare = '') {
  const w = rows[0].length;
  const h = rows.length;
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`row ${i} is ${r.length} wide, not ${w}`);
  });
  const key = (x, y) => (y >= 0 && y < h && x >= 0 && x < w ? rows[y][x] : '.');
  const solid = (x, y) => key(x, y) !== '.' && !bare.includes(key(x, y));
  const cells = [];
  for (let y = -1; y <= h; y++) {
    for (let x = -1; x <= w; x++) {
      const c = key(x, y);
      if (c !== '.') {
        const color = palette[c] ?? (c[0] === '#' || INK[c] ? c : null);
        if (!color) throw new Error(`no colour for ${c}`);
        cells.push([x + 1, y + 1, color]);
      } else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        cells.push([x + 1, y + 1, outline]);
      }
    }
  }
  return { cells, w: w + 2, h: h + 2 };
}

// A ramp as the keys h (glint), l, m, d, e (deep), for sprites drawn in one material.
const tones = (r) => ({ h: r.hi, l: r.light, m: r.mid, d: r.dark, e: r.deep });

// Colours the shared palette lacks: the flags' blues and the Easter pastels.
const FLAG_BLUE = { hi: '#b0e8fc', light: '#48c0ee', mid: '#00a1de', dark: '#0078b0', deep: '#00547e', line: '#002a42' };
const NAVY = { hi: '#8aa0d8', light: '#5470b4', mid: '#2f4a8a', dark: '#22366a', deep: '#18264c', line: '#0c1428' };
const PASTEL_YELLOW = { hi: '#fffbe4', light: '#fff0a8', mid: '#f6e08a', dark: '#d8b858', deep: '#a88a38', line: '#54441a' };
const PASTEL_BLUE = { hi: '#f0f8ff', light: '#cce2f8', mid: '#a9cdee', dark: '#7aa8d4', deep: '#4e7cac', line: '#243e5a' };
const PASTEL_GREEN = { hi: '#f0fae8', light: '#d2efc6', mid: '#b5dfa6', dark: '#84bc74', deep: '#58904c', line: '#2a4824' };
const BROWN = { hi: '#e0a878', light: '#c08050', mid: '#9a6b3f', dark: '#704a28', deep: '#523418', line: '#2e1a0a' };
const CHOCOLATE = { hi: '#c89068', light: '#a06a40', mid: '#7a4a28', dark: '#5a3218', deep: '#42220e', line: '#241006' };
const PASTRY = { hi: '#fae0a8', light: '#eebc6c', mid: '#d6944a', dark: '#ae6c2c', deep: '#844c1a', line: '#44260a' };

// The INK letters seasons pick colours by (flags, pennants, presents, bulbs), as ramps.
const RAMPS = {
  R: RED, W: WHITE, c: FLAG_BLUE, N: NAVY, K: BLACK, Y: YELLOW, B: BLUE, P: GREEN, g: LEAF, A: METAL,
  q: PINK, y: PASTEL_YELLOW, b: PASTEL_BLUE, l: PASTEL_GREEN, o: ORANGE, n: TERRACOTTA, v: PURPLE, H: BROWN,
};

const BAT = outlined([
  'm.......m',
  'ml.l.l.lm',
  'mmlrlrlmm',
  '.md.m.dm.',
  '..d...d..',
], { l: PURPLE.dark, m: PURPLE.deep, d: '#341c52', r: RED.light }, PURPLE.line);
// A sheet ghost, the light on its top left.
const GHOST = outlined([
  '..hhlm..',
  '.hllllm.',
  'hlkllkmd',
  'llkllkmd',
  'llllmmmd',
  'lllkkmmd',
  'lmmmmmdd',
  'md.mm.dd',
], { ...tones(SNOW), k: '#2c2e4a' }, SNOW.line);
// An iron cauldron with a green brew; the brew glows at night.
const BREW = { H: '#f0ffc0', b: '#9be05a', G: '#56b03a' };
const CAULDRON = outlined([
  '..H..b.H..',
  '.bGGbGGGb.',
  'hlllllllld',
  '.mllmmmmd.',
  'mlmmmmmmdd',
  'mlmmmmmmde',
  '.mmmmmdde.',
  '..e....e..',
], { ...tones(DARK_METAL), ...BREW }, DARK_METAL.line);
const BREW_COLORS = new Set(Object.values(BREW));
const CAULDRON_BREW = { cells: CAULDRON.cells.filter(([, , c]) => BREW_COLORS.has(c)) };
// Fir with berries and a red bow, hung on the door.
const WREATH = outlined([
  '...hlm...',
  '.hlrlmrm.',
  'hlm...mdm',
  'lr.....dm',
  'lm.....rd',
  'mr.....dd',
  'mdm...mdd',
  '.mdrDrdd.',
  '...rRD...',
  '...R.D...',
], { h: LEAF.hi, l: LEAF.light, m: LEAF.mid, d: LEAF.dark, r: RED.light, R: RED.mid, D: RED.dark }, LEAF.line);
// Red, green and blue stockings with a fur cuff, a white heel and toe.
const STOCKINGS = [RED, GREEN, BLUE].map((r) => outlined([
  'hllm..',
  'lmmd..',
  'abbc..',
  'abbc..',
  'abbcc.',
  'abbbhl',
  'bbbclm',
  '.cccmd',
], { h: WHITE.hi, l: WHITE.light, m: WHITE.mid, d: WHITE.dark, a: r.light, b: r.mid, c: r.dark }, r.line));
const POINSETTIA = outlined([
  '..rr.rR..',
  '.rhrRrRD.',
  'rRRRyRRDD',
  'lgRYyYRDd',
  '.lgRRRDd.',
  '..PPPPp..',
  '...ppq...',
  '...pqq...',
], {
  r: RED.light, h: RED.hi, R: RED.mid, D: RED.dark, y: YELLOW.light, Y: GOLD.mid,
  l: LEAF.light, g: LEAF.mid, d: LEAF.dark, P: TERRACOTTA.light, p: TERRACOTTA.mid, q: TERRACOTTA.dark,
}, '#3a1410');
// Painted eggs: a top colour and a band of another.
const egg = (top, band) => outlined([
  '.la.',
  'laab',
  'BBBC',
  'aabc',
  '.bc.',
], { l: top.hi, a: top.light, b: top.mid, c: top.dark, B: band.mid, C: band.dark }, top.line);
const EGGS = [
  egg(PINK, PASTEL_YELLOW), egg(PASTEL_BLUE, PASTEL_GREEN), egg(PASTEL_YELLOW, PINK),
  egg(PASTEL_GREEN, PASTEL_BLUE), egg(RED, YELLOW), egg(BLUE, WHITE),
];
const BASKET = outlined([
  '..hlllll..',
  '.l......d.',
  'l.pp.bb.yd',
  'lpPPbBByYd',
  'hlllllllmd',
  'lmdmdmdmde',
  '.dededede.',
], { ...tones(WOOD), p: PINK.light, P: PINK.mid, b: BLUE.light, B: BLUE.mid, y: YELLOW.light, Y: YELLOW.mid }, WOOD.line);
const CHOCOLATE_BUNNY = outlined([
  '.h.l..',
  '.l.m..',
  '.lhm..',
  '.lkmm.',
  'hllmm.',
  'lmmmmd',
  'lmmmdd',
  '.mmddd',
  'rRRYRD',
], { ...tones(CHOCOLATE), k: CHOCOLATE.line, r: RED.light, R: RED.mid, D: RED.dark, Y: GOLD.light }, CHOCOLATE.line);
const SPRING_WREATH = outlined([
  '...lql...',
  '.lmlylmd.',
  'lmq...qmd',
  'ml.....dm',
  'ym.....my',
  'ml.....dd',
  'lmq...qdd',
  '.dmdbdmd.',
  '...dqd...',
], { l: LEAF.light, m: LEAF.mid, d: LEAF.dark, q: PINK.mid, y: YELLOW.light, b: BLUE.light }, LEAF.line);
// A poster of the big wheel, with the flag's colours.
const FOUER_POSTER = outlined([
  'FFFFFFFFFFFf',
  'Fhsssssssssf',
  'Fsssbbbbsssf',
  'Fssbssbsbssf',
  'FsbsRsbsYsbf',
  'Fsbbbbbbbbsf',
  'FsbscsbsRsbf',
  'Fssbssbsbssf',
  'Fsssbbbbsssf',
  'Fssssbbssssf',
  'FgggbggbGGGf',
  'FRRRRRRRRRRf',
  'FWWWWWWWWWWf',
  'Fccccccccccf',
  'ffffffffffff',
], {
  F: WOOD.mid, f: WOOD.deep, h: SCREEN.hi, s: SCREEN.light, b: NAVY.light, R: RED.mid, Y: YELLOW.mid,
  c: FLAG_BLUE.mid, g: LEAF.light, G: LEAF.mid, W: WHITE.light,
}, WOOD.line);
const BALLOONS = outlined([
  '.rR.....',
  'rhRD.bB.',
  'rRRDbiBn',
  '.DD.bBBn',
  '..s..nn.',
  '..s.jyY.',
  '..syyYYz',
  '...sYYz.',
  '...s.zs.',
  '...s.s..',
  '....ss..',
  '...wWW..',
], {
  h: RED.hi, r: RED.light, R: RED.mid, D: RED.dark, i: BLUE.hi, b: BLUE.light, B: BLUE.mid, n: BLUE.dark,
  j: YELLOW.hi, y: YELLOW.light, Y: YELLOW.mid, z: YELLOW.dark, s: '#8a8070', w: WOOD.mid, W: WOOD.dark,
}, '#3a2420', 's');
const TEDDY = outlined([
  'ld..ld',
  'lhllmd',
  '.lkmk.',
  '.lppm.',
  'hllmmd',
  'lmppmd',
  '.lmmd.',
  'lm..md',
], { h: BROWN.hi, l: BROWN.light, m: BROWN.mid, d: BROWN.dark, p: '#f0d0a0', k: BROWN.line }, BROWN.line);
// Live bunnies, facing right: sitting, and stretched mid-hop. l, m, d are the
// coat, t the tail.
const BUNNY_SIT = [
  '......lm.',
  '......lm.',
  '.....llmd',
  '.....lkmd',
  '.llllmmm.',
  'tlmmmmmd.',
  '.mmmmmdd.',
  '..d..dd..',
];
const BUNNY_HOP = [
  '.......lm',
  '......lm.',
  '.....llmd',
  '.lllllkmd',
  'tlmmmmmd.',
  '.mmmmmd..',
  'dd.....d.',
  '.........',
];
const COATS = [
  [WHITE, '#c9c5b9'], [BROWN, '#ffffff'], [{ light: '#b4b0a8', mid: '#8f8b82', dark: '#68645c', line: '#34322e' }, '#ffffff'],
  [{ light: '#ecc088', mid: '#d1a06a', dark: '#a87848', line: '#4a3018' }, '#ffffff'], [CHOCOLATE, '#ffffff'],
  [{ light: '#dcd8cc', mid: '#b8b3a7', dark: '#8e897e', line: '#46423a' }, '#ffffff'],
];
const bunny = (rows, coat, tail) => outlined(rows, { l: coat.light, m: coat.mid, d: coat.dark, t: tail, k: '#2a1810' }, coat.line);
const BUNNIES = COATS.map(([coat, tail]) => ({ sit: bunny(BUNNY_SIT, coat, tail), hop: bunny(BUNNY_HOP, coat, tail) }));
// Small, so no outline: dark legs, a shaded body, a red eye.
const SPIDER_INK = { k: '#2c2236', b: '#54406a', h: '#8a74a4', r: '#e04040' };
const SPIDER = [sprite(['k.k.k', '.hbr.', 'k.k.k'], SPIDER_INK), sprite(['.k.k.', 'khbrk', '.k.k.'], SPIDER_INK)];
const GHOST_ROWS = [
  '.hllm.',
  'hllllm',
  'lfllfm',
  'llllmd',
  'llffmd',
  'lmmmmd',
  'm.md.d',
];
const LITTLE_GHOST = outlined(GHOST_ROWS, { h: SNOW.hi, l: SNOW.light, m: SNOW.mid, d: SNOW.dark, f: '#3a3c5a' }, SNOW.line);
// Frightened, like the ghosts of Pac-Man: blue with a wavy mouth, flashing
// white just before it calms down.
const SCARED_ROWS = [
  '.hllm.',
  'hllllm',
  'lfllfm',
  'llllmd',
  'llflfd',
  'lflfmd',
  'm.md.d',
];
const SCARED_GHOST = outlined(SCARED_ROWS, { h: BLUE.light, l: BLUE.mid, m: BLUE.dark, d: BLUE.deep, f: '#ffd0c0' }, BLUE.line);
const SCARED_FLASH = outlined(SCARED_ROWS, { h: WHITE.hi, l: WHITE.light, m: WHITE.mid, d: WHITE.dark, f: RED.mid }, WHITE.line);
const flipped = (s) => ({ ...s, cells: s.cells.map(([x, y, c]) => [s.w - 1 - x, y, c]) });

// National days: the flag's three colours, and whether its bands are vertical.
export const FLAGS = {
  'fete-lu': { colors: ['R', 'W', 'c'], vertical: false },
  'fete-fr': { colors: ['N', 'W', 'R'], vertical: true },
  'fete-be': { colors: ['K', 'Y', 'R'], vertical: true },
  'fete-de': { colors: ['K', 'R', 'Y'], vertical: false },
};
// A waving flag: light along its top, a fold darker, a crest lighter.
const flag = ({ colors, vertical }) => outlined(Array.from({ length: 6 }, (_, y) => Array.from({ length: 9 }, (_, x) => {
  const r = RAMPS[colors[vertical ? Math.floor(x / 3) : Math.floor(y / 2)]];
  if (y === 0 || x === 1) return r.light;
  if (y === 5 || x === 5 || x === 6) return r.dark;
  return r.mid;
})), {}, '#2a2420');
const MASK = outlined([
  'h.......m',
  'hllllmmmd',
  'llkllmkmd',
  '.lmmYmmd.',
  '..m...d..',
], { ...tones(PURPLE), k: BLACK.mid, Y: GOLD.light }, PURPLE.line);
// A boot filled with mandarins and sweets.
const BOOT = outlined([
  '.oOrR..',
  'hlllmd.',
  '.lmmd..',
  '.lmmd..',
  '.lmmmd.',
  'lmmmmmd',
  'deeeeee',
], { ...tones(BLACK), o: ORANGE.light, O: ORANGE.mid, r: RED.light, R: RED.mid }, BLACK.line);
// The Kleeschen's brioche man, a Boxemännchen.
const BREAD_ROWS = [
  '..hl..',
  '.lkmk.',
  '.lmmd.',
  'hlmmmd',
  '.lwmd.',
  '.lmmd.',
  '.m..d.',
];
const BREAD = { ...tones(PASTRY), k: '#3a1c10', w: '#ffffff' };
const BREAD_MAN = outlined(BREAD_ROWS, BREAD, PASTRY.line);
// Presents: rectangular boxes tied with a ribbon and a bow, stacked two or
// three high, the biggest at the bottom; each box shows its lid in light tones.
const WRAPS = [['R', 'Y'], ['B', 'W'], ['P', 'R'], ['Y', 'R'], ['v', 'Y'], ['c', 'W'], ['q', 'R'], ['W', 'R']];
export function giftStack(random, layers = 2 + Math.floor(random() * 2), widest = 9 + Math.floor(random() * 4)) {
  const boxes = [];
  let w = widest;
  for (let i = 0; i < layers && w >= 4; i++) {
    const h = 3 + Math.floor(random() * 3);
    boxes.push({ w, h, wrap: WRAPS[Math.floor(random() * WRAPS.length)], shift: i ? Math.floor(random() * 3) - 1 : 0 });
    w -= 2 + Math.floor(random() * 3);
  }
  const width = boxes[0].w;
  const height = boxes.reduce((sum, b) => sum + b.h, 0) + 2;
  const grid = Array.from({ length: height }, () => Array(width).fill('.'));
  const set = (y, x, c) => {
    if (grid[y]?.[x] !== undefined) grid[y][x] = c;
  };
  let bottom = height;
  for (const { w: bw, h, wrap: [body, ribbon], shift } of boxes) {
    const [B, R] = [RAMPS[body], RAMPS[ribbon]];
    const left = Math.max(0, Math.min(width - bw, Math.floor((width - bw) / 2) + shift));
    const mid = left + Math.floor(bw / 2);
    const top = bottom - h;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < left + bw; x++) {
        const lid = y === top;
        const last = y === bottom - 1;
        const edge = x === left ? 'light' : x === left + bw - 1 ? 'dark' : 'mid';
        let c = lid ? (x === left ? B.hi : B.light) : last ? B.deep : B[edge];
        if (x === mid || y === top + 1) c = lid ? R.light : last ? R.dark : x === left + bw - 1 ? R.dark : R.mid;
        grid[y][x] = c;
      }
    }
    bottom = top;
  }
  // The bow on the top box: two loops and a knot.
  const top = boxes[boxes.length - 1];
  const R = RAMPS[top.wrap[1]];
  const topLeft = Math.max(0, Math.min(width - top.w, Math.floor((width - top.w) / 2) + top.shift));
  const mid = topLeft + Math.floor(top.w / 2);
  const bowRow = bottom - 1;
  set(bowRow, mid - 1, R.mid);
  set(bowRow, mid, R.dark);
  set(bowRow, mid + 1, R.mid);
  set(bowRow - 1, mid - 2, R.light);
  set(bowRow - 1, mid - 1, R.hi);
  set(bowRow - 1, mid + 1, R.light);
  set(bowRow - 1, mid + 2, R.mid);
  while (grid.length && grid[0].every((c) => c === '.')) grid.shift();
  return outlined(grid, {}, '#2c2030');
}
// A fixed pile under every Christmas tree (a seeded sequence, the same each time).
const pileRandom = (() => {
  let a = 7;
  return () => ((a = (a * 16807) % 2147483647) / 2147483647);
})();
export const TREE_GIFTS = [giftStack(pileRandom, 3), giftStack(pileRandom, 1, 6)];

const PENNANTS = {
  halloween: ['o', 'K', 'v'],
  paques: ['q', 'y', 'b', 'l'],
  fouer: ['R', 'W', 'c'],
  fuesend: ['R', 'Y', 'B', 'P', 'q', 'v'],
  kleeschen: ['R', 'Y'],
  'nouvel-an': ['Y', 'A', 'W'],
  ...Object.fromEntries(Object.entries(FLAGS).map(([k, f]) => [k, f.colors])),
};
const BULB_COLORS = ['R', 'Y', 'B', 'P'];
const FAIR_BULBS = ['Y', 'W', 'R', 'Y', 'W', 'c'];

// A wall-wide garland: hooks every so often, sagging in between. `y(x)` gives
// its height at x.
function sag(x0, x1, top, u) {
  const span = x1 - x0;
  const hooks = Math.max(1, Math.round(span / u(120)));
  const step = span / hooks;
  const depth = u(12);
  return {
    hooks: Array.from({ length: hooks + 1 }, (_, i) => x0 + i * step),
    y: (x) => top + depth * Math.sin(Math.PI * (((x - x0) % step) / step)),
  };
}

// A pennant per colour letter, cut from cloth lit from the top left.
const pennants = {};
const pennant = (c) => (pennants[c] ??= outlined([
  'hlmmd',
  '.lmd.',
  '.lmd.',
  '..d..',
], tones(RAMPS[c]), RAMPS[c].line));
const TWINE = '#5a4632';

// Pennants on a string, with now and then a paper bat or a painted egg.
function pennantGarland(g, x0, x1, top, { p, u }, colors, special) {
  const line = sag(x0, x1, top + u(6), u);
  g.fillStyle = TWINE;
  for (let x = x0; x < x1; x += p) g.fillRect(Math.round(x), Math.round(line.y(x)), p, Math.max(1, p / 2));
  let i = 0;
  for (let x = x0 + u(14); x < x1 - u(14); x += u(38), i++) {
    const y = Math.round(line.y(x));
    const s = special && i % 4 === 3 ? special(i) : pennant(colors[i % colors.length]);
    drawSprite(g, s, x - (s.w * p) / 2, y - p, p);
  }
}

// A red bow at each hook of the Christmas garland.
const BOW = outlined(['hr.rD', 'rRkRD', '.r.D.'], { h: RED.hi, r: RED.light, R: RED.mid, D: RED.dark, k: RED.deep }, RED.line);

// A fir garland: tufts above and below a thick rope of needles, lit from above.
function christmasGarland(g, x0, x1, top, { p, u }, now) {
  const line = sag(x0, x1, top + u(6), u);
  for (let x = x0, i = 0; x < x1; x += p, i++) {
    const y = Math.round(line.y(x));
    const rx = Math.round(x);
    g.fillStyle = LEAF.line;
    if (i % 2 === 0) g.fillRect(rx, y - 2 * p, p, p);
    g.fillRect(rx, y + 2 * p, p, p);
    g.fillStyle = i % 2 === 0 ? LEAF.light : LEAF.mid;
    g.fillRect(rx, y - p, p, p);
    g.fillStyle = i % 4 === 0 ? LEAF.hi : LEAF.light;
    g.fillRect(rx, y, p, p);
    g.fillStyle = i % 3 === 0 ? LEAF.deep : LEAF.dark;
    g.fillRect(rx, y + p, p, p);
    if (i % 2) {
      g.fillStyle = LEAF.mid;
      g.fillRect(rx, y - 2 * p, p, p);
    }
  }
  for (const x of line.hooks) drawSprite(g, BOW, x - (BOW.w * p) / 2, Math.round(line.y(x)) - 2 * p, p);
  drawBulbs(g, christmasBulbs(x0, x1, line, p, u), p, now);
}

function christmasBulbs(x0, x1, line, p, u, colors = BULB_COLORS, below = 3) {
  const bulbs = [];
  for (let x = x0 + u(10), i = 0; x < x1 - u(6); x += u(20), i++) bulbs.push([Math.round(x), Math.round(line.y(x)) + below * p, colors[i % colors.length]]);
  return bulbs;
}

// Bulbs blink, a third of them off at a time; `fast` makes them chase like a
// funfair's. Each is two pixels tall, its glint on top; Christmas ones hang
// from a dark socket.
function drawBulbs(ctx, bulbs, p, now, fast = false) {
  const step = Math.floor(now / (fast ? 220 : 700));
  bulbs.forEach(([x, y, c], i) => {
    const r = RAMPS[c];
    const on = (i + step) % 3 !== 0;
    if (!fast) {
      ctx.fillStyle = LEAF.line;
      ctx.fillRect(x, y - p, p, p);
    }
    ctx.fillStyle = on ? r.hi : r.dark;
    ctx.fillRect(x, y, p, p);
    ctx.fillStyle = on ? r.mid : r.deep;
    ctx.fillRect(x, y + p, p, p);
  });
}

// A string of funfair bulbs under flag-coloured pennants.
function fairGarland(g, x0, x1, top, env, now) {
  pennantGarland(g, x0, x1, top, env, PENNANTS.fouer);
  drawBulbs(g, christmasBulbs(x0, x1, sag(x0, x1, top + env.u(6), env.u), env.p, env.u, FAIR_BULBS, 0), env.p, now, true);
}

// Halos at night, one per stretch of bulbs; the first one also redraws them all.
function bulbGlows(env, bulbs, fast) {
  for (let k = 0; k < bulbs.length; k += 4) {
    const [x, y] = bulbs[Math.min(bulbs.length - 1, k + 2)];
    env.glows.push({ x, y, r: 9, draw: k === 0 ? (ctx, now) => drawBulbs(ctx, bulbs, env.p, now, fast) : () => {} });
  }
}

// A cobweb in a top corner of the wall: threads from the corner, crossed by
// rings. `dir` is 1 for the left corner, -1 for the right one.
function cobweb(g, cornerX, top, dir, p) {
  const cells = new Set();
  const put = (x, y) => cells.add(`${x},${y}`);
  const line = (ax, ay, bx, by) => {
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let i = 0; i <= n; i++) put(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n));
  };
  const angles = [0, 0.45, 0.785, 1.12, 1.5708];
  for (const a of angles.slice(1, -1)) line(0, 0, Math.round(10 * Math.cos(a)), Math.round(10 * Math.sin(a)));
  for (const r of [3, 6, 9]) {
    const pts = angles.map((a) => [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))]);
    for (let i = 0; i + 1 < pts.length; i++) line(...pts[i], ...pts[i + 1]);
  }
  g.fillStyle = 'rgb(120 116 108 / 0.55)';
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    g.fillRect(Math.round(cornerX + (dir > 0 ? x : -x - 1) * p), top + y * p, p, p);
  }
}

// The wall of a room or of the open space. `door` is { left, top } of the door
// sprite; `spot` a stretch of bare wall ({ x, w }) for a ghost or stockings.
export function seasonWall(g, env, { x0, x1, top, wall, door, spot }) {
  const { season, p, u } = env;
  if (season === 'halloween') {
    cobweb(g, x0, top, 1, p);
    cobweb(g, x1, top, -1, p);
    // Garlands are redrawn each frame after the skies, which repaint the glass they cross.
    env.walls.push((ctx) => pennantGarland(ctx, x0 + u(40), x1 - u(40), top, env, PENNANTS.halloween, () => BAT));
    if (spot) {
      // A sheet ghost hanging from the ceiling.
      const gx = Math.round(spot.x - (GHOST.w * p) / 2);
      const gy = Math.round(wall - u(58));
      g.fillStyle = TWINE;
      g.fillRect(Math.round(spot.x), top, Math.max(1, p / 2), gy - top + p);
      drawSprite(g, GHOST, gx, gy, p);
    }
  } else if (season === 'noel') {
    const from = x0 + u(20);
    const to = x1 - u(20);
    env.walls.push((ctx, now) => christmasGarland(ctx, from, to, top, env, now));
    bulbGlows(env, christmasBulbs(from, to, sag(from, to, top + u(6), u), p, u), false);
    if (door) drawSprite(g, WREATH, door.left + 0.5 * p, door.top + p, p);
    if (spot && spot.w >= u(96)) {
      // Three stockings on a little wooden rail, its knobs at both ends.
      const railY = Math.round(wall - u(56));
      const width = u(90);
      const railX = Math.round(spot.x - width / 2);
      g.fillStyle = WOOD.line;
      g.fillRect(railX - p, railY - p, Math.round(width) + 2 * p, 3 * p);
      g.fillStyle = WOOD.mid;
      g.fillRect(railX, railY, Math.round(width), p);
      g.fillStyle = WOOD.light;
      g.fillRect(railX, railY, Math.round(width), Math.max(1, Math.round(p / 2)));
      STOCKINGS.forEach((s, i) => drawSprite(g, s, railX + u(4) + i * u(27), railY + p, p));
    }
  } else if (season === 'paques') {
    env.walls.push((ctx) => pennantGarland(ctx, x0 + u(30), x1 - u(30), top, env, PENNANTS.paques, (i) => EGGS[i % EGGS.length]));
    if (door) drawSprite(g, SPRING_WREATH, door.left + 0.5 * p, door.top + p, p);
    if (spot) {
      // Painted eggs hanging from the ceiling at three heights.
      [-1, 0, 1].forEach((k, i) => {
        const ex = Math.round(spot.x + k * u(16));
        const ey = Math.round(wall - u(70) + i % 2 * u(14) + (k === 0 ? u(8) : 0));
        g.fillStyle = TWINE;
        g.fillRect(Math.round(ex + 2.75 * p), top, Math.max(1, p / 2), ey - top + p);
        drawSprite(g, EGGS[i + 1], ex, ey, p);
      });
    }
  } else if (season === 'fuesend' || season === 'kleeschen' || season === 'nouvel-an' || FLAGS[season]) {
    const special = season === 'fuesend' ? () => MASK : null;
    env.walls.push((ctx) => pennantGarland(ctx, x0 + u(30), x1 - u(30), top, env, PENNANTS[season], special));
    if (FLAGS[season] && spot) {
      // The flag on a little pole.
      const f = flag(FLAGS[season]);
      const fx = Math.round(spot.x - (f.w * p) / 2);
      const fy = Math.round(wall - u(80));
      g.fillStyle = WOOD.dark;
      g.fillRect(fx - p, fy, p, u(56));
      g.fillStyle = GOLD.light;
      g.fillRect(fx - p, fy - p, p, p);
      drawSprite(g, f, fx, fy, p);
    }
  } else if (season === 'fouer') {
    const from = x0 + u(20);
    const to = x1 - u(20);
    env.walls.push((ctx, now) => fairGarland(ctx, from, to, top, env, now));
    bulbGlows(env, christmasBulbs(from, to, sag(from, to, top + u(6), u), p, u, FAIR_BULBS, 0), true);
    if (spot && spot.w >= u(70)) drawSprite(g, FOUER_POSTER, spot.x - (FOUER_POSTER.w * p) / 2, wall - u(30) - FOUER_POSTER.h * p, p);
  }
}

// Snow piled on a window's sill and lower corners.
export function snowSill(g, left, top, model, p) {
  const bottom = Math.round(top + (model.h - 1) * p);
  const x0 = Math.round(left - p);
  g.fillStyle = SNOW.light;
  g.fillRect(x0, bottom, (model.w + 2) * p, p);
  g.fillStyle = SNOW.dark;
  g.fillRect(x0, bottom + p, (model.w + 2) * p, Math.max(1, Math.round(p / 2)));
  // Drifts: a glint on the left, shade on the right.
  for (let x = 0; x < model.w; x += 5) {
    const dx = Math.round(left + x * p);
    g.fillStyle = SNOW.hi;
    g.fillRect(dx, bottom - p, p, p);
    g.fillStyle = SNOW.mid;
    g.fillRect(dx + p, bottom - p, p, p);
  }
}

// Things on the floor: a bubbling cauldron, or poinsettias. `place(s)` finds
// room for a sprite and returns its { left, top }, or null.
// Confetti over the floor `area`, painted into the background.
function confetti(g, area, p, colors) {
  const n = Math.round(((area.x1 - area.x0) * (area.y1 - area.y0)) / (p * p * 900));
  for (let i = 0; i < n; i++) {
    const r = RAMPS[colors[i % colors.length]];
    g.fillStyle = i % 3 ? r.mid : r.light;
    g.fillRect(Math.round(area.x0 + Math.random() * (area.x1 - area.x0)), Math.round(area.y0 + Math.random() * (area.y1 - area.y0)), p, Math.max(1, p / 2));
  }
}

export function seasonFloor(env, place, g, area) {
  const { season, p, props, glows } = env;
  if (season === 'fuesend') confetti(g, area, p, PENNANTS.fuesend);
  if (season === 'nouvel-an') confetti(g, area, p, ['Y', 'A', 'W', 'R', 'B']);
  if (season === 'halloween') {
    const at = place(CAULDRON);
    if (at) {
      props.push({ base: Math.round(at.top + CAULDRON.h * p), draw: (ctx) => drawSprite(ctx, CAULDRON, at.left, at.top, p) });
      glows.push({ draw: (ctx) => drawSprite(ctx, CAULDRON_BREW, at.left, at.top, p), left: at.left, top: at.top, p, x: at.left + 6 * p, y: at.top + 2 * p, r: 9, box: { x: at.left, y: at.top, w: CAULDRON.w * p, h: CAULDRON.h * p } });
    }
    const candles = place(CANDLES.halloween);
    if (candles) {
      props.push({ base: Math.round(candles.top + CANDLES.halloween.h * p), draw: (ctx) => drawSprite(ctx, CANDLES.halloween, candles.left, candles.top, p) });
      candleGlow(env, [{ s: CANDLES.halloween, ...candles }], 11);
    }
  } else if (season === 'noel') {
    for (let i = 0; i < 2; i++) put(POINSETTIA);
    for (let i = 0; i < 2; i++) put(giftStack(Math.random));
  } else if (season === 'paques') {
    put(BASKET);
    put(CHOCOLATE_BUNNY);
    // The egg hunt: eggs hidden all over the floor.
    for (let i = 0; i < 5; i++) put(EGGS[i % EGGS.length]);
  } else if (season === 'fouer') {
    put(BALLOONS);
    put(TEDDY);
  } else if (season === 'kleeschen') {
    put(BOOT);
    put(BOOT);
    put(BREAD_MAN);
  }
  yearFloor(env, put, g, area);
  yearCritters(env, area, place);

  function put(s) {
    const at = place(s);
    if (at) props.push({ base: Math.round(at.top + s.h * p), draw: (ctx) => drawSprite(ctx, s, at.left, at.top, p) });
  }
}

// ---- Things that move: drawn by props whose base follows them, so they sort
// with the furniture and the Clawds.

// Wanders the floor `area` ({ x0, x1, y0, y1 }): goes somewhere close, waits,
// goes again. `step(dt)` advances it; x, y are its feet.
function wanderer(area, { reach, speed, rest }) {
  const w = {
    x: area.x0 + Math.random() * (area.x1 - area.x0),
    y: area.y0 + Math.random() * (area.y1 - area.y0),
    dir: Math.random() < 0.5 ? 1 : -1,
    moving: false,
    travelled: 0,
    until: 0,
    last: 0,
    tx: 0,
    ty: 0,
    step(now) {
      const dt = Math.min(0.1, (now - (w.last || now)) / 1000);
      w.last = now;
      if (!w.moving) {
        if (now < w.until) return;
        w.tx = Math.min(area.x1, Math.max(area.x0, w.x + (Math.random() * 2 - 1) * reach));
        w.ty = Math.min(area.y1, Math.max(area.y0, w.y + (Math.random() * 2 - 1) * reach * 0.5));
        w.dir = w.tx >= w.x ? 1 : -1;
        w.moving = true;
        return;
      }
      const dx = w.tx - w.x;
      const dy = w.ty - w.y;
      const dist = Math.hypot(dx, dy);
      const move = speed * dt;
      if (dist <= move) {
        w.x = w.tx;
        w.y = w.ty;
        w.moving = false;
        w.until = now + rest[0] + Math.random() * (rest[1] - rest[0]);
        return;
      }
      w.x += (dx / dist) * move;
      w.y += (dy / dist) * move;
      w.travelled += move;
    },
  };
  return w;
}

function bunnies(env, area, n) {
  const { p, u, props } = env;
  for (let i = 0; i < n; i++) {
    const look = BUNNIES[Math.floor(Math.random() * BUNNIES.length)];
    const w = wanderer(area, { reach: u(160), speed: u(70), rest: [1200, 5000] });
    const hopLen = u(22);
    props.push({
      get base() { return Math.round(w.y); },
      draw(ctx) {
        w.step(performance.now());
        // Hops: up and down along the way, sitting between two.
        const phase = (w.travelled % hopLen) / hopLen;
        const up = w.moving ? Math.sin(Math.PI * phase) * u(8) : 0;
        const s = w.moving && phase > 0.15 && phase < 0.85 ? look.hop : look.sit;
        const shown = w.dir < 0 ? flipped(s) : s;
        ctx.fillStyle = 'rgb(60 40 20 / 0.22)';
        ctx.fillRect(Math.round(w.x - 3 * p), Math.round(w.y - p / 2), 6 * p, p);
        drawSprite(ctx, shown, w.x - (s.w * p) / 2, w.y - s.h * p - up, p);
      },
    });
  }
}

function floorSpiders(env, area, n) {
  const { p, u, props } = env;
  for (let i = 0; i < n; i++) {
    const w = wanderer(area, { reach: u(140), speed: u(90), rest: [300, 2500] });
    props.push({
      get base() { return Math.round(w.y); },
      draw(ctx) {
        const now = performance.now();
        w.step(now);
        const s = SPIDER[w.moving ? Math.floor(now / 90) % 2 : 0];
        drawSprite(ctx, s, w.x - (s.w * p) / 2, w.y - s.h * p, p);
      },
    });
  }
}

// A spider letting itself down on its thread from the ceiling, waiting, and
// climbing back up.
function threadSpider(env, x, top, low) {
  const { p } = env;
  const cycle = 14000 + Math.random() * 10000;
  const offset = Math.random() * cycle;
  env.walls.push((ctx, now) => {
    const t = ((now + offset) % cycle) / cycle;
    // Down in the first quarter, hangs, back up in the third, then stays out of sight.
    const depth = t < 0.25 ? t / 0.25 : t < 0.55 ? 1 : t < 0.8 ? 1 - (t - 0.55) / 0.25 : 0;
    if (depth <= 0) return;
    const y = Math.round(top + depth * (low - top));
    ctx.fillStyle = 'rgb(90 86 80 / 0.7)';
    ctx.fillRect(Math.round(x), top, Math.max(1, p / 2), y - top);
    const s = SPIDER[t > 0.25 && t < 0.55 ? 0 : Math.floor(now / 120) % 2];
    drawSprite(ctx, s, x - 2 * p, y, p);
  });
}

// Now and then a little ghost drifts across the room, over everything, and fades.
// A click frightens it: it races around the room for a few seconds, then
// calms down and fades away.
const SCARE_MS = 2600;
const FLASH_MS = 700; // flashing at the end of the fright
function driftingGhost(env, area) {
  const { p, u, props } = env;
  const ghost = { start: performance.now() + 5000 + Math.random() * 20000, dir: 1, y: 0, at: null, scared: null };
  const span = area.x1 - area.x0 + u(80);
  const ms = (span / u(45)) * 1000;
  const top = area.y0 - u(40);
  const bottom = area.y1 - LITTLE_GHOST.h * p;
  const rest = (now) => {
    ghost.start = now + 25000 + Math.random() * 50000;
    ghost.dir = Math.random() < 0.5 ? 1 : -1;
    ghost.y = top + Math.random() * (area.y1 - area.y0) * 0.6;
    ghost.at = null;
    ghost.scared = null;
  };
  // Running away: straight lines at full speed, bouncing off the walls, now and then a new heading.
  const flee = (now, dt) => {
    const f = ghost.scared;
    if (now >= f.turn) {
      const angle = Math.atan2(f.vy, f.vx) + (Math.random() - 0.5) * 2.2;
      const speed = Math.hypot(f.vx, f.vy);
      f.vx = Math.cos(angle) * speed;
      f.vy = Math.sin(angle) * speed;
      f.turn = now + 300 + Math.random() * 400;
    }
    f.x += (f.vx * dt) / 1000;
    f.y += (f.vy * dt) / 1000;
    if (f.x < area.x0 || f.x > area.x1 - LITTLE_GHOST.w * p) f.vx = -f.vx;
    if (f.y < top || f.y > bottom) f.vy = -f.vy;
    f.x = Math.min(Math.max(f.x, area.x0), area.x1 - LITTLE_GHOST.w * p);
    f.y = Math.min(Math.max(f.y, top), bottom);
  };
  let last = performance.now();
  props.push({
    base: 1e9,
    draw(ctx) {
      const now = performance.now();
      const dt = Math.min(now - last, 100);
      last = now;
      ghost.at = null;
      if (ghost.scared) {
        const f = ghost.scared;
        const t = now - f.t0;
        if (t >= SCARE_MS + 500) return rest(now);
        flee(now, dt);
        ghost.at = { x: f.x, y: f.y };
        const flash = t > SCARE_MS - FLASH_MS && Math.floor(now / 120) % 2;
        const look = flash ? SCARED_FLASH : SCARED_GHOST;
        ctx.save();
        ctx.globalAlpha = 0.85 * Math.min(1, (SCARE_MS + 500 - t) / 500); // fades once calm
        drawSprite(ctx, f.vx < 0 ? flipped(look) : look, f.x, f.y + Math.sin(now / 90) * p, p);
        ctx.restore();
        return;
      }
      if (now < ghost.start) return;
      const t = (now - ghost.start) / ms;
      if (t >= 1) return rest(now);
      if (!ghost.y) ghost.y = top + Math.random() * (area.y1 - area.y0) * 0.6;
      const x = ghost.dir > 0 ? area.x0 - u(40) + t * span : area.x1 + u(40) - t * span;
      const y = ghost.y + Math.sin(now / 400) * u(6);
      ghost.at = { x, y };
      ctx.save();
      ctx.globalAlpha = 0.75 * Math.min(1, t * 6, (1 - t) * 6);
      drawSprite(ctx, ghost.dir > 0 ? LITTLE_GHOST : flipped(LITTLE_GHOST), x, y, p);
      ctx.restore();
    },
  });
  const hit = (x, y) => {
    const at = ghost.at;
    const pad = 2 * p;
    return Boolean(at) && x >= at.x - pad && x <= at.x + (LITTLE_GHOST.w + 2) * p && y >= at.y - pad && y <= at.y + (LITTLE_GHOST.h + 2) * p;
  };
  env.ghosts?.push({
    hit,
    // Runs off away from the click, fast.
    scare(x, y, now) {
      if (!hit(x, y) || ghost.scared) return false;
      const { x: gx, y: gy } = ghost.at;
      const cx = gx + (LITTLE_GHOST.w * p) / 2;
      const cy = gy + (LITTLE_GHOST.h * p) / 2;
      const angle = Math.atan2(cy - y, cx - x) + (Math.random() - 0.5) * 0.8;
      const speed = u(330);
      ghost.scared = { t0: now, x: gx, y: gy, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, turn: now + 350 };
      return true;
    },
  });
}

// Animals for the season, on the floor `area` of a room or of the open space.
export function seasonCritters(env, area) {
  const { season, u } = env;
  if (season === 'paques') bunnies(env, area, 2 + Math.floor(Math.random() * 2));
  else if (season === 'halloween') {
    floorSpiders(env, area, 2);
    driftingGhost(env, area);
  }
}

// Spiders on their threads along a wall (Halloween).
export function wallSpiders(env, x0, x1, top, wall) {
  if (env.season !== 'halloween') return;
  const { u } = env;
  for (let i = 0; i < 2; i++) threadSpider(env, x0 + u(60) + Math.random() * (x1 - x0 - u(120)), top, wall - u(20) - Math.random() * u(40));
}

// A toy train running round the Christmas tree and its presents: the track on
// the floor, three cars sorted with the tree as they pass behind or in front.
const car = (r, rows) => outlined(rows, { ...tones(r), k: BLACK.mid, w: BLACK.light }, r.line);
const TRAIN = [
  car(RED, ['.kk..', '.kklm', 'hllmd', 'lmmmd', '.w.w.']),
  car(BLUE, ['hlmd', 'lmmd', 'w..w']),
  car(YELLOW, ['hlmd', 'lmmd', 'w..w']),
];
export function treeTrain(g, env, cx, cy, rx, ry) {
  const { p, props } = env;
  // Rails in steel, on wooden sleepers.
  for (let a = 0, i = 0; a < Math.PI * 2; a += 0.12, i++) {
    g.fillStyle = i % 3 ? METAL.dark : WOOD.dark;
    g.fillRect(Math.round(cx + rx * Math.cos(a)), Math.round(cy + ry * Math.sin(a)), p, Math.max(1, p / 2));
  }
  TRAIN.forEach((s, k) => {
    const at = () => {
      const a = performance.now() / 1600 - k * 0.42;
      return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
    };
    props.push({
      get base() { return Math.round(at().y + p); },
      draw(ctx) {
        const { x, y } = at();
        drawSprite(ctx, s, x - (s.w * p) / 2, y - (s.h - 1) * p, p);
      },
    });
  });
}

// ---- In the windows: fireworks for New Year and national days, the
// Buergbrennen's bonfire. Drawn on the glass after the sky, at dusk and night.

const FIREWORK_COLORS = ['#ffd84a', '#ff6b6b', '#7fd4ff', '#b9ff8a', '#ffffff', '#ff9ef0'];

function fireworks(ctx, { left, top, model }, index, light, now, p) {
  if (light.night < 0.6) return;
  // Two bursts at a time in each window, each with its own rhythm.
  for (let n = 0; n < 2; n++) {
    const period = 1700 + ((index + n) % 3) * 350;
    const clock = now + index * 700 + n * 900;
    const k = Math.floor(clock / period);
    const t = (clock % period) / period;
    const rnd = (m) => {
      const v = Math.sin(k * 12.9898 + index * 78.233 + n * 19.31 + m * 37.719) * 43758.5453;
      return v - Math.floor(v);
    };
    const cx = 2 + rnd(1) * (model.w - 4);
    const cy = 1 + rnd(2) * model.h * 0.55;
    const r = 0.5 + t * (2.5 + rnd(3) * 3);
    ctx.globalAlpha = Math.min(1, 1.6 * (1 - t));
    ctx.fillStyle = FIREWORK_COLORS[Math.floor(rnd(4) * FIREWORK_COLORS.length)];
    for (const [x, y] of model.glass) {
      const d = Math.hypot(x - cx, y - cy);
      // A ring of sparks, and the core while it is young.
      if (Math.abs(d - r) < 0.75 || (t < 0.25 && d < 1)) ctx.fillRect(left + x * p, top + y * p, p, p);
    }
  }
  ctx.globalAlpha = 1;
}

function bonfire(ctx, { left, top, model }, index, light, now, p) {
  if (light.night < 0.3 && !light.dusk) return;
  if (index % 2) return; // seen from every other window
  const bottom = Math.max(...model.glass.map(([, y]) => y));
  const cx = Math.round(model.w / 2);
  const flicker = Math.floor(now / 120);
  for (const [x, y] of model.glass) {
    const dx = Math.abs(x - cx);
    const h = bottom - y;
    // A small cone of flames on the horizon, taller in the middle.
    if (h > 3 - dx || dx > 3) continue;
    ctx.fillStyle = (x + y + flicker) % 3 === 0 ? '#ffe066' : (x + flicker) % 2 ? '#ff8a1c' : '#e0441c';
    ctx.fillRect(left + x * p, top + y * p, p, p);
  }
}

// What a window shows for the season, beyond the sky, or null.
export function skyEvent(season) {
  if (season === 'nouvel-an' || FLAGS[season]) return fireworks;
  if (season === 'buergbrennen') return bonfire;
  return null;
}

// How bright a flame is at a given time, about 0.3 to 1.25: a slow sway, a
// quicker shiver, and a brief duck now and then. `seed` keeps neighbours apart.
export function flicker(now, seed) {
  const t = now / 1000;
  const sway = 0.14 * Math.sin(t * 2.3 + seed) + 0.08 * Math.sin(t * 5.7 + seed * 1.7);
  const shiver = 0.07 * Math.sin(t * 13.1 + seed * 2.9);
  const step = Math.floor(t * 8);
  const duck = (Math.sin(step * 12.9898 + seed * 78.233) * 43758.5453) % 1;
  return 0.95 + sway + shiver - (Math.abs(duck) > 0.92 ? 0.4 : 0);
}

// ---- Candles: wax sprites with an `E` wick, their flames drawn with the night
// glows so they light up in the evening and switch on and off with a click.
const CANDLES = {
  // Purple, orange and cream pillars on a tray, by the cauldron's side.
  halloween: outlined([
    '.E.........',
    '412........',
    '123...E....',
    '123..856...',
    '123..567.E.',
    '123..567dab',
    '123..567abc',
    'hsssssssssT',
  ], {
    4: PURPLE.hi, 1: PURPLE.light, 2: PURPLE.mid, 3: PURPLE.dark,
    8: ORANGE.hi, 5: ORANGE.light, 6: ORANGE.mid, 7: ORANGE.dark,
    d: WHITE.hi, a: PAPER.light, b: PAPER.mid, c: PAPER.dark,
    h: METAL.hi, s: METAL.mid, T: METAL.dark,
  }, '#2a1a30', 'E'),
};
// One candle on each side of the dish: wax, then its holder.
const tableCandle = (wax, holder) => outlined(['.E.', 'hlm', 'lmd', 'lmd', 'xyz'], {
  h: wax.hi, l: wax.light, m: wax.mid, d: wax.dark, ...holder,
}, wax.line, 'E');
const TABLE_CANDLES = {
  halloween: tableCandle(PURPLE, { x: DARK_METAL.light, y: DARK_METAL.mid, z: DARK_METAL.dark }),
  noel: tableCandle(RED, { x: LEAF.light, y: RED.mid, z: LEAF.dark }),
  hiver: tableCandle(WHITE, { x: METAL.light, y: METAL.mid, z: METAL.dark }),
};

// A flame on each wick: one to three pixels tall as it flickers, its tip
// leaning aside when it flares; orange at the base, a pale yellow tip.
function drawFlames(ctx, wicks, p, now) {
  for (const w of wicks) {
    const f = flicker(now, w.seed);
    const tall = f < 0.7 ? 1 : f > 1.05 ? 3 : 2;
    const lean = tall === 3 ? Math.sign(Math.sin(now / 170 + w.seed)) * p : 0;
    for (let k = 0; k < tall; k++) {
      ctx.fillStyle = tall === 1 ? ORANGE.mid : k === tall - 1 ? YELLOW.hi : k === 0 ? ORANGE.light : YELLOW.light;
      ctx.fillRect(Math.round(w.x + (k === 2 ? lean : 0)), Math.round(w.y - (k + 1) * p), p, p);
    }
  }
}

// Lights the wicks of candle sprites placed at `spots` ({ s, left, top }), as one
// glow switched together.
function candleGlow(env, spots, r) {
  const { p } = env;
  const wicks = spots.flatMap(({ s, left, top }) => s.cells.filter(([, , c]) => c === 'E')
    .map(([x, y]) => ({ x: Math.round(left) + x * p, y: Math.round(top) + y * p, seed: left * 0.37 + x * 5.1 + top * 0.11 })));
  const x0 = Math.min(...spots.map((o) => o.left));
  const x1 = Math.max(...spots.map((o) => o.left + o.s.w * p));
  const y0 = Math.min(...wicks.map((w) => w.y)) - 3 * p;
  const y1 = Math.max(...spots.map((o) => o.top + o.s.h * p));
  const cx = wicks.reduce((sum, w) => sum + w.x, 0) / wicks.length + p / 2;
  const cy = Math.min(...wicks.map((w) => w.y)) - p;
  env.glows.push({ flame: true, x: cx, y: cy, r, draw: (ctx, now) => drawFlames(ctx, wicks, p, now), box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } });
}

// ---- On the tables: the feast's speciality, or the season's.
const PLATE = { w: WHITE.light, W: WHITE.dark };
const STEAM = '#eef2f8';
const FOOD = {
  // Champagne and flutes.
  'nouvel-an': outlined([
    '...y.......',
    '...Y.......',
    '..lmd......',
    '..hmd.wa.wa',
    '..yYd.cb.cb',
    '..lmd.cb.cb',
    '..lmd..s..s',
    '..ddd.ss.ss',
  ], {
    h: '#7ad090', l: '#3a8a50', m: '#22603a', d: '#143c24', y: GOLD.light, Y: GOLD.mid,
    w: GLASS.hi, a: GLASS.mid, c: '#f8e070', b: '#e0b840', s: GLASS.dark,
  }, '#1e2a24'),
  // Rieslingspaschtéit, the Riesling pie.
  'fete-lu': outlined([
    '.hlllllllm.',
    'lklklklklkd',
    'lmmmmmmmmmd',
    'pPpPpPpPpPq',
    '.wwwwwwwwW.',
  ], { h: PASTRY.hi, l: PASTRY.light, m: PASTRY.mid, d: PASTRY.dark, k: PASTRY.deep, p: PASTRY.light, P: PASTRY.dark, q: PASTRY.deep, ...PLATE }, PASTRY.line),
  // A baguette and a wedge of cheese.
  'fete-fr': outlined([
    '........hy.',
    'lklklklyyyY',
    'mmmmmmdyoyY',
    '.dddddd....',
  ], { l: PASTRY.light, k: PASTRY.hi, m: PASTRY.mid, d: PASTRY.dark, h: YELLOW.hi, y: YELLOW.light, Y: YELLOW.mid, o: YELLOW.dark }, PASTRY.line),
  // Fries in a cone, and a waffle.
  'fete-be': outlined([
    'y.Y.y......',
    'yYyYy......',
    'rRRRD.hlll.',
    '.rRD..lklm.',
    '.rRD..lllm.',
    '..R...lkmm.',
  ], {
    y: YELLOW.light, Y: YELLOW.mid, r: RED.light, R: RED.mid, D: RED.dark,
    h: PASTRY.hi, l: PASTRY.light, m: PASTRY.mid, k: PASTRY.dark,
  }, '#40200c'),
  // A pretzel and a beer.
  'fete-de': outlined([
    '.lm.lm.wWW.',
    'l..s..dwwWa',
    'l.lmm.dyYYa',
    '.lm.md.yYYa',
    '.......yYY.',
  ], { l: PASTRY.mid, m: PASTRY.dark, d: PASTRY.deep, s: '#ffffff', w: '#ffffff', W: WHITE.mid, y: '#f8c840', Y: '#e09820', a: GLASS.dark }, '#40200c'),
  // Gromperekichelcher, potato fritters, on a paper plate.
  fouer: outlined([
    '.lm.lm.lm.',
    'lmmdmmdmmd',
    'wwwwwwwwwW',
    '.WWWWWWWW.',
  ], { l: PASTRY.light, m: PASTRY.mid, d: PASTRY.dark, ...PLATE }, PASTRY.line),
  // Verwurelter: knotted fritters dusted with sugar.
  fuesend: outlined([
    '.lsl..lsl.',
    'lsmsmlsmsd',
    '.mdm..mdm.',
    'wwwwwwwwwW',
  ], { l: PASTRY.light, m: PASTRY.mid, d: PASTRY.dark, s: '#ffffff', ...PLATE }, PASTRY.line),
  // Glühwäin, two steaming mugs.
  buergbrennen: outlined([
    '.s....s...',
    's....s....',
    'lvvD.lvvD.',
    'lRDDalRDDa',
    'lRDD.lRDD.',
  ], { s: STEAM, l: RED.light, R: RED.mid, D: RED.dark, a: RED.deep, v: '#7a1830' }, RED.line, 's'),
  // Boxemännchen and mandarins.
  kleeschen: outlined([
    '..hl......',
    '.lkmk.....',
    'hlmmmd....',
    '.lwmd..12.',
    '.lmmd.1223',
    '.m..d.2334',
  ], { ...BREAD, 1: ORANGE.hi, 2: ORANGE.light, 3: ORANGE.mid, 4: ORANGE.dark }, PASTRY.line),
  // A yule log under sugar snow, with holly.
  noel: outlined([
    '...Rg.....',
    '.swwwwwwW.',
    'eabbabbabc',
    'Eababbabcc',
    'ebbabbabcc',
    '.WWWWWWWW.',
  ], {
    R: RED.mid, g: LEAF.mid, s: SNOW.hi, w: SNOW.light, W: SNOW.dark,
    a: CHOCOLATE.light, b: CHOCOLATE.mid, c: CHOCOLATE.dark, e: PASTRY.hi, E: PASTRY.mid,
  }, CHOCOLATE.line),
  // An Easter lamb cake and two eggs.
  paques: outlined([
    '.hll.......',
    'lkllllm....',
    '.lllllmm.pP',
    '..lmmmd.yyY',
    '.wwwwwwW.b.',
  ], {
    h: '#ffffff', l: '#f8f4e8', m: '#e4dccc', d: '#c4b8a4', k: '#3a2a20', w: PAPER.light, W: PAPER.dark,
    p: PINK.light, P: PINK.mid, y: YELLOW.light, Y: YELLOW.mid, b: BLUE.light,
  }, '#4a3a2a'),
  // A bowl of sweets.
  halloween: outlined([
    '.r.y.g.o.',
    'oRYgoRYgo',
    'hllllllmd',
    '.lmmmmmd.',
  ], { r: RED.light, R: RED.mid, y: YELLOW.light, Y: YELLOW.mid, g: GREEN.light, o: ORANGE.mid, ...tones(PURPLE) }, PURPLE.line),
  // Strawberries on a plate.
  printemps: outlined([
    '.g..g..g.',
    'rRD.rhRRD',
    'RhDRRRhD.',
    'wwwwwwwwW',
    '.WWWWWWW.',
  ], { g: LEAF.mid, h: RED.hi, r: RED.light, R: RED.mid, D: RED.dark, ...PLATE }, RED.line),
  // A slice of watermelon and an ice cream.
  ete: outlined([
    '.......pP.',
    '......pPyY',
    'RkRkR..yY.',
    'RRRRD..cc.',
    'wwwwW..cC.',
    'gggGG...C.',
  ], {
    R: RED.mid, D: RED.dark, k: '#2a1810', w: '#e8f8c8', W: '#c8e0a0', g: GREEN.mid, G: GREEN.dark,
    c: PASTRY.light, C: PASTRY.dark, p: PINK.light, P: PINK.mid, y: YELLOW.light, Y: YELLOW.mid,
  }, '#2a1a14'),
  // Quetschentaart, the plum tart.
  automne: outlined([
    '.uvuvuvuv.',
    'lvVvVvVvVd',
    'lmmmmmmmmd',
    '.wwwwwwwW.',
  ], { u: PURPLE.light, v: PURPLE.mid, V: PURPLE.dark, l: PASTRY.light, m: PASTRY.mid, d: PASTRY.dark, ...PLATE }, '#3a1c24'),
  // Hot chocolate with cream.
  hiver: outlined([
    '.s....s...',
    'wwWa.wwWa.',
    'lmda.lmdaa',
    'lmd..lmd..',
  ], { s: STEAM, w: '#ffffff', W: '#e4dccc', l: BROWN.light, m: BROWN.mid, d: BROWN.dark, a: BROWN.dark }, BROWN.line, 's'),
};

export function seasonTables(env) {
  const food = FOOD[env.season];
  const candle = TABLE_CANDLES[env.season];
  const { p, props } = env;
  const TABLE_W = 24;
  for (const { left, top } of env.tables) {
    const base = Math.round(top + 8 * p) + 1;
    if (food) {
      const x = left + ((TABLE_W - food.w) / 2) * p;
      const y = top + 2 * p - food.h * p;
      props.push({ base, draw: (ctx) => drawSprite(ctx, food, x, y, p) });
    }
    if (candle) {
      const y = top + 2 * p - candle.h * p;
      const spots = [1, TABLE_W - 1 - candle.w].map((x) => ({ s: candle, left: left + x * p, top: y }));
      props.push({ base, draw: (ctx) => spots.forEach((o) => drawSprite(ctx, o.s, o.left, o.top, p)) });
      candleGlow(env, spots, 9);
    }
  }
}

// ---- Seasons of the year, between feasts.
const ICE_BUCKET = outlined([
  '...b.b..',
  '...g.g..',
  '.hwgwgm.',
  'hlllllmd',
  'lmmmmmmd',
  '.mmmmdd.',
], { ...tones(METAL), b: GOLD.mid, g: '#22603a', w: GLASS.light }, METAL.line);
const TULIPS = outlined([
  'r..p..y',
  'rR.pPyY',
  '.g.g.g.',
  '..ggg..',
  '.abbbc.',
  '..bbc..',
], {
  r: RED.light, R: RED.mid, p: PINK.light, P: PINK.mid, y: YELLOW.light, Y: YELLOW.mid, g: LEAF.mid,
  a: TERRACOTTA.light, b: TERRACOTTA.mid, c: TERRACOTTA.dark,
}, '#2a1a14');
// A desk fan, its blades turning: steel blades round a dark hub, on a stand.
const FAN_INK = { B: METAL.light, b: METAL.mid, k: DARK_METAL.light, s: DARK_METAL.mid, t: DARK_METAL.light, T: DARK_METAL.dark };
const FAN = [
  outlined(['..s..', '.sBs.', 'BBkbb', '.sbs.', '..s..', '..s..', '..s..', '.tTT.'], FAN_INK, DARK_METAL.line),
  outlined(['B...B', '.BsB.', '..k..', '.bsb.', 'b...b', '..s..', '..s..', '.tTT.'], FAN_INK, DARK_METAL.line),
];
const BUTTERFLY = (c) => {
  const r = RAMPS[c];
  const ink = { ...tones(r), k: BLACK.mid };
  return [outlined(['ll.lm', 'lmkmd', '.m.d.'], ink, r.line), outlined(['..k..', '.lkd.', '..k..'], ink, r.line)];
};
const LEAF_COLORS = ['o', 'n', 'R', 'Y', 'H'];

// Fallen leaves: two tones and a stalk.
function leaves(g, area, p) {
  const n = Math.round(((area.x1 - area.x0) * (area.y1 - area.y0)) / (p * p * 1400));
  for (let i = 0; i < n; i++) {
    const x = Math.round(area.x0 + Math.random() * (area.x1 - area.x0));
    const y = Math.round(area.y0 + Math.random() * (area.y1 - area.y0));
    const r = RAMPS[LEAF_COLORS[i % LEAF_COLORS.length]];
    g.fillStyle = r.light;
    g.fillRect(x, y, p, p);
    g.fillStyle = r.dark;
    g.fillRect(x + p, y, p, p);
    g.fillStyle = r.mid;
    g.fillRect(x + p, y - p, p, p);
    g.fillStyle = r.deep;
    g.fillRect(x - p, y + p, p, Math.max(1, p / 2));
  }
}

// Called with the other floor things: what each season of the year adds.
export function yearFloor(env, put, g, area) {
  const { season, p } = env;
  if (season === 'nouvel-an') put(ICE_BUCKET);
  else if (season === 'printemps') {
    put(TULIPS);
    put(TULIPS);
  } else if (season === 'automne') leaves(g, area, p);
}

function butterflies(env, area, n) {
  const { p, u, props } = env;
  for (let i = 0; i < n; i++) {
    const frames = BUTTERFLY(['q', 'y', 'b', 'o', 'W'][Math.floor(Math.random() * 5)]);
    const w = wanderer(area, { reach: u(200), speed: u(50), rest: [200, 1500] });
    const seed = Math.random() * 1000;
    props.push({
      get base() { return Math.round(w.y); },
      draw(ctx) {
        const now = performance.now();
        w.step(now);
        const s = frames[Math.floor((now + seed) / 160) % 2];
        const lift = u(34) + Math.sin((now + seed) / 300) * u(8);
        drawSprite(ctx, s, w.x - (s.w * p) / 2, w.y - lift, p);
      },
    });
  }
}

function fan(env, at) {
  const { p, props } = env;
  props.push({
    base: Math.round(at.top + FAN[0].h * p),
    draw: (ctx) => drawSprite(ctx, FAN[Math.floor(performance.now() / 90) % 2], at.left, at.top, p),
  });
}

export function yearCritters(env, area, place) {
  if (env.season === 'printemps') butterflies(env, area, 2);
  else if (env.season === 'ete') {
    const at = place(FAN[0]);
    if (at) fan(env, at);
  }
}
