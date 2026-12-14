// The day's counters at the top of the scene. Every gain sends bubbles up
// from the Clawd that earned it; each one adds its share to the badge it
// reaches and pokes it like a jelly.

const WHITE = '#fff';
const clock = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
// Each badge shows one or more counts (kinds), as segments of glyphs and colors.
const BADGES = [
  { id: 'added', title: 'Lines added today', text: (v) => [['plus', WHITE], [v.added]] },
  { id: 'removed', title: 'Lines removed today', text: (v) => [['minus', WHITE], [v.removed]] },
  { id: 'fixes', title: 'Bugs fixed today', text: (v) => [['bug', WHITE], [v.fixes]] },
  { id: 'commits', title: 'Commits today', text: (v) => [['commit', WHITE], [v.commits]] },
  { id: 'tests', kinds: ['testsGreen', 'testsRed'], title: 'Test runs today: green, red', text: (v) => [['check', '#58f858'], [v.testsGreen], ['space'], ['cross', '#ff6a5a'], [v.testsRed]] },
  { id: 'files', title: 'Files edited today', text: (v) => [['page', WHITE], [v.files]] },
  { id: 'minutes', title: 'Working time today, every agent together (h:mm)', text: (v) => [['clock', WHITE], [clock(v.minutes)]] },
  { id: 'subagents', title: 'Subagents called today', text: (v) => [['clawd', WHITE], [v.subagents]] },
  { id: 'web', title: 'Web pages and searches today', text: (v) => [['globe', WHITE], [v.web]] },
];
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

// Segments: [glyph, color] for one glyph, [value] for a number in white.
function paintText(canvas, segments) {
  const glyphs = [];
  const colors = [];
  for (const [what, color = WHITE] of segments) {
    const list = typeof what === 'number' || /^[\d:]+$/.test(what) ? [...String(what)] : [what];
    for (const g of list) {
      glyphs.push(g);
      colors.push(color);
    }
  }
  const dpr = canvas.ownerDocument.defaultView?.devicePixelRatio || 1;
  const widths = glyphs.map((g) => GLYPHS[g][0].length);
  const w = widths.reduce((a, b) => a + b, 0) + (glyphs.length - 1) + 1; // a gap between glyphs, room for the shadow
  const h = GLYPH_H + 1;
  canvas.style.width = `${w * DOT}px`;
  canvas.style.height = `${h * DOT}px`;
  canvas.width = Math.round(w * DOT * dpr);
  canvas.height = Math.round(h * DOT * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(DOT * dpr, 0, 0, DOT * dpr, 0, 0);
  for (const [shadow, off] of [[true, 1], [false, 0]]) {
    let x = 0;
    glyphs.forEach((g, i) => {
      ctx.fillStyle = shadow ? 'rgb(0 0 0 / 0.45)' : colors[i];
      GLYPHS[g].forEach((row, y) => {
        for (let dx = 0; dx < row.length; dx++) if (row[dx] === '#') ctx.fillRect(x + dx + off, y + off, 1, 1);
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

export function createCounters(root) {
  const doc = root.ownerDocument;
  const bar = doc.createElement('div');
  bar.className = 'counters';
  const layer = doc.createElement('div');
  layer.className = 'bubbles';
  root.append(layer, bar);

  const badges = {};
  for (const { id, title, text } of BADGES) {
    const el = doc.createElement('div');
    el.className = `counter ${id}`;
    el.title = title;
    const canvas = doc.createElement('canvas');
    el.append(canvas);
    bar.append(el);
    badges[id] = { el, canvas, text, shown: null };
  }

  const zeros = () => Object.fromEntries(KINDS.map((k) => [k, 0]));
  const totals = zeros();
  const inFlight = zeros();
  let bubbles = [];
  let day = null;
  let lastGain = null; // the newest gain already handled; null before the first snapshot

  function render() {
    const values = Object.fromEntries(KINDS.map((k) => [k, Math.max(0, totals[k] - inFlight[k])]));
    for (const b of Object.values(badges)) {
      const segments = b.text(values);
      const key = JSON.stringify(segments);
      if (key === b.shown) continue;
      b.shown = key;
      paintText(b.canvas, segments);
    }
  }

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
