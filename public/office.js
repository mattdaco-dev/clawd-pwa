// Open-space decor: walls, floor, whiteboards, windows and rugs painted once,
// furniture depth-sorted with the Clawds, and the stations where they go for
// each activity. Two layouts: one fixed-size room per session ("rooms"), or a
// single office every session shares ("shared").
//
// Distances below are written for 5 px pixels and scaled by u() to the chosen
// pixel size, so the whole office zooms with the Clawds.
import { INK, drawSprite, sprite } from './pixels.js';
import {
  BLACK, BLUE, CLAWD, DARK_METAL, DARK_WOOD, GLASS, GOLD, GRASS, GREEN, LEAF, METAL, ORANGE, PAPER, PINK, PURPLE, RED,
  SAND, SCREEN, SHADOW, SOIL, STONE, TERRACOTTA, WATER, WHITE, WOOD, YELLOW,
} from './gba-palette.js';
import { TREE_GIFTS, flicker, seasonCritters, seasonFloor, seasonTables, seasonWall, skyEvent, snowSill, treeTrain, wallSpiders } from './seasons.js';
import { paintOutside } from './outdoors.js';
import { sunTimes } from './sun.js';

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

// ---------------------------------------------------------------- palettes
// The decor follows the GBA look of gba-palette.js. A palette maps sprite keys
// to the tones of a ramp: tones(WOOD, '123450') gives 1 the `hi` tone, 2
// `light`, 3 `mid`, 4 `dark`, 5 `deep` and 0 the `line`; '.' skips a tone.
const TONES = ['hi', 'light', 'mid', 'dark', 'deep', 'line'];
const tones = (ramp, keys) => Object.fromEntries([...keys].flatMap((k, i) => (k === '.' || !ramp[TONES[i]] ? [] : [[k, ramp[TONES[i]]]])));
// Maps every tone of one ramp onto the same tone of another, for recolor().
const swap = (from, to) => Object.fromEntries(TONES.filter((t) => from[t] && to[t] && from[t] !== to[t]).map((t) => [from[t], to[t]]));

// Ramps of this file only: fabrics, clay pots, and the dark back of a bookcase.
const DENIM = { hi: '#b4c8e8', light: '#7f9ccc', mid: '#5b7bb0', dark: '#41598a', deep: '#2e4068', line: '#18223a' };
const TERRA = { hi: '#f2b49a', light: '#e08a6c', mid: '#c8664a', dark: '#8f4632', deep: '#6a3222', line: '#3a1a10' };
const MUSTARD = { hi: '#fbe2a0', light: '#eec064', mid: '#d9a441', dark: '#a07425', deep: '#74521a', line: '#3e2c0c' };
const SAGE = { hi: '#d4e6cc', light: '#aecaa8', mid: '#8fae8b', dark: '#5c7a59', deep: '#425a40', line: '#223020' };
const ROSE = { hi: '#f6d4d4', light: '#ecbaba', mid: '#d9a0a0', dark: '#a56b6b', deep: '#7a4a4a', line: '#3e2424' };
const GRAY = { hi: '#ecebe6', light: '#cfccc4', mid: '#b8b3a7', dark: '#8f8b82', deep: '#68645c', line: '#36342e' };
const CLAY = { hi: '#e0b080', light: '#c4915c', mid: '#9a6b3f', dark: '#76502c', deep: '#56381c', line: '#2e1c0c' };
const SHELF_BACK = '#4a3020';

// The outline of each tone is its ramp's `line`.
const LINE_OF = new Map();
for (const ramp of [WOOD, DARK_WOOD, METAL, DARK_METAL, LEAF, TERRACOTTA, SCREEN, PAPER, STONE, GLASS, WATER, GRASS, SAND, GOLD,
  RED, BLUE, GREEN, YELLOW, ORANGE, PURPLE, PINK, WHITE, BLACK, CLAWD, DENIM, TERRA, MUSTARD, SAGE, ROSE, GRAY, CLAY]) {
  for (const t of TONES) if (!LINE_OF.has(ramp[t])) LINE_OF.set(ramp[t], ramp.line);
}

// A sprite whose empty cells next to the shape, inside the grid, take the
// outline of the neighbouring tone: draw the shape one cell in from the edges.
function outlined(rows, palette) {
  const s = sprite(rows, palette);
  const at = (x, y) => (y >= 0 && y < s.h && x >= 0 && x < s.w && rows[y][x] !== '.' ? rows[y][x] : null);
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      if (at(x, y)) continue;
      const k = at(x, y + 1) ?? at(x, y - 1) ?? at(x + 1, y) ?? at(x - 1, y);
      if (k) s.cells.push([x, y, LINE_OF.get(palette[k]) ?? WOOD.line]);
    }
  }
  return s;
}

// Colours for the painted walls and floors, derived from each ambiance.
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixHex = (a, b, t) => `#${rgbOf(a).map((v, i) => Math.round(v + (rgbOf(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
const lighter = (c, t) => mixHex(c, '#ffffff', t);
const darker = (c, t) => mixHex(c, '#3a2a22', t);
// A fixed scatter, so textures stay put across rebuilds.
const hash = (a, b) => ((Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0) % 1000;

const WOODS = tones(WOOD, '123450');
const METALS = tones(METAL, 'abcdek');

// Desk seen from the front; the Clawd stands behind it, the monitor back on the left.
const DESK_SURFACE = 7; // row of the desktop
const DESK = sprite([
  'kkkkkkkk....................',
  'kabbbbcks...................',
  'kbbccccks...................',
  'kbccccdks...................',
  'kkkkkkkk................knnk',
  '...kdk..................kvwk',
  '..kcddk.................kwxk',
  '0111111111111111111111111110',
  '0222222232222222222223222220',
  '0333333333333333333333333340',
  '0444444444444444444444444450',
  '0000000000000000000000000000',
  '04........................40',
  '04........................40',
  '00........................00',
], { ...WOODS, ...METALS, s: SCREEN.light, n: DARK_WOOD.deep, ...tones(WHITE, '.vwx.') });

// Desk seen from the side, for typing in profile: the Clawd stands on the left,
// hand on the keyboard (row 6), the monitor faces it from the right end. Two of
// them meet at their right end to make an island.
const SIDE_KEYS = 6;
const SIDE_DESK = sprite([
  '.........kkk..',
  '.........sck..',
  '.........sck..',
  '.........sdk..',
  '.........kkk..',
  '..........k...',
  'kbak..vw.kck..',
  '01111111111112',
  '04444444444445',
  '.04........40.',
  '.00........00.',
], { ...WOODS, ...METALS, s: SCREEN.light, ...tones(WHITE, '.vw') });

// Bookcases: a wooden frame, the dark back, and per compartment its rows of
// twelve cells (books in pairs of tones, `k` where the back shows).
const BOOKS = {
  ...tones(RED, '.r.R'), ...tones(BLUE, '.u.U'), ...tones(GREEN, '.g.G'), ...tones(YELLOW, '.y.Y'),
  ...tones(WHITE, '.w.W'), ...tones(PURPLE, '.p.P'), ...tones(ORANGE, '.o.O'), ...tones(TERRACOTTA, '.t.T'),
  ...tones(LEAF, '.l.L'), ...tones(GOLD, '.a.A'), ...tones(PAPER, '.e.E'),
};
function bookcase(compartments, { legs = true, top = [] } = {}) {
  const rows = [...top, '0000000000000000', '0111111111111110'];
  compartments.forEach((lines, i) => {
    if (i) rows.push('0222222222222240');
    for (const line of lines) rows.push(`02${line}40`);
  });
  rows.push('0555555555555550');
  if (legs) rows.push('04............40');
  return sprite(rows, { ...WOODS, k: SHELF_BACK, ...BOOKS });
}
const SHELF = bookcase([
  ['rRkkgGyYkkuU', 'rRwWgGyYkkuU', 'rRwWgGyYpPuU'],
  ['kkkkyYpPrRkk', 'uUkkyYpPrRgG', 'uUwWyYpPrRgG'],
  ['yYrRkkuUoOgG', 'yYrRwWwWoOgG'],
]);

// Coffee counter: the machine on the left of the worktop, mugs and a sugar jar,
// a cupboard underneath.
const COUNTER = sprite([
  '..kkkkkkkk..............',
  '..kabbbbck..............',
  '..kbksskdk..............',
  '..kbbbbrdk...L...L......',
  '..kbc..cdk....L...L.....',
  '..kbc..cdk...L...L......',
  '..kbcwxcdk..unU.rnR..44.',
  '..kkkkkkkk..uuU.rrR.gwwg',
  'KAAAAAAAAAAAAAAAAAAAAAAK',
  'KCCCCCCCCCCCCCCCCCCCCCCK',
  '022222222230022222222230',
  '0233333333y402y333333340',
  '023333333340023333333340',
  '023333333340023333333340',
  '000000000000000000000000',
], {
  ...WOODS, ...METALS, ...tones(STONE, 'ABCDEK'), s: SCREEN.mid, r: RED.light, R: RED.dark, u: BLUE.light, U: BLUE.dark,
  n: DARK_WOOD.deep, w: WHITE.hi, x: WHITE.dark, g: GLASS.dark, y: GOLD.light,
});
const COUNTER_MACHINE = 6; // column in front of the machine
const COUNTER_PENDANT = 17; // column under the pendant lamp, over the mugs

// Pendant lamp over the counter, hung from the top of the wall by its cord.
const PENDANT = sprite([
  '..kkk..',
  '.khlmk.',
  'khllmdk',
  'kkkwkkk',
], { ...tones(YELLOW, 'hlmd.k'), w: WHITE.hi });

// The coffee corner: one drinks alone at the machine; two chat face to face in
// front of the counter, which takes the machine's place along with them.
function coffeeCorner(left, base, inFront, { g, ceiling, lamps, p, u, standing, slot, stations }) {
  standing(COUNTER, left, base);
  // The pendant lamp, lit at night like the floor lamps.
  const cx = left + COUNTER_PENDANT * p;
  const shadeTop = base - COUNTER.h * p - u(28);
  g.fillStyle = DARK_METAL.deep;
  g.fillRect(Math.round(cx - p / 2), ceiling, p, Math.round(shadeTop - ceiling));
  drawSprite(g, PENDANT, cx - 3.5 * p, shadeTop, p);
  lamps.push({ x: cx, y: base - COUNTER.h * p, box: { x: cx - 3.5 * p, y: shadeTop, w: 7 * p, h: 4 * p } }); // glow centred on the worktop
  slot('coffee', left + COUNTER_MACHINE * p, inFront);
  // Centred on the machine, so the one on the right still fits by the wall's end.
  slot('chat', left + COUNTER_MACHINE * p, inFront + u(6));
  stations.chat.at(-1).near = stations.coffee.at(-1);
}

// The cat's corner: water and kibble on a little mat, and a basket with a cushion.
const CAT_BOWLS = sprite([
  '.uwwWWU..r3434R.',
  '.uuuuUU..rrrRRR.',
  'nmkkkkmmmmqqqqmn',
], {
  u: BLUE.light, U: BLUE.dark, k: BLUE.line, w: WATER.light, W: WATER.mid,
  r: RED.light, R: RED.dark, q: RED.line, 3: WOOD.mid, 4: WOOD.dark, m: SAGE.light, n: SAGE.mid,
});
const CAT_BED_ROWS = [
  '..022222222220..',
  '.02pppppppppp40.',
  '02PPPPPPPPPPPP40',
  '0111111111111110',
  '0343434343434340',
  '.00000000000000.',
];
const CAT_BED_PALETTE = { ...WOODS, p: PINK.light, P: PINK.mid };
// Its front rim is drawn apart, over the cat curled up inside.
const CAT_BED = sprite(CAT_BED_ROWS, CAT_BED_PALETTE);
const CAT_BED_BACK = sprite(CAT_BED_ROWS.slice(0, 3), CAT_BED_PALETTE);
const CAT_BED_FRONT = sprite(CAT_BED_ROWS.slice(3), CAT_BED_PALETTE);

// Puts the cat's bowls and basket where `place(sprite)` finds room ({ left, base }).
// Returns where the cat eats (facing right, its nose over the water) and sleeps.
function catCorner(env, place) {
  const { p, props } = env;
  const corner = {};
  const bowls = place(CAT_BOWLS);
  if (bowls) {
    props.push({ base: Math.round(bowls.base), draw: (ctx) => drawSprite(ctx, CAT_BOWLS, bowls.left, bowls.base - CAT_BOWLS.h * p, p) });
    corner.catBowls = { x: bowls.left - 3.5 * p, y: Math.round(bowls.base) + 1 };
  }
  const bed = place(CAT_BED);
  if (bed) {
    const top = bed.base - CAT_BED.h * p;
    const base = Math.round(bed.base);
    props.push({ base: base - 1, draw: (ctx) => drawSprite(ctx, CAT_BED_BACK, bed.left, top, p) });
    props.push({ base: base + 1, draw: (ctx) => drawSprite(ctx, CAT_BED_FRONT, bed.left, top + 3 * p, p) });
    // The cat lies on the cushion, its belly hidden by the front rim; drawn between the two.
    corner.catBed = { x: bed.left + (CAT_BED.w * p) / 2, y: top + 5 * p, base, front: { x: bed.left + (CAT_BED.w * p) / 2, y: base + 4 * p } };
  }
  return corner;
}

const RADIO = sprite([
  '....c.......',
  '.....c......',
  '..qqqqqqqq..',
  '..qgGlwwmq..',
  '..qGGmwWdq..',
  '..qddddddq..',
  '011111111110',
  '044444444450',
  '.04......40.',
  '.04......40.',
  '.00......00.',
], {
  ...WOODS, c: METAL.dark, q: RED.line, l: RED.light, m: RED.mid, d: RED.dark,
  g: DARK_METAL.light, G: DARK_METAL.dark, w: PAPER.light, W: PAPER.dark,
});

// Seats and beanbags are drawn in denim; dressing() swaps the ramp for the room's fabric.
const FABRIC = tones(DENIM, 'hlmdek');
const BEANBAG = sprite([
  '...kkkkkkkk...',
  '.kkhhllllmmkk.',
  'khhllllllmmmdk',
  'klllmmmmmmmddk',
  'kdmmmmmmmmmdek',
  '.kkkkkkkkkkkk.',
], FABRIC);

// Plants: leaves and a terracotta pot, which dressing() swaps for the room's pots.
const GREENERY = { ...tones(LEAF, 'hlmde'), ...tones(TERRACOTTA, 'ABCDE'), s: SOIL.mid, S: SOIL.dark };
const PLANT = outlined([
  '........',
  '..lh.h..',
  '.lhlmlm.',
  '.hlmdml.',
  '.lmlmdd.',
  '.mdmldd.',
  '..dmdd..',
  '...dd...',
  '..ABBC..',
  '..BCCD..',
  '........',
], GREENERY);

// Season decorations: carved pumpkins in October, a Christmas tree and its
// presents from December to Epiphany. `?saison=halloween` or `?saison=noel` forces one.
const PUMPKIN = sprite([
  '...g...',
  '.klgmk.',
  'khldlmk',
  'kKldmKk',
  'klmdmdk',
  'kKKKKKk',
  '.kkkkk.',
], { ...tones(ORANGE, 'hlmd.k'), g: GREEN.dark });
// The carved face (left as INK letters), lit from inside at night.
const PUMPKIN_FACE = PUMPKIN.cells.filter(([, , c]) => c === 'K').map(([x, y]) => [x, y, 'Y']);

const TREE = sprite([
  '.....s.....',
  '....ysy....',
  '.....l.....',
  '....lmd....',
  '...lhmdd...',
  '....lmd....',
  '...lhmmd...',
  '..lhmmdmd..',
  '...lmmdd...',
  '..lhmmmdd..',
  '.lhmmmmmdd.',
  '..ldddddd..',
  '.lhmmmmmdd.',
  'kdmmmmmddek',
  '....345....',
  '....345....',
], { ...tones(LEAF, 'hlmdek'), s: GOLD.hi, y: GOLD.light, ...WOODS });
// Fairy lights, on a few needles of each tier.
const TREE_LIGHTS = [[5, 3, 'R'], [4, 6, 'Y'], [6, 7, 'B'], [3, 9, 'Y'], [7, 10, 'R'], [2, 12, 'B'], [5, 12, 'Y'], [8, 13, 'R'], [1, 13, 'Y']];

// Easter Sunday (anonymous Gregorian algorithm).
function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((8 * b + 13) / 25)) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return new Date(year, month - 1, ((h + l - 7 * m + 114) % 31) + 1);
}

// The Schueberfouer opens on the Friday closest to 24 August and lasts 20 days.
function fouerStart(year) {
  const st = new Date(year, 7, 24);
  const back = (st.getDay() + 2) % 7; // days since the last Friday
  return new Date(year, 7, 24 + (back <= 3 ? -back : 7 - back));
}

// `?season=` takes English names; the ids used everywhere else stay as they are.
const URL_SEASONS = {
  spring: 'printemps', summer: 'ete', autumn: 'automne', winter: 'hiver', christmas: 'noel', easter: 'paques', 'new-year': 'nouvel-an',
  'national-lu': 'fete-lu', 'national-fr': 'fete-fr', 'national-be': 'fete-be', 'national-de': 'fete-de',
};

// One-day feasts come before the long seasons they fall in.
export function seasonOf(date) {
  const forced = new URLSearchParams(location.search).get('season');
  if (forced) return URL_SEASONS[forced] ?? forced;
  const m = date.getMonth();
  const d = date.getDate();
  const day = new Date(date.getFullYear(), m, d);
  const days = (from, to) => Math.round((to - from) / 86_400_000);
  if ((m === 11 && d === 31) || (m === 0 && d === 1)) return 'nouvel-an';
  if (m === 5 && (d === 22 || d === 23)) return 'fete-lu'; // fireworks on the eve
  if (m === 6 && d === 14) return 'fete-fr';
  if (m === 6 && d === 21) return 'fete-be';
  if (m === 9 && d === 3) return 'fete-de';
  const sinceEaster = days(easter(date.getFullYear()), day);
  if (sinceEaster === -43 || sinceEaster === -42) return 'buergbrennen'; // first Sunday of Lent and its eve
  if (sinceEaster >= -52 && sinceEaster <= -47) return 'fuesend'; // Fat Thursday to Shrove Tuesday
  if (sinceEaster >= -10 && sinceEaster <= 1) return 'paques'; // to Easter Monday, the Emaischen
  const sinceFouer = days(fouerStart(date.getFullYear()), day);
  if (sinceFouer >= 0 && sinceFouer < 20) return 'fouer';
  if (m === 9 || (m === 10 && d <= 2)) return 'halloween';
  if (m === 11 && d <= 6) return 'kleeschen';
  if (m === 11 || (m === 0 && d <= 6)) return 'noel';
  // Between feasts, the season of the year.
  const md = (m + 1) * 100 + d;
  if (md >= 320 && md < 621) return 'printemps';
  if (md >= 621 && md < 923) return 'ete';
  if (md >= 923 && md < 1221) return 'automne';
  return 'hiver';
}

// Pumpkins and trees are props; their lights are also redrawn over the night tint.
function pumpkin(left, base, { p, props, glows }) {
  const top = base - PUMPKIN.h * p;
  props.push({ base: Math.round(base), draw: (ctx) => drawSprite(ctx, PUMPKIN, left, top, p) });
  glows.push({ cells: PUMPKIN_FACE, flame: true, left, top, p, x: left + 3.5 * p, y: top + 4 * p, r: 10, box: { x: left, y: top, w: PUMPKIN.w * p, h: PUMPKIN.h * p } });
}

function christmasTree(left, base, env, g) {
  const { p, props, glows } = env;
  const top = base - TREE.h * p;
  const glow = { x: left + 5.5 * p, y: top + 9 * p, r: 16, box: { x: left, y: top, w: TREE.w * p, h: TREE.h * p } };
  const lights = (ctx, now) => {
    if (glow.force === false) return; // switched off by a click
    const step = Math.floor(now / 600);
    TREE_LIGHTS.forEach(([x, y, c], i) => {
      if ((i + step) % 3 === 0) return; // a third of them off at a time
      ctx.fillStyle = INK[c];
      ctx.fillRect(Math.round(left) + x * p, Math.round(top) + y * p, p, p);
    });
  };
  props.push({
    base: Math.round(base),
    draw: (ctx) => {
      drawSprite(ctx, TREE, left, top, p);
      lights(ctx, performance.now());
    },
  });
  glow.draw = lights;
  glows.push(glow);
  // Presents: a big stack beside the tree, a smaller one in front of its trunk.
  const [big, small] = TREE_GIFTS;
  const giftsLeft = left + TREE.w * p - 2 * p;
  props.push({ base: Math.round(base) + 1, draw: (ctx) => drawSprite(ctx, big, giftsLeft, base - big.h * p + p, p) });
  const frontLeft = left + p;
  props.push({ base: Math.round(base) + 2, draw: (ctx) => drawSprite(ctx, small, frontLeft, base - small.h * p + 2 * p, p) });
  const width = (TREE.w + big.w - 2) * p;
  treeTrain(g, env, left + width / 2, base - p, width / 2 + 3 * p, 4 * p);
}

// Window shapes: F is the frame, S the glass repainted with the sky of the hour.
// Each room or open space draws one shape and one frame colour for all its windows.
const WINDOW_SHAPES = [
  // Classic, four panes.
  Array.from({ length: 14 }, (_, y) => (y === 0 || y === 13 || y === 6 ? 'F'.repeat(20) : `F${'S'.repeat(8)}FF${'S'.repeat(8)}F`)),
  // Wide, three panes.
  Array.from({ length: 12 }, (_, y) => (y === 0 || y === 11 ? 'F'.repeat(28) : `F${'S'.repeat(8)}F${'S'.repeat(8)}F${'S'.repeat(8)}F`)),
  // Tall and narrow, with a transom.
  Array.from({ length: 18 }, (_, y) => (y === 0 || y === 6 || y === 17 ? 'F'.repeat(10) : `F${'S'.repeat(8)}F`)),
  // Workshop glazing, small panes.
  Array.from({ length: 16 }, (_, y) => (y % 5 === 0 ? 'F'.repeat(22) : `F${'S'.repeat(6)}F${'S'.repeat(6)}F${'S'.repeat(6)}F`)),
  // Arched top.
  [
    '.....FFFFF.....',
    '...FFSSFSSFF...',
    '..FSSSSFSSSSF..',
    '.FSSSSSFSSSSSF.',
    '.FSSSSSFSSSSSF.',
    ...Array.from({ length: 4 }, () => 'FSSSSSSFSSSSSSF'),
    'F'.repeat(15),
    ...Array.from({ length: 6 }, () => 'FSSSSSSFSSSSSSF'),
    'F'.repeat(15),
  ],
];
const WINDOW_FRAMES = [WHITE, WHITE, BLACK, DARK_WOOD, METAL];

// A window from its shape: the frame shaded from the light (top and left
// edges lit, bottom and right ones dark), an outline one cell out all round
// and, under a window, a sill. The glass stays `S` cells, for the sky.
function windowSprite(rows, ramp, sill) {
  const h = rows.length;
  const w = rows[0].length;
  const at = (x, y) => (y >= 0 && y < h && x >= 0 && x < w ? rows[y][x] : '.');
  const cells = [];
  for (let y = -1; y <= h; y++) {
    for (let x = -1; x <= w; x++) {
      const c = at(x, y);
      if (c === 'S') cells.push([x, y, 'S']);
      else if (c === 'F') {
        const tone = at(x, y - 1) === '.' || at(x - 1, y) === '.' ? ramp.light
          : at(x, y + 1) === '.' || at(x + 1, y) === '.' ? ramp.dark
            : at(x, y - 1) === 'S' ? ramp.light : ramp.mid;
        cells.push([x, y, tone]);
      } else if ([at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((n) => n !== '.')) cells.push([x, y, ramp.line]);
    }
  }
  if (sill) {
    for (let x = -1; x <= w; x++) cells.push([x, h, x < w ? ramp.hi : ramp.light], [x, h + 1, ramp.line]);
  }
  return { cells, w, h };
}
// Aboard the spaceship: portholes onto the stars.
const PORTHOLES = [
  ['...FFFF...', '.FFSSSSFF.', '.FSSSSSSF.', 'FSSSSSSSSF', 'FSSSSSSSSF', 'FSSSSSSSSF', 'FSSSSSSSSF', '.FSSSSSSF.', '.FFSSSSFF.', '...FFFF...'],
  ['..FFFFFFFFFFFFFF..', '.FSSSSSSSSSSSSSSF.', ...Array.from({ length: 6 }, () => 'FSSSSSSSSSSSSSSSSF'), '.FSSSSSSSSSSSSSSF.', '..FFFFFFFFFFFFFF..'],
];

// maxCols keeps to the shapes that fit the wall, when one does.
function windowModel(random, maxCols = Infinity, world = null) {
  const pickOne = (list) => list[Math.floor(random() * list.length)];
  const frame = pickOne(world === 'espace' ? [METAL, STONE, DARK_METAL] : WINDOW_FRAMES);
  const shapes = world === 'espace' ? PORTHOLES : WINDOW_SHAPES;
  const fitting = shapes.filter((rows) => rows[0].length <= maxCols);
  const model = windowSprite(pickOne(fitting.length ? fitting : shapes), frame, world !== 'espace');
  model.glass = model.cells.filter(([, , c]) => c === 'S');
  return model;
}

// Bottoms line up whatever the shape; returns the window's top.
const WINDOW_SILL = 14; // distance from the sill to the foot of the wall, at 5 px
function drawWindow(g, model, left, wall, { p, u, skies, season, world }) {
  const top = wall - u(WINDOW_SILL) - model.h * p;
  drawSprite(g, model, left, top, p);
  if (world === 'espace') {
    // Deep space through the portholes, whatever the hour.
    for (const [x, y] of model.glass) {
      g.fillStyle = (x * 7 + y * 13) % 11 === 0 ? '#ffffff' : '#0b1026';
      g.fillRect(Math.round(left) + x * p, Math.round(top) + y * p, p, p);
    }
    return;
  }
  if (season === 'noel' || season === 'hiver') snowSill(g, left, top, model, p);
  skies.push({ left: Math.round(left), top: Math.round(top), model });
}

// The way in, one per room or open space: a door at the foot of the wall,
// a mat on the floor and, in the open space, a green exit sign above it.
const DOOR = sprite([
  'kkkkkkkkkkkk',
  'kbbbbbbbbbck',
  'kb22222224dk',
  'kb2hggggG4dk',
  'kb2ggggGG4dk',
  'kb2gggGGG4dk',
  'kb2gGGGGG4dk',
  'kb24444444dk',
  'kb23333334dk',
  'kb24444444dk',
  'kb24333324dk',
  'kb2433332ydk',
  'kb24333324dk',
  'kb24333324dk',
  'kb24222224dk',
  'kb23333334dk',
  'kkkkkkkkkkkk',
], { ...WOODS, ...tones(DARK_WOOD, 'abcdek'), ...tones(GLASS, 'hgG'), y: GOLD.light });
const EXIT_SIGN = sprite(['hllllm', 'lwllwd', 'mddddd'], { ...tones(GREEN, 'hlmd'), w: WHITE.hi });
const doorWidth = (p) => DOOR.w * p;

function drawDoor(g, left, wall, { p, u, sign = true, world }) {
  const top = wall + u(4) - DOOR.h * p;
  const look = WORLD_LOOK[world]?.door;
  drawSprite(g, look ? recolor(DOOR, look) : DOOR, left, top, p);
  if (sign) drawSprite(g, EXIT_SIGN, left + 3 * p, top - 4 * p, p);
  paintMat(g, left - u(6), wall + u(6), DOOR.w * p + u(12), u(9), p);
}

// A doormat: outlined, its fibres in stripes.
function paintMat(g, x, y, w, h, p) {
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w / p) * p;
  h = Math.max(3 * p, Math.round(h / p) * p);
  g.fillStyle = CLAY.line;
  g.fillRect(x, y, w, h);
  g.fillStyle = CLAY.mid;
  g.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
  g.fillStyle = CLAY.light;
  for (let sx = x + p; sx < x + w - p; sx += 2 * p) g.fillRect(sx, y + p, p, h - 2 * p);
  g.fillStyle = CLAY.dark;
  g.fillRect(x + p, y + h - 2 * p, w - 2 * p, p);
}

// A fireplace built into the wall: stone surround, wooden mantel, logs. The
// fire is drawn on top while it is lit: autumn evenings, and all winter.
const FIREPLACE = sprite([
  '011111111111111110',
  '.0444444444444440.',
  'kabbcabbcabbcabbck',
  'kbccdbcdbccdbcccdk',
  'kabckkkkkkkkkkabck',
  'kabksssssssssskcdk',
  'kbdksSsssSsssskbck',
  'kabksssssssssskcdk',
  'kbdkssSsssSssskbck',
  'kabksssssssssskcdk',
  'kbdksSsssSsssskbck',
  'kabks23333334skcdk',
  'kbdk34r33r3344kbck',
  'kabbbbbbbbbbbbbbck',
], { ...WOODS, ...tones(STONE, 'abcdek'), s: '#2c2422', S: '#3e322c', r: ORANGE.dark });
// The season of the year each feast falls in, for the fire.
const FEAST_SEASON = {
  noel: 'hiver', 'nouvel-an': 'hiver', buergbrennen: 'hiver', fuesend: 'hiver',
  kleeschen: 'automne', halloween: 'automne', 'fete-de': 'automne',
  paques: 'printemps', 'fete-lu': 'ete', 'fete-fr': 'ete', 'fete-be': 'ete', fouer: 'ete',
};
const fireLit = (season, light) => {
  const year = FEAST_SEASON[season] ?? season;
  return year === 'hiver' || (year === 'automne' && (light.dusk > 0 || light.night > 0.3));
};

function fireplace(g, left, wall, env) {
  const { p, u } = env;
  const top = Math.round(wall + u(4) - FIREPLACE.h * p);
  left = Math.round(left);
  drawSprite(g, FIREPLACE, left, top, p);
  const state = { lit: false };
  const glow = { x: left + 9 * p, y: top + 9 * p, r: 24, flame: true, isLit: () => state.lit, box: { x: left, y: top, w: FIREPLACE.w * p, h: FIREPLACE.h * p } };
  // Flames over the logs, every column flickering at its own pace.
  const flames = (ctx, now) => {
    if (!(glow.force ?? state.lit)) return;
    for (let c = 4; c <= 13; c++) {
      const h = 2 + Math.floor(3 * Math.abs(Math.sin(now / 170 + c * 1.7)) + (c > 6 && c < 11 ? 1 : 0));
      for (let k = 0; k < h; k++) {
        ctx.fillStyle = k >= h - 1 ? INK.Y : k >= h - 2 ? INK.o : INK.R;
        ctx.fillRect(left + c * p, top + (11 - k) * p, p, p);
      }
    }
  };
  env.walls.push((ctx, now, light) => {
    state.lit = fireLit(env.season, light);
    flames(ctx, now);
  });
  glow.draw = flames;
  env.glows.push(glow);
  return FIREPLACE.w * p;
}

// Ambiances: a wall, a floor and the fabrics, rug colours and pots that go
// with them. Each room draws one; everything in the room follows it.
const THEMES = [
  { name: 'crème', finishes: ['wood', 'white'], wall: '#ece6d8', wallLow: '#e2dac8', wallStyle: 'plain', base: '#d3cab6',
    floor: '#f5f1e8', line: '#ebe5d8', floorStyle: 'tiles',
    fabrics: ['denim', 'mustard', 'sage'], rugs: ['terracotta', 'denim', 'cream'], pots: ['H', 'T'] },
  { name: 'sauge', finishes: ['wood', 'white'], wall: '#dde5d6', wallLow: '#cdd8c4', wallStyle: 'wainscot', base: '#b4c2a8',
    floor: '#ece1cb', line: '#ddcfb3', floorStyle: 'planks',
    fabrics: ['terracotta', 'mustard', 'rose'], rugs: ['cream', 'terracotta', 'mustard'], pots: ['T', 'H'] },
  { name: 'terracotta', finishes: ['wood'], wall: '#f1ddcf', wallLow: '#e9cdb9', wallStyle: 'plain', base: '#d6b59e',
    floor: '#f7f0e7', line: '#ecdfd2', floorStyle: 'tiles',
    fabrics: ['sage', 'denim', 'mustard'], rugs: ['sage', 'denim', 'cream'], pots: ['T', 'A'] },
  { name: 'bleu nuit', finishes: ['dark', 'wood'], wall: '#cfd8e3', wallLow: '#bcc8d6', wallStyle: 'wainscot', base: '#a3b2c4',
    floor: '#dfcdab', line: '#cfba93', floorStyle: 'planks',
    fabrics: ['mustard', 'terracotta', 'rose'], rugs: ['mustard', 'terracotta', 'cream'], pots: ['K', 'A'] },
  { name: 'scandinave', finishes: ['white'], wall: '#f3f1ec', wallLow: '#e9e6df', wallStyle: 'stripes', base: '#dcd8cf',
    floor: '#efe5d4', line: '#e3d6c0', floorStyle: 'planks',
    fabrics: ['gray', 'sage', 'rose'], rugs: ['gray', 'sage', 'rose'], pots: ['A', 'G'] },
  { name: 'rose poudré', finishes: ['white', 'wood'], wall: '#f2e2de', wallLow: '#ead2cd', wallStyle: 'stripes', base: '#d9bcb5',
    floor: '#f5eee8', line: '#ecdfd7', floorStyle: 'carpet',
    fabrics: ['sage', 'denim', 'gray'], rugs: ['sage', 'denim', 'gray'], pots: ['T', 'A'] },
];

// The beach hut and the spaceship have their own ambiances.
const WORLD_THEMES = {
  mer: [
    { name: 'paillote', finishes: ['wood'], wall: '#e6cf98', wallLow: '#d4b877', wallStyle: 'bamboo', base: '#a8834a',
      floor: '#e9d3a4', line: '#d6bc87', floorStyle: 'planks',
      fabrics: ['terracotta', 'sage', 'denim'], rugs: ['terracotta', 'sage', 'cream'], pots: ['H', 'T'] },
    { name: 'lagon', finishes: ['white', 'wood'], wall: '#dccb9c', wallLow: '#c9b37c', wallStyle: 'bamboo', base: '#9a7a45',
      floor: '#f1e4c4', line: '#e2d0a6', floorStyle: 'planks',
      fabrics: ['denim', 'rose', 'mustard'], rugs: ['denim', 'cream', 'rose'], pots: ['T', 'A'] },
  ],
  espace: [
    { name: 'coque', finishes: ['white', 'dark'], wall: '#c9d1db', wallLow: '#b4bfcc', wallStyle: 'panels', base: '#7d8a99',
      floor: '#a7b0bb', line: '#8c96a2', floorStyle: 'grate',
      fabrics: ['gray', 'denim'], rugs: ['gray', 'denim'], pots: ['A', 'G'] },
    { name: 'pont', finishes: ['dark', 'white'], wall: '#b7c3d1', wallLow: '#a1aebe', wallStyle: 'panels', base: '#5e6b7b',
      floor: '#949eaa', line: '#7a8490', floorStyle: 'grate',
      fabrics: ['denim', 'mustard', 'gray'], rugs: ['denim', 'gray', 'mustard'], pots: ['K', 'A'] },
  ],
};
const themesOf = (world) => WORLD_THEMES[world] ?? THEMES;
// The rest that changes with the world: the walls seen from above, the
// hallways, the doors. No fireplace in a straw hut or a spaceship.
const WORLD_LOOK = {
  mer: {
    wallTop: '#c9a35a', wallEdge: '#7d5f30', door: swap(WOOD, SAND),
    hall: { wall: '#e6cf98', wallLow: '#d4b877', wallStyle: 'bamboo', base: '#a8834a', floor: '#efe0bb', line: '#dcc796', floorStyle: 'planks' },
  },
  espace: {
    wallTop: '#4a525e', wallEdge: '#22272e', door: { ...swap(WOOD, METAL), ...swap(DARK_WOOD, DARK_METAL) },
    hall: { wall: '#c9d1db', wallLow: '#b4bfcc', wallStyle: 'panels', base: '#7d8a99', floor: '#aab3be', line: '#8c96a2', floorStyle: 'grate' },
  },
};
const NO_FIRE = new Set(['mer', 'espace']);

// Walls and floors, painted as tiles in the GBA way: textured but low in
// contrast, so the furniture and the Clawds stand out. Every detail sits on
// the grid of pixels, counted from the area's corner.
function paintArea(g, x, y, w, h, wallH, u, theme) {
  const p = u(5);
  const wallBottom = y + wallH;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  paintWall(g, x, y, w, wallH, p, theme);
  paintFloor(g, x, wallBottom, w, y + h - wallBottom, p, theme);
  // A soft shadow along the foot of the wall.
  g.fillStyle = SHADOW;
  g.fillRect(x, wallBottom, w, p);
  g.fillStyle = 'rgb(60 40 20 / 0.1)';
  g.fillRect(x, wallBottom + p, w, p);
  g.restore();
}

const rect = (g, color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};

// Wallpaper: bands four pixels wide in two close tones, a small motif dotted over them.
function wallpaper(g, x, top, w, bottom, p, base, alt, motif) {
  rect(g, base, x, top, w, bottom - top);
  g.fillStyle = alt;
  for (let sx = x + 4 * p; sx < x + w; sx += 8 * p) g.fillRect(sx, top, 4 * p, bottom - top);
  g.fillStyle = motif;
  for (let row = 0, sy = top + 2 * p; sy < bottom - p; row++, sy += 4 * p) {
    for (let sx = x + (row % 2 ? 5 : 1) * p; sx < x + w; sx += 8 * p) g.fillRect(sx, sy, p, p);
  }
}

function paintWall(g, x, y, w, wallH, p, theme) {
  const { wall, wallLow, base, wallStyle } = theme;
  const bottom = y + wallH;
  const motif = mixHex(wallLow, base, 0.55);
  if (wallStyle === 'wainscot') {
    // Wallpaper above a chair rail, beadboard below.
    const rail = y + Math.round((wallH * 0.55) / p) * p;
    wallpaper(g, x, y, w, rail, p, wall, mixHex(wall, wallLow, 0.35), motif);
    rect(g, wallLow, x, rail, w, bottom - rail);
    for (let sx = x + 2 * p; sx < x + w; sx += 4 * p) {
      rect(g, darker(wallLow, 0.12), sx, rail, p, bottom - rail);
      rect(g, lighter(wallLow, 0.3), sx + p, rail, p, bottom - rail);
    }
    rect(g, lighter(base, 0.35), x, rail, w, p);
    rect(g, base, x, rail + p, w, p);
    rect(g, darker(base, 0.3), x, rail + 2 * p, w, p);
  } else if (wallStyle === 'stripes') {
    rect(g, wall, x, y, w, wallH);
    for (let sx = x + 3 * p; sx < x + w; sx += 6 * p) {
      rect(g, wallLow, sx, y, 2 * p, wallH);
      rect(g, mixHex(wall, wallLow, 0.5), sx + 2 * p, y, p, wallH);
    }
    g.fillStyle = motif;
    for (let row = 0, sy = y + 3 * p; sy < bottom - p; row++, sy += 5 * p) {
      for (let sx = x + p; sx < x + w; sx += 6 * p) g.fillRect(sx, sy, p, p);
    }
  } else if (wallStyle === 'bamboo') {
    // Bamboo poles side by side, lit on their left, ringed at their nodes,
    // under a straw fringe.
    for (let sx = x, k = 0; sx < x + w; sx += 3 * p, k++) {
      const tone = k % 2 ? wallLow : wall;
      rect(g, tone, sx, y, 3 * p, wallH);
      rect(g, lighter(tone, 0.3), sx, y, p, wallH);
      rect(g, darker(tone, 0.25), sx + 2 * p, y, p, wallH);
      for (let ny = y + (3 + ((k * 5) % 7)) * p; ny < bottom; ny += 7 * p) {
        rect(g, base, sx, ny, 3 * p, p);
        rect(g, lighter(tone, 0.4), sx, ny + p, 3 * p, p);
      }
    }
    rect(g, '#e8cc80', x, y, w, p);
    rect(g, '#d9b866', x, y + p, w, p);
    g.fillStyle = '#b8923f';
    for (let sx = x, k = 0; sx < x + w; sx += 2 * p, k++) g.fillRect(sx, y + 2 * p, p, (1 + ((k * 7) % 3)) * p);
  } else if (wallStyle === 'panels') {
    // Hull panels with bevelled edges and rivets, a light strip along the top half.
    const ph = Math.round(wallH / 2 / p) * p;
    const pw = 9 * p;
    for (const [top, to, tone] of [[y, y + ph, wall], [y + ph, bottom, wallLow]]) {
      rect(g, tone, x, top, w, to - top);
      rect(g, lighter(tone, 0.4), x, top + p, w, p);
      rect(g, darker(tone, 0.15), x, to - p, w, p);
      rect(g, base, x, top, w, p);
      for (let sx = x; sx < x + w; sx += pw) {
        rect(g, base, sx, top, p, to - top);
        rect(g, lighter(tone, 0.4), sx + p, top + p, p, to - top - 2 * p);
        rect(g, darker(tone, 0.15), sx + pw - p, top + p, p, to - top - 2 * p);
        for (const ry of [top + 2 * p, to - 3 * p]) {
          rect(g, darker(base, 0.3), sx + 2 * p, ry, p, p);
          rect(g, darker(base, 0.3), sx + pw - 3 * p, ry, p, p);
        }
      }
    }
    const strip = y + Math.round(ph / 2 / p) * p;
    rect(g, '#c8f0f8', x, strip - p, w, p);
    rect(g, '#7fd6e8', x, strip, w, p);
  } else {
    wallpaper(g, x, y, w, bottom, p, wall, mixHex(wall, wallLow, 0.4), motif);
  }
  // Crown moulding (not under a straw fringe), and the baseboard: lit top
  // edge, its face, a dark foot.
  if (wallStyle !== 'bamboo') {
    rect(g, darker(base, 0.3), x, y, w, p);
    rect(g, lighter(base, 0.25), x, y + p, w, p);
  }
  rect(g, lighter(base, 0.35), x, bottom - 3 * p, w, p);
  rect(g, base, x, bottom - 2 * p, w, p);
  rect(g, darker(base, 0.3), x, bottom - p, w, p);
}

// Fills a rectangle with a square tile of `size` cells, painted once by
// `draw(ctx, p)` and repeated from the rectangle's corner.
function fillTiled(g, x, y, w, h, size, p, draw) {
  const tile = document.createElement('canvas');
  tile.width = size * p;
  tile.height = size * p;
  draw(tile.getContext('2d'), p);
  const pattern = g.createPattern(tile, 'repeat');
  pattern.setTransform(new DOMMatrix([1, 0, 0, 1, x, y]));
  g.fillStyle = pattern;
  g.fillRect(x, y, w, h);
}

function paintFloor(g, x, top, w, h, p, theme) {
  const { floor, line, floorStyle } = theme;
  const seam = darker(line, 0.12);
  const light = lighter(floor, 0.35);
  rect(g, floor, x, top, w, h);
  if (floorStyle === 'planks') {
    // Rows of planks four pixels high: a lit edge, the board, a seam; staggered
    // joints and a streak of grain here and there.
    const length = 30;
    for (let r = 0, ty = top; ty < top + h; r++, ty += 4 * p) {
      rect(g, light, x, ty, w, p);
      rect(g, seam, x, ty + 3 * p, w, p);
      for (let c = ((r * 11) % length) - length; c * p < w; c += length) {
        if (c >= 0) {
          rect(g, seam, x + c * p, ty, p, 3 * p);
          rect(g, light, x + (c + 1) * p, ty + p, p, 2 * p);
        }
        const gx = c + 4 + (hash(r, c) % 20);
        if (gx >= 0) rect(g, line, x + gx * p, ty + (1 + (hash(c, r) % 2)) * p, 3 * p, p);
      }
    }
  } else if (floorStyle === 'tiles') {
    // Square tiles, bevelled: lit on the top and left, shaded on the far
    // sides, a seam between them and a speck or two.
    const size = 12;
    const shade = mixHex(floor, line, 0.45);
    fillTiled(g, x, top, w, h, size, p, (t) => {
      rect(t, floor, 0, 0, size * p, size * p);
      rect(t, light, 0, 0, size * p, p);
      rect(t, light, 0, 0, p, size * p);
      rect(t, shade, 0, (size - 2) * p, size * p, p);
      rect(t, shade, (size - 2) * p, 0, p, size * p);
      rect(t, line, 0, (size - 1) * p, size * p, p);
      rect(t, line, (size - 1) * p, 0, p, size * p);
      rect(t, shade, 4 * p, 3 * p, p, p);
      rect(t, shade, 7 * p, 7 * p, p, p);
    });
  } else if (floorStyle === 'grate') {
    // Deck plating: plates with bevelled edges, a bolt in each corner.
    const size = 6;
    fillTiled(g, x, top, w, h, size, p, (t) => {
      rect(t, floor, 0, 0, size * p, size * p);
      rect(t, light, 0, 0, size * p, p);
      rect(t, light, 0, 0, p, size * p);
      rect(t, darker(floor, 0.15), 0, (size - 2) * p, size * p, p);
      rect(t, darker(floor, 0.15), (size - 2) * p, 0, p, size * p);
      rect(t, line, 0, (size - 1) * p, size * p, p);
      rect(t, line, (size - 1) * p, 0, p, size * p);
      rect(t, darker(line, 0.3), p, p, p, p);
    });
  } else {
    // Carpet: a fine twill, a fleck of light now and then.
    const size = 12;
    fillTiled(g, x, top, w, h, size, p, (t) => {
      rect(t, floor, 0, 0, size * p, size * p);
      for (let cy = 0; cy < size; cy++) {
        for (let cx = 0; cx < size; cx++) {
          if ((cx + 2 * cy) % 4 === 0) rect(t, mixHex(floor, line, 0.8), cx * p, cy * p, p, p);
          else if ((cx * 5 + cy * 7) % 23 === 0) rect(t, light, cx * p, cy * p, p, p);
        }
      }
    });
  }
}

const RUG_COLORS = {
  terracotta: ['#c8664a', '#efc9a8', '#e0a983'],
  denim: ['#4f6d9e', '#cdd8ea', '#a9bcd9'],
  sage: ['#6f8f6b', '#d8e6d2', '#b9d0b2'],
  mustard: ['#c4912f', '#f2dca6', '#e6c378'],
  gray: ['#8f8b82', '#e6e3dc', '#c9c5bb'],
  rose: ['#b97a7a', '#f3d9d6', '#e5b8b4'],
  cream: ['#bfae8f', '#f3ebda', '#e3d6bc'],
};
const RUG_STYLES = ['stripes', 'frame', 'checker', 'diamonds', 'round'];

// Pixel ellipse, row by row so its edge stays on the pixel grid.
function pixelEllipse(g, cx, cy, rx, ry, color, p) {
  g.fillStyle = color;
  for (let dy = -ry + p / 2; dy < ry; dy += p) {
    const half = Math.floor((rx * Math.sqrt(1 - (dy / ry) ** 2)) / p) * p;
    if (half > 0) g.fillRect(Math.round(cx - half), Math.round(cy + dy - p / 2), half * 2, p);
  }
}

// Rugs: outlined in a dark shade of their border, fringed at both ends.
function paintRug(g, cx, cy, w, h, { colors: [border, fill, accent], style }, p) {
  w = Math.round(w / p) * p;
  h = Math.round(h / p) * p;
  const left = Math.round(cx - w / 2);
  const top = Math.round(cy - h / 2);
  const line = darker(border, 0.45);
  if (style === 'round') {
    pixelEllipse(g, cx, cy, w / 2, h / 2, line, p);
    pixelEllipse(g, cx, cy, w / 2 - p, h / 2 - p, border, p);
    pixelEllipse(g, cx, cy, w / 2 - 2 * p, h / 2 - 2 * p, fill, p);
    pixelEllipse(g, cx, cy, w / 2 - 4 * p, h / 2 - 4 * p, accent, p);
    pixelEllipse(g, cx, cy, w / 2 - 5 * p, h / 2 - 5 * p, fill, p);
    return;
  }
  g.fillStyle = lighter(border, 0.5);
  for (let y = top + p; y < top + h - p; y += 2 * p) {
    g.fillRect(left - p, y, p, p);
    g.fillRect(left + w, y, p, p);
  }
  rect(g, line, left, top, w, h);
  rect(g, border, left + p, top + p, w - 2 * p, h - 2 * p);
  rect(g, darker(border, 0.2), left + p, top + h - 2 * p, w - 2 * p, p);
  rect(g, lighter(border, 0.25), left + p, top + p, w - 2 * p, p);
  rect(g, fill, left + 2 * p, top + 2 * p, w - 4 * p, h - 4 * p);
  g.fillStyle = accent;
  if (style === 'stripes') {
    for (let x = left + 4 * p; x < left + w - 4 * p; x += 4 * p) g.fillRect(x, top + 3 * p, p, h - 6 * p);
  } else if (style === 'frame') {
    g.fillRect(left + 3 * p, top + 3 * p, w - 6 * p, h - 6 * p);
    g.fillStyle = fill;
    g.fillRect(left + 4 * p, top + 4 * p, w - 8 * p, h - 8 * p);
  } else if (style === 'checker') {
    const cell = 3 * p;
    for (let y = top + 3 * p, j = 0; y + cell <= top + h - 3 * p; y += cell, j++) {
      for (let x = left + 3 * p, i = 0; x + cell <= left + w - 3 * p; x += cell, i++) {
        if ((i + j) % 2) g.fillRect(x, y, cell, cell);
      }
    }
  } else if (style === 'diamonds') {
    for (let x = left + 4 * p; x <= left + w - 5 * p; x += 5 * p) {
      for (let y = top + 3 * p; y <= top + h - 6 * p; y += 5 * p) {
        g.fillRect(x + p, y, p, p);
        g.fillRect(x, y + p, 3 * p, p);
        g.fillRect(x + p, y + 2 * p, p, p);
      }
    }
  }
}

function paintNameplate(g, { name, cx, top }) {
  g.font = '600 13px ui-monospace, monospace';
  const w = Math.ceil(g.measureText(name).width) + 24;
  g.fillStyle = '#3d3929';
  g.beginPath();
  g.roundRect(Math.round(cx - w / 2), top + 8, w, 24, 6);
  g.fill();
  g.fillStyle = '#f4f1ea';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, cx, top + 20);
}

const CABINET = sprite([
  'kkkkkkkkkk',
  'kaaaaaaaak',
  'kbbbbbbbck',
  'kbccggccdk',
  'kddddddddk',
  'kbbbbbbbck',
  'kbccggccdk',
  'kddddddddk',
  'kbbbbbbbck',
  'kbccggccdk',
  'kddddddddk',
  'keeeeeeeek',
  'kkkkkkkkkk',
], { ...tones(GRAY, 'abcdek'), g: DARK_METAL.mid });

const PRINTER = sprite([
  '..pwwwwwwp..',
  '..pWWWWWWp..',
  'kkkkkkkkkkkk',
  'kbbbbbbbbgck',
  'kcccccccccdk',
  'kdeeeeeeeedk',
  '.kwwwwwwwwk.',
  '.0111111110.',
  '.04......40.',
  '.04......40.',
  '.00......00.',
], { ...METALS, ...WOODS, w: PAPER.hi, W: PAPER.mid, p: PAPER.deep, g: GREEN.light });

const TABLE = sprite([
  '..00000000000000000000..',
  '.012vw222222222222vw220.',
  '0233wx333333333333wx3340',
  '.0555555555555555555550.',
  '..........0340..........',
  '..........0340..........',
  '..........0340..........',
  '.........033440.........',
], { ...WOODS, ...tones(WHITE, 'vw.x') });

const COOLER = sprite([
  '..kkkk..',
  '.kabbck.',
  '.kbccdk.',
  '.kccddk.',
  '..kkkk..',
  'KKKKKKKK',
  'KABBBBCK',
  'KBrBBuCK',
  'KBDDDDCK',
  'KBBBBBCK',
  'KBCCCCDK',
  'KCCCCCDK',
  'KKKKKKKK',
  'KK....KK',
], { ...tones(WATER, 'abcd.k'), ...tones(WHITE, 'ABCD.K'), r: RED.mid, u: BLUE.mid });


// ------------------------------------------------ furniture for the shared office

const SOFA = sprite([
  '...kkkkkkkkkkkkkkkkkk...',
  '..khllllllmkkhllllllmk..',
  '..klmmmmmmdkklmmmmmmdk..',
  '..kmmmmmmmdkkmmmmmmmdk..',
  'kkkkkkkkkkkkkkkkkkkkkkkk',
  'khlkllllllllllllllllklmk',
  'klmkddddddddddddddddkmdk',
  'kkkkkkkkkkkkkkkkkkkkkkkk',
  '.45..................45.',
], { ...FABRIC, ...WOODS });

const ARMCHAIR = sprite([
  '..kkkkkkk..',
  '.khlllllmk.',
  '.klmmmmmdk.',
  'kkkkkkkkkkk',
  'khklllllklk',
  'klkdddddkdk',
  'kkkkkkkkkkk',
  '.4.......4.',
], { ...FABRIC, ...WOODS });

const LAMP = sprite([
  '.kkkk.',
  'khllmk',
  'kmmmdk',
  '.qqqq.',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '..g...',
  '.qgq..',
], { ...tones(YELLOW, 'hlmd.k'), q: DARK_METAL.line, g: DARK_METAL.light });

const PLANT_TALL = outlined([
  '..........',
  '....l.....',
  '..h.lm.l..',
  '.hlhlmmld.',
  '.lhmlmdmd.',
  '.hlmlddmd.',
  '.lmlmmdmd.',
  '.mlmdmdd..',
  '.lmdmdmdd.',
  '..mdmddd..',
  '...mdmd...',
  '....md....',
  '....d.....',
  '..ABBBBC..',
  '...BCCD...',
  '...CCDD...',
  '..........',
], GREENERY);

const LOW_SHELF = bookcase([
  ['rRkkyYkkgGuU', 'rRwWyYkkgGuU'],
  ['yYuUkkgGrRoO'],
], { legs: false });
const LOW_SHELF_PLANT = bookcase([
  ['rRkkyYkkgGuU', 'rRwWyYkkgGuU'],
  ['yYuUkkgGrRoO'],
], { legs: false, top: ['...........lL...', '..........lLlL..'] });

const PAINTING = sprite([
  'kkkkkkkkkkkk',
  'khlllllllldk',
  'klsaasyyssdk',
  'klssssyyssdk',
  'klsssssgssdk',
  'klgsssgggsdk',
  'klggGsggGgdk',
  'klGGqGGqGGdk',
  'kmddddddddek',
  'kkkkkkkkkkkk',
], { ...tones(GOLD, 'hlmdek'), s: SCREEN.light, a: SCREEN.hi, y: YELLOW.light, g: GRASS.light, G: GRASS.mid, q: GRASS.dark });

// Small pictures for the hallways, and now and then a room.
const FRAMES = [
  sprite([ // landscape
    '22222223',
    '2ssssys4',
    '2ssssss4',
    '2ssgsss4',
    '2ggGggs4',
    '34444445',
  ], { ...tones(DARK_WOOD, '.2345'), s: SCREEN.light, y: YELLOW.light, g: GRASS.light, G: GRASS.dark }),
  sprite([ // a portrait of a Clawd
    'hhhhhhm',
    'hwwwwwd',
    'hcccccd',
    'hcEcEcd',
    'lcccccC',
    'hCwCwCd',
    'mdddddd',
  ], { ...tones(GOLD, '.hmd'), w: PAPER.light, c: CLAWD.mid, l: CLAWD.light, C: CLAWD.dark }),
  sprite([ // abstract
    'aaaaaab',
    'arRwuUb',
    'aRRwUUb',
    'awwwwwb',
    'ayYwrRb',
    'abbbbbb',
  ], {
    a: DARK_METAL.light, b: DARK_METAL.deep, r: RED.light, R: RED.dark, u: BLUE.light, U: BLUE.dark,
    w: PAPER.light, y: YELLOW.light, Y: YELLOW.dark,
  }),
  sprite([ // flower
    'aaaaab',
    'awrwwb',
    'aryrwb',
    'awRwwb',
    'awgwwb',
    'awggwb',
    'abbbbb',
  ], { a: STONE.light, b: STONE.dark, w: PAPER.light, r: RED.light, R: RED.dark, y: YELLOW.mid, g: LEAF.mid }),
];

const FRIDGE = sprite([
  'KKKKKKKKKK',
  'KABBBBBBCK',
  'KBBBBBBgCK',
  'KBBBBBBgCK',
  'KCCCCCCCDK',
  'KKKKKKKKKK',
  'KABBBBBBCK',
  'KBrBBBBgCK',
  'KBBByBBgCK',
  'KBBBBBBgCK',
  'KBBBBBBBCK',
  'KBBBBBBBCK',
  'KBBBBBBBCK',
  'KCCCCCCCDK',
  'KKKKKKKKKK',
  '.KK....KK.',
], { ...tones(WHITE, 'ABCD.K'), g: METAL.dark, r: RED.mid, y: YELLOW.mid });

const BIN = sprite([
  'kaabk',
  'kbcdk',
  'kbcdk',
  'kcddk',
  '.kkk.',
], tones(GRAY, 'abcd.k'));



// ------------------------------------------------- bookcase and board models

const SHELF_BINDERS = bookcase([
  ['uUuUgGgGrRkk', 'wUwUwGwGwRkk', 'uUuUgGgGrRkk'],
  ['kktTtTaAaAkk', 'kktTtTaAaAeE', 'pPtTtTaAaAeE'],
  ['eEeEeEkkuUuU', 'eEeEeEkkuUuU'],
]);

const SHELF_DECO = bookcase([
  ['rRukkkkklLkk', 'rRUkkkklLlLk', 'rRUkkkkktTkk'],
  ['kpPkkkyYuUgG', 'kpPkkkyYuUgG', 'pPpPkkyYuUgG'],
  ['gGoOyYkkkkkk', 'gGoOyYkkwWkk'],
]);

const SHELVES = [SHELF, SHELF, SHELF_BINDERS, SHELF_DECO];
// Bookcase finishes: the frame and back panel in wood, white or dark.
const FINISHES = {
  wood: {},
  white: { ...swap(WOOD, WHITE), [SHELF_BACK]: WHITE.deep },
  dark: { ...swap(WOOD, DARK_WOOD), [SHELF_BACK]: '#24160c' },
};

// Whiteboard faces, shared by the wall and the rolling versions: what is
// drawn inside the frame (INK letters on the white `W`), and the frame's ramp.
const BOARD_FACES = [
  {
    inner: [
      'WWWWWWWWWWWWWWWWWWWWWW',
      'WBBBWWWWRRWWWWWWWWWWWW',
      'WWWBWWWRWWRWWWBBBBBWWW',
      'WWBWWWWWRRWWWWWWWWWWWW',
      'WBBBBWWWWWWWBBWWWWWWWW',
      'WWWWWWWWWWWBWWBWWNNNWW',
      'WWNNNNNNWWWWBBWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWW',
    ],
    frame: METAL,
  },
  { // kanban, with sticky notes
    inner: [
      'WWWWWWWWWWWWWWWWWWWWWW',
      'WKKKKWWWKKKKWWWKKKKWWW',
      'WWWWWWWAWWWWWWAWWWWWWW',
      'WYYWWWWAXXWWWWAFFWWWWW',
      'WYYWYYWAXXWWWWAFFWFFWW',
      'WWWWYYWAWWWXXWAWWWFFWW',
      'WYYWWWWAWWWXXWAWWWWWWW',
      'WYYWWWWAWWWWWWAWWWWWWW',
    ],
    frame: METAL,
  },
  { // bar chart and a trend line
    inner: [
      'WWWWWWWWWWWWWWWWWWWWWW',
      'WKWWWWWWWWWWWWWWWRWWWW',
      'WKWWWWWWWWWWWWWRRWRWWW',
      'WKWWWWBWWWWWRRWWWWWRWW',
      'WKWWBWBWWBWRWWWWWWWWWW',
      'WKWWBWBWWBWBWWWWWWWWWW',
      'WKBWBWBWWBWBWBWWWWWWWW',
      'WKKKKKKKKKKKKKKWWWWWWW',
    ],
    frame: METAL,
  },
  { // cork board, pinned notes
    inner: [
      'OOOOOOOOOOOOOOOOOOOOOO',
      'OWWWOOORYYOOOOWWWWOOOO',
      'OWWWOOOOYYOOOOWWWWOXXO',
      'OWWWOROOOOOFFOWWWWOXXO',
      'OOOOOWWWWOOFFOOOOOOOOO',
      'ORYYOWWWWOOOOOOBWWWOOO',
      'OOYYOWWWWOOOOOOWWWWOOO',
      'OOOOOOOOOOOOOOOOOOOOOO',
    ],
    frame: DARK_WOOD,
    cork: true,
  },
];
// The frame lit on its top and left; a cork face gets its grain.
function boardSprite({ inner, frame, cork }, extra) {
  const rows = [`${'1'.repeat(23)}2`, ...inner.map((r) => `1${r}3`), `2${'3'.repeat(23)}`, ...extra];
  const s = sprite(rows, { ...tones(frame, '.123.4'), ...(cork ? { O: SAND.dark } : {}) });
  if (cork) s.cells = s.cells.map(([x, y, c]) => [x, y, c === SAND.dark && hash(x, y) % 4 === 0 ? SAND.deep : c]);
  return s;
}
const BOARDS = BOARD_FACES.map((face) => boardSprite(face, [face.cork ? '.'.repeat(24) : `..2RR2BB${'2'.repeat(14)}..`]));
const BOARD_STANDS = BOARD_FACES.map((face) => boardSprite(face, [
  '...3................3...',
  '...3................3...',
  '...3................3...',
  '..434..............434..',
]));
const BOARD = BOARDS[0];


// ------------------------------------------------------------- more models

const CACTUS = outlined([
  '........',
  '...hm...',
  '.h.lm...',
  '.l.lmhm.',
  '.lmlmld.',
  '..mlmd..',
  '...lm...',
  '...lm...',
  '..ABBC..',
  '..BCCD..',
  '........',
], GREENERY);

const SNAKE_PLANT = outlined([
  '........',
  '.y....y.',
  '.ly..yd.',
  '.lm.yld.',
  '.lmylmd.',
  '.ldlmdd.',
  '.lmdlmd.',
  '..dmdd..',
  '..ABBC..',
  '..BCCD..',
  '........',
], { ...GREENERY, y: YELLOW.light });

const FLOWERS = outlined([
  '........',
  '..r..p..',
  '.rYrpop.',
  '..rl.p..',
  '.l.ml.l.',
  '.lmlmlm.',
  '..ABBC..',
  '..BCCD..',
  '........',
], { ...GREENERY, r: RED.light, Y: YELLOW.light, p: YELLOW.light, o: ORANGE.mid });

const PALM = outlined([
  '..........',
  '.hl....md.',
  '...llhmd..',
  '.hlhlmmdd.',
  '.l.lmmd.d.',
  '....34....',
  '....34....',
  '....34....',
  '....34....',
  '...34.....',
  '...34.....',
  '....34....',
  '....34....',
  '..ABBBBC..',
  '...BCCD...',
  '...CCDD...',
  '..........',
], { ...GREENERY, ...WOODS });

const MONSTERA = outlined([
  '............',
  '...lh..md...',
  '..lhll.mdd..',
  '.lh.lmmd.dd.',
  '.lhll..mddd.',
  '.l.hlmmdd.d.',
  '..lhm.lmdd..',
  '.ml.lmd.mdd.',
  '.mmm.m.dd.d.',
  '..mm..m..d..',
  '.....m......',
  '...ABBBBC...',
  '....BCCD....',
  '....CCDD....',
  '............',
], GREENERY);

const ARMCHAIR_ROUND = sprite([
  '...kkkkk...',
  '.kkhllllkk.',
  'khllllllmmk',
  'kmkkkkkkkdk',
  'kmhlllllmdk',
  '.kdddddddk.',
  '..kkkkkkk..',
  '...4...4...',
], { ...FABRIC, ...WOODS });

const WINGBACK = sprite([
  '.kkkkkkkkk.',
  'kmkhlllmkdk',
  'kmklmmmdkdk',
  'kmkmmmmdkdk',
  'kkkkkkkkkkk',
  'khklllllkmk',
  'kmkdddddkdk',
  'kkkkkkkkkkk',
  '.4.......4.',
  '.5.......5.',
], { ...FABRIC, ...WOODS });

const ARMCHAIR_WOOD = sprite([
  '..kkkkkkkk..',
  '..khllllmk..',
  '..klmmmmdk..',
  '011111111110',
  '03hllllllm40',
  '044444444450',
  '.4........4.',
  '4..........4',
], { ...FABRIC, ...WOODS });

const SOFA_WOOD = sprite([
  '..kkkkkkkkkkkkkkkkkkkk..',
  '..khllllllllkhllllllmk..',
  '..klmmmmmmmdklmmmmmmdk..',
  '011111111111111111111110',
  '03hllllllllllllllllllm40',
  '044444444444444444444450',
  '.4....................4.',
  '4......................4',
], { ...FABRIC, ...WOODS });

// Row where a sitting Clawd's feet rest, per seat model.
SOFA.seat = 7;
SOFA_WOOD.seat = 5;
ARMCHAIR.seat = 6;
ARMCHAIR_ROUND.seat = 5;
WINGBACK.seat = 7;
ARMCHAIR_WOOD.seat = 5;

const PLANTS = [PLANT, PLANT, CACTUS, SNAKE_PLANT, FLOWERS];
const TALL_PLANTS = [PLANT_TALL, PALM, MONSTERA];
const ARMCHAIRS = [ARMCHAIR, ARMCHAIR_ROUND, WINGBACK, ARMCHAIR_WOOD];
const SOFAS = [SOFA, SOFA_WOOD];

const FABRICS = { denim: DENIM, terracotta: TERRA, mustard: MUSTARD, sage: SAGE, rose: ROSE, gray: GRAY };
// Pot colours of the ambiances.
const POTS = { H: CLAY, T: TERRACOTTA, A: STONE, K: DARK_METAL, G: METAL };

function mirror(s) {
  return { ...s, cells: s.cells.map(([x, y, c]) => [s.w - 1 - x, y, c]) };
}
const SIDE_DESK_LEFT = mirror(SIDE_DESK);

// Desk lamp, switched on at night when someone works at the desk.
const DESK_LAMP = sprite([
  '..hlm',
  '.llmd',
  '...g.',
  '..g..',
  '..g..',
  '.ggG.',
], { ...tones(YELLOW, 'hlmd'), g: DARK_METAL.light, G: DARK_METAL.dark });
const DESK_LAMP_LEFT = mirror(DESK_LAMP);

// Each desk gets for good either a lamp or the screen's backlight, picked from
// its position so the decor's random draws stay untouched.
const lightKind = (x, y) => ((Math.round(x) * 7 + Math.round(y) * 13) % 5 < 2 ? 'lamp' : 'screen');

// Where a click switches a light: the lamp itself, or the screen around its glow.
const lampBox = (s, left, top, p) => ({ x: left, y: top, w: s.w * p, h: s.h * p });
const screenBox = (x, y, p) => ({ x: x - 6 * p, y: y - 4 * p, w: 12 * p, h: 9 * p });

// Front desk: the monitor's back is on the left (rows 0-4), the mug on the right.
function frontDeskLight(left, top, p) {
  const kind = lightKind(left, top);
  if (kind === 'lamp') return { kind, x: left + 22 * p, y: top + 1 * p, lamp: { s: DESK_LAMP, left: left + 21 * p, top: top + 1 * p }, p, box: lampBox(DESK_LAMP, left + 21 * p, top + 1 * p, p) };
  return { kind, x: left + 8 * p, y: top + 2.5 * p, p, box: screenBox(left + 8 * p, top + 2.5 * p, p) };
}

// Side desk, Clawd on the left when side is 1: the screen at the far end faces it.
function sideDeskLight(left, top, p, side) {
  const kind = lightKind(left, top);
  const col = (c) => left + (side > 0 ? c : SIDE_DESK.w - 1 - c) * p;
  if (kind === 'lamp') {
    const lampLeft = side > 0 ? col(4) : col(8);
    return { kind, x: col(6), y: top + 2 * p, lamp: { s: side > 0 ? DESK_LAMP : DESK_LAMP_LEFT, left: lampLeft, top: top + 1 * p }, p, box: lampBox(DESK_LAMP, lampLeft, top + 1 * p, p) };
  }
  return { kind, x: col(8) + p / 2, y: top + 2.5 * p, p, box: screenBox(col(8) + p / 2, top + 2.5 * p, p) };
}

// Floor lamp standing at (left, base), switched on by whoever reads or thinks nearby.
// Only its shade is redrawn lit, so the pole never covers a Clawd in front.
const LAMP_SHADE = { ...LAMP, cells: LAMP.cells.filter(([, y]) => y < 3) };
function floorLamp(left, base, p) {
  const top = base - LAMP.h * p;
  return { kind: 'floor', x: left + 3 * p, y: top + 1.5 * p, lamp: { s: LAMP_SHADE, left, top }, p, box: lampBox(LAMP, left, top, p) };
}

// How bright a light shines, 0 when off. `auto` is whether it would be on by
// itself (night, someone at work); a click forces it the other way until that
// changes. Forced on by day, it still shows.
const DAY_LIGHT = 0.55;
// For the bare decor: a desk for one main Clawd, with a plant or a cabinet
// beside it, in the middle of its zone. Returns its props and its station,
// which subagents leave to the main one.
const DESK_DECOR = [PLANT, CACTUS, SNAKE_PLANT, FLOWERS, PLANT_TALL, PALM, MONSTERA, LOW_SHELF_PLANT, CABINET];
export function bareDesk({ x0, x1, y0, y1 }, p, seed) {
  const random = seeded(seed);
  const deco = DESK_DECOR[Math.floor(random() * DESK_DECOR.length)];
  const before = random() < 0.5; // the deco on the left or on the right
  const gap = 3 * p;
  const total = (DESK.w + deco.w) * p + gap;
  const start = Math.round((x0 + x1 - total) / 2);
  const left = before ? start + deco.w * p + gap : start;
  const decoLeft = before ? start : left + DESK.w * p + gap;
  const top = Math.round((y0 + y1) / 2 - (DESK.h * p) / 2);
  const base = top + DESK.h * p;
  return {
    props: [
      { base, draw: (ctx) => drawSprite(ctx, DESK, left, top, p) },
      { base: base - 1, draw: (ctx) => drawSprite(ctx, deco, decoLeft, base - deco.h * p, p) },
    ],
    station: {
      type: 'desk', occupant: null, dir: 1, mainOnly: true,
      spot: (scale) => ({ x: left + 18 * p, y: top + (DESK_SURFACE + 1) * p + 2 * scale }),
    },
  };
}

export function lightLevel(item, auto, night) {
  if (item.force != null && item.forceAuto !== auto) item.force = null;
  item.auto = auto;
  if (!(item.force ?? auto)) return 0;
  return item.force ? Math.max(night, DAY_LIGHT) : night;
}

const switchAt = (switches, x, y, pad = 3) =>
  switches.find(({ box: b }) => x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad);

// A click on a lamp, a screen, a pumpkin...: switches it. False when nothing is there.
function toggleAt(switches, x, y) {
  const hit = switchAt(switches, x, y);
  if (!hit) return false;
  const on = hit.force ?? hit.auto ?? false;
  hit.force = !on;
  hit.forceAuto = hit.auto ?? false;
  return true;
}

// Glow of a work light, drawn over the night tint so it stays bright.
export function drawLight(ctx, light, night) {
  const { kind, x, y, lamp, p } = light;
  const warm = kind !== 'screen';
  const r = { lamp: 20, screen: 16, floor: 34 }[kind] * p;
  const [cr, cg, cb] = warm ? [255, 210, 120] : [170, 210, 255];
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, `rgb(${cr} ${cg} ${cb} / ${(warm ? 0.5 : 0.42) * night})`);
  glow.addColorStop(1, `rgb(${cr} ${cg} ${cb} / 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  if (lamp) drawSprite(ctx, lamp.s, lamp.left, lamp.top, p);
}

// Same palette keys, other colours: beanbags come in a few fabrics.
function recolor(s, map) {
  return { ...s, cells: s.cells.map(([x, y, c]) => [x, y, map[c] ?? c]) };
}
// Picks models and colours for one room, always within its ambiance.
function dressing(theme, random) {
  const pickOne = (list) => list[Math.floor(random() * list.length)];
  const pot = (model) => recolor(model, swap(TERRACOTTA, POTS[pickOne(theme.pots)]));
  const upholster = (model) => {
    const out = recolor(model, swap(DENIM, FABRICS[pickOne(theme.fabrics)]));
    out.seat = model.seat;
    return out;
  };
  // One finish per room, so its bookcases match.
  const finish = FINISHES[pickOne(theme.finishes)];
  return {
    shelf: () => recolor(pickOne(SHELVES), finish),
    lowShelf: (withPlant) => recolor(withPlant ? LOW_SHELF_PLANT : LOW_SHELF, finish),
    board: () => pickOne(BOARDS),
    boardStand: () => pickOne(BOARD_STANDS),
    plant: () => pot(pickOne(PLANTS)),
    tallPlant: () => pot(pickOne(TALL_PLANTS)),
    armchair: () => upholster(pickOne(ARMCHAIRS)),
    sofa: () => upholster(pickOne(SOFAS)),
    beanbag: () => upholster(BEANBAG),
    rug: () => ({ colors: RUG_COLORS[pickOne(theme.rugs)], style: pickOne(RUG_STYLES) }),
  };
}

// Seeded generator (mulberry32): a session keeps the same layout across rebuilds.
function seeded(text) {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STATIONS = ['desk', 'shelf', 'board', 'coffee', 'chat', 'radio', 'beanbag', 'rug', 'front'];

// Furnishes one area (a room, or the whole shared office) and returns its
// walkable zone and stations. Every station type always exists; quantities and
// positions vary with the seed, which keeps a layout stable across rebuilds.
function furnish(g, { x0, x1, top, bottom, name, seed, maxPerRow, maxRows, catHome = false }, env) {
  const { p, u, props, clocks, skies, lamps, season } = env;
  const W = x1 - x0;
  const wallH = u(110);
  const wall = top + wallH;
  const floorBottom = bottom - Math.max(20, u(28)); // room for the names under the feet
  const floor = floorBottom - wall;
  const random = seeded(seed);
  const between = (a, b) => a + random() * (b - a);
  const int = (a, b) => Math.floor(between(a, b + 1));
  const chance = (q) => random() < q;
  const pickOne = (list) => list[Math.floor(random() * list.length)];
  const theme = pickOne(themesOf(env.world));
  const look = dressing(theme, random);

  paintArea(g, x0, top, W, bottom - top, wallH, u, theme);
  // On the wall above the room, like a door sign; drawn last, over windows and furniture.
  if (name) env.plates.push({ name, cx: (x0 + x1) / 2, top: top - 14 });

  const stations = Object.fromEntries(STATIONS.map((type) => [type, []]));
  // perScale and dxPerScale shift the spot with the Clawd's size, so its hands
  // land on the same furniture whether it is a main agent or a subagent.
  const slot = (type, x, y, perScale = 0, { dxPerScale = 0, dir = 1, anims, light } = {}) => {
    if (light && !env.workLights.includes(light)) env.workLights.push(light);
    stations[type].push({
      type,
      occupant: null,
      dir,
      anims,
      light,
      spot: (scale) => ({ x: Math.round(x + dxPerScale * scale), y: Math.round(y + perScale * scale) }),
    });
  };

  // Floor footprints already used, so scattered items keep clear of furniture and stations.
  const taken = [];
  const reserve = (x, y, w, h) => taken.push({ x, y, w, h });
  const fits = (x, y, w, h) => x >= x0 + u(8) && x + w <= x1 - u(8) &&
    taken.every((r) => x + w <= r.x || r.x + r.w <= x || y + h <= r.y || r.y + r.h <= y);
  const prop = (s, left, top) => {
    props.push({ base: Math.round(top) + s.h * p, draw: (ctx) => drawSprite(ctx, s, left, top, p) });
  };
  const standing = (s, left, base) => prop(s, left, base - s.h * p);
  // The top of a bookcase, where the cat sleeps: drawn just in front of it.
  const perches = [];
  const perch = (s, left, base) => perches.push({ x: left + (s.w * p) / 2, y: base - s.h * p, base: Math.round(base) + 1 });
  // A free patch of floor w x h, reserved; null when nothing fits.
  const freeSpot = (w, h, yMin, yMax, tries = 30) => {
    while (tries-- > 0) {
      const left = between(x0 + u(16), x1 - u(16) - w);
      const base = between(yMin, yMax);
      if (!fits(left - u(10), base - h, w + u(20), h + u(10))) continue;
      reserve(left - u(10), base - h, w + u(20), h + u(10));
      return { left, base };
    }
    return null;
  };
  const scatter = (s, yMin, yMax) => {
    const at = freeSpot(s.w * p, s.h * p, yMin, yMax);
    if (at) standing(s, at.left, at.base);
  };

  // Along the wall, left: the door in the corner, bookshelves, the whiteboard.
  const backBase = wall + u(16);
  const inFront = backBase + u(36);
  let cursor = x0 + ROOM_DOOR(u);
  const doorLeft = cursor;
  drawDoor(g, cursor, wall, { p, u, sign: false, world: env.world });
  if (season === 'halloween') pumpkin(cursor + doorWidth(p) + u(2), wall + u(26), env);
  cursor += doorWidth(p) + u(20);
  let shelfCount = int(1, W >= u(900) ? 3 : W >= u(560) ? 2 : 1);
  // Room for the fireplace between the whiteboard and the coffee corner: one
  // bookcase fewer if that is what it takes (there is always one left).
  const wallNeeds = (n) => cursor + n * (SHELF.w * p + u(16)) + u(60) + BOARD.w * p + u(40) + FIREPLACE.w * p + u(10);
  while (shelfCount > 1 && wallNeeds(shelfCount) > x1 - u(58) - COUNTER.w * p) shelfCount--;
  const firstShelf = cursor;
  for (let i = 0; i < shelfCount; i++) {
    const shelf = look.shelf();
    standing(shelf, cursor, backBase);
    perch(shelf, cursor, backBase);
    slot('shelf', cursor + u(40), inFront);
    cursor += SHELF.w * p + u(int(6, 16));
  }
  const boardLeft = cursor + u(between(30, 60));
  // A floor lamp in the gap between the shelves and the whiteboard, for both.
  const reading = floorLamp((cursor + boardLeft) / 2 - (LAMP.w * p) / 2, backBase, p);
  standing(LAMP, reading.lamp.left, backBase);
  for (let i = 0; i < shelfCount; i++) stations.shelf[stations.shelf.length - 1 - i].light = reading;
  if (shelfCount === 1) slot('shelf', cursor + u(50), inFront, 0, { light: reading });
  drawSprite(g, look.board(), boardLeft, wall - u(18) - BOARD.h * p, p);
  slot('board', boardLeft + u(30), wall + u(44), 0, { light: reading });
  slot('board', boardLeft + u(120), wall + u(44), 0, { light: reading });

  // Along the wall, right: coffee corner, maybe a plant if a window still fits.
  let winFrom = boardLeft + BOARD.w * p + u(40);
  let right = x1 - u(28) - COUNTER.w * p;
  coffeeCorner(right, backBase, inFront, { g, ceiling: top, lamps, p, u, standing, slot, stations });
  const plant = chance(0.3) ? look.plant() : null;
  if (plant && right - u(46) - plant.w * p - winFrom >= 10 * p + u(20)) {
    right -= u(16) + plant.w * p;
    standing(plant, right, backBase);
  }
  slot('coffee', right - u(70), inFront);
  const withClock = chance(0.85);
  reserve(x0, wall, W, u(60));

  const winTo = right - u(30);
  // The fireplace, after the whiteboard, even if it takes the windows' place.
  if (!NO_FIRE.has(env.world) && winTo - winFrom >= FIREPLACE.w * p + u(10)) winFrom += fireplace(g, winFrom, wall, env) + u(30);
  // As many windows as fit, of one shape, evenly spaced; the clock in the
  // widest stretch of bare wall left.
  const span = winTo - winFrom;
  const pane = windowModel(random, (span - u(20)) / p, env.world);
  const paneW = pane.w * p;
  const fit = Math.max(0, Math.floor((span + u(30)) / (paneW + u(30))));
  const panes = fit >= 2 && chance(0.3) ? fit - 1 : fit;
  const space = Math.max(0, span - panes * paneW) / (panes + 1);
  let at = winFrom + space;
  const bare = [{ x: winFrom + space / 2, w: space }];
  for (let i = 0; i < panes; i++) {
    drawWindow(g, pane, at, wall, { p, u, skies, season, world: env.world });
    at += paneW;
    bare.push({ x: at + space / 2, w: space });
    at += space;
  }
  const widest = bare.reduce((a, b) => (b.w > a.w ? b : a));
  if (withClock && widest.w >= u(56)) clocks.push({ x: widest.x, y: top + Math.round(wallH * between(0.4, 0.55)) });
  // No bare wall wide enough: higher up, over the first bookshelf.
  else if (withClock) clocks.push({ x: firstShelf + (SHELF.w * p) / 2, y: top + Math.round(wallH * 0.28) });
  // Another stretch of bare wall for the season (a ghost, stockings), and
  // now and then a small picture.
  const spare = bare.filter((b) => b !== widest && b.w >= u(60));
  const seasonSpot = season && spare.length ? spare.splice(Math.floor(random() * spare.length), 1)[0] : null;
  if (spare.length && chance(0.3)) {
    const frame = pickOne(FRAMES);
    const at = pickOne(spare);
    drawSprite(g, frame, Math.round(at.x - (frame.w * p) / 2), Math.round(top + wallH * 0.38), p);
  }
  seasonWall(g, env, { x0, x1, top, wall, door: { left: doorLeft, top: wall + u(4) - DOOR.h * p }, spot: seasonSpot });

  // Vertical plan: desk rows, then a middle band (meeting table, radio), then the
  // play area at the bottom. Rows are added while they fit; spare height is shared.
  const lead = u(40);
  const rowH = u(150);
  const middleH = u(100);
  const bottomH = u(140);
  const rows = clamp(Math.floor((floor - lead - middleH - bottomH) / rowH), 1, maxRows);
  const gap = Math.max(0, floor - lead - middleH - bottomH - rows * rowH) / (rows + 2);

  // Desk rows: front-facing rows, or islands of two side desks facing each other;
  // some seats missing, rows shifted, odd furniture at the ends.
  const deskW = DESK.w * p;
  const deskUnit = deskW + u(24);
  const islandUnit = u(300);
  const maxDesks = clamp(Math.floor((W - u(200)) / deskUnit), 1, maxPerRow);
  const maxIslands = clamp(Math.floor((W - u(200)) / islandUnit), 1, Math.ceil(maxPerRow / 2));
  const printerRow = int(0, rows - 1);
  for (let r = 0; r < rows; r++) {
    const deskTop = wall + lead + gap + r * (rowH + gap) + u(between(-10, 10));
    const side = chance(0.4);
    const count = side ? int(Math.max(1, maxIslands - 1), maxIslands) : int(Math.max(1, maxDesks - 1), maxDesks);
    const unit = side ? islandUnit : deskUnit;
    const rowWidth = count * unit - (side ? u(40) : u(24));
    const start = clamp(x0 + (W - rowWidth) / 2 + u(between(-50, 50)), x0 + u(100), x1 - u(100) - rowWidth);
    let rowBase = deskTop + DESK.h * p;
    let placed = 0;
    for (let i = 0; i < count; i++) {
      const left = start + i * unit;
      if (!side) {
        if (placed > 0 && chance(0.15)) continue;
        prop(DESK, left, deskTop);
        // Feet just behind the desk, so the animation's keyboard lands on the desktop.
        slot('desk', left + 18 * p, deskTop + (DESK_SURFACE + 1) * p, 2, { light: frontDeskLight(left, deskTop, p) });
        placed++;
        continue;
      }
      // Island: Clawd | desk | desk | Clawd. Desks are drawn before the Clawds
      // (lower base), so the typing hand stays on top of the keyboard.
      const islandTop = deskTop + u(15);
      const keys = islandTop + SIDE_KEYS * p;
      const sideBase = keys + 2 * p;
      const leftDesk = left + u(60);
      const rightDesk = leftDesk + SIDE_DESK.w * p;
      props.push({ base: sideBase, draw: (ctx) => drawSprite(ctx, SIDE_DESK, leftDesk, islandTop, p) });
      props.push({ base: sideBase, draw: (ctx) => drawSprite(ctx, SIDE_DESK_LEFT, rightDesk, islandTop, p) });
      slot('desk', leftDesk, keys, 5, { dxPerScale: -4.5, anims: ['type-side'], light: sideDeskLight(leftDesk, islandTop, p, 1) });
      slot('desk', rightDesk + SIDE_DESK.w * p, keys, 5, { dxPerScale: 3.5, dir: -1, anims: ['type-side'], light: sideDeskLight(rightDesk, islandTop, p, -1) });
      rowBase = islandTop + SIDE_DESK.h * p;
    }
    // The row and whatever stands at its ends.
    reserve(start - u(100), deskTop - u(50), rowWidth + u(200), rowBase - deskTop + u(60));
    if (start - x0 >= u(90) && chance(0.7)) standing(pickOne([CABINET, CABINET, look.plant()]), start - u(24) - CABINET.w * p, rowBase);
    if (x1 - (start + rowWidth) >= u(90)) {
      if (r === printerRow) standing(PRINTER, start + rowWidth + u(24), rowBase);
      else if (chance(0.6)) standing(pickOne([look.plant(), CABINET]), start + rowWidth + u(24), rowBase);
    }
  }

  // Middle and bottom bands, repeated per section of the width so a wide shared
  // office gets several meeting tables, radios and rugs.
  const middle = wall + lead + gap + rows * (rowH + gap) + u(80) + u(between(-10, 10));
  const sections = clamp(Math.floor(W / u(700)), 1, 3);
  const sectionW = W / sections;
  for (let i = 0; i < sections; i++) {
    const sx0 = x0 + i * sectionW;
    const sx1 = sx0 + sectionW;

    // Meeting table (more room to think) and the listening corner.
    const tableX = sx0 + sectionW * between(0.22, 0.42);
    const tableTop = middle - TABLE.h * p + u(between(-15, 15));
    const tableBase = tableTop + TABLE.h * p;
    prop(TABLE, tableX - (TABLE.w * p) / 2, tableTop);
    env.tables.push({ left: tableX - (TABLE.w * p) / 2, top: tableTop });
    slot('board', tableX, tableTop + u(12));
    slot('board', tableX - u(95), tableBase - u(6));
    slot('board', tableX + u(95), tableBase - u(6));
    reserve(tableX - u(150), tableTop - u(50), u(300), TABLE.h * p + u(60));

    const radioLeft = sx1 - u(between(170, 240));
    const radioBase = middle + u(between(-20, 20));
    standing(RADIO, radioLeft, radioBase);
    slot('radio', radioLeft - u(40), radioBase - u(4));
    slot('radio', radioLeft + RADIO.w * p + u(40), radioBase - u(4));
    reserve(radioLeft - u(90), radioBase - u(110), RADIO.w * p + u(180), u(120));

    // Play rug and beanbags.
    const rugW = Math.round(clamp(sectionW * between(0.25, 0.35), u(160), u(320)));
    const rugH = int(14, 18) * p;
    const rugX = sx0 + sectionW * between(0.55, 0.68);
    const rugY = floorBottom - u(105) + u(between(-10, 10));
    paintRug(g, rugX, rugY, rugW, rugH, look.rug(), p);
    for (const dx of [-rugW / 3, 0, rugW / 3]) slot('rug', rugX + dx, rugY + u(10));
    reserve(rugX - rugW / 2 - u(20), rugY - rugH / 2 - u(60), rugW + u(40), rugH + u(70));

    if (i > 0 && chance(0.5)) continue;
    const bagBase = floorBottom - u(8);
    const bags = int(1, 3);
    for (let b = 0; b < bags; b++) {
      const left = sx0 + u(28) + b * (BEANBAG.w * p + u(int(14, 30)));
      standing(look.beanbag(), left, bagBase);
      slot('beanbag', left + u(35), bagBase - 2 * p);
      reserve(left - u(10), bagBase - u(80), BEANBAG.w * p + u(20), u(80));
    }
  }

  const fronts = clamp(Math.floor((W * 0.4) / u(110)), 3, 8);
  for (let i = 0; i < fronts; i++) slot('front', x0 + W * 0.25 + i * u(110), floorBottom - u(2));
  reserve(x0 + W * 0.22, floorBottom - u(110), fronts * u(110) + W * 0.06, u(110));

  // The season's decorations, on free floor before the plants take it.
  if (season === 'halloween') {
    const at = freeSpot(PUMPKIN.w * p, PUMPKIN.h * p, wall + u(100), floorBottom - u(4), 100);
    if (at) pumpkin(at.left, at.base, env);
  }
  if (season === 'noel') {
    const at = freeSpot(TREE.w * p + TREE_GIFTS[0].w * p, TREE.h * p, wall + u(100), floorBottom - u(4), 200);
    if (at) christmasTree(at.left, at.base, env, g);
  }
  const floorArea = { x0: x0 + u(40), x1: x1 - u(40), y0: wall + u(70), y1: floorBottom - u(8) };
  seasonFloor(env, (s) => {
    const at = freeSpot(s.w * p, s.h * p, wall + u(100), floorBottom - u(4), 100);
    return at && { left: at.left, top: at.base - s.h * p };
  }, g, floorArea);
  seasonCritters(env, floorArea);
  wallSpiders(env, x0, x1, top, wall);
  const cat = catHome ? catCorner(env, (s) => freeSpot(s.w * p, s.h * p, wall + u(100), floorBottom - u(4), 200)) : {};

  for (let i = int(2, 5) * sections; i > 0; i--) scatter(look.plant(), wall + u(80), floorBottom - u(4));
  if (chance(0.5)) scatter(CABINET, wall + floor * 0.5, floorBottom - u(4));

  return { x0: x0 + u(8), x1: x1 - u(8), y0: wall + u(24), y1: floorBottom, stations, perches, door: { x: doorLeft + doorWidth(p) / 2, y: wall + u(24) }, ...cat };
}


// The shared office, laid out like an interior designer would: library and
// meeting corner on the left, islands of desks in the middle split by low
// bookcases, kitchen and lounge on the right, a clear walkway at the front.
// Structured rather than scattered; the seed only picks variants and fabrics.
function furnishShared(g, { x0, x1, top, bottom }, env) {
  const { p, u, props, clocks, skies, lamps, season } = env;
  const W = x1 - x0;
  const wallH = u(110);
  const wall = top + wallH;
  const floorBottom = bottom - Math.max(20, u(28));
  // Redecorated once a day.
  const random = seeded(`${env.salt}shared-office ${new Date().toDateString()}`);
  const between = (a, b) => a + random() * (b - a);
  const int = (a, b) => Math.floor(between(a, b + 1));
  const pickOne = (list) => list[Math.floor(random() * list.length)];
  const theme = pickOne(themesOf(env.world));
  const look = dressing(theme, random);

  paintArea(g, x0, top, W, bottom - top, wallH, u, theme);

  const stations = Object.fromEntries(STATIONS.map((type) => [type, []]));
  const slot = (type, x, y, perScale = 0, { dxPerScale = 0, dir = 1, anims, light } = {}) => {
    if (light && !env.workLights.includes(light)) env.workLights.push(light);
    stations[type].push({
      type,
      occupant: null,
      dir,
      anims,
      light,
      spot: (scale) => ({ x: Math.round(x + dxPerScale * scale), y: Math.round(y + perScale * scale) }),
    });
  };
  // `sortAt` overrides the depth used for sorting (seats are drawn behind who sits in them).
  const prop = (s, left, top, sortAt) => {
    props.push({ base: Math.round(sortAt ?? top + s.h * p), draw: (ctx) => drawSprite(ctx, s, left, top, p) });
  };
  const standing = (s, left, base) => prop(s, left, base - s.h * p);
  // The top of a bookcase, where the cat sleeps: drawn just in front of it.
  const perches = [];
  const perch = (s, left, base) => perches.push({ x: left + (s.w * p) / 2, y: base - s.h * p, base: Math.round(base) + 1 });
  const centered = (s, cx, base) => standing(s, cx - (s.w * p) / 2, base);
  // One model per corner, so pairs of seats match.
  const sofa = look.sofa();
  const armchair = look.armchair();
  const readingChair = look.armchair();
  const cafeChair = look.armchair();
  // Seats are drawn behind who sits in them.
  const seat = (chair, cx, top, type) => {
    prop(chair, cx - (chair.w * p) / 2, top, top + 2 * p);
    slot(type, cx, top + chair.seat * p);
  };

  // A loose hedge along x between from and to: small clumps of one to three
  // items, irregularly spaced, sometimes missing, never in a straight line.
  const hedge = (x, from, to, items) => {
    for (let y = from + u(between(0, 60)); y <= to; y += u(between(130, 260))) {
      if (random() < 0.2) continue;
      // Each item half a height lower than the last, stepping left and right.
      const n = int(1, 3);
      let base = y;
      let side = random() < 0.5 ? -1 : 1;
      for (let k = 0; k < n && base <= to; k++) {
        const s = pickOne(items)();
        standing(s, x - (s.w * p) / 2 + (n > 1 ? side * u(between(20, 34)) : u(between(-18, 18))), base);
        base += (s.h * p) / 2 + u(between(8, 16));
        side = -side;
      }
    }
  };

  const leftW = Math.round(clamp(W * 0.2, u(300), u(440)));
  const rightW = Math.round(clamp(W * 0.31, u(400), u(620)));
  const lx1 = x0 + leftW;
  const rx0 = x1 - rightW;
  const floorTop = wall + u(30);
  const walkway = u(130); // kept clear at the front, for agents waiting for input
  const floorEnd = floorBottom - walkway;
  const backBase = wall + u(16);
  const inFront = backBase + u(36);

  // ---- Left: library along the wall, meeting corner, reading corner.
  const cornerPlant = look.tallPlant();
  standing(cornerPlant, x0 + u(16), backBase);
  const shelfStart = x0 + u(16) + cornerPlant.w * p + u(10);
  const shelves = clamp(Math.floor((lx1 - u(30) - shelfStart) / (SHELF.w * p + u(4))), 1, 4);
  const library = floorLamp(shelfStart + shelves * (SHELF.w * p + u(4)) + u(4), backBase, p);
  standing(LAMP, library.lamp.left, backBase);
  for (let i = 0; i < shelves; i++) {
    const left = shelfStart + i * (SHELF.w * p + u(4));
    const shelf = look.shelf();
    standing(shelf, left, backBase);
    perch(shelf, left, backBase);
    slot('shelf', left + u(40), inFront, 0, { light: library });
  }

  const leftMid = (x0 + lx1) / 2;
  const tableBase = floorTop + u(170);
  paintRug(g, leftMid, tableBase - u(18), u(200), u(85), look.rug(), p);
  centered(TABLE, leftMid, tableBase);
  env.tables.push({ left: leftMid - (TABLE.w * p) / 2, top: tableBase - TABLE.h * p });
  const boardBase = tableBase + u(110);
  const stand = look.boardStand();
  const thinking = floorLamp(leftMid + (stand.w * p) / 2 + u(14), boardBase, p);
  slot('board', leftMid, tableBase - TABLE.h * p + u(12), 0, { light: thinking });
  slot('board', leftMid - u(95), tableBase - u(6), 0, { light: thinking });
  slot('board', leftMid + u(95), tableBase - u(6), 0, { light: thinking });
  centered(stand, leftMid, boardBase);
  standing(LAMP, thinking.lamp.left, boardBase);
  slot('board', leftMid - u(40), boardBase + u(30), 0, { light: thinking });
  slot('board', leftMid + u(40), boardBase + u(30), 0, { light: thinking });

  const copyBase = floorEnd - u(10);
  const readBase = Math.min(Math.max(boardBase + u(190), (boardBase + copyBase) / 2 + u(20)), floorEnd);
  paintRug(g, x0 + u(150), readBase - u(14), u(270), u(70), look.rug(), p);
  standing(look.lowShelf(true), x0 + u(20), readBase);
  slot('shelf', x0 + u(60), readBase + u(34));
  seat(readingChair, x0 + u(158), readBase - readingChair.h * p, 'beanbag');
  standing(LAMP, x0 + u(195), readBase);
  lamps.push({ x: x0 + u(195) + 3 * p, y: readBase - LAMP.h * p + 1.5 * p, box: lampBox(LAMP, x0 + u(195), readBase - LAMP.h * p, p) });
  if (lx1 - x0 >= u(360)) seat(readingChair, x0 + u(263), readBase - readingChair.h * p, 'beanbag');

  // Copy corner, low on the left: printer between filing cabinets.
  if (copyBase - readBase >= u(150)) {
    standing(CABINET, x0 + u(24), copyBase);
    standing(PRINTER, x0 + u(24) + CABINET.w * p + u(14), copyBase);
    standing(CABINET, x0 + u(24) + CABINET.w * p + PRINTER.w * p + u(28), copyBase);
    standing(BIN, x0 + u(24) + 2 * CABINET.w * p + PRINTER.w * p + u(42), copyBase);
  }

  // Divider between the library and the desks: low bookcases, spaced like a hedge.
  hedge(lx1, floorTop + u(90), floorEnd, [() => look.lowShelf(true), () => look.lowShelf(false), look.plant]);

  // ---- Right: kitchen along the wall, lounge in the middle of the zone.
  let kitchen = x1 - u(20) - FRIDGE.w * p;
  standing(FRIDGE, kitchen, backBase);
  slot('coffee', kitchen + u(25), inFront + u(10));
  kitchen -= u(12) + COUNTER.w * p;
  coffeeCorner(kitchen, backBase, inFront, { g, ceiling: top, lamps, p, u, standing, slot, stations });
  kitchen -= u(12) + COOLER.w * p;
  standing(COOLER, kitchen, backBase);
  slot('coffee', kitchen + u(20), inFront);
  const kitchenPlant = look.plant();
  kitchen -= u(16) + kitchenPlant.w * p;
  standing(kitchenPlant, kitchen, backBase);
  drawSprite(g, PAINTING, kitchen - u(30) - PAINTING.w * p, wall - u(90), p);

  const loungeX = rx0 + rightW * between(0.45, 0.55);
  const rugW = Math.min(rightW - u(100), u(300));
  const rugH = u(90);
  const rugY = floorTop + (floorEnd - floorTop) * 0.55;
  paintRug(g, loungeX, rugY, rugW, rugH, look.rug(), p);
  for (const dx of [-rugW / 3, 0, rugW / 3]) slot('rug', loungeX + dx, rugY + u(10));

  const sofaTop = rugY - rugH / 2 - sofa.h * p + u(10);
  const sofaBase = sofaTop + sofa.h * p;
  prop(sofa, loungeX - (sofa.w * p) / 2, sofaTop, sofaTop + 2 * p);
  for (const dx of [-u(30), u(30)]) slot('beanbag', loungeX + dx, sofaTop + sofa.seat * p);
  standing(LAMP, loungeX - (sofa.w * p) / 2 - u(40), sofaBase);
  lamps.push({ x: loungeX - (sofa.w * p) / 2 - u(40) + 3 * p, y: sofaBase - LAMP.h * p + 1.5 * p, box: lampBox(LAMP, loungeX - (sofa.w * p) / 2 - u(40), sofaBase - LAMP.h * p, p) });
  const radioLeft = loungeX + (sofa.w * p) / 2 + u(14);
  standing(RADIO, radioLeft, sofaBase);
  slot('radio', radioLeft + RADIO.w * p + u(40), sofaBase - u(4));
  slot('radio', radioLeft + u(30), sofaBase + u(40));

  for (const side of [-1, 1]) {
    const cx = loungeX + side * (rugW / 2 + u(40));
    if (cx - (armchair.w * p) / 2 < rx0 + u(30) || cx + (armchair.w * p) / 2 > x1 - u(10)) continue;
    seat(armchair, cx, rugY - (armchair.h * p) / 2, 'beanbag');
  }
  const bags = int(2, 3);
  for (let i = 0; i < bags; i++) {
    const cx = loungeX + (i - (bags - 1) / 2) * u(90);
    const base = rugY + rugH / 2 + u(70);
    centered(look.beanbag(), cx, base);
    slot('beanbag', cx, base - 2 * p);
  }

  // Café corner under the lounge: a table between two armchairs, a plant.
  const cafeBase = rugY + rugH / 2 + u(230);
  if (cafeBase <= floorEnd) {
    const cafeX = clamp(loungeX + u(between(-50, 50)), rx0 + u(140), x1 - u(160));
    centered(TABLE, cafeX, cafeBase);
    env.tables.push({ left: cafeX - (TABLE.w * p) / 2, top: cafeBase - TABLE.h * p });
    for (const side of [-1, 1]) {
      const cx = cafeX + side * u(100);
      seat(cafeChair, cx, cafeBase - cafeChair.h * p + u(4), 'coffee');
    }
    const cafePlant = look.tallPlant();
    standing(cafePlant, x1 - u(20) - cafePlant.w * p, cafeBase);
  }

  // Green divider between the desks and the lounge.
  hedge(rx0, floorTop + u(100), floorEnd, [look.tallPlant, look.tallPlant, look.plant]);

  // ---- Middle: clusters of desks of mixed sizes, loosely aligned, with a
  // meeting spot here and there where an island would have been.
  const cx0 = lx1 + u(60);
  const cx1 = rx0 - u(60);
  const cw = cx1 - cx0;
  const pitch = u(60); // between the pairs of desks of an island
  const cols = Math.max(1, Math.floor((cw + u(40)) / u(410)));
  const height = (pairs) => (pairs - 1) * pitch + SIDE_DESK.h * p;
  const bandH = (pairs) => height(pairs) + u(130);
  const ch = floorEnd - floorTop - u(40);
  // Bands of islands up to 6 seats, plus a lower one up to 4 where room is left,
  // slipped in at a random place.
  const bands = [];
  let used = 0;
  while (used + bandH(3) <= ch) {
    bands.push(3);
    used += bandH(3);
  }
  if (used + bandH(2) <= ch || !bands.length) {
    bands.splice(int(0, bands.length), 0, 2);
    used += bandH(2);
  }
  const bandGap = Math.max(0, ch - used) / (bands.length + 1);

  const island = (cx, y, pairs) => {
    const leftDesk = cx - SIDE_DESK.w * p;
    for (let k = 0; k < pairs; k++) {
      const deskTop = y + k * pitch;
      const keys = deskTop + SIDE_KEYS * p;
      props.push({ base: keys + 2 * p, draw: (ctx) => drawSprite(ctx, SIDE_DESK, leftDesk, deskTop, p) });
      props.push({ base: keys + 2 * p, draw: (ctx) => drawSprite(ctx, SIDE_DESK_LEFT, cx, deskTop, p) });
      slot('desk', leftDesk, keys, 5, { dxPerScale: -4.5, anims: ['type-side'], light: sideDeskLight(leftDesk, deskTop, p, 1) });
      slot('desk', cx + SIDE_DESK.w * p, keys, 5, { dxPerScale: 3.5, dir: -1, anims: ['type-side'], light: sideDeskLight(cx, deskTop, p, -1) });
    }
    return y + height(pairs);
  };
  // One or two rows of two desks facing the front.
  const frontRows = (cx, y, rows) => {
    for (let r = 0; r < rows; r++) {
      const deskTop = y + r * u(100);
      for (const left of [cx - DESK.w * p - u(12), cx + u(12)]) {
        prop(DESK, left, deskTop);
        slot('desk', left + 18 * p, deskTop + (DESK_SURFACE + 1) * p, 2, { light: frontDeskLight(left, deskTop, p) });
      }
    }
    return y + (rows - 1) * u(100) + DESK.h * p;
  };
  const meeting = (cx, y) => {
    const tableBase = y + u(80);
    paintRug(g, cx, tableBase - u(18), u(200), u(85), look.rug(), p);
    centered(TABLE, cx, tableBase);
    env.tables.push({ left: cx - (TABLE.w * p) / 2, top: tableBase - TABLE.h * p });
    slot('board', cx, tableBase - TABLE.h * p + u(12));
    slot('board', cx - u(95), tableBase - u(6));
    slot('board', cx + u(95), tableBase - u(6));
    if (random() < 0.6) {
      const boardBase = tableBase + u(110);
      centered(look.boardStand(), cx + u(between(-30, 30)), boardBase);
      slot('board', cx - u(40), boardBase + u(30));
      slot('board', cx + u(40), boardBase + u(30));
    } else {
      centered(look.tallPlant(), cx + u(between(-60, 60)), tableBase + u(90));
    }
  };
  // What closes an island: low bookcases, a plant, a bin, or nothing.
  const foot = (cx, base) => {
    const kind = pickOne(['shelves', 'shelf', 'plant', 'plant', 'bin', 'none']);
    if (kind === 'shelves') {
      standing(look.lowShelf(true), cx - LOW_SHELF.w * p, base);
      standing(look.lowShelf(false), cx, base);
    } else if (kind === 'shelf') centered(look.lowShelf(random() < 0.5), cx + u(between(-30, 30)), base);
    else if (kind === 'plant') centered(look.plant(), cx + u(between(-40, 40)), base);
    else if (kind === 'bin') centered(BIN, cx + u(between(-40, 40)), base);
  };

  let meetings = 0;
  let bandTop = floorTop + u(60) - bandH(3);
  let lastH = bandH(3);
  for (const maxPairs of bands) {
    bandTop += lastH + bandGap;
    lastH = bandH(maxPairs);
    // Some bands lose a column, so the clusters do not line up row after row.
    const count = cols >= 3 && random() < 0.35 ? cols - 1 : cols;
    const meetAt = count >= 3 && meetings < 2 && random() < 0.45 ? int(0, count - 1) : -1;
    const centers = [];
    for (let i = 0; i < count; i++) {
      const cx = cx0 + (cw * (i + 0.5)) / count + u(between(-20, 20));
      centers.push(cx);
      if (i === meetAt) {
        meetings++;
        meeting(cx, bandTop + u(between(0, 30)));
        continue;
      }
      const kind = pickOne(['island', 'island', 'island', 'island', 'front']);
      let end;
      if (kind === 'front') {
        end = frontRows(cx, bandTop + u(between(0, 40)), maxPairs === 3 ? int(1, 2) : 1);
      } else {
        const pairs = Math.min(maxPairs, pickOne([3, 3, 2, 2, 2, 1]));
        const y = bandTop + between(0, Math.max(0, lastH - u(130) - height(pairs)));
        end = island(cx, y, pairs);
      }
      if (end + u(55) <= bandTop + lastH + bandGap / 2) foot(cx, end + u(55));
    }
    // Now and then a clump of plants in the aisle between two clusters.
    for (let i = 0; i + 1 < centers.length; i++) {
      if (random() >= 0.35) continue;
      const ax = (centers[i] + centers[i + 1]) / 2;
      const ay = bandTop + between(u(40), Math.max(u(40), lastH - u(40)));
      centered(look.plant(), ax + u(between(-10, 10)), ay);
      if (random() < 0.5) centered(look.tallPlant(), ax + u(between(-15, 15)), ay + u(30));
    }
  }

  // ---- Wall over the plateau: windows in groups of one to three, with
  // wall pieces in between (a painting, a pin board, the clock) or bare wall.
  const wallFrom = shelfStart + shelves * (SHELF.w * p + u(4)) + u(30);
  // The fireplace closes the wall on the lounge side, before the kitchen.
  const fireLeft = kitchen - u(60) - PAINTING.w * p - FIREPLACE.w * p;
  if (!NO_FIRE.has(env.world)) fireplace(g, fireLeft, wall, env);
  const wallTo = fireLeft - u(30);
  const pane = windowModel(random, Infinity, env.world);
  const winW = pane.w * p;
  const gaps = []; // middle and width of each stretch of wall between groups
  let doorX = between(wallFrom + u(40), Math.max(wallFrom + u(40), wallTo - u(120)));
  let sharedDoor = null;
  let wx = wallFrom + u(between(0, 40));
  while (wx + winW <= wallTo) {
    if (doorX !== null && wx + winW > doorX) {
      const doorLeft = wx + u(20);
      sharedDoor = doorLeft;
      drawDoor(g, doorLeft, wall, { p, u, world: env.world });
      if (season === 'halloween') {
        pumpkin(doorLeft - u(8) - PUMPKIN.w * p, wall + u(26), env);
        pumpkin(doorLeft + doorWidth(p) + u(8), wall + u(26), env);
      }
      if (season === 'noel') christmasTree(doorLeft + doorWidth(p) + u(16), wall + u(30), env, g);
      wx += u(20) + doorWidth(p) + u(between(40, 90));
      doorX = null;
      continue;
    }
    const n = Math.min(int(1, 3), Math.floor((wallTo - wx + u(8)) / (winW + u(8))));
    for (let k = 0; k < n; k++) drawWindow(g, pane, wx + k * (winW + u(8)), wall, { p, u, skies, season, world: env.world });
    wx += n * (winW + u(8));
    const gap = u(between(50, 180));
    gaps.push({ x: wx + gap / 2, w: gap });
    wx += gap;
  }
  // The clock goes in the stretch closest to the middle, wide enough or not.
  const mid = (wallFrom + wallTo) / 2;
  const clockGap = gaps.reduce((best, gp) => (!best || Math.abs(gp.x - mid) < Math.abs(best.x - mid) ? gp : best), null);
  clocks.push({ x: clockGap ? clockGap.x : mid, y: top + Math.round(wallH * 0.45) });
  const bareGaps = [];
  for (const gp of gaps) {
    if (gp === clockGap || gp.x + gp.w / 2 > wallTo) continue;
    const piece = pickOne([PAINTING, look.board(), null, null, null]);
    if (!piece || piece.w * p + u(16) > gp.w) {
      bareGaps.push(gp);
      continue;
    }
    const pieceTop = piece === PAINTING ? wall - u(90) : wall - u(18) - piece.h * p;
    drawSprite(g, piece, gp.x - (piece.w * p) / 2, pieceTop, p);
  }
  const seasonSpot = bareGaps.filter((gp) => gp.w >= u(70)).sort((a, b) => b.w - a.w)[0] ?? null;
  seasonWall(g, env, { x0, x1, top, wall, door: sharedDoor === null ? null : { left: sharedDoor, top: wall + u(4) - DOOR.h * p }, spot: seasonSpot });
  // On the floor by the door, clear of the pumpkins or the tree.
  const spots = sharedDoor === null ? [] : [150, 215, 280, 345].flatMap((d) => [sharedDoor - u(d), sharedDoor + doorWidth(p) + u(d)]);
  const floorArea = { x0: x0 + u(40), x1: x1 - u(40), y0: wall + u(70), y1: floorBottom - u(8) };
  seasonFloor(env, (s) => {
    const left = spots.shift();
    return left === undefined ? null : { left, top: wall + u(44) - s.h * p };
  }, g, floorArea);
  seasonCritters(env, floorArea);
  wallSpiders(env, x0, x1, top, wall);

  // ---- Front walkway, framed by two tall plants.
  const entrance = look.tallPlant(); // the same model on both sides
  standing(entrance, x0 + u(16), floorBottom - u(4));
  standing(entrance, x1 - u(16) - entrance.w * p, floorBottom - u(4));
  // The cat's corner, by the plant on the right.
  let catRight = x1 - u(36) - entrance.w * p;
  const cat = catCorner(env, (s) => {
    catRight -= s.w * p + u(16);
    return { left: catRight + u(16), base: floorBottom - u(10) };
  });
  const fronts = clamp(Math.floor(cw / u(110)), 3, 12);
  for (let i = 0; i < fronts; i++) slot('front', cx0 + (cw * (i + 0.5)) / fronts, floorBottom - u(2));

  return { x0: x0 + u(8), x1: x1 - u(8), y0: wall + u(24), y1: floorBottom, stations, perches, door: sharedDoor === null ? null : { x: sharedDoor + doorWidth(p) / 2, y: wall + u(24) }, ...cat };
}

// ---- Rooms joined into one floor plan
const ROOM_DOOR = (u) => u(24); // from the room's left wall to its door
const WALL_TOP = '#7d6a56'; // the walls seen from above
const WALL_EDGE = '#4f4338';
const THRESHOLD = '#c9b48f';
const GLASS_PANE = '#d4e8f2';
const GLASS_FRAME = '#8d9aa1';
const HALL_THEME = { wall: '#ece6d8', wallLow: '#e2dac8', wallStyle: 'plain', base: '#d3cab6', floor: '#efe8da', line: '#e2d9c7', floorStyle: 'tiles' };

// A hallway under a short room: a low wall hung with a few pictures, tiles and
// a plant or two.
function paintHall(g, { x0, x1, top, bottom, door, glass }, seed, { p, u, world }) {
  const random = seeded(seed);
  const look = dressing(themesOf(world)[0], random);
  const theme = WORLD_LOOK[world]?.hall ?? HALL_THEME;
  const wallH = Math.min(u(60), Math.round((bottom - top) * 0.4));
  paintArea(g, x0, top, x1 - x0, bottom - top, wallH, u, theme);
  if (glass) {
    // A glass partition: panes between thin mullions, and a glass door.
    g.fillStyle = GLASS_PANE;
    g.fillRect(x0, top, x1 - x0, wallH);
    g.fillStyle = GLASS_FRAME;
    g.fillRect(x0, top + wallH - u(6), x1 - x0, u(6));
    for (let x = x0 + u(48); x < x1 - u(10); x += u(48)) g.fillRect(x, top, p, wallH - u(6));
    g.fillStyle = 'rgb(255 255 255 / 0.6)'; // reflections
    for (let x = x0 + u(14); x < x1 - u(30); x += u(96)) {
      g.fillRect(x, top + u(8), p, u(14));
      g.fillRect(x + 2 * p, top + u(4), p, u(10));
    }
    g.fillStyle = GLASS_FRAME;
    g.fillRect(door.x - p, top, door.w + 2 * p, wallH);
    g.fillStyle = '#c3dcea';
    g.fillRect(door.x + p, top + p, door.w - 2 * p, wallH - u(6) - p);
    g.fillStyle = WALL_EDGE;
    g.fillRect(door.x + door.w - 4 * p, top + Math.round(wallH * 0.45), 2 * p, p); // handle
  } else {
    // The doorway from the room above cuts through the low wall.
    g.fillStyle = theme.floor;
    g.fillRect(door.x, top, door.w, wallH);
    g.fillStyle = WALL_EDGE;
    g.fillRect(door.x - p, top, p, wallH);
    g.fillRect(door.x + door.w, top, p, wallH);
  }
  // A picture or two along the wall, clear of the doorway and of the plants at the ends.
  const spots = [];
  for (let x = x0 + u(90); x < x1 - u(110) && !glass; x += u(70)) {
    if (x + u(50) > door.x - u(20) && x < door.x + door.w + u(20)) continue;
    spots.push(x);
  }
  let hung = 0;
  const most = random() < 0.5 ? 1 : 2;
  for (const x of spots) {
    if (hung >= most || random() < 0.6) continue;
    hung++;
    const frame = FRAMES[Math.floor(random() * FRAMES.length)];
    const fh = frame.h * p;
    if (fh > wallH - u(8)) continue;
    drawSprite(g, frame, Math.round(x + u(random() * 16)), Math.round(top + (wallH - u(6) - fh) / 2), p);
  }
  // Plants against the low wall, cut at the wall above if they are too tall.
  g.save();
  g.beginPath();
  g.rect(x0, top, x1 - x0, bottom - top);
  g.clip();
  for (let k = random() < 0.5 ? 1 : 2; k > 0; k--) {
    const plant = look.plant();
    const left = k === 1 ? x0 + u(20) : x1 - u(20) - plant.w * p;
    drawSprite(g, plant, Math.round(left), Math.round(top + wallH + u(16) - plant.h * p), p);
  }
  g.restore();
}

function canvasFor(width, height) {
  const canvas = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.imageSmoothingEnabled = false;
  return { canvas, g };
}

// Rooms: one fixed-size room per session, laid out in a grid that grows
// downwards (the page scrolls). Shared: one office the size of the window.
export function buildOffice(width, viewHeight, names, { px = 5, layout = 'rooms', season = null, salt = '', world = 'ville' } = {}) {
  const k = px / 5;
  const u = (n) => Math.round(n * k);
  const props = [];
  const clocks = [];
  const skies = []; // window panes, repainted with the sky of the hour
  const lamps = [];
  const glows = []; // small lights redrawn over the night tint
  const plates = []; // room names, drawn over everything else
  const walls = []; // garlands, redrawn each frame over the window skies
  const tables = []; // meeting and café tables, for the season's food
  const workLights = []; // desk lamps, screens and reading lamps, lit by whoever works there
  const ghosts = []; // little ghosts a click frightens
  const env = { p: px, u, props, clocks, skies, lamps, glows, season, plates, salt, walls, tables, workLights, ghosts, world };
  // Seeds come from the session names; a salt gives the same names another layout.
  const seedOf = (i) => `${salt}${names[i] ?? ''}`;
  const zones = [];
  let height = viewHeight;
  let background;

  const wallT = Math.max(10, u(20));
  const wallTop = WORLD_LOOK[world]?.wallTop ?? WALL_TOP;
  const wallEdge = WORLD_LOOK[world]?.wallEdge ?? WALL_EDGE;
  let g = null;
  // Walls first, as one dark-edged mass around the rectangles; each room then paints its inside.
  const frame = (rects, grow, color) => {
    g.fillStyle = color;
    for (const { x0, x1, top, bottom } of rects) g.fillRect(x0 - grow, top - grow, x1 - x0 + 2 * grow, bottom - top + 2 * grow);
  };
  const walls3 = (rects) => {
    frame(rects, wallT + px, wallEdge);
    frame(rects, wallT, wallTop);
    frame(rects, px, wallEdge);
  };
  // A gap through a wall: the threshold, edged on the two sides you walk past.
  const opening = (x, y, w, h, across) => {
    g.fillStyle = THRESHOLD;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    g.fillStyle = wallEdge;
    if (across) {
      g.fillRect(Math.round(x - px), Math.round(y), px, Math.round(h));
      g.fillRect(Math.round(x + w), Math.round(y), px, Math.round(h));
    } else {
      g.fillRect(Math.round(x), Math.round(y - px), Math.round(w), px);
      g.fillRect(Math.round(x), Math.round(y + h), Math.round(w), px);
    }
  };
  // The ways out, which the outside leads on from: the entrance through the
  // bottom wall with a mat outside it, back doors through the top wall.
  const blocks = []; // the building, walls included
  const exits = [];
  const outline = ({ x0, x1, top, bottom }) => ({ x0: x0 - wallT - px, y0: top - wallT - px, x1: x1 + wallT + px, y1: bottom + wallT + px });
  const frontDoor = (x, w, bottom) => {
    opening(x, bottom, w, wallT + px, true);
    g.fillStyle = INK.H;
    g.fillRect(x + u(6), bottom + wallT + px + u(6), w - u(12), u(14));
    exits.push({ x, w, y: bottom + wallT + px, dir: 'down' });
  };
  const backDoor = (x, w, top) => {
    opening(x, top - wallT - px, w, wallT + px, true);
    exits.push({ x, w, y: top - wallT - px, dir: 'up' });
  };

  const bare = world === 'none';
  if (layout === 'shared' && bare) {
    // No outside: the office fills the window.
    ({ canvas: background, g } = canvasFor(width, height));
    const area = { x0: 0, x1: width, top: 0, bottom: height, name: '', seed: `${salt}shared`, maxPerRow: 8, maxRows: 4, catHome: true };
    zones.push(width >= u(1300) && height >= u(700) ? furnishShared(g, area, env) : furnish(g, area, env));
  } else if (layout === 'shared') {
    // One office in the middle of its grounds.
    ({ canvas: background, g } = canvasFor(width, height));
    const side = world === 'espace' ? u(130) : u(48); // the ship needs room for its nose and engines
    const area = { x0: side + wallT, x1: width - side - wallT, top: u(100) + wallT, bottom: height - u(170) - wallT, name: '', seed: `${salt}shared`, maxPerRow: 8, maxRows: 4, catHome: true };
    walls3([area]);
    // The designed plan needs room for its three zones; narrow windows keep the generic one.
    zones.push(area.x1 - area.x0 >= u(1300) && area.bottom - area.top >= u(700) ? furnishShared(g, area, env) : furnish(g, area, env));
    blocks.push(outline(area));
    const gateW = u(70);
    frontDoor(Math.round((area.x0 + area.x1 - gateW) / 2), gateW, area.bottom);
    const { door } = zones[0];
    if (door) backDoor(Math.round(door.x - doorWidth(px) / 2 + u(4)), doorWidth(px) - u(8), area.top);
  } else {
    // The rooms share their walls, like the plan of a flat. Widths and heights
    // vary a little; under a room shorter than its row, a hallway fills the
    // gap. Back doors open onto the room or hallway above, doorways join the
    // neighbours, and the building's entrance is at the bottom. Purely for the
    // look: Clawds stay home.
    const margin = u(32);
    const roomMax = Math.min(u(760), width - 2 * wallT - margin);
    const n = Math.max(1, names.length);
    const cols = Math.max(1, Math.floor((width - margin - wallT) / (roomMax + wallT)));
    const rows = Math.ceil(n / cols);
    const vary = (i, key, low) => low + (1 - low) * seeded(`${seedOf(i)}#${key}`)();
    const widths = Array.from({ length: n }, (_, i) => Math.round(roomMax * vary(i, 'w', 0.84)));
    const tall = u(800);
    const inRow = (r) => Array.from({ length: Math.min(cols, n - r * cols) }, (_, k) => r * cols + k);
    // Each row slides a little sideways, so the left and right sides are ragged too.
    const shift = Array.from({ length: rows }, (_, r) => (rows > 1 ? Math.round(u(70) * vary(r * cols, 'shift', 0)) : 0));
    const rowW = (r) => inRow(r).reduce((sum, i) => sum + widths[i] + wallT, wallT);
    const planW = Math.max(...Array.from({ length: rows }, (_, r) => shift[r] + rowW(r)));
    const left0 = Math.round((width - planW) / 2) + wallT;
    const topExtra = u(60); // the top row's rooms start a little lower or higher
    const cells = []; // rooms, then the hallways under the short ones
    const rooms = [];
    let rowTop = (bare ? margin : u(120)) + wallT; // a strip of outside behind the building
    for (let r = 0; r < rows; r++) {
      const last = r === rows - 1;
      // Above the last row, about half the rooms (at least one) give up their
      // bottom to a hallway; the last row keeps a ragged edge instead.
      const pick = inRow(r).map((i) => vary(i, 'hall', 0));
      const hallFor = (k) => !last && (pick[k] < 0.5 || pick[k] === Math.min(...pick));
      const rowH = tall + (r === 0 ? topExtra : 0);
      let x0 = left0 + shift[r];
      inRow(r).forEach((i, k) => {
        const hallH = Math.round(u(120) + u(50) * vary(i, 'hall-h', 0));
        const top = rowTop + (r === 0 ? Math.round(topExtra * vary(i, 'top', 0)) : 0);
        const bottom = last ? top + Math.round(tall * vary(i, 'h', 0.85)) : hallFor(k) ? rowTop + rowH - hallH - wallT : rowTop + rowH;
        const room = { x0, x1: x0 + widths[i], top, bottom, r, c: k, i };
        if (hallFor(k)) {
          // Where the hallway opens onto the room above, chosen now so its
          // pictures keep clear of it.
          // Sometimes a glass partition with a glass door instead of a wall.
          const glass = vary(i, 'glass', 0) < 0.35;
          const w = glass ? u(56) : Math.round(u(60) + u(90) * vary(i, 'hall-door-w', 0));
          const door = { x: Math.round(x0 + u(140) + vary(i, 'hall-door', 0) * (widths[i] - u(220) - w)), w };
          cells.push({ x0, x1: room.x1, top: bottom + wallT, bottom: rowTop + rowH, r, c: k, hall: true, i, door, glass });
        }
        rooms.push(room);
        x0 = room.x1 + wallT;
      });
      rowTop += rowH + wallT;
    }
    cells.unshift(...rooms);
    // A hallway must serve at least two rooms: the one above, plus a room whose
    // back door opens into it or a neighbour beside it. Otherwise the room above
    // takes the space back. Dropping one can strand another, hence the loop.
    // The stretch of a shared side wall where a doorway can go (clear of the
    // back walls, where the furniture stands), or null if it is too short.
    const sideSpan = (a, b) => {
      const low = Math.max(a.hall ? a.top + u(30) : a.top + u(170), b.hall ? b.top + u(30) : b.top + u(170));
      const high = Math.min(a.bottom, b.bottom) - u(30);
      return high - low >= u(50) ? { low, high } : null;
    };
    const touches = (a, b) => (a.x0 === b.x1 + wallT || b.x0 === a.x1 + wallT) && sideSpan(a, b) !== null;
    for (let dropped = true; dropped; ) {
      dropped = false;
      for (const hall of cells.filter((cell) => cell.hall)) {
        const below = rooms.filter((room) => room.top === hall.bottom + wallT &&
          hall.x0 <= room.x0 + ROOM_DOOR(u) && room.x0 + ROOM_DOOR(u) + doorWidth(px) <= hall.x1);
        const beside = cells.filter((cell) => cell !== hall && touches(cell, hall));
        if (1 + below.length + beside.length >= 2) continue;
        rooms.find((room) => room.i === hall.i).bottom = hall.bottom;
        cells.splice(cells.indexOf(hall), 1);
        dropped = true;
      }
    }
    const planBottom = Math.max(...cells.map((cell) => cell.bottom));
    height = Math.max(viewHeight, planBottom + wallT + (bare ? u(64) : u(230))); // and a wider one in front
    ({ canvas: background, g } = canvasFor(width, height));
    walls3(cells);
    blocks.push(...cells.map(outline));
    for (const room of rooms) {
      const { x0, x1, top, bottom, i } = room;
      zones[i] = furnish(g, { x0, x1, top, bottom, name: names[i] ?? '', seed: `${seedOf(i)}#${i}`, maxPerRow: 3, maxRows: 2, catHome: i === 0 }, env);
    }
    for (const hall of cells.filter((cell) => cell.hall)) paintHall(g, hall, `${seedOf(hall.i)}#hall`, env);

    const cellAbove = (x, w, top) => cells.find((cell) => cell.bottom + wallT === top && cell.x0 <= x && x + w <= cell.x1);
    const rightOf = (cell) => cells.filter((other) => other.x0 === cell.x1 + wallT && sideSpan(cell, other));
    for (const room of rooms) {
      // The back door, when something lies behind it.
      const doorX = room.x0 + ROOM_DOOR(u) + u(4);
      const doorW = doorWidth(px) - u(8);
      if (cellAbove(doorX, doorW, room.top)) opening(doorX, room.top - wallT - px, doorW, wallT + px, true);
      else if (room.r === 0 && !bare) backDoor(doorX, doorW, room.top);
    }
    for (const cell of cells) {
      const random = seeded(`${seedOf(cell.i)}#${cell.hall ? 'hall' : 'room'}-side`);
      // A doorway to every neighbour on the right: a room and the hallway
      // under it each get one.
      for (const next of rightOf(cell)) {
        const { low, high } = sideSpan(cell, next);
        const h = Math.min(Math.round(u(50) + u(110) * random()), high - low);
        opening(cell.x1, low + random() * (high - low - h), next.x0 - cell.x1, h, false);
      }
      // A hallway opens onto the room above it, or shows it through glass.
      if (cell.hall && cell.glass) {
        g.fillStyle = GLASS_FRAME;
        g.fillRect(cell.x0, cell.top - wallT, cell.x1 - cell.x0, wallT);
        g.fillStyle = GLASS_PANE;
        g.fillRect(cell.x0, cell.top - wallT + px, cell.x1 - cell.x0, wallT - 2 * px);
      } else if (cell.hall) opening(cell.door.x, cell.top - wallT, cell.door.w, wallT, true);
    }
    // The way in: a gap in the bottom wall of the first room of the last row.
    const hallway = rooms.find((room) => room.r === rows - 1 && room.c === 0);
    const gateW = u(70);
    frontDoor(Math.round(hallway.x0 + (hallway.x1 - hallway.x0) * 0.36), gateW, hallway.bottom);
  }

  // The outside, painted apart and slipped under the building.
  // Nothing to do when the office fills the window.
  if (blocks.length) {
    const outside = canvasFor(width, height);
    paintOutside(outside.g, env, { width, height, blocks, exits, random: seeded(`${salt}${world}#outside#${names.join('|')}`) });
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-over';
    g.drawImage(outside.canvas, 0, 0);
    g.restore();
  }

  seasonTables(env);
  // Everything a click switches on and off.
  const switches = () => [...lamps, ...glows, ...workLights].filter((item) => item.box);
  return {
    background,
    height,
    zones,
    shared: layout === 'shared',
    props,
    overlay(ctx, date, weather = 'clear') {
      const light = daylight(date);
      if (light.night || light.dusk || light.dawn || weather !== 'clear') {
        skies.forEach((w, i) => drawSky(ctx, w, i, light, px, weather, date.getTime()));
      }
      const now = performance.now();
      for (const draw of walls) draw(ctx, now, light);
      for (const clock of clocks) drawClock(ctx, clock, date, u);
    },
    labels(ctx) {
      ctx.save();
      for (const plate of plates) paintNameplate(ctx, plate);
      ctx.restore();
    },
    // Drawn over everything: the evening dims the office, lamps light up around
    // them. Returns how dark it is, so labels can switch to a light ink.
    workLights,
    ghosts,
    toggleAt: (x, y) => toggleAt(switches(), x, y),
    hitSwitch: (x, y) => Boolean(switchAt(switches(), x, y)),
    shade(ctx, date, width, h) {
      const { night, dusk, dawn } = daylight(date);
      if (dusk) {
        ctx.fillStyle = `rgb(242 140 60 / ${0.08 * dusk})`;
        ctx.fillRect(0, 0, width, h);
      }
      if (dawn) {
        ctx.fillStyle = `rgb(255 150 140 / ${0.14 * dawn})`;
        ctx.fillRect(0, 0, width, h);
      }
      if (night) {
        // Multiplied rather than painted over, so colours darken without going grey.
        const tint = [255, 255, 255].map((v, i) => Math.round(v + ([118, 128, 186][i] - v) * night));
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = `rgb(${tint.join(' ')})`;
        ctx.fillRect(0, 0, width, h);
        ctx.restore();
      }
      for (const lamp of lamps) {
        const level = lightLevel(lamp, night > 0, night);
        if (!level) continue;
        const { x, y } = lamp;
        const r = u(150);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `rgb(255 214 120 / ${0.42 * level})`);
        glow.addColorStop(1, 'rgb(255 214 120 / 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      // Fireworks or a bonfire in the windows, and pumpkin faces and fairy
      // lights, shine through the dark.
      const now = performance.now();
      const extra = skyEvent(season);
      if (night && extra) {
        const light = daylight(date);
        skies.forEach((w, i) => extra(ctx, w, i, light, now, px));
      }
      for (const g of glows) {
        const level = lightLevel(g, g.isLit ? g.isLit() : night > 0, night);
        if (!level) continue;
        // A candle or a fire breathes: the halo swells and fades, the carved
        // face dims to orange when the flame ducks.
        const f = g.flame ? flicker(now, g.x * 7 + g.y * 13) : 1;
        const r = u(g.r * 5) * (g.flame ? 0.8 + 0.2 * f : 1);
        const halo = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, r);
        halo.addColorStop(0, `rgb(255 196 90 / ${Math.min(0.5, 0.38 * level * f)})`);
        halo.addColorStop(1, 'rgb(255 196 90 / 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(g.x - r, g.y - r, 2 * r, 2 * r);
        if (g.draw) g.draw(ctx, now);
        else for (const [x, y, c] of g.cells) {
          ctx.fillStyle = g.flame && f < 0.7 ? INK.o : INK[c];
          ctx.fillRect(Math.round(g.left) + x * g.p, Math.round(g.top) + y * g.p, g.p, g.p);
        }
      }
      return night;
    },
  };
}

// How dark it is, from the real sunrise and sunset of the day: night is 0 by
// day and 1 at night, ramping from an hour before sunset to an hour and a half
// after, and from an hour and a half before sunrise to an hour after, so both
// are half lit; dusk peaks at sunset, dawn at sunrise.
export function daylight(date) {
  const h = date.getHours() + date.getMinutes() / 60;
  const { sunrise, sunset } = sunTimes(date);
  const ramp = (from, to) => Math.min(1, Math.max(0, (h - from) / (to - from)));
  const night = h >= sunset - 1 ? ramp(sunset - 1, sunset + 1.5) : 1 - ramp(sunrise - 1.5, sunrise + 1);
  const peak = (at, width) => Math.max(0, 1 - Math.abs(h - at) / width);
  return { night, dusk: peak(sunset, 1.5), dawn: peak(sunrise, 1.2) };
}

const DAY_SKY = [191, 224, 255];
const DUSK_SKY = [244, 170, 120];
const DAWN_SKY = [250, 196, 186]; // pinker and paler than the evening
const NIGHT_SKY = [31, 42, 77];

// Paints the glass of a window with the sky of the hour, stars at night.
// How overcast each weather makes the sky, and the grey it turns to.
const OVERCAST = { clear: 0, cloudy: 0.45, fog: 0.75, rain: 0.6, snow: 0.55, storm: 0.75 };
const OVERCAST_GREY = { fog: [214, 218, 222], storm: [112, 120, 134] };

function drawSky(ctx, { left, top, model }, index, { night, dusk, dawn }, p, weather, ms) {
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const cell = (x, y) => ctx.fillRect(left + x * p, top + y * p, p, p);
  // The sky turns dark later than the room, so sunset stays orange.
  const darkness = Math.max(0, (night - 0.3) / 0.7);
  const grey = mix(OVERCAST_GREY[weather] ?? [178, 186, 196], NIGHT_SKY, darkness * 0.8);
  const [r, g, b] = mix(mix(mix(mix(DAY_SKY, DUSK_SKY, dusk), DAWN_SKY, dawn), NIGHT_SKY, darkness), grey, OVERCAST[weather]);
  // A storm flashes now and then.
  const flash = weather === 'storm' && ms % 7000 < 140;
  ctx.fillStyle = flash ? '#f4f7ff' : `rgb(${r} ${g} ${b})`;
  for (const [x, y] of model.glass) cell(x, y);
  if (flash) return;

  // Clouds drift across, a little lighter than the overcast sky.
  if (weather === 'cloudy') {
    const drift = Math.floor(ms / 1500);
    ctx.fillStyle = darkness > 0.5 ? 'rgb(96 104 122)' : 'rgb(236 240 244)';
    for (const [x, y] of model.glass) {
      const u = (x + drift + index * 9) % 18;
      if (y <= 4 && u < 7 && !(y === 1 && (u === 0 || u === 6)) && !(y === 4 && u > 4)) cell(x, y);
    }
  }
  if (weather === 'rain' || weather === 'storm') {
    const t = Math.floor(ms / 80);
    ctx.fillStyle = darkness > 0.5 ? 'rgb(150 170 200)' : 'rgb(232 240 250)';
    for (const [x, y] of model.glass) {
      if ((x + index) % 3) continue;
      const k = (((y - t + x * 7) % 8) + 8) % 8;
      if (k < 2) cell(x, y);
    }
  }
  if (weather === 'snow') {
    const t = Math.floor(ms / 300);
    ctx.fillStyle = '#ffffff';
    for (const [x, y] of model.glass) {
      const row = y - t;
      const sway = Math.floor(row / 4) % 2;
      if ((((row + x * 5) % 7) + 7) % 7 === 0 && (x + sway + index) % 3 === 0) cell(x, y);
    }
  }
  if (night < 0.6 || weather !== 'clear') return;
  ctx.fillStyle = '#fff6d6';
  for (let k = 0; k < 3; k++) {
    // The same few stars in each window every night.
    const [x, y] = model.glass[(index * 7 + k * 13 * 11) % model.glass.length];
    ctx.fillRect(left + x * p, top + y * p, p, p);
  }
}

function drawClock(ctx, { x, y }, date, u) {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#3d3929';
  ctx.lineWidth = Math.max(2, u(3));
  ctx.beginPath();
  ctx.arc(x, y, u(20), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const hand = (turns, length, width) => {
    const a = turns * Math.PI * 2 - Math.PI / 2;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    ctx.stroke();
  };
  const seconds = date.getSeconds();
  const minutes = date.getMinutes() + seconds / 60;
  hand(((date.getHours() % 12) + minutes / 60) / 12, u(10), Math.max(2, u(3)));
  hand(minutes / 60, u(15), Math.max(1, u(2)));
  ctx.strokeStyle = INK.R; // second hand, ticking once a second
  hand(seconds / 60, u(17), 1);
  ctx.fillStyle = INK.R;
  ctx.fillRect(x - 1, y - 1, 2, 2);
}

// Furniture the building site decor (site.js) puts in the rooms it builds.
export const SITE_KIT = { DESK, DESK_SURFACE, SHELF, BOARD, PLANT, CABINET, COOLER, PAINTING, seeded };
