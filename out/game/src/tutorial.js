// First-run tutorial: a four-step overlay over the title card teaching the
// cast, reading the water (swirl versus nibble), the strike and the line
// tension. Any key or click advances; finishing sets 'emberbend-tutorial-done'
// so the lesson shows once per browser. main.js wires it in with two calls.

import { VIEW } from './config.js';

export const TUTORIAL_KEY = 'emberbend-tutorial-done';

const STEPS = [
  { title: 'The Cast', lines: [
    'Pick a mark with 1, 2 or 3, then hold SPACE or the left button',
    'to load the cast meter. Release to send the float flying.',
    'A fuller meter reaches the far water — the wind bends every cast.'] },
  { title: 'Reading the Water', lines: [
    'A swirl (…) is a promise: a fish circles your bait. Wait for it.',
    'A nibble (?) is a lie: small tugs that rarely amount to a take.',
    'Strike only when the float plunges under the gold ! ring.'] },
  { title: 'The Strike', lines: [
    'On the true bite, the ring around the float drains fast.',
    'Press once while it still shows — too slow and it spits the hook.',
    'Strike at a swirl or a nibble and you pull the bait off the spot.'] },
  { title: 'Playing the Fish', lines: [
    'Hold to crank while the line is calm; ease off when it sings.',
    'The tension bar flushes red near its limit: cranking into a run',
    'parts the line. Tire the fish, gather line, land it close.'] },
];

const SERIF = 'Georgia, "Times New Roman", serif';
const PANEL_W = 780;
const PANEL_H = 330;

/** Create the tutorial bound to localStorage (injectable for tests). */
export function createTutorial(storage = window.localStorage) {
  let index = 0;
  let done = false;
  try {
    done = storage.getItem(TUTORIAL_KEY) === '1';
  } catch {
    // Storage off: show the lesson, just never persist it.
  }

  function active() { return !done && index < STEPS.length; }

  /** persist=false leaves the stored flag alone (screenshot staging). */
  function finish(persist) {
    index = STEPS.length;
    done = true;
    if (!persist) return;
    try { storage.setItem(TUTORIAL_KEY, '1'); } catch { /* best effort */ }
  }

  function advance() { if (active()) finish(true); }

  // Any key moves the lesson on. Registered before the game's own key reader
  // (main.js creates the tutorial first) and swallowing the event, so a
  // keystroke that closes a step never leaks through as a menu press.
  window.addEventListener('keydown', (e) => {
    if (!active()) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    e.stopImmediatePropagation();
    advance();
  });

  return {
    active,
    advance,
    skip() { finish(false); },
    /** Paint the current step over the title card. */
    draw(ctx, time) {
      const step = STEPS[index];
      const x = (VIEW.width - PANEL_W) / 2;
      const y = (VIEW.height - PANEL_H) / 2;
      ctx.fillStyle = 'rgba(6, 10, 20, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
      ctx.fillRect(x, y, PANEL_W, PANEL_H);
      ctx.strokeStyle = 'rgba(232, 210, 160, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, PANEL_W - 2, PANEL_H - 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f2e2bd';
      ctx.font = `28px ${SERIF}`;
      ctx.fillText(step.title, VIEW.width / 2, y + 62);
      ctx.font = `13px ${SERIF}`;
      ctx.fillStyle = 'rgba(160, 226, 214, 0.8)';
      ctx.fillText(`Step ${index + 1} of ${STEPS.length}`, VIEW.width / 2, y + 90);
      ctx.font = `16px ${SERIF}`;
      ctx.fillStyle = '#e8e2d2';
      let ly = y + 136;
      for (const line of step.lines) { ctx.fillText(line, VIEW.width / 2, ly); ly += 30; }
      const dotY = y + PANEL_H - 56;
      for (let i = 0; i < STEPS.length; i += 1) {
        ctx.beginPath();
        ctx.arc(VIEW.width / 2 - 30 + i * 20, dotY, i === index ? 5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = i === index ? '#ffe04a' : i < index ? 'rgba(232, 210, 160, 0.7)' : 'rgba(232, 210, 160, 0.3)';
        ctx.fill();
      }
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 3);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = `bold 17px ${SERIF}`;
      ctx.fillText('press any key or click to continue', VIEW.width / 2, y + PANEL_H - 26);
      ctx.globalAlpha = 1;
    },
  };
}
