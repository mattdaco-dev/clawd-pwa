// The day's counters at the top of the scene. Every gain sends bubbles up
// from the Clawd that earned it; each one adds its share to the badge it
// reaches and pokes it like a jelly.

const WHITE = '#fff';
const GREEN = '#58f858';
const RED = '#ff6a5a';
const clock = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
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
  { id: 'subagents', title: 'Subagents called today', icon: 'clawd', num: (v) => [[v.subagents]] },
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
    const list = typeof what === 'number' || /^[\d:]+$/.test(what) ? [...String(what)] : [what];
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
      tip.textContent = badge.title;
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
  let bubbles = [];
  let day = null;
  let lastGain = null; // the newest gain already handled; null before the first snapshot

  // Paints the icons and numbers that changed, or all of them (a new style).
  function render(all = false) {
    const values = Object.fromEntries(KINDS.map((k) => [k, Math.max(0, totals[k] - inFlight[k])]));
    const { shadow } = COUNTER_STYLES[style];
    const opts = (span) => ({ ink: getComputedStyle(span).color, shadow: shadow ? undefined : null });
    for (const b of Object.values(badges)) {
      const segments = b.num(values);
      const key = JSON.stringify(segments);
      if (all || b.style !== style) paintText(b.iconEl.firstChild, [[b.icon, b.iconColor]], opts(b.iconEl));
      if (key === b.shown && b.style === style && !all) continue;
      b.shown = key;
      b.style = style;
      paintText(b.numEl.firstChild, segments, opts(b.numEl));
    }
  }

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
    shares(n).forEach((share, i) => {
      const el = doc.createElement('div');
      el.className = `bubble ${kind}`;
      el.hidden = true;
      layer.append(el);
      const size = 9 + Math.random() * 6;
      el.style.width = el.style.height = `${size}px`;
      bubbles.push({ el, key, kind, n: share, size, start: now + i * STAGGER, from: null, duration: 1300 + Math.random() * 600, phase: Math.random() * Math.PI * 2, sway: 6 + Math.random() * 6, turns: 1.5 + Math.random() * 1.5 });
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
        }
        const box = badges[BADGE_OF[b.kind]].el.getBoundingClientRect();
        const to = { x: box.left - rootBox.left + box.width / 2, y: box.top - rootBox.top + box.height * 0.6 };
        const p = Math.min(1, (now - b.start) / b.duration);
        if (p >= 1) {
          b.el.remove();
          inFlight[b.kind] -= b.n;
          poke(b.kind);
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
        b.el.style.transform = `translate(${x - b.size / 2}px, ${y - b.size / 2}px) scale(${wobble}, ${2 - wobble})`;
        return true;
      });
      if (landed) render();
    },
  };
}
