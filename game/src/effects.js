// Sparks, dust and foam: short-lived particles the renderer paints and nothing else reads. The game
// pushes them as events; the palette is the only style they take.
import { PALETTE } from './config.js';

const MAX = 420;

export function createEffects() {
  const parts = [];

  function add(part) {
    if (parts.length >= MAX) parts.shift();
    parts.push(part);
  }

  /** Turn a game event into particles (world cell coordinates come in as cell centres). */
  function burst(type, cx, cy, detail = {}) {
    if (type === 'dig') {
      const color = detail.id === 4 ? PALETTE.salt : detail.id === 5 ? PALETTE.basalt : detail.id === 1 || detail.id === 9 ? PALETTE.soil : PALETTE.chalk;
      for (let i = 0; i < 7; i += 1) {
        add({ kind: 'chunk', x: cx + 0.5, y: cy + 0.5, vx: (Math.random() - 0.5) * 5, vy: -2 - Math.random() * 3, life: 0.5 + Math.random() * 0.3, age: 0, size: 2 + Math.random() * 3, color });
      }
      for (let i = 0; i < 4; i += 1) add({ kind: 'dust', x: cx + 0.5, y: cy + 0.5, vx: (Math.random() - 0.5) * 2, vy: -0.6 - Math.random(), life: 0.7, age: 0, size: 4 + Math.random() * 6, color: PALETTE.paper });
    } else if (type === 'place') {
      for (let i = 0; i < 5; i += 1) add({ kind: 'dust', x: cx + 0.5, y: cy + 0.5, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, life: 0.35, age: 0, size: 3 + Math.random() * 4, color: PALETTE.paper });
    } else if (type === 'shard') {
      add({ kind: 'ring', x: cx + 0.5, y: cy + 0.5, life: 0.7, age: 0, size: 0.4, color: PALETTE.shard });
      for (let i = 0; i < 18; i += 1) {
        const a = (i / 18) * Math.PI * 2;
        add({ kind: 'spark', x: cx + 0.5, y: cy + 0.5, vx: Math.cos(a) * (1.5 + Math.random() * 3), vy: Math.sin(a) * (1.5 + Math.random() * 3), life: 0.6 + Math.random() * 0.5, age: 0, size: 1.5 + Math.random() * 2.5, color: PALETTE.shard });
      }
    } else if (type === 'salt-gone') {
      for (let i = 0; i < 9; i += 1) add({ kind: 'spark', x: cx + 0.5, y: cy + 0.5, vx: (Math.random() - 0.5) * 4, vy: -0.8 - Math.random() * 2.5, life: 0.5, age: 0, size: 1 + Math.random() * 2, color: PALETTE.saltSpark });
    } else if (type === 'splash' || type === 'splash-big') {
      const n = type === 'splash-big' ? 22 : 10;
      for (let i = 0; i < n; i += 1) add({ kind: 'drop', x: cx, y: cy, vx: (Math.random() - 0.5) * 7, vy: -2 - Math.random() * 6, life: 0.6 + Math.random() * 0.3, age: 0, size: 2 + Math.random() * 3, color: PALETTE.seaFoam });
    } else if (type === 'bubbles') {
      if (Math.random() < 0.25) add({ kind: 'bubble', x: cx + (Math.random() - 0.5) * 0.4, y: cy, vx: (Math.random() - 0.5) * 0.6, vy: -1.4 - Math.random(), life: 1.1, age: 0, size: 2 + Math.random() * 3, color: PALETTE.seaFoam });
    } else if (type === 'landing') {
      for (let i = 0; i < 6; i += 1) add({ kind: 'dust', x: cx, y: cy, vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 1.6, life: 0.4, age: 0, size: 4 + Math.random() * 4, color: PALETTE.chalkDark });
    } else if (type === 'tide-rise') {
      for (let i = 0; i < 12; i += 1) add({ kind: 'spark', x: Math.random() * 112, y: detail.row, vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 2, life: 1.2, age: 0, size: 1.5, color: PALETTE.seaFoam });
    } else if (type === 'win') {
      for (let i = 0; i < 40; i += 1) {
        const a = Math.random() * Math.PI * 2;
        add({ kind: 'spark', x: cx, y: cy, vx: Math.cos(a) * (2 + Math.random() * 5), vy: Math.sin(a) * (2 + Math.random() * 5), life: 1.2 + Math.random(), age: 0, size: 2 + Math.random() * 3, color: i % 3 === 0 ? PALETTE.lamp : PALETTE.shard });
      }
    }
  }

  function update(dt) {
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i];
      p.age += dt;
      if (p.age >= p.life) {
        parts.splice(i, 1);
        continue;
      }
      if (p.kind === 'chunk' || p.kind === 'drop' || p.kind === 'spark') {
        p.vy += (p.kind === 'drop' ? 26 : 16) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'dust') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      } else if (p.kind === 'bubble') {
        p.y += p.vy * dt;
        p.x += Math.sin((p.age + p.size) * 8) * 0.01;
      } else if (p.kind === 'ring') {
        p.size += dt * 5;
      }
    }
  }

  /** Draw in screen space; `toScreen` maps a cell coordinate to pixels. */
  function draw(g, toScreen) {
    for (const p of parts) {
      const a = 1 - p.age / p.life;
      const s = toScreen(p.x, p.y);
      g.globalAlpha = Math.max(0, a);
      g.fillStyle = p.color;
      if (p.kind === 'ring') {
        g.globalAlpha = a * 0.8;
        g.strokeStyle = p.color;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(s.x, s.y, p.size * 32, 0, Math.PI * 2);
        g.stroke();
      } else if (p.kind === 'bubble') {
        g.globalAlpha = a * 0.7;
        g.beginPath();
        g.arc(s.x, s.y, p.size * 0.5, 0, Math.PI * 2);
        g.stroke();
      } else {
        g.fillRect(s.x - p.size / 2, s.y - p.size / 2, p.size, p.size);
      }
    }
    g.globalAlpha = 1;
  }

  return { burst, update, draw, count: () => parts.length };
}
