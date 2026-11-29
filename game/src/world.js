// The mesa's cell grid: it generates from a seed as a chalk plateau around a stepped spire, with
// basalt below, salt veins, loose slate, natural caves and two flooded sea caves that let the tide
// reach in from the sides. It reads and writes cells, digs and places, drops slate nothing holds up,
// and dissolves salt that the water reaches.
import {
  AIR,
  BASALT,
  BEDROCK,
  BLOCKS,
  CHALK,
  LAMP,
  MOSS,
  RUBBLE_STEP,
  SALT,
  SALT_HOLD,
  SHARD,
  SLATE,
  WORLD,
} from './config.js';

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = {
    cells,
    rim: new Int16Array(w),
    shards: [],
    saltTimers: new Map(),
    fallClock: 0,
    saltClock: 0,
    version: 0,
  };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : BEDROCK);
  const solid = (x, y) => BLOCKS[get(x, y)].solid;

  function set(x, y, id) {
    if (!inside(x, y)) return;
    cells[index(x, y)] = id;
    state.version += 1;
    if (id !== SALT) state.saltTimers.delete(index(x, y));
  }

  /** The plateau's rim row at column x, the spire rising from it. */
  function rimAt(x) {
    const dx = Math.abs(x - WORLD.spireX);
    if (dx <= 5) return WORLD.spireTop + Math.round(Math.max(0, dx - 2) * 2.6);
    if (x < 12) return Math.min(60, WORLD.rimRow + (12 - x) * 2);
    if (x > 99) return Math.min(60, WORLD.rimRow + (x - 99) * 2);
    const wave = Math.sin(x * 0.16) * 1.6 + Math.sin(x * 0.061 + 1.7) * 1.2;
    return Math.round(WORLD.rimRow + wave);
  }

  function carveCave(cx, cy, rx, ry) {
    for (let y = cy - ry; y <= cy + ry; y += 1) {
      for (let x = cx - rx; x <= cx + rx; x += 1) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d > 1 || !inside(x, y)) continue;
        if (y >= h - 2) continue;
        if (Math.abs(x - WORLD.spireX) <= 6 && y < 33) continue; // the spire stays whole
        cells[index(x, y)] = AIR;
      }
    }
  }

  function carveTunnel(x0, x1, row, height) {
    for (let x = x0; x <= x1; x += 1) for (let y = row; y < row + height; y += 1) if (inside(x, y) && y < h - 2) cells[index(x, y)] = AIR;
  }

  function carveChimney(x, row, top) {
    for (let y = top; y <= row; y += 1) for (let dx = 0; dx < 2; dx += 1) if (inside(x + dx, y)) cells[index(x + dx, y)] = AIR;
  }

  function generate() {
    cells.fill(AIR);
    state.shards.length = 0;
    state.saltTimers.clear();
    state.fallClock = 0;
    state.saltClock = 0;
    state.version += 1;

    for (let x = 0; x < w; x += 1) {
      const top = rimAt(x);
      state.rim[x] = top;
      for (let y = top; y < h; y += 1) {
        const depth = y - top;
        let id;
        if (y >= h - 1) id = BEDROCK;
        else if (depth === 0) id = MOSS;
        else if (depth <= 8) id = CHALK;
        else id = BASALT;
        cells[index(x, y)] = id;
      }
    }

    // Salt veins: short random walks through the chalk and basalt.
    for (let vein = 0; vein < 12; vein += 1) {
      let x = 16 + Math.floor(random() * (w - 34));
      let y = rimAt(x) + 3 + Math.floor(random() * 18);
      const length = 4 + Math.floor(random() * 9);
      for (let step = 0; step < length; step += 1) {
        if (inside(x, y) && !BLOCKS[get(x, y)].loose && get(x, y) !== BEDROCK && y < h - 3) {
          cells[index(x, y)] = SALT;
        }
        x += Math.floor(random() * 3) - 1;
        y += Math.floor(random() * 3) - 1;
      }
    }

    // Loose slate: a pocket slumps when its floor is dug away.
    for (let pocket = 0; pocket < 16; pocket += 1) {
      const cx = 14 + Math.floor(random() * (w - 30));
      const cy = rimAt(cx) + 3 + Math.floor(random() * 14);
      for (let i = 0; i < 4; i += 1) {
        const x = cx + Math.floor(random() * 3);
        const y = cy + Math.floor(random() * 2);
        if (inside(x, y) && y < h - 2 && get(x, y) !== BEDROCK && y > rimAt(cx)) cells[index(x, y)] = SLATE;
      }
    }

    // Natural caves, hollows the climber can wander into (and the sea can find).
    for (let cave = 0; cave < 7; cave += 1) {
      const cx = 16 + Math.floor(random() * (w - 34));
      const cy = rimAt(cx) + 7 + Math.floor(random() * 13);
      carveCave(cx, cy, 3 + Math.floor(random() * 2), 2 + Math.floor(random() * 2));
    }

    // Two sea caves: open to the water at the edges, with chimneys that the tide climbs first.
    carveTunnel(0, 26, 45, 2);
    carveTunnel(85, w - 1, 45, 2);
    carveChimney(24, 46, 38);
    carveChimney(86, 46, 39);

    // The Tideglass, buried at working depth and spread across the mesa. A shard always sits in
    // rock with rock above and below it, so it reads as embedded, and eight are always placed.
    const lanes = [0.15, 0.26, 0.35, 0.43, 0.58, 0.66, 0.78, 0.9];
    const placeShardAt = (x, y) => {
      cells[index(x, y)] = SHARD;
      state.shards.push({ x, y });
    };
    for (let i = 0; i < lanes.length; i += 1) {
      const baseX = Math.max(15, Math.min(w - 16, Math.round(lanes[i] * w + (random() - 0.5) * 6)));
      const wanted = rimAt(baseX) + 4 + Math.floor(random() * 7) + (i % 3 === 0 ? 4 : 0);
      let spot = null;
      for (let spread = 0; spread < 9 && spot === null; spread += 1) {
        for (const x of spread === 0 ? [baseX] : [baseX + spread, baseX - spread]) {
          if (x < 15 || x > w - 16) continue;
          const from = Math.max(rimAt(x) + 2, Math.min(wanted, WORLD.seaRow + 2));
          for (let y = from; y < h - 2 && y <= WORLD.seaRow + 2; y += 1) {
            const id = get(x, y);
            if (!BLOCKS[id].solid || id === BEDROCK || id === LAMP || id === SHARD) continue;
            if (!solid(x, y - 1) || !solid(x, y + 1)) continue;
            spot = { x, y };
            break;
          }
          if (spot !== null) break;
        }
      }
      if (spot === null) {
        // A cave-mazed column: fall back to the first embedded rock right of the spire.
        for (let x = WORLD.spireX + 7; x < w - 16 && spot === null; x += 1) {
          for (let y = rimAt(x) + 3; y < h - 2 && y <= WORLD.seaRow + 2; y += 1) {
            if (!BLOCKS[get(x, y)].solid || get(x, y) === BEDROCK) continue;
            if (!solid(x, y - 1) || !solid(x, y + 1)) continue;
            spot = { x, y };
            break;
          }
        }
      }
      if (spot === null) continue;
      placeShardAt(spot.x, spot.y);
    }

    // The Lamp waits on the spire's cap, beside the climber's start.
    const lampX = WORLD.spireX + 2;
    cells[index(lampX, rimAt(lampX) - 1)] = LAMP;
    state.version += 1;
  }

  /** Dig a cell. Returns the block id cleared and what the bag gains, or null when nothing gave. */
  function dig(x, y) {
    if (!inside(x, y) || get(x, y) === AIR) return null;
    const id = get(x, y);
    const block = BLOCKS[id];
    if (block.hardness === Infinity) return null;
    set(x, y, AIR);
    if (block.shard) {
      const at = state.shards.findIndex((s) => s.x === x && s.y === y);
      if (at >= 0) state.shards.splice(at, 1);
    }
    return { id, drop: block.drop };
  }

  /** Place a carried block; the cell must be empty (a flooded cell counts as empty). */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  /** Loose slate drops one cell whenever nothing holds it. */
  function updateRubble(dt) {
    state.fallClock += dt;
    if (state.fallClock < RUBBLE_STEP) return 0;
    state.fallClock -= RUBBLE_STEP;
    let fell = 0;
    for (let y = h - 2; y >= 0; y -= 1) {
      for (let x = 0; x < w; x += 1) {
        const i = index(x, y);
        if (cells[i] !== SLATE) continue;
        const below = cells[i + w];
        if (below === AIR) {
          cells[i] = AIR;
          cells[i + w] = SLATE;
          fell += 1;
        }
      }
    }
    if (fell > 0) state.version += 1;
    return fell;
  }

  /**
   * Salt gives way once water has touched it for SALT_HOLD seconds. `wetAt` answers whether a cell
   * holds water. Returns the cells that just dissolved.
   */
  function updateSalt(dt, wetAt) {
    state.saltClock += dt;
    if (state.saltClock < 0.1) return [];
    const elapsed = state.saltClock;
    state.saltClock = 0;
    const gone = [];
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const i = index(x, y);
        if (cells[i] !== SALT) continue;
        const wet =
          wetAt(x - 1, y) || wetAt(x + 1, y) || wetAt(x, y - 1) || wetAt(x, y + 1);
        if (!wet) {
          state.saltTimers.delete(i);
          continue;
        }
        const held = (state.saltTimers.get(i) ?? 0) + elapsed;
        if (held >= SALT_HOLD) {
          cells[i] = AIR;
          state.saltTimers.delete(i);
          gone.push({ x, y });
        } else state.saltTimers.set(i, held);
      }
    }
    if (gone.length > 0) state.version += 1;
    return gone;
  }

  /** How far along a salt cell is toward dissolving, 0..1, for the renderer's tremble. */
  function saltWear(x, y) {
    return Math.min(1, (state.saltTimers.get(index(x, y)) ?? 0) / SALT_HOLD);
  }

  /** The first solid cell in column x, or the floor row. */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (BLOCKS[cells[index(x, y)]].solid) return y;
    return h - 1;
  }

  generate();
  return {
    state,
    width: w,
    height: h,
    inside,
    get,
    set,
    solid,
    dig,
    place,
    rimAt,
    topAt,
    updateRubble,
    updateSalt,
    saltWear,
    generate,
    version: () => state.version,
  };
}
