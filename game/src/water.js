// The mood layer: sky, sun and moon, far hills, the water and its reflections,
// splash rings, the dock and the angler silhouette. All vector art drawn in code,
// coloured by the hour so dawn, noon, dusk and night each carry their own light.

import { CLOCK, SPOTS, VIEW } from './config.js';

/** Daylight phase from in-game minutes: 0 dawn .. 1 noon .. 2 dusk .. 3 night. */
export function lightPhase(minutes) {
  const hour = (CLOCK.startHour + minutes / 60) % 24;
  if (hour < 7) return 0;
  if (hour < 11) return 0 + (hour - 7) / 4;
  if (hour < 16) return 1;
  if (hour < 20) return 1 + (hour - 16) / 4;
  return 2 + Math.min(1, (hour - 20) / 4);
}

function lerp(a, b, t) { return a + (b - a) * t; }

function mix(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}

/** Sky palette stops keyed by phase: [top, horizon, waterTop, waterDeep]. */
const PALETTES = [
  { top: [46, 52, 96], horizon: [238, 148, 110], water: [64, 82, 118], deep: [14, 22, 44] },     // dawn
  { top: [92, 158, 214], horizon: [214, 234, 240], water: [72, 128, 158], deep: [16, 44, 70] },  // day
  { top: [86, 74, 140], horizon: [244, 158, 96], water: [88, 84, 122], deep: [22, 24, 58] },     // dusk
  { top: [16, 20, 44], horizon: [52, 60, 96], water: [34, 44, 78], deep: [6, 10, 26] },          // night
];

function paletteAt(minutes) {
  const phase = lightPhase(minutes);
  const i = Math.min(2, Math.floor(phase));
  const t = phase - i;
  const a = PALETTES[i];
  const b = PALETTES[Math.min(3, i + 1)];
  return {
    top: mix(a.top, b.top, t),
    horizon: mix(a.horizon, b.horizon, t),
    water: mix(a.water, b.water, t),
    deep: mix(a.deep, b.deep, t),
    night: Math.max(0, phase - 1.6) / 1.4,
  };
}

/** Whole backdrop: sky gradient, stars, sun or moon, hills, then the water.
 *  `weather` lays a faint veil so overcast reads dimmer, Emberfall warmer. */
export function drawSkyAndWater(ctx, minutes, time, wind, weather) {
  const pal = paletteAt(minutes);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.waterY);
  sky.addColorStop(0, pal.top);
  sky.addColorStop(1, pal.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.waterY);

  // Stars fade in with the night (never through a grey overcast).
  if (pal.night > 0.05 && !(weather && weather.id === 'overcast')) {
    ctx.globalAlpha = pal.night * 0.9;
    ctx.fillStyle = '#dfe6ff';
    for (let i = 0; i < 60; i += 1) {
      const sx = ((i * 211) % 1240) + 20;
      const sy = ((i * 97) % 300) + 14;
      const twinkle = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.globalAlpha = pal.night * (0.25 + 0.6 * twinkle);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun in the day half, moon in the night half, both arcing over the far hills.
  const hour = (CLOCK.startHour + minutes / 60) % 24;
  const isNight = hour < 5.5 || hour > 19;
  const arcT = isNight ? ((hour < 5.5 ? hour + 24 : hour) - 19) / 10.5 : (hour - 6) / 14;
  const bodyX = 180 + arcT * (VIEW.width - 300);
  const bodyY = 330 - Math.sin(Math.min(1, Math.max(0, arcT)) * Math.PI) * 210;
  ctx.save();
  if (isNight) {
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#e8ecf8';
    ctx.beginPath(); ctx.arc(bodyX, bodyY, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.top;
    ctx.beginPath(); ctx.arc(bodyX + 10, bodyY - 8, 22, 0, Math.PI * 2); ctx.fill();
  } else {
    const glow = ctx.createRadialGradient(bodyX, bodyY, 8, bodyX, bodyY, 90);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(bodyX - 90, bodyY - 90, 180, 180);
    ctx.fillStyle = '#ffefb0';
    ctx.beginPath(); ctx.arc(bodyX, bodyY, 24, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Far hills, two layers.
  drawHills(ctx, '#3e5a4e', 318, 46, 0.006, 41);
  drawHills(ctx, '#2c463c', 342, 34, 0.009, 83);
  // Tree line along the far bank.
  ctx.fillStyle = '#22362e';
  for (let x = 8; x < VIEW.width; x += 26) {
    const h = 14 + ((x * 31) % 17);
    ctx.beginPath();
    ctx.moveTo(x - 9, 366);
    ctx.quadraticCurveTo(x, 366 - h - 12, x + 9, 366);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(0, 362, VIEW.width, VIEW.waterY - 362);

  drawWater(ctx, pal);

  // A whisper of the weather baked into the light itself.
  if (weather && weather.id === 'overcast') {
    ctx.fillStyle = 'rgba(148, 158, 172, 0.14)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.waterY);
  } else if (weather && weather.id === 'emberfall') {
    ctx.fillStyle = 'rgba(255, 132, 60, 0.07)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.waterY);
  }
}

function drawHills(ctx, color, baseY, amp, freq, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= VIEW.width; x += 16) {
    ctx.lineTo(x, baseY - Math.sin(x * freq + seed) * amp - Math.sin(x * freq * 2.7) * amp * 0.4);
  }
  ctx.lineTo(VIEW.width, VIEW.waterY);
  ctx.lineTo(0, VIEW.waterY);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, pal) {
  const water = ctx.createLinearGradient(0, VIEW.waterY, 0, VIEW.height);
  water.addColorStop(0, pal.water);
  water.addColorStop(1, pal.deep);
  ctx.fillStyle = water;
  ctx.fillRect(0, VIEW.waterY, VIEW.width, VIEW.height - VIEW.waterY);
}

/** Water surface detail: drifting wave bands and a light glitter path. */
export function drawSurface(ctx, minutes, time, wind) {
  const pal = paletteAt(minutes);
  ctx.save();
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 16; i += 1) {
    const y = VIEW.waterY + 8 + i * 20;
    const drift = Math.sin(time * (0.7 + i * 0.11) + i * 1.9) * (10 + wind * 0.12);
    ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,0.5)' : pal.horizon;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -20; x <= VIEW.width + 20; x += 24) {
      const yy = y + Math.sin((x + drift) * 0.05 + i + time) * 2.2;
      if (x === -20) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Expanding rings where the bobber landed, a fish thrashed, or a koi rose. */
export function drawRings(ctx, rings) {
  ctx.save();
  for (const ring of rings) {
    const r = (4 + ring.t * 46) * (ring.scale ?? 1);
    ctx.globalAlpha = Math.max(0, 0.7 - ring.t * 0.5);
    ctx.strokeStyle = ring.color ?? '#e8f2f8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Weather in front of the scene: a grey veil with drizzle under overcast, and
 * under Emberfall — the bend's own weather — a warm dusk haze with slow motes
 * of ash drifting up off the water. Deterministic per frame: no stored state.
 */
export function drawWeather(ctx, weather, time, wind) {
  if (!weather || weather.id === 'still' || weather.id === 'breeze') return;
  ctx.save();
  if (weather.id === 'overcast') {
    ctx.fillStyle = 'rgba(150, 162, 178, 0.12)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.strokeStyle = 'rgba(200, 214, 228, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const slant = 6 + wind * 0.06;
    for (let i = 0; i < 46; i += 1) {
      const speed = 300 + (i % 7) * 42;
      const x = (i * 293 + time * 36) % (VIEW.width + 40) - 20;
      const y = (i * 173 + time * speed) % (VIEW.height + 30) - 15;
      ctx.moveTo(x, y);
      ctx.lineTo(x - slant, y + 16);
    }
    ctx.stroke();
  } else if (weather.id === 'emberfall') {
    ctx.fillStyle = 'rgba(255, 138, 64, 0.05)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let i = 0; i < 26; i += 1) {
      const drift = Math.sin(time * (0.5 + (i % 5) * 0.13) + i) * 26 + Math.sin(time * 0.23 + i) * wind * 0.3;
      const x = ((i * 197) % VIEW.width) + drift;
      const speed = 20 + (i % 6) * 8;
      const y = VIEW.height + 30 - ((i * 131 + time * speed) % (VIEW.height + 60));
      const twinkle = 0.3 + 0.3 * Math.sin(time * 6 + i * 2.1);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#ffb066';
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = twinkle * 0.35;
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/** The old dock: pilings, planks, a lantern that lights at dusk. */
export function drawDock(ctx, minutes) {
  const night = lightPhase(minutes) > 1.8;
  ctx.save();
  ctx.fillStyle = '#4a3624';
  for (const px of [60, 150, 240]) ctx.fillRect(px, 330, 14, 110);
  ctx.fillStyle = '#5e452e';
  ctx.fillRect(20, 318, 300, 16);
  ctx.fillStyle = '#6e543a';
  ctx.fillRect(20, 318, 300, 5);
  // Lantern post and warm pool of light after dark.
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(292, 250, 6, 70);
  ctx.fillStyle = night ? '#ffd98a' : '#8a7a5a';
  ctx.beginPath(); ctx.arc(295, 246, 7, 0, Math.PI * 2); ctx.fill();
  if (night) {
    const glow = ctx.createRadialGradient(295, 250, 4, 295, 250, 120);
    glow.addColorStop(0, 'rgba(255,214,140,0.35)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(175, 130, 240, 240);
  }
  ctx.restore();
}

/** The angler: a quiet silhouette on the dock, rod line drawn by render.js. */
export function drawAngler(ctx, minutes, phase, time) {
  const night = lightPhase(minutes) > 1.8;
  ctx.save();
  ctx.fillStyle = night ? '#1a1e2e' : '#2a2418';
  // Boots and legs on the planks.
  ctx.fillRect(228, 296, 10, 22);
  ctx.fillRect(248, 296, 10, 22);
  // Sitting body leaning toward the water.
  ctx.beginPath();
  ctx.moveTo(222, 300);
  ctx.quadraticCurveTo(216, 268, 236, 254);
  ctx.quadraticCurveTo(258, 244, 270, 258);
  ctx.lineTo(262, 300);
  ctx.closePath();
  ctx.fill();
  // Head with a brimmed hat.
  ctx.beginPath(); ctx.arc(252, 244, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(234, 238, 40, 5);
  ctx.fillRect(244, 228, 20, 12);
  // Arms forward to the rod grip; the rod itself is drawn with the line.
  ctx.strokeStyle = night ? '#1a1e2e' : '#2a2418';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(244, 262);
  ctx.quadraticCurveTo(262, 274, 288, 282);
  ctx.stroke();
  ctx.restore();
}

/** The rod as a bending curve: bend grows with line tension during a fight. */
export function drawRod(ctx, bend, reelHeld) {
  const tip = rodTip(bend);
  ctx.save();
  ctx.strokeStyle = '#3c2f1e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(292, 286);
  ctx.quadraticCurveTo(300, 286 - 8 - bend * 4, tip.x, tip.y);
  ctx.stroke();
  ctx.restore();
  return tip;
}

/** Where the rod tip currently is (line is cast from here). */
export function rodTip(bend) {
  return { x: 320 + bend * 6, y: 262 - bend * 10 };
}

/** Spot labels floating over the water so the player can see the three marks. */
export function drawSpotMarkers(ctx, spotIndex, minutes) {
  ctx.save();
  ctx.textAlign = 'center';
  for (let i = 0; i < SPOTS.length; i += 1) {
    const spot = SPOTS[i];
    const active = i === spotIndex;
    ctx.font = active ? 'bold 15px Georgia, serif' : '13px Georgia, serif';
    ctx.fillStyle = active ? '#ffe9b0' : 'rgba(230,240,248,0.55)';
    ctx.fillText(`${i + 1}. ${spot.name}`, spot.x, VIEW.waterY - 14);
    if (spot.cost > 0) {
      ctx.font = '11px Georgia, serif';
      ctx.fillStyle = 'rgba(255,220,150,0.7)';
      ctx.fillText(`${spot.cost} ¢ boat fee`, spot.x, VIEW.waterY + 16);
    }
  }
  ctx.restore();
}
