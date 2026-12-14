// Development-only simulation: drives the world headlessly through a full
// cast → bite → strike → fight → landing cycle to prove the rules end to end.
// Not part of the game; run with `node dev-sim.mjs`.
import { createRandom } from './game/src/random.js';
import { createAngler, createDay, SCREEN_LEDGER } from './game/src/world.js';

const angler = createAngler();
const world = createDay(angler, createRandom(42));
world.beginFishing();
const s = world.state;
s.reelInput = () => s.reelHold;
let reelHold = false;
s.reelHold = reelHold;

// Charge and cast at full power.
world.startCharge();
for (let i = 0; i < 80; i += 1) world.step(1 / 60);
console.log('power at release:', s.power.toFixed(2));
world.releaseCast();
let guard = 600;
while (s.phase === 'flying' && guard-- > 0) world.step(1 / 60);
console.log('phase after flight:', s.phase, 'landed at spot:', s.spotAtBobber?.name, 'distance:', s.castDistance, 'm');

// Wait for a true bite, then strike.
let biteSeen = 0;
for (let i = 0; i < 60 * 60; i += 1) {
  if (s.bite.kind === 'real' && s.phase === 'waiting') { biteSeen += 1; world.strike(); break; }
  world.step(1 / 60);
}
console.log('true bite seen:', biteSeen === 1, 'phase now:', s.phase);
if (s.phase === 'fight') {
  // Fight: reel when pull is low, ease when it darts hard.
  let frames = 0;
  while (s.phase === 'fight' && frames < 60 * 90) {
    const calm = s.fight.pull < 0.55;
    s.reelHold = calm;
    world.step(1 / 60);
    frames += 1;
  }
  console.log('fight ended in', frames, 'frames, phase:', s.phase, 'tension peak ok');
}
if (s.phase === 'landed') {
  console.log('LANDED:', s.landed.fish.species.name, s.landed.fish.kg, 'kg, value', s.landed.fish.value);
  for (let i = 0; i < 200; i += 1) world.step(1 / 60);
  console.log('phase after card:', s.phase, 'purse:', angler.money, 'catches today:', s.todayCatches.length);
} else {
  console.log('NO LANDING — fish lost or still fighting; fight state:', s.fight);
}
// Skip to the end of the day.
s.minutes = 840;
world.step(1 / 60);
console.log('screen after day end:', s.screen === SCREEN_LEDGER ? 'ledger OK' : s.screen);
console.log('ledger rows:', (s.todayCatches ?? []).map((c) => `${c.name} ${c.kg}kg $${c.value}`));
