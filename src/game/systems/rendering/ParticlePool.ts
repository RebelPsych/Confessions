import { Vec3 } from '../../core/types';

export type ParticleKind =
  | 'dot'
  | 'spark'
  | 'ring'
  | 'bw_flash'
  | 'bw_spark'
  | 'noir_slash'
  | 'noir_ember';

export interface Particle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  secondaryColor: string;
  gravity: number;
}

export interface SmokeTrailParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startSize: number;
  endSize: number;
  swirlPhase: number;
  swirlAmp: number;
  alpha: number;
  tint: string;
}

export interface RainStreak {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  lineWidth: number;
  alpha: number;
  foreground: boolean;
  splashY: number;
  colorSlot: number; // 0 = local neon, 1 = cyan rain highlight, 2 = cool silver rain
}

export interface RainSplash {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  neonTinted: boolean;
}

/**
 * Zero-allocation object pool for stylized Google Play-compliant combat hit particles,
 * bold B&W graphic comic sparks, neon kinetic slash ribbons, shock rings, smoke trails, and rain streaks.
 */
export class ParticlePool {
  private pool: Particle[];
  private particleCursor = 0;

  private smokePool: SmokeTrailParticle[];
  private smokeCursor = 0;

  private rainPool: RainStreak[];
  private splashPool: RainSplash[];
  private splashCursor = 0;
  private rainInitialized = false;
  private rainWidth = 1280;
  private rainHeight = 720;

  constructor(hitCapacity = 240, smokeCapacity = 128, rainCapacity = 150, splashCapacity = 48) {
    this.pool = Array.from({ length: hitCapacity }, () => ({
      active: false,
      kind: 'dot' as ParticleKind,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.3,
      size: 4,
      rotation: 0,
      vRot: 0,
      color: '#eef2f8',
      secondaryColor: '#05050a',
      gravity: 0,
    }));

    this.smokePool = Array.from({ length: smokeCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      startSize: 4,
      endSize: 16,
      swirlPhase: 0,
      swirlAmp: 12,
      alpha: 0.55,
      tint: '220, 226, 240',
    }));

    this.rainPool = Array.from({ length: rainCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      length: 18,
      lineWidth: 1,
      alpha: 0.2,
      foreground: false,
      splashY: 660,
      colorSlot: 2,
    }));

    this.splashPool = Array.from({ length: splashCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      life: 0,
      maxLife: 0.24,
      maxRadius: 8,
      neonTinted: false,
    }));
  }

  private acquireParticle(): Particle {
    const len = this.pool.length;
    for (let step = 0; step < len; step++) {
      const idx = (this.particleCursor + step) % len;
      if (!this.pool[idx].active) {
        this.particleCursor = (idx + 1) % len;
        return this.pool[idx];
      }
    }
    const recycled = this.pool[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % len;
    return recycled;
  }

  private acquireSmoke(): SmokeTrailParticle {
    const len = this.smokePool.length;
    for (let step = 0; step < len; step++) {
      const idx = (this.smokeCursor + step) % len;
      if (!this.smokePool[idx].active) {
        this.smokeCursor = (idx + 1) % len;
        return this.smokePool[idx];
      }
    }
    const recycled = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % len;
    return recycled;
  }

  private acquireSplash(): RainSplash {
    const len = this.splashPool.length;
    for (let step = 0; step < len; step++) {
      const idx = (this.splashCursor + step) % len;
      if (!this.splashPool[idx].active) {
        this.splashCursor = (idx + 1) % len;
        return this.splashPool[idx];
      }
    }
    const recycled = this.splashPool[this.splashCursor];
    this.splashCursor = (this.splashCursor + 1) % len;
    return recycled;
  }

  emitBurst(
    origin: Vec3,
    count: number,
    options: {
      color: string;
      secondaryColor?: string;
      kind?: ParticleKind;
      speedMin?: number;
      speedMax?: number;
      sizeMin?: number;
      sizeMax?: number;
      lifeMin?: number;
      lifeMax?: number;
      gravity?: number;
      spreadY?: number;
      dirX?: number;
    }
  ): void {
    const kind = options.kind ?? 'dot';
    const speedMin = options.speedMin ?? 45;
    const speedMax = options.speedMax ?? 190;
    const sizeMin = options.sizeMin ?? 2.5;
    const sizeMax = options.sizeMax ?? 5.5;
    const lifeMin = options.lifeMin ?? 0.16;
    const lifeMax = options.lifeMax ?? 0.36;
    const gravity = options.gravity ?? 280;
    const spreadY = options.spreadY ?? 1;
    const secondary = options.secondaryColor ?? '#05050a';

    for (let n = 0; n < count; n++) {
      const p = this.acquireParticle();
      let angle: number;
      if (options.dirX !== undefined && options.dirX !== 0) {
        const base = options.dirX > 0 ? 0 : Math.PI;
        angle = base + (Math.random() - 0.5) * 1.45;
      } else {
        angle = Math.random() * Math.PI * 2;
      }
      const speed = speedMin + Math.random() * (speedMax - speedMin);

      p.active = true;
      p.kind = kind;
      p.x = origin.x + (Math.random() - 0.5) * 8;
      p.y = origin.y + (Math.random() - 0.5) * 8;
      p.z = origin.z;
      p.vx = Math.cos(angle) * speed;
      p.vy =
        options.dirX !== undefined
          ? Math.sin(angle) * speed * spreadY + 55
          : Math.abs(Math.sin(angle)) * speed * spreadY + 35;
      p.vz = (Math.random() - 0.5) * 40;
      p.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      p.life = p.maxLife;
      p.size = sizeMin + Math.random() * (sizeMax - sizeMin);
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 14;
      p.color = options.color;
      p.secondaryColor = secondary;
      p.gravity = gravity;
    }
  }

  emitImpactRing(origin: Vec3, color: string, maxRadius = 46, duration = 0.22): void {
    const p = this.acquireParticle();
    p.active = true;
    p.kind = 'ring';
    p.x = origin.x;
    p.y = origin.y;
    p.z = origin.z;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.maxLife = duration;
    p.life = duration;
    p.size = maxRadius;
    p.rotation = 0;
    p.vRot = 0;
    p.color = color;
    p.secondaryColor = '#ffffff';
    p.gravity = 0;
  }

  /**
   * Emits a bold, Google Play-compliant Neo-Noir Graphic-Novel Heavy Impact combo:
   * - High-contrast black-and-white graphic comic starburst flash
   * - Sharp alternating white/ink-black kinetic spark shards
   * - Stylized neon-crimson / electric-cyan graphic impact lines & ember sparks (zero gore)
   */
  emitHeavyImpact(
    origin: Vec3,
    strikeDirX: number,
    intensity = 1,
    includeStylizedAccent = true
  ): void {
    const clamped = Math.max(0.55, Math.min(1.65, intensity));

    // 1. Instant 2-3 frame bold B&W comic starburst flash
    const flash = this.acquireParticle();
    flash.active = true;
    flash.kind = 'bw_flash';
    flash.x = origin.x;
    flash.y = origin.y;
    flash.z = origin.z + 2;
    flash.vx = 0;
    flash.vy = 0;
    flash.vz = 0;
    flash.maxLife = 0.11 + 0.03 * clamped;
    flash.life = flash.maxLife;
    flash.size = 34 * clamped;
    flash.rotation = (Math.random() - 0.5) * 0.8;
    flash.vRot = (strikeDirX >= 0 ? 1 : -1) * 3.5;
    flash.color = '#ffffff';
    flash.secondaryColor = '#05050a';
    flash.gravity = 0;

    // 2. Bold alternating black-and-white graphic hit spark shards
    const sparkCount = Math.round(12 * clamped);
    for (let i = 0; i < sparkCount; i++) {
      const p = this.acquireParticle();
      const angle = Math.random() * Math.PI * 2;
      const speed = (175 + Math.random() * 265) * clamped;
      const isWhiteLead = i % 3 !== 0;

      p.active = true;
      p.kind = 'bw_spark';
      p.x = origin.x;
      p.y = origin.y;
      p.z = origin.z + 1;
      p.vx = Math.cos(angle) * speed + strikeDirX * 70;
      p.vy = Math.sin(angle) * speed * 0.85 + 36;
      p.vz = (Math.random() - 0.5) * 32;
      p.maxLife = 0.13 + Math.random() * 0.14;
      p.life = p.maxLife;
      p.size = (6 + Math.random() * 9) * clamped;
      p.rotation = Math.atan2(-p.vy, p.vx);
      p.vRot = 0;
      p.color = isWhiteLead ? '#ffffff' : '#06060b';
      p.secondaryColor = isWhiteLead ? '#05050a' : '#ffffff';
      p.gravity = 220;
    }

    // 3. Stylized graphic-novel neon impact streaks & kinetic sparks (non-realistic, non-gore)
    if (includeStylizedAccent) {
      const streakCount = Math.round(8 * clamped);
      const dir = strikeDirX !== 0 ? Math.sign(strikeDirX) : 1;
      for (let i = 0; i < streakCount; i++) {
        const p = this.acquireParticle();
        const spread = (Math.random() - 0.5) * 1.45;
        const baseAngle = dir > 0 ? spread : Math.PI - spread;
        const speed = (180 + Math.random() * 240) * clamped;

        p.active = true;
        p.kind = 'noir_slash';
        p.x = origin.x + dir * 4;
        p.y = origin.y + (Math.random() - 0.5) * 14;
        p.z = origin.z + 1;
        p.vx = Math.cos(baseAngle) * speed;
        p.vy = Math.sin(baseAngle) * speed + 45 * clamped;
        p.vz = (Math.random() - 0.5) * 34;
        p.maxLife = 0.16 + Math.random() * 0.14;
        p.life = p.maxLife;
        p.size = (3.2 + Math.random() * 3.0) * Math.min(1.25, clamped);
        p.rotation = 0;
        p.vRot = 0;
        // Electric neo-noir magenta-rose, amber gold, and cyan comic impact lines
        p.color = i % 3 === 0 ? '#ff2ea8' : i % 3 === 1 ? '#f5b841' : '#00e5ff';
        p.secondaryColor = '#05050a';
        p.gravity = 160;
      }

      const emberCount = Math.round(7 * clamped);
      for (let i = 0; i < emberCount; i++) {
        const p = this.acquireParticle();
        const angle = Math.random() * Math.PI * 2;
        const speed = (95 + Math.random() * 165) * clamped;

        p.active = true;
        p.kind = 'noir_ember';
        p.x = origin.x;
        p.y = origin.y;
        p.z = origin.z;
        p.vx = Math.cos(angle) * speed + dir * 40;
        p.vy = Math.sin(angle) * speed * 0.75 + 50;
        p.vz = (Math.random() - 0.5) * 30;
        p.maxLife = 0.18 + Math.random() * 0.18;
        p.life = p.maxLife;
        p.size = 2.4 + Math.random() * 2.6;
        p.rotation = Math.random() * Math.PI;
        p.vRot = (Math.random() - 0.5) * 12;
        p.color = i % 2 === 0 ? '#ffffff' : '#ff6ec7';
        p.secondaryColor = '#05050a';
        p.gravity = 210;
      }
    }
  }

  /**
   * Spawns pooled drifting smoke trail wisps (cigarette curls, exhale plumes, steam).
   */
  emitSmokeTrail(
    origin: Vec3,
    count: number,
    options?: {
      driftX?: number;
      riseSpeedMin?: number;
      riseSpeedMax?: number;
      startSize?: number;
      endSize?: number;
      lifeMin?: number;
      lifeMax?: number;
      alpha?: number;
      tint?: string;
    }
  ): void {
    const driftX = options?.driftX ?? 8;
    const riseMin = options?.riseSpeedMin ?? 24;
    const riseMax = options?.riseSpeedMax ?? 52;
    const startSize = options?.startSize ?? 3.5;
    const endSize = options?.endSize ?? 16;
    const lifeMin = options?.lifeMin ?? 0.72;
    const lifeMax = options?.lifeMax ?? 1.38;
    const alpha = options?.alpha ?? 0.46;
    const tint = options?.tint ?? '218, 226, 242';

    for (let i = 0; i < count; i++) {
      const s = this.acquireSmoke();
      s.active = true;
      s.x = origin.x + (Math.random() - 0.5) * 6;
      s.y = origin.y + (Math.random() - 0.5) * 4;
      s.z = origin.z + 1;
      s.vx = driftX + (Math.random() - 0.5) * 14;
      s.vy = riseMin + Math.random() * (riseMax - riseMin);
      s.vz = (Math.random() - 0.5) * 6;
      s.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      s.life = s.maxLife;
      s.startSize = startSize * (0.85 + Math.random() * 0.35);
      s.endSize = endSize * (0.8 + Math.random() * 0.45);
      s.swirlPhase = Math.random() * Math.PI * 2;
      s.swirlAmp = 10 + Math.random() * 14;
      s.alpha = alpha * (0.8 + Math.random() * 0.35);
      s.tint = tint;
    }
  }

  /**
   * Initializes and advances the persistent object-pooled rain streak & pavement splash pools.
   */
  updateRain(
    dt: number,
    width: number,
    height: number,
    activeCount: number,
    cameraDeltaX = 0
  ): void {
    this.rainWidth = width;
    this.rainHeight = height;
    const clampedCount = Math.min(this.rainPool.length, Math.max(0, activeCount));

    if (!this.rainInitialized) {
      this.rainInitialized = true;
      for (let i = 0; i < this.rainPool.length; i++) {
        this.resetRainDrop(this.rainPool[i], i, true);
      }
    }

    for (let i = 0; i < this.rainPool.length; i++) {
      const drop = this.rainPool[i];
      if (i >= clampedCount) {
        drop.active = false;
        continue;
      }
      if (!drop.active) {
        this.resetRainDrop(drop, i, true);
      }

      const parallax = drop.foreground ? 0.58 : 0.26;
      drop.x += drop.vx * dt - cameraDeltaX * parallax;
      drop.y += drop.vy * dt;

      // Wrap horizontally across viewport padding
      if (drop.x < -70) {
        drop.x += this.rainWidth + 180;
      } else if (drop.x > this.rainWidth + 110) {
        drop.x -= this.rainWidth + 180;
      }

      // Hit wet pavement or leave bottom of screen -> spawn pooled splash & recycle drop
      if (drop.y >= drop.splashY) {
        if (drop.foreground && drop.x >= 0 && drop.x <= this.rainWidth) {
          const splash = this.acquireSplash();
          splash.active = true;
          splash.x = drop.x;
          splash.y = drop.splashY;
          splash.maxLife = 0.22 + (i % 4) * 0.03;
          splash.life = splash.maxLife;
          splash.maxRadius = 6 + (i % 3) * 2.2;
          splash.neonTinted = drop.colorSlot === 0;
        }
        this.resetRainDrop(drop, i, false);
      }
    }

    for (let i = 0; i < this.splashPool.length; i++) {
      const sp = this.splashPool[i];
      if (!sp.active) continue;
      sp.x -= cameraDeltaX * 0.58;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
      }
    }
  }

  private resetRainDrop(drop: RainStreak, index: number, randomY: boolean): void {
    const foreground = index % 3 === 0;
    const speedY = foreground ? 880 + ((index * 53) % 210) : 610 + ((index * 41) % 160);
    drop.active = true;
    drop.foreground = foreground;
    drop.vy = speedY;
    drop.vx = -speedY * 0.155;
    drop.length = foreground ? 22 + (index % 12) : 13 + (index % 8);
    drop.lineWidth = foreground ? 1.3 : 0.85;
    drop.alpha = foreground ? 0.28 : 0.14;
    drop.splashY = foreground
      ? 618 + ((index * 29) % 92)
      : this.rainHeight + 35;
    drop.colorSlot = index % 4 === 0 ? 0 : index % 4 === 1 ? 1 : 2;
    drop.x = Math.random() * (this.rainWidth + 180) - 70;
    drop.y = randomY ? Math.random() * (this.rainHeight + 80) - 60 : -20 - Math.random() * 90;
  }

  update(dt: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      if (p.kind === 'ring' || p.kind === 'bw_flash') {
        p.rotation += p.vRot * dt;
        continue;
      }

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      p.z += p.vz * dt;
      p.rotation += p.vRot * dt;
    }

    for (let i = 0; i < this.smokePool.length; i++) {
      const s = this.smokePool[i];
      if (!s.active) continue;

      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }

      s.swirlPhase += dt * 3.4;
      s.x += (s.vx + Math.sin(s.swirlPhase) * s.swirlAmp) * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vx *= Math.exp(-1.1 * dt);
    }
  }

  getParticles(): readonly Particle[] {
    return this.pool;
  }

  getSmokeTrails(): readonly SmokeTrailParticle[] {
    return this.smokePool;
  }

  getRainStreaks(): readonly RainStreak[] {
    return this.rainPool;
  }

  getRainSplashes(): readonly RainSplash[] {
    return this.splashPool;
  }

  clear(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
    for (let i = 0; i < this.smokePool.length; i++) {
      this.smokePool[i].active = false;
    }
    for (let i = 0; i < this.splashPool.length; i++) {
      this.splashPool[i].active = false;
    }
  }
}
