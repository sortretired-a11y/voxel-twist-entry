// Keyboard and mouse. Held keys walk, jump and swim; the mouse aims at a cell; left held mines and
// right held places; 1 to 4 and the wheel pick a block; one-shot presses (confirm, pause, restart,
// mute) are queued as bit flags the loop takes once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false, place: false, inside: true };
  let actions = 0;
  let slot = -1;
  let cycle = 0;

  function toCanvas(event) {
    const box = canvas.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
    mouse.inside = true;
  }

  window.addEventListener('keydown', (event) => {
    if (!event.repeat) {
      if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
      if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
      if (event.code === 'KeyR') actions |= ACTION_RESTART;
      if (event.code === 'KeyM') actions |= ACTION_MUTE;
      if (event.code === 'KeyQ') cycle = 1;
    }
    if (/^Digit[1-4]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (/^(Arrow|Space)/.test(event.code) || event.code === 'Tab') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.dig = false;
    mouse.place = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', toCanvas);
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    toCanvas(event);
    canvas.focus();
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.dig = false;
    if (event.button === 2) mouse.place = false;
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      cycle += event.deltaY > 0 ? 1 : -1;
    },
    { passive: false },
  );

  return {
    mouse,
    /** -1, 0 or 1: held walk direction. */
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    digging: () => mouse.dig,
    placing: () => mouse.place,
    /** The slot a number key asked for since the last step, or -1. */
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    /** Wheel notches since the last step, for stepping the hotbar. */
    takeCycle() {
      const taken = cycle;
      cycle = 0;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    clearClicks() {
      mouse.dig = false;
      mouse.place = false;
    },
    release() {
      held.clear();
      mouse.dig = false;
      mouse.place = false;
    },
  };
}
