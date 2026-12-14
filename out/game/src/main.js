// Boot and the one loop: the day state advances in fixed 1/60 s steps, input intents
// are read every frame, events become sound, and the renderer paints. Screens flow
// title → play → ledger → shop → next day. ?seed=N fixes the RNG; ?shot=name stages
// a screenshot scene instead of playing.

import { GILDED_KOI, SAVE_KEY, SPECIES, SPOTS } from './config.js';
import { createRandom } from './random.js';
import { createAngler, createDay, SCREEN_LEDGER, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE, shopRows } from './world.js';
import { createInput, KEY_CONFIRM, KEY_END_DAY, KEY_LOG, KEY_NEXT, KEY_PREV, KEY_SPOT_1, KEY_SPOT_2, KEY_SPOT_3, KEY_TITLE } from './input.js';
import { createRenderer } from './render.js';
import { applyShot, shotShopIndex } from './shots.js';
import { sfx } from './audio.js';
import { hourOf } from './fish.js';
import { createDay as createQuestDay, recordCast as recordQuestCast, updateQuests } from './quests.js';
import { buildToastQueue, createDayState, evaluateUnlocks, recordCast as recordAchCast, recordCatch as recordAchCatch, rollDayIfNew } from './achievements.js';
import { createTutorial } from './tutorial.js';
import { talesLine } from './tales.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');
const world = createDay(loadAngler(), createRandom(seed));
// The tutorial must listen for any key before the input reader does, so a
// keystroke that advances a step never leaks through as a menu press.
const tutorial = createTutorial();
const input = createInput(canvas);
const renderer = createRenderer(canvas);
world.state.reelInput = () => input.reeling();
// The dock regular's flavor line for the HUD, read straight off the day state.
world.state.talesLine = () => talesLine(world.state);

const ui = { logOpen: false, shopIndex: 0, shopRows: shopRows(world.state.angler), hasSave: false };

// The quest board resets each dawn; achievements accrue for the session.
let questDay = createQuestDay(world.state.angler.day);
const achState = createDayState();
const unlocked = new Set();

/** Re-score achievements and announce any fresh unlocks, staggered. */
function unlockAchievements() {
  const fresh = evaluateUnlocks(achState, unlocked);
  for (const toast of buildToastQueue(fresh)) {
    setTimeout(() => announce(toast.message), toast.delayMs);
  }
}

/** One short line the screen reader announces; sighted players never see it. */
function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

function loadAngler() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved && typeof saved.money === 'number' && saved.rodId) return saved;
    }
  } catch {
    // Storage off: a fresh career begins.
  }
  return createAngler();
}

function saveAngler() {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(world.state.angler));
    ui.hasSave = true;
  } catch {
    // Best effort only.
  }
}
ui.hasSave = (() => { try { return Boolean(window.localStorage.getItem(SAVE_KEY)); } catch { return false; } })();

function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'select': sfx.select(); break;
      case 'cast':
        sfx.cast();
        recordAchCast(achState);
        unlockAchievements();
        break;
      case 'splash':
        sfx.splash();
        {
          const spot = SPOTS.find((sp) => sp.name === e.spot);
          if (spot) recordQuestCast(questDay, spot.id, hourOf(world.state.minutes));
          if (spot && spot.cost > 0) {
            world.state.angler.money = Math.max(0, world.state.angler.money - spot.cost);
          }
        }
        break;
      case 'nibble': sfx.nibble(); announce('A nibble at the float. Hold your nerve.'); break;
      case 'swirl': sfx.swirl(); announce('Something circles the bait. Get ready.'); break;
      case 'bite': sfx.bite(); announce('A true bite. Strike now.'); break;
      case 'koiRise': sfx.koiRise(); announce('The Gilded Koi rises to your bait. Strike now.'); break;
      case 'koiHook': sfx.koiHook(); announce('The Gilded Koi is hooked. Play it gently.'); break;
      case 'sing': sfx.sing(); announce('The line is singing. Ease off.'); break;
      case 'weather': sfx.weather(); announce(`The sky turns: ${e.name}.`); break;
      case 'hook': sfx.hook(); break;
      case 'reel': sfx.reel(); break;
      case 'snap': sfx.snap(); announce('The line snapped.'); break;
      case 'escape': sfx.escape(); announce('The fish escaped.'); break;
      case 'land': {
        sfx.land();
        const rec = world.state.todayCatches?.at(-1);
        if (rec) {
          const spot = SPOTS.find((sp) => sp.name === rec.spot);
          const def = SPECIES.find((sp) => sp.id === rec.id) ?? (rec.id === GILDED_KOI.id ? GILDED_KOI : null);
          for (const quest of updateQuests(questDay, {
            speciesId: rec.id, name: rec.name, kg: rec.kg,
            spotId: spot?.id ?? 'dock', hour: rec.hour, glow: Boolean(def?.art?.glow),
          })) {
            world.state.angler.money += quest.reward;
            announce(`Quest complete — ${quest.title}. $${quest.reward} bonus.`);
          }
          recordAchCatch(achState, { species: rec.name, zone: rec.spot, weather: world.state.weather.name, hour: rec.hour, value: rec.value });
          unlockAchievements();
        }
        saveAngler();
        announce(`Landed a ${e.species}, ${e.kg} kilograms, worth ${e.value}.`);
        break;
      }
      case 'coin': sfx.coin(); break;
      case 'dayEnd':
        saveAngler();
        rollDayIfNew(achState);
        break;
      default: break;
    }
  }
}

function buyOrEquip(row) {
  const angler = world.state.angler;
  const ownedKey = row.kind === 'rod' ? 'ownedRods' : row.kind === 'line' ? 'ownedLines' : 'ownedLures';
  const equippedKey = row.kind === 'rod' ? 'rodId' : row.kind === 'line' ? 'lineId' : 'lureId';
  if (row.owned) {
    angler[equippedKey] = row.item.id;
    sfx.select();
  } else if (angler.money >= row.item.price) {
    angler.money -= row.item.price;
    angler[ownedKey].push(row.item.id);
    angler[equippedKey] = row.item.id;
    sfx.buy();
  }
  saveAngler();
}

function readIntents() {
  const s = world.state;
  if (input.tapped(KEY_SPOT_1)) { s.spotIndex = 0; sfx.select(); }
  if (input.tapped(KEY_SPOT_2)) { s.spotIndex = 1; sfx.select(); }
  if (input.tapped(KEY_SPOT_3)) { s.spotIndex = 2; sfx.select(); }
  if (input.tapped(KEY_END_DAY) && s.screen === SCREEN_PLAY) world.endDay();
  if (input.tapped(KEY_LOG)) ui.logOpen = !ui.logOpen;
  if (input.tapped(KEY_TITLE)) window.location.reload();

  switch (s.screen) {
    case SCREEN_TITLE:
      if (tutorial.active()) {
        // Any key is handled by the tutorial's own listener; clicks advance here.
        if (input.mousePressed()) tutorial.advance();
      } else if (input.tapped(KEY_CONFIRM) || input.mousePressed()) world.beginFishing();
      break;
    case SCREEN_PLAY: {
      const reelingNow = input.reeling();
      if (input.mousePressed() || input.tapped(KEY_CONFIRM)) {
        if (s.phase === 'idle') world.startCharge();
        else if (s.phase === 'waiting') world.strike();
        else if (s.phase === 'landed') s.landedT = 99;
      }
      // Charging ends when the hold lets go, by mouse or by space.
      if (s.phase === 'charging' && prev.reeling && !reelingNow) world.releaseCast();
      prev.reeling = reelingNow;
      break;
    }
    case SCREEN_LEDGER:
      if (input.tapped(KEY_CONFIRM) || input.mousePressed()) {
        s.screen = SCREEN_SHOP;
        ui.shopIndex = 0;
        ui.shopRows = shopRows(s.angler);
      }
      break;
    case SCREEN_SHOP: {
      const rows = shopRows(s.angler);
      if (input.tapped(KEY_NEXT)) { ui.shopIndex = (ui.shopIndex + 1) % rows.length; sfx.select(); }
      if (input.tapped(KEY_PREV)) { ui.shopIndex = (ui.shopIndex - 1 + rows.length) % rows.length; sfx.select(); }
      const row = rows[ui.shopIndex];
      if (row) {
        if (row.kind === 'start') {
          if (input.tapped(KEY_CONFIRM) || input.mousePressed()) { world.startNextDay(); questDay = createQuestDay(world.state.angler.day); saveAngler(); ui.shopRows = rows; }
        } else if (input.tapped(KEY_CONFIRM) || input.mousePressed()) {
          buyOrEquip(row);
          ui.shopRows = rows;
        }
      }
      break;
    }
    default: break;
  }
}

let accumulator = 0;
let last = performance.now();
let painted = 0;
let paintEnabled = true;
const prev = { reeling: false };

function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > MAX_FRAME) dt = MAX_FRAME;
  accumulator += dt;

  if (!shot) readIntents();
  while (!shot && accumulator >= STEP) {
    world.step(STEP);
    accumulator -= STEP;
  }
  handleEvents(world.drainEvents());
  if (paintEnabled) renderer.draw(world, world.state.angler, ui);
  if (paintEnabled && tutorial.active()) tutorial.draw(ctx, world.state.time);

  if (shot) {
    painted += 1;
    if (painted >= 2) window.__shotReady = true;
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// Screenshot mode: stage the scene before the first frame paints.
if (shot) {
  input.clear();
  tutorial.skip();
  applyShot(world, world.state.angler, shot);
  ui.shopIndex = shotShopIndex(shot);
  ui.shopRows = shopRows(world.state.angler);
  if (shot === 'fight' || shot === 'landed') ui.logOpen = shot === 'landed';
}

requestAnimationFrame(frame);

// Test hook: drive the loop by hand with faithful 1/60 s frames, for throttled
// tabs (hidden/headless) and for scripted input tests. renderEvery=0 fast-forwards
// without the per-frame paint, then paints once at the end.
window.__pump = (frames = 1, renderEvery = 1) => {
  let now = performance.now();
  for (let i = 0; i < frames; i += 1) {
    now += 1000 / 60;
    paintEnabled = renderEvery > 0 || i === frames - 1;
    frame(now);
  }
  paintEnabled = true;
};
window.__day = world;
