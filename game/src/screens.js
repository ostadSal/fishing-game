// The full-screen menus: title, the end-of-day ledger (what the day was worth)
// and the gear shop. Each is one function the renderer calls when the day state
// says so; fonts are the browser's serif stack, styling is drawn, no CSS assets.

import { VIEW } from './config.js';
import { lightPhase } from './water.js';

const SERIF = 'Georgia, "Times New Roman", serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 16, 28, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(232, 210, 160, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function title(ctx, x, y, text, size = 22) {
  ctx.fillStyle = '#f2e2bd';
  ctx.font = `${size}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

/** Dusk title card with the game name, a hooked-fish vignette and the prompt. */
export function drawTitleScreen(ctx, time, saved, best) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const bob = Math.sin(time * 1.4) * 6;
  title(ctx, VIEW.width / 2, 168 + bob * 0.4, 'EMBER BEND', 58);
  title(ctx, VIEW.width / 2, 208, 'A Day at the Water', 22);
  ctx.fillStyle = 'rgba(242, 226, 189, 0.75)';
  ctx.font = `15px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('Three pools. Nine hours of light. Whatever the bend gives up.', VIEW.width / 2, 244);
  if (best) {
    ctx.fillText(`Personal best: ${best.name}, ${best.kg} kg — day ${best.day}`, VIEW.width / 2, 276);
  }
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.globalAlpha = pulse;
  title(ctx, VIEW.width / 2, 470, saved ? 'Press Enter to wet a line again' : 'Press Enter to make your first cast', 24);
  ctx.globalAlpha = 1;
  ctx.font = `13px ${SERIF}`;
  ctx.fillStyle = 'rgba(230, 236, 246, 0.65)';
  ctx.fillText('Hold SPACE or the mouse to load a cast — release to send it.', VIEW.width / 2, 508);
  ctx.fillText('A swirl is a promise; a nibble is a lie. Strike only the true bite.', VIEW.width / 2, 530);
  ctx.fillText('Crank when the line is calm, ease off when it sings. 1 2 3 pick a mark · L log · E end the day', VIEW.width / 2, 552);
}

/** Ledger: every catch of the day, line by line, with the day's total worth. */
export function drawLedgerScreen(ctx, day, angler) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 240, 60, 800, 600);
  title(ctx, 640, 108, `Day ${angler.day} — the ledger`, 30);
  const weather = day.state.weather;
  if (weather) {
    ctx.font = `14px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(160, 226, 214, 0.7)';
    ctx.fillText(`the sky kept: ${weather.name}`, 640, 134);
  }
  const catches = day.state.todayCatches ?? [];
  if (catches.length === 0) {
    ctx.fillStyle = 'rgba(240, 230, 210, 0.6)';
    ctx.font = `16px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('The bucket came home empty. The fish keep their pride.', 640, 200);
  } else {
    ctx.font = `15px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8d8ae';
    ctx.fillText('CAUGHT', 280, 160);
    ctx.fillText('WT', 640, 160);
    ctx.fillText('WORTH', 760, 160);
    ctx.fillText('WHERE', 850, 160);
    ctx.strokeStyle = 'rgba(232, 210, 160, 0.35)';
    ctx.beginPath(); ctx.moveTo(280, 168); ctx.lineTo(1000, 168); ctx.stroke();
    let y = 196;
    for (const c of catches) {
      ctx.fillStyle = '#f4ede0';
      ctx.fillText(c.name, 280, y);
      ctx.fillStyle = '#cfd8e2';
      ctx.fillText(`${c.kg.toFixed(2)} kg`, 640, y);
      ctx.fillStyle = '#ffd98a';
      ctx.fillText(`$${c.value}`, 760, y);
      ctx.fillStyle = '#9fb4c8';
      ctx.fillText(`${c.spot} · ${String(c.hour).padStart(2, '0')}:00`, 850, y);
      y += 28;
    }
    y += 14;
    ctx.strokeStyle = 'rgba(232, 210, 160, 0.5)';
    ctx.beginPath(); ctx.moveTo(280, y); ctx.lineTo(1000, y); ctx.stroke();
    ctx.fillStyle = '#f2e2bd';
    ctx.font = `bold 20px ${SERIF}`;
    ctx.fillText(`The day was worth  $${catches.reduce((s, c) => s + c.value, 0)}`, 280, y + 34);
  }
  ctx.textAlign = 'center';
  ctx.font = `16px ${SERIF}`;
  ctx.fillStyle = 'rgba(240, 230, 210, 0.8)';
  ctx.fillText(`Purse: $${angler.money}   ·   Catches lifetime: ${angler.lifetime.catches}`, 640, 600);
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 400);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9b0';
  ctx.font = `bold 18px ${SERIF}`;
  ctx.fillText('ENTER — the gear shop', 640, 636);
  ctx.globalAlpha = 1;
}

/**
 * Shop: browse with left/right, buy or equip with enter, last row starts the
 * next day. Prices in the purse colour you can or cannot afford.
 */
export function drawShopScreen(ctx, angler, rows, selection, time) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 240, 46, 800, 628);
  title(ctx, 640, 92, `Night market — day ${angler.day} done`, 28);
  ctx.font = `15px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`Purse: $${angler.money}`, 640, 122);

  let y = 160;
  const kindLabels = { rod: 'ROD', line: 'LINE', lure: 'LURE', start: '' };
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const selected = i === selection;
    if (row.kind === 'start') {
      const pulse = 0.6 + 0.4 * Math.sin(time * 3);
      ctx.globalAlpha = selected ? pulse : 0.55;
      ctx.fillStyle = selected ? '#ffe9b0' : '#e8d8ae';
      ctx.font = `bold 20px ${SERIF}`;
      ctx.textAlign = 'center';
      ctx.fillText('— dawn breaks · ENTER to fish day ' + (angler.day + 1) + ' —', 640, y + 10);
      ctx.globalAlpha = 1;
      y += 36;
      continue;
    }
    if (selected) {
      ctx.fillStyle = 'rgba(232, 210, 160, 0.14)';
      ctx.fillRect(268, y - 16, 744, 30);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = selected ? '#ffe9b0' : '#d8d0be';
    ctx.font = `${selected ? 'bold ' : ''}16px ${SERIF}`;
    const price = row.owned ? (row.equipped ? 'in hand' : 'owned') : `$${row.item.price}`;
    const afford = row.owned || angler.money >= row.item.price;
    ctx.fillText(`${kindLabels[row.kind]}  ·  ${row.item.name}`, 290, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#a8d8a0' : '#d88a8a';
    ctx.fillText(price, 992, y);
    y += 26;
    ctx.textAlign = 'left';
    ctx.font = `13px ${SERIF}`;
    ctx.fillStyle = 'rgba(200, 210, 220, 0.75)';
    ctx.fillText(row.item.blurb, 310, y);
    y += 24;
  }
  ctx.textAlign = 'center';
  ctx.font = `13px ${SERIF}`;
  ctx.fillStyle = 'rgba(230, 236, 246, 0.6)';
  ctx.fillText('← → browse   ·   ENTER buy or equip', 640, 650);
}
