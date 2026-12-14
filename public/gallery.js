import { ANIMS, FRAME_H, FRAME_W, GROUPS } from './sprites.js';
import { PALETTES, drawFrame, fitCanvas } from './render.js';
import { MOMENTS, WAYS_IN, WAYS_OUT, momentPreview, ritualPreview } from './live.js';
import { SOUNDS, play } from './sfx.js';

const MAIN = 5;
const SUB = 4;
const GAP = 12;
const PAD = 8;
const PAUSE_FRAMES = 6; // one-shot animations hold their last frame, then replay

export function createGallery(root) {
  const cards = [];
  const rituals = [];

  for (const group of GROUPS) {
    const section = document.createElement('section');
    section.className = 'group';
    section.innerHTML = `<h2>${group.label}</h2><p class="hint">${group.hint}</p>`;
    const grid = document.createElement('div');
    grid.className = 'cards';

    for (const [name, trigger] of group.items) {
      const anim = ANIMS[name];
      const card = document.createElement('article');
      card.className = 'card';
      const canvas = document.createElement('canvas');
      const width = FRAME_W * (MAIN + SUB) + GAP + PAD * 2;
      const height = FRAME_H * MAIN + PAD;
      const ctx = fitCanvas(canvas, width, height);
      card.append(canvas);
      card.insertAdjacentHTML(
        'beforeend',
        `<h3>${anim.label}</h3><p>${trigger}</p>` +
          `<p class="meta">${anim.frames.length} frames · ${anim.fps} fps${anim.loop ? '' : ' · once'}</p>`,
      );
      grid.append(card);
      cards.push({ anim, ctx, width, height });
    }

    section.append(grid);
    root.append(section);
  }

  // Subagents coming and going: the whole scene, rituals included.
  const stageWidth = FRAME_W * (MAIN + SUB) + GAP + PAD * 2;
  const stageHeight = FRAME_H * MAIN + PAD * 4;
  for (const [title, hint, ways, leaving] of [
    ['Subagents arriving', 'SubagentStart: one of these, drawn at random. Main agents always appear in a puff.', WAYS_IN, false],
    ['Subagents leaving', 'SubagentStop, once the report is handed over: one of these, drawn at random.', WAYS_OUT, true],
  ]) {
    const section = document.createElement('section');
    section.className = 'group';
    section.innerHTML = `<h2>${title}</h2><p class="hint">${hint}</p>`;
    const grid = document.createElement('div');
    grid.className = 'cards';
    for (const [way, label] of Object.entries(ways)) {
      const card = document.createElement('article');
      card.className = 'card';
      const canvas = document.createElement('canvas');
      const ctx = fitCanvas(canvas, stageWidth, stageHeight);
      card.append(canvas);
      card.insertAdjacentHTML('beforeend', `<h3>${label}</h3><p class="meta">?${leaving ? 'exit' : 'arrive'}=${way}</p>`);
      grid.append(card);
      const draw = ritualPreview(way, leaving, SUB, stageWidth, stageHeight - PAD * 2);
      rituals.push({ ctx, draw });
    }
    section.append(grid);
    root.append(section);
  }

  // What you do to a Clawd: the pointer, a click, a /clear.
  {
    const section = document.createElement('section');
    section.className = 'group';
    section.innerHTML = '<h2>Pointer and /clear</h2><p class="hint">What happens to a Clawd when you point at it, click it, or clear its conversation.</p>';
    const grid = document.createElement('div');
    grid.className = 'cards';
    for (const [moment, [label, trigger]] of Object.entries(MOMENTS)) {
      const card = document.createElement('article');
      card.className = 'card';
      const canvas = document.createElement('canvas');
      const ctx = fitCanvas(canvas, stageWidth, stageHeight);
      card.append(canvas);
      card.insertAdjacentHTML('beforeend', `<h3>${label}</h3><p>${trigger}</p>`);
      grid.append(card);
      rituals.push({ ctx, draw: momentPreview(moment, SUB, stageWidth, stageHeight - PAD * 2) });
    }
    section.append(grid);
    root.append(section);
  }

  // Every sound, to listen to one by one (even with the setting off).
  {
    const section = document.createElement('section');
    section.className = 'group';
    section.innerHTML = '<h2>Sounds</h2><p class="hint">Little 8-bit sounds for the interface and the Clawds, unless « Interface sounds » is off. Click to listen.</p>';
    const grid = document.createElement('div');
    grid.className = 'cards sounds';
    for (const [name, [label, trigger]] of Object.entries(SOUNDS)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'card sound';
      button.innerHTML = `<h3>${label}</h3><p>${trigger}</p>`;
      button.addEventListener('click', () => play(name, { force: true }));
      grid.append(button);
    }
    section.append(grid);
    root.append(section);
  }

  let raf = 0;
  const t0 = performance.now();

  function tick(now) {
    for (const { anim, ctx, width, height } of cards) {
      const n = anim.frames.length;
      // The first frame's timestamp can precede t0.
      const i = Math.max(0, Math.floor(((now - t0) * anim.fps) / 1000));
      const frame = anim.frames[anim.loop ? i % n : Math.min(i % (n + PAUSE_FRAMES), n - 1)];
      const ground = height - PAD / 2;
      ctx.clearRect(0, 0, width, height);
      drawFrame(ctx, frame, PAD, ground - FRAME_H * MAIN, MAIN, PALETTES.main);
      drawFrame(ctx, frame, PAD + FRAME_W * MAIN + GAP, ground - FRAME_H * SUB, SUB, PALETTES.sub);
    }
    for (const { ctx, draw } of rituals) {
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      draw(ctx, now);
    }
    raf = requestAnimationFrame(tick);
  }

  return {
    show() {
      root.hidden = false;
      if (!raf) raf = requestAnimationFrame(tick);
    },
    hide() {
      root.hidden = true;
      cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}
