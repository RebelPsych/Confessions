import { Vec3 } from '../../core/types';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

/**
 * Zero-allocation pooled particle system for movement dust puffs,
 * attack motion sparks, and combat hit bursts.
 */
export class ParticlePool {
  private pool: Particle[];

  constructor(capacity = 96) {
    this.pool = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.3,
      size: 4,
      color: '#f2ece4',
      gravity: 0,
    }));
  }

  emitBurst(
    origin: Vec3,
    count: number,
    options: {
      color: string;
      speedMin?: number;
      speedMax?: number;
      sizeMin?: number;
      sizeMax?: number;
      lifeMin?: number;
      lifeMax?: number;
      gravity?: number;
      spreadY?: number;
    }
  ): void {
    const speedMin = options.speedMin ?? 45;
    const speedMax = options.speedMax ?? 190;
    const sizeMin = options.sizeMin ?? 2.5;
    const sizeMax = options.sizeMax ?? 5.5;
    const lifeMin = options.lifeMin ?? 0.16;
    const lifeMax = options.lifeMax ?? 0.36;
    const gravity = options.gravity ?? 280;
    const spreadY = options.spreadY ?? 1;

    let spawned = 0;
    for (let i = 0; i < this.pool.length && spawned < count; i++) {
      const p = this.pool[i];
      if (p.active) continue;

      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);

      p.active = true;
      p.x = origin.x;
      p.y = origin.y;
      p.z = origin.z;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.abs(Math.sin(angle)) * speed * spreadY + 35;
      p.vz = (Math.random() - 0.5) * 40;
      p.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      p.life = p.maxLife;
      p.size = sizeMin + Math.random() * (sizeMax - sizeMin);
      p.color = options.color;
      p.gravity = gravity;
      spawned += 1;
    }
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

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }
  }

  getParticles(): readonly Particle[] {
    return this.pool;
  }

  clear(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
  }
}
