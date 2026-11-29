// The screenshot scenes behind ?shot=start|play|build|lost. Each one starts from a fresh mesa, then
// sets up the moment with the game's own cells and rules — a sealed shaft under a risen tide, a salt
// wall giving way beside a dry room, a drowned mesa — so every screenshot is a real render of the game.
import { AIR, BASALT, CHALK, PEAT, SALT, SHARD } from './config.js';
import { MODE_LOST, MODE_PLAY, MODE_TITLE } from './game.js';

const MID_X = 640;
const MID_Y = 360;

function carve(world, x0, x1, y0, y1) {
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) if (world.inside(x, y)) world.set(x, y, AIR);
}

function put(world, x, y, id) {
  if (world.inside(x, y)) world.set(x, y, id);
}

/** Move one still-buried shard into view, so a scene shows the glow it is about. */
function placeShard(world, x, y) {
  const shard = world.state.shards[0];
  if (shard === undefined) return;
  put(world, shard.x, shard.y, CHALK);
  shard.x = x;
  shard.y = y;
  put(world, x, y, SHARD);
}

/** The title frame: the mesa half-drowned, the spire and its Lamp still above the water. */
function stageStart(game) {
  game.run.mode = MODE_TITLE;
  game.sea.state.row = 32;
  game.sea.state.rises = 14;
  game.sea.state.timer = 5.4;
  game.sea.flood();
  game.centerOn(56, 30);
  return { best: 0, mouse: { x: MID_X, y: MID_Y, inside: false } };
}

/** Play frame: a sealed shaft under the risen tide, the climber dry in the chamber beneath it. */
function stagePlay(game) {
  const { world, sea, player, run } = game;
  run.mode = MODE_PLAY;
  sea.state.row = 30;
  sea.state.rises = 16;
  sea.state.timer = 2.1;
  sea.flood();

  const top = world.rimAt(61);
  carve(world, 61, 61, top, top + 11);
  carve(world, 58, 66, top + 6, top + 11);
  put(world, 61, top, PEAT); // the plug that keeps the shaft dry
  // A stair the climber built in the chamber.
  for (let i = 0; i < 3; i += 1) put(world, 59 + i, top + 11 - i, i % 2 === 0 ? PEAT : CHALK);
  put(world, 65, top + 7, BASALT);
  placeShard(world, 65, top + 9);
  player.spawn(62, top + 12);
  Object.assign(run, {
    time: 74,
    shards: 3,
    score: 300,
    carried: { [PEAT]: 7, [CHALK]: 4, [BASALT]: 1, [SALT]: 3 },
    slot: 1,
    dug: 46,
    placed: 19,
    message: 'Sealed shaft holds',
    messageTime: 3,
    tideWarning: true,
  });
  game.centerOn(61, top + 4);
  return { best: 1240, mouse: { x: MID_X + 26, y: MID_Y - 40, inside: true } };
}

/** Build frame: the sea fills a chamber, a salt wall trembles, and the dry room behind it holds. */
function stageBuild(game) {
  const { world, sea, player, run } = game;
  run.mode = MODE_PLAY;
  carve(world, 26, 43, 43, 50);
  carve(world, 0, 26, 45, 46);
  // A chalk wall with a salt panel: the salt is already wet and visibly giving way.
  for (let y = 43; y <= 50; y += 1) put(world, 37, y, y >= 46 ? SALT : CHALK);
  // Keep the untouched rock behind the camera's subject: a natural pocket here only distracts.
  carve(world, 44, 53, 51, 57);
  for (let y = 51; y <= 57; y += 1) for (let x = 44; x <= 53; x += 1) put(world, x, y, BASALT);
  // What the climber built in the dry room: a stair and a buttress.
  put(world, 41, 50, PEAT);
  put(world, 42, 49, PEAT);
  put(world, 43, 48, CHALK);
  put(world, 42, 50, BASALT);
  put(world, 40, 50, PEAT);
  sea.state.row = 41;
  sea.state.rises = 17;
  sea.state.timer = 4.4;
  sea.flood();
  for (let y = 46; y <= 50; y += 1) world.state.saltTimers.set(y * world.width + 37, 1.7);
  placeShard(world, 34, 50);
  player.spawn(39, 51);
  Object.assign(run, {
    time: 118,
    shards: 5,
    score: 500,
    carried: { [PEAT]: 3, [CHALK]: 6, [BASALT]: 2, [SALT]: 0 },
    slot: 1,
    dug: 88,
    placed: 37,
    breath: 5.4,
    message: 'Salt gives way — use chalk',
    messageTime: 4,
  });
  game.centerOn(36, 45);
  return { best: 1240, mouse: { x: MID_X - 60, y: MID_Y + 40, inside: true } };
}

/** Lost frame: the tide has taken the climber, the mesa drowned up to the Lamp's stair. */
function stageLost(game) {
  const { sea, player, run } = game;
  sea.state.row = 27;
  sea.state.rises = 19;
  sea.state.timer = 2;
  sea.flood();
  player.spawn(54, 28);
  player.body.submerged = true;
  Object.assign(run, {
    mode: MODE_LOST,
    died: 'The tide took you',
    time: 96,
    shards: 5,
    score: 500,
    carried: { [PEAT]: 2, [CHALK]: 1, [BASALT]: 0, [SALT]: 0 },
    dug: 63,
    placed: 24,
    breath: 0,
    message: 'The tide took you',
  });
  game.centerOn(56, 27);
  return { best: 1240, mouse: { x: MID_X, y: MID_Y, inside: false } };
}

/** Stage `name` (start, play, build, end/lost; anything else is start); returns best score and aim. */
export function stageShot(name, game) {
  game.reset();
  if (name === 'play') return stagePlay(game);
  if (name === 'build') return stageBuild(game);
  if (name === 'lost' || name === 'end') return stageLost(game);
  return stageStart(game);
}
