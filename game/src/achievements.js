// achievements.js — achievement definitions, per-day state tracking,
// unlock evaluation, and toast message helpers for the fishing game.

const TOAST_STEP_MS = 700;
const TOAST_SHOW_MS = 3200;

export const ACHIEVEMENTS = [
  {
    id: 'first-cast',
    name: 'First Cast',
    description: 'Cast your line for the very first time.',
    check: (day) => day.totalCasts >= 1,
  },
  {
    id: 'line-slinger',
    name: 'Line Slinger',
    description: 'Land 10 perfect strikes.',
    check: (day) => day.perfectStrikes >= 10,
  },
  {
    id: 'koi-whisperer',
    name: 'Koi Whisperer',
    description: 'Land the legendary Gilded Koi.',
    check: (day) => day.gildedKoiCaught === true,
  },
  {
    id: 'net-worth',
    name: 'Net Worth',
    description: 'Earn $500 in a single day.',
    check: (day) => day.earningsToday >= 500,
  },
  {
    id: 'night-owl',
    name: 'Night Owl',
    description: 'Make a catch after 19:00.',
    check: (day) => day.lastCatchHour >= 19,
  },
  {
    id: 'deep-dweller',
    name: 'Deep Dweller',
    description: 'Catch 5 fish at the Deep Channel.',
    check: (day) => (day.zoneCounts['Deep Channel'] ?? 0) >= 5,
  },
  {
    id: 'full-stringer',
    name: 'Full Stringer',
    description: 'Catch 10 fish in one day.',
    check: (day) => day.catchesToday >= 10,
  },
  {
    id: 'storm-chaser',
    name: 'Storm Chaser',
    description: 'Catch 3 fish during Emberfall weather.',
    check: (day) => (day.weatherCounts['Emberfall'] ?? 0) >= 3,
  },
];

export function createDayState(now = new Date()) {
  return {
    dayKey: now.toISOString().slice(0, 10),
    totalCasts: 0,
    perfectStrikes: 0,
    gildedKoiCaught: false,
    earningsToday: 0,
    lastCatchHour: -1,
    catchesToday: 0,
    zoneCounts: {},
    weatherCounts: {},
  };
}

export function recordCast(state) {
  state.totalCasts += 1;
}

export function recordPerfectStrike(state) {
  state.perfectStrikes += 1;
}

export function recordCatch(state, { species = '', zone = '', weather = '', hour = null, value = 0 }) {
  state.catchesToday += 1;
  state.earningsToday += value;
  state.zoneCounts[zone] = (state.zoneCounts[zone] ?? 0) + 1;
  state.weatherCounts[weather] = (state.weatherCounts[weather] ?? 0) + 1;
  if (hour !== null) {
    state.lastCatchHour = hour;
  }
  if (species === 'Gilded Koi') {
    state.gildedKoiCaught = true;
  }
}

export function rollDayIfNew(state, now = new Date()) {
  const key = now.toISOString().slice(0, 10);
  if (state.dayKey === key) {
    return false;
  }
  state.dayKey = key;
  state.earningsToday = 0;
  state.lastCatchHour = -1;
  state.catchesToday = 0;
  state.zoneCounts = {};
  state.weatherCounts = {};
  return true;
}

export function evaluateUnlocks(state, unlocked = new Set()) {
  const fresh = [];
  for (const def of ACHIEVEMENTS) {
    if (unlocked.has(def.id) || !def.check(state)) {
      continue;
    }
    unlocked.add(def.id);
    fresh.push(def);
  }
  return fresh;
}

export function toastMessage(def) {
  return `Achievement unlocked — ${def.name}: ${def.description}`;
}

export function buildToastQueue(freshDefs) {
  return freshDefs.map((def, index) => ({
    id: def.id,
    name: def.name,
    message: toastMessage(def),
    delayMs: index * TOAST_STEP_MS,
    showMs: TOAST_SHOW_MS,
  }));
}

export function toastCycleDuration(freshDefs) {
  if (freshDefs.length === 0) {
    return 0;
  }
  return (freshDefs.length - 1) * TOAST_STEP_MS + TOAST_SHOW_MS;
}

export function summarizeProgress(state, unlocked) {
  return `${unlocked.size}/${ACHIEVEMENTS.length} unlocked · ${state.catchesToday} catches today · $${state.earningsToday} earned`;
}
