// The rules and state of a day's fishing, with no drawing and no browser: screens,
// cast phases, bite windows, the fight, the ledger and the shop. step() advances one
// fixed step and queues events the caller consumes (sound, toasts). Angler state is
// created by createAngler() and saved between days by the persistence layer.

import { CLOCK, FIGHT, LINES, LURES, RODS, SPOTS, VIEW } from './config.js';
import { hourOf, makeAmbient, rollFish, stepAmbient } from './fish.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_LEDGER = 'ledger';
export const SCREEN_SHOP = 'shop';

export const PHASE_IDLE = 'idle';
export const PHASE_CHARGING = 'charging';
export const PHASE_FLYING = 'flying';
export const PHASE_WAITING = 'waiting';
export const PHASE_FIGHT = 'fight';
export const PHASE_LANDED = 'landed';

const PIXELS_PER_METRE = 8;
const ROD_TIP_X = 300;
const ROD_TIP_Y = 296;
const DAY_MINUTES = (CLOCK.endHour - CLOCK.startHour) * 60;
const LANDED_HOLD = 2.6;

/** Everything that carries over between days: money, gear and the day count. */
export function createAngler() {
  return {
    day: 1,
    money: 0,
    rodId: RODS[0].id,
    lineId: LINES[0].id,
    lureId: LURES[0].id,
    ownedRods: [RODS[0].id],
    ownedLines: [LINES[0].id],
    ownedLures: [LURES[0].id],
    lifetime: { catches: 0, earned: 0, best: null },
  };
}

/** Shop rows in browse order: gear items then the row that starts the next day. */
export function shopRows(angler) {
  const rows = [];
  for (const rod of RODS) rows.push({ kind: 'rod', item: rod, owned: angler.ownedRods.includes(rod.id), equipped: angler.rodId === rod.id });
  for (const line of LINES) rows.push({ kind: 'line', item: line, owned: angler.ownedLines.includes(line.id), equipped: angler.lineId === line.id });
  for (const lure of LURES) rows.push({ kind: 'lure', item: lure, owned: angler.ownedLures.includes(lure.id), equipped: angler.lureId === lure.id });
  rows.push({ kind: 'start', item: null, owned: true, equipped: false });
  return rows;
}

export function rodOf(angler) { return RODS.find((r) => r.id === angler.rodId) ?? RODS[0]; }
export function lineOf(angler) { return LINES.find((l) => l.id === angler.lineId) ?? LINES[0]; }
export function lureOf(angler) { return LURES.find((l) => l.id === angler.lureId) ?? LURES[0]; }

/**
 * One day of fishing. Owns the phase machine; render reads its state straight.
 * `random` is the seeded generator for this day.
 */
export function createDay(angler, random) {
  const state = {
    angler,
    screen: SCREEN_TITLE,
    phase: PHASE_IDLE,
    minutes: 0,
    wind: (random() * 2 - 1) * 70,
    spotIndex: 0,
    power: 0,
    powerDir: 1,
    chargeHold: false,
    bobber: { x: ROD_TIP_X, y: ROD_TIP_Y, vx: 0, vy: 0 },
    castDistance: 0,
    landedX: 0,
    spotAtBobber: null,
    wait: { timer: 0, nibblesLeft: 0, nextEventIn: 0 },
    bite: { kind: '', t: 0, window: 0 },
    fight: null,
    landed: null,
    landedT: 0,
    toast: null,
    toastT: 0,
    ambient: makeAmbient(7, random, VIEW),
    events: [],
    time: 0,
    splashRings: [],
  };

  function emit(type, data) { state.events.push({ type, ...data }); }

  function toast(text) { state.toast = text; state.toastT = 3; }

  function currentSpot() { return SPOTS[state.spotIndex]; }

  /** Spot the bobber sits over, by x. */
  function spotForX(x) {
    let best = SPOTS[0];
    let bestDist = Infinity;
    for (const spot of SPOTS) {
      const d = Math.abs(spot.x - x);
      if (d < bestDist) { bestDist = d; best = spot; }
    }
    return best;
  }

  function startCharge() {
    if (state.phase !== PHASE_IDLE || state.screen !== SCREEN_PLAY) return;
    state.phase = PHASE_CHARGING;
    state.power = 0;
    state.powerDir = 1;
    emit('select');
  }

  function releaseCast() {
    if (state.phase !== PHASE_CHARGING) return;
    const rod = rodOf(angler);
    const reach = 40 + state.power * rod.power * 9;
    state.landedX = Math.min(VIEW.width - 40, ROD_TIP_X + reach + state.wind * state.power);
    state.bobber = { x: ROD_TIP_X, y: ROD_TIP_Y, vx: (state.landedX - ROD_TIP_X) / 0.9, vy: -340 - state.power * 180 };
    state.phase = PHASE_FLYING;
    emit('cast');
  }

  function beginWait() {
    const lure = lureOf(angler);
    const spot = state.spotAtBobber;
    const hour = hourOf(state.minutes);
    const depthFactor = 0.6 + spot.depth * 0.8;
    const nightFactor = hour < 7 || hour > 18 ? 1.25 : 1;
    const meanWait = 7 / (lure.bite * depthFactor * nightFactor);
    state.phase = PHASE_WAITING;
    state.wait = {
      timer: 0,
      nibblesLeft: Math.floor(random() * 3),
      nextEventIn: meanWait * (0.5 + random()),
    };
  }

  function triggerNibble() {
    state.bite = { kind: 'nibble', t: 0, window: 0.45 };
    state.wait.nibblesLeft -= 1;
    state.wait.nextEventIn = 1.2 + random() * 2.5;
    emit('nibble');
  }

  function triggerBite() {
    const spot = state.spotAtBobber;
    state.bite = { kind: 'real', t: 0, window: FIGHT.strikeWindow };
    state.pendingFish = rollFish(spot.id, hourOf(state.minutes), lureOf(angler).id, random);
    emit('bite');
  }

  function strike() {
    if (state.phase === PHASE_WAITING && state.bite.kind === 'real' && state.bite.t <= state.bite.window) {
      hookUp();
    } else if (state.phase === PHASE_WAITING) {
      // Striked at nothing, or too late: the water goes quiet and the fish spooks.
      if (state.bite.kind === 'real') toast('Too slow — it spat the hook.');
      else toast('Nothing there. You pulled the bait off the spot.');
      state.bite = { kind: '', t: 0, window: 0 };
      beginWait();
    }
  }

  function hookUp() {
    const fish = state.pendingFish ?? rollFish(state.spotAtBobber.id, hourOf(state.minutes), lureOf(angler).id, random);
    state.pendingFish = null;
    const girth = 0.8 + 0.4 * ((fish.kg - fish.species.kgMin) / Math.max(0.1, fish.species.kgMax - fish.species.kgMin));
    state.phase = PHASE_FIGHT;
    state.fight = {
      fish,
      pullBase: fish.species.pull * girth,
      tension: 25,
      dist: (state.bobber.x - ROD_TIP_X) / PIXELS_PER_METRE,
      maxDist: (state.bobber.x - ROD_TIP_X) / PIXELS_PER_METRE + 60,
      stamina: fish.species.stamina * girth,
      pull: 0,
      dartIn: 0.8 + random(),
      darting: 0,
      facing: 1,
    };
    const hookedShadow = state.ambient.find((s) => !s.hooked);
    if (hookedShadow) { hookedShadow.hooked = true; hookedShadow.x = state.bobber.x; hookedShadow.y = VIEW.waterY + 40; hookedShadow.size = 14 + fish.kg * 4; }
    state.hookedShadow = hookedShadow ?? null;
    state.bite = { kind: '', t: 0, window: 0 };
    emit('hook');
  }

  function loseFish(reason) {
    if (state.hookedShadow) state.hookedShadow.hooked = false;
    state.hookedShadow = null;
    state.fight = null;
    state.phase = PHASE_WAITING;
    toast(reason);
    beginWait();
  }

  function landFish() {
    const fish = state.fight.fish;
    state.landed = { fish, at: state.spotAtBobber.name };
    state.landedT = 0;
    state.phase = PHASE_LANDED;
    angler.money += fish.value;
    angler.lifetime.catches += 1;
    angler.lifetime.earned += fish.value;
    state.todayCatches.push({ id: fish.species.id, name: fish.species.name, kg: fish.kg, value: fish.value, spot: state.spotAtBobber.name, hour: Math.floor(hourOf(state.minutes)) });
    if (!angler.lifetime.best || fish.kg > angler.lifetime.best.kg) angler.lifetime.best = { name: fish.species.name, kg: fish.kg, value: fish.value, day: angler.day };
    if (state.hookedShadow) state.hookedShadow.hooked = false;
    state.hookedShadow = null;
    state.fight = null;
    emit('land');
    emit('coin', { value: fish.value });
  }

  function finishLanded() {
    state.landed = null;
    state.phase = PHASE_IDLE;
  }

  function stepFight(dt) {
    const fight = state.fight;
    const rod = rodOf(angler);
    const line = lineOf(angler);
    const reeling = state.reelHeld;
    // Fish AI: darts are the reason you cannot just hold the button.
    fight.dartIn -= dt * (0.6 + fight.fish.species.dart * 0.8);
    if (fight.dartIn <= 0 && fight.stamina > 1.5) {
      fight.darting = 0.5 + random() * 0.8;
      fight.dartIn = 1.6 + random() * 3.4;
    }
    if (fight.darting > 0) fight.darting -= dt;
    const staminaFactor = Math.min(1, fight.stamina / 3);
    const dartBoost = fight.darting > 0 ? 1.9 : 1;
    fight.pull = fight.stamina > 0.3
      ? Math.min(1, fight.pullBase * staminaFactor * dartBoost)
      : 0.05;
    // A fighting fish burns its own strength: cranking leans on it, and its hard
    // runs cost it plenty too, so patience plays even a pike out eventually.
    fight.stamina -= dt * (0.45 + (reeling ? 1.1 : fight.pull > 0.4 ? 1.4 : 0.15));

    // Line tension: cranking adds, the fish's pull adds, easing off bleeds it away.
    if (reeling) fight.tension += (FIGHT.reelTension + fight.pull * FIGHT.pullTension) / rod.tolerance * dt;
    else fight.tension -= FIGHT.restRelief * dt;
    if (!reeling && fight.pull > 0.4) fight.tension += fight.pull * FIGHT.pullTension * 0.7 * dt;
    fight.tension = Math.max(0, fight.tension);

    // Line out: the fish runs while it has stamina; the reel gathers otherwise.
    const runAway = fight.pull * FIGHT.fishRun * (fight.darting > 0 ? 1.5 : 1);
    const reeled = reeling ? FIGHT.reelSpeed * rod.reel * (1 - fight.pull * 0.7) : 0;
    fight.dist += (runAway - reeled) * dt;
    fight.dist = Math.max(0.5, fight.dist);

    if (fight.tension >= line.maxTension) { emit('snap'); loseFish('SNAP! The line parted.'); return; }
    if (fight.dist > fight.maxDist) { emit('escape'); loseFish('It ran into the far water and threw the hook.'); return; }
    if (fight.dist <= FIGHT.landDistance && fight.pull < 0.35) { landFish(); return; }

    // Reel click and bobber follow.
    if (reeling && state.reelTick !== Math.floor(state.time * 8)) {
      state.reelTick = Math.floor(state.time * 8);
      emit('reel');
    }
    state.bobber.x = ROD_TIP_X + fight.dist * PIXELS_PER_METRE;
    state.bobber.y = VIEW.waterY + 6 + fight.pull * 10;
  }

  function step(dt) {
    state.time += dt;
    if (state.toastT > 0) state.toastT -= dt;
    for (const ring of state.splashRings) ring.t += dt;
    state.splashRings = state.splashRings.filter((r) => r.t < 1.4);
    for (const shadow of state.ambient) stepAmbient(shadow, dt, VIEW, state.time);

    if (state.screen !== SCREEN_PLAY) return;

    state.minutes += dt * CLOCK.minutesPerSecond * (state.phase === PHASE_IDLE ? 2.2 : 1);
    if (state.minutes >= DAY_MINUTES) { endDay(); return; }

    state.reelHeld = state.reelInput?.() ?? false;

    switch (state.phase) {
      case PHASE_CHARGING: {
        // The meter ping-pongs so timing the release is a skill.
        state.power += state.powerDir * dt * 1.6;
        if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
        if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
        break;
      }
      case PHASE_FLYING: {
        state.bobber.vy += 900 * dt;
        state.bobber.x += state.bobber.vx * dt;
        state.bobber.y += state.bobber.vy * dt;
        if (state.bobber.y >= VIEW.waterY) {
          state.bobber.y = VIEW.waterY + 4;
          state.spotAtBobber = spotForX(state.bobber.x);
          state.castDistance = Math.round((state.bobber.x - ROD_TIP_X) / PIXELS_PER_METRE);
          state.splashRings.push({ x: state.bobber.x, y: VIEW.waterY, t: 0 });
          emit('splash', { distance: state.castDistance, spot: state.spotAtBobber.name });
          beginWait();
        }
        break;
      }
      case PHASE_WAITING: {
        if (state.bite.kind) {
          state.bite.t += dt;
          if (state.bite.t > state.bite.window) {
            state.bite = { kind: '', t: 0, window: 0 };
            beginWait();
          }
        } else {
          state.wait.timer += dt;
          if (state.wait.timer >= state.wait.nextEventIn) {
            state.wait.timer = 0;
            if (state.wait.nibblesLeft > 0) triggerNibble();
            else if (random() < 0.82) triggerBite();
            else { toast('The spot went cold. Wait for another shoal.'); state.wait.nibblesLeft = Math.floor(random() * 3); state.wait.nextEventIn = 4 + random() * 5; }
          }
        }
        break;
      }
      case PHASE_FIGHT: stepFight(dt); break;
      case PHASE_LANDED: {
        state.landedT += dt;
        if (state.landedT >= LANDED_HOLD) finishLanded();
        break;
      }
      default: break;
    }
  }

  function endDay() {
    state.screen = SCREEN_LEDGER;
    state.phase = PHASE_IDLE;
    state.fight = null;
    if (state.hookedShadow) state.hookedShadow.hooked = false;
    state.hookedShadow = null;
    emit('dayEnd');
  }

  return {
    state,
    step,
    startCharge,
    releaseCast,
    strike,
    currentSpot,
    spotForX,
    drainEvents() { const out = state.events; state.events = []; return out; },
    beginFishing() {
      state.screen = SCREEN_PLAY;
      state.todayCatches = state.todayCatches ?? [];
    },
    startNextDay() {
      angler.day += 1;
      state.screen = SCREEN_PLAY;
      state.minutes = 0;
      state.phase = PHASE_IDLE;
      state.todayCatches = [];
      state.wind = (random() * 2 - 1) * 70;
      emit('select');
    },
  };
}

/** A fresh day's catch list lives on the day state; call before the first step. */
export function beginDay(day) {
  day.state.todayCatches = day.state.todayCatches ?? [];
}
