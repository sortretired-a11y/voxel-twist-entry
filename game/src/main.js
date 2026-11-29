// Boot and the one loop. Input is read each frame, the game advances in fixed 1/60 s steps, and the
// renderer paints what is there; game events are turned into particles and sounds here. Title, play,
// paused, won and lost screens. ?seed=N fixes the mesa, ?shot=start|play|build|lost stages a
// screenshot scene, paints it twice and sets window.__shotReady.
import { BEST_KEY, HOTBAR, MUTE_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createEffects } from './effects.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
window.__tidehollow = game; // handy for the maker's own play-testing and screenshot staging
const renderer = createRenderer(canvas);
const effects = createEffects();
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off; the best then lasts this visit only.
  }
}

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

sound.setMuted(readMuted());

/** Turn one game event into particles and its sound. */
function react(event) {
  switch (event.type) {
    case 'dig':
      effects.burst('dig', event.x, event.y, event);
      sound.play('dig', event);
      break;
    case 'place':
      effects.burst('place', event.x, event.y, event);
      sound.play('place');
      break;
    case 'shard':
      effects.burst('shard', event.x, event.y);
      sound.play('shard');
      break;
    case 'salt-gone':
      effects.burst('salt-gone', event.x, event.y);
      sound.play('salt');
      break;
    case 'splash':
      effects.burst('splash', event.x, event.y);
      sound.play('splash');
      break;
    case 'bubbles':
      effects.burst('bubbles', event.x, event.y);
      break;
    case 'tide-warn':
      sound.play('warn');
      break;
    case 'tide-rise':
      effects.burst('tide-rise', 0, event.row);
      game.camera.flash = 0.5;
      game.camera.flashColor = '#7fe3dc';
      sound.play('rise');
      break;
    case 'lamp-lit':
      effects.burst('win', event.x + 0.5, event.y + 0.5);
      sound.play('lamp');
      break;
    case 'win':
      effects.burst('win', game.lamp.x + 0.5, game.lamp.y + 0.5);
      sound.play('win');
      break;
    case 'lose':
      sound.play('lose');
      break;
    default:
      break;
  }
}

function runShot(name) {
  const staged = stageShot(name, game, seed);
  let painted = 0;
  function paint() {
    renderer.draw(game, staged.mouse, performance.now() / 1000, staged.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let bubbleClock = 0;

  const unlock = () => {
    sound.unlock();
    sound.setMuted(readMuted());
  };
  window.addEventListener('keydown', unlock, { once: true });
  window.addEventListener('pointerdown', unlock, { once: true });

  function finishRun(previousMode) {
    if (previousMode === game.run.mode) return;
    if ((game.run.mode === MODE_WON || game.run.mode === MODE_LOST) && game.run.score > best) {
      best = game.run.score;
      writeBest(best);
    }
  }

  function stepOnce(actions, slot, cycle) {
    const { run } = game;
    if (actions & ACTION_MUTE) {
      const next = !sound.isMuted();
      sound.setMuted(next);
      try {
        window.localStorage.setItem(MUTE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
    }
    if (actions & ACTION_RESTART) {
      game.reset();
      input.clearClicks();
      sound.play('ui');
      return;
    }
    if (actions & ACTION_CONFIRM && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      game.reset();
      input.clearClicks();
      sound.play('ui');
      return;
    }
    if (actions & ACTION_PAUSE && run.mode === MODE_PLAY) {
      run.mode = MODE_PAUSED;
      input.release();
      return;
    }
    if (actions & ACTION_PAUSE && run.mode === MODE_PAUSED) {
      run.mode = MODE_PLAY;
      return;
    }
    if (slot >= 0) run.slot = Math.min(HOTBAR.length - 1, slot);
    if (cycle !== 0) run.slot = (run.slot + cycle + HOTBAR.length * 4) % HOTBAR.length;
    if (run.mode !== MODE_PLAY) return;
    const before = run.mode;
    game.step(STEP, {
      move: input.move(),
      jump: input.jump(),
      slot: -1,
      dig: input.digging(),
      place: input.placing(),
      mouse: input.mouse,
    });
    finishRun(before);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += frameDt;
    last = now;
    const actions = input.takeActions();
    const slot = input.takeSlot();
    const cycle = input.takeCycle();
    let steps = 0;
    while (accumulator >= STEP) {
      stepOnce(steps === 0 ? actions : 0, steps === 0 ? slot : -1, steps === 0 ? cycle : 0);
      accumulator -= STEP;
      steps += 1;
      if (steps > 5) {
        accumulator = 0;
        break;
      }
    }
    if (steps === 0) stepOnce(actions, slot, cycle);
    for (const event of game.events) react(event);
    game.events.length = 0;
    effects.update(Math.max(0.001, frameDt));
    bubbleClock += STEP;
    if (game.player.body.submerged && bubbleClock > 0.42) {
      bubbleClock = 0;
      sound.play('bubble');
    }
    sound.setSurf(game.run.mode === MODE_PLAY ? 0.045 : 0.07);
    renderer.draw(game, input.mouse, now / 1000, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) {
      game.run.mode = MODE_PAUSED;
      input.release();
    }
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
