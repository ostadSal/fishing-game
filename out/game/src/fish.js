// Species selection and ambient fish behaviour: which fish can bite at a spot at
// this hour with this lure, how heavy the one that bites is, and where the idle
// shadows swim. Pure functions over the config tables; no drawing here.

import { GILDED_KOI, SPECIES } from './config.js';
import { rangeOf } from './random.js';

const DAY_LENGTH_HOURS = 24;

/** In-game hour as a float, given minutes since 06:00. */
export function hourOf(minutesSinceStart) {
  return (6 + minutesSinceStart / 60) % DAY_LENGTH_HOURS;
}

/** Weight a species by rarity, spot match, lure fancy and the hour window. */
/** The species that bites, drawn from everything willing at this spot and hour. */
export function rollSpecies(spotId, hour, lureId, random, weather) {
  // Widen the hour window in steps so an empty hour still yields a fish rather
  // than a crash — the very edge of a window is simply a generous read.
  for (const slack of [0, 1, 2, 24]) {
    let total = 0;
    const weights = SPECIES.map((species) => {
      const w = weightOfSlack(species, spotId, hour, lureId, slack, weather);
      total += w;
      return w;
    });
    if (total <= 0) continue;
    let ticket = random() * total;
    for (let i = 0; i < SPECIES.length; i += 1) {
      ticket -= weights[i];
      if (ticket <= 0) return SPECIES[i];
    }
    return SPECIES[0];
  }
  return SPECIES.find((s) => s.spots.includes(spotId)) ?? SPECIES[0];
}

function weightOfSlack(species, spotId, hour, lureId, slack, weather) {
  let weight = species.rarity;
  if (!species.spots.includes(spotId)) return 0;
  if (!inWindowSlack(species, hour, lureId, slack)) return 0;
  if (species.art.glow && lureId === 'glowfly') weight *= 2.5;
  if (lureId === 'spinner' && ['pike', 'darter'].includes(species.id)) weight *= 2.5;
  if (lureId === 'glowfly' && ['catfish', 'moonbass', 'emberkoi'].includes(species.id)) weight *= 2;
  // Dim skies bring glowing species up early and keep them late.
  if (weather && weather.glow > 0 && species.art.glow) weight *= 1 + 1.6 * weather.glow;
  return weight;
}

function inWindowSlack(species, hour, lureId, slack) {
  const [from, to] = species.hours;
  let margin = slack;
  if (species.art.glow && lureId === 'glowfly') margin += 3;
  if (species.hours[0] > species.hours[1]) {
    return hour >= from - margin || hour <= to + margin;
  }
  return hour >= from - margin && hour <= to + margin;
}

/**
 * A hooked fish: species plus rolled weight. Big fish are the rare tail of a
 * squared distribution, so most catches are modest and a 6 kg carp is an event.
 */
export function rollFish(spotId, hour, lureId, random, weather) {
  const species = rollSpecies(spotId, hour, lureId, random, weather);
  if (!species) return null;
  const skew = random() * random();
  const kg = Math.round((species.kgMin + (species.kgMax - species.kgMin) * skew) * 100) / 100;
  return { species, kg, value: Math.max(1, Math.round(kg * species.value)) };
}

/**
 * The Gilded Koi visit: a solid, honest weight (no runt koi) so the event always
 * feels like an occasion when it finally comes.
 */
export function rollGildedKoi(random) {
  const species = GILDED_KOI;
  const skew = 0.4 + random() * 0.6;
  const kg = Math.round((species.kgMin + (species.kgMax - species.kgMin) * skew) * 100) / 100;
  return { species, kg, value: Math.max(1, Math.round(kg * species.value)) };
}

/**
 * Ambient shadows: harmless fish cruising under the surface so the water feels
 * inhabited. One shadow is reserved as the hooked fish during a fight.
 */
export function makeAmbient(count, random, view) {
  const school = [];
  for (let i = 0; i < count; i += 1) {
    school.push({
      x: rangeOf(random, 120, view.width - 60),
      y: view.waterY + 30 + rangeOf(random, 10, 120),
      size: rangeOf(random, 14, 34),
      vx: rangeOf(random, -18, 18),
      wobble: random() * Math.PI * 2,
      hooked: false,
    });
  }
  return school;
}

/** Advance one shadow: drift, bounce at the banks, gentle vertical wobble. */
export function stepAmbient(shadow, dt, view, time) {
  if (shadow.hooked) return;
  shadow.x += shadow.vx * dt;
  if (shadow.x < 100 || shadow.x > view.width - 40) shadow.vx *= -1;
  shadow.y += Math.sin(time * 1.3 + shadow.wobble) * 4 * dt;
}
