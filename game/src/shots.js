// Screenshot staging: with ?shot=name the game builds that exact scene (title,
// a fight mid-run, a landed catch, the ledger, the shop) and reports
// window.__shotReady after two painted frames, so screenshots are real renders
// of the game's own code.

import { SPECIES, SPOTS, VIEW } from './config.js';
import { SCREEN_LEDGER, SCREEN_SHOP, SCREEN_PLAY } from './world.js';
import { shopRows } from './world.js';

function fishOf(id) {
  return SPECIES.find((s) => s.id === id) ?? SPECIES[0];
}

function sampleCatches(angler) {
  angler.money = 86;
  return [
    { id: 'sunperch', name: fishOf('sunperch').name, kg: 0.62, value: 4, spot: SPOTS[0].name, hour: 8 },
    { id: 'carp', name: fishOf('carp').name, kg: 3.18, value: 19, spot: SPOTS[2].name, hour: 12 },
    { id: 'pike', name: fishOf('pike').name, kg: 2.4, value: 31, spot: SPOTS[1].name, hour: 16 },
    { id: 'moonbass', name: fishOf('moonbass').name, kg: 1.35, value: 22, spot: SPOTS[0].name, hour: 19 },
  ];
}

/** Mutate the fresh day's state into the named scene. */
export function applyShot(day, angler, shot) {
  const s = day.state;
  s.todayCatches = [];
  switch (shot) {
    case 'start':
      s.screen = 'title';
      break;
    case 'fight': {
      s.screen = SCREEN_PLAY;
      s.minutes = 290;
      s.phase = 'fight';
      const fish = { species: fishOf('pike'), kg: 4.6, value: 59 };
      s.fight = {
        fish,
        pullBase: fish.species.pull * 1.15,
        tension: 62,
        dist: 9.5,
        stamina: 6,
        pull: 0.82,
        darting: 0.3,
        dartIn: 1.5,
        facing: 1,
      };
      s.bobber = { x: 320 + 9.5 * 8, y: VIEW.waterY + 14 };
      s.spotAtBobber = SPOTS[1];
      if (s.ambient[0]) { s.ambient[0].hooked = true; s.ambient[0].x = s.bobber.x; s.ambient[0].y = VIEW.waterY + 40; s.ambient[0].size = 30; }
      s.hookedShadow = s.ambient[0];
      s.splashRings.push({ x: s.bobber.x, y: VIEW.waterY, t: 0.3 });
      s.todayCatches = sampleCatches(angler).slice(0, 2);
      break;
    }
    case 'landed': {
      s.screen = SCREEN_PLAY;
      s.minutes = 520;
      const fish = { species: fishOf('carp'), kg: 4.1, value: 25 };
      s.phase = 'landed';
      s.landed = { fish, at: SPOTS[2].name };
      s.landedT = 0;
      s.todayCatches = sampleCatches(angler).slice(0, 3);
      angler.money = 86 + 25;
      break;
    }
    case 'ledger': {
      s.screen = SCREEN_LEDGER;
      s.todayCatches = sampleCatches(angler);
      angler.lifetime.catches = 37;
      break;
    }
    case 'shop': {
      s.screen = SCREEN_SHOP;
      angler.money = 210;
      break;
    }
    default:
      s.screen = 'title';
  }
}

/** Which UI selection the shop screenshot should highlight. */
export function shotShopIndex(shot) {
  return shot === 'shop' ? 3 : 0;
}
