// "Dockside Tales": the old regular at the end of the dock has a line for every
// moment. Each tale is tagged with when it fits — the hour, the weather over
// the water, or how special the last catch was — and untagged tales play
// anywhere. pickTales lists every line that suits the moment; talesLine holds
// one steady for the HUD until the moment itself changes.

import { GILDED_KOI, SPECIES } from './config.js';
import { hourOf } from './fish.js';

export const TALES = [
  { text: 'Dawn is the fish\'s alarm clock, not mine. Mine rang three hours ago and I ignored it.', at: 'dawn' },
  { text: 'First cast of the morning. The fish are still stretching, so we\'re even.', at: 'dawn' },
  { text: 'Noon sun\'s so bright the fish can see me blink. Explains the shyness.', at: 'noon' },
  { text: 'Lunchtime for the fish too, apparently. Nobody handed me the menu.', at: 'noon' },
  { text: 'Dusk turns the water to brass. Fish bite hardest when the light gets old.', at: 'dusk' },
  { text: 'Night fishing is arguing with your own elbow in the dark. The elbow usually wins.', at: 'night' },
  { text: 'The moon\'s out. Only lamp the fish never complain about.', at: 'night' },
  { text: 'Sky this grey, the fish can\'t see the line. Can\'t say I can either.', weather: 'overcast' },
  { text: 'Emberfall falls warm as a forge. Even the fish feel like showing off.', weather: 'emberfall' },
  { text: 'Air this still you can hear the bait think. It isn\'t thinking anything good.', weather: 'still' },
  { text: 'A breeze combs the water into ripples. Good cover for a bad cast.', weather: 'breeze' },
  { text: 'That last one\'s a bragging-rights fish. I\'d brag, but the fish are listening.', rarity: 'rare' },
  { text: 'The Gilded Koi. Caught one in a dream once. Woke up holding the pillow.', rarity: 'legendary' },
  { text: 'Granddad cast here with a willow stick and a prayer. I upgraded to just the prayer.' },
  { text: 'The one that got away wasn\'t that big. I\'ve told the story so often it grew fins.' },
  { text: 'Patience is the first fishing skill. Second is pretending you meant to catch a boot.' },
];

/** Which part of the day the in-game clock reads: dawn, noon, dusk or night. */
function timeBucket(state) {
  const hour = hourOf(state?.minutes ?? 0);
  if (hour < 7) return 'night';
  if (hour < 11) return 'dawn';
  if (hour < 16) return 'noon';
  if (hour < 20) return 'dusk';
  return 'night';
}

/** How special the last catch was: legendary, rare, common, or nothing yet. */
function lastRarity(state) {
  const last = state?.todayCatches?.at(-1);
  if (!last) return null;
  if (last.id === GILDED_KOI.id) return 'legendary';
  const def = SPECIES.find((species) => species.id === last.id);
  return def && def.rarity <= 2 ? 'rare' : 'common';
}

/** Does a tale's tags match this moment? Untagged tales always do. */
function fits(tale, bucket, weatherId, rarity) {
  if (tale.at && tale.at !== bucket) return false;
  if (tale.weather && tale.weather !== weatherId) return false;
  if (tale.rarity && tale.rarity !== rarity) return false;
  return true;
}

/** Every line that suits the moment, moment-matched lines ahead of the rest. */
export function pickTales(state) {
  const bucket = timeBucket(state);
  const weatherId = state?.weather?.id ?? null;
  const rarity = lastRarity(state);
  const matching = TALES.filter((tale) => fits(tale, bucket, weatherId, rarity));
  const tagged = matching.filter((tale) => tale.at || tale.weather || tale.rarity);
  const open = matching.filter((tale) => !tale.at && !tale.weather && !tale.rarity);
  return [...tagged, ...open];
}

let currentText = null;
let currentKey = null;

/** The line for the HUD right now, held steady until the moment changes. */
export function talesLine(state) {
  const key = `${timeBucket(state)}|${state?.weather?.id ?? null}|${lastRarity(state)}`;
  if (key !== currentKey) {
    const options = pickTales(state);
    const fresh = options.filter((tale) => tale.text !== currentText);
    const pool = fresh.length ? fresh : options;
    const tale = pool[Math.floor(Math.random() * pool.length)];
    currentText = tale ? tale.text : 'The dock is quiet. Even the regular is out of words.';
    currentKey = key;
  }
  return currentText;
}
