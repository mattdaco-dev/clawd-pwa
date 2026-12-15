// The day's counters at the top of the scene. Every gain sends bubbles up
// from the Clawd that earned it; each one adds its share to the badge it
// reaches and pokes it like a jelly.

import { play } from './sfx.js';

const WHITE = '#fff';
const GREEN = '#58f858';
const RED = '#ff6a5a';
// Tokens run into millions: shortened (950, 1.2k, 85k, 1.2M, 12M), the exact
// count in the tooltip.
const short = (v) => {
  const cut = (x, unit) => `${x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x)}${unit}`;
  if (v < 1000) return String(v);
  if (v < 1_000_000) return cut(v / 1000, 'k');
  return cut(v / 1_000_000, 'M');
};
const clock = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
const NARROW = 760; // px: the scene width under which the counters go compact (see style.css)
// Each badge: an icon, then one or more counts (kinds) as segments of glyphs.
// Segments without a color take the style's ink (see paintText).
const BADGES = [
  { id: 'added', title: 'Lines added today', icon: 'plus', num: (v) => [[v.added]] },
  { id: 'removed', title: 'Lines removed today', icon: 'minus', num: (v) => [[v.removed]] },
  { id: 'fixes', title: 'Bugs fixed today', icon: 'bug', num: (v) => [[v.fixes]] },
  { id: 'commits', title: 'Commits today', icon: 'commit', num: (v) => [[v.commits]] },
  { id: 'tests', kinds: ['testsGreen', 'testsRed'], title: 'Test runs today: green, red', icon: 'check', iconColor: GREEN, num: (v) => [[v.testsGreen], ['space'], ['cross', RED], [v.testsRed]] },
  { id: 'files', title: 'Files edited today', icon: 'page', num: (v) => [[v.files]] },
  { id: 'minutes', title: 'Working time today, every agent together (h:mm)', icon: 'clock', num: (v) => [[clock(v.minutes)]] },
  { id: 'tokens', title: 'Tokens today, every agent together: input and output, cache reads left out', tip: (v) => `Tokens today, every agent together: ${v.tokens.toLocaleString('en')} (input and output, cache reads left out)`, icon: 'token', num: (v) => [[short(v.tokens)]] },
  { id: 'subagents', title: 'Subagents called today', icon: 'clawd', num: (v) => [[v.subagents]] },
  { id: 'reviews', title: 'Reviews today: review skills and reviewer subagents', icon: 'eye', num: (v) => [[v.reviews]] },
  { id: 'web', title: 'Web pages and searches today', icon: 'globe', num: (v) => [[v.web]] },
];
// The looks the counters can take (the Counters setting); the colors of the
// text come from the style sheet, the shadow under it from here.
export const COUNTER_STYLES = {
  'hud-split': { shadow: false },
  hud: { shadow: false },
  nes: { shadow: true },
  dialog: { shadow: false },
  capsule: { shadow: false },
  arcade: { shadow: true },
  neon: { shadow: false },
};
export const DEFAULT_COUNTER_STYLE = 'hud-split';
const KINDS = BADGES.flatMap((b) => b.kinds ?? [b.id]);
const BADGE_OF = Object.fromEntries(BADGES.flatMap((b) => (b.kinds ?? [b.id]).map((k) => [k, b.id])));
const FRESH = 8000; // older gains only show in the totals, without bubbles
const MAX_BUBBLES = 6;
const STAGGER = 140; // ms between two bubbles of one gain

// A chunky 8-bit font: 6x7 digits, 7- to 9-wide icons ('#' is a pixel).
const GLYPHS = {
  0: [' #### ', '##  ##', '##  ##', '##  ##', '##  ##', '##  ##', ' #### '],
  1: ['  ##  ', ' ###  ', '  ##  ', '  ##  ', '  ##  ', '  ##  ', '######'],
  2: [' #### ', '##  ##', '    ##', '  ### ', ' ##   ', '##    ', '######'],
  3: [' #### ', '##  ##', '    ##', '  ### ', '    ##', '##  ##', ' #### '],
  4: ['   ###', '  ####', ' ## ##', '##  ##', '######', '    ##', '    ##'],
  5: ['######', '##    ', '##### ', '    ##', '    ##', '##  ##', ' #### '],
  6: [' #### ', '##    ', '##### ', '##  ##', '##  ##', '##  ##', ' #### '],
  7: ['######', '##  ##', '   ## ', '  ##  ', '  ##  ', '  ##  ', '  ##  '],
  8: [' #### ', '##  ##', '##  ##', ' #### ', '##  ##', '##  ##', ' #### '],
  9: [' #### ', '##  ##', '##  ##', ' #####', '    ##', '   ## ', ' ###  '],
  plus: ['      ', '  ##  ', '  ##  ', '######', '  ##  ', '  ##  ', '      '],
  minus: ['      ', '      ', '      ', '######', '      ', '      ', '      '],
  bug: ['  #   #  ', '   ###   ', '## ### ##', '  ## ##  ', '### # ###', '  ## ##  ', '   # #   '],
  commit: ['         ', '   ###   ', '  #   #  ', '###   ###', '  #   #  ', '   ###   ', '         '],
  check: ['      #', '     ##', '#   ## ', '## ##  ', ' ###   ', '  #    ', '       '],
  cross: ['##   ##', ' ## ## ', '  ###  ', '  ###  ', ' ## ## ', '##   ##', '       '],
  page: ['####  ', '#  ## ', '#   ##', '#    #', '#    #', '#    #', '######'],
  clock: [' ##### ', '#  #  #', '#  #  #', '#  ## #', '#     #', '#     #', ' ##### '],
  clawd: ['         ', ' ####### ', ' # ### # ', '#########', ' ####### ', ' # # # # ', '         '],
  token: [' ##### ', '#     #', '# ### #', '#  #  #', '#  #  #', '#     #', ' ##### '],
  k: ['##    ', '##    ', '##  ##', '## ## ', '####  ', '## ## ', '##  ##'],
  M: ['##   ##', '### ###', '#######', '## # ##', '##   ##', '##   ##', '##   ##'],
  '.': ['  ', '  ', '  ', '  ', '  ', '##', '##'],
  eye: ['         ', '  #####  ', ' # ### # ', '#  ###  #', ' # ### # ', '  #####  ', '         '],
  globe: ['  ###  ', ' # # # ', '#  #  #', '#######', '#  #  #', ' # # # ', '  ###  '],
  ':': ['  ', '##', '##', '  ', '##', '##', '  '],
  space: ['  ', '  ', '  ', '  ', '  ', '  ', '  '],
};
const GLYPH_H = 7;
const DOT = 2; // css px per font pixel

// Segments: [glyph, color] for one glyph, [value] for a number; without a
// color, a segment takes the ink. Options: the ink, a drop shadow color (or
// null), the size of a font pixel.
function paintText(canvas, segments, { ink = WHITE, shadow = 'rgb(0 0 0 / 0.45)', dot = DOT } = {}) {
  const glyphs = [];
  const colors = [];
  for (const [what, color = ink] of segments) {
    const list = typeof what === 'number' || /^[\d:.kM]+$/.test(what) ? [...String(what)] : [what];
    for (const g of list) {
      glyphs.push(g);
      colors.push(color);
    }
  }
  const pad = 0;
  const drop = shadow ? 1 : 0;
  const dpr = canvas.ownerDocument.defaultView?.devicePixelRatio || 1;
  const widths = glyphs.map((g) => GLYPHS[g][0].length);
  const w = widths.reduce((a, b) => a + b, 0) + (glyphs.length - 1) + 2 * pad + drop; // a gap between glyphs
  const h = GLYPH_H + 2 * pad + drop;
  canvas.style.width = `${w * dot}px`;
  canvas.style.height = `${h * dot}px`;
  canvas.width = Math.round(w * dot * dpr);
  canvas.height = Math.round(h * dot * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dot * dpr, 0, 0, dot * dpr, 0, 0);
  const layers = [];
  if (shadow) layers.push([shadow, 1, 1]);
  layers.push([null, 0, 0]);
  for (const [color, ox, oy] of layers) {
    let x = pad;
    glyphs.forEach((g, i) => {
      ctx.fillStyle = color ?? colors[i];
      GLYPHS[g].forEach((row, y) => {
        for (let dx = 0; dx < row.length; dx++) if (row[dx] === '#') ctx.fillRect(x + dx + ox, pad + y + oy, 1, 1);
      });
      x += widths[i] + 1;
    });
  }
}

const smooth = (p) => p * p * (3 - 2 * p);

// The bubbles are energy shots in 16-bit style: round, outlined, shaded
// from its color to a white-hot core. o outline, m color, l light, w core.
const SHOTS = {
  s: [[' oooo ', 'ommmmo', 'omwlmo', 'omllmo', 'ommmmo', ' oooo ']],
  m: [['  oooo  ', ' ommmmo ', 'omllllmo', 'omlwwlmo', 'omlwwlmo', 'omllllmo', ' ommmmo ', '  oooo  ']],
  l: [['   oooo   ', '  ommmmo  ', ' omllllmo ', 'omllwwllmo', 'omlwwwwlmo', 'omlwwwwlmo', 'omllwwllmo', ' omllllmo ', '  ommmmo  ', '   oooo   ']],
  // Charged: bigger, its core flickering between two frames.
  xl: [
    ['    oooo    ', '  oommmmoo  ', ' ommllllmmo ', ' omllllllmo ', 'omllwwwwllmo', 'omllwwwwllmo', 'omllwwwwllmo', 'omllwwwwllmo', ' omllllllmo ', ' ommllllmmo ', '  oommmmoo  ', '    oooo    '],
    ['    oooo    ', '  oommmmoo  ', ' ommllllmmo ', ' omlwwwwlmo ', 'omlwwwwwwlmo', 'omlwwwwwwlmo', 'omlwwwwwwlmo', 'omlwwwwwwlmo', ' omlwwwwlmo ', ' ommllllmmo ', '  oommmmoo  ', '    oooo    '],
  ],
};
// Per kind: outline (the saturated color), body, light, core.
const SHOT_COLORS = {
  added: ['#00a844', '#58e078', '#b8f8c8', '#f4fff6'],
  removed: ['#e03c10', '#f88850', '#fcc8a0', '#fff6ec'],
  fixes: ['#c800c0', '#f070f0', '#f8c0f8', '#fff4ff'],
  commits: ['#1060f0', '#60a0ff', '#b8d8ff', '#f4faff'],
  testsGreen: ['#58c000', '#98e838', '#d8fca0', '#fbfff2'],
  testsRed: ['#e81010', '#ff6060', '#ffb8b8', '#fff4f4'],
  files: ['#e09000', '#f8c838', '#fce898', '#fffcec'],
  minutes: ['#00a0b0', '#40d8e8', '#a8f4f8', '#f2ffff'],
  subagents: ['#6040f0', '#9880ff', '#d0c8ff', '#f8f6ff'],
  web: ['#e05810', '#f89048', '#fcd0a8', '#fff8f0'],
  reviews: ['#709000', '#a8c838', '#d8f090', '#fafff0'],
  tokens: ['#d03878', '#f078a8', '#fcc0d8', '#fff4f8'],
};
const SHOT_DOT = 2; // css px per sprite pixel
// The shot size of a kind; lines grow with the share a shot carries.
function shotSize(kind, n) {
  if (kind === 'fixes') return 'xl';
  if (kind === 'commits') return 'l';
  if (kind === 'added' || kind === 'removed') return n >= 20 ? 'l' : n >= 5 ? 'm' : 's';
  if (kind === 'testsGreen' || kind === 'testsRed' || kind === 'subagents' || kind === 'reviews') return 'm';
  return 's';
}
const shotCache = new Map();
// The frames of a shot, as image URLs, painted once per kind and size.
function shotFrames(doc, kind, size) {
  const id = `${kind}/${size}`;
  if (!shotCache.has(id)) {
    const [o, m, l, w] = SHOT_COLORS[kind];
    const tones = { o, m, l, w };
    shotCache.set(id, SHOTS[size].map((rows) => {
      const canvas = doc.createElement('canvas');
      canvas.width = rows[0].length;
      canvas.height = rows.length;
      const ctx = canvas.getContext('2d');
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === ' ') continue;
          ctx.fillStyle = tones[row[x]];
          ctx.fillRect(x, y, 1, 1);
        }
      });
      return canvas.toDataURL();
    }));
  }
  return shotCache.get(id);
}

// Splits a gain into a few bubbles: one per unit for small counts, a share of
// it each beyond. Shares add up to n.
function shares(n) {
  const count = Math.min(MAX_BUBBLES, n <= MAX_BUBBLES ? n : 2 + Math.floor(Math.log2(n)));
  const base = Math.floor(n / count);
  return Array.from({ length: count }, (_, i) => base + (i < n % count ? 1 : 0));
}

export function createCounters(root, style = DEFAULT_COUNTER_STYLE) {
  const doc = root.ownerDocument;
  const bar = doc.createElement('div');
  bar.className = 'counters';
  const row = doc.createElement('div');
  row.className = 'counter-row';
  bar.append(row);
  // The browser's own tooltip takes a second to show: this one comes at once.
  const tip = doc.createElement('div');
  tip.className = 'counter-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  bar.append(tip);
  const layer = doc.createElement('div');
  layer.className = 'bubbles';
  root.append(layer, bar);


  const badges = {};
  for (const badge of BADGES) {
    const el = doc.createElement('div');
    el.className = `counter ${badge.id}`;
    el.setAttribute('aria-label', badge.title);
    el.addEventListener('pointerenter', () => {
      tip.textContent = badge.tip ? badge.tip(values()) : badge.title;
      tip.hidden = false;
      const barBox = bar.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      const left = box.left - barBox.left + box.width / 2 - tip.offsetWidth / 2;
      tip.style.left = `${Math.round(Math.max(0, Math.min(left, barBox.width - tip.offsetWidth)))}px`;
      tip.style.top = `${Math.round(box.bottom - barBox.top + 6)}px`;
    });
    el.addEventListener('pointerleave', () => {
      tip.hidden = true;
    });
    const [icon, number] = ['ic', 'num'].map((cls) => {
      const span = doc.createElement('span');
      span.className = cls;
      span.append(doc.createElement('canvas'));
      el.append(span);
      return span;
    });
    row.append(el);
    badges[badge.id] = { ...badge, el, iconEl: icon, numEl: number, shown: null };
  }

  const zeros = () => Object.fromEntries(KINDS.map((k) => [k, 0]));
  const totals = zeros();
  const inFlight = zeros();
  // What the badges show: the totals, but for the bubbles still on their way.
  const values = () => Object.fromEntries(KINDS.map((k) => [k, Math.max(0, totals[k] - inFlight[k])]));
  let bubbles = [];
  let day = null;
  let lastGain = null; // the newest gain already handled; null before the first snapshot

  // Paints the icons and numbers that changed, or all of them (a new style).
  function render(all = false) {
    const shown = values();
    const narrow = root.clientWidth > 0 && root.clientWidth < NARROW;
    // A smaller font on a narrow scene, where it stays sharp: 3 screen pixels a font pixel.
    const dpr = doc.defaultView?.devicePixelRatio || 1;
    const dot = narrow && dpr >= 2 ? 1.5 : DOT;
    const { shadow } = COUNTER_STYLES[style];
    const opts = (span) => ({ ink: getComputedStyle(span).color, shadow: shadow ? undefined : null, dot });
    for (const b of Object.values(badges)) {
      const segments = b.num(shown);
      const key = JSON.stringify(segments);
      if (all || b.style !== style) paintText(b.iconEl.firstChild, [[b.icon, b.iconColor]], opts(b.iconEl));
      if (key === b.shown && b.style === style && !all) continue;
      b.shown = key;
      b.style = style;
      paintText(b.numEl.firstChild, segments, opts(b.numEl));
    }
  }

  // Crossing the narrow width changes the font size.
  let narrow = null;
  new (doc.defaultView ?? window).ResizeObserver(() => {
    const now = root.clientWidth > 0 && root.clientWidth < NARROW;
    if (now === narrow) return;
    narrow = now;
    render(true);
  }).observe(root);

  function setStyle(next) {
    style = next in COUNTER_STYLES ? next : DEFAULT_COUNTER_STYLE;
    bar.dataset.style = style;
    // Colors come from the style sheet: only known once the bar is in the page.
    if (bar.isConnected) render(true);
  }
  setStyle(style);

  function poke(kind) {
    const el = badges[BADGE_OF[kind]].el;
    el.classList.remove('poke');
    void el.offsetWidth; // restarts the animation
    el.classList.add('poke');
  }

  function clearBubbles() {
    for (const b of bubbles) b.el.remove();
    bubbles = [];
    for (const kind of Object.keys(inFlight)) inFlight[kind] = 0;
  }

  // Bubbles for n more of a kind, from the agent `key`: added now to the
  // flight, so the badge only counts them as they land.
  function launch(key, kind, n) {
    const now = performance.now();
    // Tokens come by thousands: one bubble a gain.
    (kind === 'tokens' ? [n] : shares(n)).forEach((share, i) => {
      const el = doc.createElement('img');
      el.className = `bubble ${kind}`;
      el.alt = '';
      el.hidden = true;
      const size = shotSize(kind, share);
      const frames = shotFrames(doc, kind, size);
      const w = SHOTS[size][0][0].length * SHOT_DOT;
      const h = SHOTS[size][0].length * SHOT_DOT;
      el.src = frames[0];
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      layer.append(el);
      bubbles.push({ el, key, kind, n: share, w, h, frames, frame: 0, start: now + i * STAGGER, from: null, duration: 1300 + Math.random() * 600, phase: Math.random() * Math.PI * 2, sway: 6 + Math.random() * 6, turns: 1.5 + Math.random() * 1.5 });
      inFlight[kind] += share;
    });
  }

  return {
    setStyle,
    // The server's counters and its recent gains.
    sync(stats, gains = []) {
      if (!stats) return;
      if (stats.day !== day) {
        day = stats.day;
        clearBubbles();
      }
      const now = Date.now();
      const visible = !root.hidden && doc.visibilityState === 'visible';
      for (const g of gains) {
        if (lastGain === null || g.id <= lastGain) continue;
        if (visible && now - g.at < FRESH && g.kind in totals) launch(g.key, g.kind, g.n);
      }
      lastGain = Math.max(lastGain ?? 0, ...gains.map((g) => g.id));
      for (const kind of Object.keys(totals)) totals[kind] = stats[kind] ?? 0;
      // Totals that went down (a day rolled, a server restarted on a new day):
      // nothing left to fly.
      for (const kind of Object.keys(totals)) if (inFlight[kind] > totals[kind]) inFlight[kind] = 0;
      render();
    },
    // A gain made up by the demo.
    gain(key, kind, n) {
      totals[kind] += n;
      launch(key, kind, n);
      render();
    },
    // Moves the bubbles. spotOf(key) gives where a Clawd's head is, in the
    // root's coordinates, or null when it is gone.
    frame(now, spotOf) {
      if (!bubbles.length) return;
      const rootBox = root.getBoundingClientRect();
      let landed = false;
      bubbles = bubbles.filter((b) => {
        if (now < b.start) return true;
        if (!b.from) {
          b.from = spotOf(b.key) ?? { x: rootBox.width / 2, y: rootBox.height - 40 };
          b.el.hidden = false;
          play('pop');
        }
        const box = badges[BADGE_OF[b.kind]].el.getBoundingClientRect();
        const to = { x: box.left - rootBox.left + box.width / 2, y: box.top - rootBox.top + box.height * 0.6 };
        const p = Math.min(1, (now - b.start) / b.duration);
        if (p >= 1) {
          b.el.remove();
          inFlight[b.kind] -= b.n;
          poke(b.kind);
          play('coin');
          landed = true;
          return false;
        }
        const e = smooth(p);
        const dx = to.x - b.from.x;
        const dy = to.y - b.from.y;
        const len = Math.hypot(dx, dy) || 1;
        // Swaying across the way up, less and less as it nears the badge.
        const sway = Math.sin(p * Math.PI * 2 * b.turns + b.phase) * b.sway * (1 - p * 0.8);
        const x = b.from.x + dx * e + (-dy / len) * sway;
        const y = b.from.y + dy * e + (dx / len) * sway;
        const wobble = 1 + Math.sin(now / 90 + b.phase) * 0.08;
        b.el.style.transform = `translate(${Math.round(x - b.w / 2)}px, ${Math.round(y - b.h / 2)}px) scale(${wobble}, ${2 - wobble})`;
        const frame = Math.floor(now / 70) % b.frames.length;
        if (frame !== b.frame) {
          b.frame = frame;
          b.el.src = b.frames[frame];
        }
        return true;
      });
      if (landed) render();
    },
  };
}
