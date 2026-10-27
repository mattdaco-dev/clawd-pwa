// Building site decor: on waste ground, every session builds its own room after
// the structure of its launch directory. The room goes up one step at a time:
// setting out, the back wall course by course, the side and front walls, the
// openings, the floor, then a piece of furniture per folder. How many steps a
// session did comes from the server (kept per directory, so a reload resumes);
// the demo makes them up as time goes by.
import { drawSprite } from './pixels.js';
import { SITE_KIT } from './office.js';
import { BLUE, BRICK, DARK_METAL, GLASS, GOLD, GREEN, METAL, PINK, RED, STONE, WHITE, WOOD, YELLOW } from './gba-palette.js';
import { outlined } from './seasons.js';

const { DESK, DESK_SURFACE, SHELF, BOARD, PLANT, CABINET, COOLER, PAINTING, seeded } = SITE_KIT;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

// Sizes in sprite pixels.
const WALL = 22; // back wall height
const COURSE = 2; // a course of bricks
const BRICK_W = 4;
const SIDE = 3; // walls seen from above
const SEGMENTS = 6; // steps per side wall and for the front wall
// The floor goes down patch by patch, from the back wall to the front, in a snake.
const FLOOR_COLS = 4;
const FLOOR_ROWS = 4;
const DOOR_W = 14;
const WINDOW = { w: 14, h: 9, top: 5 };
// The demo's steps: about 0.9 s each, with the same rushes and breaks as the real sites.
function demoPauses(random) {
  return Array.from({ length: 200 }, () => {
    const r = random();
    return r < 0.25 ? 250 + random() * 200 : r < 0.85 ? 600 + random() * 700 : 2000 + random() * 1500;
  });
}

// Colours, in the GBA style of gba-palette.js.
const GROUND = '#d6c49b';
const GROUND_DOTS = ['#c3ae82', '#e2d4b0', '#b9a378'];
const MORTAR = '#e6dcc6';
const PEBBLE = { light: '#efe4c6', mid: '#c4b088', dark: '#a48c62' };
const CHALK = 'rgb(255 255 255 / 0.8)';
const CARDBOARD = { hi: '#f4dca8', light: '#e0b878', mid: '#c8965a', dark: '#a07040', deep: '#7a5030', line: '#3e2814' };
const TAPE = '#efe2bc';

// The floor follows the language most files are written in. Each has its
// base tones and a light `hi` and dark `lo` for edges and texture.
const FLOORS = {
  js: { style: 'planks', base: '#d9b27c', line: '#bf955f', hi: '#e8c896', lo: '#a07a48' },
  py: { style: 'checker', base: '#e8eef3', alt: '#c9d8e5', hi: '#f8fbfd', lo: '#aabccc' },
  metal: { style: 'plate', base: '#b7bdc3', line: '#98a0a7', hi: '#e0e4e8', lo: '#7e868e' },
  jvm: { style: 'checker', base: '#d58a63', alt: '#c4764f', hi: '#e8a682', lo: '#a85e3c' },
  ruby: { style: 'checker', base: '#e3b7b7', alt: '#cf9c9c', hi: '#f2d0d0', lo: '#b48080' },
  php: { style: 'planks', base: '#b9a0cf', line: '#a088b8', hi: '#ccb8de', lo: '#86709e' },
  swift: { style: 'checker', base: '#f1c9a5', alt: '#e3b088', hi: '#fbdcc0', lo: '#c8946c' },
  other: { style: 'carpet', base: '#8fa3b8', line: '#7f93a8', hi: '#a4b6c8', lo: '#6c7f94' },
};

const tones = (r) => ({ h: r.hi, l: r.light, m: r.mid, d: r.dark, e: r.deep });

// Lab bench for the tests: flasks and a microscope.
const BENCH = outlined([
  '..c.....c.....c.....',
  '..g....wgg....g...kk',
  '.wgg...wbg...wrg..kh',
  '.gpg...gBg...gRg.kk.',
  '.gPg...ggg...gRg.kkk',
  'hllllllllllllllllllm',
  'mmmmmmmmmmmmmmmmmmmd',
  '.d................d.',
  '.d................d.',
  '.e................e.',
], {
  ...tones(WOOD), c: WOOD.light, g: GLASS.mid, w: GLASS.hi, p: GREEN.light, P: GREEN.mid,
  b: BLUE.light, B: BLUE.mid, r: PINK.mid, R: RED.mid, k: DARK_METAL.mid,
}, '#2a2018');
const TOOLBOX = outlined([
  '...kkkk...',
  '...k..k...',
  'hllllllllm',
  'deeeyYeeee',
  'lmmmmmmmmd',
  'mmdddddddd',
], { ...tones(RED), k: DARK_METAL.mid, y: GOLD.light, Y: GOLD.dark }, RED.line);
// The CI: a conveyor belt with parcels, and its traffic light.
const CONVEYOR = outlined([
  '...................kkk',
  '...................krk',
  '...................kyk',
  '.....hlm...........kgk',
  '.hlm.lYd...hlm.....kkk',
  '.lYd.mdd...lYd......s.',
  'aaaaaaaaaaaaaaaaaaa.s.',
  'wbwbwbwbwbwbwbwbwbw.s.',
  'ddddddddddddddddddd.s.',
  '.s...............s..s.',
  '.s...............s.sss',
], {
  h: CARDBOARD.hi, l: CARDBOARD.light, m: CARDBOARD.mid, d: CARDBOARD.dark, Y: TAPE,
  a: DARK_METAL.hi, w: METAL.mid, b: DARK_METAL.dark, k: DARK_METAL.deep, s: METAL.dark,
  r: RED.light, y: YELLOW.light, g: GREEN.light,
}, '#1e2028');
// A shipping container: corrugated sides, a label plate.
const CONTAINER_INK = { h: '#9ab4e0', l: '#6a8cc8', m: '#4a6aa8', d: '#34508a', e: '#22366a', w: WHITE.light, k: DARK_METAL.mid };
const CONTAINER = outlined([
  'hlllllllllllllllllld',
  ...Array.from({ length: 7 }, (_, y) => Array.from({ length: 20 }, (_, x) => {
    if (x === 0) return 'l';
    if (x === 19) return 'e';
    if (x >= 11 && x <= 17 && y >= 2 && y <= 4) return y === 3 && x > 11 && x < 17 ? 'k' : 'w';
    return 'lmd'[x % 3];
  }).join('')),
  'eeeeeeeeeeeeeeeeeeee',
  '.k................k.',
], CONTAINER_INK, '#0c1428');
// The project manifest: an electrical panel on the wall.
const PANEL = outlined([
  'hllllllm',
  'lbbbbbbd',
  'lbkbkbkd',
  'lbbbYbbd',
  'lbbYYbbd',
  'lbbbYbbd',
  'lbkbkbkd',
  'mddddddd',
], { h: METAL.hi, l: METAL.light, m: METAL.mid, d: METAL.dark, b: METAL.mid, k: DARK_METAL.dark, Y: GOLD.light }, METAL.line);
// The dependencies: a stack of cartons in a corner.
const CARTONS = outlined([
  '...hlllllm....',
  '...lmmYmmd....',
  '...lmmYmmd....',
  '...ddddddd....',
  'hllllllllllllm',
  'lmmYmmmmmmYmmd',
  'lmmYmmmmmmYmmd',
  'lmmYmmmmmmYmmd',
  'deeeeeeeeeeeee',
], { ...tones(CARDBOARD), Y: TAPE }, CARDBOARD.line);
// Any other folder: a crate.
const CRATE = outlined([
  'hllllllllm',
  'lemmmmmmed',
  'lmemmmmemd',
  'lmmemmemmd',
  'lmmmeemmmd',
  'lmmemmemmd',
  'lmemmmmemd',
  'mddddddddd',
], tones(WOOD), WOOD.line);
// The bricks still to lay, on a pallet, and the thermos for the break.
const PILE = outlined([
  '....lllhlllh......',
  '....mmmdmmmd......',
  '..lllhlllhlllh....',
  '..mmmdmmmdmmmd..cC',
  'lllhlllhlllhlllhrR',
  'mmmdmmmdmmmdmmmdwW',
  'PPPPPPPPPPPPPPPprR',
  'p..p...pp...p..prR',
], {
  l: BRICK.light, h: BRICK.hi, m: BRICK.mid, d: BRICK.dark, P: WOOD.light, p: WOOD.dark,
  r: RED.light, R: RED.dark, c: METAL.light, C: METAL.dark, w: METAL.light, W: METAL.mid,
}, '#2a1810');

// Where each item goes: painted on the back wall, standing against it, or on the floor.
const ITEMS = {
  desk: { s: DESK, place: 'floor', station: 'desk' },
  bench: { s: BENCH, place: 'floor' },
  shelf: { s: SHELF, place: 'back', station: 'shelf' },
  painting: { s: PAINTING, place: 'wall' },
  toolbox: { s: TOOLBOX, place: 'floor' },
  conveyor: { s: CONVEYOR, place: 'floor' },
  container: { s: CONTAINER, place: 'floor' },
  panel: { s: PANEL, place: 'wall' },
  cartons: { s: CARTONS, place: 'back' },
  archive: { s: CABINET, place: 'back' },
  crate: { s: CRATE, place: 'floor' },
  plant: { s: PLANT, place: 'back' },
  cooler: { s: COOLER, place: 'back', station: 'coffee' },
  board: { s: BOARD, place: 'wall', station: 'board' },
};

const FOLDERS = [
  [/^(src|source|lib|libs|app|apps|packages|cmd|internal|pkg|server|client|core|components|pages|routes|api|services|modules|crates)$/i, 'desk'],
  [/^(tests?|specs?|__tests__|e2e|cypress|testing)$/i, 'bench'],
  [/^(docs?|documentation|wiki|guides?)$/i, 'shelf'],
  [/^(public|static|assets|images?|img|media|res|resources|icons|fonts)$/i, 'painting'],
  [/^(scripts?|bin|tools|hack|tasks)$/i, 'toolbox'],
  [/^\.(github|gitlab)$/i, 'conveyor'],
];
const MANIFESTS = /^(package\.json|pyproject\.toml|setup\.py|cargo\.toml|go\.mod|pom\.xml|build\.gradle(\.kts)?|gemfile|composer\.json|package\.swift)$/i;

// The furniture a directory calls for, in building order: its folders, biggest
// first, then what its top-level files and heavy folders say, then the basics.
function itemsOf(plan, random) {
  const items = [];
  const add = (kind, name) => items.push({ kind, name, ...ITEMS[kind] });
  const dirs = plan?.dirs ?? [];
  const top = plan?.top ?? [];
  for (const d of dirs) {
    const kind = FOLDERS.find(([re]) => re.test(d.name))?.[1] ?? (random() < 0.5 ? 'crate' : 'plant');
    const n = kind === 'desk' ? clamp(Math.ceil(d.files / 30), 1, 3) : 1;
    for (let i = 0; i < n; i++) add(kind, d.name);
  }
  if (!items.some((it) => it.kind === 'shelf') && top.some((f) => /^readme/i.test(f))) add('shelf', 'README');
  if (top.some((f) => /^(dockerfile|docker-compose|compose)/i.test(f))) add('container', 'Dockerfile');
  const manifest = top.find((f) => MANIFESTS.test(f));
  if (manifest) add('panel', manifest);
  if ((plan?.heavy ?? []).some((h) => /^(node_modules|vendor|\.?venv)$/.test(h))) add('cartons', 'dependencies');
  if ((plan?.heavy ?? []).includes('.git')) add('archive', '.git');
  add('cooler', 'coffee');
  add('board', 'plan');
  for (const it of items.slice(-2)) it.basic = true;
  return items;
}

// A made-up directory for the demo, the same for a given name.
function demoPlan(name, random) {
  const pool = ['src', 'tests', 'docs', 'public', 'scripts', '.github', 'config', 'data', 'lib', 'examples'];
  const dirs = pool.filter(() => random() < 0.55).map((n) => ({ name: n, files: Math.floor(5 + random() * 80) }));
  const files = dirs.reduce((s, d) => s + d.files, 0);
  const langs = Object.keys(FLOORS);
  return { files, lang: langs[Math.floor(random() * langs.length)], dirs, heavy: ['.git', 'node_modules'], top: ['README.md', 'package.json', name.length % 2 ? 'Dockerfile' : 'LICENSE'] };
}

// One plot: the room's footprint, its plan of steps and where everything goes.
function plotRoom(i, { colW, height, p, name, plan, random }) {
  const plotX = i * colW;
  const labelSpace = Math.max(20, Math.round(p * 5.6));
  const headRoom = 18 * p + 22; // hats, flags and the name plate over the wall
  const avail = height - labelSpace - headRoom - 6;
  const size = clamp(Math.log10((plan?.files ?? 10) + 1) / 3, 0, 1);
  const roomW = Math.round(clamp(colW * (0.55 + 0.4 * size), Math.min(colW - 16, 80 * p), colW - 16));
  const roomH = Math.round(clamp(avail * (0.6 + 0.4 * size), Math.min(avail, 64 * p), avail));
  const left = Math.round(plotX + (colW - roomW) / 2);
  const right = left + roomW;
  const bottom = height - labelSpace - 4;
  const top = bottom - roomH;
  const wallBase = top + WALL * p;
  const ix0 = left + SIDE * p;
  const ix1 = right - SIDE * p;
  const iy1 = bottom - SIDE * p;
  const doorCx = Math.round(left + roomW * (0.35 + random() * 0.3));
  const door = { x0: doorCx - (DOOR_W * p) / 2, x1: doorCx + (DOOR_W * p) / 2 };
  const floor = FLOORS[plan?.lang] ?? FLOORS.other;
  const room = { name, left, right, top, bottom, wallBase, ix0, ix1, iy1, door, floor, p, n: 0, puffs: [] };

  // Along the back: windows first, then wall and standing items in free spans.
  const spans = [];
  const freeAt = (x, w) => spans.every((s) => x + w <= s.x0 || s.x1 <= x);
  const take = (w) => {
    for (let x = ix0 + 3 * p; x + w <= ix1 - 3 * p; x += p) {
      if (freeAt(x - 2 * p, w + 4 * p)) {
        spans.push({ x0: x, x1: x + w });
        return x;
      }
    }
    return null;
  };
  const windows = (roomW >= 120 * p ? [0.28, 0.72] : [0.5]).map((f) => {
    const x = Math.round(left + roomW * f - (WINDOW.w * p) / 2);
    spans.push({ x0: x, x1: x + WINDOW.w * p });
    return { x, y: top + WINDOW.top * p };
  });
  room.windows = windows;

  // On the floor: rows of items, each row leaving room behind it for a Clawd.
  const pileTop = iy1 - PILE.h * p - 4 * p;
  let rowTop = wallBase + 16 * p;
  let rowH = 0;
  let cursor = ix0 + 6 * p;
  const placeFloor = (s) => {
    const w = s.w * p;
    const h = s.h * p;
    if (cursor + w > ix1 - 6 * p) {
      rowTop += rowH + 18 * p;
      rowH = 0;
      cursor = ix0 + 6 * p;
    }
    // The front row keeps clear of the brick pile, on the left by the front wall.
    const limit = rowTop + h > pileTop ? null : true;
    if (!limit || cursor + w > ix1 - 6 * p) return null;
    const at = { left: cursor, top: rowTop };
    cursor += w + 8 * p;
    rowH = Math.max(rowH, h);
    return at;
  };

  // The whiteboard and the coffee are placed first, so they always fit, but built last.
  const wanted = itemsOf(plan, random);
  const order = [...wanted.filter((it) => it.basic), ...wanted.filter((it) => !it.basic)];
  for (const item of order) {
    const { s } = item;
    if (item.place === 'floor') item.at = placeFloor(s);
    else {
      const x = take(s.w * p);
      if (x !== null) item.at = item.place === 'wall' ? { left: x, top: top + 4 * p } : { left: x, top: wallBase + 2 * p - s.h * p };
    }
  }
  const items = wanted.filter((it) => it.at).map(({ at, ...it }) => ({ ...it, ...at, base: at.top + it.s.h * p }));
  room.items = items;
  room.pile = { left: ix0 + 2 * p, top: iy1 - 2 * p - PILE.h * p };

  // The steps, in order, with where the main Clawd stands for each and what it does.
  const steps = [];
  const inside = (x, y) => ({ x: clamp(x, ix0 + 12 * p, ix1 - 12 * p), y: clamp(y, wallBase + 6 * p, iy1 - 3 * p) });
  const corners = [inside(ix0, wallBase), inside(ix1, wallBase), inside(ix1, iy1), inside(ix0, iy1)];
  for (let k = 0; k < 2; k++) steps.push({ kind: 'trace', k, anim: 'hammer', spot: corners[k * 2] });
  const courses = WALL / COURSE;
  for (let k = 0; k < courses; k++) steps.push({ kind: 'back', k, anim: 'trowel', spot: inside(left + roomW * (0.2 + 0.3 * (k % 3)), wallBase) });
  for (const side of ['left', 'right']) {
    for (let k = 0; k < SEGMENTS; k++) {
      const y = wallBase + ((iy1 - wallBase) * (k + 0.5)) / SEGMENTS;
      steps.push({ kind: side, k, anim: 'trowel', spot: inside(side === 'left' ? ix0 : ix1, y) });
    }
  }
  for (let k = 0; k < SEGMENTS; k++) {
    const leftSide = k % 2 === 0;
    const j = Math.floor(k / 2);
    const x = leftSide ? left + ((door.x0 - left) * (j + 0.5)) / 3 : right - ((right - door.x1) * (j + 0.5)) / 3;
    steps.push({ kind: 'front', k, anim: 'trowel', spot: inside(x, iy1) });
  }
  steps.push({ kind: 'door', anim: 'hammer', spot: inside(doorCx, iy1) });
  windows.forEach((w, k) => steps.push({ kind: 'window', k, anim: 'hammer', spot: inside(w.x + (WINDOW.w * p) / 2, wallBase) }));
  room.patches = [];
  for (let r = 0; r < FLOOR_ROWS; r++) {
    for (let c = 0; c < FLOOR_COLS; c++) {
      const col = r % 2 ? FLOOR_COLS - 1 - c : c;
      const x0 = Math.round(ix0 + ((ix1 - ix0) * col) / FLOOR_COLS);
      const x1 = Math.round(ix0 + ((ix1 - ix0) * (col + 1)) / FLOOR_COLS);
      const y0 = Math.round(wallBase + ((iy1 - wallBase) * r) / FLOOR_ROWS);
      const y1 = Math.round(wallBase + ((iy1 - wallBase) * (r + 1)) / FLOOR_ROWS);
      room.patches.push({ x0, x1, y0, y1 });
      // A shovel for the screed or a hammer for the boards, at random.
      steps.push({ kind: 'floor', anim: random() < 0.5 ? 'shovel' : 'hammer', spot: inside((x0 + x1) / 2, (y0 + y1) / 2 + 4 * p) });
    }
  }
  items.forEach((it, k) => {
    const below = it.place === 'floor' ? it.base + 4 * p : wallBase + 6 * p;
    steps.push({ kind: 'item', k, anim: 'hammer', spot: inside(it.left + (it.s.w * p) / 2, below) });
  });
  room.steps = steps;
  room.done = (kind) => steps.slice(0, room.n).filter((s) => s.kind === kind).length;
  return room;
}

// Walls, floor and what is painted on the wall, for the steps done so far.
function paintRoom(g, room) {
  const { left, right, top, bottom, wallBase, ix0, ix1, iy1, door, p, floor } = room;
  const roomW = right - left;
  const seam = Math.max(1, Math.round(p / 3));
  const done = room.done;

  const patches = done('floor');
  if (patches < room.patches.length) {
    // The setting out, in chalk, until the floor covers it.
    g.strokeStyle = CHALK;
    g.lineWidth = Math.max(1, p / 2);
    g.setLineDash([3 * p, 2 * p]);
    const traced = done('trace');
    if (traced) {
      g.beginPath();
      g.moveTo(left, iy1);
      g.lineTo(left, wallBase);
      g.lineTo(right, wallBase);
      if (traced > 1) {
        g.lineTo(right, iy1);
        g.closePath();
      }
      g.stroke();
    }
    g.setLineDash([]);
  }
  // Painted whole and clipped to the patches laid, so the pattern runs on across them.
  if (patches) {
    g.save();
    g.beginPath();
    for (const r of room.patches.slice(0, patches)) g.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
    g.clip();
    paintFloor(g, floor, ix0, wallBase, ix1 - ix0, iy1 - wallBase, p);
    g.restore();
  }

  // Back wall, course by course from the ground up.
  const courses = done('back');
  for (let k = 0; k < courses; k++) {
    const y = wallBase - (k + 1) * COURSE * p;
    g.fillStyle = MORTAR;
    g.fillRect(left, y, roomW, COURSE * p);
    // Each brick lit from the top left: a light top row, a dark right end;
    // the two bottom courses, damp from the ground, a tone darker.
    const [hi, light, mid, dark] = k < 2 ? [BRICK.light, BRICK.mid, BRICK.dark, BRICK.deep] : [BRICK.hi, BRICK.light, BRICK.mid, BRICK.dark];
    const offset = k % 2 ? (BRICK_W * p) / 2 : 0;
    for (let x = left - offset; x < right; x += BRICK_W * p) {
      const x0 = Math.max(left, x);
      const x1 = Math.min(right, x + BRICK_W * p - seam);
      if (x1 <= x0) continue;
      const h = COURSE * p - seam;
      g.fillStyle = mid;
      g.fillRect(x0, y, x1 - x0, h);
      g.fillStyle = light;
      g.fillRect(x0, y, x1 - x0, p);
      if (x === x0) {
        g.fillStyle = hi;
        g.fillRect(x0, y, p, p);
      }
      if (x1 === x + BRICK_W * p - seam) {
        g.fillStyle = dark;
        g.fillRect(x1 - p, y, p, h);
      }
    }
  }
  if (courses === WALL / COURSE) {
    // A stone coping along the top.
    g.fillStyle = STONE.line;
    g.fillRect(left, top - 2 * p, roomW, p);
    g.fillStyle = STONE.light;
    g.fillRect(left, top - p, roomW, p);
    g.fillStyle = STONE.hi;
    g.fillRect(left, top - p, roomW, Math.max(1, Math.round(p / 3)));
  }
  room.windows.forEach((w, k) => {
    if (done('window') <= k) return;
    const ww = WINDOW.w * p;
    const wh = WINDOW.h * p;
    // Outline, a white frame shaded on its right and bottom, glass with glints, a stone sill.
    g.fillStyle = WHITE.line;
    g.fillRect(w.x - 2 * p, w.y - 2 * p, ww + 4 * p, wh + 4 * p);
    g.fillStyle = WHITE.light;
    g.fillRect(w.x - p, w.y - p, ww + 2 * p, wh + 2 * p);
    g.fillStyle = WHITE.dark;
    g.fillRect(w.x + ww, w.y - p, p, wh + 2 * p);
    g.fillRect(w.x - p, w.y + wh, ww + 2 * p, p);
    g.fillStyle = GLASS.mid;
    g.fillRect(w.x, w.y, ww, wh);
    g.fillStyle = GLASS.light;
    g.fillRect(w.x, w.y, ww, p);
    g.fillStyle = GLASS.dark;
    g.fillRect(w.x, w.y + wh - p, ww, p);
    g.fillStyle = GLASS.hi;
    for (const gx of [w.x + 2 * p, w.x + ww / 2 + 2 * p]) {
      g.fillRect(gx + p, w.y + p, p, p);
      g.fillRect(gx, w.y + 2 * p, p, p);
    }
    g.fillStyle = WHITE.mid;
    g.fillRect(w.x + ww / 2 - p / 2, w.y, p, wh);
    g.fillStyle = STONE.line;
    g.fillRect(w.x - 3 * p, w.y + wh + p, ww + 6 * p, 2 * p);
    g.fillStyle = STONE.light;
    g.fillRect(w.x - 3 * p, w.y + wh + p, ww + 6 * p, p);
  });
  for (const it of room.items) {
    if (it.built && it.place === 'wall') drawSprite(g, it.s, it.left, it.top, p);
  }

  // Side walls seen from above, from the back to the front.
  for (const [side, x] of [['left', left], ['right', right - SIDE * p]]) {
    const n = done(side);
    if (!n) continue;
    const h = ((bottom - top + p) * n) / SEGMENTS;
    topWall(g, x, top - p, SIDE * p, h, p);
  }
}

function paintFloor(g, floor, x, y, w, h, p) {
  const thin = Math.max(1, Math.round(p / 3));
  g.fillStyle = floor.base;
  g.fillRect(x, y, w, h);
  if (floor.style === 'planks') {
    // Boards: a light top row, a dark seam, staggered joints and a little grain.
    for (let row = 0, yy = y; yy < y + h; row++, yy += 4 * p) {
      g.fillStyle = floor.hi;
      g.fillRect(x, yy, w, p);
      g.fillStyle = floor.lo;
      g.fillRect(x, yy, w, thin);
      for (let xx = x + (row % 2 ? 9 : 3) * p; xx < x + w; xx += 12 * p) {
        g.fillStyle = floor.lo;
        g.fillRect(xx, yy, thin, Math.min(4 * p, y + h - yy));
        g.fillStyle = floor.line;
        g.fillRect(xx + 4 * p, yy + 2 * p, 3 * p, thin);
      }
    }
  } else if (floor.style === 'checker') {
    // Tiles with a light top and left edge and a dark bottom and right one.
    const t = 6 * p;
    for (let yy = 0, r = 0; yy < h; yy += t, r++) {
      for (let xx = 0, c = 0; xx < w; xx += t, c++) {
        const tw = Math.min(t, w - xx);
        const th = Math.min(t, h - yy);
        g.fillStyle = (r + c) % 2 ? floor.alt : floor.base;
        g.fillRect(x + xx, y + yy, tw, th);
        g.fillStyle = floor.hi;
        g.fillRect(x + xx, y + yy, tw, thin);
        g.fillRect(x + xx, y + yy, thin, th);
        g.fillStyle = floor.lo;
        g.fillRect(x + xx, y + yy + th - thin, tw, thin);
        g.fillRect(x + xx + tw - thin, y + yy, thin, th);
      }
    }
  } else if (floor.style === 'plate') {
    // Checker plate: raised studs, lit on their top left.
    const step = 5 * p;
    for (let yy = p; yy < h - p; yy += step) {
      for (let xx = ((yy / step) % 2 ? step / 2 : 0) + p; xx < w - p; xx += step) {
        g.fillStyle = floor.hi;
        g.fillRect(x + xx, y + yy, p, p);
        g.fillStyle = floor.lo;
        g.fillRect(x + xx + p, y + yy + p, p, p);
      }
    }
  } else {
    // Carpet: a woven dot pattern in two tones.
    const step = 3 * p;
    for (let yy = p, r = 0; yy < h; yy += step, r++) {
      for (let xx = (r % 2 ? step / 2 : 0) + p; xx < w; xx += step) {
        g.fillStyle = r % 2 ? floor.line : floor.lo;
        g.fillRect(x + xx, y + yy, p, Math.max(1, p / 2));
        g.fillStyle = floor.hi;
        g.fillRect(x + xx, y + yy - thin, p, thin);
      }
    }
  }
}

// A wall seen from above: brick tops in a running bond, a light inner edge
// and a dark outline on both sides.
function topWall(g, x, y, w, h, p) {
  const edge = Math.max(1, Math.round(p / 2));
  const horizontal = w > h;
  g.fillStyle = BRICK.mid;
  g.fillRect(x, y, w, h);
  g.fillStyle = MORTAR;
  if (horizontal) {
    for (let xx = x; xx < x + w; xx += BRICK_W * p) g.fillRect(xx, y, Math.max(1, p / 3), h);
  } else {
    for (let yy = y; yy < y + h; yy += BRICK_W * p) g.fillRect(x, yy, w, Math.max(1, p / 3));
  }
  g.fillStyle = BRICK.light;
  if (horizontal) g.fillRect(x, y + edge, w, edge);
  else g.fillRect(x + edge, y, edge, h);
  g.fillStyle = BRICK.line;
  if (horizontal) {
    g.fillRect(x, y, w, edge);
    g.fillRect(x, y + h - edge, w, edge);
  } else {
    g.fillRect(x, y, edge, h);
    g.fillRect(x + w - edge, y, edge, h);
  }
}

// The front wall stands in front of the Clawds: drawn with them, by depth.
function drawFront(ctx, room) {
  const { left, right, bottom, door, p } = room;
  const n = room.done('front');
  const y = bottom - SIDE * p;
  for (let k = 0; k < n; k++) {
    const j = Math.floor(k / 2);
    if (k % 2 === 0) {
      const w = (door.x0 - left) / 3;
      topWall(ctx, Math.round(left + j * w), y, Math.ceil(w), SIDE * p, p);
    } else {
      const w = (right - door.x1) / 3;
      topWall(ctx, Math.round(right - (j + 1) * w), y, Math.ceil(w), SIDE * p, p);
    }
  }
  if (room.done('door')) {
    // A stone threshold between two wooden posts.
    ctx.fillStyle = STONE.mid;
    ctx.fillRect(door.x0, y, door.x1 - door.x0, SIDE * p);
    ctx.fillStyle = STONE.light;
    ctx.fillRect(door.x0, y, door.x1 - door.x0, p);
    ctx.fillStyle = STONE.dark;
    ctx.fillRect(door.x0, y + (SIDE - 1) * p, door.x1 - door.x0, p);
    for (const px of [door.x0 - p, door.x1]) {
      ctx.fillStyle = WOOD.line;
      ctx.fillRect(px - p / 2, y - 3 * p, 2 * p, SIDE * p + 3 * p);
      ctx.fillStyle = WOOD.mid;
      ctx.fillRect(px, y - 2 * p, p, SIDE * p + p);
      ctx.fillStyle = WOOD.light;
      ctx.fillRect(px, y - 2 * p, Math.max(1, p / 2), SIDE * p + p);
    }
  }
}

// Station builders, as in the office: a place to stand, facing a way.
const station = (type, spot, extra = {}) => ({ type, occupant: null, dir: 1, ...extra, spot });

export function buildSite(width, height, names, { px = 4, salt = '', sessions = [], demo = false } = {}) {
  const p = px;
  const background = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  background.width = Math.round(width * dpr);
  background.height = Math.round(height * dpr);
  const g = background.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Waste ground: sand and gravel.
  g.fillStyle = GROUND;
  g.fillRect(0, 0, width, height);
  const dots = seeded(`ground${salt}`);
  for (let i = 0; i < (width * height) / (60 * p * p); i++) {
    g.fillStyle = GROUND_DOTS[Math.floor(dots() * GROUND_DOTS.length)];
    g.fillRect(Math.floor((dots() * width) / p) * p, Math.floor((dots() * height) / p) * p, p, p);
  }
  // Pebbles here and there, lit on their top left.
  for (let i = 0; i < (width * height) / (1600 * p * p); i++) {
    const x = Math.floor((dots() * width) / p) * p;
    const y = Math.floor((dots() * height) / p) * p;
    g.fillStyle = PEBBLE.dark;
    g.fillRect(x, y + p, 2 * p, p);
    g.fillRect(x + 2 * p, y, p, p);
    g.fillStyle = PEBBLE.light;
    g.fillRect(x, y, p, p);
    g.fillStyle = PEBBLE.mid;
    g.fillRect(x + p, y, p, p);
  }

  const layer = document.createElement('canvas');
  layer.width = background.width;
  layer.height = background.height;
  const lg = layer.getContext('2d');
  lg.setTransform(dpr, 0, 0, dpr, 0, 0);

  const n = Math.max(1, names.length);
  const colW = width / n;
  const born = performance.now();
  const rooms = Array.from({ length: n }, (_, i) => {
    const name = names[i] ?? '';
    const random = seeded(`${salt}${name}#site`);
    const plan = sessions[i]?.site?.plan ?? (demo ? demoPlan(name, seeded(`${name}#demo`)) : null);
    return plotRoom(i, { colW, height, p, name, plan, random });
  });

  const props = [];
  const zones = rooms.map((room) => {
    const { ix0, ix1, iy1, wallBase, door } = room;
    // Who builds: the main Clawd where the work is, helpers on either side.
    const current = () => room.steps[Math.min(room.n, room.steps.length - 1)];
    const help = (dx) => () => {
      const s = current().spot;
      return { x: clamp(s.x + dx * p, ix0 + 12 * p, ix1 - 12 * p), y: s.y + 3 * p };
    };
    const build = [
      station('build', () => current().spot, { mainOnly: true, moves: true }),
      station('build', help(-22), { moves: true }),
      station('build', help(22), { moves: true }),
    ];
    for (const slot of build) Object.defineProperty(slot, 'anims', { get: () => [current().anim] });
    const pileSlot = station('coffee', () => ({ x: room.pile.left + PILE.w * p + 8 * p, y: room.pile.top + PILE.h * p }), { dir: -1 });
    const doorSlot = station('front', () => ({ x: (door.x0 + door.x1) / 2, y: iy1 - 6 * p }));
    for (const it of room.items) {
      const { left, top, s } = it;
      if (it.station === 'desk') it.slots = [station('desk', (scale) => ({ x: left + 18 * p, y: top + (DESK_SURFACE + 1) * p + 2 * scale }), { mainOnly: true })];
      if (it.station === 'shelf') it.slots = [station('shelf', () => ({ x: left + (s.w * p) / 2, y: it.base + 7 * p }))];
      if (it.station === 'board') it.slots = [station('board', () => ({ x: left + 6 * p, y: wallBase + 9 * p })), station('board', () => ({ x: left + (s.w - 6) * p, y: wallBase + 9 * p }))];
      if (it.station === 'coffee') it.slots = [station('coffee', () => ({ x: left + (s.w + 5) * p, y: it.base + 4 * p }), { dir: -1 })];
    }
    const built = (type) => room.items.filter((it) => it.built && it.station === type).flatMap((it) => it.slots);
    const stations = {};
    for (const type of ['desk', 'shelf', 'board', 'chat', 'radio', 'beanbag', 'rug']) Object.defineProperty(stations, type, { get: () => built(type) });
    Object.defineProperty(stations, 'build', { get: () => (room.n < room.steps.length ? build : []) });
    Object.defineProperty(stations, 'coffee', { get: () => (built('coffee').length ? built('coffee') : [pileSlot]) });
    stations.front = [doorSlot];

    for (const it of room.items) {
      if (it.place === 'wall') continue;
      props.push({ base: it.base, draw: (ctx) => it.built && drawSprite(ctx, it.s, it.left, it.top, p) });
    }
    props.push({
      base: room.pile.top + PILE.h * p,
      draw: (ctx) => room.n < room.steps.length && drawSprite(ctx, PILE, room.pile.left, room.pile.top, p),
    });
    props.push({ base: room.bottom, draw: (ctx) => drawFront(ctx, room) });

    return {
      x0: ix0 + 2 * p,
      x1: ix1 - 2 * p,
      y0: wallBase + 6 * p,
      y1: iy1 - 8 * p, // names stay clear of the front wall
      site: true,
      get building() {
        return room.n < room.steps.length;
      },
      stations,
    };
  });

  let painted = '';
  function repaint() {
    const key = rooms.map((r) => r.n).join(',');
    if (key === painted) return;
    painted = key;
    lg.clearRect(0, 0, width, height);
    for (const room of rooms) paintRoom(lg, room);
  }

  // Steps done per session: the server's, or the demo's clock.
  function demoSteps(room, elapsed) {
    room.pauses ??= demoPauses(seeded(`${salt}${room.name}#pace`));
    let n = 0;
    for (let t = room.pauses[0]; t <= elapsed && n < room.pauses.length - 1; t += room.pauses[++n]);
    return n;
  }

  function sync(list, now) {
    rooms.forEach((room, i) => {
      const steps = demo ? demoSteps(room, now - born) : list[i]?.site?.steps ?? 0;
      const next = Math.min(room.steps.length, steps);
      if (next === room.n) return;
      // A puff of dust where something new went up; none on the first sync after a reload.
      if (room.synced && next > room.n) {
        for (const step of room.steps.slice(Math.max(room.n, next - 3), next)) room.puffs.push({ ...step.spot, at: now });
      }
      room.synced = true;
      room.n = next;
      room.items.forEach((it, k) => {
        it.built = room.done('item') > k;
      });
    });
  }

  return {
    background,
    height,
    zones,
    shared: false,
    props,
    bare: true,
    hats: true,
    sync,
    overlay(ctx) {
      repaint();
      ctx.drawImage(layer, 0, 0, width, height);
    },
    labels(ctx) {
      const now = performance.now();
      for (const room of rooms) {
        room.puffs = room.puffs.filter((f) => now - f.at < 700);
        for (const f of room.puffs) {
          const t = (now - f.at) / 700;
          ctx.fillStyle = `rgb(240 232 214 / ${0.8 * (1 - t)})`;
          for (const [dx, dy] of [[-6, -2], [5, -4], [0, -9], [-3, 3], [6, 2]]) {
            const r = (1.5 + t * 2.5) * p;
            ctx.beginPath();
            ctx.arc(f.x + dx * p * (0.6 + t), f.y - 6 * p + dy * p * (0.6 + t), r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // The name over the wall, and how far the work went until it is done.
        const total = room.steps.length;
        const label = room.n < total ? `${room.name} · building ${Math.floor((room.n / total) * 100)}%` : room.name;
        ctx.font = '600 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#5a4a36';
        ctx.fillText(label, (room.left + room.right) / 2, room.top - p - 6);
      }
    },
  };
}
