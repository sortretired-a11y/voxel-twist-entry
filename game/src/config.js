// Every tuning number and colour of Tidehollow in one place: the world's shape, the block table,
// the sea's clock, the climber's body, and the palette the renderer paints from. Cells are tiles;
// time is in seconds.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface in pixels; the canvas is scaled to fit the window. */
export const VIEW = { width: 1280, height: 720 };
/** One cell on screen, in pixels. */
export const TILE = 32;

/** The mesa, in cells: wide enough to get lost in, tall enough to climb. */
export const WORLD = {
  width: 112,
  height: 76,
  /** The mesa's plateau, the spire at its heart, and the sea's first surface row. */
  rimRow: 34,
  spireX: 56,
  spireTop: 21,
  seaRow: 46,
  floorRow: 75,
};

/** How many Tideglass shards a run hides, and what one is worth. */
export const SHARDS = 8;
export const SHARD_SCORE = 100;

/** The tide: a row every `firstRise` seconds, quickening a little with each swell. */
export const TIDE = {
  firstRise: 7,
  quickenPerRise: 0.22,
  fastestRise: 3.4,
  warnAt: 2.6,
};

export const PLAYER = {
  width: 0.72,
  height: 1.62,
  speed: 7.2,
  jump: 13.4,
  gravity: 34,
  swimSpeed: 4.4,
  swimUp: 4.6,
  swimGravity: 8,
  reach: 5.2,
  breath: 9,
  breathRegain: 3.2,
};

/** How long a salt block holds back water before it dissolves. */
export const SALT_HOLD = 2.4;
/** How often loose slate re-checks the cell under it. */
export const RUBBLE_STEP = 0.085;

export const BEST_KEY = 'tidehollow-best';
export const MUTE_KEY = 'tidehollow-muted';

// Cells. Ids below 10 are generated rock; PEAT is only ever a dug-out, placeable block.
export const AIR = 0;
export const MOSS = 1;
export const CHALK = 2;
export const SLATE = 3;
export const SALT = 4;
export const BASALT = 5;
export const SHARD = 6;
export const LAMP = 7;
export const BEDROCK = 8;
export const PEAT = 9;

/** The four blocks the climber can carry, in hotbar order. */
export const HOTBAR = [PEAT, CHALK, BASALT, SALT];
/** What the climber starts with: enough to seal a doorway the moment the sea arrives. */
export const START_CARRIED = { [PEAT]: 10, [CHALK]: 6, [BASALT]: 2, [SALT]: 4 };

/**
 * Every block kind: the name the HUD shows, whether it stops the climber and the sea, how long a
 * swing takes, what digging one leaves in the bag, and whether it slumps when nothing holds it.
 */
export const BLOCKS = [
  { name: 'Air', solid: false, hardness: 0, drop: null },
  { name: 'Mossbed', solid: true, hardness: 0.16, drop: PEAT, cover: true },
  { name: 'Chalk', solid: true, hardness: 0.26, drop: CHALK },
  { name: 'Slate', solid: true, hardness: 0.2, drop: null, loose: true },
  { name: 'Salt', solid: true, hardness: 0.14, drop: SALT, soluble: true },
  { name: 'Basalt', solid: true, hardness: 0.38, drop: BASALT },
  { name: 'Tideglass', solid: true, hardness: 0.1, drop: null, shard: true },
  { name: 'Lamp', solid: false, hardness: 0, drop: null },
  { name: 'Bedrock', solid: true, hardness: Infinity, drop: null },
  { name: 'Peat', solid: true, hardness: 0.16, drop: PEAT },
];

/**
 * The palette: a cold dawn over a warm chalk mesa. Every colour the game draws comes from here,
 * so the look stays deliberate from sky to sea foam to the ember in the Lamp.
 */
export const PALETTE = {
  skyTop: '#160f2e',
  skyMid: '#3b2450',
  skyLow: '#a3586b',
  skyGlow: '#f0a065',
  seaTop: '#2f8f9d',
  seaMid: '#1b6178',
  seaDeep: '#0a2c3f',
  seaFoam: '#d8f5ee',
  seaLight: '#63c9c4',
  chalk: '#e7dcc2',
  chalkDark: '#cfc0a0',
  chalkLine: '#d8c9a7',
  basalt: '#3b4057',
  basaltDark: '#2c3044',
  basaltLine: '#4a506b',
  moss: '#6f8f4a',
  mossDark: '#4c6a35',
  soil: '#4a3a2c',
  salt: '#f1e4ea',
  saltDark: '#d3b8c6',
  saltSpark: '#fff8fb',
  slate: '#5b6576',
  slateDark: '#454e5d',
  peat: '#6d5340',
  peatDark: '#523d2e',
  shard: '#8ff2dc',
  shardDeep: '#2fbfae',
  lamp: '#ffc46b',
  lampDeep: '#e2712c',
  lantern: '#ffd9a0',
  ink: '#0b1020',
  paper: '#f4ecdc',
  danger: '#ff8a6b',
  hud: 'rgba(9, 16, 28, 0.72)',
  hudLine: 'rgba(244, 236, 220, 0.28)',
};
