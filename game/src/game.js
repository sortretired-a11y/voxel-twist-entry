// A run's rules: the mesa, the sea and the climber; the shards dug out, the blocks carried, the
// score, the tide's clock, and how a run ends (drowned, the Lamp lost to the sea, or the Lamp alight
// with the climber beside it). One step advances the tide, the rubble, the salt, the body, and the
// dig or place the mouse asked for.
import {
  AIR,
  BLOCKS,
  HOTBAR,
  SALT_HOLD,
  LAMP,
  PALETTE,
  PLAYER,
  SHARD,
  SHARD_SCORE,
  SHARDS,
  START_CARRIED,
  STEP,
  TILE,
  VIEW,
  WORLD,
} from './config.js';
import { createWorld } from './world.js';
import { createSea } from './sea.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(random) {
  const world = createWorld(random);
  const sea = createSea(world);
  const player = createPlayer(world);
  const camera = { x: 0, y: 0, shake: 0, flash: 0, flashColor: PALETTE.seaFoam };
  const events = [];
  const run = {
    mode: MODE_TITLE,
    time: 0,
    shards: 0,
    carried: { ...START_CARRIED },
    slot: 0,
    dug: 0,
    placed: 0,
    score: 0,
    bonus: 0,
    breath: PLAYER.breath,
    lampLit: false,
    lampLost: false,
    message: '',
    messageTime: 0,
    tideWarning: false,
    died: '',
    digCooldown: 0,
    placeCooldown: 0,
    wasWet: false,
  };
  const lamp = { x: WORLD.spireX + 2, y: 0 };
  let nearest = null;

  function emit(type, detail = {}) {
    events.push({ type, ...detail });
  }

  function say(text, seconds = 2.4) {
    run.message = text;
    run.messageTime = seconds;
  }

  function findLamp() {
    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        if (world.get(x, y) === LAMP) {
          lamp.x = x;
          lamp.y = y;
          return;
        }
      }
    }
  }

  function reset() {
    world.generate();
    sea.reset();
    findLamp();
    player.spawn(WORLD.spireX, world.rimAt(WORLD.spireX));
    Object.assign(run, {
      mode: MODE_PLAY,
      time: 0,
      shards: 0,
      carried: { ...START_CARRIED },
      slot: 0,
      dug: 0,
      placed: 0,
      score: 0,
      bonus: 0,
      breath: PLAYER.breath,
      lampLit: false,
      lampLost: false,
      message: '',
      messageTime: 0,
      tideWarning: false,
      died: '',
      digCooldown: 0,
      placeCooldown: 0,
      wasWet: false,
    });
    player.body.facing = 1;
    centerOn(player.body.x + PLAYER.width / 2, player.body.y + PLAYER.height / 2);
    nearest = null;
  }

  /** Keep the camera on the climber, with a little look-ahead in the direction they face. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + PLAYER.width / 2) * TILE - VIEW.width / 2 + b.facing * 90;
    const ty = (b.y + PLAYER.height * 0.55) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  function centerOn(cx, cy) {
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, (cx + 0.5) * TILE - VIEW.width / 2));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, (cy + 0.5) * TILE - VIEW.height / 2));
  }

  /** The cell under a canvas point. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  /** Whether a block may be set here: inside reach, out of the body, and touching rock or the climber. */
  function canPlace(cx, cy) {
    if (!world.inside(cx, cy) || world.get(cx, cy) !== AIR) return false;
    if (!player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    const b = player.body;
    if (world.solid(cx - 1, cy) || world.solid(cx + 1, cy) || world.solid(cx, cy - 1) || world.solid(cx, cy + 1)) return true;
    const feet = b.y + PLAYER.height;
    return Math.abs(cy + 1 - feet) < 0.4 && cx + 1 > b.x && cx < b.x + PLAYER.width;
  }

  /** Mine the cell; returns true when something was cleared. */
  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    const id = world.get(cx, cy);
    if (id === AIR || id === LAMP) return false;
    const block = BLOCKS[id];
    const result = world.dig(cx, cy);
    if (result === null) return false;
    run.dug += 1;
    switch (result.id) {
      case SHARD: {
        run.shards += 1;
        run.score = run.shards * SHARD_SCORE;
        emit('shard', { x: cx, y: cy });
        if (run.shards >= SHARDS) {
          run.lampLit = true;
          emit('lamp-lit', { x: lamp.x, y: lamp.y });
          say('The Lamp wakes — climb back to the spire!', 4);
        } else say(`Tideglass ${run.shards} / ${SHARDS}`, 1.6);
        break;
      }
      default:
        if (result.drop !== null) {
          run.carried[result.drop] = (run.carried[result.drop] ?? 0) + 1;
          emit('dig', { x: cx, y: cy, id: result.id, gained: result.drop });
        } else emit('dig', { x: cx, y: cy, id: result.id, gained: null });
    }
    return true;
  }

  /** Set the selected block; returns true when a block was placed. */
  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if ((run.carried[id] ?? 0) <= 0) return false;
    if (!canPlace(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    emit('place', { x: cx, y: cy, id });
    return true;
  }

  function lose(reason) {
    run.mode = MODE_LOST;
    run.died = reason;
    run.score = run.shards * SHARD_SCORE;
    say(reason, 5);
    emit('lose', { reason });
  }

  function win() {
    run.mode = MODE_WON;
    run.bonus = 500 + Math.max(0, Math.round((240 - run.time) * 2));
    run.score = run.shards * SHARD_SCORE + run.bonus;
    emit('win');
  }

  /** Distance and direction of the closest Tideglass still in the rock. */
  function nearestShard() {
    if (world.state.shards.length === 0) return null;
    const px = player.body.x + PLAYER.width / 2;
    const py = player.body.y + PLAYER.height / 2;
    let best = null;
    for (const shard of world.state.shards) {
      const d = Math.hypot(shard.x + 0.5 - px, shard.y + 0.5 - py);
      if (best === null || d < best.dist) best = { x: shard.x, y: shard.y, dist: d, dx: shard.x + 0.5 - px, dy: shard.y + 0.5 - py };
    }
    return best;
  }

  /** One step of play. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.digCooldown = Math.max(0, run.digCooldown - dt);
    run.placeCooldown = Math.max(0, run.placeCooldown - dt);
    if (run.messageTime > 0) {
      run.messageTime -= dt;
      if (run.messageTime <= 0) run.message = '';
    }

    const tide = sea.update(dt);
    if (tide === 'warn') {
      run.tideWarning = true;
      emit('tide-warn');
    } else if (tide === 'rise') {
      run.tideWarning = false;
      camera.shake = Math.max(camera.shake, 5);
      emit('tide-rise', { row: sea.row });
    }

    const rubble = world.updateRubble(dt);
    if (rubble > 0) emit('rubble', { count: rubble });
    const dissolved = world.updateSalt(dt, (x, y) => sea.at(x, y));
    for (const cell of dissolved) emit('salt-gone', cell);

    if (controls.slot >= 0) run.slot = Math.min(HOTBAR.length - 1, Math.max(0, controls.slot));

    player.update(dt, controls.move, controls.jump, sea);
    const b = player.body;
    const wet = sea.at(b.x + PLAYER.width / 2, b.y + PLAYER.height - 0.15);
    if (wet && !run.wasWet) emit('splash', { x: b.x + PLAYER.width / 2, y: b.y + PLAYER.height, big: false });
    run.wasWet = wet;

    if (b.submerged) run.breath = Math.max(0, run.breath - dt);
    else run.breath = Math.min(PLAYER.breath, run.breath + dt * PLAYER.breathRegain);
    if (b.submerged && run.breath < PLAYER.breath * 0.45) emit('bubbles', { x: b.x + PLAYER.width / 2, y: b.y + 0.4, rate: dt });
    if (run.breath <= 0) {
      lose('The tide took you');
      follow(0.2);
      return;
    }

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig && run.digCooldown <= 0) {
      const id = world.get(cell.x, cell.y);
      if (digAt(cell.x, cell.y)) run.digCooldown = Math.max(0.12, BLOCKS[id].hardness);
      else run.digCooldown = 0.1;
    }
    if (controls.place && run.placeCooldown <= 0) {
      if (placeAt(cell.x, cell.y)) run.placeCooldown = 0.11;
      else run.placeCooldown = 0.09;
    }

    if (sea.at(lamp.x + 0.5, lamp.y + 0.5)) {
      if (!run.lampLost) {
        run.lampLost = true;
        lose('The sea swallowed the Lamp');
        follow(0.2);
        return;
      }
    }
    if (run.lampLit) {
      const dx = b.x + PLAYER.width / 2 - (lamp.x + 0.5);
      const dy = b.y + PLAYER.height / 2 - (lamp.y + 0.5);
      if (Math.hypot(dx, dy) < 1.6) {
        win();
        follow(0.2);
        return;
      }
    }

    camera.shake *= Math.max(0, 1 - dt * 6);
    camera.flash *= Math.max(0, 1 - dt * 3);
    follow(0.16);
    nearest = null;
  }

  reset();
  run.mode = MODE_TITLE; // the mesa is ready behind the title card; play begins on the first press
  return {
    world,
    sea,
    player,
    camera,
    run,
    lamp,
    events,
    reset,
    step,
    follow,
    centerOn,
    cellAt,
    canPlace,
    digAt,
    placeAt,
    nearestShard: () => {
      if (nearest === null) nearest = nearestShard();
      return nearest;
    },
    blockName: (id) => BLOCKS[id].name,
  };
}
