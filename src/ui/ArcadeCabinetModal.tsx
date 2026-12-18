import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, X, RotateCcw, Trophy } from 'lucide-react';
import { ArcadeCabinetDefinition, ArcadeGameId } from '../game/systems/events/ArcadeRoomSystem';

interface ArcadeCabinetModalProps {
  cabinet: ArcadeCabinetDefinition | null;
  muted: boolean;
  onClose: () => void;
}

interface InputFlags {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  action: boolean;
  actionJustPressed: boolean;
}

interface HudReadout {
  score: number;
  highScore: number;
  lives: number;
  wave: number;
  status: 'ready' | 'playing' | 'gameover';
}

const CANVAS_W = 420;
const CANVAS_H = 340;

function readHighScore(id: ArcadeGameId): number {
  try {
    const raw = window.localStorage.getItem(`confessions_arcade_hi_${id}`);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(id: ArcadeGameId, score: number): number {
  const prev = readHighScore(id);
  const next = Math.max(prev, score);
  if (next > prev) {
    try {
      window.localStorage.setItem(`confessions_arcade_hi_${id}`, String(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

/** Lightweight retro Web Audio chiptune beep synth for arcade SFX */
class RetroArcadeSfx {
  private ctx: AudioContext | null = null;

  play(
    muted: boolean,
    freq: number,
    duration = 0.08,
    type: OscillatorType = 'square',
    endFreq?: number,
    gainVal = 0.07
  ): void {
    if (muted || typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore Web Audio autoplay issues
    }
  }
}

// --- 1. PAC-NOIR (Pac-Man) ---
const PAC_MAP_TEMPLATE = [
  '###################',
  '#o.......#.......o#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  '   #.#       #.#   ',
  '####.# ##-## #.####',
  '    .  #   #  .    ',
  '####.# ##### #.####',
  '#....#...#...#....#',
  '#.##.###.#.###.##.#',
  '#o.......#.......o#',
  '###################',
];

function createPacNoirGame(
  sfx: RetroArcadeSfx,
  isMuted: () => boolean,
  onHud: (hud: HudReadout) => void,
  gameId: ArcadeGameId
) {
  const ROWS = PAC_MAP_TEMPLATE.length;
  const COLS = PAC_MAP_TEMPLATE[0].length;
  const TILE = 20;
  const OX = Math.floor((CANVAS_W - COLS * TILE) / 2);
  const OY = Math.floor((CANVAS_H - ROWS * TILE) / 2);

  let grid: string[][] = [];
  let score = 0;
  let highScore = readHighScore(gameId);
  let lives = 3;
  let wave = 1;
  let status: 'ready' | 'playing' | 'gameover' = 'playing';
  let pelletsLeft = 0;
  let powerTimer = 0;
  let mouthTimer = 0;

  const pac = { x: 9, y: 11, dx: 0, dy: 0, nextDx: -1, nextDy: 0, speed: 5.8 };
  interface Ghost {
    x: number;
    y: number;
    dx: number;
    dy: number;
    color: string;
    homeX: number;
    homeY: number;
  }
  let ghosts: Ghost[] = [];

  const isWall = (cx: number, cy: number) => {
    const wy = ((cy % ROWS) + ROWS) % ROWS;
    const wx = ((cx % COLS) + COLS) % COLS;
    const ch = grid[wy]?.[wx];
    return ch === '#' || ch === '-';
  };

  const resetPositions = () => {
    pac.x = 9;
    pac.y = 11;
    pac.dx = -1;
    pac.dy = 0;
    pac.nextDx = -1;
    pac.nextDy = 0;
    ghosts = [
      { x: 9, y: 7, dx: 1, dy: 0, color: '#ff4d6d', homeX: 9, homeY: 9 },
      { x: 8, y: 7, dx: -1, dy: 0, color: '#38bdf8', homeX: 8, homeY: 9 },
      { x: 10, y: 7, dx: 1, dy: 0, color: '#f59e0b', homeX: 10, homeY: 9 },
      { x: 9, y: 6, dx: -1, dy: 0, color: '#c084fc', homeX: 9, homeY: 9 },
    ];
  };

  const loadMaze = () => {
    grid = PAC_MAP_TEMPLATE.map((r) => r.split(''));
    pelletsLeft = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] === '.' || grid[r][c] === 'o') pelletsLeft++;
      }
    }
    powerTimer = 0;
    resetPositions();
  };

  const syncHud = () => {
    highScore = saveHighScore(gameId, score);
    onHud({ score, highScore, lives, wave, status });
  };

  const restart = () => {
    score = 0;
    lives = 3;
    wave = 1;
    status = 'playing';
    loadMaze();
    syncHud();
  };

  loadMaze();
  syncHud();

  return {
    restart,
    update(dt: number, input: InputFlags) {
      if (status !== 'playing') {
        if (input.actionJustPressed) restart();
        return;
      }
      mouthTimer += dt * 10;
      if (powerTimer > 0) powerTimer = Math.max(0, powerTimer - dt);

      if (input.left) {
        pac.nextDx = -1;
        pac.nextDy = 0;
      } else if (input.right) {
        pac.nextDx = 1;
        pac.nextDy = 0;
      } else if (input.up) {
        pac.nextDx = 0;
        pac.nextDy = -1;
      } else if (input.down) {
        pac.nextDx = 0;
        pac.nextDy = 1;
      }

      const step = (pac.speed + Math.min(1.6, (wave - 1) * 0.3)) * dt;
      const cx = Math.round(pac.x);
      const cy = Math.round(pac.y);
      const nearCenter = Math.abs(pac.x - cx) < 0.18 && Math.abs(pac.y - cy) < 0.18;

      // Instant 180 reversal
      if (pac.nextDx === -pac.dx && pac.nextDy === -pac.dy && (pac.nextDx !== 0 || pac.nextDy !== 0)) {
        pac.dx = pac.nextDx;
        pac.dy = pac.nextDy;
      } else if (nearCenter && !isWall(cx + pac.nextDx, cy + pac.nextDy)) {
        pac.x = cx;
        pac.y = cy;
        pac.dx = pac.nextDx;
        pac.dy = pac.nextDy;
      }

      const nextX = pac.x + pac.dx * step;
      const nextY = pac.y + pac.dy * step;
      const lookX = Math.round(nextX + Math.sign(pac.dx) * 0.45);
      const lookY = Math.round(nextY + Math.sign(pac.dy) * 0.45);
      if (!isWall(lookX, lookY)) {
        pac.x = nextX;
        pac.y = nextY;
      } else {
        pac.x = cx;
        pac.y = cy;
      }
      if (pac.x < 0) pac.x = COLS - 1;
      if (pac.x >= COLS) pac.x = 0;

      const gx = ((Math.round(pac.x) % COLS) + COLS) % COLS;
      const gy = ((Math.round(pac.y) % ROWS) + ROWS) % ROWS;
      const cell = grid[gy]?.[gx];
      if (cell === '.') {
        grid[gy][gx] = ' ';
        pelletsLeft--;
        score += 10;
        sfx.play(isMuted(), 460 + (pelletsLeft % 2) * 90, 0.04, 'triangle', 580, 0.045);
        syncHud();
      } else if (cell === 'o') {
        grid[gy][gx] = ' ';
        pelletsLeft--;
        score += 50;
        powerTimer = 7.0;
        sfx.play(isMuted(), 280, 0.18, 'square', 820, 0.07);
        syncHud();
      }

      if (pelletsLeft <= 0) {
        wave += 1;
        score += 250;
        sfx.play(isMuted(), 520, 0.28, 'square', 1040, 0.08);
        loadMaze();
        syncHud();
        return;
      }

      const gSpeed = (powerTimer > 0 ? 3.2 : 4.25 + Math.min(1.8, (wave - 1) * 0.35)) * dt;
      for (const g of ghosts) {
        const gcx = Math.round(g.x);
        const gcy = Math.round(g.y);
        const atCenter = Math.abs(g.x - gcx) < 0.16 && Math.abs(g.y - gcy) < 0.16;
        if (atCenter) {
          const dirs = [
            { dx: 1, dy: 0 },
            { dx: -1, dy: 0 },
            { dx: 0, dy: 1 },
            { dx: 0, dy: -1 },
          ].filter((d) => !(d.dx === -g.dx && d.dy === -g.dy) && !isWall(gcx + d.dx, gcy + d.dy));
          if (dirs.length > 0) {
            dirs.sort((a, b) => {
              const da = Math.hypot(gcx + a.dx - pac.x, gcy + a.dy - pac.y);
              const db = Math.hypot(gcx + b.dx - pac.x, gcy + b.dy - pac.y);
              return powerTimer > 0 ? db - da : da - db;
            });
            const pick = Math.random() < 0.72 ? dirs[0] : dirs[Math.floor(Math.random() * dirs.length)];
            if (pick.dx !== g.dx || pick.dy !== g.dy) {
              g.x = gcx;
              g.y = gcy;
              g.dx = pick.dx;
              g.dy = pick.dy;
            }
          } else {
            g.dx = -g.dx;
            g.dy = -g.dy;
          }
        }
        g.x += g.dx * gSpeed;
        g.y += g.dy * gSpeed;
        if (g.x < 0) g.x = COLS - 1;
        if (g.x >= COLS) g.x = 0;

        if (Math.hypot(g.x - pac.x, g.y - pac.y) < 0.68) {
          if (powerTimer > 0) {
            score += 200;
            g.x = 9;
            g.y = 7;
            sfx.play(isMuted(), 680, 0.16, 'sawtooth', 1200, 0.08);
            syncHud();
          } else {
            lives -= 1;
            sfx.play(isMuted(), 360, 0.28, 'sawtooth', 85, 0.09);
            if (lives <= 0) {
              status = 'gameover';
            } else {
              resetPositions();
            }
            syncHud();
            return;
          }
        }
      }
    },
    render(ctx: CanvasRenderingContext2D) {
      ctx.fillStyle = '#070812';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = grid[r][c];
          const px = OX + c * TILE;
          const py = OY + r * TILE;
          if (ch === '#') {
            ctx.fillStyle = '#142454';
            ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
          } else if (ch === '-') {
            ctx.fillStyle = '#f472b6';
            ctx.fillRect(px, py + TILE / 2 - 2, TILE, 4);
          } else if (ch === '.') {
            ctx.fillStyle = '#fde68a';
            ctx.beginPath();
            ctx.arc(px + TILE / 2, py + TILE / 2, 2.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (ch === 'o') {
            const pulse = 5 + Math.sin(mouthTimer * 0.9) * 1.6;
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(px + TILE / 2, py + TILE / 2, pulse, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Ghosts
      for (const g of ghosts) {
        const px = OX + g.x * TILE + TILE / 2;
        const py = OY + g.y * TILE + TILE / 2;
        const frightened = powerTimer > 0;
        const blink = frightened && powerTimer < 2 && Math.floor(mouthTimer) % 2 === 0;
        ctx.fillStyle = frightened ? (blink ? '#f8fafc' : '#2563eb') : g.color;
        ctx.beginPath();
        ctx.arc(px, py - 1, 8, Math.PI, 0);
        ctx.lineTo(px + 8, py + 8);
        ctx.lineTo(px + 4, py + 5);
        ctx.lineTo(px, py + 8);
        ctx.lineTo(px - 4, py + 5);
        ctx.lineTo(px - 8, py + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 4, py - 4, 3, 3);
        ctx.fillRect(px + 1, py - 4, 3, 3);
      }

      // Pac-Noir
      const ppx = OX + pac.x * TILE + TILE / 2;
      const ppy = OY + pac.y * TILE + TILE / 2;
      const angle = Math.atan2(pac.dy, pac.dx);
      const chomp = 0.2 + Math.abs(Math.sin(mouthTimer)) * 0.52;
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(ppx, ppy);
      ctx.arc(ppx, ppy, 8.5, angle + chomp, angle + Math.PI * 2 - chomp);
      ctx.closePath();
      ctx.fill();
    },
  };
}

// --- 2. GALA-STRIKE (Galaga) ---
function createGalaStrikeGame(
  sfx: RetroArcadeSfx,
  isMuted: () => boolean,
  onHud: (hud: HudReadout) => void,
  gameId: ArcadeGameId
) {
  let score = 0;
  let highScore = readHighScore(gameId);
  let lives = 3;
  let wave = 1;
  let status: 'ready' | 'playing' | 'gameover' = 'playing';
  let playerX = CANVAS_W / 2;
  let fireCooldown = 0;
  let invuln = 0;
  let formationClock = 0;

  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: (i * 97) % CANVAS_W,
    y: (i * 53) % CANVAS_H,
    spd: 24 + (i % 4) * 18,
  }));

  interface Alien {
    baseX: number;
    baseY: number;
    x: number;
    y: number;
    row: number;
    alive: boolean;
    diving: boolean;
    diveT: number;
    diveStartX: number;
    diveStartY: number;
  }
  interface Bullet {
    x: number;
    y: number;
    vy: number;
    enemy: boolean;
  }
  interface Boom {
    x: number;
    y: number;
    life: number;
    color: string;
  }

  let aliens: Alien[] = [];
  let bullets: Bullet[] = [];
  let booms: Boom[] = [];
  let diveTimer = 1.6;

  const syncHud = () => {
    highScore = saveHighScore(gameId, score);
    onHud({ score, highScore, lives, wave, status });
  };

  const spawnWave = () => {
    aliens = [];
    bullets = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 7; c++) {
        const bx = 78 + c * 44;
        const by = 48 + r * 36;
        aliens.push({
          baseX: bx,
          baseY: by,
          x: bx,
          y: by,
          row: r,
          alive: true,
          diving: false,
          diveT: 0,
          diveStartX: bx,
          diveStartY: by,
        });
      }
    }
    diveTimer = Math.max(0.7, 1.8 - wave * 0.15);
  };

  const restart = () => {
    score = 0;
    lives = 3;
    wave = 1;
    playerX = CANVAS_W / 2;
    invuln = 1;
    status = 'playing';
    booms = [];
    spawnWave();
    syncHud();
  };

  spawnWave();
  syncHud();

  return {
    restart,
    update(dt: number, input: InputFlags) {
      for (const s of stars) {
        s.y = (s.y + s.spd * dt) % CANVAS_H;
      }
      if (status !== 'playing') {
        if (input.actionJustPressed) restart();
        return;
      }

      formationClock += dt;
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);

      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      playerX = Math.max(24, Math.min(CANVAS_W - 24, playerX + moveDir * 240 * dt));

      if ((input.action || input.up) && fireCooldown <= 0) {
        fireCooldown = 0.22;
        bullets.push({ x: playerX, y: CANVAS_H - 38, vy: -390, enemy: false });
        sfx.play(isMuted(), 880, 0.06, 'square', 320, 0.055);
      }

      diveTimer -= dt;
      if (diveTimer <= 0) {
        const candidates = aliens.filter((a) => a.alive && !a.diving);
        if (candidates.length > 0) {
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          pick.diving = true;
          pick.diveT = 0;
          pick.diveStartX = pick.x;
          pick.diveStartY = pick.y;
          bullets.push({ x: pick.x, y: pick.y + 10, vy: 195 + wave * 12, enemy: true });
        }
        diveTimer = Math.max(0.65, 1.75 - wave * 0.14);
      }

      const swayX = Math.sin(formationClock * 1.7) * 34;
      for (const a of aliens) {
        if (!a.alive) continue;
        if (a.diving) {
          a.diveT += dt * (0.72 + wave * 0.05);
          const t = a.diveT;
          a.x = a.diveStartX + Math.sin(t * Math.PI * 2) * 72 + (playerX - a.diveStartX) * Math.min(1, t * 0.7);
          a.y = a.diveStartY + t * 320;
          if (Math.random() < dt * 0.8) {
            bullets.push({ x: a.x, y: a.y + 8, vy: 225, enemy: true });
          }
          if (a.y > CANVAS_H + 22) {
            a.diving = false;
            a.y = -20;
          }
        } else {
          a.x = a.baseX + swayX;
          a.y += (a.baseY - a.y) * Math.min(1, dt * 4);
        }

        if (invuln <= 0 && Math.hypot(a.x - playerX, a.y - (CANVAS_H - 28)) < 20) {
          a.alive = false;
          lives -= 1;
          invuln = 1.6;
          booms.push({ x: playerX, y: CANVAS_H - 28, life: 0.45, color: '#ff4d7d' });
          sfx.play(isMuted(), 220, 0.25, 'sawtooth', 60, 0.09);
          if (lives <= 0) status = 'gameover';
          syncHud();
        }
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.y += b.vy * dt;
        if (b.y < -16 || b.y > CANVAS_H + 16) {
          bullets.splice(i, 1);
          continue;
        }
        if (!b.enemy) {
          for (const a of aliens) {
            if (a.alive && Math.abs(b.x - a.x) < 16 && Math.abs(b.y - a.y) < 14) {
              a.alive = false;
              bullets.splice(i, 1);
              score += a.diving ? 150 : 80 + (2 - a.row) * 20;
              booms.push({ x: a.x, y: a.y, life: 0.3, color: '#ffd43b' });
              sfx.play(isMuted(), 420, 0.09, 'sawtooth', 120, 0.065);
              syncHud();
              break;
            }
          }
        } else if (invuln <= 0 && Math.abs(b.x - playerX) < 14 && Math.abs(b.y - (CANVAS_H - 28)) < 14) {
          bullets.splice(i, 1);
          lives -= 1;
          invuln = 1.6;
          booms.push({ x: playerX, y: CANVAS_H - 28, life: 0.45, color: '#ff4d7d' });
          sfx.play(isMuted(), 220, 0.25, 'sawtooth', 60, 0.09);
          if (lives <= 0) status = 'gameover';
          syncHud();
        }
      }

      for (let i = booms.length - 1; i >= 0; i--) {
        booms[i].life -= dt;
        if (booms[i].life <= 0) booms.splice(i, 1);
      }

      if (aliens.every((a) => !a.alive)) {
        wave += 1;
        score += 300;
        sfx.play(isMuted(), 520, 0.24, 'square', 980, 0.08);
        spawnWave();
        syncHud();
      }
    },
    render(ctx: CanvasRenderingContext2D) {
      ctx.fillStyle = '#060711';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      for (const s of stars) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.fillRect(s.x, s.y, 1.8, 1.8);
      }

      for (const a of aliens) {
        if (!a.alive) continue;
        const col = a.row === 0 ? '#ff4d7d' : a.row === 1 ? '#fbbf24' : '#38f6ff';
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - 10);
        ctx.lineTo(a.x + 13, a.y + 4);
        ctx.lineTo(a.x + 6, a.y + 9);
        ctx.lineTo(a.x, a.y + 4);
        ctx.lineTo(a.x - 6, a.y + 9);
        ctx.lineTo(a.x - 13, a.y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(a.x - 5, a.y - 2, 3, 3);
        ctx.fillRect(a.x + 2, a.y - 2, 3, 3);
      }

      for (const b of bullets) {
        ctx.fillStyle = b.enemy ? '#ff5f6d' : '#38f6ff';
        ctx.fillRect(b.x - 2, b.y - 6, 4, 12);
      }

      for (const boom of booms) {
        const r = (0.45 - boom.life) * 58;
        ctx.strokeStyle = boom.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(boom.x, boom.y, Math.max(3, r), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Player Starfighter
      if (invuln <= 0 || Math.floor(invuln * 14) % 2 === 0) {
        const py = CANVAS_H - 28;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(playerX, py - 14);
        ctx.lineTo(playerX + 15, py + 10);
        ctx.lineTo(playerX + 5, py + 6);
        ctx.lineTo(playerX, py + 11);
        ctx.lineTo(playerX - 5, py + 6);
        ctx.lineTo(playerX - 15, py + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff4d7d';
        ctx.fillRect(playerX - 3, py - 4, 6, 7);
      }
    },
  };
}

// --- 3. NEON BREAKER (Breakout / Arkanoid) ---
function createBrickBreakerGame(
  sfx: RetroArcadeSfx,
  isMuted: () => boolean,
  onHud: (hud: HudReadout) => void,
  gameId: ArcadeGameId
) {
  let score = 0;
  let highScore = readHighScore(gameId);
  let lives = 3;
  let wave = 1;
  let status: 'ready' | 'playing' | 'gameover' = 'playing';

  const paddleW = 76;
  let paddleX = CANVAS_W / 2;
  let ballAttached = true;
  let bx = paddleX;
  let by = CANVAS_H - 36;
  let bvx = 165;
  let bvy = -225;

  interface Brick {
    x: number;
    y: number;
    w: number;
    h: number;
    hp: number;
    color: string;
  }
  let bricks: Brick[] = [];

  const syncHud = () => {
    highScore = saveHighScore(gameId, score);
    onHud({ score, highScore, lives, wave, status });
  };

  const buildBricks = () => {
    bricks = [];
    const colors = ['#f472b6', '#a855f7', '#38bdf8', '#34d399', '#fbbf24'];
    const cols = 8;
    const bw = 44;
    const bh = 16;
    const gap = 5;
    const startX = Math.floor((CANVAS_W - (cols * bw + (cols - 1) * gap)) / 2);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < cols; c++) {
        bricks.push({
          x: startX + c * (bw + gap),
          y: 40 + r * (bh + gap),
          w: bw,
          h: bh,
          hp: r === 0 ? 2 : 1,
          color: colors[r],
        });
      }
    }
    ballAttached = true;
  };

  const restart = () => {
    score = 0;
    lives = 3;
    wave = 1;
    paddleX = CANVAS_W / 2;
    status = 'playing';
    buildBricks();
    syncHud();
  };

  buildBricks();
  syncHud();

  return {
    restart,
    update(dt: number, input: InputFlags) {
      if (status !== 'playing') {
        if (input.actionJustPressed) restart();
        return;
      }
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      paddleX = Math.max(paddleW / 2 + 8, Math.min(CANVAS_W - paddleW / 2 - 8, paddleX + dir * 290 * dt));

      if (ballAttached) {
        bx = paddleX;
        by = CANVAS_H - 36;
        if (input.actionJustPressed || input.up) {
          ballAttached = false;
          const spd = 250 + Math.min(90, (wave - 1) * 20);
          bvx = (dir !== 0 ? dir : Math.random() > 0.5 ? 1 : -1) * spd * 0.65;
          bvy = -spd;
          sfx.play(isMuted(), 540, 0.08, 'triangle', 740, 0.06);
        }
        return;
      }

      bx += bvx * dt;
      by += bvy * dt;

      if (bx < 7) {
        bx = 7;
        bvx = Math.abs(bvx);
        sfx.play(isMuted(), 320, 0.04, 'triangle', undefined, 0.04);
      } else if (bx > CANVAS_W - 7) {
        bx = CANVAS_W - 7;
        bvx = -Math.abs(bvx);
        sfx.play(isMuted(), 320, 0.04, 'triangle', undefined, 0.04);
      }
      if (by < 7) {
        by = 7;
        bvy = Math.abs(bvy);
        sfx.play(isMuted(), 360, 0.04, 'triangle', undefined, 0.04);
      }

      // Paddle bounce
      const py = CANVAS_H - 26;
      if (bvy > 0 && by >= py - 7 && by <= py + 8 && Math.abs(bx - paddleX) <= paddleW / 2 + 6) {
        const hitRatio = (bx - paddleX) / (paddleW / 2);
        const speed = Math.min(410, Math.hypot(bvx, bvy) * 1.015);
        const angle = hitRatio * 1.05;
        bvx = Math.sin(angle) * speed;
        bvy = -Math.cos(angle) * speed;
        by = py - 8;
        sfx.play(isMuted(), 480, 0.06, 'square', 620, 0.05);
      }

      // Brick collisions
      for (let i = bricks.length - 1; i >= 0; i--) {
        const br = bricks[i];
        if (bx + 6 > br.x && bx - 6 < br.x + br.w && by + 6 > br.y && by - 6 < br.y + br.h) {
          br.hp -= 1;
          bvy = -bvy;
          if (br.hp <= 0) {
            bricks.splice(i, 1);
            score += 50;
            sfx.play(isMuted(), 680, 0.07, 'square', 920, 0.06);
          } else {
            score += 20;
            sfx.play(isMuted(), 420, 0.06, 'square', 520, 0.05);
          }
          syncHud();
          break;
        }
      }

      if (bricks.length === 0) {
        wave += 1;
        score += 300;
        sfx.play(isMuted(), 540, 0.25, 'square', 1080, 0.08);
        buildBricks();
        syncHud();
        return;
      }

      if (by > CANVAS_H + 14) {
        lives -= 1;
        sfx.play(isMuted(), 240, 0.24, 'sawtooth', 85, 0.08);
        if (lives <= 0) {
          status = 'gameover';
        } else {
          ballAttached = true;
        }
        syncHud();
      }
    },
    render(ctx: CanvasRenderingContext2D) {
      ctx.fillStyle = '#090614';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      for (const br of bricks) {
        ctx.fillStyle = br.hp > 1 ? '#e2e8f0' : br.color;
        ctx.fillRect(br.x, br.y, br.w, br.h);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(br.x, br.y, br.w, 4);
      }

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(paddleX - paddleW / 2, CANVAS_H - 26, paddleW, 10);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(paddleX - paddleW / 2 + 4, CANVAS_H - 24, paddleW - 8, 6);

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
      ctx.fill();

      if (ballAttached) {
        ctx.fillStyle = 'rgba(248,250,252,0.82)';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PRESS LAUNCH / SPACE TO SERVE', CANVAS_W / 2, CANVAS_H - 58);
      }
    },
  };
}

// --- 4. VIPER RUN (Snake) ---
function createSnakeNeonGame(
  sfx: RetroArcadeSfx,
  isMuted: () => boolean,
  onHud: (hud: HudReadout) => void,
  gameId: ArcadeGameId
) {
  const COLS = 21;
  const ROWS = 17;
  const CELL = 20;
  let score = 0;
  let highScore = readHighScore(gameId);
  let status: 'ready' | 'playing' | 'gameover' = 'playing';
  let snake: Array<{ x: number; y: number }> = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 15, y: 8 };
  let tickAcc = 0;
  let clock = 0;

  const syncHud = () => {
    highScore = saveHighScore(gameId, score);
    onHud({ score, highScore, lives: status === 'gameover' ? 0 : 1, wave: 1 + Math.floor(score / 100), status });
  };

  const spawnFood = () => {
    for (let tries = 0; tries < 60; tries++) {
      const fx = Math.floor(Math.random() * COLS);
      const fy = Math.floor(Math.random() * ROWS);
      if (!snake.some((s) => s.x === fx && s.y === fy)) {
        food = { x: fx, y: fy };
        return;
      }
    }
  };

  const restart = () => {
    score = 0;
    status = 'playing';
    snake = [
      { x: 9, y: 8 },
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    tickAcc = 0;
    spawnFood();
    syncHud();
  };

  restart();

  return {
    restart,
    update(dt: number, input: InputFlags) {
      clock += dt;
      if (status !== 'playing') {
        if (input.actionJustPressed) restart();
        return;
      }
      if (input.up && dir.y === 0) nextDir = { x: 0, y: -1 };
      else if (input.down && dir.y === 0) nextDir = { x: 0, y: 1 };
      else if (input.left && dir.x === 0) nextDir = { x: -1, y: 0 };
      else if (input.right && dir.x === 0) nextDir = { x: 1, y: 0 };

      const tickRate = Math.max(0.068, 0.135 - Math.floor(score / 50) * 0.008);
      tickAcc += dt;
      if (tickAcc < tickRate) return;
      tickAcc -= tickRate;

      dir = nextDir;
      const head = {
        x: (snake[0].x + dir.x + COLS) % COLS,
        y: (snake[0].y + dir.y + ROWS) % ROWS,
      };
      if (snake.some((s) => s.x === head.x && s.y === head.y)) {
        status = 'gameover';
        sfx.play(isMuted(), 220, 0.28, 'sawtooth', 75, 0.09);
        syncHud();
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 25;
        sfx.play(isMuted(), 580, 0.08, 'square', 920, 0.06);
        spawnFood();
        syncHud();
      } else {
        snake.pop();
      }
    },
    render(ctx: CanvasRenderingContext2D) {
      ctx.fillStyle = '#06110e';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.09)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(x * CELL, 0);
        ctx.lineTo(x * CELL, CANVAS_H);
        ctx.stroke();
      }
      for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * CELL);
        ctx.lineTo(CANVAS_W, y * CELL);
        ctx.stroke();
      }

      // Apple
      const pulse = 6.5 + Math.sin(clock * 7) * 1.4;
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, pulse, 0, Math.PI * 2);
      ctx.fill();

      // Snake
      for (let i = snake.length - 1; i >= 0; i--) {
        const seg = snake[i];
        ctx.fillStyle = i === 0 ? '#a7f3d0' : '#34d399';
        ctx.fillRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4);
      }
    },
  };
}

// --- 5. STAR DRIFT (Asteroids) ---
function createAsteroidDriftGame(
  sfx: RetroArcadeSfx,
  isMuted: () => boolean,
  onHud: (hud: HudReadout) => void,
  gameId: ArcadeGameId
) {
  let score = 0;
  let highScore = readHighScore(gameId);
  let lives = 3;
  let wave = 1;
  let status: 'ready' | 'playing' | 'gameover' = 'playing';

  const ship = { x: CANVAS_W / 2, y: CANVAS_H / 2, vx: 0, vy: 0, angle: -Math.PI / 2, invuln: 1.5 };
  let fireCd = 0;
  interface Rock {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    rot: number;
    vrot: number;
  }
  interface Shot {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
  }
  let rocks: Rock[] = [];
  let shots: Shot[] = [];

  const syncHud = () => {
    highScore = saveHighScore(gameId, score);
    onHud({ score, highScore, lives, wave, status });
  };

  const spawnRocks = (count: number) => {
    rocks = [];
    for (let i = 0; i < count; i++) {
      const edge = i % 4;
      const x = edge === 0 ? 20 : edge === 1 ? CANVAS_W - 20 : Math.random() * CANVAS_W;
      const y = edge === 2 ? 20 : edge === 3 ? CANVAS_H - 20 : Math.random() * CANVAS_H;
      const a = Math.random() * Math.PI * 2;
      const spd = 42 + Math.random() * 48 + wave * 6;
      rocks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 26,
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 1.8,
      });
    }
  };

  const restart = () => {
    score = 0;
    lives = 3;
    wave = 1;
    status = 'playing';
    ship.x = CANVAS_W / 2;
    ship.y = CANVAS_H / 2;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.invuln = 1.6;
    shots = [];
    spawnRocks(4);
    syncHud();
  };

  restart();

  return {
    restart,
    update(dt: number, input: InputFlags) {
      if (status !== 'playing') {
        if (input.actionJustPressed) restart();
        return;
      }
      if (ship.invuln > 0) ship.invuln = Math.max(0, ship.invuln - dt);
      if (fireCd > 0) fireCd = Math.max(0, fireCd - dt);

      if (input.left) ship.angle -= 3.8 * dt;
      if (input.right) ship.angle += 3.8 * dt;
      if (input.up) {
        ship.vx += Math.cos(ship.angle) * 260 * dt;
        ship.vy += Math.sin(ship.angle) * 260 * dt;
      }
      ship.vx *= Math.exp(-1.1 * dt);
      ship.vy *= Math.exp(-1.1 * dt);
      ship.x = (ship.x + ship.vx * dt + CANVAS_W) % CANVAS_W;
      ship.y = (ship.y + ship.vy * dt + CANVAS_H) % CANVAS_H;

      if (input.action && fireCd <= 0) {
        fireCd = 0.2;
        shots.push({
          x: ship.x + Math.cos(ship.angle) * 14,
          y: ship.y + Math.sin(ship.angle) * 14,
          vx: Math.cos(ship.angle) * 380 + ship.vx * 0.25,
          vy: Math.sin(ship.angle) * 380 + ship.vy * 0.25,
          life: 0.9,
        });
        sfx.play(isMuted(), 780, 0.06, 'square', 240, 0.05);
      }

      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.x = (s.x + s.vx * dt + CANVAS_W) % CANVAS_W;
        s.y = (s.y + s.vy * dt + CANVAS_H) % CANVAS_H;
        s.life -= dt;
        if (s.life <= 0) shots.splice(i, 1);
      }

      for (let i = rocks.length - 1; i >= 0; i--) {
        const r = rocks[i];
        r.x = (r.x + r.vx * dt + CANVAS_W) % CANVAS_W;
        r.y = (r.y + r.vy * dt + CANVAS_H) % CANVAS_H;
        r.rot += r.vrot * dt;

        let hit = false;
        for (let j = shots.length - 1; j >= 0; j--) {
          if (Math.hypot(shots[j].x - r.x, shots[j].y - r.y) < r.r + 3) {
            shots.splice(j, 1);
            hit = true;
            break;
          }
        }
        if (hit) {
          rocks.splice(i, 1);
          score += r.r >= 22 ? 40 : r.r >= 14 ? 70 : 120;
          sfx.play(isMuted(), 300, 0.1, 'sawtooth', 90, 0.065);
          if (r.r > 13) {
            for (let k = 0; k < 2; k++) {
              const a = Math.random() * Math.PI * 2;
              const spd = 68 + Math.random() * 60;
              rocks.push({
                x: r.x,
                y: r.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                r: r.r * 0.58,
                rot: 0,
                vrot: (Math.random() - 0.5) * 3,
              });
            }
          }
          syncHud();
          continue;
        }

        if (ship.invuln <= 0 && Math.hypot(ship.x - r.x, ship.y - r.y) < r.r + 9) {
          lives -= 1;
          ship.x = CANVAS_W / 2;
          ship.y = CANVAS_H / 2;
          ship.vx = 0;
          ship.vy = 0;
          ship.invuln = 2.0;
          sfx.play(isMuted(), 190, 0.28, 'sawtooth', 55, 0.09);
          if (lives <= 0) status = 'gameover';
          syncHud();
        }
      }

      if (rocks.length === 0) {
        wave += 1;
        score += 250;
        sfx.play(isMuted(), 520, 0.22, 'square', 960, 0.08);
        spawnRocks(Math.min(8, 3 + wave));
        syncHud();
      }
    },
    render(ctx: CanvasRenderingContext2D) {
      ctx.fillStyle = '#050811';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      for (const r of rocks) {
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.rot);
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const ang = (k / 7) * Math.PI * 2;
          const rad = r.r * (k % 2 === 0 ? 1 : 0.78);
          if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#38bdf8';
      for (const s of shots) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      if (ship.invuln <= 0 || Math.floor(ship.invuln * 12) % 2 === 0) {
        ctx.save();
        ctx.translate(ship.x, ship.y);
        ctx.rotate(ship.angle);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-11, -9);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-11, 9);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    },
  };
}

export function ArcadeCabinetModal({ cabinet, muted, onClose }: ArcadeCabinetModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [localMuted, setLocalMuted] = useState(muted);
  const mutedRef = useRef(localMuted);
  mutedRef.current = localMuted;

  const [hud, setHud] = useState<HudReadout>({
    score: 0,
    highScore: 0,
    lives: 3,
    wave: 1,
    status: 'playing',
  });

  const inputRef = useRef<InputFlags>({
    left: false,
    right: false,
    up: false,
    down: false,
    action: false,
    actionJustPressed: false,
  });
  const restartRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setLocalMuted(muted);
  }, [muted]);

  const setControl = useCallback(
    (key: 'left' | 'right' | 'up' | 'down' | 'action', pressed: boolean) => {
      if (key === 'action' && pressed && !inputRef.current.action) {
        inputRef.current.actionJustPressed = true;
      }
      inputRef.current[key] = pressed;
    },
    []
  );

  useEffect(() => {
    if (!cabinet) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    inputRef.current = {
      left: false,
      right: false,
      up: false,
      down: false,
      action: false,
      actionJustPressed: false,
    };

    const sfx = new RetroArcadeSfx();
    const getMuted = () => mutedRef.current;

    const game =
      cabinet.id === 'pac_noir'
        ? createPacNoirGame(sfx, getMuted, setHud, cabinet.id)
        : cabinet.id === 'gala_strike'
          ? createGalaStrikeGame(sfx, getMuted, setHud, cabinet.id)
          : cabinet.id === 'brick_breaker'
            ? createBrickBreakerGame(sfx, getMuted, setHud, cabinet.id)
            : cabinet.id === 'snake_neon'
              ? createSnakeNeonGame(sfx, getMuted, setHud, cabinet.id)
              : createAsteroidDriftGame(sfx, getMuted, setHud, cabinet.id);

    restartRef.current = game.restart;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (
        e.code === 'ArrowLeft' ||
        e.code === 'KeyA' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyW' ||
        e.code === 'ArrowDown' ||
        e.code === 'KeyS' ||
        e.code === 'Space' ||
        e.code === 'KeyJ' ||
        e.code === 'KeyZ' ||
        e.code === 'Enter'
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setControl('left', true);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setControl('right', true);
      if (e.code === 'ArrowUp' || e.code === 'KeyW') setControl('up', true);
      if (e.code === 'ArrowDown' || e.code === 'KeyS') setControl('down', true);
      if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'Enter') {
        setControl('action', true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setControl('left', false);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setControl('right', false);
      if (e.code === 'ArrowUp' || e.code === 'KeyW') setControl('up', false);
      if (e.code === 'ArrowDown' || e.code === 'KeyS') setControl('down', false);
      if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'Enter') {
        setControl('action', false);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);

    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      game.update(dt, inputRef.current);
      inputRef.current.actionJustPressed = false;
      game.render(ctx);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [cabinet, onClose, setControl]);

  if (!cabinet) return null;

  const dpadBtn = (
    dir: 'up' | 'down' | 'left' | 'right',
    label: string,
    extraClass = ''
  ) => (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        setControl(dir, true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        setControl(dir, false);
      }}
      onPointerLeave={() => setControl(dir, false)}
      onPointerCancel={() => setControl(dir, false)}
      className={`touch-none select-none flex items-center justify-center rounded-sm bg-[#0f1224] border border-[#00e5ff]/25 text-[#eef2f8] font-bold text-base hover:border-[#00e5ff]/60 active:bg-[#00e5ff]/25 active:scale-95 transition-transform cursor-pointer ${extraClass}`}
      aria-label={dir}
    >
      {label}
    </button>
  );

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#04040a]/90 backdrop-blur-md safe-zone-frame">
      <div
        className="relative flex flex-col w-full max-w-[780px] max-h-full rounded-sm bg-[#070812] border overflow-hidden"
        style={{
          borderColor: cabinet.marqueeAccent,
          boxShadow: `0 24px 64px rgba(0,0,0,0.92), 0 0 38px ${cabinet.marqueeAccent}38`,
        }}
      >
        {/* Top neon accent bar */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${cabinet.marqueeAccent} 50%, transparent 100%)`,
          }}
        />

        {/* Cabinet Marquee Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0b0d1b] border-b border-[#eef2f8]/12">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="font-display px-2 py-0.5 text-[11px] font-bold tracking-[0.2em] uppercase text-[#05050a] rounded-[2px] shrink-0"
              style={{ backgroundColor: cabinet.marqueeAccent }}
            >
              ARCADE
            </span>
            <div className="truncate">
              <h2
                className="font-display text-base sm:text-lg font-bold tracking-[0.14em] uppercase leading-tight"
                style={{
                  color: cabinet.marqueeAccent,
                  textShadow: `0 0 14px ${cabinet.marqueeAccent}66`,
                }}
              >
                {cabinet.title}
              </h2>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#8d98b0]">
                {cabinet.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 text-xs font-mono tabular-nums text-[#eef2f8]">
            <div className="text-right">
              <div className="text-[9px] tracking-[0.18em] text-[#7c87a0]">SCORE</div>
              <div className="font-bold text-sm text-[#eef2f8]">
                {hud.score.toString().padStart(5, '0')}
              </div>
            </div>
            <div className="hidden sm:block text-right">
              <div className="text-[9px] tracking-[0.18em] text-[#7c87a0] flex items-center gap-1 justify-end">
                <Trophy className="w-2.5 h-2.5 text-[#f5b841]" /> HI
              </div>
              <div className="font-bold text-sm text-[#f5b841]">
                {hud.highScore.toString().padStart(5, '0')}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] tracking-[0.18em] text-[#7c87a0]">LIVES</div>
              <div className="font-bold text-sm text-[#ff1e56]">
                {'♥'.repeat(Math.max(0, hud.lives)) || '0'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLocalMuted((m) => !m)}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-sm bg-[#121528] border border-[#eef2f8]/15 text-[#eef2f8] hover:border-[#00e5ff]/55 cursor-pointer"
              aria-label={localMuted ? 'Unmute arcade sound' : 'Mute arcade sound'}
            >
              {localMuted ? (
                <VolumeX className="w-4 h-4 text-[#7c87a0]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#00e5ff]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => restartRef.current?.()}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-sm bg-[#121528] border border-[#eef2f8]/15 text-[#eef2f8] hover:border-[#00e5ff]/55 cursor-pointer"
              aria-label="Restart mini-game"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-[#ff1e56] hover:bg-[#ff386b] text-white font-display text-xs font-bold tracking-[0.14em] uppercase cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> EXIT
            </button>
          </div>
        </div>

        {/* Play Deck: Touch D-Pad + CRT Viewport + Touch Action */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 px-2 sm:px-4 py-2.5 sm:py-3 bg-[#05060e]">
          {/* Left Touch D-Pad */}
          <div className="grid grid-cols-3 grid-rows-3 gap-1 w-[108px] h-[108px] sm:w-[126px] sm:h-[126px] shrink-0">
            <div />
            {dpadBtn('up', '▲')}
            <div />
            {dpadBtn('left', '◀')}
            <div className="rounded-sm bg-[#090b17] border border-[#eef2f8]/10" />
            {dpadBtn('right', '▶')}
            <div />
            {dpadBtn('down', '▼')}
            <div />
          </div>

          {/* CRT Screen */}
          <div className="relative flex-1 flex items-center justify-center min-w-0">
            <div
              className="relative w-full max-w-[420px] aspect-[420/340] rounded-sm border bg-[#030308] overflow-hidden shadow-inner"
              style={{
                borderColor: `${cabinet.marqueeAccent}55`,
                boxShadow: `inset 0 0 24px rgba(0,0,0,0.95), 0 0 18px ${cabinet.marqueeAccent}22`,
              }}
            >
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="block w-full h-full touch-none select-none"
              />
              {/* Subtle CRT scanlines + glass edge sheen */}
              <div
                className="pointer-events-none absolute inset-0 opacity-22"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(0,0,0,0.48) 0px, rgba(0,0,0,0.48) 1px, transparent 1px, transparent 3px)',
                }}
              />
              {hud.status === 'gameover' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#04040a]/84 backdrop-blur-[2px] px-4 text-center">
                  <div
                    className="font-display text-2xl sm:text-3xl font-bold tracking-[0.2em] text-[#ff1e56] uppercase"
                    style={{ textShadow: '0 0 18px rgba(255,30,86,0.75)' }}
                  >
                    GAME OVER
                  </div>
                  <div className="mt-1.5 text-xs font-mono tabular-nums text-[#dce4f5]">
                    SCORE {hud.score} · BEST {hud.highScore}
                  </div>
                  <button
                    type="button"
                    onClick={() => restartRef.current?.()}
                    className="mt-4 min-h-[44px] px-5 py-2 rounded-sm font-display font-bold text-sm tracking-[0.18em] uppercase text-[#05050a] cursor-pointer"
                    style={{
                      backgroundColor: cabinet.marqueeAccent,
                      boxShadow: `0 0 20px ${cabinet.marqueeAccent}55`,
                    }}
                  >
                    PLAY AGAIN
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Touch Action Button */}
          <div className="flex flex-col items-center justify-center w-[94px] sm:w-[116px] shrink-0 gap-2">
            {cabinet.usesActionButton ? (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setControl('action', true);
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  setControl('action', false);
                }}
                onPointerLeave={() => setControl('action', false)}
                onPointerCancel={() => setControl('action', false)}
                className="touch-none select-none w-[78px] h-[78px] sm:w-[88px] sm:h-[88px] rounded-full border-2 text-[#05050a] font-display font-bold text-sm tracking-[0.16em] uppercase shadow-lg active:scale-95 transition-transform cursor-pointer"
                style={{
                  backgroundColor: cabinet.marqueeAccent,
                  borderColor: '#eef2f8',
                  boxShadow: `0 0 26px ${cabinet.marqueeAccent}66`,
                }}
              >
                {cabinet.actionLabel ?? 'ACTION'}
              </button>
            ) : (
              <div className="text-center px-1">
                <div className="font-display text-xs font-bold tracking-[0.18em] uppercase text-[#00e5ff]">
                  STEER
                </div>
                <div className="mt-1 text-[10px] font-mono text-[#a8b5cf]">
                  WASD / ARROWS / D-PAD
                </div>
              </div>
            )}
            <span className="hidden sm:block text-[9px] font-mono tracking-[0.14em] uppercase text-[#7c87a0] text-center">
              {cabinet.usesActionButton ? 'SPACE / TAP' : 'ESC TO EXIT'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
