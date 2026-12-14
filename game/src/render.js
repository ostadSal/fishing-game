// The play renderer: paints the water world, the line and tackle, the fight readouts
// and the heads-up display on top of what world.js decided. It draws only; it never
// advances state. The menus live in screens.js, the scenery in water.js, fish art in
// sprites.js.

import { LINES, LURES, RODS, SPOTS, VIEW } from './config.js';
import { drawAngler, drawDock, drawRings, drawRod, drawSkyAndWater, drawSpotMarkers, drawSurface, rodTip } from './water.js';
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
  drawSkyAndWater(ctx, s.minutes, s.time, s.wind);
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
      drawLine(ctx, tip, s.bobber, tension01, s.phase);
      const submerge = s.bite.kind === 'real' ? 1 : s.bite.kind === 'nibble' ? Math.abs(Math.sin(s.time * 14)) * 0.4 : s.phase === 'fight' ? 0.5 : 0;
      drawBobber(ctx, s.bobber.x, s.bobber.y, submerge);
      if (s.bite.kind === 'real') {
        ctx.fillStyle = '#ffe04a';
        ctx.font = `bold 34px ${SERIF}`;
        ctx.textAlign = 'center';
        ctx.fillText('!', s.bobber.x, s.bobber.y - 22 + Math.sin(s.time * 20) * 3);
      }
    }
  }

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

function drawPlayHud(ctx, day, angler, extras, tension01) {
  const s = day.state;
  const rod = RODS.find((r) => r.id === angler.rodId) ?? RODS[0];
  const lure = LURES.find((l) => l.id === angler.lureId) ?? LURES[0];

  // Top-left plaque: day, clock, purse.
  ctx.fillStyle = 'rgba(10, 16, 28, 0.66)';
  ctx.fillRect(16, 14, 220, 74);
  ctx.strokeStyle = 'rgba(232, 210, 160, 0.4)';
  ctx.strokeRect(17, 15, 218, 72);
  ctx.fillStyle = '#f2e2bd';
  ctx.font = `bold 18px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${angler.day}   ${clockText(s.minutes)}`, 30, 42);
  ctx.fillStyle = '#ffd98a';
  ctx.font = `16px ${SERIF}`;
  ctx.fillText(`$${angler.money}`, 30, 68);
  ctx.fillStyle = 'rgba(230,236,246,0.7)';
  ctx.font = `12px ${SERIF}`;
  ctx.fillText(lure.name, 130, 68);

  // Wind: it bends every cast, so the game shows it.
  ctx.fillStyle = 'rgba(230,236,246,0.75)';
  ctx.font = `12px ${SERIF}`;
  ctx.textAlign = 'center';
  const windDir = s.wind >= 0 ? '→' : '←';
  ctx.fillText(`wind ${windDir} ${Math.abs(Math.round(s.wind / 7))}`, VIEW.width / 2, 26);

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
    drawTensionBar(ctx, tension01);
    ctx.fillStyle = '#f2e2bd';
    ctx.font = `bold 16px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${s.fight.dist.toFixed(1)} m of line out`, VIEW.width / 2, VIEW.height - 96);
    const advice = s.fight.pull > 0.6 ? 'it is running — EASE OFF' : s.fight.pull < 0.3 ? 'it is tiring — REEL' : 'steady — keep cranking';
    ctx.fillStyle = s.fight.pull > 0.6 ? '#ff9a6a' : '#b8e2a8';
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

  // Catch card: the fish, its weight and what it paid.
  if (s.phase === 'landed' && s.landed) {
    const card = { x: VIEW.width / 2 - 235, y: 120, w: 470, h: 190 };
    ctx.fillStyle = 'rgba(10, 16, 28, 0.86)';
    ctx.fillRect(card.x, card.y, card.w, card.h);
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.strokeRect(card.x, card.y, card.w, card.h);
    drawFish(ctx, s.landed.fish.species, card.x + 100, card.y + 95, s.landed.fish.kg, false, s.time, 0.5);
    ctx.fillStyle = '#f2e2bd';
    ctx.font = `bold 19px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.fillText(s.landed.fish.species.name, card.x + 200, card.y + 62);
    ctx.font = `16px ${SERIF}`;
    ctx.fillStyle = '#cfd8e2';
    ctx.fillText(`${s.landed.fish.kg.toFixed(2)} kg from ${s.landed.at}`, card.x + 200, card.y + 92);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 24px ${SERIF}`;
    ctx.fillText(`+$${s.landed.fish.value}`, card.x + 200, card.y + 130);
    ctx.font = `12px ${SERIF}`;
    ctx.fillStyle = 'rgba(230,236,246,0.6)';
    ctx.fillText(`purse $${angler.money}`, card.x + 200, card.y + 158);
  }

  // Waiting hint so the frame always tells the player where they are.
  if (s.phase === 'idle') {
    ctx.fillStyle = 'rgba(240, 230, 210, 0.75)';
    ctx.font = `15px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('HOLD SPACE / mouse to load the cast — release to send it', VIEW.width / 2, VIEW.height - 30);
  } else if (s.phase === 'waiting') {
    ctx.fillStyle = s.bite.kind === 'real' ? '#ffe04a' : 'rgba(240, 230, 210, 0.55)';
    ctx.font = `15px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.bite.kind === 'nibble' ? 'a nibble… hold your nerve' : s.bite.kind === 'real' ? 'STRIKE — press now!' : 'lines in the water… watch the float', VIEW.width / 2, VIEW.height - 30);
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

/** Tension bar: green means crank, amber means watch, red means let go or lose it. */
function drawTensionBar(ctx, tension01) {
  const x = VIEW.width / 2 - 180;
  const y = VIEW.height - 58;
  ctx.fillStyle = 'rgba(10,16,28,0.7)';
  ctx.fillRect(x - 8, y - 22, 376, 40);
  const grad = ctx.createLinearGradient(x, 0, x + 360, 0);
  grad.addColorStop(0, '#5aae6a');
  grad.addColorStop(0.65, '#e2c95a');
  grad.addColorStop(0.85, '#e2795a');
  grad.addColorStop(1, '#c83838');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y - 14, 360, 20);
  // The snap line at the far end.
  ctx.strokeStyle = '#f2e2bd';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 360, y - 18); ctx.lineTo(x + 360, y + 10); ctx.stroke();
  ctx.fillStyle = '#181820';
  ctx.fillRect(x + tension01 * 360 - 3, y - 16, 6, 24);
  ctx.fillStyle = '#f2e2bd';
  ctx.font = `12px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('line tension — hold to REEL, release to give line', x + 180, y + 14);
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
    ctx.fillStyle = '#ffd98a';
    ctx.textAlign = 'right';
    ctx.fillText(`$${c.value}`, 1248, y);
    ctx.textAlign = 'left';
    y += 22;
  }
  ctx.fillStyle = 'rgba(230,236,246,0.75)';
  ctx.fillText(`${catches.length} fish · L to close`, 1016, y + 16);
}
