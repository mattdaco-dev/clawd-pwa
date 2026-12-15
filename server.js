// Local hub: receives Claude Code hook payloads, keeps one state per agent and
// streams snapshots to the PWA over server-sent events.
import { createServer } from 'node:http';
import { mkdir, open, readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACHIEVEMENTS, BY_ID, RENAMED, activeDay, dayKey, periodKey } from './public/achievements.js';

const PORT = Number(process.env.CLAWD_PORT ?? 4777);
const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(ROOT, 'public');
const NAMES_FILE = join(ROOT, 'data', 'names.json');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
};

const SEARCH_TOOLS = new Set(['Read', 'Grep', 'Glob', 'LS', 'LSP', 'NotebookRead', 'ToolSearch']);
const WEB_TOOLS = new Set(['WebFetch', 'WebSearch']);
const THINK_TOOLS = new Set(['Agent', 'Task', 'TodoWrite', 'EnterPlanMode']);
const WAIT_TOOLS = new Set(['AskUserQuestion', 'ExitPlanMode']);
const WAIT_NOTIFICATIONS = new Set(['permission_prompt', 'elicitation_dialog']);
// Bash commands worth a reaction: a commit, a test run (green or red).
const COMMIT = /\bgit(?:\s+-[cC]\s+\S+|\s+--?[\w-]+(?:=\S+)?)*\s+commit\b/;
const TESTS = /\b(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test|jest|vitest|pytest|mocha|playwright\s+test|go\s+test|cargo\s+test|phpunit|rspec|mvn\s+(?:\S+\s+)*test|gradlew?\s+test|node\s+--test|ng\s+test)\b/;
// A commit's own line in git's output: "[branch 1a2b3c4] message".
const COMMIT_LINE = /^\[[^\]\n]+\] (.*)$/gm;
// A commit that fixes a bug: Conventional Commits' fix type, or a plain "Fix ...".
const FIX = /^(?:fix|bugfix|hotfix)\b/i;
const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'Write']);
const FILE_TOOLS = new Set([...EDIT_TOOLS, 'NotebookEdit']);
const SESSION_TTL = 6 * 3600_000;
const SUBAGENT_TTL = 30 * 60_000;

const sessions = new Map();
const clients = new Set();
// Names given from the PWA, by agent key (session id, or session/agent id for a
// subagent). Kept on disk so a resumed session keeps its name.
let names = {};
try {
  names = JSON.parse(await readFile(NAMES_FILE, 'utf8'));
} catch {}

async function rename(key, name) {
  const clean = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (clean) names[key] = clean;
  else delete names[key];
  await mkdir(dirname(NAMES_FILE), { recursive: true });
  await writeFile(NAMES_FILE, JSON.stringify(names, null, 2));
}

// Building site mode: each session builds a room after its launch directory.
// The steps done per directory are kept on disk, so a reload (or a later
// session in the same project) picks the work up where it was. The site only
// moves while a PWA watches it in that mode: a step per tool call, and at
// least one now and then, at an uneven pace (sitePause).
const SITE_FILE = join(dirname(fileURLToPath(import.meta.url)), 'data', 'site.json');
// Between two steps without a tool call: mostly steady work, now and then a
// rush of quick steps or a long break, drawn again after every step.
function sitePause() {
  const r = Math.random();
  if (r < 0.25) return 3000 + Math.random() * 3000;
  if (r < 0.85) return 9000 + Math.random() * 12_000;
  return 30_000 + Math.random() * 25_000;
}
const SITE_MAX = 999;
const RESCAN_EVERY = 30_000;
// Counted apart: present or not, never walked into.
const HEAVY = new Set(['node_modules', 'vendor', '.venv', 'venv', '__pycache__', 'dist', 'build', 'target', '.next', '.nuxt', '.cache', 'coverage', '.git', '.gradle', '.idea', '.vscode']);
const LANGS = {
  js: 'js', mjs: 'js', cjs: 'js', jsx: 'js', ts: 'js', tsx: 'js', vue: 'js', svelte: 'js',
  py: 'py', rs: 'metal', go: 'metal', c: 'metal', h: 'metal', cpp: 'metal', zig: 'metal',
  java: 'jvm', kt: 'jvm', scala: 'jvm', rb: 'ruby', php: 'php', swift: 'swift', cs: 'jvm',
  md: 'doc', html: 'js', css: 'js',
};
// The day's counters, every agent together: lines added and removed by the
// edit tools, commits and bug fixes. Kept on disk so they last the day, back
// to zero on the first event or check of a new day. Each increase is also
// kept a few seconds as a gain, so the PWA can send a bubble from the Clawd
// that earned it.
const STATS_FILE = join(ROOT, 'data', 'stats.json');
// Every past day's counters, by date, for later charts: written when a day
// ends (or, the server being off at midnight, when it starts again).
const HISTORY_FILE = join(ROOT, 'data', 'stats-history.json');
const GAIN_TTL = 20_000;
// The time counts and achievements go by: now, or the moment of an event
// replayed from the transcripts (see /replay).
let replayAt = null;
let replayingPast = false; // counting a past day again (see replay)
const clock = () => replayAt ?? Date.now();
const today = () => new Date(clock()).toLocaleDateString('sv'); // YYYY-MM-DD, local time
const emptyStats = () => ({ day: today(), added: 0, removed: 0, fixes: 0, commits: 0, testsGreen: 0, testsRed: 0, files: 0, minutes: 0, subagents: 0, web: 0, docs: 0, compactions: 0, reviews: 0, tokens: 0, hours: [] });
// The files edited today, to count each one once. Kept on disk, never sent.
let paths = new Set();
const WORK_GAP = 15 * 60_000; // working with no event for longer: a lost session, not work
// Keeps a finished day in the history, its files included; a day kept twice
// just replaces itself. Queued, so two writes never interleave.
let archiving = Promise.resolve();
// The past days, in memory too: the week, month and year totals add them up.
const pastDays = new Map();
try {
  for (const [day, counts] of Object.entries(JSON.parse(await readFile(HISTORY_FILE, 'utf8')))) pastDays.set(day, counts);
} catch {}
function archive(day) {
  pastDays.set(day.day, day);
  archiving = archiving.then(async () => {
    let history = {};
    try {
      history = JSON.parse(await readFile(HISTORY_FILE, 'utf8'));
    } catch {}
    history[day.day] = day;
    try {
      await mkdir(dirname(HISTORY_FILE), { recursive: true });
      await writeFile(HISTORY_FILE, JSON.stringify(history, null, 1));
    } catch {}
  });
  return archiving;
}

let stats = emptyStats();
try {
  const saved = JSON.parse(await readFile(STATS_FILE, 'utf8'));
  if (saved.day === stats.day) {
    const { paths: saved_paths = [], ...counts } = saved;
    stats = { ...stats, ...counts };
    paths = new Set(saved_paths);
  } else if (saved.day) {
    await archive(saved);
  }
} catch {}
let gains = [];
let gainId = Date.now(); // keeps growing across restarts, so a PWA never mistakes an old gain for a new one
let statsSaving = null;
function saveStats() {
  statsSaving ??= setTimeout(async () => {
    statsSaving = null;
    try {
      await mkdir(dirname(STATS_FILE), { recursive: true });
      await writeFile(STATS_FILE, JSON.stringify({ ...stats, paths: [...paths] }));
    } catch {}
  }, 1000);
}
// True when the day changed and the counters went back to zero.
function rollDay() {
  if (stats.day === today()) return false;
  archive({ ...stats, paths: [...paths] });
  stats = emptyStats();
  paths = new Set();
  gains = [];
  saveStats();
  checkRestDay();
  return true;
}
function gain(key, kind, n) {
  if (!(n > 0)) return;
  rollDay();
  stats[kind] += n;
  const now = clock();
  gains = gains.filter((g) => now - g.at < GAIN_TTL);
  gains.push({ id: ++gainId, key, kind, n, at: now });
  saveStats();
  const date = new Date(now);
  if (date.getMonth() === 11 && (date.getDate() === 24 || date.getDate() === 25)) unlock('elves-at-work', key);
  // The hours with some work, for the lunch break: before noon and after 1 pm, nothing in between.
  const hour = date.getHours();
  if (!stats.hours.includes(hour)) stats.hours.push(hour);
  if (hour >= 13 && stats.hours.some((h) => h < 12) && !stats.hours.includes(12)) unlock('lunch-break', key);
  checkGoals(key);
}

// Achievements: which are unlocked (first and last time, how many periods
// they were earned in, the last one), kept on disk; the recent unlocks go out
// with the snapshots so the PWA can pop them.
const ACH_FILE = join(ROOT, 'data', 'achievements.json');
const PHOENIX_WINDOW = 5 * 60_000;
const COUNT_KEYS = Object.entries(emptyStats()).filter(([, v]) => typeof v === 'number').map(([k]) => k);
const FIREFIGHTER_WINDOW = 60 * 60_000;
const SPEEDRUN_WINDOW = 10 * 60_000;
const MARATHON_SESSION = 6 * 3600_000;
const PATIENT_ZERO = 30 * 60_000;
// Languages, by file extension, for the polyglot: code only, no data or docs.
const LANGUAGE_OF = {
  js: 'js', mjs: 'js', cjs: 'js', jsx: 'js', ts: 'ts', tsx: 'ts', py: 'py', go: 'go', rs: 'rust', java: 'java', kt: 'kotlin',
  scala: 'scala', rb: 'ruby', php: 'php', swift: 'swift', cs: 'csharp', c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', hpp: 'cpp',
  css: 'css', scss: 'css', less: 'css', html: 'html', vue: 'vue', svelte: 'svelte', sh: 'shell', bash: 'shell', zsh: 'shell',
  sql: 'sql', lua: 'lua', dart: 'dart', ex: 'elixir', exs: 'elixir', zig: 'zig', r: 'r', m: 'objc', mm: 'objc',
};
const languagesOf = (list) => new Set([...list].map((p) => LANGUAGE_OF[extname(p).slice(1).toLowerCase()]).filter(Boolean)).size;
let fixedCycles = []; // when red tests turned green, for the firefighter
let achievements = { unlocked: {}, weekend: null };
try {
  achievements = { ...achievements, ...JSON.parse(await readFile(ACH_FILE, 'utf8')) };
} catch {}
let unlocks = [];
let unlockSeq = Date.now();
const lastRed = new Map(); // session id -> time of its last red tests
const sessionOf = (key) => key.split('/')[0];
let achSaving = null;
function saveAchievements() {
  achSaving ??= setTimeout(async () => {
    achSaving = null;
    try {
      await mkdir(dirname(ACH_FILE), { recursive: true });
      await writeFile(ACH_FILE, JSON.stringify(achievements, null, 1));
    } catch {}
  }, 1000);
}

// Achievements earned before they came in tiers move to their tier, and
// bring the tiers under it along.
let migrated = false;
for (const [old, id] of Object.entries(RENAMED)) {
  const record = achievements.unlocked[old];
  if (!record) continue;
  delete achievements.unlocked[old];
  const { group, level } = BY_ID[id];
  for (let l = 1; l <= level; l++) achievements.unlocked[`${group}-${l}`] ??= { ...record };
  migrated = true;
}
if (migrated) saveAchievements();

// Earned in the current period: unlocked the first time, counted again once
// per period after that.
function unlock(id, key, date = new Date(clock())) {
  const a = BY_ID[id];
  if (!a) return false;
  const scope = periodKey(a.period, date);
  const was = achievements.unlocked[id];
  if (was?.scope === scope) return false;
  const now = date.getTime();
  // A past day counted again: what was earned since stays as it is.
  if (replayingPast && was && was.last > now) return false;
  achievements.unlocked[id] = { first: was?.first ?? now, last: now, count: (was?.count ?? 0) + 1, scope };
  // Stamped with the real time, so a replayed unlock still pops.
  unlocks = unlocks.filter((u) => Date.now() - u.at < GAIN_TTL);
  unlocks.push({ seq: ++unlockSeq, id, key, at: Date.now(), first: !was });
  saveAchievements();
  return true;
}

// Active days in a row, up to today (or yesterday, today not begun yet).
function streak(date = new Date(clock())) {
  const active = (d) => {
    const key = dayKey(d);
    return key === stats.day ? activeDay(stats) : !!pastDays.get(key) && activeDay(pastDays.get(key));
  };
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (!active(d)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (active(d) && n < 3660) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

// A weekday off after 5 days at work in a row: checked once a day is over.
function checkRestDay(date = new Date()) {
  const day = (offset) => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
    return { weekday: d.getDay(), counts: pastDays.get(dayKey(d)) };
  };
  const off = day(-1);
  if (off.weekday === 0 || off.weekday === 6 || (off.counts && activeDay(off.counts))) return;
  for (let i = 2; i <= 6; i++) {
    const before = day(-i).counts;
    if (!before || !activeDay(before)) return;
  }
  unlock('rest-day', null, date);
}

const dateOf = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// A period's totals: today's counters, plus the past days of that period.
function totals(period, date = new Date(clock())) {
  const t = Object.fromEntries([...COUNT_KEYS, 'activeDays'].map((k) => [k, 0]));
  const add = (s) => {
    for (const k of COUNT_KEYS) t[k] += s[k] || 0;
    if (activeDay(s)) t.activeDays++;
  };
  add(stats);
  if (period !== 'day') {
    const key = periodKey(period, date);
    for (const [day, s] of pastDays) if (day !== stats.day && periodKey(period, dateOf(day)) === key) add(s);
  }
  if (period === 'day') t.languages = languagesOf(paths);
  if (period === 'all') t.streak = streak(date);
  return t;
}

// The server was off when a day ended: the rest day is checked at start too.
checkRestDay();

function goalTotals() {
  const all = {};
  for (const a of ACHIEVEMENTS) if (a.goal) all[a.period] ??= totals(a.period);
  return all;
}

function checkGoals(key) {
  const all = goalTotals();
  for (const a of ACHIEVEMENTS) {
    if (!a.goal) continue;
    const t = all[a.period];
    if (a.value(t) >= a.goal && (!a.when || a.when(t))) unlock(a.id, key);
  }
}

// What each counting achievement stands at in its current period.
function progress() {
  const all = goalTotals();
  return Object.fromEntries(ACHIEVEMENTS.filter((a) => a.goal).map((a) => [a.id, a.value(all[a.period])]));
}

// The moments a commit can be: the first of the day, at night, a Friday
// evening, a revert, Halloween, a weekend's two days.
function committed(key, { messages, insertions, deletions }) {
  const date = new Date(clock());
  const hour = date.getHours();
  const weekday = date.getDay();
  unlock('morning-coffee', key, date);
  const session = sessions.get(sessionOf(key));
  if (session?.bornAt && date - session.bornAt < SPEEDRUN_WINDOW) unlock('speedrun', key, date);
  if (messages.some((m) => /^refactor\b/i.test(m)) && deletions > insertions) unlock('tidy-up', key, date);
  if (date.getMonth() === 0 && date.getDate() === 1) unlock('fresh-start', key, date);
  if (weekday === 5 && date.getDate() === 13) unlock('friday-13', key, date);
  if (hour < 5) unlock('night-owl', key, date);
  if (weekday === 5 && hour >= 18) unlock('living-dangerously', key, date);
  if (messages.some((m) => /^revert\b/i.test(m))) unlock('ctrl-z', key, date);
  if (date.getMonth() === 9 && date.getDate() === 31) unlock('trick-or-commit', key, date);
  if (weekday === 6 || weekday === 0) {
    const week = periodKey('week', date);
    if (achievements.weekend?.week !== week) achievements.weekend = { week, days: [] };
    if (!achievements.weekend.days.includes(weekday)) achievements.weekend.days.push(weekday);
    saveAchievements();
    if (achievements.weekend.days.length === 2) unlock('weekend-warrior', key, date);
  }
}

const lineCount = (text) => (text ? String(text).replace(/\n$/, '').split('\n').length : 0);

// Lines an edit tool added and removed: from the patch Claude Code reports,
// else from the tool's input.
function editedLines(p) {
  const r = p.tool_response ?? {};
  const input = p.tool_input ?? {};
  const patch = Array.isArray(r.structuredPatch) ? r.structuredPatch : [];
  let added = 0;
  let removed = 0;
  for (const hunk of patch) {
    for (const line of hunk.lines ?? []) {
      if (line.startsWith('+')) added++;
      else if (line.startsWith('-')) removed++;
    }
  }
  if (added || removed) return { added, removed };
  if (p.tool_name === 'Write') return { added: r.type === 'update' ? 0 : lineCount(input.content), removed: 0 };
  const edits = p.tool_name === 'MultiEdit' ? input.edits ?? [] : [input];
  for (const e of edits) {
    added += lineCount(e.new_string);
    removed += lineCount(e.old_string);
  }
  return { added, removed };
}

// Commits a successful git command made, and how many of them fix a bug: from
// git's output, else from the command itself.
function commitsOf(p) {
  const command = String(p.tool_input?.command ?? '');
  if (!COMMIT.test(command)) return null;
  const r = p.tool_response;
  const out = typeof r === 'string' ? r : `${r?.stdout ?? ''}`;
  const messages = [...out.matchAll(COMMIT_LINE)].map((m) => m[1]);
  if (!messages.length) messages.push(command.match(/(?:-m|--message)[=\s]+(?:\$\(cat <<'?"?EOF'?"?\s*)?["']?\s*([^"'\n]*)/)?.[1] ?? '');
  // git's summary: "3 files changed, 12 insertions(+), 40 deletions(-)".
  const insertions = Number(out.match(/(\d+) insertions?\(\+\)/)?.[1] ?? 0);
  const deletions = Number(out.match(/(\d+) deletions?\(-\)/)?.[1] ?? 0);
  return { commits: messages.length, fixes: messages.filter((m) => FIX.test(m)).length, messages, insertions, deletions };
}

// A review: a review skill run (by the agent, or typed as a slash command) or
// a reviewer subagent started. A skill that starts reviewers counts each.
const REVIEW_SKILL = /review/i;
const REVIEW_AGENT = /review|auditor/i;
const reviewCommand = (prompt) => typeof prompt === 'string' && /^\/[\w:-]*review/i.test(prompt.trim());

function count(p, key, failed) {
  const reaction = reactionTo(p, failed);
  if (reaction === 'tests-green') {
    gain(key, 'testsGreen', 1);
    // Phoenix: green again within 5 minutes of red tests, in the same session.
    const red = lastRed.get(sessionOf(key));
    if (red !== undefined) {
      const now = clock();
      if (now - red < PHOENIX_WINDOW) unlock('phoenix', key);
      // Firefighter: three red-to-green turns within the hour, any session.
      lastRed.delete(sessionOf(key));
      fixedCycles = [...fixedCycles.filter((t) => now - t < FIREFIGHTER_WINDOW), now];
      if (fixedCycles.length >= 3) unlock('firefighter', key);
    }
  }
  if (reaction === 'tests-red') {
    gain(key, 'testsRed', 1);
    lastRed.set(sessionOf(key), clock());
  }
  if (failed) return;
  if (p.tool_name === 'Skill' && REVIEW_SKILL.test(p.tool_input?.skill ?? '')) gain(key, 'reviews', 1);
  if (WEB_TOOLS.has(p.tool_name)) gain(key, 'web', 1);
  const path = FILE_TOOLS.has(p.tool_name) && (p.tool_input?.file_path ?? p.tool_input?.notebook_path);
  if (path && !paths.has(path)) {
    rollDay();
    paths.add(path);
    gain(key, 'files', 1);
  }
  if (EDIT_TOOLS.has(p.tool_name)) {
    const { added, removed } = editedLines(p);
    if (added >= 500) unlock('big-bang', key);
    const original = p.tool_response?.originalFile;
    if (p.tool_name === 'Edit' && added <= 1 && removed <= 1 && added + removed > 0 && typeof original === 'string' && lineCount(original) > 1000) unlock('surgeon', key);
    gain(key, 'added', added);
    gain(key, 'removed', removed);
  } else if (p.tool_name === 'Bash') {
    const made = commitsOf(p);
    if (!made) return;
    gain(key, 'commits', made.commits);
    gain(key, 'fixes', made.fixes);
    gain(key, 'docs', made.messages.filter((m) => /^docs\b/i.test(m)).length);
    committed(key, made);
  }
}

let siteSteps = {};
try {
  siteSteps = JSON.parse(await readFile(SITE_FILE, 'utf8'));
} catch {}
let siteSaving = null;
function saveSite() {
  siteSaving ??= setTimeout(async () => {
    siteSaving = null;
    try {
      await mkdir(dirname(SITE_FILE), { recursive: true });
      await writeFile(SITE_FILE, JSON.stringify(siteSteps));
    } catch {}
  }, 2000);
}

// What the directory holds, roughly: its folders with their file counts, the
// heavy ones it has, its top-level files and the language most files are in.
async function scanDir(dir) {
  const budget = { left: 5000 };
  const langs = {};
  const count = async (path, depth) => {
    let n = 0;
    let entries = [];
    try {
      entries = await readdir(path, { withFileTypes: true });
    } catch {
      return 0;
    }
    for (const e of entries) {
      if (budget.left-- <= 0) break;
      if (e.isDirectory()) {
        if (depth < 4 && !HEAVY.has(e.name) && !e.name.startsWith('.')) n += await count(join(path, e.name), depth + 1);
      } else if (e.isFile()) {
        n++;
        const lang = LANGS[extname(e.name).slice(1).toLowerCase()];
        if (lang && lang !== 'doc') langs[lang] = (langs[lang] ?? 0) + 1;
      }
    }
    return n;
  };
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  const dirs = [];
  const heavy = [];
  const files = [];
  for (const e of entries) {
    if (e.isDirectory()) {
      if (HEAVY.has(e.name)) heavy.push(e.name);
      else if (e.name === '.github' || e.name === '.gitlab' || !e.name.startsWith('.')) dirs.push({ name: e.name, files: await count(join(dir, e.name), 1) });
    } else if (e.isFile()) {
      files.push(e.name);
      const lang = LANGS[extname(e.name).slice(1).toLowerCase()];
      if (lang && lang !== 'doc') langs[lang] = (langs[lang] ?? 0) + 1;
    }
  }
  dirs.sort((a, b) => b.files - a.files || a.name.localeCompare(b.name));
  const lang = Object.entries(langs).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const total = files.length + dirs.reduce((sum, d) => sum + d.files, 0);
  return { files: total, lang, dirs: dirs.slice(0, 12), heavy, top: files.slice(0, 60) };
}

function rescan(s) {
  if (!s.dir) return;
  const dir = s.dir;
  s.scannedAt = Date.now();
  scanDir(dir).then((plan) => {
    if (sessions.get(s.id) !== s || s.dir !== dir || !plan) return;
    if (JSON.stringify(plan) === JSON.stringify(s.plan)) return;
    s.plan = plan;
    broadcast();
  });
}

const siteWatched = () => [...clients].some((c) => c.site);

function siteStep(s, now = Date.now()) {
  s.stepAt = now;
  s.pause = sitePause();
  if (!s.dir || !s.plan || !siteWatched()) return false;
  const steps = siteSteps[s.dir] ?? 0;
  if (steps >= SITE_MAX) return false;
  siteSteps[s.dir] = steps + 1;
  saveSite();
  return true;
}

function activityFor(tool = '') {
  if (SEARCH_TOOLS.has(tool)) return 'search';
  if (WEB_TOOLS.has(tool) || tool.startsWith('mcp__')) return 'web';
  if (THINK_TOOLS.has(tool)) return 'think';
  return 'type';
}

// `since` only moves when the state changes: how long it has worked or waited.
function set(agent, state, activity = null, tool = null) {
  const now = Date.now();
  if (agent.state !== state) agent.since = now;
  Object.assign(agent, { state, activity, tool, seenAt: now });
}

// What a finished Bash command means for the Clawd: null when nothing special.
function reactionTo(p, failed) {
  const command = p.tool_name === 'Bash' ? String(p.tool_input?.command ?? '') : '';
  if (TESTS.test(command)) return failed ? 'tests-red' : 'tests-green';
  if (!failed && COMMIT.test(command)) return 'commit';
  return null;
}

// The directory Claude was launched in: the first cwd recorded in the session
// transcript. The cwd of hook payloads follows the session's later `cd`s.
async function launchDir(transcriptPath) {
  try {
    const file = await open(transcriptPath);
    try {
      const { buffer, bytesRead } = await file.read(Buffer.alloc(256 * 1024), 0, 256 * 1024, 0);
      for (const line of buffer.toString('utf8', 0, bytesRead).split('\n')) {
        try {
          const entry = JSON.parse(line);
          if (entry.cwd) return entry.cwd;
        } catch {}
      }
    } finally {
      await file.close();
    }
  } catch {}
  return null;
}

function sessionFor(p) {
  let s = sessions.get(p.session_id);
  if (!s) {
    // Named after the current cwd until the transcript gives the launch directory.
    const now = Date.now();
    s = { id: p.session_id, name: basename(p.cwd ?? ''), dir: p.cwd ?? null, state: 'idle', since: now, activity: null, tool: null, startedAt: now, subagents: new Map() };
    sessions.set(s.id, s);
    rescan(s);
    if (p.transcript_path) {
      launchDir(p.transcript_path).then((dir) => {
        if (dir && sessions.get(s.id) === s && dir !== s.dir) {
          s.name = basename(dir);
          s.dir = dir;
          rescan(s);
          broadcast();
        }
      });
    }
  }
  s.seenAt = Date.now();
  if (p.cwd) s.lastCwd = p.cwd;
  return s;
}

// The session a /clear just started takes the place of the one it ended:
// same name, folder and building site, same spot in the scene.
const CLEAR_WAIT = 10_000;
function cleared(p) {
  const now = Date.now();
  const old = [...sessions.values()].find((o) => o.clearing && now - o.clearing.at < CLEAR_WAIT && [o.clearing.cwd, o.lastCwd, o.dir].includes(p.cwd));
  if (!old) return;
  const { id, clearing, subagents, beforeCompact, ...kept } = old;
  const next = { ...kept, id: p.session_id, state: 'idle', since: now, activity: null, tool: null, startedAt: now, bornAt: now, subagents: new Map(), clearedFrom: id, clearedAt: now, reaction: null, errorAt: null, lastError: null };
  const order = [...sessions];
  sessions.clear();
  for (const [key, s] of order) sessions.set(key === id ? next.id : key, key === id ? next : s);
  if (names[id]) rename(next.id, names[id]).catch(() => {});
}

function apply(p) {
  const event = p.hook_event_name;
  if (!p.session_id || !event) return;
  // Internal tool a subagent calls to hand its report back: not real work.
  if (p.tool_name === 'SubagentHandback') return;
  if (event === 'SessionEnd') {
    // A /clear ends the session and starts a new one in the same folder: the
    // old one waits for it a moment, so its Clawd stays and wipes its memory.
    const old = sessions.get(p.session_id);
    if (old && p.reason === 'clear') old.clearing = { at: Date.now(), cwd: p.cwd ?? null };
    else sessions.delete(p.session_id);
    return;
  }
  if (event === 'SessionStart' && p.source === 'clear' && !sessions.has(p.session_id)) cleared(p);

  const s = sessionFor(p);
  // A subagent started before the server (re)started is unknown: its
  // SubagentStart is gone, so it comes back on its next event, uncounted.
  if (p.agent_id && !s.subagents.has(p.agent_id) && event !== 'SubagentStart' && event !== 'SubagentStop') {
    s.subagents.set(p.agent_id, { id: p.agent_id, type: p.agent_type ?? 'agent', startedAt: Date.now() });
    set(s.subagents.get(p.agent_id), 'working', 'think');
  }
  // Tool events fired inside a subagent should carry its agent_id; anything
  // else is attributed to the main agent.
  const agent = (p.agent_id && s.subagents.get(p.agent_id)) || s;

  switch (event) {
    case 'SessionStart':
      // Fired again once a compaction is done: not a new session.
      if (p.source !== 'compact') set(s, 'idle');
      // A brand new session: the speedrun clock starts.
      if (p.source === 'startup') s.bornAt = Date.now();
      break;
    case 'Stop':
    case 'StopFailure':
      set(s, 'idle');
      break;
    case 'UserPromptSubmit':
      set(s, 'working', 'think');
      if (reviewCommand(p.prompt)) gain(s.id, 'reviews', 1);
      break;
    case 'PreToolUse':
      if (WAIT_TOOLS.has(p.tool_name)) set(agent, 'waiting', 'flag', p.tool_name);
      else set(agent, 'working', activityFor(p.tool_name), p.tool_name);
      break;
    case 'PostToolUseFailure':
    case 'PostToolUse': {
      const failed = event === 'PostToolUseFailure';
      // Not a cancellation: red tests get their own face, any other failure a one-off « oops ».
      const reaction = failed && p.is_interrupt ? null : reactionTo(p, failed);
      if (reaction) agent.reaction = { kind: reaction, at: Date.now() };
      else if (failed && !p.is_interrupt) agent.errorAt = Date.now();
      if (failed && !p.is_interrupt) agent.lastError = { tool: p.tool_name ?? null, at: Date.now() };
      if (agent.state === 'waiting') set(agent, 'working', activityFor(p.tool_name), p.tool_name);
      if (!p.is_interrupt) count(p, agent === s ? s.id : `${s.id}/${agent.id}`, failed);
      siteStep(s);
      // A new folder may just have appeared: the site grows with the project.
      if (Date.now() - (s.scannedAt ?? 0) > RESCAN_EVERY && /^(Write|Edit|MultiEdit|NotebookEdit|Bash)$/.test(p.tool_name ?? '')) rescan(s);
      break;
    }
    case 'PreCompact':
      // Tidies its notes while the conversation is compacted, then goes back to what it was doing.
      s.beforeCompact = { state: s.state, activity: s.activity, tool: s.tool };
      set(s, 'working', 'compact');
      gain(s.id, 'compactions', 1);
      break;
    case 'PostCompact':
      if (s.beforeCompact) set(s, s.beforeCompact.state, s.beforeCompact.activity, s.beforeCompact.tool);
      s.beforeCompact = null;
      break;
    case 'PermissionRequest':
      set(agent, 'waiting', 'flag', p.tool_name);
      break;
    case 'Notification':
      if (WAIT_NOTIFICATIONS.has(p.notification_type)) set(s, 'waiting', 'bubble');
      break;
    case 'SubagentStart': {
      s.subagents.set(p.agent_id, { id: p.agent_id, type: p.agent_type ?? 'agent', startedAt: Date.now() });
      gain(s.id, 'subagents', 1);
      if (REVIEW_AGENT.test(p.agent_type ?? '')) gain(s.id, 'reviews', 1);
      const running = [...sessions.values()].reduce((n, o) => n + o.subagents.size, 0);
      if (running >= 5) unlock('clawd-army', s.id);
      set(s.subagents.get(p.agent_id), 'working', 'think');
      break;
    }
    case 'SubagentStop':
      s.subagents.delete(p.agent_id);
      break;
  }
  watchTokens(p, s);
}

// Tokens: the hooks do not carry them, the transcripts do. After an event,
// the server reads what its transcript gained (a subagent's too) and adds up
// the tokens of the new answers: input, cache writes and output, cache reads
// left out. Where each file was read up to is kept on disk, so a restart
// neither misses nor counts anything twice; a file seen for the first time
// is read from its start, today's answers only.
const TOKEN_FILE = join(ROOT, 'data', 'token-offsets.json');
const TOKEN_FILE_TTL = 7 * 86_400_000; // files untouched that long are forgotten
let tokenFiles = {}; // path -> { offset, ids (the last answers counted), seen }
try {
  tokenFiles = JSON.parse(await readFile(TOKEN_FILE, 'utf8'));
} catch {}
let tokenSaving = null;
function saveTokenFiles() {
  tokenSaving ??= setTimeout(async () => {
    tokenSaving = null;
    const now = Date.now();
    for (const [path, f] of Object.entries(tokenFiles)) if (now - (f.seen ?? 0) > TOKEN_FILE_TTL) delete tokenFiles[path];
    try {
      await mkdir(dirname(TOKEN_FILE), { recursive: true });
      await writeFile(TOKEN_FILE, JSON.stringify(tokenFiles));
    } catch {}
  }, 2000);
}
const tokensOf = (u) => (u?.input_tokens || 0) + (u?.cache_creation_input_tokens || 0) + (u?.output_tokens || 0);

const tokenTimers = new Map();
function watchTokens(p, s) {
  const main = p.transcript_path;
  if (typeof main !== 'string' || !main.endsWith('.jsonl')) return;
  const later = (path, key) => {
    clearTimeout(tokenTimers.get(path));
    // Once the events calm down: the transcript is written around them.
    tokenTimers.set(path, setTimeout(() => {
      tokenTimers.delete(path);
      readTokens(path, key).catch(() => {});
    }, 1000));
  };
  later(main, s.id);
  if (p.agent_id) {
    const sub = typeof p.agent_transcript_path === 'string' ? p.agent_transcript_path : join(dirname(main), basename(main, '.jsonl'), 'subagents', `agent-${p.agent_id}.jsonl`);
    later(sub, `${s.id}/${p.agent_id}`);
  }
}

const reading = new Set();
const readAgain = new Set(); // asked again while being read
async function readTokens(path, key) {
  if (reading.has(path)) return readAgain.add(path);
  reading.add(path);
  let fh = null;
  try {
    fh = await open(path, 'r');
    const f = (tokenFiles[path] ??= { offset: 0, ids: [] });
    f.seen = Date.now();
    const { size } = await fh.stat();
    if (size < f.offset) f.offset = 0; // the file was rewritten
    if (size === f.offset) return;
    const buf = Buffer.alloc(size - f.offset);
    await fh.read(buf, 0, buf.length, f.offset);
    // Whole lines only: a line being written is read next time.
    const end = buf.lastIndexOf(0x0a);
    if (end < 0) return;
    f.offset += end + 1;
    let n = 0;
    for (const line of buf.toString('utf8', 0, end).split('\n')) {
      if (!line.includes('"usage"')) continue;
      let e;
      try {
        e = JSON.parse(line);
      } catch {
        continue;
      }
      if (e.type !== 'assistant' || !e.message?.usage) continue;
      if (new Date(e.timestamp).toLocaleDateString('sv') !== today()) continue;
      // One answer comes as a line per block, each with the same usage.
      const id = e.message.id;
      if (id) {
        if (f.ids.includes(id)) continue;
        f.ids = [...f.ids.slice(-19), id];
      }
      n += tokensOf(e.message.usage);
    }
    saveTokenFiles();
    if (n > 0) {
      gain(key, 'tokens', n);
      broadcast();
    }
  } catch {
  } finally {
    reading.delete(path);
    await fh?.close();
    if (readAgain.delete(path)) readTokens(path, key).catch(() => {});
  }
}

// Counts a day again from the transcripts (scripts/backfill-today.mjs): the
// day's counters start over, then each event is counted at its own time,
// unlocking achievements on the way. Sessions and Clawds are left alone.
// Events: { at, type: 'tool', payload, failed } | { at, type: 'minutes', key, n }
// | { at, type: 'subagent', key, agentType } | { at, type: 'review', key }
// | { at, type: 'compact', key } | { at, type: 'tokens', key, n }.
// A past day (YYYY-MM-DD) is counted aside and replaces its entry in the
// history; today's counters stay as they are.
function replay(events, day = dayKey(new Date())) {
  const past = day !== dayKey(new Date());
  const kept = past && { stats, paths, gains, lastRed: new Map(lastRed), fixedCycles };
  stats = { ...emptyStats(), day };
  paths = new Set();
  gains = [];
  lastRed.clear();
  fixedCycles = [];
  replayingPast = past;
  try {
    for (const e of [...events].sort((a, b) => a.at - b.at)) {
      if (new Date(e.at).toLocaleDateString('sv') !== day) continue;
      replayAt = e.at;
      if (e.type === 'tool') count(e.payload, e.key, !!e.failed);
      else if (e.type === 'minutes') gain(e.key, 'minutes', e.n);
      else if (e.type === 'subagent') {
        gain(e.key, 'subagents', 1);
        if (REVIEW_AGENT.test(e.agentType ?? '')) gain(e.key, 'reviews', 1);
      } else if (e.type === 'review') gain(e.key, 'reviews', 1);
      else if (e.type === 'compact') gain(e.key, 'compactions', 1);
      else if (e.type === 'tokens') gain(e.key, 'tokens', e.n);
    }
  } finally {
    replayAt = null;
    replayingPast = false;
  }
  if (past) {
    const counted = { ...stats, paths: [...paths] };
    archive(counted);
    ({ stats, paths, gains, fixedCycles } = kept);
    lastRed.clear();
    for (const [k, v] of kept.lastRed) lastRed.set(k, v);
    return counted;
  }
  // Their bubbles would all fly at once: the totals just jump.
  gains = [];
  saveStats();
  return stats;
}

function snapshot() {
  return {
    stats,
    gains,
    achievements: { unlocked: achievements.unlocked, progress: progress(), recent: unlocks },
    sessions: [...sessions.values()].map(({ subagents, beforeCompact, plan, stepAt, pause, scannedAt, ...s }) => ({
      ...s,
      name: names[s.id] ?? s.name,
      site: plan ? { plan, steps: siteSteps[s.dir] ?? 0 } : null,
      subagents: [...subagents.values()].map((a) => ({ ...a, name: names[`${s.id}/${a.id}`] ?? null })),
    })),
  };
}

function broadcast() {
  const data = `data: ${JSON.stringify(snapshot())}\n\n`;
  for (const res of clients) res.write(data);
}

// Drops agents whose end event never arrived (crash, killed terminal).
setInterval(() => {
  const now = Date.now();
  let changed = false;
  for (const [id, s] of sessions) {
    if (now - s.seenAt > SESSION_TTL) changed = sessions.delete(id);
    for (const [aid, a] of s.subagents) if (now - a.seenAt > SUBAGENT_TTL) changed = s.subagents.delete(aid);
  }
  if (changed) broadcast();
}, 60_000);

setInterval(() => {
  for (const res of clients) res.write(': ping\n\n');
}, 25_000);

// Working time, every agent together: each minute an agent spends working
// counts once it is done, as a bubble of its own.
let workCheck = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = now - workCheck;
  workCheck = now;
  let changed = false;
  for (const s of sessions.values()) {
    for (const [key, a] of [[s.id, s], ...[...s.subagents.values()].map((sub) => [`${s.id}/${sub.id}`, sub])]) {
      if (a.state !== 'working' || now - a.seenAt > WORK_GAP) continue;
      a.workMs = (a.workMs ?? 0) + dt;
      if (a.workMs < 60_000) continue;
      const minutes = Math.floor(a.workMs / 60_000);
      a.workMs -= minutes * 60_000;
      gain(key, 'minutes', minutes);
      changed = true;
    }
  }
  // A /clear whose new session never came: the old one goes after all.
  for (const [id, s] of sessions) {
    if (s.clearing && now - s.clearing.at > CLEAR_WAIT) {
      sessions.delete(id);
      changed = true;
    }
  }
  // Achievements that come with time: sessions side by side, a long session, a long wait.
  const live = [...sessions.values()].filter((s) => now - s.seenAt <= WORK_GAP);
  const working = live.filter((s) => s.state === 'working');
  if (working.length >= 3) changed = unlock('multitasker', working[0].id) || changed;
  for (const s of live) {
    if (now - s.startedAt > MARATHON_SESSION) changed = unlock('marathon-session', s.id) || changed;
    for (const [key, a] of [[s.id, s], ...[...s.subagents.values()].map((sub) => [`${s.id}/${sub.id}`, sub])]) {
      if (a.state === 'waiting' && now - a.since > PATIENT_ZERO) changed = unlock('patient-zero', key) || changed;
    }
  }
  if (changed) broadcast();
}, 5000);

// Midnight: the counters go back to zero even with no agent at work.
setInterval(() => {
  if (rollDay()) broadcast();
}, 60_000);

// The minimum pace of the building sites, between two tool calls.
setInterval(() => {
  const now = Date.now();
  let changed = false;
  for (const s of sessions.values()) if (now - (s.stepAt ?? 0) >= (s.pause ?? 0)) changed = siteStep(s, now) || changed;
  if (changed) broadcast();
}, 1000);

async function serveStatic(pathname, res) {
  const file = normalize(join(PUBLIC, pathname === '/' ? 'index.html' : pathname));
  if (!file.startsWith(PUBLIC)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    // no-cache: the browser revalidates, so edits show up on the next reload.
    res
      .writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' })
      .end(body);
  } catch {
    res.writeHead(404).end();
  }
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');

  if (req.method === 'POST' && pathname === '/event') {
    let body = '';
    for await (const chunk of req) body += chunk;
    try {
      apply(JSON.parse(body));
    } catch {
      return res.writeHead(400).end();
    }
    broadcast();
    return res.writeHead(204).end();
  }

  if (req.method === 'POST' && pathname === '/replay') {
    let body = '';
    for await (const chunk of req) body += chunk;
    try {
      const { events, day } = JSON.parse(body);
      if (!Array.isArray(events) || (day !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(day))) throw new Error();
      const seq = unlockSeq;
      const counted = replay(events, day);
      const unlocked = unlocks.filter((u) => u.seq > seq).map((u) => u.id);
      broadcast();
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ stats: counted, unlocked }));
    } catch {
      return res.writeHead(400).end();
    }
  }

  if (req.method === 'POST' && pathname === '/rename') {
    let body = '';
    for await (const chunk of req) body += chunk;
    try {
      const { key, name } = JSON.parse(body);
      if (typeof key !== 'string' || !key) throw new Error();
      await rename(key, name);
    } catch {
      return res.writeHead(400).end();
    }
    broadcast();
    return res.writeHead(204).end();
  }

  if (pathname === '/events') {
    // Watching in building site mode is what keeps the sites going.
    res.site = new URL(req.url, 'http://localhost').searchParams.get('site') === '1';
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (pathname === '/state') {
    return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(snapshot(), null, 2));
  }

  return serveStatic(pathname, res);
}).listen(PORT, '127.0.0.1', () => console.log(`clawd-pwa: http://localhost:${PORT}`));
