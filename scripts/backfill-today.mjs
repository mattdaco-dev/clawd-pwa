#!/usr/bin/env node
// Counts today again from the Claude Code transcripts, for a day the server
// missed (off, restarted, or older than the counters): reads every session
// and subagent transcript touched today, turns its tool calls into the hook
// payloads the server counts, and sends them to /replay, which starts the
// day's counters over and unlocks achievements on the way. With --day, a
// past day is counted again the same way and replaces its entry in the
// history, today's counters untouched.
//
//   node scripts/backfill-today.mjs [--dry] [--day YYYY-MM-DD]
//
// Nothing leaves the machine: the transcripts are read here and sent to the
// local server only. --dry prints what would be sent, by kind, and stops.
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

const PROJECTS = join(homedir(), '.claude', 'projects');
const PORT = Number(process.env.CLAWD_PORT ?? 4777);
const dry = process.argv.includes('--dry');
// --day YYYY-MM-DD counts a past day again, in the history; today by default.
const dayArg = process.argv[process.argv.indexOf('--day') + 1];
const day = process.argv.includes('--day') ? dayArg : null;
if (day !== null && !/^\d{4}-\d{2}-\d{2}$/.test(day ?? '')) {
  console.error('Usage: backfill-today.mjs [--dry] [--day YYYY-MM-DD]');
  process.exit(1);
}

const start = day ? new Date(`${day}T00:00:00`) : new Date();
start.setHours(0, 0, 0, 0);
const label = day ?? 'today';
const isToday = (t) => t >= start.getTime() && t < start.getTime() + 86_400_000;

async function lines(file) {
  const out = [];
  for (const line of (await readFile(file, 'utf8')).split('\n')) {
    if (!line) continue;
    try {
      out.push(JSON.parse(line));
    } catch {}
  }
  return out;
}

// Tool results, as the PostToolUse payloads the hook would have sent.
function toolEvents(entries, sessionId, key) {
  const events = [];
  const calls = new Map();
  const answers = new Set(); // one answer comes as a line per block, each with the same usage
  for (const e of entries) {
    const at = Date.parse(e.timestamp);
    if (e.type === 'assistant') {
      // Its tokens: input, cache writes and output, cache reads left out (as the server counts them).
      const u = e.message?.usage;
      const id = e.message?.id;
      if (u && isToday(at) && !(id && answers.has(id))) {
        if (id) answers.add(id);
        const n = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0);
        if (n > 0) events.push({ at, type: 'tokens', key, n });
      }
      for (const block of e.message?.content ?? []) {
        if (block?.type !== 'tool_use') continue;
        calls.set(block.id, block);
        // A subagent called by the main agent.
        if ((block.name === 'Agent' || block.name === 'Task') && key === sessionId && isToday(at)) events.push({ at, type: 'subagent', key, agentType: block.input?.subagent_type ?? null });
      }
    } else if (e.type === 'user' && e.toolUseResult !== undefined && isToday(at)) {
      const result = (e.message?.content ?? []).find((c) => c?.type === 'tool_result');
      const call = result && calls.get(result.tool_use_id);
      if (!call || e.toolUseResult?.interrupted) continue;
      events.push({
        at,
        type: 'tool',
        key,
        failed: !!result.is_error,
        payload: { session_id: sessionId, hook_event_name: result.is_error ? 'PostToolUseFailure' : 'PostToolUse', tool_name: call.name, tool_input: call.input, tool_response: e.toolUseResult },
      });
    } else if (e.type === 'user' && key === sessionId && isToday(at) && /<command-name>\/[\w:-]*review[\w:-]*<\/command-name>/i.test(typeof e.message?.content === 'string' ? e.message.content : '')) {
      // A review typed as a slash command.
      events.push({ at, type: 'review', key });
    } else if (e.type === 'system' && e.subtype === 'compact_boundary' && isToday(at) && key === sessionId) {
      events.push({ at, type: 'compact', key });
    }
  }
  return events;
}

// Working time: from each prompt to the agent's last move before the next
// one, a gap of more than 15 minutes counting as a pause (as the server's own
// count does). Whole minutes are sent as they add up.
const WORK_GAP = 15 * 60_000;
const isPrompt = (e) => e.type === 'user' && e.toolUseResult === undefined && !e.isMeta;
function workMinutes(entries, key, sidechain) {
  const events = [];
  let ms = 0;
  let last = null; // time of the last entry of the turn under way; null between turns
  for (const e of entries) {
    const at = Date.parse(e.timestamp);
    if (!isToday(at) || !['user', 'assistant', 'system'].includes(e.type)) continue;
    if (isPrompt(e) || (sidechain && last === null)) {
      last = at;
      continue;
    }
    if (last === null) continue;
    ms += Math.min(Math.max(0, at - last), WORK_GAP);
    last = at;
    const n = Math.floor(ms / 60_000);
    if (n) {
      ms -= n * 60_000;
      events.push({ at, type: 'minutes', key, n });
    }
    // The turn is over once the agent hands back: the next prompt opens another.
    if (e.type === 'system' && (e.subtype === 'turn_duration' || e.subtype === 'stop_hook_summary')) last = null;
  }
  return events;
}

async function touchedToday(file) {
  try {
    return (await stat(file)).mtimeMs >= start.getTime();
  } catch {
    return false;
  }
}

const events = [];
for (const project of await readdir(PROJECTS).catch(() => [])) {
  const dir = join(PROJECTS, project);
  for (const name of await readdir(dir).catch(() => [])) {
    if (!name.endsWith('.jsonl')) continue;
    const file = join(dir, name);
    if (!(await touchedToday(file))) continue;
    const sessionId = basename(name, '.jsonl');
    const entries = await lines(file);
    events.push(...toolEvents(entries, sessionId, sessionId), ...workMinutes(entries, sessionId, false));
    const subDir = join(dir, sessionId, 'subagents');
    for (const sub of await readdir(subDir).catch(() => [])) {
      if (!sub.endsWith('.jsonl') || !(await touchedToday(join(subDir, sub)))) continue;
      const key = `${sessionId}/${basename(sub, '.jsonl').replace(/^agent-/, '')}`;
      const subEntries = await lines(join(subDir, sub));
      events.push(...toolEvents(subEntries, sessionId, key), ...workMinutes(subEntries, key, true));
    }
  }
}

const byType = {};
for (const e of events) {
  const kind = e.type === 'tool' ? `tool:${e.payload.tool_name}` : e.type;
  byType[kind] = (byType[kind] ?? 0) + (e.n ?? 1);
}
console.log(`${events.length} events from the transcripts of ${label}:`, byType);
if (dry) process.exit(0);

const res = await fetch(`http://127.0.0.1:${PORT}/replay`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(day ? { events, day } : { events }),
});
if (!res.ok) {
  console.error(`The server refused the replay: ${res.status}`);
  process.exit(1);
}
const { stats, unlocked } = await res.json();
console.log(`${label}, counted again:`, stats);
console.log('Achievements unlocked:', unlocked.join(', ') || 'none');
