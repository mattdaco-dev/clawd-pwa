// The achievements, shared by the server (which unlocks them) and the PWA
// (which shows them). Plain data and pure functions: no DOM, no Node.
//
// period: the span a count runs over (day, week, month, year), or 'secret'
// for one-off moments. Counting ones have a goal and read their value from
// that period's totals (see Totals below); `when` adds a condition. Event
// ones (event: true) are unlocked by the server when the moment happens.
// Each unlocks once for good, then keeps counting the periods it was earned
// again.
//
// Totals: the day's counters (added, removed, fixes, commits, testsGreen,
// testsRed, files, minutes, subagents, web, docs, compactions) summed over the
// period, plus activeDays, the days of the period with any activity. The day
// also has languages (edited today, by file extension); all time has streak
// (active days in a row up to today).

export const TIERS = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', secret: 'Secret' };
export const PERIODS = ['day', 'week', 'month', 'year', 'all', 'secret'];

export const ACHIEVEMENTS = [
  // Day
  { id: 'morning-coffee', period: 'day', icon: 'sun', tier: 'bronze', pts: 5, name: 'Morning Coffee', desc: 'First commit of the day', event: true },
  { id: 'wall-of-text', period: 'day', icon: 'plus', tier: 'bronze', pts: 10, name: 'Wall of Text', desc: 'Add 1,000 lines in a day', goal: 1000, value: (t) => t.added },
  { id: 'spring-cleaning', period: 'day', icon: 'minus', tier: 'silver', pts: 25, name: 'Spring Cleaning', desc: 'Remove more lines than you add, at least 300 removed', goal: 300, value: (t) => t.removed, when: (t) => t.removed > t.added },
  { id: 'exterminator', period: 'day', icon: 'bug', tier: 'silver', pts: 25, name: 'Exterminator', desc: 'Fix 5 bugs in a day', goal: 5, value: (t) => t.fixes },
  { id: 'commit-machine', period: 'day', icon: 'commit', tier: 'silver', pts: 25, name: 'Commit Machine', desc: '20 commits in a day', goal: 20, value: (t) => t.commits },
  { id: 'all-green', period: 'day', icon: 'check', tier: 'bronze', pts: 10, name: 'All Green', desc: '10 green test runs in a day, none red', goal: 10, value: (t) => t.testsGreen, when: (t) => t.testsRed === 0 },
  { id: 'phoenix', period: 'day', icon: 'flame', tier: 'bronze', pts: 5, name: 'Phoenix', desc: 'Red tests, then green within 5 minutes', event: true },
  { id: 'hive-mind', period: 'day', icon: 'clawd', tier: 'bronze', pts: 10, name: 'Hive Mind', desc: 'Call 10 subagents in a day', goal: 10, value: (t) => t.subagents },
  { id: 'clawd-army', period: 'day', icon: 'clawd', tier: 'gold', pts: 50, name: 'Clawd Army', desc: '5 subagents at work at the same time', event: true },
  { id: 'overtime', period: 'day', icon: 'clock', tier: 'silver', pts: 25, name: 'Overtime', desc: '8 h of agent working time in a day', goal: 480, value: (t) => t.minutes, unit: 'minutes' },
  { id: 'librarian', period: 'day', icon: 'page', tier: 'bronze', pts: 10, name: 'Librarian', desc: 'Edit 30 different files in a day', goal: 30, value: (t) => t.files },
  { id: 'surfer', period: 'day', icon: 'globe', tier: 'bronze', pts: 5, name: 'Surfer', desc: '25 web pages or searches in a day', goal: 25, value: (t) => t.web },
  { id: 'balanced', period: 'day', icon: 'scale', tier: 'silver', pts: 25, name: 'Balanced', desc: 'Add and remove as many lines, within 5 %, at least 500 each', goal: 500, value: (t) => Math.min(t.added, t.removed), when: (t) => Math.abs(t.added - t.removed) <= 0.05 * Math.max(t.added, t.removed) },
  { id: 'test-addict', period: 'day', icon: 'flask', tier: 'bronze', pts: 10, name: 'Test Addict', desc: 'Run the tests 50 times in a day', goal: 50, value: (t) => t.testsGreen + t.testsRed },
  { id: 'polyglot', period: 'day', icon: 'letters', tier: 'silver', pts: 25, name: 'Polyglot', desc: 'Edit files in 5 different languages in a day', goal: 5, value: (t) => t.languages },
  { id: 'compactor', period: 'day', icon: 'squeeze', tier: 'bronze', pts: 10, name: 'Compactor', desc: '5 conversation compactions in a day', goal: 5, value: (t) => t.compactions },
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
  { id: 'full-week', period: 'week', icon: 'calendar', tier: 'silver', pts: 25, name: 'Full Week', desc: 'Agents at work 5 days of the week', goal: 5, value: (t) => t.activeDays },
  { id: 'ten-thousand', period: 'week', icon: 'plus', tier: 'gold', pts: 50, name: 'Ten Thousand', desc: 'Add 10,000 lines in a week', goal: 10_000, value: (t) => t.added },
  { id: 'bug-hunter', period: 'week', icon: 'bug', tier: 'gold', pts: 50, name: 'Bug Hunter', desc: 'Fix 20 bugs in a week', goal: 20, value: (t) => t.fixes },
  { id: 'researcher', period: 'week', icon: 'globe', tier: 'silver', pts: 25, name: 'Researcher', desc: '100 web pages or searches in a week', goal: 100, value: (t) => t.web },
  { id: 'docs-hero', period: 'week', icon: 'book', tier: 'silver', pts: 25, name: 'Docs Hero', desc: '5 docs commits in a week', goal: 5, value: (t) => t.docs },
  { id: 'weekend-warrior', period: 'week', icon: 'star', tier: 'bronze', pts: 10, name: 'Weekend Warrior', desc: 'Commit on Saturday and on Sunday', event: true },
  // Month
  { id: 'marathon', period: 'month', icon: 'calendar', tier: 'gold', pts: 50, name: 'Marathon', desc: 'Agents at work 20 days in a month', goal: 20, value: (t) => t.activeDays },
  { id: 'centurion', period: 'month', icon: 'commit', tier: 'gold', pts: 50, name: 'Centurion', desc: '100 commits in a month', goal: 100, value: (t) => t.commits },
  { id: 'pest-control', period: 'month', icon: 'bug', tier: 'gold', pts: 100, name: 'Pest Control', desc: 'Fix 50 bugs in a month', goal: 50, value: (t) => t.fixes },
  { id: 'less-is-more', period: 'month', icon: 'minus', tier: 'gold', pts: 50, name: 'Less Is More', desc: 'Remove 20,000 lines in a month', goal: 20_000, value: (t) => t.removed },
  // Year
  { id: 'thousand-commits', period: 'year', icon: 'commit', tier: 'gold', pts: 100, name: 'Thousand Commits', desc: '1,000 commits in a year', goal: 1000, value: (t) => t.commits },
  { id: 'novelist', period: 'year', icon: 'plus', tier: 'gold', pts: 100, name: 'Novelist', desc: 'Add 100,000 lines in a year', goal: 100_000, value: (t) => t.added },
  { id: 'dedication', period: 'year', icon: 'calendar', tier: 'gold', pts: 100, name: 'Dedication', desc: 'Agents at work 200 days in a year', goal: 200, value: (t) => t.activeDays },
  { id: 'thousand-hours', period: 'year', icon: 'clock', tier: 'gold', pts: 100, name: 'Thousand Hours', desc: '1,000 hours of agent working time in a year', goal: 60_000, value: (t) => t.minutes, unit: 'minutes' },
  // All time
  { id: 'streak-3', period: 'all', icon: 'flame', tier: 'bronze', pts: 10, name: 'On a Roll', desc: 'Agents at work 3 days in a row', goal: 3, value: (t) => t.streak },
  { id: 'streak-7', period: 'all', icon: 'flame', tier: 'silver', pts: 25, name: 'Unstoppable', desc: 'Agents at work 7 days in a row', goal: 7, value: (t) => t.streak },
  { id: 'streak-30', period: 'all', icon: 'flame', tier: 'gold', pts: 100, name: 'Iron Will', desc: 'Agents at work 30 days in a row', goal: 30, value: (t) => t.streak },
  { id: 'fixes-10', period: 'all', icon: 'bug', tier: 'bronze', pts: 10, name: 'Bug Squasher', desc: 'Fix 10 bugs in all', goal: 10, value: (t) => t.fixes },
  { id: 'fixes-100', period: 'all', icon: 'bug', tier: 'silver', pts: 50, name: 'Bug Slayer', desc: 'Fix 100 bugs in all', goal: 100, value: (t) => t.fixes },
  { id: 'fixes-1000', period: 'all', icon: 'bug', tier: 'gold', pts: 100, name: 'Legendary Debugger', desc: 'Fix 1,000 bugs in all', goal: 1000, value: (t) => t.fixes },
  { id: 'lines-10k', period: 'all', icon: 'plus', tier: 'silver', pts: 25, name: 'Prolific', desc: 'Add 10,000 lines in all', goal: 10_000, value: (t) => t.added },
  { id: 'lines-1m', period: 'all', icon: 'star', tier: 'gold', pts: 100, name: 'The Million', desc: 'Add 1,000,000 lines in all', goal: 1_000_000, value: (t) => t.added },
  // Secret: shown as ??? until unlocked.
  { id: 'night-owl', period: 'secret', icon: 'moon', tier: 'secret', pts: 10, name: 'Night Owl', desc: 'Commit between midnight and 5 am', event: true },
  { id: 'living-dangerously', period: 'secret', icon: 'flame', tier: 'secret', pts: 10, name: 'Living Dangerously', desc: 'Commit on a Friday after 6 pm', event: true },
  { id: 'ctrl-z', period: 'secret', icon: 'undo', tier: 'secret', pts: 5, name: 'Ctrl+Z', desc: 'Commit a revert', event: true },
  { id: 'trick-or-commit', period: 'secret', icon: 'pumpkin', tier: 'secret', pts: 10, name: 'Trick or Commit', desc: 'Commit on Halloween', event: true },
  { id: 'fresh-start', period: 'secret', icon: 'firework', tier: 'secret', pts: 10, name: 'Fresh Start', desc: 'Commit on New Year\'s Day', event: true },
  { id: 'friday-13', period: 'secret', icon: 'cat', tier: 'secret', pts: 13, name: 'Unlucky Commit', desc: 'Commit on Friday the 13th', event: true },
  { id: 'elves-at-work', period: 'secret', icon: 'gift', tier: 'secret', pts: 10, name: 'Elves at Work', desc: 'Agents at work on 24 or 25 December', event: true },
];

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
