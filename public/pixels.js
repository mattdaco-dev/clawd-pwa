import { PALETTES } from './render.js';

export const INK = PALETTES.main;

// rows: one string per row, one key per pixel, '.' for nothing. Keys are INK
// letters, or, with a palette of its own (GBA style, see gba-palette.js), that
// palette's keys: those cells then carry their colour itself.
export function sprite(rows, palette = null) {
  const cells = [];
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '.') cells.push([x, y, palette?.[c] ?? c]);
  }));
  return { cells, w: rows[0].length, h: rows.length };
}

export const colorOf = (c) => (c[0] === '#' ? c : INK[c]);

export function drawSprite(ctx, s, left, top, p) {
  left = Math.round(left);
  top = Math.round(top);
  for (const [x, y, c] of s.cells) {
    ctx.fillStyle = colorOf(c);
    ctx.fillRect(left + x * p, top + y * p, p, p);
  }
}
