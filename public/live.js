import { ANIMS, BALL, FRAME_H, FRAME_W, PASS } from './sprites.js';
import { PALETTES, cycleDone, fitCanvas, frameIndex } from './render.js';
import { DECORS, DEFAULT_SETTINGS } from './decor.js';
import { daylight, drawLight, lightLevel, seasonOf } from './office.js';
import { currentWeather } from './weather.js';
import { HARD_HATS, costumeFor, drawDressed } from './costumes.js';
import { Cat } from './cat.js';
import { worldOfDay } from './outdoors.js';
import { createCounters } from './counters.js';
import { createTrophies } from './trophies.js';
import { ANIM_SOUNDS, play as playSound } from './sfx.js';

// Subagents are drawn one pixel size smaller than their main agent (at 1, both are 1).
const scaleFor = (kind, px) => (kind === 'main' ? px : Math.max(1, px - 1));
const FEET = FRAME_H - 1; // rows from the top of a frame down to below the feet
const CENTER = 15.5; // frame column under the middle of Clawd's body
const HALF_BODY = 10; // body half-width in sprite pixels, arms included
const WALK_SPEED = 7; // sprite pixels per second, at least
const MAX_TRIP = 3; // seconds; long trips walk faster
const SLEEP_AFTER = 120_000;
const SLEEP_AFTER_NIGHT = 30_000; // once night has mostly fallen, by the real sunset

// The scene's clock: local time, or a fixed hour from `?hour=22` (or the demo
// bar) to try the night. Fractions of an hour are minutes: 19.5 is 19:30.
const urlHour = new URLSearchParams(location.search).get('hour');
const forcedHour = urlHour !== null && Number.isFinite(Number(urlHour)) ? Number(urlHour) : null;
function sceneDate(hour = forcedHour) {
  const date = new Date();
  if (hour !== null) date.setHours(Math.floor(hour), Math.round((hour % 1) * 60));
  return date;
}

function sleepAfter() {
  return daylight(sceneDate()).night > 0.5 ? SLEEP_AFTER_NIGHT : SLEEP_AFTER;
}

// Where each state happens in the office, and what is played once there.
// `loose` replaces `anims` when every place at the station is taken.
const WORK = {
  type: { station: 'desk', anims: ['type-front'], loose: ['type-front', 'type-laptop'] },
  search: { station: 'shelf', anims: ['search', 'read'] },
  web: { station: 'shelf', anims: ['globe'] },
  think: { station: 'board', anims: ['think'] },
  // Where it stands: the notes go through a shredder it brings along.
  compact: { station: null, anims: ['compact'] },
};
// Long stretches of work: a yawn at the desk now and then, a coffee every half hour.
const STRETCH_AFTER = 10 * 60_000;
const STRETCH_CHANCE = 0.15;
const BREAK_EVERY = 30 * 60_000;
const BREAK = { station: 'coffee', anims: ['coffee'] };
const WAIT = { station: 'front', anims: ['flag', 'bubble', 'wave'] };
// Building site: the work goes on where the next bricks go; a STOP sign to wait.
const BUILD = { station: 'build', anims: ['hammer'] };
const WAIT_SITE = { station: 'front', anims: ['stop', 'stop', 'bubble'] };
const SLEEP = { station: 'beanbag', anims: ['sleep'] };
const IDLE = [
  [{ station: null, wander: true, anims: ['breathe', 'look'] }, 40],
  [{ station: 'coffee', anims: ['coffee'] }, 25],
  [{ station: 'rug', anims: ['ball', 'dance', 'jump'] }, 30],
  [{ station: 'radio', anims: ['music'] }, 20],
];
const CYCLES = { working: 4, waiting: 3, idle: 2 };
// Two idle Clawds of the same zone may meet on a rug to pass a ball around.
const PAIR_EVERY = 3000; // ms between two pairing attempts in a zone
const PAIR_CHANCE = 0.4;
const PASSES = [6, 12]; // passes before the game ends, drawn at random
const BALL_SPEED = 70; // sprite pixels per second
const EXCHANGES = [4, 8]; // sword exchanges before one of them wins
const DUEL_GAP = 11; // sprite pixels from the middle of the rug to each fencer
const SPARK_MS = 220;
const DELIVERY_MS = 8000; // longest walk to hand a report over
const DANCE_GAP = 12; // sprite pixels from the middle to each dancer
const DANCE_MS = [6000, 10000];
const FIVE_GAP = 10; // sprite pixels from the meeting point to each hand
const FIVE_REACH = 70; // sprite pixels: further away, they celebrate alone
const CHAT_GAP = 12; // sprite pixels from the middle of the counter to each Clawd
const CHAT_TURNS = [5, 9]; // lines before they go back to their business
const CHAT_MS = [1800, 3000]; // how long one of them speaks
const HEAD = 10; // sprite pixels from the feet to the top of the head
// Hops a Clawd makes under the pointer: height in sprite pixels, length in ms.
const HOPS = { hover: { height: 2, ms: 260 }, click: { height: 6, ms: 420 } };
// Picked up with the mouse: held this many sprite pixels above the floor, so
// that it drops a little when let go, then swears for a while.
const HELD_AIR = 8;
const RANT_MS = 2200;
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const REACTION_TTL = 10_000; // a commit or a test run seen later than that is old news

// What a Clawd says over a coffee, one 7x5 picture per bubble.
const SAYINGS = [
  ['.......', '.......', '.K.K.K.', '.......', '.......'],
  ['.RR.RR.', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'],
  ['...K...', '...K...', '...K...', '.......', '...K...'],
  ['..KKK..', '.....K.', '...KK..', '.......', '...K...'],
  ['.Y.Y.Y.', '..YYY..', 'YYYYYYY', '..YYY..', '.Y.Y.Y.'],
  ['.K...K.', '..RKR..', '.RRKRR.', '.RKRKR.', '..RRR..'],
  ['..YYY..', '.YYYYY.', '.YYYYY.', '..YYY..', '..GGG..'],
  ['......P', '.....P.', 'P...P..', '.P.P...', '..P....'],
  ['.L..L..', '..L..L.', 'BBBBB..', 'BBBBB.B', '.BBB...'],
];
const BUBBLE = ['.KKKKKKKKK.', ...Array(7).fill('KWWWWWWWWWK'), '.KKKKKKKKK.'];
// What a dropped Clawd says, comic-book style: 5x5 symbols standing for swear words.
const GRAWLIX = [
  ['.K.K.', 'KKKKK', '.K.K.', 'KKKKK', '.K.K.'],
  ['.KKK.', 'K.K.K', 'K.KKK', 'K....', '.KKK.'],
  ['.KKKK', 'K.K..', '.KKK.', '..K.K', 'KKKK.'],
  ['KK..K', 'KK.K.', '..K..', '.K.KK', 'K..KK'],
  ['..R..', '..R..', '..R..', '.....', '..R..'],
  ['.KKK.', 'K.K.K', 'KKKKK', '.KKK.', '.K.K.'],
  ['...R.', '..R..', '.RRR.', '..R..', '.R...'],
  ['.NNN.', 'N...N', 'N.N.N', 'N..N.', '.NN..'],
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

function weighted(list) {
  let r = Math.random() * list.reduce((sum, [, w]) => sum + w, 0);
  for (const [value, w] of list) if ((r -= w) < 0) return value;
  return list[0][0];
}

// A Clawd in the office: x is the middle of its body, y the line under its feet.
class Critter {
  constructor(kind, scale, x, y) {
    this.kind = kind;
    this.scale = scale;
    this.x = x;
    this.y = y;
    this.dir = 1;
    this.state = null;
    this.activity = null;
    this.idleSince = performance.now();
    this.plan = null;
    this.slot = null;
    this.target = null;
    this.play('arrive', 1, true);
  }

  play(name, cycles = 1, locked = false) {
    // Its voice: set by the live scene, none in the gallery.
    if (ANIM_SOUNDS[name]) this.voice?.(ANIM_SOUNDS[name]);
    this.anim = name;
    this.t0 = performance.now();
    this.cycles = cycles;
    this.locked = locked;
  }

  finished(now) {
    return cycleDone(ANIMS[this.anim], now - this.t0, this.cycles);
  }

  release() {
    if (this.slot) this.slot.occupant = null;
    this.slot = null;
  }

  // The office was rebuilt: forget the old places and pick new ones.
  relocate() {
    this.duo?.quit(this);
    this.slot = null;
    this.plan = null;
    this.target = null;
    this.replan = true;
  }

  // A finished subagent walks up to its main agent and hands its report over
  // before vanishing; gives up after a while if the main agent keeps moving.
  handOver(parent, now) {
    this.duo?.quit(this);
    this.release();
    this.delivering = { parent, until: now + DELIVERY_MS };
    this.locked = false;
    this.toParent();
  }

  toParent() {
    const { parent } = this.delivering;
    const side = Math.sign(this.x - parent.x) || 1;
    // Close enough for the sheet held at arm's length to reach the main agent.
    const gap = HALF_BODY * parent.scale + 12 * this.scale;
    this.walkTo({ x: parent.x + side * gap, y: parent.y }, this.zone);
  }

  deliver(now, dt) {
    const { parent, until } = this.delivering;
    if (parent.leaving || parent.dead || now > until) return this.leave();
    if (this.target) return this.walk(dt);
    if (this.anim !== 'handoff') {
      // The main agent may have moved meanwhile: catch up before handing over.
      if (Math.abs(parent.x - this.x) > (HALF_BODY + 2) * (parent.scale + this.scale) * 1.5) return this.toParent();
      this.dir = parent.x > this.x ? 1 : -1;
      return this.play('handoff');
    }
    if (this.finished(now)) this.leave();
  }

  leave(way = this.kind === 'sub' ? chooseWay(urlExit, EXITS) : 'puff') {
    if (this.leaving) return;
    this.held = null;
    this.fall = null;
    this.airPx = 0;
    this.entrance?.end();
    this.delivering = null;
    this.leaving = true;
    this.duo?.quit(this);
    this.release();
    this.target = null;
    // A subagent leaves one way or another, drawn at random; a main agent vanishes in a puff.
    if (way === 'puff') this.play('leave', 1, true);
    else this.departure = new Departure(this, performance.now(), way);
  }

  update(now, dt, agent, zone) {
    // In the hand, or falling from it: nothing else until it lands.
    if (this.held) return;
    if (this.fall) return this.falling(now);
    // Back from a game over the edge of its zone, it walks home rather than jump there.
    if (!this.away) {
      const bounds = this.duo?.area ?? zone;
      const half = HALF_BODY * this.scale;
      this.x = clamp(this.x, bounds.x0 + half, bounds.x1 - half);
      this.y = clamp(this.y, bounds.y0, bounds.y1);
    }
    if (this.leaving) {
      this.departure?.update(now);
      if (this.departure ? this.departure.done(now) : this.finished(now)) this.dead = true;
      return;
    }
    // A ritual under way: the summoner keeps its arms up, the subagent rises.
    if (this.entrance || this.summoning) return;
    if (this.delivering) return this.deliver(now, dt);
    if (this.locked && !this.finished(now)) return;
    this.locked = false;

    // A tool just failed: a one-off « oops », unless busy walking or playing.
    if (this.errorSeen === undefined) this.errorSeen = agent.errorAt ?? null;
    if (agent.errorAt && agent.errorAt !== this.errorSeen) {
      this.errorSeen = agent.errorAt;
      if (!this.target && !this.duo) return this.play('oops', 1, true);
    }

    // A commit or a test run just ended: its own reaction, once free to play it.
    if (this.reactionSeen === undefined) this.reactionSeen = agent.reaction?.at ?? null;
    if (agent.reaction && agent.reaction.at !== this.reactionSeen && !this.target && !this.duo) {
      this.reactionSeen = agent.reaction.at;
      if (Date.now() - agent.reaction.at < REACTION_TTL) return this.play(agent.reaction.kind, 1, true);
    }

    // On a coffee break, new tools do not call it back to work; only a change of state does.
    if (this.onBreak && agent.state === 'working' && this.state === 'working') this.activity = agent.activity;

    if (agent.state !== this.state || agent.activity !== this.activity) {
      this.duo?.quit(this);
      this.replan = false; // decided right below
      const wasWorking = this.state === 'working';
      if (agent.state !== this.state) this.stateSince = agent.since ?? Date.now();
      this.state = agent.state;
      this.activity = agent.activity;
      if (agent.state === 'idle') {
        this.idleSince = now;
        this.workingSince = null;
        this.lastBreak = null;
      }
      // Waiting for an answer does not end a stretch of work; going idle does.
      if (agent.state === 'working' && !this.workingSince) this.workingSince = now;
      if (wasWorking && agent.state === 'idle') {
        this.target = null;
        this.justDone = now; // the scene may turn this into a high five
        return this.play('celebrate', 1, true);
      }
      return this.decide(now, zone);
    }

    if (this.duo) {
      if (this.target) this.walk(dt);
      return;
    }
    if (this.replan) {
      this.replan = false;
      this.decide(now, zone);
    } else if (this.target) {
      this.walk(dt);
    } else if (this.finished(now)) {
      this.decide(now, zone);
    }
  }

  planFor(now) {
    this.onBreak = false;
    if (this.state === 'working') {
      if (this.zone?.building) return BUILD;
      if (this.workingSince && now - (this.lastBreak ?? this.workingSince) > BREAK_EVERY && this.activity !== 'compact') {
        this.lastBreak = now;
        this.onBreak = true;
        return BREAK;
      }
      return WORK[this.activity] ?? WORK.type;
    }
    if (this.state === 'waiting') return this.zone?.site ? WAIT_SITE : WAIT;
    if (now - this.idleSince > sleepAfter()) return SLEEP;
    return weighted(IDLE);
  }

  decide(now, zone) {
    const plan = this.planFor(now);
    const stay = plan.station && this.plan?.station === plan.station;
    this.plan = plan;
    if (stay && this.slot?.moves) {
      // A place that moves with the work: catch up with it first.
      const spot = this.slot.spot(this.scale);
      if (Math.hypot(spot.x - this.x, spot.y - this.y) > 4 * this.scale) return this.walkTo(spot, zone);
    }
    if (stay) return this.perform();

    this.release();
    if (plan.station) {
      const free = zone.stations[plan.station]?.filter((s) => !s.occupant && (!s.mainOnly || this.kind === 'main')) ?? [];
      this.slot = this.nearParent(free) ?? free[0] ?? null;
      if (this.slot) this.slot.occupant = this;
    }
    if (this.slot) return this.walkTo(this.slot.spot(this.scale), zone);
    if (plan.wander) return this.walkTo(randomSpot(zone, this.scale), zone);
    if (plan.station) return this.walkTo(nearbySpot(this, zone), zone);
    if (this.away) return this.walkTo(this, zone);
    this.perform();
  }

  perform() {
    const anims = this.slot?.anims ?? (!this.slot && this.plan.loose ? this.plan.loose : this.plan.anims);
    let name = pick(anims);
    // Tired after a while at the keyboard: a yawn and a stretch, then back to it.
    const typing = this.plan === WORK.type;
    if (typing && this.workingSince && performance.now() - this.workingSince > STRETCH_AFTER && Math.random() < STRETCH_CHANCE) name = 'stretch';
    if (this.slot) this.dir = this.slot.dir;
    this.play(name, name === 'sleep' ? Infinity : name === 'breathe' || name === 'stretch' ? 1 : CYCLES[this.state]);
  }

  // A subagent takes the free place closest to its main agent, wherever that one is headed.
  nearParent(free) {
    const parent = this.parent;
    if (!parent || parent.leaving || parent.zone !== this.zone || !free.length) return null;
    const at = parent.slot?.spot(parent.scale) ?? parent.target ?? parent;
    const dist = (s) => {
      const spot = s.spot(this.scale);
      return Math.hypot(spot.x - at.x, spot.y - at.y);
    };
    return free.reduce((best, s) => (dist(s) < dist(best) ? s : best));
  }

  walkTo(spot, zone) {
    this.away = false; // the target is inside `zone`
    const half = HALF_BODY * this.scale;
    this.target = { x: clamp(spot.x, zone.x0 + half, zone.x1 - half), y: clamp(spot.y, zone.y0, zone.y1) };
    const dist = Math.hypot(this.target.x - this.x, this.target.y - this.y);
    this.speed = Math.max(WALK_SPEED * this.scale, dist / MAX_TRIP);
    if (Math.abs(this.target.x - this.x) > 1) this.dir = this.target.x > this.x ? 1 : -1;
    this.play('walk', Infinity);
  }

  walk(dt) {
    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    const dist = Math.hypot(dx, dy);
    const step = (this.speed * dt) / 1000;
    if (dist > step) {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      return;
    }
    this.x = this.target.x;
    this.y = this.target.y;
    this.target = null;
    if (this.delivering) {
      this.play('breathe', Infinity);
    } else if (this.duo) {
      this.dir = this.duoDir;
      this.play(this.watching ? 'cheer' : this.duo.ready, Infinity);
    } else {
      this.perform();
    }
  }

  // Centre of the ball in its hands, as drawn by « pass-throw ».
  hands(y) {
    const fx = this.dir > 0 ? PASS.x : FRAME_W - PASS.x;
    return { x: this.x + (fx - CENTER) * this.scale, y: this.y + (y - FEET) * this.scale };
  }

  // A hop when the pointer comes over it, a jump when it is clicked.
  bounce(kind, now) {
    this.voice?.(kind === 'click' ? 'boing' : 'hover');
    this.hop = { start: now, ...HOPS[kind] };
  }

  // Picked up by the scruff: drops whatever it was doing and struggles.
  grab() {
    this.duo?.quit(this);
    this.release();
    this.target = null;
    this.fall = null;
    this.hop = null;
    this.held = true;
    this.voice?.('grab');
    this.play('struggle', Infinity, true);
  }

  // Follows the pointer, which pinches the top of its head; x, y stay the spot
  // on the floor right under it, HELD_AIR sprite pixels below its feet.
  carry(x, y) {
    if (Math.abs(x - this.x) > 3 * this.scale) this.dir = x > this.x ? 1 : -1;
    this.x = x;
    this.y = y + (HEAD + HELD_AIR) * this.scale;
    this.airPx = HELD_AIR * this.scale;
  }

  // Let go: falls, with gravity, to the nearest spot of its zone.
  drop(now, zone) {
    if (!this.held) return 0;
    this.held = null;
    const half = HALF_BODY * this.scale;
    const to = { x: clamp(this.x, zone.x0 + half, zone.x1 - half), y: clamp(this.y, zone.y0, zone.y1) };
    const feet = this.y - this.airPx;
    const ms = clamp(Math.sqrt(Math.abs(to.y - feet)) * 28, 160, 650);
    this.fall = { start: now, ms, x0: this.x, y0: this.y, feet0: feet, to };
    this.voice?.('fall');
    return ms;
  }

  falling(now) {
    const { start, ms, x0, y0, feet0, to } = this.fall;
    const p = clamp((now - start) / ms, 0, 1);
    this.x = x0 + (to.x - x0) * p;
    this.y = y0 + (to.y - y0) * p;
    this.airPx = this.y - (feet0 + (to.y - feet0) * p * p);
    if (p < 1) return;
    this.fall = null;
    this.airPx = 0;
    this.away = false;
    this.voice?.('thud');
    this.replan = true; // back to what it was doing once it has had its say
    this.play('grumble', 1, true);
  }

  // How high it is off the floor, in sprite pixels.
  lift(now) {
    if (!this.hop) return 0;
    const p = (now - this.hop.start) / this.hop.ms;
    if (p >= 1 || p < 0) {
      this.hop = null;
      return 0;
    }
    return Math.round(Math.sin(p * Math.PI) * this.hop.height);
  }

  draw(ctx, now) {
    // Still under the floor of the portal, or partly out of it.
    const rise = this.entrance?.rise(now) ?? 1;
    if (!rise) return;
    const anim = ANIMS[this.anim];
    const frame = anim.frames[frameIndex(anim, now - this.t0)];
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const exit = this.departure;
    const flying = this.entrance?.drawBody;
    if (frame.length && rise === 1 && !exit && !flying) {
      ctx.fillStyle = 'rgb(61 57 41 / 0.08)';
      ctx.beginPath();
      ctx.ellipse(x, y, 7.5 * this.scale, 1.6 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shaking its head while a /clear wipes its memory.
    const shake = this.shakeUntil > now && now >= (this.shakeFrom ?? 0) ? Math.round(Math.sin(now / 22) * 1.5) * this.scale : 0;
    const left = Math.round(this.x - CENTER * this.scale) + shake;
    const palette = exit?.palette(now) ?? (this.entrance?.redEyes(now) ? RED_EYES : PALETTES[this.kind]);
    const paint = (sunk) => drawDressed(ctx, frame, left, y - FEET * this.scale + sunk, this.scale, palette, this.dir < 0, this.costume);
    if (exit) return exit.drawBody(ctx, now, paint);
    if (flying) return this.entrance.drawBody(ctx, now, paint);
    if (rise < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - FRAME_W * this.scale, y - FRAME_H * this.scale, 2 * FRAME_W * this.scale, FRAME_H * this.scale);
      ctx.clip();
    }
    paint((Math.round((1 - rise) * BURIED) - (rise === 1 ? this.lift(now) : 0)) * this.scale - Math.round(this.airPx ?? 0));
    if (rise < 1) ctx.restore();
  }
}

// A dropped Clawd swears at you once it has landed: a speech bubble of
// comic-book symbols, shuffled every few hundred ms, shaking at first.
const RANT_W = 23;
const RANT_BUBBLE = ['.' + 'K'.repeat(RANT_W - 2) + '.', ...Array(7).fill('K' + 'W'.repeat(RANT_W - 2) + 'K'), '.' + 'K'.repeat(RANT_W - 2) + '.'];

class Rant {
  constructor(critter, start) {
    this.critter = critter;
    this.start = start;
    this.over = false;
    this.words = [];
    this.wordsAt = -Infinity;
  }

  update(now) {
    const c = this.critter;
    if (now - this.start > RANT_MS || c.held || c.leaving || c.dead) this.over = true;
  }

  drawOver(ctx, now) {
    if (now < this.start) return;
    const c = this.critter;
    const s = c.scale;
    if (now - this.wordsAt > 320) {
      this.wordsAt = now;
      const last = this.words;
      const fresh = GRAWLIX.filter((g) => !last.includes(g));
      this.words = Array.from({ length: 3 }, () => fresh.splice(Math.floor(Math.random() * fresh.length), 1)[0]);
    }
    const shake = now - this.start < 700 ? Math.round(Math.sin(now / 30)) * s : 0;
    const left = Math.round(c.x + c.dir * 4 * s - (RANT_W / 2) * s) + shake;
    const top = Math.round(c.y - (HEAD + 4 + RANT_BUBBLE.length) * s);
    const ink = PALETTES.main;
    const cell = (i, j, key) => {
      ctx.fillStyle = ink[key];
      ctx.fillRect(left + i * s, top + j * s, s, s);
    };
    const stampAt = (rows, x, y) => rows.forEach((row, j) => [...row].forEach((k, i) => k !== '.' && cell(x + i, y + j, k)));
    stampAt(RANT_BUBBLE, 0, 0);
    this.words.forEach((g, k) => stampAt(g, 3 + k * 6, 2));
    // Tail pointing down at its mouth, on its side of the bubble.
    const tx = Math.round(RANT_W / 2 - c.dir * 4);
    const h = RANT_BUBBLE.length;
    cell(tx, h - 1, 'W');
    cell(tx - 1, h, 'K');
    cell(tx, h, 'W');
    cell(tx + 1, h, 'K');
    cell(tx - c.dir, h + 1, 'K');
  }
}

// A /clear: a thought bubble full of code lines appears over the Clawd, an
// eraser sweeps across it while the Clawd shakes its head, then the empty
// bubble shrinks away. Times in ms; sizes in sprite pixels.
const WIPE = { grow: 200, sweep: 450, erased: 1100, end: 1450 };
const BUBBLE_W = 22;
const BUBBLE_H = 12;
// The code in the bubble: per line, its indent and the length of its words.
const THOUGHTS = [[0, [5, 3, 6]], [3, [4, 7]], [3, [6, 2, 4]]];
const INK = { outline: '#3d3929', fill: '#ffffff', code: '#a8a49a', key: '#7a8fd6', eraser: '#f4a0a8', eraserDark: '#b85c68', band: '#5c7ad6' };

class MemoryWipe {
  constructor(critter, now) {
    this.critter = critter;
    this.t0 = now;
    this.over = false;
    critter.shakeUntil = now + WIPE.erased;
    critter.shakeFrom = now + WIPE.sweep;
  }

  update(now) {
    const c = this.critter;
    if (now - this.t0 > WIPE.end || c.dead || c.leaving) this.over = true;
  }

  drawOver(ctx, now) {
    const t = now - this.t0;
    const c = this.critter;
    const u = c.scale;
    // Grows in, holds, shrinks away once erased.
    const k = t < WIPE.grow ? t / WIPE.grow : t > WIPE.erased ? Math.max(0, 1 - (t - WIPE.erased) / (WIPE.end - WIPE.erased)) : 1;
    if (k <= 0) return;
    const w = Math.max(4, Math.round(BUBBLE_W * k));
    const h = Math.max(3, Math.round(BUBBLE_H * k));
    const cx = Math.round(c.x);
    const bottom = Math.round(c.y - (HEAD + 6) * u);
    const left = cx - Math.round((w * u) / 2);
    const top = bottom - h * u;
    const box = (x, y, bw, bh, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, bw * u, bh * u);
    };
    // Two small bubbles lead from the head up to the big one.
    box(cx + 2 * u, bottom + 2 * u, 2, 2, INK.outline);
    box(cx + 4 * u, bottom + 4 * u, 1, 1, INK.outline);
    // The bubble: a rounded box, dark outline, white inside.
    box(left + u, top, w - 2, h, INK.outline);
    box(left, top + u, w, h - 2, INK.outline);
    box(left + u, top + u, w - 2, h - 2, INK.fill);
    if (k < 1) return;
    // The eraser's column, from the left edge to the right one.
    const p = Math.min(1, Math.max(0, (t - WIPE.sweep) / (WIPE.erased - WIPE.sweep - 100)));
    const eraseX = left + u + Math.round(p * (w - 2) * u);
    THOUGHTS.forEach(([indent, words], row) => {
      let x = left + (3 + indent) * u;
      const y = top + (3 + row * 3) * u;
      words.forEach((len, i) => {
        for (let j = 0; j < len; j++) {
          const px = x + j * u;
          if (px >= eraseX && px < left + (w - 2) * u) box(px, y, 1, 1, i === 0 && row === 0 ? INK.key : INK.code);
        }
        x += (len + 1) * u;
      });
    });
    // The eraser itself while it sweeps, slightly tilted, bobbing on the lines.
    if (t >= WIPE.sweep && p < 1) {
      const ex = eraseX - 2 * u;
      const ey = top + (2 + Math.round(Math.abs(Math.sin(t / 45)) * 2)) * u;
      box(ex, ey, 4, 6, INK.eraserDark);
      box(ex, ey, 4, 4, INK.eraser);
      box(ex, ey + 4 * u, 4, 1, INK.band);
    }
  }
}

// Subagents come and go through the floor. Coming, they are summoned: their
// main agent raises its arms, a pentacle draws itself beside it, and they rise
// out of it, eyes red, among small flames. Going, they sink into a bottomless
// hole, burn down to ashes, or are sucked into a whirling portal.
// Times in ms from the start of each ritual.
const RITUAL = { circle: 700, star: 1500, risen: 2700, flames: 3100, redEyes: 3400, end: 3800 };
const EXIT_TIMES = {
  hell: { open: 600, sink: 700, sunk: 1900, shut: 2400, end: 2500 },
  burn: { ignite: 200, flare: 900, burnt: 1600, out: 2100, end: 3200 },
  vortex: { open: 500, pull: 600, gone: 1500, shut: 1700, end: 2000 },
  portal: { fire: 375, hit: 575, open: 775, jump: 850, sunk: 1550, shut: 1850, end: 2000 },
};
// Subagents arrive and leave one of these ways, drawn at random; `?arrive=summon`
// or `?exit=burn` (any of them, `puff` for the classic one) always plays the same, to try it.
const ARRIVALS = ['puff', 'summon', 'egg', 'portal'];
const EXITS = ['puff', ...Object.keys(EXIT_TIMES)];
const urlArrive = new URLSearchParams(location.search).get('arrive');
const urlExit = new URLSearchParams(location.search).get('exit');
const chooseWay = (forced, ways) => (ways.includes(forced) ? forced : pick(ways));
const PENTACLE_R = 13; // sprite pixels, half the width of the circle
const SLANT = 0.42; // the circle lies on the floor, seen from above at a slant
const PORTAL_GAP = 24; // sprite pixels from the summoner to the middle of the portal
const BURIED = 18; // sprite pixels the subagent starts below the floor, hat included
const PENTACLE = '#d62a1e';
const PENTACLE_DARK = '#5e0d0a';
const RED_EYES = { ...PALETTES.sub, E: '#ff2a1a' };
const CHARRED = { ...PALETTES.sub, C: '#8a5a48', E: '#ff2a1a' };
const FLAMES = [
  ['.Y.', 'YY.', 'YoY', 'ooR', '.R.'],
  ['..Y', '.YY', 'YoY', 'Roo', '.R.'],
  ['.Y.', '.YY', 'YoY', 'oRo', '.R.'],
];
// The hole a subagent sinks into: half-width and half-height, in sprite pixels.
const HOLE_RX = 11;
const HOLE_RY = 4.5;
// Cracks in the floor around the hole once it is wide open.
const CRACKS = [[12, 0], [13, -1], [14, -1], [15, -2], [-12, 1], [-13, 1], [-14, 2], [-15, 2], [4, -5], [5, -6], [-6, 5], [-7, 6], [-7, 7]];
const HOLE = { rim: '#2a170c', lip: '#4a2c18', wall: '#3a2214', wallDark: '#24140a', void: '#070304', ember: '#3a0806' };
// Left column of each flame burning a subagent, from the middle of its body.
const PYRE = [-8, -5, -2, 1, 4, 7];
const ASHES = ['..GKG..', '.GLGKG.', 'KGGLGGK'];
// The whirling portal: its rings from the outside in, half-widths and colours.
const VORTEX_RINGS = [[7, 10, '#3b1452'], [5.5, 8, '#7a2fb0'], [4, 6, '#d62a1e'], [2.5, 4, '#ff8a3a']];

// The pixels of the circle, then of the star, in the order they are drawn.
function trace(points) {
  const out = [];
  for (const [x, y] of points) {
    const p = [Math.round(x), Math.round(y)];
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) out.push(p);
  }
  return out;
}
const STAR_TIPS = Array.from({ length: 5 }, (_, k) => {
  const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
  return [PENTACLE_R * Math.cos(a), PENTACLE_R * SLANT * Math.sin(a)];
});
const CIRCLE = trace(Array.from({ length: 200 }, (_, i) => {
  const a = -Math.PI / 2 + (i / 200) * 2 * Math.PI;
  return [PENTACLE_R * Math.cos(a), PENTACLE_R * SLANT * Math.sin(a)];
}));
const STAR = trace([0, 2, 4, 1, 3].flatMap((k, i, order) => {
  const [ax, ay] = STAR_TIPS[k];
  const [bx, by] = STAR_TIPS[order[(i + 1) % 5]];
  return Array.from({ length: 40 }, (_, j) => [ax + ((bx - ax) * j) / 40, ay + ((by - ay) * j) / 40]);
}));

const ease = (t) => 1 - (1 - t) ** 2;
const progress = (t, from, to) => clamp((t - from) / (to - from), 0, 1);

// The circle and the star, each drawn as far as `circle` and `star` (0 to 1).
function paintPentacle(ctx, x, y, s, circle, star) {
  const pixels = [
    ...CIRCLE.slice(0, Math.round(CIRCLE.length * circle)),
    ...STAR.slice(0, Math.round(STAR.length * star)),
  ];
  ctx.fillStyle = PENTACLE_DARK;
  for (const [px, py] of pixels) ctx.fillRect(x + px * s, y + (py + 1) * s, s, s);
  ctx.fillStyle = PENTACLE;
  for (const [px, py] of pixels) ctx.fillRect(x + px * s, y + py * s, s, s);
}

// The dark hole in the middle of the pentacle, `open` from 0 to 1.
function paintOpening(ctx, x, y, s, open) {
  if (open <= 0) return;
  ctx.fillStyle = 'rgb(40 4 4 / 0.85)';
  ctx.beginPath();
  ctx.ellipse(x, y - s, 8 * s * open, 3 * s * open, 0, 0, Math.PI * 2);
  ctx.fill();
}

// A hole opening in the floor, seen from above: a dark rim, lighter where the
// floor broke in front, the inner wall at the back, and no bottom but a faint
// red far below. `open` from 0 to 1.
function paintHole(ctx, x, y, s, open) {
  if (open <= 0) return;
  const rx = HOLE_RX * open;
  const ry = HOLE_RY * open;
  const inside = (dx, dy, a, b) => a > 0 && b > 0 && (dx / a) ** 2 + (dy / b) ** 2 <= 1;
  for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
    for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
      if ((dx / (rx + 0.5)) ** 2 + (dy / (ry + 0.5)) ** 2 >= 1) continue;
      let c = HOLE.void;
      if (!inside(dx, dy, rx - 0.5, ry - 0.5)) c = dy > 0 ? HOLE.lip : HOLE.rim;
      else if (!inside(dx, dy - 1, rx - 0.5, ry - 0.5)) c = HOLE.wall;
      else if (!inside(dx, dy - 2, rx - 0.5, ry - 0.5)) c = HOLE.wallDark;
      else if (inside(dx, dy - 1, rx * 0.35, ry * 0.35)) c = HOLE.ember;
      ctx.fillStyle = c;
      ctx.fillRect(x + dx * s, y + dy * s, s, s);
    }
  }
  if (open < 0.9) return;
  ctx.fillStyle = HOLE.rim;
  for (const [dx, dy] of CRACKS) ctx.fillRect(x + dx * s, y + dy * s, s, s);
}

// One flame standing on (x, y), its bottom `rows` rows only.
function paintFlame(ctx, x, y, s, flame, rows) {
  for (let j = Math.max(0, flame.length - rows); j < flame.length; j++) {
    [...flame[j]].forEach((c, i) => {
      if (c === '.') return;
      ctx.fillStyle = PALETTES.main[c];
      ctx.fillRect(x + i * s, y + (j - flame.length) * s, s, s);
    });
  }
}

// Flames on the tips of the star: the back ones, or the front ones.
function paintTipFlames(ctx, x, y, s, t, rows, front) {
  if (rows <= 0) return;
  STAR_TIPS.forEach(([tx, ty], k) => {
    if ((ty > 0) !== front) return;
    paintFlame(ctx, x + (Math.round(tx) - 1) * s, y + Math.round(ty) * s, s, FLAMES[(Math.floor(t / 110) + k) % FLAMES.length], rows);
  });
}

// A soft light added over the scene, night included, like the lamps.
function paintGlow(ctx, x, y, r, rgb, alpha, squash) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.scale(1, squash);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgb(${rgb} / ${alpha})`);
  g.addColorStop(1, `rgb(${rgb} / 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
}

// Where the portal opens beside the summoner: the side it faces, the other one,
// then in front of it, unless another portal of its own is already there.
function portalSpot(summoner, zone, entrances) {
  const s = summoner.scale;
  const half = HALF_BODY * s;
  const taken = entrances.filter((m) => m.summoner === summoner);
  const spots = [
    { x: summoner.x + summoner.dir * PORTAL_GAP * s, y: summoner.y },
    { x: summoner.x - summoner.dir * PORTAL_GAP * s, y: summoner.y },
    { x: summoner.x, y: summoner.y + 16 * s },
  ];
  for (const spot of spots) {
    spot.x = clamp(spot.x, zone.x0 + half, zone.x1 - half);
    spot.y = clamp(spot.y, zone.y0, zone.y1);
    const roomy = Math.hypot(spot.x - summoner.x, spot.y - summoner.y) > 12 * s;
    if (roomy && !taken.some((m) => Math.hypot(m.x - spot.x, m.y - spot.y) < PENTACLE_R * s)) return spot;
  }
  return null;
}

// A ritual draws on the floor, among what stands (back to front) and over the night.
class Summon {
  constructor(summoner, sub, spot) {
    this.summoner = summoner;
    this.sub = sub;
    this.x = Math.round(spot.x);
    this.y = Math.round(spot.y);
    this.t0 = null; // once the summoner is ready
    sub.x = this.x;
    sub.y = this.y;
    sub.entrance = this;
    sub.play('emerge', Infinity, true);
  }

  update(now) {
    if (this.over) return;
    const { summoner } = this;
    if (summoner.leaving || summoner.dead) return this.end();
    if (this.t0 === null) {
      // A main agent that just appeared finishes its own entrance first.
      if (summoner.anim === 'arrive' && !summoner.finished(now)) return;
      // Nor while in your hand, falling from it, or swearing about it.
      if (summoner.held || summoner.fall || (summoner.anim === 'grumble' && !summoner.finished(now))) return;
      this.t0 = now;
      summoner.duo?.quit(summoner);
      summoner.release();
      summoner.plan = null;
      summoner.target = null;
      summoner.dir = Math.sign(this.x - summoner.x) || summoner.dir;
      summoner.summoning = (summoner.summoning ?? 0) + 1;
      summoner.play(this.pose, Infinity, true);
    }
    const t = now - this.t0;
    const T = this.times;
    if (t >= (T.risen ?? T.land) && this.sub.anim !== 'breathe') this.sub.play('breathe', Infinity, true);
    if (t >= T.end) this.end();
  }

  get times() {
    return RITUAL;
  }

  get pose() {
    return 'summon';
  }

  end() {
    if (this.over) return;
    this.over = true;
    const { summoner, sub } = this;
    sub.entrance = null;
    sub.locked = false;
    if (sub.anim === 'emerge') sub.play('arrive', 1, true);
    if (this.t0 === null) return;
    summoner.summoning -= 1;
    if (summoner.summoning || summoner.leaving) return;
    summoner.locked = false;
    summoner.replan = true;
  }

  // 0 while the pentacle is drawn, up to 1 once the subagent stands on it.
  rise(now) {
    if (this.t0 === null) return 0;
    return ease(progress(now - this.t0, RITUAL.star, RITUAL.risen));
  }

  redEyes(now) {
    return this.t0 === null || now - this.t0 < RITUAL.redEyes;
  }

  fade(t) {
    return 1 - progress(t, RITUAL.flames, RITUAL.end);
  }

  drawFloor(ctx, now) {
    if (this.t0 === null || this.over) return;
    const t = now - this.t0;
    const s = this.sub.scale;
    ctx.save();
    ctx.globalAlpha = this.fade(t);
    paintOpening(ctx, this.x, this.y, s, Math.min(progress(t, RITUAL.circle, RITUAL.star), 1 - progress(t, RITUAL.risen, RITUAL.flames)));
    paintPentacle(ctx, this.x, this.y, s, progress(t, 0, RITUAL.circle), progress(t, RITUAL.circle, RITUAL.star));
    ctx.restore();
  }

  // Flames on the tips of the star while the subagent comes out, the back ones
  // behind it, the front ones in front.
  sceneItems() {
    return [false, true].map((front) => ({
      y: this.y + (front ? 0.5 : -0.5),
      draw: (ctx, now) => {
        if (this.t0 === null || this.over) return;
        const t = now - this.t0;
        // They flare up, then die down.
        const rows = Math.round(FLAMES[0].length * Math.min(progress(t, RITUAL.star, RITUAL.star + 250), 1 - progress(t, RITUAL.risen, RITUAL.flames)));
        paintTipFlames(ctx, this.x, this.y, this.sub.scale, t, rows, front);
      },
    }));
  }

  drawOver(ctx, now) {
    if (this.t0 === null || this.over) return;
    const t = now - this.t0;
    const glow = Math.min(progress(t, 0, RITUAL.star), this.fade(t)) * (0.85 + 0.15 * Math.sin(t / 60));
    paintGlow(ctx, this.x, this.y, PENTACLE_R * this.sub.scale * 1.6, '255 60 30', 0.35 * glow, SLANT * 1.5);
  }
}

// Portal gun: a shot opens a portal standing on the floor, blue to come in,
// orange to go.
const PORTAL_BLUE = { glow: '#a8e4ff', rim: PALETTES.main.e, deep: '#0c3d6e', spark: '#7fd0ff', rgb: '39 167 255' };
const PORTAL_ORANGE = { glow: '#ffd9a0', rim: PALETTES.main.f, deep: '#9a4a0c', spark: '#ffc067', rgb: '255 154 31' };
// A portal seen from the side: half-width and half-height, in sprite pixels.
const STANDING_RX = 4;
const STANDING_RY = 9;
const LANDING = 14; // sprite pixels from a portal to where the subagent stops
// The tip of the gun in the « portal-blue » and « portal-orange » frames.
const GUN_MUZZLE = { x: 30, y: 15 };
const GUN_IN = { fire: 375, hit: 600, open: 800, out: 850, land: 1500, shut: 1800, end: 2000 };

function muzzle(c) {
  return { x: c.x + c.dir * (GUN_MUZZLE.x + 0.5 - CENTER) * c.scale, y: c.y + (GUN_MUZZLE.y + 0.5 - FEET) * c.scale };
}

// An oval of half-sizes (w, h): a pale halo, a bright rim and a dark middle
// where sparks turn. `open` from 0 to 1.
function paintGunPortal(ctx, x, y, s, w, h, open, colors, t) {
  if (open <= 0) return;
  const rx = w * open;
  const ry = h * open;
  const d = (dx, dy, a, b) => (dx / a) ** 2 + (dy / b) ** 2;
  for (let dy = -Math.ceil(ry) - 1; dy <= Math.ceil(ry) + 1; dy++) {
    for (let dx = -Math.ceil(rx) - 1; dx <= Math.ceil(rx) + 1; dx++) {
      const outer = d(dx, dy, rx + 1.5, ry + 1.2);
      if (outer >= 1) continue;
      let c = colors.glow;
      if (d(dx, dy, rx + 0.5, ry + 0.5) < 1) c = colors.rim;
      if (d(dx, dy, rx - 0.7, ry - 0.7) < 1) {
        // Sparks turning around the middle.
        const turn = (Math.atan2(dy / ry, dx / rx) / (2 * Math.PI) + t / 900) * 6;
        c = d(dx, dy, rx - 2, ry - 1.6) >= 1 && turn - Math.floor(turn) < 0.35 ? colors.spark : colors.deep;
      }
      ctx.fillStyle = c;
      ctx.fillRect(x + dx * s, y + dy * s, s, s);
    }
  }
}

// The shot, from the muzzle to the floor, `p` from 0 to 1, with a short trail.
function paintShot(ctx, from, to, s, p, colors) {
  if (p <= 0 || p >= 1) return;
  for (let k = 3; k >= 0; k--) {
    const q = Math.max(0, p - k * 0.06);
    const x = Math.round(from.x + (to.x - from.x) * q);
    const y = Math.round(from.y + (to.y - from.y) * q);
    ctx.fillStyle = k ? colors.glow : '#ffffff';
    const size = k ? s : 2 * s;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
  }
  paintGlow(ctx, from.x + (to.x - from.x) * p, from.y + (to.y - from.y) * p, 6 * s, colors.rgb, 0.6, 1);
}

// The main agent shoots a blue portal standing on the floor; the subagent
// walks out of it, away from the main agent.
class GunIn extends Summon {
  constructor(shooter, sub, spot) {
    super(shooter, sub, spot);
    this.side = Math.sign(this.x - shooter.x) || 1;
    sub.x = this.x + this.side * LANDING * sub.scale;
    sub.dir = this.side;
    sub.play('walk', Infinity, true);
  }

  // Middle of the portal, its bottom on the floor.
  get middle() {
    return { x: this.x, y: this.y - STANDING_RY * this.sub.scale };
  }

  get times() {
    return GUN_IN;
  }

  get pose() {
    return 'portal-blue';
  }

  rise() {
    return 1;
  }

  redEyes() {
    return false;
  }

  opening(t) {
    return Math.min(ease(progress(t, GUN_IN.hit, GUN_IN.open)), 1 - progress(t, GUN_IN.land, GUN_IN.shut));
  }

  // paint() draws the subagent where it stops; it comes out of the portal's
  // plane, the part still behind it unseen.
  drawBody(ctx, now, paint) {
    if (this.t0 === null) return;
    const t = now - this.t0;
    if (t < GUN_IN.out) return;
    const { sub, side } = this;
    const s = sub.scale;
    const start = this.x - side * (HALF_BODY + 2) * s;
    const at = start + (sub.x - start) * ease(progress(t, GUN_IN.out, GUN_IN.land));
    ctx.save();
    ctx.beginPath();
    ctx.rect(side > 0 ? this.x : this.x - 4 * FRAME_W * s, sub.y - 2 * FRAME_H * s, 4 * FRAME_W * s, 3 * FRAME_H * s);
    ctx.clip();
    ctx.translate(Math.round(at - sub.x), Math.round(this.y - sub.y));
    paint(0);
    ctx.restore();
  }

  drawFloor() {}

  // The portal stands just behind the subagent stepping out of it.
  sceneItems() {
    return [{
      y: this.y - 0.5,
      draw: (ctx, now) => {
        if (this.t0 === null || this.over) return;
        const t = now - this.t0;
        const { x, y } = this.middle;
        paintGunPortal(ctx, x, y, this.sub.scale, STANDING_RX, STANDING_RY, this.opening(t), PORTAL_BLUE, t);
      },
    }];
  }

  drawOver(ctx, now) {
    if (this.t0 === null || this.over) return;
    const t = now - this.t0;
    const s = this.sub.scale;
    if (t >= GUN_IN.fire && t < GUN_IN.hit) {
      this.from ??= muzzle(this.summoner);
      paintShot(ctx, this.from, this.middle, s, progress(t, GUN_IN.fire, GUN_IN.hit), PORTAL_BLUE);
    }
    const { x, y } = this.middle;
    paintGlow(ctx, x, y, STANDING_RY * s * 1.6, PORTAL_BLUE.rgb, 0.35 * this.opening(t), 1.4);
  }
}

// A subagent hatches like a virtual pet: an egg drops onto the floor with a
// little bounce, rocks while it cracks, then bursts; its top flies off and the
// subagent jumps out. Times in ms.
const HATCH = { land: 300, bounce: 480, crack: [900, 1400, 1800], burst: 2000, end: 3300 };
const EGG_DROP = 8; // sprite pixels it falls from
// When it rocks: start, end, ms per sway.
const ROCKS = [[600, 850, 80], [1100, 1350, 80], [1550, 1950, 50]];
// 12x15, lit from the top left: o outline, h highlight, w shell, s shade, p spot.
const EGG = [
  '....oooo....',
  '...owwwwo...',
  '..owhwwwwo..',
  '..ohwwwwwo..',
  '.owhwwppwso.',
  '.owwwwppwso.',
  'owwwwwwwwwso',
  'owppwwwwwwso',
  'owppwwwwwsso',
  'owwwwwwpwsso',
  'owwwwwwppsso',
  '.owwwwwwwso.',
  '.owwwwwwsso.',
  '..osssssso..',
  '...oooooo...',
];
const EGG_INK = { o: '#4a3a2a', h: '#ffffff', w: '#fbf6e8', s: '#ddd2b8', p: '#e8906c' };
// The zigzag crack: its row in each column, and the order it spreads in, from the middle out.
const CRACK = [7, 7, 8, 7, 8, 7, 8, 7, 8, 7, 8, 8];
const CRACK_ORDER = [5, 6, 4, 7, 3, 8, 2, 9, 1, 10];
const CRACK_STEPS = [3, 6, 10];

// The whole egg, or the piece above or below the crack, with `cracks` of it shown.
function paintEgg(ctx, left, top, s, part, cracks) {
  const shown = new Set(CRACK_ORDER.slice(0, cracks));
  EGG.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '.') return;
    const below = y >= CRACK[x];
    if ((part === 'top' && below) || (part === 'bottom' && !below)) return;
    const cracked = y === CRACK[x] && (shown.has(x) || part !== 'all');
    ctx.fillStyle = cracked ? EGG_INK.o : EGG_INK[c];
    ctx.fillRect(left + x * s, top + y * s, s, s);
  }));
}

class Hatch {
  constructor(sub, now) {
    this.sub = sub;
    this.t0 = now;
    this.side = Math.random() < 0.5 ? -1 : 1; // where the top of the shell flies
    sub.entrance = this;
    sub.play('breathe', Infinity, true);
  }

  // Where the subagent stands, kept inside its zone meanwhile.
  get x() {
    return Math.round(this.sub.x);
  }

  get y() {
    return Math.round(this.sub.y);
  }

  update(now) {
    if (this.over) return;
    const t = now - this.t0;
    if (t >= HATCH.burst && !this.hatched) {
      this.hatched = true;
      this.sub.play('celebrate', 1, true);
    }
    if (t >= HATCH.end) this.end();
  }

  end() {
    if (this.over) return;
    this.over = true;
    this.sub.entrance = null;
    this.sub.locked = false;
  }

  rise(now) {
    return now - this.t0 >= HATCH.burst ? 1 : 0;
  }

  redEyes() {
    return false;
  }

  // Sprite pixels above the floor: falling, then a small bounce.
  lift(t) {
    if (t < HATCH.land) return Math.round(EGG_DROP * (1 - (t / HATCH.land) ** 2));
    return Math.round(2 * Math.sin(Math.PI * progress(t, HATCH.land, HATCH.bounce)));
  }

  sway(t) {
    for (const [from, to, ms] of ROCKS) if (t >= from && t < to) return Math.floor((t - from) / ms) % 2 ? 1 : -1;
    return 0;
  }

  left(t) {
    return this.x + (this.sway(t) - 6) * this.sub.scale;
  }

  drawFloor(ctx, now) {
    const t = now - this.t0;
    if (this.over || t >= HATCH.end - 400) return;
    const s = this.sub.scale;
    const near = 1 - this.lift(t) / (EGG_DROP + 2);
    ctx.fillStyle = `rgb(61 57 41 / ${0.15 * near})`;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, 5.5 * s * (0.6 + 0.4 * near), 1.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  sceneItems() {
    const s = this.sub.scale;
    return [
      // The egg, then the bottom of its shell in front of the subagent.
      {
        y: this.y + 0.5,
        draw: (ctx, now) => {
          const t = now - this.t0;
          if (this.over) return;
          const top = this.y - (EGG.length + this.lift(t)) * s;
          if (t < HATCH.burst) {
            const cracks = CRACK_STEPS[HATCH.crack.filter((at) => t >= at).length - 1] ?? 0;
            return paintEgg(ctx, this.left(t), top, s, 'all', cracks);
          }
          ctx.save();
          ctx.globalAlpha = 1 - progress(t, HATCH.end - 700, HATCH.end - 300);
          paintEgg(ctx, this.left(t), top, s, 'bottom');
          ctx.restore();
        },
      },
      // The top of the shell, flying off.
      {
        y: this.y + 1,
        draw: (ctx, now) => {
          const dt = now - this.t0 - HATCH.burst;
          if (this.over || dt < 0) return;
          ctx.save();
          ctx.globalAlpha = 1 - progress(dt, 300, 600);
          const dx = Math.round(this.side * dt * 0.012);
          const dy = Math.round(-dt * 0.03 + (dt * 0.0095) ** 2);
          paintEgg(ctx, this.left(0) + dx * s, this.y - EGG.length * s + dy * s, s, 'top');
          ctx.restore();
        },
      },
    ];
  }

  // A burst of sparkles as it hatches.
  drawOver(ctx, now) {
    const dt = now - this.t0 - HATCH.burst;
    if (this.over || dt < 0 || dt > 350) return;
    const s = this.sub.scale;
    const reach = 4 + Math.round(dt / 50);
    ctx.fillStyle = PALETTES.main.Y;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI;
      ctx.fillRect(this.x + Math.round(Math.cos(a) * (reach + 4)) * s, this.y - 8 * s + Math.round(Math.sin(a) * reach) * s, s, s);
    }
  }
}

// A subagent leaving in a ritual rather than a puff. Its main
// agent, if free and around, raises a hand to dismiss it.
class Departure {
  constructor(sub, now, kind) {
    this.sub = sub;
    this.kind = kind;
    this.t0 = now;
    this.x = Math.round(sub.x);
    this.y = Math.round(sub.y);
    this.s = sub.scale;
    this.side = sub.dir;
    sub.play({ hell: 'farewell', portal: 'portal-orange' }[kind] ?? 'panic', Infinity, true);
    if (kind === 'portal') {
      // The orange portal opens a little ahead, inside its zone.
      const half = HALF_BODY * this.s;
      const zone = sub.zone ?? { x0: -Infinity, x1: Infinity };
      this.gate = Math.round(clamp(this.x + this.side * LANDING * this.s, zone.x0 + half, zone.x1 - half));
    }
    const parent = sub.parent;
    if (parent && !parent.leaving && !parent.target && !parent.duo && !parent.locked && !parent.summoning && parent.zone === sub.zone) {
      parent.dir = Math.sign(this.x - parent.x) || parent.dir;
      parent.play('dismiss', 1, true);
    }
  }

  get times() {
    return EXIT_TIMES[this.kind];
  }

  update(now) {
    // The portal is open: it hops in.
    if (this.kind === 'portal' && now - this.t0 >= this.times.jump && this.sub.anim !== 'walk') this.sub.play('walk', Infinity, true);
  }

  done(now) {
    return now - this.t0 >= this.times.end;
  }

  palette(now) {
    const t = now - this.t0;
    if (this.kind === 'hell') return t >= this.times.open ? RED_EYES : PALETTES.sub;
    if (this.kind === 'burn') return t >= this.times.flare - 300 ? CHARRED : t >= this.times.ignite ? RED_EYES : PALETTES.sub;
    return PALETTES.sub;
  }

  // Middle of the whirling portal, beside the subagent's head.
  get portal() {
    return { x: this.x + this.side * 16 * this.s, y: this.y - 9 * this.s };
  }

  // paint(sunk) draws the subagent, `sunk` pixels lower.
  drawBody(ctx, now, paint) {
    const t = now - this.t0;
    const T = this.times;
    const { s, x, y } = this;
    ctx.save();
    if (this.kind === 'hell') {
      // Falls in, faster and faster, hidden by the front edge of the hole.
      const p = progress(t, T.sink, T.sunk);
      const lip = Math.floor(HOLE_RY - 1) * s;
      if (p < 1) {
        ctx.beginPath();
        ctx.rect(x - FRAME_W * s, y - FRAME_H * s, 2 * FRAME_W * s, FRAME_H * s + lip);
        ctx.clip();
        paint(Math.round(p * p * (BURIED + HOLE_RY)) * s);
      }
    } else if (this.kind === 'burn') {
      // Burns away from the feet up.
      const p = progress(t, T.flare - 300, T.burnt);
      if (p < 1) {
        ctx.beginPath();
        ctx.rect(x - FRAME_W * s, y - FRAME_H * s, 2 * FRAME_W * s, FRAME_H * s - Math.round(p * BURIED) * s);
        ctx.clip();
        paint(0);
      }
    } else if (this.kind === 'portal') {
      // Hops through the standing portal, the part past its plane unseen.
      const p = progress(t, T.jump, T.sunk);
      if (p < 1) {
        const side = this.side;
        ctx.beginPath();
        ctx.rect(side > 0 ? this.gate - 4 * FRAME_W * s : this.gate, y - 2 * FRAME_H * s, 4 * FRAME_W * s, 3 * FRAME_H * s);
        ctx.clip();
        const end = this.gate + side * (HALF_BODY + 2) * s;
        const at = x + (end - x) * p * p;
        const hop = 4 * Math.sin(Math.PI * Math.min(p / 0.8, 1));
        ctx.translate(Math.round(at - this.sub.x), -Math.round(hop) * s);
        paint(0);
      }
    } else {
      // Pulled into the portal, spinning, stretched and shrinking.
      const p = progress(t, T.pull, T.gone) ** 2;
      if (p < 1) {
        const { x: px, y: py } = this.portal;
        const pivot = { x, y: y - 5 * s };
        const stretch = Math.sin(Math.PI * p);
        ctx.translate(pivot.x + (px - pivot.x) * p, pivot.y + (py - pivot.y) * p);
        ctx.rotate(this.side * p * 2.5 * Math.PI);
        ctx.scale((1 - p) * (1 + 0.6 * stretch), (1 - p) * (1 - 0.2 * stretch));
        ctx.translate(-pivot.x, -pivot.y);
        paint(0);
      }
    }
    ctx.restore();
  }

  // How open the hole is, 0 to 1.
  gap(t) {
    const T = this.times;
    return Math.min(ease(progress(t, 0, T.open)), 1 - progress(t, T.sunk, T.shut));
  }

  drawFloor(ctx, now) {
    const t = now - this.t0;
    if (this.kind === 'hell') paintHole(ctx, this.x, this.y, this.s, this.gap(t));
  }

  // Middle of the standing orange portal.
  get gateMiddle() {
    return { x: this.gate, y: this.y - STANDING_RY * this.s };
  }

  gateOpening(t) {
    const T = this.times;
    return Math.min(ease(progress(t, T.hit, T.open)), 1 - progress(t, T.sunk, T.shut));
  }

  sceneItems() {
    if (this.kind === 'hell') return [];
    if (this.kind === 'portal') {
      return [{
        y: this.y - 0.5,
        draw: (ctx, now) => {
          const t = now - this.t0;
          const { x, y } = this.gateMiddle;
          paintGunPortal(ctx, x, y, this.s, STANDING_RX, STANDING_RY, this.gateOpening(t), PORTAL_ORANGE, t);
        },
      }];
    }
    if (this.kind === 'burn') return [{ y: this.y + 0.5, draw: (ctx, now) => this.drawPyre(ctx, now) }];
    // The portal hangs behind the subagent.
    return [{ y: this.y - 0.5, draw: (ctx, now) => this.drawVortex(ctx, now) }];
  }

  // How high the fire stands, 0 to 1.
  fire(t) {
    const T = this.times;
    return Math.min(ease(progress(t, T.ignite, T.flare)), 1 - progress(t, T.burnt, T.out));
  }

  // Flames climbing over the subagent, then ashes and a wisp of smoke.
  drawPyre(ctx, now) {
    const t = now - this.t0;
    const T = this.times;
    const { s, x, y } = this;
    const fire = this.fire(t);
    if (fire > 0) {
      PYRE.forEach((dx, k) => {
        // Taller in the middle, each column flickering on its own.
        const height = fire * (16 - Math.abs(dx + 1) + 2 * Math.sin(t / 90 + k * 1.7));
        for (let j = 0; j * 4 < height; j++) {
          const flame = FLAMES[(Math.floor(t / 100) + k + j) % FLAMES.length];
          paintFlame(ctx, x + dx * s, y - j * 4 * s, s, flame, Math.min(flame.length, Math.ceil(height - j * 4)));
        }
      });
    }
    if (t < T.burnt) return;
    ctx.save();
    ctx.globalAlpha = 1 - progress(t, T.end - 700, T.end);
    ASHES.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return;
      ctx.fillStyle = PALETTES.main[c];
      ctx.fillRect(x + (i - 3) * s, y + (j - ASHES.length) * s, s, s);
    }));
    for (let i = 0; i < 3; i++) {
      const age = t - T.burnt - i * 250;
      if (age < 0) continue;
      ctx.globalAlpha = Math.max(0, 1 - age / 1100) * 0.8;
      ctx.fillStyle = PALETTES.main[i % 2 ? 'G' : 'L'];
      const drift = Math.round(2 * Math.sin(age / 200 + i));
      ctx.fillRect(x + (drift - 1) * s, y - Math.round(4 + age / 60) * s, 2 * s, 2 * s);
    }
    ctx.restore();
  }

  // How open the portal is, 0 to 1.
  opening(t) {
    const T = this.times;
    return Math.min(ease(progress(t, 0, T.open)), 1 - progress(t, T.gone, T.shut));
  }

  // A vertical whirl: a dark middle and rings of dashes turning both ways.
  drawVortex(ctx, now) {
    const t = now - this.t0;
    const o = this.opening(t);
    if (o <= 0) return;
    const { s } = this;
    const { x, y } = this.portal;
    const [rx, ry] = VORTEX_RINGS[0];
    ctx.fillStyle = '#14040e';
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx / (rx * o)) ** 2 + (dy / (ry * o)) ** 2 <= 1) ctx.fillRect(x + dx * s, y + dy * s, s, s);
      }
    }
    VORTEX_RINGS.forEach(([a, b, color], k) => {
      ctx.fillStyle = color;
      const turn = (t / 500) * (k % 2 ? -1 : 1);
      for (let i = 0; i < 64; i++) {
        const angle = (i / 64) * 2 * Math.PI;
        if (((i / 64) * 3 + turn + 10) % 1 < 0.3) continue;
        ctx.fillRect(x + Math.round(Math.cos(angle) * a * o) * s, y + Math.round(Math.sin(angle) * b * o) * s, s, s);
      }
    });
  }

  drawOver(ctx, now) {
    const t = now - this.t0;
    const T = this.times;
    const { s } = this;
    const flicker = 0.85 + 0.15 * Math.sin(t / 60);
    // A faint red rising from the depths.
    if (this.kind === 'hell') return paintGlow(ctx, this.x, this.y, HOLE_RX * s * 1.4, '255 40 20', 0.2 * this.gap(t) * flicker, SLANT);
    if (this.kind === 'portal') {
      this.from ??= muzzle(this.sub);
      const { x, y } = this.gateMiddle;
      if (t >= T.fire) paintShot(ctx, this.from, { x, y }, s, progress(t, T.fire, T.hit), PORTAL_ORANGE);
      return paintGlow(ctx, x, y, STANDING_RY * s * 1.6, PORTAL_ORANGE.rgb, 0.35 * this.gateOpening(t), 1.4);
    }
    if (this.kind === 'burn') {
      return paintGlow(ctx, this.x, this.y - 8 * s, 20 * s, '255 150 50', 0.45 * this.fire(t) * flicker, 1);
    }
    const { x, y } = this.portal;
    paintGlow(ctx, x, y, 16 * s, '170 70 255', 0.4 * this.opening(t), 1.3);
    // It shuts with a flash: rays of light, out then back in.
    const flash = progress(t, T.gone, T.end);
    if (flash <= 0 || flash >= 1) return;
    const reach = Math.round(1 + 6 * Math.sin(Math.PI * flash));
    for (const [dx, dy] of [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]) {
      for (let k = 1; k <= reach; k++) {
        ctx.fillStyle = k < reach / 2 ? '#ffffff' : PALETTES.main.Y;
        ctx.fillRect(x + dx * k * s, y + dy * k * s, s, s);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - s, y - s, 3 * s, 3 * s);
    paintGlow(ctx, x, y, 20 * s, '255 255 230', 0.4 * Math.sin(Math.PI * flash), 1);
  }
}

// A game between two Clawds on a rug, the left one facing right. Subclasses
// say where they stand (spots), what they show on arrival (ready), how a round
// goes (play) and how it ends (finale).
class Duo {
  constructor(players, slots) {
    this.players = players;
    this.watchers = [];
    this.slots = slots;
    this.watchable = true;
    // Without a decor, Clawds of two sessions may play together: the game
    // spans both zones.
    this.area = union(players[0].zone, players[1].zone);
    for (const c of players) c.release();
    for (const slot of slots) slot.occupant = this;
    const spots = this.spots(slots);
    this.places = spots;
    players.forEach((c, i) => {
      c.locked = false;
      c.plan = null;
      c.duo = this;
      c.duoDir = i === 0 ? 1 : -1;
      c.walkTo(spots[i], this.area);
    });
  }

  update(now) {
    if (this.over) return;
    if (!this.started) {
      // Wait until both stand on their spot.
      if (this.players.some((c) => c.target)) return;
      this.started = true;
    }
    this.play(now);
  }

  // A third Clawd comes to watch from beside one of the players.
  watch(c) {
    const side = this.watchers.some((w) => w.watchSide === 1) ? -1 : 1;
    // From the planned spots: a player may still be stepping around.
    const outer = side > 0 ? this.places[1] : this.places[0];
    c.release();
    c.locked = false;
    c.plan = null;
    c.duo = this;
    c.watching = true;
    c.watchSide = side;
    c.duoDir = -side;
    this.watchers.push(c);
    this.area = union(this.area, c.zone);
    c.walkTo({ x: outer.x + side * 28 * c.scale, y: outer.y + 6 * c.scale }, this.area);
  }

  // Someone is called away: a watcher just leaves, a player ends the game.
  quit(c) {
    if (!c.watching) return this.end(false);
    this.watchers = this.watchers.filter((w) => w !== c);
    c.away = c.zone !== this.area;
    c.duo = null;
    c.watching = false;
    c.target = null;
    c.plan = null;
    c.replan = true;
  }

  // played: the game reached its end; otherwise one of them was called away.
  end(played) {
    if (this.over) return;
    this.over = true;
    for (const slot of this.slots) if (slot.occupant === this) slot.occupant = null;
    for (const c of this.watchers) {
      // Only those who got there in time cheer; the others just go on.
      const arrived = !c.target;
      c.away = c.zone !== this.area;
      c.duo = null;
      c.watching = false;
      c.target = null;
      c.plan = null;
      if (c.leaving) continue;
      if (played && arrived) c.play('celebrate', 1, true);
      else c.replan = true;
    }
    for (const c of this.players) {
      c.away = c.zone !== this.area;
      c.duo = null;
      c.target = null;
      c.plan = null;
      if (c.leaving) continue;
      c.dir = c.duoDir;
      if (played) this.finale(c);
      else c.replan = true;
    }
  }

  // Back-to-front key for what the game draws itself: in front of both players.
  get y() {
    return Math.max(...this.players.map((c) => c.y)) + 1;
  }

  draw() {}

  // Drawn over the whole scene, night included, like the names.
  drawOver() {}
}

const union = (a, b) => (a === b ? a : {
  x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1),
});

// Without a decor there is no rug nor radio: two Clawds meet halfway, on three
// spots like a rug's, left to right.
const MEET_GAP = 22; // sprite pixels from the middle to each end
function meetingSpots([a, b]) {
  const x = (a.x + b.x) / 2;
  const y = (a.y + b.y) / 2;
  return [-1, 0, 1].map((side) => ({ occupant: null, spot: (scale) => ({ x: x + side * MEET_GAP * scale, y }) }));
}

const between = ([lo, hi]) => lo + Math.floor(Math.random() * (hi - lo + 1));

// Passing a ball from the left spot of the rug to the right one and back.
class BallGame extends Duo {
  static place(zone, players) {
    return freeRug(zone, players);
  }

  constructor(players, slots) {
    super(players, slots);
    this.ready = 'pass-ready';
    this.passes = between(PASSES);
    this.holder = null;
    this.ball = null;
  }

  spots(slots) {
    return this.players.map((c, i) => slots[i === 0 ? 0 : slots.length - 1].spot(c.scale));
  }

  play(now) {
    if (!this.holder) return this.serve(this.players[Math.floor(Math.random() * 2)], now);
    if (this.ball) {
      if (now - this.ball.t0 < this.ball.ms) return;
      this.ball = null;
      if (--this.passes <= 0) return this.end(true);
      return this.serve(this.other(this.holder), now);
    }
    const anim = ANIMS['pass-throw'];
    if ((now - this.holder.t0) * anim.fps / 1000 < PASS.releaseFrame) return;
    const from = this.holder.hands(PASS.releaseY);
    const to = this.other(this.holder).hands(PASS.catchY);
    const scale = Math.min(...this.players.map((c) => c.scale));
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    this.ball = { from, to, scale, t0: now, ms: Math.max(500, (dist / (BALL_SPEED * scale)) * 1000), arc: dist * 0.35 };
    this.holder.play('pass-ready', Infinity);
  }

  other(player) {
    return this.players.find((c) => c !== player);
  }

  // The catcher gets the ball: frame 0 of « pass-throw » holds it.
  serve(player, now) {
    this.holder = player;
    player.dir = player.duoDir;
    player.play('pass-throw');
    player.t0 = now;
  }

  finale(c) {
    c.play('jump', 1, true);
  }

  end(played) {
    this.ball = null;
    super.end(played);
  }

  draw(ctx, now) {
    if (!this.ball) return;
    const { from, to, scale, t0, ms, arc } = this.ball;
    const t = Math.min(1, (now - t0) / ms);
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t - arc * 4 * t * (1 - t);
    const left = Math.round(x - 2 * scale);
    const top = Math.round(y - 2 * scale);
    BALL.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return;
      ctx.fillStyle = c === 'W' ? '#ffffff' : '#e5484d';
      ctx.fillRect(left + i * scale, top + j * scale, scale, scale);
    }));
  }
}

// Sword fight in the middle of the rug: exchanges of strike and parry, the
// last one to attack wins and the other one sits down, dizzy.
class SwordDuel extends Duo {
  static place(zone, players) {
    return freeRug(zone, players);
  }

  constructor(players, slots) {
    super(players, slots);
    this.ready = 'sword-guard';
    this.exchanges = between(EXCHANGES);
    this.attacker = players[Math.floor(Math.random() * 2)];
    this.next = 0;
    this.spark = null;
  }

  spots(slots) {
    const scale = Math.min(...this.players.map((c) => c.scale));
    const middle = slots[Math.floor(slots.length / 2)].spot(scale);
    return this.players.map((c, i) => ({ x: middle.x + (i === 0 ? -1 : 1) * DUEL_GAP * c.scale, y: middle.y }));
  }

  play(now) {
    const [a, b] = [this.attacker, this.players.find((c) => c !== this.attacker)];
    if (!this.clash) {
      if (!this.next) this.next = now + 600;
      if (now < this.next) return;
      for (const c of this.players) c.dir = c.duoDir;
      a.play('sword-strike');
      b.play('sword-block');
      a.t0 = b.t0 = now;
      this.clash = { hit: false };
      return;
    }
    const anim = ANIMS['sword-strike'];
    if (!this.clash.hit && (now - a.t0) * anim.fps / 1000 >= 3) {
      this.clash.hit = true;
      const scale = Math.min(a.scale, b.scale);
      // Where the blades meet: level with the hands, halfway between them.
      this.spark = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 8 * scale, scale, t0: now };
    }
    if (!a.finished(now)) return;
    this.clash = null;
    if (--this.exchanges <= 0) {
      this.winner = a;
      return this.end(true);
    }
    for (const c of this.players) c.play('sword-guard', Infinity);
    this.next = now + 300 + Math.random() * 700;
    if (Math.random() < 0.6) this.attacker = b;
  }

  finale(c) {
    if (c === this.winner) c.play('sword-win', 2, true);
    else c.play('sword-lose', 4, true);
  }

  draw(ctx, now) {
    if (!this.spark) return;
    const { x, y, scale, t0 } = this.spark;
    const t = (now - t0) / SPARK_MS;
    if (t >= 1) return (this.spark = null);
    // A star that bursts out then fades: centre, then rays one cell further each step.
    const reach = 1 + Math.floor(t * 3);
    ctx.fillStyle = t < 0.5 ? '#ffffff' : '#f2c14e';
    const cell = (i, j) => ctx.fillRect(Math.round(x + (i - 0.5) * scale), Math.round(y + (j - 0.5) * scale), scale, scale);
    if (t < 0.4) cell(0, 0);
    ctx.fillStyle = '#f2c14e';
    for (let k = 1; k <= reach; k++) {
      cell(k, 0); cell(-k, 0); cell(0, k); cell(0, -k);
      if (k < reach) { cell(k, k); cell(-k, -k); cell(k, -k); cell(-k, k); }
    }
  }
}

// Done with its work, a Clawd meets an idle one halfway for a high five.
class HighFive extends Duo {
  constructor(players) {
    super(players, []);
    this.ready = 'breathe';
  }

  spots() {
    const [a, b] = this.players;
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    return this.players.map((c, i) => ({ x: x + (i === 0 ? -1 : 1) * FIVE_GAP * c.scale, y }));
  }

  play(now) {
    if (!this.slapping) {
      this.slapping = true;
      for (const c of this.players) {
        c.dir = c.duoDir;
        c.play('high-five');
        c.t0 = now;
      }
      return;
    }
    if (this.players.every((c) => c.finished(now))) this.end(true);
  }

  finale(c) {
    c.replan = true;
  }
}

// Dancing face to face in front of a radio, in step.
class DanceDuo extends Duo {
  static place(zone, players) {
    return freeRadio(zone, players);
  }

  constructor(players, slots) {
    super(players, slots);
    this.ready = 'breathe';
    this.until = 0;
  }

  spots(slots) {
    const scale = Math.min(...this.players.map((c) => c.scale));
    const at = slots.map((s) => s.spot(scale));
    const x = at.reduce((sum, a) => sum + a.x, 0) / at.length;
    const y = Math.max(...at.map((a) => a.y)) + 14 * scale;
    return this.players.map((c, i) => ({ x: x + (i === 0 ? -1 : 1) * DANCE_GAP * c.scale, y }));
  }

  play(now) {
    if (!this.until) {
      this.until = now + DANCE_MS[0] + Math.random() * (DANCE_MS[1] - DANCE_MS[0]);
      for (const c of this.players) {
        c.dir = c.duoDir;
        c.play('duo-dance', Infinity);
        c.t0 = now;
      }
      return;
    }
    if (now >= this.until) this.end(true);
  }

  finale(c) {
    c.play('jump', 1, true);
  }
}

// Chatting over a coffee in front of the counter: they take turns, the one
// speaking shows what it says in a bubble, the other nods and sips.
class CoffeeChat extends Duo {
  static place(zone, players) {
    return freeCounter(zone, players);
  }

  constructor(players, slots) {
    super(players, slots);
    this.ready = 'coffee';
    this.watchable = false; // nobody stands around a private conversation
    this.turns = between(CHAT_TURNS);
    this.speaker = null;
    this.until = 0;
    this.bubble = null;
  }

  spots([counter]) {
    const scale = Math.min(...this.players.map((c) => c.scale));
    const { x, y } = counter.spot(scale);
    return this.players.map((c, i) => ({ x: x + (i === 0 ? -1 : 1) * CHAT_GAP * c.scale, y }));
  }

  play(now) {
    if (now < this.until) return;
    if (this.speaker && --this.turns <= 0) return this.end(true);
    // Mostly a reply, sometimes a follow-up from the same one.
    const other = this.players.find((c) => c !== this.speaker);
    this.speaker = !this.speaker ? pick(this.players) : Math.random() < 0.75 ? other : this.speaker;
    for (const c of this.players) {
      c.dir = c.duoDir;
      c.play(c === this.speaker ? 'coffee-talk' : 'coffee-listen', Infinity);
      c.t0 = now;
    }
    const ms = CHAT_MS[0] + Math.random() * (CHAT_MS[1] - CHAT_MS[0]);
    this.until = now + ms;
    const last = this.bubble?.saying;
    this.bubble = { who: this.speaker, saying: pick(SAYINGS.filter((s) => s !== last)), from: now + 200, to: now + ms - 350 };
  }

  finale(c) {
    c.play('coffee', 1, true);
  }

  // A speech bubble over the speaker's head, its tail pointing down at it.
  drawOver(ctx, now) {
    const b = this.bubble;
    if (!b || now < b.from || now > b.to) return;
    const c = b.who;
    const s = c.scale;
    const ink = PALETTES.main;
    const left = Math.round(c.x + c.dir * 3 * s - (BUBBLE[0].length / 2) * s);
    const top = Math.round(c.y - (HEAD + 3 + BUBBLE.length) * s);
    const cell = (i, j, key) => {
      ctx.fillStyle = ink[key];
      ctx.fillRect(left + i * s, top + j * s, s, s);
    };
    const stampAt = (rows, x, y) => rows.forEach((row, j) => [...row].forEach((k, i) => k !== '.' && cell(x + i, y + j, k)));
    stampAt(BUBBLE, 0, 0);
    stampAt(b.saying, 2, 2);
    // Tail on the speaker's side of the bubble.
    const t = Math.round(BUBBLE[0].length / 2 - c.dir * 3);
    const h = BUBBLE.length;
    cell(t, h - 1, 'W');
    cell(t - 1, h, 'K');
    cell(t, h, 'W');
    cell(t + 1, h, 'K');
    cell(t - c.dir, h + 1, 'K');
  }
}

const GAMES = [BallGame, SwordDuel, DanceDuo, CoffeeChat];

// Idle Clawds free to start a game: not walking, not asleep, not already playing.
function available(critter, now) {
  return !critter.leaving && !critter.duo && !critter.locked && !critter.target &&
    critter.state === 'idle' && critter.plan && critter.plan !== SLEEP && now - critter.idleSince < sleepAfter();
}

// A rug with nobody on it but the players (spots come in threes, left to right).
function freeRug(zone, players) {
  const spots = zone.stations.rug ?? [];
  for (let i = 0; i + 2 < spots.length; i += 3) {
    const rug = spots.slice(i, i + 3);
    if (rug.every((s) => !s.occupant || players.includes(s.occupant))) return rug;
  }
  return null;
}

// A coffee counter free but for the players, its machine included.
function freeCounter(zone, players) {
  for (const counter of zone.stations.chat ?? []) {
    const spots = [counter, counter.near];
    if (spots.every((s) => !s.occupant || players.includes(s.occupant))) return spots;
  }
  return null;
}

// A radio whose two listening spots are free but for the players (spots come in pairs).
function freeRadio(zone, players) {
  const spots = zone.stations.radio ?? [];
  for (let i = 0; i + 1 < spots.length; i += 2) {
    const radio = spots.slice(i, i + 2);
    if (radio.every((s) => !s.occupant || players.includes(s.occupant))) return radio;
  }
  return null;
}

function randomSpot(zone, scale) {
  const half = HALF_BODY * scale;
  return {
    x: zone.x0 + half + Math.random() * Math.max(0, zone.x1 - zone.x0 - 2 * half),
    y: zone.y0 + Math.random() * Math.max(0, zone.y1 - zone.y0),
  };
}

// A few steps away, for when every place at a station is taken.
function nearbySpot(critter, zone) {
  const angle = Math.random() * Math.PI * 2;
  const dist = (16 + Math.random() * 24) * critter.scale;
  return { x: critter.x + Math.cos(angle) * dist, y: clamp(critter.y + Math.sin(angle) * dist * 0.6, zone.y0, zone.y1) };
}

// The card shown when a Clawd is clicked.
const STATE_LABELS = { working: 'Working', waiting: 'Waiting for input', idle: 'Idle' };
const ACTIVITY_LABELS = {
  type: 'writing',
  search: 'reading, searching',
  web: 'on the web',
  think: 'thinking',
  compact: 'compacting the context',
  flag: 'asking for permission',
  bubble: 'waiting for an answer',
};
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function duration(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

function cardHtml(c) {
  const a = c.info;
  const now = Date.now();
  const rows = [];
  const row = (label, value) => rows.push(`<dt>${label}</dt><dd>${value}</dd>`);
  if (a.dir) row('Folder', `<code>${esc(a.dir)}</code>`);
  if (a.kind === 'sub') row('Started by', esc(a.parentLabel));
  if (a.kind === 'sub' && a.name) row('Type', esc(a.type));
  let state = STATE_LABELS[a.state] ?? esc(a.state);
  if (c.plan === SLEEP) state += ' (asleep)';
  else if (c.onBreak) state += ' (coffee break)';
  row('State', state);
  const doing = [ACTIVITY_LABELS[a.activity], a.tool && `<code>${esc(a.tool)}</code>`].filter(Boolean).join(' · ');
  if (a.state !== 'idle' && doing) row('Doing', doing);
  if (c.stateSince) row('For', duration(now - c.stateSince));
  if (a.startedAt) row(a.kind === 'sub' ? 'Running for' : 'Session open for', duration(now - a.startedAt));
  if (a.subagents?.length) row('Subagents', a.subagents.map((sub) => esc(sub.type)).join(', '));
  if (a.lastError) row('Last error', `${a.lastError.tool ? `<code>${esc(a.lastError.tool)}</code> · ` : ''}${duration(now - a.lastError.at)} ago`);
  return `
    <header><strong>${esc(a.label)}</strong>${a.kind === 'sub' ? ' <small>subagent</small>' : ''}
      <button type="button" class="rename" title="Rename" aria-label="Rename">✎</button>
      <button type="button" class="close" aria-label="Close">×</button></header>
    <dl>${rows.join('')}</dl>`;
}

const planKey = (plan) => (plan ? `${plan.files}:${plan.lang}:${plan.dirs.map((d) => d.name).join(',')}:${plan.heavy.join(',')}:${plan.top.length}` : '');

// Flattens a server snapshot into one entry per agent, main agents first.
function agentsOf(snapshot) {
  const agents = [];
  snapshot.sessions.forEach((s, zone) => {
    const label = s.name || s.id.slice(0, 8);
    agents.push({ ...s, key: s.id, kind: 'main', label, zone });
    for (const sub of s.subagents) {
      agents.push({ ...sub, key: `${s.id}/${sub.id}`, parent: s.id, parentLabel: label, kind: 'sub', label: sub.name || sub.type, zone });
    }
  });
  return agents;
}

// One scene: fed by the server snapshots, or by a demo model (see demo.js) when
// `demo` is set.
// The ways subagents come and go, for the gallery.
export const WAYS_IN = {
  puff: 'Appears in a puff of smoke',
  summon: 'Summoned through a pentacle by its main agent, eyes red, among flames',
  egg: 'Hatches from an egg that drops onto the floor',
  portal: 'Walks out of a blue portal its main agent shoots',
};
export const WAYS_OUT = {
  puff: 'Vanishes in a puff of smoke',
  hell: 'Falls into a bottomless hole that opens in the floor',
  burn: 'Burns down to a pile of ashes',
  vortex: 'Is sucked into a whirling portal',
  portal: 'Shoots an orange portal and hops in',
};

// Moments that come from you, for the gallery: the pointer over a Clawd, a
// click on it, a /clear.
export const MOMENTS = {
  hover: ['Hops when the pointer comes over it', 'mouse over'],
  click: ['Jumps when clicked, its card opening', 'click'],
  clear: ['Erases its thoughts: an eraser wipes the code out of its bubble', '/clear: the new conversation keeps the same Clawd'],
  grab: ['Struggles when picked up, then drops and swears at you', 'drag and drop'],
};

// One moment, played over and over on a small stage: a main agent and a subagent.
export function momentPreview(moment, px, width, floor) {
  const zone = { x0: 0, x1: width, y0: floor, y1: floor };
  const clawds = [new Critter('main', px, Math.round(width * 0.28), floor), new Critter('sub', scaleFor('sub', px), Math.round(width * 0.72), floor)];
  for (const c of clawds) {
    c.zone = zone;
    c.play('breathe', Infinity);
  }
  let wipes = [];
  let next = 0;
  let dropAt = Infinity;
  return function draw(ctx, now) {
    if (now >= next) {
      next = now + (moment === 'clear' ? 2600 : moment === 'grab' ? 4600 : 1400);
      for (const c of clawds) {
        if (moment === 'clear') wipes.push(new MemoryWipe(c, now));
        else if (moment === 'grab') c.grab();
        else c.bounce(moment, now);
      }
      if (moment === 'grab') dropAt = now + 1300;
    }
    for (const c of clawds.filter((c) => c.held)) {
      // Held still, swaying a little in the hand.
      c.carry(c.zone.x0 + (c.kind === 'main' ? 0.28 : 0.72) * (c.zone.x1 - c.zone.x0) + Math.round(Math.sin(now / 180) * 2) * c.scale, floor - (HEAD + HELD_AIR) * c.scale);
    }
    if (now >= dropAt) {
      dropAt = Infinity;
      for (const c of clawds) wipes.push(new Rant(c, now + c.drop(now, zone)));
    }
    for (const c of clawds) {
      if (c.fall) c.falling(now);
      else if (!c.held && c.locked && c.finished(now)) c.play('breathe', Infinity);
    }
    for (const w of wipes) w.update(now);
    wipes = wipes.filter((w) => !w.over);
    for (const c of clawds) c.draw(ctx, now);
    for (const w of wipes) w.drawOver(ctx, now);
  };
}

// One way in or out, played over and over on a small stage: a main agent on
// the left, its subagent arriving or leaving to its right.
export function ritualPreview(way, leaving, px, width, floor) {
  const zone = { x0: 0, x1: width, y0: floor, y1: floor };
  const subScale = scaleFor('sub', px);
  let main, sub, ritual, start, doneAt;

  function reset(now) {
    main = new Critter('main', px, Math.round(width * 0.2), floor);
    main.play('breathe', Infinity);
    main.zone = zone;
    sub = new Critter('sub', subScale, Math.round(width * 0.5), floor);
    sub.parent = main;
    sub.zone = zone;
    ritual = null;
    start = now;
    doneAt = null;
    if (leaving) return sub.play('breathe', Infinity);
    if (way === 'summon' || way === 'portal') {
      const spot = portalSpot(main, zone, []);
      ritual = way === 'portal' ? new GunIn(main, sub, spot) : new Summon(main, sub, spot);
    } else if (way === 'egg') {
      ritual = new Hatch(sub, now);
    }
  }

  return function draw(ctx, now) {
    if (!main || (doneAt && now - doneAt > 900)) reset(now);
    if (leaving && !sub.leaving && now - start > 600) sub.leave(way);
    ritual?.update(now);
    if (leaving) sub.departure?.update(now);
    const finished = leaving
      ? (sub.departure ? sub.departure.done(now) : sub.leaving && sub.finished(now))
      : ritual ? ritual.over : sub.finished(now);
    if (finished && !doneAt) doneAt = now;
    const shown = leaving && finished ? [main] : [main, sub];
    const active = [ritual, sub.departure].filter((r) => r && !(r.over || (r === sub.departure && finished)));
    for (const r of active) r.drawFloor(ctx, now);
    const items = [
      ...shown.map((c) => ({ y: c.y, draw: () => c.draw(ctx, now) })),
      ...active.flatMap((r) => r.sceneItems()).map((item) => ({ y: item.y, draw: () => item.draw(ctx, now) })),
    ].sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();
    for (const r of active) r.drawOver(ctx, now);
  };
}

export function createLive(root, { demo = null, settings = DEFAULT_SETTINGS } = {}) {
  root.innerHTML = `
    <div class="stage"><canvas></canvas><div class="agent-card" role="dialog" hidden></div></div>
    <div class="live-bar"><span class="status" data-state="off">offline</span></div>`;
  const stage = root.querySelector('.stage');
  const canvas = root.querySelector('canvas');
  const status = root.querySelector('.status');
  const card = root.querySelector('.agent-card');
  const counters = createCounters(root, settings.counters);
  const trophies = createTrophies(root, { sound: settings.sound === 'on' });
  // The counters keep clear of the trophy button, whose width follows its count.
  const trophyButton = root.querySelector('.trophy-button');
  let trophyWidth = 0;
  let demoTrophyAt = performance.now() + 6000; // when the demo pops its next made-up achievement
  let demoGainAt = 0; // when the demo makes up its next gain

  const critters = new Map();
  let duos = [];
  let entrances = [];
  let wipes = []; // memories being wiped by a /clear
  let rants = []; // dropped Clawds swearing at you
  const lastPairing = new Map(); // zone -> time of the last pairing attempt
  let snapshot = { sessions: [] };
  let connected = false;
  let ctx;
  let width = 0;
  let viewHeight = 0;
  let height = 0;
  let office = null;
  let officeKey = '';
  let raf = 0;
  let last = performance.now();
  const demoStart = performance.now();
  // Overrides from the demo bar: a fixed hour, weather or season ('auto' keeps
  // the real one) and a salt that redraws the decor.
  let view = { hour: forcedHour, weather: 'auto', season: 'auto', salt: '' };
  let season = null; // the decor's, which the costumes follow
  const cat = new Cat();
  let shown = null; // the Clawd whose card is open
  let cardAt = 0; // when the card's text was last refreshed
  let editing = false; // the name field is open: the card is not redrawn under it

  function resize() {
    width = stage.clientWidth;
    viewHeight = stage.clientHeight;
  }

  function renderStatus() {
    if (demo) {
      status.dataset.state = 'demo';
      status.textContent = demo.describe();
      return;
    }
    const n = snapshot.sessions.length;
    status.dataset.state = connected ? 'on' : 'off';
    status.textContent = connected ? `connected · ${n} session${n > 1 ? 's' : ''}` : 'offline';
  }

  // Rebuilds the decor when the window, the settings or the list of sessions change.
  function ensureOffice(sessions) {
    const names = sessions.map((s) => s.name || s.id.slice(0, 8));
    const { decor, layout, px, outside = 'random', desk = 'off' } = settings;
    season = view.season === 'auto' ? seasonOf(sceneDate(view.hour)) : view.season;
    const world = outside === 'random' ? worldOfDay(sceneDate(view.hour), view.salt) : outside;
    // The building site is laid out after each session's directory.
    const sites = decor === 'chantier' ? sessions.map((s) => planKey(s.site?.plan)).join('|') : '';
    const key = `${decor}|${desk}|${layout}|${px}|${season}|${world}|${view.salt}|${width}x${viewHeight}|${names.join('|')}|${sites}`;
    if (key === officeKey) return;
    officeKey = key;
    office = (DECORS[decor] ?? DECORS[DEFAULT_SETTINGS.decor]).build(width, viewHeight, names, { layout, px, season, salt: view.salt, world, desk, sessions, demo: !!demo });
    height = office.height;
    ctx = fitCanvas(canvas, width, height);
    for (const critter of critters.values()) {
      critter.scale = scaleFor(critter.kind, px);
      critter.relocate();
    }
    if (!office.bare) cat.place(office, px, performance.now(), { season, salt: view.salt });
  }

  // Whoever just finished working looks for an idle Clawd close by.
  function highFives(now) {
    for (const c of critters.values()) {
      if (!c.justDone) continue;
      const done = c;
      c.justDone = null;
      if (done.duo || done.leaving) continue;
      const near = [...critters.values()].filter((o) => o !== done && (office.bare || o.zone === done.zone) && available(o, now) &&
        Math.hypot(o.x - done.x, o.y - done.y) < FIVE_REACH * done.scale);
      if (!near.length) continue;
      const other = pick(near);
      duos.push(new HighFive(done.x <= other.x ? [done, other] : [other, done]));
    }
  }

  // Without a decor each session keeps to its own strip, rarely with two idle
  // Clawds in it: any two of the scene meet halfway instead, the nearest more often.
  function pairUpBare(now) {
    if (now - (lastPairing.get(office) ?? 0) < PAIR_EVERY) return;
    lastPairing.set(office, now);
    if (Math.random() >= PAIR_CHANCE) return;
    const free = [...critters.values()].filter((c) => available(c, now));
    const game = duos.find((d) => d.started && d.watchable && d.watchers.length < 2);
    if (game && free.length) return game.watch(pick(free));
    if (free.length < 2) return;
    const a = pick(free);
    const others = free.filter((c) => c !== a).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x));
    const b = pick(others.slice(0, 2));
    const players = a.x <= b.x ? [a, b] : [b, a];
    duos.push(new (pick([BallGame, SwordDuel, DanceDuo]))(players, meetingSpots(players)));
  }

  function pairUp(now) {
    if (office.bare) return pairUpBare(now);
    for (const zone of office.zones) {
      if (now - (lastPairing.get(zone) ?? 0) < PAIR_EVERY) continue;
      lastPairing.set(zone, now);
      if (Math.random() >= PAIR_CHANCE) continue;
      const free = [...critters.values()].filter((c) => c.zone === zone && available(c, now));
      // A game already on in this zone draws a spectator or two before a new one starts.
      const game = duos.find((d) => d.started && d.watchable && d.players[0].zone === zone && d.watchers.length < 2);
      if (game && free.length) {
        game.watch(pick(free));
        continue;
      }
      if (free.length < 2) continue;
      const a = free.splice(Math.floor(Math.random() * free.length), 1)[0];
      const b = free[Math.floor(Math.random() * free.length)];
      // Games in random order; the first one with a free place wins. Whoever
      // stands further left takes the left spot.
      for (const Game of [...GAMES].sort(() => Math.random() - 0.5)) {
        const slots = Game.place(zone, [a, b]);
        if (!slots) continue;
        duos.push(new Game(a.x <= b.x ? [a, b] : [b, a], slots));
        break;
      }
    }
  }

  function tick(now) {
    const dt = Math.min(now - last, 100);
    last = now;
    const current = demo ? demo.snapshot(Math.max(0, now - demoStart) / 1000) : snapshot;
    ensureOffice(current.sessions);
    office.sync?.(current.sessions, now);
    const agents = agentsOf(current);

    for (const agent of agents) {
      // Rooms keep each session in its own zone; the shared office has a single one.
      const zone = office.zones[office.shared ? 0 : agent.zone];
      let critter = critters.get(agent.key);
      // A /clear: the session that took over keeps the same Clawd, which wipes its memory.
      if (!critter && agent.clearedFrom && critters.has(agent.clearedFrom)) {
        critter = critters.get(agent.clearedFrom);
        critters.delete(agent.clearedFrom);
        critters.set(agent.key, critter);
        if (Date.now() - (agent.clearedAt ?? 0) < 5000 && !calm()) wipes.push(new MemoryWipe(critter, now));
      }
      if (!critter) {
        const scale = scaleFor(agent.kind, settings.px);
        const parent = agent.parent && critters.get(agent.parent);
        critter = parent
          ? new Critter(agent.kind, scale, parent.x + (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 12) * scale, parent.y + (Math.random() - 0.5) * 24 * scale)
          : new Critter(agent.kind, scale, zone.x0 + Math.random() * (zone.x1 - zone.x0), (zone.y0 + zone.y1) / 2);
        critters.set(agent.key, critter);
        critter.voice = voice;
        // A subagent hatches, or its main agent at hand calls it up through a portal.
        const way = agent.kind === 'sub' ? chooseWay(urlArrive, ARRIVALS) : 'puff';
        const called = way === 'summon' || way === 'portal';
        const spot = called && parent && !parent.leaving && parent.zone === zone && portalSpot(parent, zone, entrances);
        if (spot) entrances.push(way === 'portal' ? new GunIn(parent, critter, spot) : new Summon(parent, critter, spot));
        if (way === 'egg') entrances.push(new Hatch(critter, now));
      }
      critter.label = agent.label;
      critter.info = agent;
      critter.parent = agent.parent ? critters.get(agent.parent) ?? null : null;
      critter.zone = zone;
      critter.costume = office.hats ? HARD_HATS[agent.kind] : office.bare ? null : costumeFor(agent.key, season);
      critter.update(now, dt, agent, zone);
    }

    for (const wipe of wipes) wipe.update(now);
    wipes = wipes.filter((w) => !w.over);
    for (const rant of rants) rant.update(now);
    rants = rants.filter((r) => !r.over);
    for (const entrance of entrances) entrance.update(now);
    entrances = entrances.filter((m) => !m.over);
    for (const duo of duos) duo.update(now);
    duos = duos.filter((d) => !d.over);
    highFives(now);
    pairUp(now);

    const alive = new Set(agents.map((a) => a.key));
    for (const [key, critter] of critters) {
      // Gone already: it hands its report over once out of the portal.
      if (alive.has(key) || critter.entrance) continue;
      const parent = critter.kind === 'sub' && critters.get(key.split('/')[0]);
      if (parent && alive.has(key.split('/')[0]) && parent.zone === critter.zone && !critter.leaving) {
        if (!critter.delivering) critter.handOver(parent, now);
      } else {
        critter.leave();
      }
      critter.update(now, dt, critter, critter.zone ?? office.zones[0]);
      if (critter.dead) critters.delete(key);
    }

    const date = sceneDate(view.hour);
    if (!office.bare) cat.update(now, dt, [...critters.values()], daylight(date).night > 0.5);

    ctx.drawImage(office.background, 0, 0, width, height);
    office.overlay(ctx, date, view.weather === 'auto' ? currentWeather() : view.weather);
    const rituals = [...entrances, ...[...critters.values()].flatMap((c) => (c.departure ? [c.departure] : []))];
    for (const ritual of rituals) ritual.drawFloor(ctx, now);

    // Furniture and Clawds back to front, so whoever stands lower is drawn over the rest.
    const scene = [
      ...office.props.map((p) => ({ y: p.base, draw: () => p.draw(ctx) })),
      ...[...critters.values()].map((c) => ({ y: c.y, draw: () => c.draw(ctx, now) })),
      ...duos.map((d) => ({ y: d.y, draw: () => d.draw(ctx, now) })),
      ...rituals.flatMap((r) => r.sceneItems()).map((item) => ({ y: item.y, draw: () => item.draw(ctx, now) })),
      ...(office.bare ? [] : [{ y: cat.key, draw: () => cat.draw(ctx, now) }]),
    ].sort((a, b) => a.y - b.y);
    for (const item of scene) item.draw();
    // Night falls on furniture and Clawds alike; the names stay readable.
    const night = office.shade?.(ctx, date, width, height) ?? 0;
    const dark = night > 0.5;
    // At night, working at a desk, a shelf or a whiteboard switches its light on;
    // it goes off once nobody works there any more. A click switches it by hand.
    const lit = new Set();
    for (const c of critters.values()) {
      if (night && c.state === 'working' && !c.target && c.slot?.light) lit.add(c.slot.light);
    }
    for (const light of office.workLights ?? []) {
      const level = lightLevel(light, lit.has(light), night);
      if (level) drawLight(ctx, light, level);
    }
    for (const duo of duos) duo.drawOver(ctx, now);
    for (const ritual of rituals) ritual.drawOver(ctx, now);
    for (const wipe of wipes) wipe.drawOver(ctx, now);
    for (const rant of rants) rant.drawOver(ctx, now);
    if (!office.bare) cat.drawOver(ctx, now, dark);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const critter of critters.values()) {
      if (critter.leaving || critter.entrance) continue;
      const main = critter.kind === 'main';
      ctx.font = main ? '600 13px ui-monospace, monospace' : '11px ui-monospace, monospace';
      ctx.fillStyle = dark ? (main ? '#f0eee6' : '#c9c5b9') : main ? '#3d3929' : '#8f8b82';
      ctx.fillText(critter.label ?? '', Math.round(critter.x), Math.round(critter.y) + 12 + critter.scale);
    }

    office.labels?.(ctx);

    if (critters.size === 0) {
      ctx.fillStyle = '#8f8b82';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('No active Claude Code session', width / 2, viewHeight / 2);
    }

    if (demo && now >= demoGainAt) {
      demoGainAt = now + 1500 + Math.random() * 3500;
      demoGain(agents.filter((a) => a.state === 'working'));
    }
    if (carried && now >= squeakAt) {
      squeakAt = now + 220 + Math.random() * 380;
      if (now - carried.t0 > 200) voice('squeak');
    }
    if (trophyButton.offsetWidth !== trophyWidth) {
      trophyWidth = trophyButton.offsetWidth;
      root.style.setProperty('--trophy-w', `${trophyWidth}px`);
    }
    counters.frame(now, spotOf);
    if (demo && now >= demoTrophyAt) {
      demoTrophyAt = now + 20_000 + Math.random() * 20_000;
      trophies.demoPop();
    }

    updateCard(now);
    schedule();
  }

  // In the demo, a working Clawd now and then earns something for one of the counters.
  function demoGain(working) {
    if (!working.length) return;
    const { key } = pick(working);
    const r = Math.random();
    if (r < 0.45) counters.gain(key, 'added', 1 + Math.floor(Math.random() ** 2 * 80));
    else if (r < 0.75) counters.gain(key, 'removed', 1 + Math.floor(Math.random() ** 2 * 40));
    else if (r < 0.82) counters.gain(key, 'commits', 1);
    else if (r < 0.86) {
      counters.gain(key, 'commits', 1);
      counters.gain(key, 'fixes', 1);
    } else if (r < 0.9) counters.gain(key, Math.random() < 0.75 ? 'testsGreen' : 'testsRed', 1);
    else if (r < 0.93) counters.gain(key, 'files', 1);
    else if (r < 0.95) counters.gain(key, 'minutes', 1);
    else if (r < 0.96) counters.gain(key, 'tokens', 2000 + Math.floor(Math.random() * 30_000));
    else if (r < 0.97) counters.gain(key, 'subagents', 1);
    else if (r < 0.98) counters.gain(key, 'reviews', 1);
    else counters.gain(key, 'web', 1);
  }

  // Where a Clawd's head is, in the root's coordinates: where its bubbles start.
  function spotOf(key) {
    const c = critters.get(key);
    if (!c || c.leaving || c.dead) return null;
    const box = canvas.getBoundingClientRect();
    const rootBox = root.getBoundingClientRect();
    return { x: box.left - rootBox.left + c.x, y: box.top - rootBox.top + c.y - HEAD * c.scale };
  }

  // Frames come from the window the scene lives in: the app's, or the floating
  // one once it is detached (the app's own frames stall when it is hidden).
  let frameWin = window;
  function schedule() {
    frameWin = root.ownerDocument.defaultView ?? window;
    raf = frameWin.requestAnimationFrame(tick);
  }
  function unschedule() {
    frameWin.cancelAnimationFrame(raf);
    raf = 0;
  }

  // The Clawd under the pointer, if any: its body, or loosely around it and its name
  // (after the lamps, so a desk lamp beside a Clawd can still be switched).
  function critterAt(x, y, loose = false) {
    let best = null;
    let bestDist = Infinity;
    for (const c of critters.values()) {
      if (c.leaving || c.entrance) continue;
      const inside = loose
        ? Math.abs(x - c.x) <= (HALF_BODY + 2) * c.scale && y >= c.y - (HEAD + 4) * c.scale && y <= c.y + 16 + c.scale
        : Math.abs(x - c.x) <= 6.5 * c.scale && y >= c.y - HEAD * c.scale && y <= c.y;
      const dist = Math.hypot(x - c.x, y - (c.y - (HEAD / 2) * c.scale));
      if (inside && dist < bestDist) {
        best = c;
        bestDist = dist;
      }
    }
    return best;
  }

  function openCard(critter) {
    shown = critter;
    card.hidden = !critter;
    cardAt = 0;
    editing = false;
  }

  // The name becomes a field: Enter or leaving it saves, Escape cancels, empty
  // goes back to the default name.
  function startRename() {
    const strong = card.querySelector('header strong');
    if (!shown || !strong) return;
    editing = true;
    const { key, label } = shown.info;
    const input = document.createElement('input');
    input.className = 'name-field';
    input.value = label;
    input.maxLength = 40;
    input.setAttribute('aria-label', 'New name');
    strong.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      editing = false;
      cardAt = 0;
      const name = input.value.trim();
      if (save && name !== label) {
        if (demo) demo.rename(key, name);
        else fetch('/rename', { method: 'POST', body: JSON.stringify({ key, name }) }).catch(() => {});
        if (shown) shown.label = name || shown.label;
      }
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') finish(true);
      else if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
  }

  // Follows its Clawd; the text is refreshed twice a second.
  function updateCard(now) {
    if (!shown) return;
    if (shown.dead || shown.leaving || ![...critters.values()].includes(shown)) return openCard(null);
    if (!editing && now - cardAt > 500) {
      cardAt = now;
      card.innerHTML = cardHtml(shown);
    }
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    let top = shown.y - (HEAD + 8) * shown.scale - h;
    if (top < stage.scrollTop + 4) top = shown.y + 18 + shown.scale;
    card.style.left = `${Math.round(clamp(shown.x - w / 2, 4, width - w - 4))}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  // Press on a Clawd and move: it is picked up and follows the pointer until
  // let go. A press without moving stays a click.
  // Sounds only from the scene on screen.
  const voice = (name) => {
    if (!root.hidden) playSound(name);
  };
  let squeakAt = 0; // when a Clawd in the hand squeaks next
  let press = null; // { critter, x, y } while the button is down over a Clawd
  let carried = null;
  let skipClick = false;
  const pointIn = (e) => [clamp(e.offsetX, 0, width), clamp(e.offsetY, 0, height)];
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    skipClick = false;
    const [x, y] = pointIn(e);
    const critter = critterAt(x, y) ?? critterAt(x, y, true);
    if (!critter) return;
    press = { critter, x, y };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!press) return;
    const [x, y] = pointIn(e);
    // Its session ended while in the hand: it leaves from there.
    if (carried?.leaving) {
      carried = null;
      canvas.style.cursor = '';
      return;
    }
    if (!carried) {
      if (Math.hypot(x - press.x, y - press.y) < 5 || press.critter.leaving || press.critter.dead || press.critter.entrance || press.critter.summoning) return;
      carried = press.critter;
      carried.grab();
      rants = rants.filter((r) => r.critter !== carried);
      canvas.style.cursor = 'grabbing';
    }
    carried.carry(x, y);
  });
  const letGo = (e) => {
    if (!press) return;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    press = null;
    if (!carried) return;
    const now = performance.now();
    const ms = carried.drop(now, carried.zone ?? office.zones[0]);
    rants.push(new Rant(carried, now + ms));
    carried = null;
    skipClick = true;
    canvas.style.cursor = '';
  };
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo);

  canvas.addEventListener('click', (e) => {
    // The end of a drag, not a click.
    if (skipClick) {
      skipClick = false;
      return;
    }
    const [x, y] = [e.offsetX, e.offsetY];
    if (!office?.bare && cat.hit(x, y)) return cat.pet(performance.now());
    const critter = critterAt(x, y);
    if (critter) {
      if (!calm()) critter.bounce('click', performance.now());
      return openCard(critter);
    }
    if (office.ghosts?.some((g) => g.scare(x, y, performance.now()))) return;
    if (office.toggleAt?.(x, y)) return;
    const near = critterAt(x, y, true);
    if (near && !calm()) near.bounce('click', performance.now());
    openCard(near);
  });
  let hovered = null; // the Clawd under the pointer: it hops once when the pointer arrives
  canvas.addEventListener('mousemove', (e) => {
    if (carried) return;
    const [x, y] = [e.offsetX, e.offsetY];
    const critter = critterAt(x, y, true);
    if (critter !== hovered) {
      hovered = critter;
      if (critter && !critter.hop && !calm()) critter.bounce('hover', performance.now());
    }
    const any = (!office?.bare && cat.hit(x, y)) || critter || office?.ghosts?.some((g) => g.hit(x, y)) || office?.hitSwitch?.(x, y);
    canvas.style.cursor = any ? 'pointer' : '';
  });
  canvas.addEventListener('mouseleave', () => {
    hovered = null;
  });
  card.addEventListener('click', (e) => {
    if (e.target.closest('.close')) openCard(null);
    else if (e.target.closest('.rename')) startRename();
  });
  card.addEventListener('dblclick', (e) => {
    if (e.target.closest('header strong')) startRename();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !root.hidden) openCard(null);
  });

  new ResizeObserver(() => {
    if (!root.hidden) resize();
  }).observe(stage);

  return {
    show() {
      root.hidden = false;
      resize();
      renderStatus();
      last = performance.now();
      if (!raf) schedule();
    },
    hide() {
      root.hidden = true;
      openCard(null);
      unschedule();
    },
    // The scene was moved to another window: follow its frames and its size.
    rehome() {
      const win = root.ownerDocument.defaultView;
      if (raf) {
        unschedule();
        schedule();
      }
      if (win && win !== window) {
        win.addEventListener('resize', resize);
        win.document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') openCard(null);
        });
      }
      resize();
    },
    setSnapshot(next) {
      snapshot = next;
      counters.sync(next.stats, next.gains);
      trophies.sync(next.achievements);
      renderStatus();
    },
    setConnected(value) {
      connected = value;
      renderStatus();
    },
    setSettings(next) {
      settings = next;
      counters.setStyle(settings.counters);
      trophies.setSound(settings.sound === 'on');
    },
    setView(next) {
      view = { ...view, ...next };
    },
    refreshStatus: renderStatus,
  };
}
