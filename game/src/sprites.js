// Original vector fish portraits: every species is drawn from its art recipe in
// config.js (silhouette shape, stripes, whiskers, glow) so each looks like its
// kind. Also the bobber and the under-surface shadows.

import { VIEW } from './config.js';

/** Body length in pixels from the landed weight. */
export function fishPixels(kg) {
  return 26 + Math.min(90, kg * 9);
}

/**
 * Draw one fish centred on (x, y), facing +x unless flipped.
 * `t` is animation time (tail sway); `thrash` shakes the whole body in a fight.
 */
export function drawFish(ctx, species, x, y, kg, flip, t, thrash = 0) {
  const art = species.art;
  const len = fishPixels(kg);
  const h = len * shapeHeight(art.shape);
  const shake = thrash > 0 ? Math.sin(t * 40) * thrash : 0;
  ctx.save();
  ctx.translate(x + shake, y + shake * 0.4);
  if (flip) ctx.scale(-1, 1);
  if (art.glow) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.9);
    glow.addColorStop(0, 'rgba(255,220,160,0.35)');
    glow.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-len, -len * 0.8, len * 2, len * 1.6);
  }

  drawTail(ctx, len, h, art.fin, t);
  // Body: a tapered teardrop, longer or deeper by shape.
  ctx.fillStyle = art.body;
  ctx.beginPath();
  ctx.moveTo(len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.1, -h * 0.62, -len * 0.34, -h * 0.34);
  ctx.quadraticCurveTo(-len * 0.5, 0, -len * 0.34, h * 0.34);
  ctx.quadraticCurveTo(len * 0.1, h * 0.62, len * 0.52, 0);
  ctx.closePath();
  ctx.fill();

  // Belly highlight along the lower half.
  ctx.fillStyle = art.belly;
  ctx.beginPath();
  ctx.ellipse(-len * 0.02, h * 0.22, len * 0.34, h * 0.22, -0.12, 0, Math.PI * 2);
  ctx.fill();

  // Vertical stripes, the count and width each species carries.
  if (art.stripes > 0) {
    ctx.strokeStyle = art.fin;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1.5, h * 0.1);
    for (let i = 0; i < art.stripes; i += 1) {
      const sx = -len * 0.3 + (i / art.stripes) * len * 0.7;
      ctx.beginPath();
      ctx.moveTo(sx, -h * 0.3);
      ctx.lineTo(sx + 2, h * 0.3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Scale glints on the deep-bodied carp.
  if (art.scales) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let sx = -len * 0.3; sx < len * 0.3; sx += len * 0.14) {
      for (let sy = -h * 0.25; sy < h * 0.25; sy += h * 0.18) {
        ctx.beginPath();
        ctx.arc(sx, sy, h * 0.09, 0.3, 2.8);
        ctx.stroke();
      }
    }
  }

  // Dorsal fin along the back.
  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.2, -h * 0.3);
  ctx.quadraticCurveTo(0, -h * 0.75, len * 0.16, -h * 0.22);
  ctx.closePath();
  ctx.fill();

  // Pectoral fin.
  ctx.beginPath();
  ctx.moveTo(len * 0.12, h * 0.1);
  ctx.quadraticCurveTo(len * 0.02, h * 0.45, -len * 0.08, h * 0.18);
  ctx.closePath();
  ctx.fill();

  // Whiskers reach forward on the catfish.
  if (art.whiskers) {
    ctx.strokeStyle = art.belly;
    ctx.lineWidth = 1.6;
    for (const dy of [-0.12, 0.12]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.42, h * dy);
      ctx.quadraticCurveTo(len * 0.68, h * (dy * 3), len * 0.82, h * dy * 4);
      ctx.stroke();
    }
  }

  // Eye: white ring, dark pupil, forward on the head.
  ctx.fillStyle = '#f4f4f0';
  ctx.beginPath(); ctx.arc(len * 0.32, -h * 0.14, Math.max(2.5, h * 0.09), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#181820';
  ctx.beginPath(); ctx.arc(len * 0.34, -h * 0.14, Math.max(1.3, h * 0.05), 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function shapeHeight(shape) {
  switch (shape) {
    case 'slim': return 0.18;
    case 'long': return 0.22;
    case 'deep': return 0.42;
    case 'flat': return 0.34;
    default: return 0.32;
  }
}

/** Forked caudal fin, swaying with the swim time. */
function drawTail(ctx, len, h, color, t) {
  const sway = Math.sin(t * 6) * h * 0.12;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.62, -h * 0.2 + sway, -len * 0.78, -h * 0.5 + sway);
  ctx.quadraticCurveTo(-len * 0.6, sway * 0.5, -len * 0.78, h * 0.5 + sway);
  ctx.closePath();
  ctx.fill();
}

/** The float: red over white, riding high or dipping by how hard it is pulled. */
export function drawBobber(ctx, x, y, submerge) {
  ctx.save();
  ctx.translate(x, y + submerge * 10);
  ctx.fillStyle = '#e3e8ea';
  ctx.beginPath(); ctx.arc(0, 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8402c';
  ctx.beginPath(); ctx.arc(0, 0, 6, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** A cruising shadow seen through the water. */
export function drawShadowFish(ctx, shadow, t) {
  ctx.save();
  ctx.translate(shadow.x, shadow.y);
  if (shadow.vx < 0) ctx.scale(-1, 1);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#0c1620';
  const s = shadow.size;
  const sway = Math.sin(t * 4 + shadow.wobble) * s * 0.06;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.55, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, 0);
  ctx.lineTo(-s * 0.8, -s * 0.2 + sway);
  ctx.lineTo(-s * 0.8, s * 0.2 + sway);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The fishing line: from the rod tip to the bobber with tension-driven sag.
 *  `singT` (game time) vibrates the line while it sings near the snap limit. */
export function drawLine(ctx, tip, bobber, tension01, phase, singT = 0) {
  ctx.save();
  const sing = singT > 0;
  ctx.strokeStyle = sing ? 'rgba(255, 214, 150, 0.95)' : 'rgba(240,246,250,0.8)';
  ctx.lineWidth = sing ? 1.8 : 1.2;
  const jitter = sing ? Math.sin(singT * 25) * 2 : 0;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  if (phase === 'flying' || bobber.y < VIEW.waterY) {
    // In the air the line trails slightly behind the bobber's arc.
    ctx.quadraticCurveTo((tip.x + bobber.x) / 2, Math.min(tip.y, bobber.y) + 24, bobber.x, bobber.y);
  } else {
    // On the water: taut line barely sags, slack line hangs.
    const sag = 40 * (1 - tension01) + 6;
    ctx.quadraticCurveTo((tip.x + bobber.x) / 2, Math.max(tip.y, bobber.y) + sag + jitter, bobber.x, bobber.y);
  }
  ctx.stroke();
  ctx.restore();
}
