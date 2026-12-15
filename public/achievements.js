// The achievements, shared by the server (which unlocks them) and the PWA
// (which shows them). Plain data and pure functions: no DOM, no Node.
//
// period: the span a count runs over (day, week, month, year, all time), or
// 'secret' for one-off moments. Counting ones have a goal and read their
// value from that period's totals (see Totals below); `when` adds a
// condition. Event ones (event: true) are unlocked by the server when the
// moment happens. Each unlocks once for good, then keeps counting the
// periods it was earned again.
//
// Most counting ones come as a ladder of tiers (ladder below): each tier is
// an achievement of its own (id-1, id-2...), grouped back into one line by
// the PWA.
//
// Totals: the day's counters (added, removed, fixes, commits, testsGreen,
// testsRed, files, minutes, subagents, web, docs, compactions, reviews) summed over the
// period, plus activeDays, the days of the period with any activity. The day
// also has languages (edited today, by file extension); all time has streak
// (active days in a row up to today).

// Tile colors, lowest tier first; secret ones have their own.
export const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'ruby', 'master'];
export const PERIODS = ['day', 'week', 'month', 'year', 'all', 'secret'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
// Points per tier, higher over longer periods.
const POINTS = {
  day: [5, 10, 25, 50, 100, 150, 200],
  week: [10, 25, 50, 100, 150, 200, 250],
  month: [25, 50, 100, 150, 200, 250, 300],
  year: [50, 100, 150, 200, 250, 300, 400],
  all: [10, 25, 50, 100, 150, 200, 300],
};

const n = (v) => v.toLocaleString('en');
const h = (minutes) => `${n(minutes / 60)} h`;

// The tiers of one count: a goal each, the points and colors rising with them.
// Goals mostly climb by 1, 2.5, 5, 10...; counts with a ceiling (days in a
// week, languages) climb evenly.
function ladder({ id, name, goals, desc, period, pts = POINTS[period], ...rest }) {
  return goals.map((goal, i) => ({
    ...rest,
    period,
    id: `${id}-${i + 1}`,
    group: id,
    level: i + 1,
    levels: goals.length,
    tier: TIERS[i],
    pts: pts[i],
    baseName: name,
    name: goals.length > 1 ? `${name} ${ROMAN[i]}` : name,
    desc: desc(goal),
    goal,
  }));
}

const single = (a) => ({ group: a.id, level: 1, levels: 1, baseName: a.name, ...a });

export const ACHIEVEMENTS = [
  // Day
  { id: 'morning-coffee', period: 'day', icon: 'sun', tier: 'bronze', pts: 5, name: 'Morning Coffee', desc: 'First commit of the day', event: true },
  ...ladder({ id: 'wall-of-text', period: 'day', icon: 'plus', name: 'Wall of Text', goals: [500, 1000, 2500, 5000, 10_000, 25_000, 50_000], desc: (g) => `Add ${n(g)} lines in a day`, value: (t) => t.added }),
  ...ladder({ id: 'spring-cleaning', period: 'day', icon: 'minus', name: 'Spring Cleaning', goals: [250, 500, 1000, 2500, 5000, 10_000, 25_000], desc: (g) => `Remove more lines than you add, at least ${n(g)} removed`, value: (t) => t.removed, when: (t) => t.removed > t.added }),
  ...ladder({ id: 'exterminator', period: 'day', icon: 'bug', name: 'Exterminator', goals: [2, 5, 10, 25, 50, 100], desc: (g) => `Fix ${g} bugs in a day`, value: (t) => t.fixes }),
  ...ladder({ id: 'commit-machine', period: 'day', icon: 'commit', name: 'Commit Machine', goals: [10, 25, 50, 100, 250, 500, 1000], desc: (g) => `${g} commits in a day`, value: (t) => t.commits }),
  ...ladder({ id: 'all-green', period: 'day', icon: 'check', name: 'All Green', goals: [5, 10, 25, 50, 100, 250], desc: (g) => `${g} green test runs in a day, none red`, value: (t) => t.testsGreen, when: (t) => t.testsRed === 0 }),
  ...ladder({ id: 'test-addict', period: 'day', icon: 'flask', name: 'Test Addict', goals: [10, 25, 50, 100, 250, 500], desc: (g) => `Run the tests ${g} times in a day`, value: (t) => t.testsGreen + t.testsRed }),
  ...ladder({ id: 'librarian', period: 'day', icon: 'page', name: 'Librarian', goals: [10, 25, 50, 100, 250, 500, 1000], desc: (g) => `Edit ${g} different files in a day`, value: (t) => t.files }),
  ...ladder({ id: 'hive-mind', period: 'day', icon: 'clawd', name: 'Hive Mind', goals: [5, 10, 25, 50, 100, 250, 500], desc: (g) => `Call ${g} subagents in a day`, value: (t) => t.subagents }),
  ...ladder({ id: 'overtime', period: 'day', icon: 'clock', name: 'Overtime', goals: [60, 120, 240, 480, 960, 1440, 2880], desc: (g) => `${h(g)} of agent working time in a day`, value: (t) => t.minutes, unit: 'minutes' }),
  ...ladder({ id: 'surfer', period: 'day', icon: 'globe', name: 'Surfer', goals: [10, 25, 50, 100, 250, 500], desc: (g) => `${g} web pages or searches in a day`, value: (t) => t.web }),
  ...ladder({ id: 'polyglot', period: 'day', icon: 'letters', name: 'Polyglot', goals: [3, 5, 7], desc: (g) => `Edit files in ${g} different languages in a day`, value: (t) => t.languages }),
  ...ladder({ id: 'second-opinion', period: 'day', icon: 'eye', name: 'Second Opinion', goals: [3, 5, 10, 25, 50, 100], desc: (g) => `${g} reviews in a day`, value: (t) => t.reviews }),
  ...ladder({ id: 'compactor', period: 'day', icon: 'squeeze', name: 'Compactor', goals: [2, 5, 10, 25], desc: (g) => `${g} conversation compactions in a day`, value: (t) => t.compactions }),
  single({ id: 'balanced', period: 'day', icon: 'scale', tier: 'silver', pts: 25, name: 'Balanced', desc: 'Add and remove as many lines, within 5 %, at least 500 each', goal: 500, value: (t) => Math.min(t.added, t.removed), when: (t) => Math.abs(t.added - t.removed) <= 0.05 * Math.max(t.added, t.removed) }),
  { id: 'phoenix', period: 'day', icon: 'flame', tier: 'bronze', pts: 5, name: 'Phoenix', desc: 'Red tests, then green within 5 minutes', event: true },
  { id: 'clawd-army', period: 'day', icon: 'clawd', tier: 'gold', pts: 50, name: 'Clawd Army', desc: '5 subagents at work at the same time', event: true },
  { id: 'big-bang', period: 'day', icon: 'bomb', tier: 'bronze', pts: 10, name: 'Big Bang', desc: 'Write 500 lines or more in a single edit', event: true },
  { id: 'surgeon', period: 'day', icon: 'scalpel', tier: 'silver', pts: 25, name: 'Surgeon', desc: 'Change a single line in a file of more than 1,000 lines', event: true },
  { id: 'speedrun', period: 'day', icon: 'bolt', tier: 'bronze', pts: 10, name: 'Speedrun', desc: 'Commit within 10 minutes of starting a session', event: true },
  { id: 'marathon-session', period: 'day', icon: 'clock', tier: 'silver', pts: 25, name: 'Marathon Session', desc: 'Keep a session going for more than 6 hours', event: true },
  { id: 'multitasker', period: 'day', icon: 'windows', tier: 'silver', pts: 25, name: 'Multitasker', desc: '3 main sessions at work at the same time', event: true },
  { id: 'patient-zero', period: 'day', icon: 'hourglass', tier: 'bronze', pts: 5, name: 'Patient Zero', desc: 'Leave an agent waiting for you more than 30 minutes', event: true },
  { id: 'firefighter', period: 'day', icon: 'drop', tier: 'gold', pts: 50, name: 'Firefighter', desc: 'Red tests turned green 3 times within an hour', event: true },
  { id: 'tidy-up', period: 'day', icon: 'broom', tier: 'bronze', pts: 10, name: 'Tidy Up', desc: 'A refactor commit that removes more lines than it adds', event: true },
  { id: 'lunch-break', period: 'day', icon: 'sandwich', tier: 'bronze', pts: 10, name: 'Lunch Break', desc: 'Work before noon and after 1 pm, nothing in between', event: true },
  { id: 'rest-day', period: 'day', icon: 'bed', tier: 'bronze', pts: 10, name: 'Well Deserved Rest', desc: 'A weekday off after 5 days of work in a row', event: true },
  // Week
  ...ladder({ id: 'full-week', period: 'week', icon: 'calendar', name: 'Full Week', goals: [5, 6, 7], desc: (g) => `Agents at work ${g} days of the week`, value: (t) => t.activeDays }),
  ...ladder({ id: 'ten-thousand', period: 'week', icon: 'plus', name: 'Ten Thousand', goals: [5000, 10_000, 25_000, 50_000, 100_000, 250_000], desc: (g) => `Add ${n(g)} lines in a week`, value: (t) => t.added }),
  ...ladder({ id: 'bug-hunter', period: 'week', icon: 'bug', name: 'Bug Hunter', goals: [10, 25, 50, 100, 250], desc: (g) => `Fix ${g} bugs in a week`, value: (t) => t.fixes }),
  ...ladder({ id: 'researcher', period: 'week', icon: 'globe', name: 'Researcher', goals: [25, 50, 100, 250, 500, 1000], desc: (g) => `${g} web pages or searches in a week`, value: (t) => t.web }),
  ...ladder({ id: 'peer-review', period: 'week', icon: 'eye', name: 'Peer Review', goals: [10, 25, 50, 100, 250, 500], desc: (g) => `${g} reviews in a week`, value: (t) => t.reviews }),
  ...ladder({ id: 'docs-hero', period: 'week', icon: 'book', name: 'Docs Hero', goals: [5, 10, 25, 50, 100, 250], desc: (g) => `${g} docs commits in a week`, value: (t) => t.docs }),
  { id: 'weekend-warrior', period: 'week', icon: 'star', tier: 'bronze', pts: 10, name: 'Weekend Warrior', desc: 'Commit on Saturday and on Sunday', event: true },
  // Month
  ...ladder({ id: 'marathon', period: 'month', icon: 'calendar', name: 'Marathon', goals: [15, 20, 25], desc: (g) => `Agents at work ${g} days in a month`, value: (t) => t.activeDays }),
  ...ladder({ id: 'centurion', period: 'month', icon: 'commit', name: 'Centurion', goals: [50, 100, 250, 500, 1000, 2500, 5000], desc: (g) => `${g} commits in a month`, value: (t) => t.commits }),
  ...ladder({ id: 'pest-control', period: 'month', icon: 'bug', name: 'Pest Control', goals: [25, 50, 100, 250, 500, 1000], desc: (g) => `Fix ${g} bugs in a month`, value: (t) => t.fixes }),
  ...ladder({ id: 'quality-gate', period: 'month', icon: 'eye', name: 'Quality Gate', goals: [25, 50, 100, 250, 500, 1000], desc: (g) => `${g} reviews in a month`, value: (t) => t.reviews }),
  ...ladder({ id: 'less-is-more', period: 'month', icon: 'minus', name: 'Less Is More', goals: [5000, 10_000, 25_000, 50_000, 100_000, 250_000], desc: (g) => `Remove ${n(g)} lines in a month`, value: (t) => t.removed }),
  // Year
  ...ladder({ id: 'commit-legend', period: 'year', icon: 'commit', name: 'Commit Legend', goals: [500, 1000, 2500, 5000, 10_000, 25_000, 50_000], desc: (g) => `${n(g)} commits in a year`, value: (t) => t.commits }),
  ...ladder({ id: 'novelist', period: 'year', icon: 'plus', name: 'Novelist', goals: [50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000], desc: (g) => `Add ${n(g)} lines in a year`, value: (t) => t.added }),
  ...ladder({ id: 'dedication', period: 'year', icon: 'calendar', name: 'Dedication', goals: [100, 200, 250], desc: (g) => `Agents at work ${g} days in a year`, value: (t) => t.activeDays }),
  ...ladder({ id: 'hours-logged', period: 'year', icon: 'clock', name: 'Hours Logged', goals: [15_000, 30_000, 60_000, 150_000, 300_000, 600_000], desc: (g) => `${h(g)} of agent working time in a year`, value: (t) => t.minutes, unit: 'minutes' }),
  // All time
  ...ladder({ id: 'on-a-roll', period: 'all', icon: 'flame', name: 'On a Roll', goals: [3, 7, 14, 30, 60, 100, 365], desc: (g) => `Agents at work ${g} days in a row`, value: (t) => t.streak }),
  ...ladder({ id: 'bug-slayer', period: 'all', icon: 'bug', name: 'Bug Slayer', goals: [10, 25, 50, 100, 250, 500, 1000], desc: (g) => `Fix ${n(g)} bugs in all`, value: (t) => t.fixes }),
  ...ladder({ id: 'eagle-eye', period: 'all', icon: 'eye', name: 'Eagle Eye', goals: [25, 50, 100, 250, 500, 1000, 2500], desc: (g) => `${n(g)} reviews in all`, value: (t) => t.reviews }),
  ...ladder({ id: 'prolific', period: 'all', icon: 'star', name: 'Prolific', goals: [10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000], desc: (g) => `Add ${n(g)} lines in all`, value: (t) => t.added }),
  // Secret: shown as ??? until unlocked.
  { id: 'night-owl', period: 'secret', icon: 'moon', tier: 'secret', pts: 10, name: 'Night Owl', desc: 'Commit between midnight and 5 am', event: true },
  { id: 'living-dangerously', period: 'secret', icon: 'flame', tier: 'secret', pts: 10, name: 'Living Dangerously', desc: 'Commit on a Friday after 6 pm', event: true },
  { id: 'ctrl-z', period: 'secret', icon: 'undo', tier: 'secret', pts: 5, name: 'Ctrl+Z', desc: 'Commit a revert', event: true },
  { id: 'trick-or-commit', period: 'secret', icon: 'pumpkin', tier: 'secret', pts: 10, name: 'Trick or Commit', desc: 'Commit on Halloween', event: true },
  { id: 'fresh-start', period: 'secret', icon: 'firework', tier: 'secret', pts: 10, name: 'Fresh Start', desc: 'Commit on New Year\'s Day', event: true },
  { id: 'friday-13', period: 'secret', icon: 'cat', tier: 'secret', pts: 13, name: 'Unlucky Commit', desc: 'Commit on Friday the 13th', event: true },
  { id: 'elves-at-work', period: 'secret', icon: 'gift', tier: 'secret', pts: 10, name: 'Elves at Work', desc: 'Agents at work on 24 or 25 December', event: true },
].map((a) => (a.group ? a : single(a)));

// Achievements unlocked before they came in tiers: the tier they are now, and
// every tier under it.
export const RENAMED = {
  'wall-of-text': 'wall-of-text-2', 'spring-cleaning': 'spring-cleaning-1', exterminator: 'exterminator-2',
  'commit-machine': 'commit-machine-2', 'all-green': 'all-green-2', 'test-addict': 'test-addict-2', librarian: 'librarian-2',
  'hive-mind': 'hive-mind-2', overtime: 'overtime-3', surfer: 'surfer-2', polyglot: 'polyglot-2', compactor: 'compactor-2',
  'full-week': 'full-week-1', 'ten-thousand': 'ten-thousand-2', 'bug-hunter': 'bug-hunter-2', researcher: 'researcher-2',
  'docs-hero': 'docs-hero-2', marathon: 'marathon-2', centurion: 'centurion-2', 'pest-control': 'pest-control-2',
  'less-is-more': 'less-is-more-2', 'thousand-commits': 'commit-legend-2', novelist: 'novelist-2', dedication: 'dedication-2',
  'thousand-hours': 'hours-logged-3', 'streak-3': 'on-a-roll-1', 'streak-7': 'on-a-roll-2', 'streak-30': 'on-a-roll-4',
  'fixes-10': 'bug-slayer-1', 'fixes-100': 'bug-slayer-2', 'fixes-1000': 'bug-slayer-3', 'lines-10k': 'prolific-1', 'lines-1m': 'prolific-3',
};

// The counter each achievement is about, by group: it shines while the
// achievement pops. The others (days at work, sessions, dates) have none, and
// the trophy button shines instead.
const ABOUT = {
  added: ['wall-of-text', 'ten-thousand', 'novelist', 'prolific', 'balanced'],
  removed: ['spring-cleaning', 'less-is-more', 'tidy-up'],
  fixes: ['exterminator', 'bug-hunter', 'pest-control', 'bug-slayer'],
  commits: ['commit-machine', 'centurion', 'commit-legend', 'docs-hero', 'morning-coffee', 'weekend-warrior', 'speedrun', 'night-owl', 'living-dangerously', 'ctrl-z', 'trick-or-commit', 'fresh-start', 'friday-13'],
  tests: ['all-green', 'test-addict', 'phoenix', 'firefighter'],
  files: ['librarian', 'polyglot', 'big-bang', 'surgeon'],
  minutes: ['overtime', 'hours-logged', 'marathon-session'],
  subagents: ['hive-mind', 'clawd-army'],
  web: ['surfer', 'researcher'],
  reviews: ['second-opinion', 'peer-review', 'quality-gate', 'eagle-eye'],
};
export const COUNTER_OF = Object.fromEntries(Object.entries(ABOUT).flatMap(([counter, groups]) => groups.map((g) => [g, counter])));

export const BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// The key of the period a date falls in, in local time: weeks start on Monday
// and are named after it. Secret moments count once a day.
export function periodKey(period, d = new Date()) {
  if (period === 'week') {
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    return `W${dayKey(monday)}`;
  }
  if (period === 'month') return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  if (period === 'year') return String(d.getFullYear());
  if (period === 'all') return 'all';
  return dayKey(d);
}

// Whether a day's counters show any work.
export const activeDay = (s) => (s.minutes || 0) + (s.added || 0) + (s.removed || 0) + (s.commits || 0) + (s.web || 0) + (s.subagents || 0) > 0;
