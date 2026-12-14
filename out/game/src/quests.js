// Daily quest board for Emberbend. Each dawn the angler gets a fresh board of
// six challenges; every landed fish (and every cast, for the place-based
// quests) feeds the day's tracker, and completed quests pay a coin bonus on
// top of the catch value. Nothing here mutates the world — it only reads and
// scores the catch log handed to it.

// Dusk at the bend: the last stretch before the gates close (clock runs 6-20).
export const DUSK_START = 17.5;

// Coin bonuses paid when a quest flips to complete.
export const QUEST_REWARDS = {
  heavyweight: 25,
  duskChannel: 30,
  gildedKoi: 60,
  fiveFish: 20,
  smallVariety: 18,
  glowHunter: 22,
};

// The six daily challenges. Each check() receives the day tracker (see
// createDay below) and returns true once the goal is met. Checks are pure so
// the board can also be re-scored after loading a save.
export const QUESTS = [
  {
    id: 'heavyweight',
    title: 'Heavyweight Trio',
    description: 'Land 3 fish weighing over 2 kg each.',
    reward: QUEST_REWARDS.heavyweight,
    progress: (day) => Math.min(day.catches.filter((c) => c.kg > 2).length, 3),
    goal: 3,
    check: (day) => day.catches.filter((c) => c.kg > 2).length >= 3,
  },
  {
    id: 'duskChannel',
    title: 'Dusk in the Deep Channel',
    description: 'Fish the Deep Channel once the dusk light settles (after 17:30).',
    reward: QUEST_REWARDS.duskChannel,
    progress: (day) => (day.duskChannelCasts > 0 ? 1 : 0),
    goal: 1,
    check: (day) => day.duskChannelCasts > 0,
  },
  {
    id: 'gildedKoi',
    title: 'The Golden Guest',
    description: 'Land the Gilded Koi. It only rises in the cool hours.',
    reward: QUEST_REWARDS.gildedKoi,
    progress: (day) => (day.koiLanded ? 1 : 0),
    goal: 1,
    check: (day) => day.koiLanded,
  },
  {
    id: 'fiveFish',
    title: 'Keeper Streak',
    description: 'Bring 5 fish to the net in a single day.',
    reward: QUEST_REWARDS.fiveFish,
    progress: (day) => Math.min(day.catches.length, 5),
    goal: 5,
    check: (day) => day.catches.length >= 5,
  },
  {
    id: 'smallVariety',
    title: 'Small Fry Sampler',
    description: 'Land 3 different species, each under 1 kg.',
    reward: QUEST_REWARDS.smallVariety,
    progress: (day) => Math.min(smallSpecies(day).size, 3),
    goal: 3,
    check: (day) => smallSpecies(day).size >= 3,
  },
  {
    id: 'glowHunter',
    title: 'Glow Hunter',
    description: 'Land one of the glowing ones — a Moon Bass or an Ember Scale.',
    reward: QUEST_REWARDS.glowHunter,
    progress: (day) => (day.catches.some((c) => c.glow) ? 1 : 0),
    goal: 1,
    check: (day) => day.catches.some((c) => c.glow),
  },
];

// Distinct species caught under 1 kg, as a Set for the sampler quest.
function smallSpecies(day) {
  const seen = new Set();
  for (const c of day.catches) {
    if (c.kg < 1) seen.add(c.speciesId);
  }
  return seen;
}

// A fresh tracker at dawn. `dayIndex` ties the board to one calendar day of
// play so a loaded save can tell stale quests from live ones.
export function createDay(dayIndex) {
  return {
    dayIndex,
    catches: [],          // { speciesId, name, kg, spotId, hour, glow }
    castCount: 0,
    spotsCast: [],        // spot ids cast at today, first-seen order
    duskChannelCasts: 0,
    koiLanded: false,
    completed: [],        // quest ids already paid out today
  };
}

// Feed every cast (landed or not) into the tracker so place/time quests work.
export function recordCast(day, spotId, hour) {
  day.castCount += 1;
  if (!day.spotsCast.includes(spotId)) day.spotsCast.push(spotId);
  if (spotId === 'channel' && hour >= DUSK_START) day.duskChannelCasts += 1;
}

// Feed one landed fish into the tracker, then re-score the board. Returns the
// quests completed by this catch (usually zero or one) so the caller can toast
// and pay the bonus.
export function updateQuests(day, catchRecord) {
  day.catches.push({
    speciesId: catchRecord.speciesId,
    name: catchRecord.name,
    kg: catchRecord.kg,
    spotId: catchRecord.spotId,
    hour: catchRecord.hour,
    glow: Boolean(catchRecord.glow),
  });
  if (catchRecord.speciesId === 'gildedkoi') day.koiLanded = true;
  return updateQuestsFromState(day);
}

// Re-score every quest against the current tracker. Newly satisfied quests
// that have not been paid yet are appended to day.completed and returned.
export function updateQuestsFromState(day) {
  const fresh = [];
  for (const quest of QUESTS) {
    if (day.completed.includes(quest.id)) continue;
    if (quest.check(day)) {
      day.completed.push(quest.id);
      fresh.push(quest);
    }
  }
  return fresh;
}

// Total coin bonus owed for today's completed board.
export function questBonus(day) {
  let total = 0;
  for (const id of day.completed) {
    const quest = QUESTS.find((q) => q.id === id);
    if (quest) total += quest.reward;
  }
  return total;
}

// Snapshot for the quest board screen: everything render.js needs, in board
// order, including completion state and fractional progress.
export function questBoard(day) {
  return QUESTS.map((quest) => ({
    id: quest.id,
    title: quest.title,
    description: quest.description,
    reward: quest.reward,
    done: day.completed.includes(quest.id),
    progress: quest.progress(day),
    goal: quest.goal,
  }));
}

// Serialize the day tracker for the save file (Sets would not survive JSON,
// but everything stored here is plain data already).
export function serializeDay(day) {
  return {
    dayIndex: day.dayIndex,
    catches: day.catches,
    castCount: day.castCount,
    spotsCast: day.spotsCast,
    duskChannelCasts: day.duskChannelCasts,
    koiLanded: day.koiLanded,
    completed: day.completed,
  };
}

// Rebuild a tracker from a save payload; falls back to a fresh day if the
// payload is missing or shaped wrong.
export function loadDay(data) {
  if (!data || data.dayIndex === undefined) return createDay(0);
  const day = createDay(data.dayIndex);
  day.catches = Array.isArray(data.catches) ? data.catches : [];
  day.castCount = data.castCount || 0;
  day.spotsCast = Array.isArray(data.spotsCast) ? data.spotsCast : [];
  day.duskChannelCasts = data.duskChannelCasts || 0;
  day.koiLanded = Boolean(data.koiLanded);
  day.completed = Array.isArray(data.completed) ? data.completed : [];
  return day;
}
