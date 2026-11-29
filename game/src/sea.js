// The tide. The sea is one water level over the world and a flood fill through every open cell it
// can reach from the open edges: a tunnel the climber digs into the sea fills, and a chamber sealed
// with solid blocks stays dry. The level climbs a row every swell, a little faster each time.
import { TIDE, WORLD } from './config.js';

export function createSea(world) {
  const w = world.width;
  const h = world.height;
  const wet = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  const state = {
    row: WORLD.seaRow,
    rises: 0,
    timer: TIDE.firstRise,
    warned: false,
    version: -1,
    cells: 0,
  };

  /** Water fills open cells at or below the sea line that connect to the open water at the edges. */
  function flood() {
    wet.fill(0);
    let head = 0;
    const minY = Math.max(0, Math.ceil(state.row));
    for (let y = minY; y < h; y += 1) {
      for (const x of [0, w - 1]) {
        if (!world.solid(x, y) && wet[y * w + x] === 0) {
          wet[y * w + x] = 1;
          stack[head++] = y * w + x;
        }
      }
    }
    while (head > 0) {
      const i = stack[--head];
      const x = i % w;
      const y = (i - x) / w;
      if (x > 0 && y >= minY && wet[i - 1] === 0 && !world.solid(x - 1, y)) {
        wet[i - 1] = 1;
        stack[head++] = i - 1;
      }
      if (x < w - 1 && y >= minY && wet[i + 1] === 0 && !world.solid(x + 1, y)) {
        wet[i + 1] = 1;
        stack[head++] = i + 1;
      }
      if (y > minY && wet[i - w] === 0 && !world.solid(x, y - 1)) {
        wet[i - w] = 1;
        stack[head++] = i - w;
      }
      if (y < h - 1 && wet[i + w] === 0 && !world.solid(x, y + 1)) {
        wet[i + w] = 1;
        stack[head++] = i + w;
      }
    }
    state.cells = wet.reduce((total, cell) => total + cell, 0);
    state.version = world.version();
  }

  const at = (x, y) => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return false;
    return wet[cy * w + cx] === 1;
  };

  const mask = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? wet[y * w + x] : 0);

  function period() {
    return Math.max(TIDE.fastestRise, TIDE.firstRise - state.rises * TIDE.quickenPerRise);
  }

  /** Seconds until the next swell. */
  const countdown = () => state.timer;

  /** Advance the sea's clock; returns "warn", "rise" or null, and refills the water mask as needed. */
  function update(dt) {
    state.timer -= dt;
    if (!state.warned && state.timer <= TIDE.warnAt) {
      state.warned = true;
      return 'warn';
    }
    if (state.timer <= 0) {
      state.row = Math.max(0, state.row - 1);
      state.rises += 1;
      state.warned = false;
      state.timer = period();
      flood();
      return 'rise';
    }
    if (state.version !== world.version()) flood();
    return null;
  }

  function reset() {
    state.row = WORLD.seaRow;
    state.rises = 0;
    state.timer = TIDE.firstRise;
    state.warned = false;
    flood();
  }

  reset();
  return {
    state,
    at,
    mask,
    update,
    reset,
    flood,
    countdown,
    period,
    get row() {
      return state.row;
    },
    get rises() {
      return state.rises;
    },
    get timer() {
      return state.timer;
    },
  };
}
