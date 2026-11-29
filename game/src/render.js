// All of Tidehollow's drawing: the dawn sky, the chalk-and-basalt mesa with its own textures, the
// sea's surface and the water behind it, the glowing Tideglass, the Lamp, the climber, the HUD (goal,
// score, tide clock, breath, hotbar, shard compass), and the title, pause, win and lost cards.
// The palette in config.js is the only source of colour, so the look holds together.
import { AIR, BLOCKS, HOTBAR, PALETTE, PLAYER, SHARD_SCORE, SHARDS, TILE, VIEW, WORLD } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { cellNoise } from './random.js';

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d', { alpha: false });
  const sky = g.createLinearGradient(0, 0, 0, VIEW.height * 1.1);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.5, PALETTE.skyMid);
  sky.addColorStop(0.86, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.skyGlow);
  const stars = Array.from({ length: 70 }, (_, i) => ({
    x: cellNoise(i, 3) * VIEW.width,
    y: cellNoise(i, 9) * VIEW.height * 0.5,
    size: 0.7 + cellNoise(i, 17) * 1.6,
    phase: cellNoise(i, 23) * 6.28,
  }));

  function panel(x, y, w, h, alpha = 1) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = PALETTE.hud;
    g.beginPath();
    g.roundRect(x, y, w, h, 12);
    g.fill();
    g.strokeStyle = PALETTE.hudLine;
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();
  }

  function text(value, x, y, size, color = PALETTE.paper, align = 'left', font = SANS, weight = '') {
    g.font = `${weight} ${size}px ${font}`.trim();
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(value, x, y);
  }

  function shardIcon(x, y, size, time, color = PALETTE.shard) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(time * 1.6) * 0.12);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, -size);
    g.lineTo(size * 0.66, 0);
    g.lineTo(0, size);
    g.lineTo(-size * 0.66, 0);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.moveTo(0, -size * 0.72);
    g.lineTo(size * 0.24, 0);
    g.lineTo(0, 0);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawSky(game, time) {
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const star of stars) {
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 1.3 + star.phase));
      g.globalAlpha = twinkle * 0.5;
      g.fillStyle = PALETTE.paper;
      g.fillRect(star.x, star.y, star.size, star.size);
    }
    g.globalAlpha = 1;
    // A low sun behind the sea, caught in haze.
    const horizon = WORLD.seaRow * TILE - game.camera.y;
    const sunY = horizon - 46;
    const glow = g.createRadialGradient(VIEW.width * 0.68, sunY, 8, VIEW.width * 0.68, sunY, 430);
    glow.addColorStop(0, 'rgba(255, 205, 150, 0.85)');
    glow.addColorStop(0.25, 'rgba(245, 150, 105, 0.35)');
    glow.addColorStop(1, 'rgba(245, 150, 105, 0)');
    g.fillStyle = glow;
    g.fillRect(0, sunY - 440, VIEW.width, 880);
    g.fillStyle = 'rgba(255, 226, 180, 0.9)';
    g.beginPath();
    g.arc(VIEW.width * 0.68, sunY, 46, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 240, 210, 0.16)';
    g.fillRect(0, horizon - 2, VIEW.width, 3);
  }

  /** One cell of rock: own texture per block, wet edges where water touches it. */
  function drawCell(id, sx, sy, x, y, game, time) {
    const wetEdge =
      game.sea.mask(x - 1, y) || game.sea.mask(x + 1, y) || game.sea.mask(x, y - 1) || game.sea.mask(x, y + 1);
    const n = cellNoise(x, y, 5);
    if (id === 1) {
      // Mossbed: soil with a mossy crown and tufts spilling over the lip.
      g.fillStyle = PALETTE.soil;
      g.fillRect(sx, sy, TILE, TILE);
      g.fillStyle = PALETTE.mossDark;
      g.fillRect(sx, sy, TILE, 9);
      g.fillStyle = PALETTE.moss;
      g.fillRect(sx, sy, TILE, 6);
      g.strokeStyle = PALETTE.moss;
      g.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const tx = sx + 4 + cellNoise(x, y, i + 2) * (TILE - 8);
        const th = 3 + cellNoise(x, y, i + 7) * 5;
        g.beginPath();
        g.moveTo(tx, sy + 2);
        g.lineTo(tx + 2, sy - th);
        g.stroke();
      }
      if (!game.world.solid(x, y + 1)) {
        g.fillStyle = PALETTE.moss;
        g.fillRect(sx + 2, sy + TILE - 5, TILE - 4, 4);
      }
    } else if (id === 2) {
      g.fillStyle = PALETTE.chalk;
      g.fillRect(sx, sy, TILE, TILE);
      const band = Math.floor(n * 3);
      g.fillStyle = PALETTE.chalkLine;
      g.fillRect(sx, sy + 8 + band * 7, TILE, 2 + (band === 1 ? 1 : 0));
      g.fillStyle = PALETTE.chalkDark;
      for (let i = 0; i < 2; i += 1) {
        g.fillRect(sx + 4 + cellNoise(x, y, i + 11) * (TILE - 10), sy + 4 + cellNoise(x, y, i + 21) * (TILE - 10), 2, 2);
      }
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(sx, sy, TILE, 1);
    } else if (id === 3) {
      g.fillStyle = PALETTE.slate;
      g.fillRect(sx, sy, TILE, TILE);
      g.fillStyle = PALETTE.slateDark;
      for (let i = 0; i < 3; i += 1) {
        const ox = sx + 3 + cellNoise(x, y, i + 31) * (TILE - 12);
        const oy = sy + 3 + cellNoise(x, y, i + 41) * (TILE - 12);
        g.beginPath();
        g.moveTo(ox, oy + 5);
        g.lineTo(ox + 7, oy);
        g.lineTo(ox + 9, oy + 5);
        g.closePath();
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(sx, sy, TILE, 1);
    } else if (id === 4) {
      const wear = game.world.saltWear(x, y);
      const tremble = wear > 0 ? Math.sin(time * 26 + n * 9) * wear * 1.6 : 0;
      g.fillStyle = PALETTE.salt;
      g.fillRect(sx + tremble, sy, TILE, TILE);
      g.fillStyle = PALETTE.saltDark;
      g.fillRect(sx + tremble, sy + TILE - 6, TILE, 6);
      for (let i = 0; i < 3; i += 1) {
        const sx2 = sx + tremble + 5 + cellNoise(x, y, i + 51) * (TILE - 12);
        const sy2 = sy + 5 + cellNoise(x, y, i + 61) * (TILE - 12);
        g.fillStyle = PALETTE.saltSpark;
        g.fillRect(sx2, sy2, 2, 2);
        g.fillRect(sx2 - 1, sy2 + 1, 4, 1);
      }
      if (wear > 0.05) {
        g.strokeStyle = `rgba(120, 80, 100, ${0.2 + wear * 0.5})`;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(sx + 4 + tremble, sy + 4);
        g.lineTo(sx + 14 + tremble, sy + 14 + wear * 6);
        g.lineTo(sx + 10 + tremble, sy + TILE - 3);
        g.stroke();
      }
    } else if (id === 5) {
      g.fillStyle = PALETTE.basalt;
      g.fillRect(sx, sy, TILE, TILE);
      g.strokeStyle = PALETTE.basaltLine;
      g.lineWidth = 1.5;
      for (let i = 0; i < 2; i += 1) {
        const oy = sy + 8 + i * 12;
        g.beginPath();
        g.moveTo(sx + 2, oy);
        g.lineTo(sx + TILE - 4, oy + 3);
        g.stroke();
      }
      g.fillStyle = PALETTE.basaltDark;
      g.fillRect(sx + 5 + n * 14, sy + 20, 3, 2);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(sx, sy, TILE, 1);
    } else if (id === 8) {
      g.fillStyle = '#20222e';
      g.fillRect(sx, sy, TILE, TILE);
      g.fillStyle = '#2b2e3c';
      for (let i = 0; i < 3; i += 1) g.fillRect(sx + 4 + cellNoise(x, y, i + 71) * 22, sy + 4 + cellNoise(x, y, i + 81) * 22, 4, 3);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(sx, sy, TILE, 1);
    } else if (id === 9) {
      g.fillStyle = PALETTE.peat;
      g.fillRect(sx, sy, TILE, TILE);
      g.fillStyle = PALETTE.peatDark;
      g.fillRect(sx + 3, sy + 3, 6, 5);
      g.fillRect(sx + 17, sy + 15, 8, 6);
      g.fillStyle = PALETTE.mossDark;
      g.fillRect(sx, sy, TILE, 3);
    }
    if (wetEdge) {
      g.fillStyle = 'rgba(20, 62, 76, 0.35)';
      g.fillRect(sx, sy, TILE, TILE);
      g.fillStyle = 'rgba(150, 225, 220, 0.16)';
      g.fillRect(sx, sy, TILE, 2);
    }
  }

  function drawTiles(game, time) {
    const { world, camera } = game;
    const x0 = Math.max(0, Math.floor(camera.x / TILE) - 1);
    const y0 = Math.max(0, Math.floor(camera.y / TILE) - 1);
    const x1 = Math.min(world.width - 1, Math.ceil((camera.x + VIEW.width) / TILE));
    const y1 = Math.min(world.height - 1, Math.ceil((camera.y + VIEW.height) / TILE));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === 0 || id === 6 || id === 7) continue;
        drawCell(id, Math.round(x * TILE - camera.x), Math.round(y * TILE - camera.y), x, y, game, time);
      }
    }
  }

  function drawWater(game, time) {
    const { sea, world, camera, player } = game;
    const x0 = Math.max(0, Math.floor(camera.x / TILE));
    const y0 = Math.max(0, Math.floor(camera.y / TILE));
    const x1 = Math.min(world.width - 1, Math.ceil((camera.x + VIEW.width) / TILE));
    const y1 = Math.min(world.height - 1, Math.ceil((camera.y + VIEW.height) / TILE));

    // Air inside the mesa is cave dark, and every water cell sits on deep water, so a dry chamber and
    // a flooded one never look alike.
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const wet = sea.mask(x, y) === 1;
        const open = !world.solid(x, y) && y > world.rimAt(x);
        if (!wet && !open) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        g.fillStyle = wet ? (y - sea.row > 9 ? '#07202f' : '#0b2f40') : PALETTE.ink;
        g.fillRect(sx, sy, TILE, TILE);
        if (!wet) {
          // A hollow reads as space: shadow at the ceiling, a little light on the floor, dust between.
          g.fillStyle = '#0c1524';
          g.fillRect(sx, sy, TILE, TILE);
          if (world.solid(x, y - 1)) {
            g.fillStyle = 'rgba(0, 0, 0, 0.55)';
            g.fillRect(sx, sy, TILE, 9);
            g.fillStyle = 'rgba(168, 194, 224, 0.16)';
            g.fillRect(sx, sy, TILE, 2);
          }
          if (world.solid(x, y + 1)) {
            g.fillStyle = 'rgba(150, 178, 210, 0.10)';
            g.fillRect(sx, sy + TILE - 4, TILE, 4);
          }
          if (world.solid(x - 1, y)) {
            g.fillStyle = 'rgba(168, 194, 224, 0.07)';
            g.fillRect(sx, sy, 2, TILE);
          }
          if (world.solid(x + 1, y)) {
            g.fillStyle = 'rgba(0, 0, 0, 0.25)';
            g.fillRect(sx + TILE - 3, sy, 3, TILE);
          }
          if (cellNoise(x, y, 9) > 0.4) {
            g.fillStyle = 'rgba(196, 214, 235, 0.10)';
            g.fillRect(sx + 4 + cellNoise(x, y, 13) * 22, sy + 6 + cellNoise(x, y, 17) * 20, 2, 2);
          }
        }
      }
    }

    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (!sea.mask(x, y)) continue;
        const depth = Math.max(0, y - sea.row);
        const t = Math.min(1, depth / 16);
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        g.fillStyle = `rgba(${Math.round(47 - 38 * t)}, ${Math.round(143 - 96 * t)}, ${Math.round(157 - 92 * t)}, ${0.66 - 0.18 * t})`;
        g.fillRect(sx, sy, TILE, TILE);
        const shimmer = Math.sin(time * 1.4 + x * 0.7 + y * 0.9) * 0.5 + 0.5;
        if (cellNoise(x, y, 3) > 0.72) {
          g.globalAlpha = 0.12 * shimmer;
          g.fillStyle = PALETTE.seaFoam;
          g.fillRect(sx + 2, sy + 6 + shimmer * 12, TILE - 8, 2);
          g.globalAlpha = 1;
        }
      }
    }

    // The surface: foam along the topmost water cell of each visible column, with a slow swell.
    for (let x = x0; x <= x1; x += 1) {
      let top = -1;
      const start = Math.max(0, Math.floor(sea.row) - 1);
      for (let y = start; y <= start + 4 && y < world.height; y += 1) {
        if (sea.mask(x, y)) {
          top = y;
          break;
        }
      }
      if (top < 0) continue;
      const sx = Math.round(x * TILE - camera.x);
      const sy = Math.round(top * TILE - camera.y) + Math.sin(time * 2 + x * 0.55) * 2;
      g.fillStyle = 'rgba(216, 245, 238, 0.5)';
      g.fillRect(sx, sy, TILE + 1, 3);
      g.fillStyle = 'rgba(99, 201, 196, 0.5)';
      g.fillRect(sx, sy + 3, TILE + 1, 2);
      if (cellNoise(x, 1, Math.floor(time * 2)) > 0.86) {
        g.fillStyle = 'rgba(240, 255, 250, 0.7)';
        g.fillRect(sx + 4, sy - 3, 10, 2);
      }
    }

    if (player.body.submerged) {
      g.fillStyle = 'rgba(18, 74, 88, 0.3)';
      g.fillRect(0, 0, VIEW.width, VIEW.height);
      g.strokeStyle = 'rgba(170, 240, 235, 0.10)';
      g.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        const y = ((time * 22 + i * 150) % (VIEW.height + 100)) - 50;
        g.beginPath();
        for (let x = 0; x <= VIEW.width; x += 40) g.lineTo(x, y + Math.sin(x * 0.02 + time * 1.4 + i) * 9);
        g.stroke();
      }
    }
  }

  function drawShards(game, time) {
    const { camera } = game;
    for (const shard of game.world.state.shards) {
      const sx = (shard.x + 0.5) * TILE - camera.x;
      const sy = (shard.y + 0.5) * TILE - camera.y;
      if (sx < -80 || sy < -80 || sx > VIEW.width + 80 || sy > VIEW.height + 80) continue;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.1 + shard.x);
      const glow = g.createRadialGradient(sx, sy, 2, sx, sy, 34 + pulse * 12);
      glow.addColorStop(0, 'rgba(143, 242, 220, 0.55)');
      glow.addColorStop(0.5, 'rgba(47, 191, 174, 0.22)');
      glow.addColorStop(1, 'rgba(47, 191, 174, 0)');
      g.fillStyle = glow;
      g.fillRect(sx - 50, sy - 50, 100, 100);
      shardIcon(sx, sy, 9 + pulse * 1.5, time + shard.x, PALETTE.shard);
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fillRect(sx - 1, sy - 1, 2, 2);
    }
  }

  function drawLamp(game, time) {
    const { camera, lamp } = game;
    const sx = (lamp.x + 0.5) * TILE - camera.x;
    const sy = (lamp.y + 0.5) * TILE - camera.y;
    if (sx < -120 || sy < -200 || sx > VIEW.width + 120 || sy > VIEW.height + 120) return;
    const lit = game.run.lampLit;
    const pulse = 0.5 + 0.5 * Math.sin(time * (lit ? 4 : 2));
    // A shaft of light that marks home over the mesa.
    const beam = g.createLinearGradient(0, sy - 700, 0, sy);
    beam.addColorStop(0, lit ? 'rgba(255, 196, 107, 0)' : 'rgba(255, 196, 107, 0)');
    beam.addColorStop(1, lit ? `rgba(255, 196, 107, ${0.12 + pulse * 0.08})` : 'rgba(255, 196, 107, 0.03)');
    g.fillStyle = beam;
    g.fillRect(sx - 26, sy - 700, 52, 700);
    const glow = g.createRadialGradient(sx, sy, 4, sx, sy, lit ? 120 : 70);
    glow.addColorStop(0, lit ? 'rgba(255, 208, 130, 0.55)' : 'rgba(255, 190, 110, 0.22)');
    glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
    g.fillStyle = glow;
    g.fillRect(sx - 130, sy - 130, 260, 260);
    // The bowl.
    g.fillStyle = PALETTE.basaltDark;
    g.beginPath();
    g.moveTo(sx - 13, sy + 2);
    g.lineTo(sx + 13, sy + 2);
    g.lineTo(sx + 9, sy + 15);
    g.lineTo(sx - 9, sy + 15);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.basalt;
    g.fillRect(sx - 10, sy - 1, 20, 4);
    g.fillStyle = PALETTE.lampDeep;
    g.beginPath();
    g.ellipse(sx, sy + 1, 9, 2.5, 0, 0, Math.PI * 2);
    g.fill();
    // The flame.
    const h = (lit ? 22 : 12) + pulse * (lit ? 6 : 3);
    g.fillStyle = PALETTE.lamp;
    g.beginPath();
    g.moveTo(sx, sy - h);
    g.quadraticCurveTo(sx + 8, sy - h * 0.3, sx, sy + 1);
    g.quadraticCurveTo(sx - 8, sy - h * 0.3, sx, sy - h);
    g.fill();
    g.fillStyle = '#fff4d6';
    g.beginPath();
    g.ellipse(sx, sy - h * 0.28, 3, h * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    if (lit) {
      g.strokeStyle = `rgba(255, 220, 160, ${0.25 + pulse * 0.25})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy, 20 + pulse * 6, 0, Math.PI * 2);
      g.stroke();
    }
  }

  function drawPlayer(game, time) {
    const b = game.player.body;
    const px = b.x * TILE - game.camera.x;
    const py = b.y * TILE - game.camera.y;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const bob = b.onGround && Math.abs(b.vx) > 0.4 ? Math.sin(b.walk * 9) * 1.6 : 0;
    const facing = b.facing >= 0 ? 1 : -1;

    if (b.onGround) {
      g.fillStyle = 'rgba(6, 12, 20, 0.28)';
      g.beginPath();
      g.ellipse(px + w / 2, py + h + 2, w * 0.62, 4, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Lantern light first, so the body sits inside its own glow.
    const lx = px + w / 2 + facing * 15;
    const ly = py + h * 0.58;
    const glow = g.createRadialGradient(lx, ly, 3, lx, ly, 160);
    glow.addColorStop(0, 'rgba(255, 214, 156, 0.55)');
    glow.addColorStop(0.3, 'rgba(255, 190, 126, 0.2)');
    glow.addColorStop(0.7, 'rgba(255, 176, 112, 0.06)');
    glow.addColorStop(1, 'rgba(255, 176, 112, 0)');
    g.fillStyle = glow;
    g.fillRect(lx - 170, ly - 170, 340, 340);

    g.save();
    g.translate(px + w / 2, py + bob);
    g.scale(facing, 1);
    // Legs.
    const step = Math.sin(b.walk * 9) * (b.onGround ? 4 : 1);
    g.fillStyle = '#2a2438';
    g.beginPath();
    g.roundRect(-8, h - 18, 7, 18 + step * 0.4, 2);
    g.roundRect(2, h - 18, 7, 18 - step * 0.4, 2);
    g.fill();
    // Cloak.
    g.fillStyle = '#3b4a63';
    g.beginPath();
    g.moveTo(-11, h - 22);
    g.quadraticCurveTo(-14, h - 44, -4, h - 50);
    g.lineTo(6, h - 50);
    g.quadraticCurveTo(14, h - 42, 12, h - 22);
    g.quadraticCurveTo(0, h - 16, -11, h - 22);
    g.fill();
    g.fillStyle = '#4d6080';
    g.beginPath();
    g.roundRect(-9, h - 46, 18, 12, 4);
    g.fill();
    // Scarf and hood.
    g.fillStyle = '#d98f5c';
    g.beginPath();
    g.roundRect(-9, h - 52, 18, 5, 2);
    g.fill();
    g.fillStyle = '#2f3a4d';
    g.beginPath();
    g.arc(0, h - 58, 8.5, Math.PI, Math.PI * 2);
    g.fill();
    g.fillRect(-8.5, h - 58, 17, 4);
    g.fillStyle = '#f0cba4';
    g.fillRect(-5, h - 61, 10, 5);
    // Eyes.
    g.fillStyle = '#1a1a24';
    g.fillRect(1, h - 60, 2, 2.4);
    g.fillRect(5, h - 60, 2, 2.4);
    // Lantern.
    g.fillStyle = '#2a2f3d';
    g.fillRect(12, h - 40, 9, 11);
    g.fillStyle = PALETTE.lantern;
    g.fillRect(13.5, h - 38.5, 6, 8);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(15, h - 37, 2, 3);
    // Pick, swinging while the button is held.
    if (game.run.digCooldown > 0) {
      g.save();
      g.translate(10, h - 44);
      g.rotate(-0.7 + Math.sin(time * 26) * 0.5);
      g.strokeStyle = '#8a6a48';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(15, 8);
      g.stroke();
      g.strokeStyle = '#b9c4cc';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(11, 2);
      g.lineTo(20, 13);
      g.stroke();
      g.restore();
    }
    g.restore();

    // Breath bubbles rising from the hood under water.
    if (b.submerged && Math.random() < 0.12) {
      g.fillStyle = 'rgba(230, 255, 250, 0.7)';
      g.beginPath();
      g.arc(px + w / 2 + (Math.random() - 0.5) * 8, py - 4 - Math.random() * 6, 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawAim(game, mouse) {
    if (!mouse.inside) return;
    const cell = game.cellAt(mouse.x, mouse.y);
    const inside = game.world.inside(cell.x, cell.y);
    const id = inside ? game.world.get(cell.x, cell.y) : 0;
    const reach = game.player.reaches(cell.x, cell.y);
    if (reach && id !== AIR) {
      const sx = Math.round(cell.x * TILE - game.camera.x);
      const sy = Math.round(cell.y * TILE - game.camera.y);
      g.strokeStyle = id === 6 ? PALETTE.shard : BLOCKS[id].hardness === Infinity ? PALETTE.danger : 'rgba(244, 236, 220, 0.9)';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(sx + 1.5, sy + 1.5, TILE - 3, TILE - 3, 3);
      g.stroke();
    }
    if (reach && id === AIR && game.run.carried[HOTBAR[game.run.slot]] > 0 && game.canPlace(cell.x, cell.y)) {
      const sx = Math.round(cell.x * TILE - game.camera.x);
      const sy = Math.round(cell.y * TILE - game.camera.y);
      g.strokeStyle = 'rgba(143, 242, 220, 0.75)';
      g.lineWidth = 2;
      g.setLineDash([5, 5]);
      g.beginPath();
      g.roundRect(sx + 1.5, sy + 1.5, TILE - 3, TILE - 3, 3);
      g.stroke();
      g.setLineDash([]);
    }
    // The cursor: a shard-shaped reticle.
    g.save();
    g.translate(mouse.x, mouse.y);
    g.strokeStyle = 'rgba(20, 28, 40, 0.7)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 7, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(244, 236, 220, 0.95)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 7, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(244, 236, 220, 0.95)';
    g.fillRect(-1, -11, 2, 4);
    g.fillRect(-1, 7, 2, 4);
    g.fillRect(-11, -1, 4, 2);
    g.fillRect(7, -1, 4, 2);
    g.restore();
  }

  function drawHotbar(game) {
    const { run } = game;
    const size = 62;
    const gap = 8;
    const total = HOTBAR.length * size + (HOTBAR.length - 1) * gap;
    const left = VIEW.width / 2 - total / 2;
    const top = VIEW.height - 88;
    HOTBAR.forEach((id, i) => {
      const x = left + i * (size + gap);
      const selected = i === run.slot;
      panel(x, top - (selected ? 6 : 0), size, size, selected ? 0.95 : 0.74);
      const bx = x + 12;
      const by = top - (selected ? 6 : 0) + 12;
      const bw = size - 24;
      if (id === 9) {
        g.fillStyle = PALETTE.peat;
        g.fillRect(bx, by, bw, bw);
        g.fillStyle = PALETTE.mossDark;
        g.fillRect(bx, by, bw, 6);
      } else {
        g.fillStyle = id === 2 ? PALETTE.chalk : id === 5 ? PALETTE.basalt : PALETTE.salt;
        g.fillRect(bx, by, bw, bw);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(bx, by + bw - 8, bw, 8);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(bx, by, bw, 2);
      }
      if (selected) {
        g.strokeStyle = PALETTE.shard;
        g.lineWidth = 2.5;
        g.beginPath();
        g.roundRect(x, top - 6, size, size, 12);
        g.stroke();
      }
      text(String(i + 1), x + 8, top - (selected ? 6 : 0) + 16, 12, 'rgba(244,236,220,0.65)', 'left', SANS, '600');
      text(String(run.carried[id] ?? 0), x + size - 8, top - (selected ? 6 : 0) + size - 7, 15, PALETTE.paper, 'right', SANS, '700');
    });
    text(BLOCKS[HOTBAR[run.slot]].name, VIEW.width / 2, top - 18, 15, 'rgba(244,236,220,0.75)', 'center', SANS, '600');
  }

  function drawBreath(game) {
    const { run } = game;
    const ratio = run.breath / PLAYER.breath;
    if (ratio > 0.995) return;
    const count = 10;
    const filled = Math.ceil(ratio * count);
    const w = 22;
    const left = VIEW.width / 2 - (count * (w + 6)) / 2;
    const y = VIEW.height - 150;
    text('BREATH', left - 14, y + 15, 13, ratio < 0.3 ? PALETTE.danger : PALETTE.seaFoam, 'right', SANS, '700');
    for (let i = 0; i < count; i += 1) {
      g.beginPath();
      g.arc(left + i * (w + 6) + w / 2, y + 9, 7, 0, Math.PI * 2);
      if (i < filled) {
        g.fillStyle = ratio < 0.3 ? PALETTE.danger : PALETTE.seaLight;
        g.fill();
      } else {
        g.strokeStyle = 'rgba(216,245,238,0.4)';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
  }

  function drawCompass(game, time) {
    const nearest = game.nearestShard();
    const x = VIEW.width - 78;
    const y = 152;
    panel(x - 56, y - 56, 112, 112, 0.72);
    text('NEAREST', x, y - 33, 10, 'rgba(244,236,220,0.6)', 'center', SANS, '700');
    if (nearest === null) {
      shardIcon(x, y - 6, 12, time, PALETTE.lamp);
      text('the Lamp', x, y + 22, 12, PALETTE.lamp, 'center', SANS, '600');
      return;
    }
    const angle = Math.atan2(nearest.dy, nearest.dx);
    g.save();
    g.translate(x, y - 4);
    g.rotate(angle);
    g.fillStyle = PALETTE.shard;
    g.beginPath();
    g.moveTo(16, 0);
    g.lineTo(-6, -9);
    g.lineTo(-1, 0);
    g.lineTo(-6, 9);
    g.closePath();
    g.fill();
    g.restore();
    const vertical = nearest.dy > 1 ? 'below' : nearest.dy < -1 ? 'above' : 'level';
    text(`${Math.round(nearest.dist)} cells ${vertical}`, x, y + 22, 11, 'rgba(244,236,220,0.85)', 'center', SANS, '600');
    text('TIDEGLASS', x, y + 36, 9, 'rgba(244,236,220,0.42)', 'center', SANS, '700');
  }

  function drawHud(game, time, best) {
    const { run } = game;
    // Goal and score.
    panel(20, 20, 246, 88, 0.78);
    shardIcon(46, 52, 11, time);
    text('TIDEGLASS', 66, 44, 13, 'rgba(244,236,220,0.62)', 'left', SANS, '700');
    text(`${run.shards} / ${SHARDS}`, 66, 70, 26, PALETTE.paper, 'left', SANS, '700');
    text(`SCORE ${run.score}`, 66, 94, 14, PALETTE.shard, 'left', SANS, '700');
    for (let i = 0; i < SHARDS; i += 1) {
      g.beginPath();
      g.arc(196 + (i % 4) * 14, 42 + Math.floor(i / 4) * 13, 3.4, 0, Math.PI * 2);
      g.fillStyle = i < run.shards ? PALETTE.shard : 'rgba(244,236,220,0.22)';
      g.fill();
    }

    // The tide clock.
    const warn = run.tideWarning;
    const cx = VIEW.width / 2;
    panel(cx - 150, 20, 300, 82, warn ? 0.9 : 0.78);
    const seconds = Math.max(0, game.sea.timer);
    text('THE TIDE', cx - 128, 44, 13, warn ? PALETTE.danger : 'rgba(244,236,220,0.62)', 'left', SANS, '700');
    text(warn ? `SWELL IN ${seconds.toFixed(1)}s` : `NEXT SWELL ${seconds.toFixed(1)}s`, cx + 128, 44, 14, warn ? PALETTE.danger : PALETTE.paper, 'right', SANS, '700');
    const barW = 256;
    const frac = Math.min(1, seconds / game.sea.period());
    g.fillStyle = 'rgba(244,236,220,0.16)';
    g.fillRect(cx - 128, 54, barW, 6);
    g.fillStyle = warn ? PALETTE.danger : PALETTE.seaLight;
    g.fillRect(cx - 128, 54, barW * frac, 6);
    const above = WORLD.rimRow - game.sea.row;
    const rows = Math.abs(Math.ceil(above));
    const tideLine = above >= 0 ? `sea is ${rows} ${rows === 1 ? 'row' : 'rows'} above the mesa rim` : `sea is ${rows} ${rows === 1 ? 'row' : 'rows'} below the mesa rim`;
    text(tideLine, cx, 82, 13, above >= 0 ? PALETTE.danger : 'rgba(244,236,220,0.8)', 'center', SANS, '600');
    if (run.lampLit) text('CLIMB BACK TO THE LAMP', cx, 122, 17, PALETTE.lamp, 'center', SANS, '700');

    // Best and hints.
    text(`BEST ${best > 0 ? best : '—'}`, VIEW.width - 20, 44, 14, 'rgba(244,236,220,0.8)', 'right', SANS, '700');
    text('M sound · P pause · R restart', VIEW.width - 20, 64, 12, 'rgba(244,236,220,0.45)', 'right', SANS, '400');

    drawCompass(game, time);
    drawHotbar(game);
    drawBreath(game);

    if (run.message) {
      const alpha = Math.min(1, run.messageTime * 2);
      g.save();
      g.font = `700 24px ${SANS}`;
      const width = g.measureText(run.message).width + 44;
      panel(cx - width / 2, 130, width, 40, 0.62 * alpha);
      g.globalAlpha = alpha;
      text(run.message, cx, 158, 24, PALETTE.paper, 'center', SANS, '700');
      g.restore();
    }
    if (warn && run.mode === MODE_PLAY) {
      g.globalAlpha = 0.35 + 0.25 * Math.sin(time * 8);
      g.fillStyle = PALETTE.danger;
      g.fillRect(0, 0, VIEW.width, 4);
      g.globalAlpha = 1;
    }
  }

  function screenVeil(alpha = 0.62) {
    const veil = g.createLinearGradient(0, 0, 0, VIEW.height);
    veil.addColorStop(0, `rgba(9, 14, 26, ${Math.min(1, alpha)})`);
    veil.addColorStop(0.55, `rgba(9, 14, 26, ${Math.min(1, alpha * 0.9)})`);
    veil.addColorStop(1, `rgba(7, 10, 20, ${Math.min(1, alpha * 1.05)})`);
    g.fillStyle = veil;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTitle(game, time, best) {
    screenVeil(0.6);
    const cx = VIEW.width / 2;
    g.save();
    g.textAlign = 'center';
    g.font = `700 108px ${SERIF}`;
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillText('TIDEHOLLOW', cx + 4, 222 + 6);
    g.fillStyle = PALETTE.paper;
    g.fillText('TIDEHOLLOW', cx, 222);
    g.fillStyle = 'rgba(143, 242, 220, 0.85)';
    g.font = `italic 26px ${SERIF}`;
    g.fillText('the sea is climbing', cx, 264);
    g.restore();

    panel(cx - 330, 300, 660, 116, 0.66);
    text('Dig the mesa for eight Tideglass shards, then climb back and light the Lamp.', cx, 334, 19, PALETTE.paper, 'center', SANS, '600');
    text('The tide takes a row every few seconds. A shaft the sea can reach is a shaft that floods —', cx, 364, 16, 'rgba(244,236,220,0.82)', 'center');
    text('seal it with chalk or basalt. Salt holds water only for a breath.', cx, 388, 16, 'rgba(244,236,220,0.82)', 'center');

    // The three rules, with their icons.
    const tips = [
      { icon: 'shard', head: 'TIDEGLASS', body: 'Buried at depth.\nFollow the compass.' },
      { icon: 'wave', head: 'THE TIDE', body: 'It never stops.\nSealed rooms stay dry.' },
      { icon: 'lamp', head: 'THE LAMP', body: 'Light it with all eight,\nthen touch it to win.' },
    ];
    tips.forEach((tip, i) => {
      const x = cx - 300 + i * 220;
      panel(x - 90, 432, 180, 104, 0.6);
      if (tip.icon === 'shard') shardIcon(x - 54, 462, 12, time);
      else if (tip.icon === 'wave') {
        g.strokeStyle = PALETTE.seaLight;
        g.lineWidth = 2.5;
        for (let w = 0; w < 2; w += 1) {
          g.beginPath();
          for (let dx = -16; dx <= 16; dx += 2) g.lineTo(x - 54 + dx, 458 + w * 8 + Math.sin(dx * 0.35 + time * 2) * 2.4);
          g.stroke();
        }
      } else {
        g.fillStyle = PALETTE.lamp;
        g.beginPath();
        g.moveTo(x - 54, 450);
        g.quadraticCurveTo(x - 46, 462, x - 54, 468);
        g.quadraticCurveTo(x - 62, 462, x - 54, 450);
        g.fill();
      }
      text(tip.head, x - 28, 468, 13, PALETTE.paper, 'left', SANS, '700');
      tip.body.split('\n').forEach((line, li) => text(line, x - 76, 490 + li * 17, 12, 'rgba(244,236,220,0.7)', 'left'));
    });

    text('A / D walk   ·   W or Space jump and swim   ·   Left click mine, hold to keep mining', cx, 570, 15, PALETTE.paper, 'center', SANS, '600');
    text('Right click place   ·   1-4 or wheel pick a block   ·   R restart   ·   M sound', cx, 594, 15, 'rgba(244,236,220,0.8)', 'center');

    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
    g.globalAlpha = 0.55 + pulse * 0.45;
    text('PRESS SPACE OR CLICK TO CLIMB', cx, 656, 22, PALETTE.shard, 'center', SANS, '700');
    g.globalAlpha = 1;
    if (best > 0) text(`best score ${best}`, cx, 688, 14, 'rgba(244,236,220,0.6)', 'center', SANS, '600');
  }

  function drawPaused(game) {
    screenVeil(0.5);
    const cx = VIEW.width / 2;
    text('PAUSED', cx, 300, 64, PALETTE.paper, 'center', SERIF, '700');
    text('the tide waits for you', cx, 336, 18, 'rgba(244,236,220,0.7)', 'center', SERIF);
    text('P or Esc to go on', cx, 400, 20, PALETTE.shard, 'center', SANS, '600');
  }

  function drawWon(game, best) {
    screenVeil(0.66);
    const cx = VIEW.width / 2;
    const { run } = game;
    shardIcon(cx, 150, 20, 3);
    text('THE LAMP IS LIT', cx, 250, 66, PALETTE.lamp, 'center', SERIF, '700');
    text('The mesa holds. The sea keeps climbing, but the light keeps it back.', cx, 288, 17, 'rgba(244,236,220,0.82)', 'center', SERIF);
    panel(cx - 250, 322, 500, 132, 0.72);
    const rows = [
      ['Tideglass', `${run.shards} / ${SHARDS}`, `${run.shards * SHARD_SCORE}`],
      ['Climb bonus', `${formatTime(run.time)}`, `+${run.bonus}`],
      ['SCORE', '', `${run.score}`],
    ];
    rows.forEach((row, i) => {
      const y = 358 + i * 34;
      text(row[0], cx - 210, y, i === 2 ? 20 : 16, i === 2 ? PALETTE.paper : 'rgba(244,236,220,0.72)', 'left', SANS, i === 2 ? '700' : '400');
      text(row[1], cx + 20, y, 16, 'rgba(244,236,220,0.72)', 'right');
      text(row[2], cx + 210, y, i === 2 ? 22 : 18, i === 2 ? PALETTE.shard : PALETTE.paper, 'right', SANS, '700');
    });
    text(`blocks dug ${run.dug} · placed ${run.placed}`, cx, 486, 14, 'rgba(244,236,220,0.6)', 'center');
    if (best > 0) text(`best score ${best}`, cx, 512, 15, PALETTE.lamp, 'center', SANS, '600');
    text('PRESS R OR SPACE TO CLIMB A NEW MESA', cx, 580, 20, PALETTE.shard, 'center', SANS, '700');
  }

  function drawLost(game, best) {
    screenVeil(0.7);
    const cx = VIEW.width / 2;
    const { run } = game;
    text('THE TIDE TOOK YOU', cx, 250, 62, PALETTE.danger, 'center', SERIF, '700');
    text(run.died, cx, 292, 20, 'rgba(244,236,220,0.85)', 'center', SERIF, 'italic');
    panel(cx - 230, 326, 460, 116, 0.72);
    text(`${run.shards} of ${SHARDS} Tideglass`, cx - 200, 366, 22, PALETTE.paper, 'left', SANS, '700');
    text(`score ${run.score}`, cx + 200, 366, 22, PALETTE.shard, 'right', SANS, '700');
    text(`${formatTime(run.time)} into the climb · ${run.dug} blocks dug · ${run.placed} placed`, cx, 402, 15, 'rgba(244,236,220,0.7)', 'center');
    text('Seal a shaft before the sea reaches its mouth, and keep your breath for the way back.', cx, 480, 15, 'rgba(244,236,220,0.7)', 'center');
    if (best > 0) text(`best score ${best}`, cx, 512, 15, PALETTE.lamp, 'center', SANS, '600');
    text('PRESS R OR SPACE TO TRY AGAIN', cx, 580, 20, PALETTE.shard, 'center', SANS, '700');
  }

  /** Paint one frame of `game`; `mouse` is the aim, `time` the animation clock, `best` the best score. */
  function draw(game, mouse, time, best) {
    const shakeX = game.camera.shake > 0.1 ? (Math.random() - 0.5) * game.camera.shake * 2 : 0;
    const shakeY = game.camera.shake > 0.1 ? (Math.random() - 0.5) * game.camera.shake * 2 : 0;
    drawSky(game, time);
    g.save();
    g.translate(shakeX, shakeY);
    drawWater(game, time);
    drawTiles(game, time);
    drawShards(game, time);
    drawLamp(game, time);
    drawPlayer(game, time);
    g.restore();

    if (game.camera.flash > 0.01) {
      g.globalAlpha = Math.min(0.5, game.camera.flash * 0.5);
      g.fillStyle = game.camera.flashColor;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
      g.globalAlpha = 1;
    }

    const { run } = game;
    if (run.mode === MODE_PLAY || run.mode === MODE_PAUSED) {
      drawAim(game, mouse);
      drawHud(game, time, best);
    }
    if (run.mode === MODE_TITLE) drawTitle(game, time, best);
    else if (run.mode === MODE_PAUSED) drawPaused(game);
    else if (run.mode === MODE_WON) drawWon(game, best);
    else if (run.mode === MODE_LOST) drawLost(game, best);
  }

  return { draw };
}
