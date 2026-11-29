// The climber's body: a tile-collision box that walks, jumps and swims through the cell grid, steps
// up one-block ledges without a jump, keeps a breath meter under water, and answers which cell the
// mouse is within reach of. Tuned for an instant answer: a 0.1 s coyote window, a jump buffer, and a
// snappy acceleration.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, walk: 0, submerged: false, coyote: 0, buffer: 0 };

  function spawn(x, y) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = y - PLAYER.height;
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
    body.walk = 0;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-6);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-6);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  /** Whether a cell overlaps the body's box (so a block may not be placed inside it). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x + 0.02 && cx < body.x + PLAYER.width - 0.02 && cy + 1 > body.y + 0.02 && cy < body.y + PLAYER.height - 0.02;
  }

  /**
   * One step. `move` is -1, 0 or 1; `jump` is held; `sea` answers where the water is. Returns
   * { drowned } when the breath runs out.
   */
  function update(dt, move, jump, sea) {
    const headY = body.y + 0.35;
    body.submerged = sea.at(body.x + PLAYER.width / 2, headY);
    const waist = sea.at(body.x + PLAYER.width / 2, body.y + PLAYER.height - 0.25);
    const swimming = body.submerged || waist;

    const speed = swimming ? PLAYER.swimSpeed : PLAYER.speed;
    const target = move * speed;
    const grip = swimming ? 8 : body.onGround ? 26 : 14;
    body.vx += (target - body.vx) * Math.min(1, grip * dt);
    if (move !== 0) body.facing = move;
    body.coyote = body.onGround ? 0.1 : Math.max(0, body.coyote - dt);
    body.buffer = jump ? 0.12 : Math.max(0, body.buffer - dt);

    if (swimming) {
      if (jump) body.vy = -PLAYER.swimUp;
      else body.vy += PLAYER.swimGravity * dt;
      body.vy = Math.min(body.vy, 3.4);
    } else {
      if (body.buffer > 0 && body.coyote > 0) {
        body.vy = -PLAYER.jump;
        body.buffer = 0;
        body.coyote = 0;
      }
      body.vy = Math.min(body.vy + PLAYER.gravity * dt, 26);
    }

    // Horizontal move, with one automatic step up a single block so stairs are walkable.
    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else if (body.onGround && !blocked(nx, body.y - 1) && !blocked(body.x, body.y - 1)) {
      body.y -= 1;
      body.x = nx;
    } else body.vx = 0;

    // Vertical move.
    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else {
      if (body.vy > 0) {
        body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
        body.onGround = true;
      } else {
        body.y = Math.ceil(ny);
      }
      body.vy = 0;
    }
    if (blocked(body.x, body.y)) body.y -= 1; // a block fell onto the climber: slip up out of it

    body.walk += Math.abs(body.vx) * dt * (body.onGround ? 1.6 : 0.4);
    return { drowned: body.submerged };
  }

  /** Whether a cell is within the climber's reach. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  return { body, spawn, update, overlaps, reaches, headY: () => body.y + 0.35 };
}
