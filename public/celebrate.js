// Makes an element shine for a while: a counter whose achievement was just
// unlocked, or the trophy button when the achievement has no counter. The
// higher the achievement, the louder the effect: a gold halo breathing for a
// first tier, then a glint sweeping across, gold sparkles twinkling around,
// the halo with sparkles, and star power, running through the colors, for
// the last tier of a ladder.

const EFFECTS = ['breathe', 'glint', 'sparkles', 'halo', 'star'];
const WITH_SPARKLES = new Set(['sparkles', 'halo']);

// A gold 4-point star, white at its heart.
const STAR = ['  #  ', '  #  ', '#####', '  #  ', '  #  '];
let starUrl = null;
function star(doc) {
  if (starUrl) return starUrl;
  const canvas = doc.createElement('canvas');
  canvas.width = canvas.height = STAR.length;
  const ctx = canvas.getContext('2d');
  STAR.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '#') continue;
      ctx.fillStyle = x === 2 && y === 2 ? '#fff' : '#ffd860';
      ctx.fillRect(x, y, 1, 1);
    }
  });
  return (starUrl = canvas.toDataURL());
}

// Stars popping at random spots along the element's edges until `until`.
function sparkle(el, until, token) {
  const doc = el.ownerDocument;
  const tick = () => {
    if (performance.now() > until || el.dataset.celebration !== token) return;
    const s = doc.createElement('img');
    s.className = 'sparkle';
    s.alt = '';
    s.src = star(doc);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const along = Math.random() * 2 * (w + h);
    const [x, y] = along < w ? [along, -4] : along < w + h ? [w - 2, along - w] : along < 2 * w + h ? [along - w - h, h - 4] : [-6, along - 2 * w - h];
    s.style.left = `${Math.round(x - 5 + (Math.random() - 0.5) * 8)}px`;
    s.style.top = `${Math.round(y - 5 + (Math.random() - 0.5) * 8)}px`;
    el.append(s);
    s.addEventListener('animationend', () => s.remove());
    setTimeout(() => s.remove(), 1000);
    setTimeout(tick, 120 + Math.random() * 120);
  };
  tick();
}

// The effect an achievement deserves, from the quietest to the loudest: a
// ladder's first and last tiers apart, the ones between split in thirds
// (glint, sparkles, halo); a single achievement by its color.
export function effectFor(a) {
  if (a.levels > 1) {
    if (a.level === 1) return 'breathe';
    if (a.level === a.levels) return 'star';
    const third = Math.floor((3 * (a.level - 2)) / (a.levels - 2));
    return ['glint', 'sparkles', 'halo'][Math.min(third, 2)];
  }
  return { bronze: 'breathe', silver: 'sparkles' }[a.tier] ?? 'halo';
}

// Shines `el` for `ms` with an effect, starting with a poke; a new call restarts it.
export function celebrate(el, ms, effect = 'glint') {
  if (!el) return false;
  const win = el.ownerDocument.defaultView ?? window;
  const token = String(Math.random());
  for (const e of EFFECTS) el.classList.remove(`celebrate-${e}`);
  el.classList.remove('poke');
  void el.offsetWidth; // restarts the animations
  el.dataset.celebration = token;
  el.classList.add('celebrating', `celebrate-${effect}`, 'poke');
  const calm = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (WITH_SPARKLES.has(effect) && !calm) sparkle(el, performance.now() + ms, token);
  setTimeout(() => {
    if (el.dataset.celebration !== token) return;
    el.classList.remove('celebrating', `celebrate-${effect}`);
    delete el.dataset.celebration;
  }, ms);
  return true;
}
