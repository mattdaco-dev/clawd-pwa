// Achievements on the Live scene: a trophy button at the top right with the
// count unlocked, a toast sliding in under it when one is unlocked for the
// first time, and a panel listing them all, by period.
import { ACHIEVEMENTS, COUNTER_OF, PERIODS } from './achievements.js';
import { celebrate, effectFor } from './celebrate.js';
import { play } from './sfx.js';

const FRESH = 15_000; // older unlocks are not popped (the page was closed meanwhile)
const TOAST_FOR = 10_000;
const MAX_TOASTS = 3; // on screen at once; the others wait their turn
// First, the achievements received today, newest first; then one tab per period.
const TABS = ['today', ...PERIODS];
const PERIOD_LABELS = { today: 'Today', day: 'Day', week: 'Week', month: 'Month', year: 'Year', all: 'All time', secret: 'Secret' };

// 8x8 pixel icons, '#' a pixel.
const ICONS = {
  trophy: ['########', '########', '# #### #', '# #### #', ' ###### ', '   ##   ', '  ####  ', ' ###### '],
  plus: ['   ##   ', '   ##   ', '   ##   ', '########', '########', '   ##   ', '   ##   ', '   ##   '],
  minus: ['        ', '        ', '        ', '########', '########', '        ', '        ', '        '],
  bug: ['  #  #  ', '   ##   ', '# #### #', ' ## ### ', '# #### #', ' ###### ', '# #### #', '  #  #  '],
  commit: ['        ', '  ####  ', ' #    # ', '###  ###', '###  ###', ' #    # ', '  ####  ', '        '],
  check: ['       #', '      ##', '     ## ', '#   ##  ', '## ##   ', ' ###    ', '  #     ', '        '],
  clock: ['  ####  ', ' #  # # ', '#   #  #', '#   ## #', '#      #', '#      #', ' #    # ', '  ####  '],
  clawd: ['        ', ' ###### ', ' # ## # ', '########', ' ###### ', ' # ## # ', ' # ## # ', '        '],
  globe: ['  ####  ', ' # ## # ', '#  ##  #', '########', '#  ##  #', ' # ## # ', '  ####  ', '        '],
  eye: ['        ', '  ####  ', ' #    # ', '#  ##  #', '#  ##  #', ' #    # ', '  ####  ', '        '],
  page: ['#####   ', '#   ##  ', '#    ## ', '#     # ', '# ### # ', '#     # ', '# ### # ', '####### '],
  moon: ['  ####  ', ' ###    ', '###     ', '###     ', '###     ', '###     ', ' ###    ', '  ####  '],
  sun: ['#  ##  #', ' #    # ', '  ####  ', '# #### #', '# #### #', '  ####  ', ' #    # ', '#  ##  #'],
  flame: ['   #    ', '   ##   ', '  ###   ', '  ####  ', ' ### ## ', ' ##  ## ', ' ##  ## ', '  ####  '],
  star: ['   ##   ', '   ##   ', '########', ' ###### ', '  ####  ', ' ##  ## ', ' #    # ', '        '],
  calendar: ['# #  # #', '########', '#      #', '# ## # #', '#      #', '# # ## #', '#      #', '########'],
  pumpkin: ['   #    ', '  ##    ', ' ###### ', '# #  # #', '########', '#  ##  #', '# #### #', ' ###### '],
  gift: ['  #  #  ', '   ##   ', '########', '#  ##  #', '########', '#  ##  #', '#  ##  #', '########'],
  undo: ['  #     ', ' ##     ', '####### ', ' ##    #', '  #    #', '       #', '  ##### ', '        '],
  lock: ['  ####  ', ' #    # ', ' #    # ', '########', '###  ###', '###  ###', '########', '        '],
  scale: ['   ##   ', '########', ' #    # ', '###  ###', '###  ###', '   ##   ', '   ##   ', ' ###### '],
  flask: ['  ####  ', '   ##   ', '   ##   ', '  #  #  ', ' #    # ', '# #### #', '########', ' ###### '],
  letters: [' ##     ', '#  #    ', '#  # ## ', '####   #', '#  # ###', '#  ##  #', '#  # ###', '        '],
  squeeze: ['#      #', ' #    # ', '  #  #  ', '########', '########', '  #  #  ', ' #    # ', '#      #'],
  bomb: ['     # #', '    #   ', '  ####  ', ' ###### ', '## #####', '########', ' ###### ', '  ####  '],
  scalpel: ['       #', '      ##', '     ## ', '    ##  ', '   #    ', '  ##    ', ' ##     ', '##      '],
  bolt: ['    ### ', '   ###  ', '  ###   ', ' ###### ', '   ###  ', '  ###   ', ' ##     ', '#       '],
  windows: ['#####   ', '#   #   ', '#  #####', '#  #   #', '####   #', '   #   #', '   #####', '        '],
  hourglass: ['########', ' #    # ', '  #  #  ', '   ##   ', '   ##   ', '  #  #  ', ' ###### ', '########'],
  drop: ['   #    ', '   #    ', '  ###   ', ' #####  ', '### ### ', '####### ', ' #####  ', '  ###   '],
  broom: ['      ##', '     ## ', '    ##  ', '   ##   ', '  ####  ', ' ###### ', '# # # # ', '# # # # '],
  sandwich: ['        ', '  ####  ', ' ###### ', '########', '# # # # ', '########', ' ###### ', '        '],
  bed: ['#       ', '#       ', '###     ', '########', '########', '#      #', '#      #', '        '],
  book: ['######  ', '#    ## ', '# ## ## ', '#    ## ', '# ## ## ', '#    ## ', '####### ', ' ###### '],
  firework: ['#  #  # ', ' # # #  ', '  ###   ', '### ### ', '  ###   ', ' # # #  ', '#  #  # ', '        '],
  cat: ['#     # ', '##   ## ', '####### ', '# ### # ', '####### ', '## # ## ', ' #####  ', '        '],
};

function iconCanvas(doc, name, dot, color = '#fff') {
  const rows = ICONS[name] ?? ICONS.star;
  const canvas = doc.createElement('canvas');
  const dpr = doc.defaultView?.devicePixelRatio || 1;
  const w = rows[0].length + 1;
  const h = rows.length + 1;
  canvas.width = w * dot * dpr;
  canvas.height = h * dot * dpr;
  canvas.style.width = `${w * dot}px`;
  canvas.style.height = `${h * dot}px`;
  const ctx = canvas.getContext('2d');
  ctx.scale(dot * dpr, dot * dpr);
  for (const [fill, off] of [['rgb(0 0 0 / 0.35)', 1], [color, 0]]) {
    ctx.fillStyle = fill;
    rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && ctx.fillRect(x + off, y + off, 1, 1)));
  }
  return canvas;
}

function tile(doc, a, dot, locked) {
  const el = doc.createElement('div');
  el.className = `ach-icon ${a.tier}`;
  el.append(iconCanvas(doc, locked && a.tier === 'secret' ? 'lock' : a.icon, dot));
  return el;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const number = (n) => Math.floor(n).toLocaleString('en');
const hours = (m) => `${Math.floor(m / 60)} h`;
const amount = (a, v) => (a.unit === 'minutes' ? `${hours(v)} / ${hours(a.goal)}` : `${number(v)} / ${number(a.goal)}`);

function when(t) {
  const d = new Date(t);
  const today = new Date();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `Today ${time}`;
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday ${time}`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

// A short 8-bit jingle, made on the spot: a rising arpeggio on a square wave.
let audio = null;
function jingle(win) {
  try {
    audio ??= new (win.AudioContext || win.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t0 = audio.currentTime + 0.02;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'square';
      osc.frequency.value = f;
      const t = t0 + i * 0.075;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.06, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (i === 3 ? 0.35 : 0.09));
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  } catch {}
}

export function createTrophies(root, { sound = false } = {}) {
  const doc = root.ownerDocument;
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'trophy-button';
  button.setAttribute('aria-haspopup', 'dialog');
  button.title = 'Achievements';
  const stack = doc.createElement('div');
  stack.className = 'toast-stack';
  const panel = doc.createElement('div');
  panel.className = 'ach-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Achievements');
  panel.hidden = true;
  root.append(button, stack, panel);

  let state = { unlocked: {}, progress: {} };
  let lastSeq = null; // the newest unlock already handled; null before the first snapshot
  let tab = 'today';
  let shownKey = '';
  let panelKey = '';

  const total = ACHIEVEMENTS.reduce((s, a) => s + a.pts, 0);

  function renderButton() {
    const got = ACHIEVEMENTS.filter((a) => state.unlocked[a.id]).length;
    const key = `${got}`;
    if (key === shownKey) return;
    shownKey = key;
    button.replaceChildren(iconCanvas(doc, 'trophy', 2, '#ffd860'));
    button.insertAdjacentHTML('beforeend', `${got}<small>/ ${ACHIEVEMENTS.length}</small>`);
  }

  function renderPanel() {
    if (panel.hidden) return;
    // Snapshots come with every event: only redrawn when something shown changed.
    const day = new Date().toDateString(); // the Today tab starts over every morning
    const key = JSON.stringify([tab, day, state.unlocked, state.progress]);
    if (key === panelKey) return;
    panelKey = key;
    const scroll = panel.querySelector('.ach-list')?.scrollTop ?? 0;
    const got = ACHIEVEMENTS.filter((a) => state.unlocked[a.id]);
    const score = got.reduce((s, a) => s + a.pts, 0);
    panel.innerHTML = `
      <header><strong>Achievements</strong><span>${got.length} / ${ACHIEVEMENTS.length} · ${score} / ${total} pts</span>
        <button type="button" class="close" aria-label="Close">×</button></header>
      <div class="ach-bar"><i style="width:${(100 * score) / total}%"></i></div>
      <div class="ach-tabs">${TABS.map((p) => `<button type="button" data-tab="${p}" class="${p === tab ? 'on' : ''}">${PERIOD_LABELS[p]}</button>`).join('')}</div>
      <div class="ach-list"></div>`;
    const list = panel.querySelector('.ach-list');
    if (tab === 'today') {
      renderToday(list);
      list.scrollTop = scroll;
      return;
    }
    // One line per achievement, its tiers grouped: the highest reached shows,
    // with the way to the next one.
    const groups = new Map();
    for (const a of ACHIEVEMENTS) if (a.period === tab) groups.set(a.group, [...(groups.get(a.group) ?? []), a]);
    const lines = [...groups.values()].map((tiers) => {
      tiers.sort((x, y) => x.level - y.level);
      const reached = tiers.filter((a) => state.unlocked[a.id]);
      return { tiers, top: reached.at(-1) ?? null, next: tiers.find((a) => !state.unlocked[a.id]) ?? null };
    });
    lines.sort((x, y) => !!y.top - !!x.top);
    for (const { tiers, top, next } of lines) {
      const shown = top ?? next;
      const u = top && state.unlocked[top.id];
      const hidden = !top && shown.tier === 'secret';
      const value = next ? state.progress[next.id] ?? 0 : 0;
      const row = doc.createElement('div');
      row.className = `ach${top ? '' : ' locked'}`;
      row.style.setProperty('--i', list.children.length);
      row.append(tile(doc, shown, 3, !top));
      const name = hidden ? '???' : top ? top.name : shown.baseName;
      const desc = hidden ? 'Secret achievement' : (next ?? top).desc;
      const bar = next?.goal ? `<div class="ach-progress"><i style="width:${Math.min(100, (100 * value) / next.goal)}%"></i></div>` : '';
      const pips = tiers.length > 1
        ? `<span class="pips">${tiers.map((t) => {
          const got = state.unlocked[t.id];
          const tip = `${t.name}: ${t.desc}${got ? ` · ${got.count > 1 ? `${got.count} times` : 'once'}` : ''}`;
          return `<i class="pip ${t.tier}${got ? ' on' : ''}" title="${esc(tip)}"></i>`;
        }).join('')}</span>`
        : '';
      const earned = tiers.filter((t) => state.unlocked[t.id]).reduce((sum, t) => sum + t.pts, 0);
      const pts = tiers.length > 1 ? `${earned} / ${tiers.reduce((sum, t) => sum + t.pts, 0)} pts` : `${shown.pts} pts`;
      const meta = next?.goal ? amount(next, value) : u ? `${when(u.first)}${u.count > 1 ? ` · ×${u.count}` : ''}` : '';
      row.insertAdjacentHTML('beforeend', `<div class="text"><strong>${esc(name)}${pips}</strong><p>${esc(desc)}</p>${bar}</div>
        <div class="meta">${pts}<small>${meta}</small></div>`);
      list.append(row);
    }
    list.scrollTop = scroll;
  }

  // Every tier received today, by itself, the newest first.
  function renderToday(list) {
    const today = new Date().toDateString();
    const received = ACHIEVEMENTS.filter((a) => {
      const u = state.unlocked[a.id];
      return u && new Date(u.last).toDateString() === today;
    }).sort((x, y) => state.unlocked[y.id].last - state.unlocked[x.id].last);
    if (!received.length) {
      list.innerHTML = '<p class="ach-empty">Nothing received yet today. This list starts over every morning.</p>';
      return;
    }
    for (const a of received) {
      const u = state.unlocked[a.id];
      const row = doc.createElement('div');
      row.className = 'ach';
      row.style.setProperty('--i', list.children.length);
      row.append(tile(doc, a, 3, false));
      const time = new Date(u.last).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      const again = u.count > 1 ? ` · ×${u.count}` : '';
      row.insertAdjacentHTML('beforeend', `<div class="text"><strong>${esc(a.name)}</strong><p>${esc(a.desc)}</p></div>
        <div class="meta">${a.pts} pts<small>${time}${again}</small></div>`);
      list.append(row);
    }
  }

  // Toasts wait in a queue while three are already on screen.
  const queue = [];
  function pump() {
    while (queue.length && stack.querySelectorAll('.ach-toast:not(.out)').length < MAX_TOASTS) show(queue.shift());
  }
  function toast(a) {
    queue.push(a);
    pump();
  }

  function show(a) {
    const el = doc.createElement('div');
    el.className = 'ach-toast';
    el.setAttribute('role', 'status');
    const icon = tile(doc, a, 4, false);
    icon.classList.add('shine');
    el.append(icon);
    el.insertAdjacentHTML('beforeend', `<div><div class="kicker">Achievement unlocked</div><strong>${esc(a.name)}</strong><p>${esc(a.desc)}</p></div><div class="pts">+${a.pts}</div>`);
    stack.append(el);
    if (sound) jingle(doc.defaultView ?? window);
    // Its counter shines as long as the toast is up (the trophy button when it
    // has none), the louder the higher the achievement.
    const counter = COUNTER_OF[a.group] && root.querySelector(`.counters .counter.${COUNTER_OF[a.group]}`);
    celebrate(counter || button, TOAST_FOR, effectFor(a));
    setTimeout(() => {
      el.classList.add('out');
      el.addEventListener('animationend', () => el.remove(), { once: true });
      setTimeout(() => el.remove(), 600);
      setTimeout(pump, 400);
    }, TOAST_FOR);
  }

  // Its lines come in one after the other when it opens or changes tab.
  let arriving = 0;
  function arrive() {
    panel.classList.add('arriving');
    clearTimeout(arriving);
    arriving = setTimeout(() => panel.classList.remove('arriving'), 700);
  }

  function open(show) {
    if (show === panel.hidden) play(show ? 'panelOpen' : 'panelClose');
    panel.hidden = !show;
    if (show) arrive();
    panelKey = '';
    button.setAttribute('aria-expanded', String(show));
    renderPanel();
  }

  button.addEventListener('click', () => open(panel.hidden));
  panel.addEventListener('click', (e) => {
    if (e.target.closest('.close')) return open(false);
    const t = e.target.closest('[data-tab]');
    if (t) {
      if (t.dataset.tab !== tab) play('tab');
      tab = t.dataset.tab;
      arrive();
      renderPanel();
      panel.querySelector('.ach-list').scrollTop = 0;
    }
  });
  // A click anywhere else closes it.
  doc.addEventListener('click', (e) => {
    if (!panel.hidden && !e.composedPath().some((el) => el === panel || el === button)) open(false);
  });
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') open(false);
  });

  renderButton();

  return {
    setSound(on) {
      sound = on;
    },
    // The server's achievements: what is unlocked, how far the others are,
    // and the recent unlocks to pop.
    sync(next) {
      if (!next) return;
      state = next;
      const now = Date.now();
      const visible = !root.hidden && doc.visibilityState === 'visible';
      let delay = 0;
      for (const u of next.recent ?? []) {
        if (lastSeq === null || u.seq <= lastSeq) continue;
        const a = ACHIEVEMENTS.find((x) => x.id === u.id);
        if (a && u.first && visible && now - u.at < FRESH) {
          setTimeout(() => toast(a), delay);
          delay += 700;
        }
      }
      lastSeq = Math.max(lastSeq ?? 0, ...(next.recent ?? []).map((u) => u.seq));
      renderButton();
      renderPanel();
    },
    // The demo pops a made-up unlock now and then.
    demoPop() {
      const a = ACHIEVEMENTS[Math.floor(Math.random() * ACHIEVEMENTS.length)];
      state = { ...state, unlocked: { ...state.unlocked, [a.id]: state.unlocked[a.id] ?? { first: Date.now(), last: Date.now(), count: 1 } } };
      toast(a);
      renderButton();
      renderPanel();
    },
  };
}
