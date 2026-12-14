// Input: keyboard and mouse, translated into a small set of intents the world reads.
// The module tracks held states (reeling / charging), pressed edges (strike, menus)
// and the mouse position (aiming the cast). Nothing here knows about fish or rules.

export const KEY_SPOT_1 = 'spot1';
export const KEY_SPOT_2 = 'spot2';
export const KEY_SPOT_3 = 'spot3';
export const KEY_END_DAY = 'endDay';
export const KEY_LOG = 'log';
export const KEY_CONFIRM = 'confirm';
export const KEY_NEXT = 'next';
export const KEY_PREV = 'prev';
export const KEY_TITLE = 'title';

/** Create the input reader bound to a canvas. Call poll() once per frame. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, wasDown: false };

  function codeToIntent(e) {
    switch (e.code) {
      case 'Digit1': return KEY_SPOT_1;
      case 'Digit2': return KEY_SPOT_2;
      case 'Digit3': return KEY_SPOT_3;
      case 'KeyE': return KEY_END_DAY;
      case 'KeyL': return KEY_LOG;
      case 'KeyR': return KEY_TITLE;
      case 'Space': return KEY_CONFIRM;
      case 'Enter': return KEY_CONFIRM;
      case 'ArrowRight': case 'KeyD': case 'ArrowDown': case 'KeyS': return KEY_NEXT;
      case 'ArrowLeft': case 'KeyA': case 'ArrowUp': case 'KeyW': return KEY_PREV;
      default: return null;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) {
      const intent = codeToIntent(e);
      if (intent) pressed.add(intent);
      held.add(intent ?? e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    held.delete(codeToIntent(e) ?? e.code);
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouse.down = true;
    e.preventDefault();
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** Aim position in canvas coordinates. */
    aim() { return { x: mouse.x, y: mouse.y }; },
    /** True on the frame the left button went down. */
    mousePressed() { return mouse.down && !mouse.wasDown; },
    /** True on the frame the left button came up. */
    mouseReleased() { return !mouse.down && mouse.wasDown; },
    /** True while the player cranks the reel (hold left button or space). */
    reeling() { return mouse.down || held.has(KEY_CONFIRM); },
    /** True on the frame a control was first pressed this frame. */
    tapped(intent) { return pressed.has(intent); },
    /** Ends a frame: edges clear here. */
    endFrame() {
      pressed.clear();
      mouse.wasDown = mouse.down;
    },
    /** Swallow all pending edges (used by screenshot staging). */
    clear() {
      pressed.clear();
      held.clear();
      mouse.down = false;
      mouse.wasDown = false;
    },
  };
}
