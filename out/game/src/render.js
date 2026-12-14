// The play renderer: paints the water world, the line and tackle, the fight readouts
// and the heads-up display on top of what world.js decided. It draws only; it never
// advances state. The menus live in screens.js, the scenery in water.js, fish art in
// sprites.js.

import { LINES, LURES, RODS, SPOTS, VIEW } from './config.js';
import { drawAngler, drawDock, drawRings, drawRod, drawSkyAndWater, drawSpotMarkers, drawSurface, drawWeather, rodTip } from './water.js';
import { drawBobber, drawFish, drawLine, drawShadowFish } from './sprites.js';
import { drawLedgerScreen, drawShopScreen, drawTitleScreen } from './screens.js';
import { SCREEN_LEDGER, SCREEN_SHOP, SCREEN_TITLE } from './world.js';

const SERIF = 'Georgia, "Times New Roman", serif';

/** Create the renderer bound to a canvas. Call draw() once per frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  return { draw: (day, angler, extras) => drawFrame(ctx, day, angler, extras) };
}

function clockText(minutes) {
  const total = 6 * 60 + Math.floor(minutes);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function drawFrame(ctx, day, angler, extras) {
  const s = day.state;
  drawSkyAndWater(ctx, s.minutes, s.time, s.wind, s.weather);
  drawSurface(ctx, s.minutes, s.time, s.wind);
  for (const shadow of s.ambient) drawShadowFish(ctx, shadow, s.time);
  drawRings(ctx, s.splashRings);
  drawSpotMarkers(ctx, s.spotIndex, s.minutes);
  drawDock(ctx, s.minutes);
  drawAngler(ctx, s.minutes, s.phase, s.time);

  const line = LINES.find((l) => l.id === angler.lineId) ?? LINES[0];
  const tension01 = s.fight ? Math.min(1, s.fight.tension / line.maxTension) : 0;
  const bend = s.phase === 'fight' ? tension01 * 3.2 : s.phase === 'charging' ? s.power * 1.2 : 0.3;
  const tip = drawRod(ctx, bend, s.reelHeld);

  // The hooked fish breaks the surface when it is played in close.
  if (s.fight && s.fight.dist < 26) {
    const near = 1 - s.fight.dist / 26;
    const fy = VIEW.waterY + 34 - near * 26;
    drawFish(ctx, s.fight.fish.species, s.bobber.x, fy, s.fight.fish.kg, false, s.time, near * 3);
  }

  if (s.phase !== 'landed') {
    // Idle and charging: the float hangs just under the rod tip.
    if (s.phase === 'idle' || s.phase === 'charging') {
      const hang = { x: tip.x + 4, y: tip.y + 22 + (s.phase === 'charging' ? -s.power * 8 : 0) };
      drawLine(ctx, tip, hang, tension01, s.phase);
      drawBobber(ctx, hang.x, hang.y, 0);
    } else {
      const singing = Boolean(s.fight) && tension01 > 0.86;
      drawLine(ctx, tip, s.bobber, tension01, s.phase, singing ? s.time : 0);
      // Telegraphy: a swirl is a promise, a nibble is a decoy, the real bite
      // plunges the float and starts the strike clock.
      const submerge = s.bite.kind === 'real' ? 1
        : s.bite.kind === 'nibble' ? Math.abs(Math.sin(s.time * 14)) * 0.4
        : s.bite.kind === 'swirl' ? Math.abs(Math.sin(s.time * 5)) * 0.18
        : s.phase === 'fight' ? 0.5 : 0;
      drawBobber(ctx, s.bobber.x, s.bobber.y, submerge);
      drawBiteMark(ctx, s);
    }
  }

  // Weather in front of the world, behind the words.
  drawWeather(ctx, s.weather, s.time, s.wind);

  if (s.screen === SCREEN_TITLE) {
    drawTitleScreen(ctx, s.time, extras.hasSave, angler.lifetime.best);
  } else if (s.screen === SCREEN_LEDGER) {
    drawLedgerScreen(ctx, day, angler);
  } else if (s.screen === SCREEN_SHOP) {
    drawShopScreen(ctx, angler, extras.shopRows, extras.shopIndex, s.time);
  } else {
    drawPlayHud(ctx, day, angler, extras, tension01);
  }
}

/** Marks over the float: the strike clock, the nibble's tease, the swirl's dots. */
function drawBiteMark(ctx, s) {
  const x = s.bobber.x;
  const y = s.bobber.y;
  if (s.bite.kind === 'real') {
    const frac = Math.max(0, 1 - s.bite.t / s.bite.window);
    const hot = frac < 0.35;
    const koi = s.bite.koi === true;
    // The strike clock as a ring around the mark: gold for a normal take,
    // brighter gold for the koi, flushing red as the window closes.
    ctx.strokeStyle = hot ? 'rgba(255, 106, 74, 0.95)' : koi ? 'rgba(255, 224, 120, 0.95)' : 'rgba(255, 224, 74, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 26, 20, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = hot ? '#ff6a4a' : koi ? '#ffe9b0' : '#ffe04a';
    ctx.font = `bold 34px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 26 + Math.sin(s.time * 20) * 3);
  } else if (s.bite.kind === 'nibble') {
    const a = 0.35 + 0.3 * Math.sin(s.time * 14);
    ctx.fillStyle = `rgba(200, 214, 226, ${a.toFixed(3)})`;
    ctx.font = `bold 19px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y - 14);
  } else if (s.bite.kind === 'swirl') {
    const a = 0.5 + 0.3 * Math.sin(s.time * 9);
    ctx.fillStyle = s.koiArm ? `rgba(255, 217, 138, ${a.toFixed(3)})` : `rgba(160, 226, 214, ${a.toFixed(3)})`;
    ctx.font = `bold 22px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('…', x, y - 16);
  }
}

function drawPlayHud(ctx, day, angler, extras, tension01) {
  const s = day.state;
  const rod = RODS.find((r) => r.id === angler.rodId) ?? RODS[0];
  const lure = LURES.find((l) => l.id === angler.lureId) ?? LURES[0];
  const todayValue = (s.todayCatches ?? []).reduce((t, c) => t + c.value, 0);

  // Top-left plaque: day, clock, purse, the day running total.
  ctx.fillStyle = 'rgba(10, 16, 28, 0.66)';
  ctx.fillRect(16, 14, 236, 92);
  if (s.pursePop > 0) {
    // A brief gold pulse on the plaque the moment a fish pays out.
    ctx.strokeStyle = `rgba(255, 217, 138, ${(0.85 * s.pursePop).toFixed(3)})`;
    ctx.lineWidth = 2 + 3 * s.pursePop;
    ctx.strokeRect(16, 14, 236, 92);
  }
  ctx.strokeStyle = 'rgba(232, 210, 160, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(17, 15, 234, 90);
  ctx.fillStyle = '#f2e2bd';
  ctx.font = `bold 18px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${angler.day}   ${clockText(s.minutes)}`, 30, 40);
  ctx.fillStyle = '#ffd98a';
  ctx.font = `bold 17px ${SERIF}`;
  ctx.fillText(`$${angler.money}`, 30, 66);
  ctx.fillStyle = 'rgba(255, 217, 138, 0.8)';
  ctx.font = `14px ${SERIF}`;
  ctx.fillText(`today $${todayValue}`, 108, 66);
  ctx.fillStyle = 'rgba(230,236,246,0.7)';
  ctx.font = `12px ${SERIF}`;
  ctx.fillText(lure.name, 30, 88);

  // Wind and the day's weather: both bend every cast, so the game shows them.
  ctx.fillStyle = 'rgba(230,236,246,0.75)';
  ctx.font = `12px ${SERIF}`;
  ctx.textAlign = 'center';
  const windDir = s.wind >= 0 ? '→' : '←';
  const weatherName = s.weather ? s.weather.name : '';
  ctx.fillText(`wind ${windDir} ${Math.abs(Math.round(s.wind / 7))} · ${weatherName}`, VIEW.width / 2, 26);

  // Power meter while loading a cast.
  if (s.phase === 'charging') {
    drawPowerMeter(ctx, s.power, rod, s.spotIndex);
  }
  // Ghost target: where this rod's perfect cast would land.
  if (s.phase === 'idle') {
    const ghostX = Math.min(VIEW.width - 40, 320 + 40 + rod.power * 9);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffe9b0';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(ghostX, VIEW.waterY - 8);
    ctx.lineTo(ghostX, VIEW.waterY + 40);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Fight readout: tension bar, distance, what to do.
  if (s.phase === 'fight') {
    drawTensionBar(ctx, tension01, s.time);
    ctx.fillStyle = '#f2e2bd';
    ctx.font = `bold 16px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${s.fight.dist.toFixed(1)} m of line out`, VIEW.width / 2, VIEW.height - 96);
    const advice = tension01 > 0.86 ? 'THE LINE IS SINGING — EASE OFF'
      : s.fight.pull > 0.6 ? 'it is running — EASE OFF' : s.fight.pull < 0.3 ? 'it is tiring — REEL' : 'steady — keep cranking';
    ctx.fillStyle = tension01 > 0.86 ? '#ffe04a' : s.fight.pull > 0.6 ? '#ff9a6a' : '#b8e2a8';
    ctx.fillText(advice, VIEW.width / 2, VIEW.height - 74);
  }

  // Struck-at-nothing / spot-cold messages.
  if (s.toast && s.toastT > 0) {
    ctx.globalAlpha = Math.min(1, s.toastT);
    ctx.fillStyle = 'rgba(10,16,28,0.7)';
    ctx.fillRect(VIEW.width / 2 - 260, 96, 520, 34);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `15px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.toast, VIEW.width / 2, 118);
    ctx.globalAlpha = 1;
  }

  // Catch card: the fish, its weight and what it paid — big, animated, proud.
  if (s.phase === 'landed' && s.landed) {
    drawCatchCard(ctx, s, angler);
  }

  // Waiting hint so the frame always tells the player where they are.
  if (s.phase === 'idle') {
    ctx.fillStyle = 'rgba(240, 230, 210, 0.75)';
    ctx.font = `15px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('HOLD SPACE / mouse to load the cast — release to send it', VIEW.width / 2, VIEW.height - 30);
  } else if (s.phase === 'waiting') {
    const hint = s.bite.kind === 'nibble' ? 'a nibble… hold your nerve'
      : s.bite.kind === 'swirl' ? 'something circles the bait — get ready…'
      : s.bite.kind === 'real' ? 'STRIKE — press now!'
      : 'lines in the water… watch the float';
    ctx.fillStyle = s.bite.kind === 'real' ? '#ffe04a' : s.bite.kind === 'swirl' ? 'rgba(160, 226, 214, 0.85)' : 'rgba(240, 230, 210, 0.55)';
    ctx.font = `15px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 30);
  }

  drawLogOverlay(ctx, day, angler, extras.logOpen);
}

function drawPowerMeter(ctx, power, rod, spotIndex) {
  const x = VIEW.width / 2 - 130;
  const y = VIEW.height - 60;
  ctx.fillStyle = 'rgba(10,16,28,0.7)';
  ctx.fillRect(x - 6, y - 20, 272, 34);
  // The reach each cast band unlocks: dock, reeds, channel. The spot you picked
  // with 1/2/3 is the bright mark you are casting for.
  for (let i = 0; i < SPOTS.length; i += 1) {
    const need = (SPOTS[i].x - 360) / (rod.power * 9);
    if (need > 0 && need < 1) {
      ctx.fillStyle = i === spotIndex ? '#ffe9b0' : 'rgba(232,210,160,0.25)';
      ctx.fillRect(x + need * 260, y - 16, i === spotIndex ? 4 : 2, 22);
    }
  }
  const grad = ctx.createLinearGradient(x, 0, x + 260, 0);
  grad.addColorStop(0, '#7ec8e0');
  grad.addColorStop(0.55, '#ffe98a');
  grad.addColorStop(1, '#ff9a5a');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y - 12, power * 260, 16);
  ctx.strokeStyle = '#f2e2bd';
  ctx.strokeRect(x, y - 12, 260, 16);
  ctx.fillStyle = '#f2e2bd';
  ctx.font = `12px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText(`casting for ${SPOTS[spotIndex].name} — release at its mark`, x + 130, y + 28);
}

/**
 * The catch card: springs in with a little overshoot, shows the weight and the
 * pay in large numerals, and banners a new personal best or a Gilded Koi.
 */
function drawCatchCard(ctx, s, angler) {
  const fish = s.landed.fish;
  const isKoi = fish.species.id === 'gildedkoi';
  const pop = Math.min(1, s.landedT * 4);
  const overshoot = 1 + Math.sin(pop * Math.PI) * 0.05;
  const scale = (0.92 + 0.08 * pop) * overshoot;
  const cx = VIEW.width / 2;
  const cy = 120 + 100;

  if (isKoi) {
    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 330);
    glow.addColorStop(0, `rgba(255, 205, 110, ${(0.2 + 0.08 * Math.sin(s.time * 5)).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 205, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 350, cy - 270, 700, 540);
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  const card = { x: cx - 250, y: 120, w: 500, h: 200 };
  ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
  ctx.fillRect(card.x, card.y, card.w, card.h);
  ctx.strokeStyle = isKoi ? '#ffd98a' : 'rgba(255, 217, 138, 0.75)';
  ctx.lineWidth = isKoi ? 3 : 2;
  ctx.strokeRect(card.x, card.y, card.w, card.h);
  drawFish(ctx, fish.species, card.x + 105, card.y + 100, fish.kg, false, s.time, 0.5);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2e2bd';
  ctx.font = `bold 21px ${SERIF}`;
  ctx.fillText(fish.species.name, card.x + 205, card.y + 48);
  if (isKoi) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 13px ${SERIF}`;
    ctx.fillText('RAREST OF THE BEND', card.x + 205, card.y + 70);
  } else if (s.landed.isBest) {
    ctx.fillStyle = '#a8d8a0';
    ctx.font = `bold 13px ${SERIF}`;
    ctx.fillText('NEW PERSONAL BEST', card.x + 205, card.y + 70);
  }

  // The two numbers that matter, large: what it weighed, what it paid.
  ctx.font = `bold 30px ${SERIF}`;
  ctx.fillStyle = '#e8f0f8';
  ctx.fillText(`${fish.kg.toFixed(2)} kg`, card.x + 205, card.y + 108);
  const rise = (1 - Math.min(1, s.landedT * 1.4)) * 10;
  ctx.font = `bold 36px ${SERIF}`;
  ctx.fillStyle = isKoi ? '#ffe9b0' : '#ffd98a';
  ctx.fillText(`+$${fish.value}`, card.x + 205, card.y + 152 - rise);

  ctx.font = `12px ${SERIF}`;
  ctx.fillStyle = 'rgba(230,236,246,0.65)';
  ctx.fillText(`${s.landed.at} · purse $${angler.money}`, card.x + 205, card.y + 178);
  ctx.restore();
}

/** Tension bar: green means crank, amber means watch, red means let go or lose it. */
function drawTensionBar(ctx, tension01, time) {
  const x = VIEW.width / 2 - 180;
  const y = VIEW.height - 58;
  const singing = tension01 > 0.86;
  ctx.fillStyle = 'rgba(10,16,28,0.7)';
  ctx.fillRect(x - 8, y - 22, 376, 40);
  const grad = ctx.createLinearGradient(x, 0, x + 360, 0);
  grad.addColorStop(0, '#5aae6a');
  grad.addColorStop(0.65, '#e2c95a');
  grad.addColorStop(0.85, '#e2795a');
  grad.addColorStop(1, '#c83838');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y - 14, 360, 20);
  // The snap line at the far end; it flares while the line sings.
  ctx.strokeStyle = singing ? `rgba(255, 224, 74, ${(0.6 + 0.4 * Math.sin(time * 14)).toFixed(3)})` : '#f2e2bd';
  ctx.lineWidth = singing ? 4 : 2;
  ctx.beginPath(); ctx.moveTo(x + 360, y - 18); ctx.lineTo(x + 360, y + 10); ctx.stroke();
  ctx.fillStyle = '#181820';
  ctx.fillRect(x + tension01 * 360 - 3, y - 16, 6, 24);
  ctx.fillStyle = '#f2e2bd';
  ctx.font = `12px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText(singing ? 'the line is singing — let it breathe' : 'line tension — hold to REEL, release to give line', x + 180, y + 14);
}

/** Catch log overlay (L): today's bucket, line by line. */
function drawLogOverlay(ctx, day, angler, open) {
  if (!open) return;
  const catches = day.state.todayCatches ?? [];
  ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
  ctx.fillRect(1000, 96, 264, 36 + catches.length * 22 + 40);
  ctx.strokeStyle = 'rgba(232, 210, 160, 0.5)';
  ctx.strokeRect(1001, 97, 262, 34 + catches.length * 22 + 40);
  ctx.fillStyle = '#f2e2bd';
  ctx.font = `bold 15px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Catch log — day ${angler.day}`, 1016, 120);
  ctx.font = `13px ${SERIF}`;
  let y = 146;
  for (const c of catches) {
    ctx.fillStyle = '#e8e2d2';
    ctx.fillText(c.name, 1016, y);
    ctx.fillStyle = '#9fb4c8';
    ctx.fillText(`${c.kg.toFixed(2)} kg`, 1160, y);
    ctx.fillStyle = '#ffd98a';
    ctx.textAlign = 'right';
    ctx.fillText(`$${c.value}`, 1248, y);
    ctx.textAlign = 'left';
    y += 22;
  }
  ctx.fillStyle = 'rgba(230,236,246,0.75)';
  ctx.fillText(`${catches.length} fish · L to close`, 1016, y + 16);
}
