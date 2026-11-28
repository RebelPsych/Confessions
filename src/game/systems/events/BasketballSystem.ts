import { GameEntity } from '../../core/Entity';
import { EventBus } from '../../core/EventBus';
import { EntityKind, FacingDirection, Vec3 } from '../../core/types';
import { MoveDefinition } from '../combat/CombatTypes';
import { BasketballCourtConfig } from '../levels/LevelTypes';
import { ParticlePool } from '../rendering/ParticlePool';

export type BasketballState = 'inactive' | 'loose' | 'held' | 'shot' | 'thrown' | 'punctured';

export interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  z: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface BasketballAimPreview {
  visible: boolean;
  inLane: boolean;
  points: Vec3[];
}

export interface BasketballRenderView {
  active: boolean;
  state: BasketballState;
  position: Vec3;
  spinAngle: number;
  radius: number;
  hoop: {
    rimX: number;
    rimScreenY: number;
    laneZ: number;
    laneTolerance: number;
    courtMinX: number;
    courtMaxX: number;
    netSwishTimer: number;
    rimGlowTimer: number;
  } | null;
  playerInHoopLane: boolean;
  aimPreview: BasketballAimPreview;
  basketsScored: number;
  callouts: readonly FloatingCallout[];
}

export interface BasketballUpdateCallbacks {
  onScoreBasket: (points: number) => void;
  onBallHitEnemy: (enemy: GameEntity, damage: number, knockbackX: number) => void;
  onBallDeflectHit: (attacker: GameEntity) => void;
  onBallPunctured: (impactPoint: Vec3) => void;
}

/**
 * Modular Basketball Court Gameplay System:
 * - Walk over loose ball on the court to pick it up
 * - Held ball acts as a defensive shield that deflects enemy punches
 * - Punching while holding shoots toward the hoop (or throws in facing direction)
 * - Scoring requires aiming at the hoop while aligned in the hoop's Z-lane
 * - Knife Punk can slash and permanently puncture the ball (held or loose)
 */
export class BasketballSystem {
  private bus: EventBus;
  private config: BasketballCourtConfig | null = null;
  private state: BasketballState = 'inactive';

  private position: Vec3 = { x: 0, y: 0, z: 600 };
  private velocity: Vec3 = { x: 0, y: 0, z: 0 };
  private spinAngle = 0;
  private dribbleClock = 0;
  private pickupCooldown = 0;
  private punctureHissTimer = 0;
  private netSwishTimer = 0;
  private rimGlowTimer = 0;
  private basketsScored = 0;

  // Parabolic hoop shot state
  private shotStart: Vec3 = { x: 0, y: 0, z: 0 };
  private shotTarget: Vec3 = { x: 0, y: 0, z: 0 };
  private shotArcPeakY = 380;
  private shotElapsed = 0;
  private shotDuration = 0.65;
  private shotWillScore = false;
  private hitEnemyIds = new Set<string>();

  private callouts: FloatingCallout[] = [];
  private readonly ballRadius = 17;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  reset(config: BasketballCourtConfig | undefined): void {
    this.config = config ?? null;
    this.callouts = [];
    this.basketsScored = 0;
    this.netSwishTimer = 0;
    this.rimGlowTimer = 0;
    this.pickupCooldown = 0;
    this.punctureHissTimer = 0;
    this.spinAngle = 0;
    this.dribbleClock = 0;
    this.hitEnemyIds.clear();

    if (!this.config) {
      this.state = 'inactive';
      return;
    }

    this.state = 'loose';
    this.position = { ...this.config.ballSpawn };
    this.velocity = { x: 0, y: 120, z: 0 };
  }

  isActive(): boolean {
    return this.config !== null && this.state !== 'inactive';
  }

  isHeld(): boolean {
    return this.state === 'held';
  }

  isIntact(): boolean {
    return (
      this.state === 'loose' ||
      this.state === 'held' ||
      this.state === 'shot' ||
      this.state === 'thrown'
    );
  }

  isPunctured(): boolean {
    return this.state === 'punctured';
  }

  getState(): BasketballState {
    return this.state;
  }

  getBallPosition(): Vec3 {
    return { ...this.position };
  }

  spawnCallout(text: string, x: number, y: number, z: number, color = '#f5d278'): void {
    this.callouts.push({
      text,
      x,
      y,
      z,
      color,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  /**
   * Intercepts an incoming enemy melee attack on Richard while he carries the ball:
   * - Regular punches/kicks are cleanly deflected with zero damage + attacker stagger
   * - Knife Punk's blade slices and permanently punctures the ball
   */
  handleIncomingAttackOnPlayer(
    attacker: GameEntity,
    player: GameEntity,
    move: MoveDefinition,
    impactPoint: Vec3,
    particles: ParticlePool,
    callbacks: BasketballUpdateCallbacks
  ): 'allow' | 'deflected' | 'punctured' {
    if (this.state !== 'held') {
      return 'allow';
    }

    if (move.id === 'knife_punk_slash') {
      this.punctureBall(
        {
          x: player.position.x + player.facing * 26,
          y: player.position.y + 112,
          z: player.position.z,
        },
        attacker.facing,
        particles,
        callbacks
      );
      return 'punctured';
    }

    // Deflect non-blade punch/kick using the basketball as a defensive shield
    attacker.combat.activeMoveId = null;
    attacker.combat.hitstunTimer = 0.42;
    attacker.render.hitFlashTimer = 0.1;
    attacker.velocity.x = -attacker.facing * 235;

    this.bus.emit('audio:cue', { cueId: 'ball_deflect', volume: 0.62 });
    particles.emitBurst(impactPoint, 14, {
      color: '#f5b041',
      speedMin: 95,
      speedMax: 260,
      sizeMin: 2.5,
      sizeMax: 6,
      lifeMin: 0.16,
      lifeMax: 0.34,
      gravity: 140,
    });
    this.spawnCallout(
      'DEFLECTED!',
      player.position.x,
      player.position.y + player.dimensions.height + 16,
      player.position.z,
      '#f7c865'
    );
    callbacks.onBallDeflectHit(attacker);
    return 'deflected';
  }

  /**
   * Called when Richard punches while holding the basketball.
   * Aims at the hoop when facing it; scores cleanly if Richard is in the hoop's Z-lane.
   */
  shootFromPlayer(player: GameEntity, particles: ParticlePool): boolean {
    if (this.state !== 'held' || !this.config) return false;

    const cfg = this.config;
    const facingHoop =
      (cfg.hoopRimX >= player.position.x && player.facing === FacingDirection.Right) ||
      (cfg.hoopRimX < player.position.x && player.facing === FacingDirection.Left);

    const startX = player.position.x + player.facing * 42;
    const startY = player.position.y + 156;
    const startZ = player.position.z;

    this.position = { x: startX, y: startY, z: startZ };
    this.pickupCooldown = 0.36;
    this.hitEnemyIds.clear();

    this.bus.emit('audio:cue', { cueId: 'ball_bounce', volume: 0.48 });
    particles.emitBurst(this.position, 6, {
      color: 'rgba(245, 198, 118, 0.7)',
      speedMin: 40,
      speedMax: 120,
      sizeMin: 2,
      sizeMax: 4.5,
      lifeMin: 0.14,
      lifeMax: 0.25,
      gravity: 90,
    });

    if (facingHoop) {
      const inHoopLane = Math.abs(player.position.z - cfg.hoopLaneZ) <= cfg.hoopLaneTolerance;
      const rimElevationY = Math.max(180, cfg.hoopLaneZ - cfg.hoopRimScreenY);
      const distX = Math.abs(cfg.hoopRimX - startX);

      this.state = 'shot';
      this.shotStart = { x: startX, y: startY, z: startZ };
      this.shotElapsed = 0;
      this.shotDuration = Math.max(0.46, Math.min(0.84, 0.34 + distX / 960));
      this.shotWillScore = inHoopLane;

      if (inHoopLane) {
        this.shotTarget = {
          x: cfg.hoopRimX,
          y: rimElevationY,
          z: cfg.hoopLaneZ,
        };
        this.shotArcPeakY = Math.max(startY, rimElevationY) + 125;
      } else {
        // Off-lane shot arcs toward rim X along Richard's Z-lane and clanks off-target
        const missBiasZ = player.position.z < cfg.hoopLaneZ ? -16 : 16;
        this.shotTarget = {
          x: cfg.hoopRimX - 18,
          y: rimElevationY - 6,
          z: Math.max(cfg.courtMinZ + 12, Math.min(cfg.courtMaxZ - 12, player.position.z + missBiasZ)),
        };
        this.shotArcPeakY = Math.max(startY, rimElevationY) + 108;
      }
      return true;
    }

    // Facing away from hoop -> fast horizontal street pass/throw
    this.state = 'thrown';
    this.velocity = {
      x: player.facing * 680,
      y: 125,
      z: 0,
    };
    return true;
  }

  /**
   * Punctures the basketball permanently (triggered by Knife Punk's blade).
   */
  punctureBall(
    atPosition: Vec3,
    slashDir: number,
    particles: ParticlePool,
    callbacks: BasketballUpdateCallbacks
  ): void {
    if (this.state === 'punctured' || this.state === 'inactive') return;

    this.state = 'punctured';
    this.position = { ...atPosition };
    this.velocity = {
      x: slashDir * 145,
      y: 140,
      z: 24,
    };
    this.punctureHissTimer = 0.9;

    this.bus.emit('audio:cue', { cueId: 'ball_puncture', volume: 0.72 });
    particles.emitBurst(atPosition, 20, {
      color: '#e54842',
      speedMin: 80,
      speedMax: 290,
      sizeMin: 2.5,
      sizeMax: 6,
      lifeMin: 0.22,
      lifeMax: 0.45,
      gravity: 160,
    });
    particles.emitBurst(atPosition, 16, {
      color: 'rgba(236, 232, 224, 0.75)',
      speedMin: 60,
      speedMax: 210,
      sizeMin: 2,
      sizeMax: 5,
      lifeMin: 0.25,
      lifeMax: 0.55,
      gravity: -35,
    });

    this.spawnCallout('BALL PUNCTURED!', atPosition.x, atPosition.y + 52, atPosition.z, '#ff5b54');
    callbacks.onBallPunctured(atPosition);
  }

  update(
    dt: number,
    player: GameEntity | null,
    entities: GameEntity[],
    particles: ParticlePool,
    callbacks: BasketballUpdateCallbacks
  ): void {
    // Update floating callouts even if court isn't active yet
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += 42 * dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }

    if (!this.config || this.state === 'inactive') return;

    const cfg = this.config;
    if (this.pickupCooldown > 0) {
      this.pickupCooldown = Math.max(0, this.pickupCooldown - dt);
    }
    if (this.netSwishTimer > 0) {
      this.netSwishTimer = Math.max(0, this.netSwishTimer - dt);
    }
    if (this.rimGlowTimer > 0) {
      this.rimGlowTimer = Math.max(0, this.rimGlowTimer - dt);
    }

    // Check if Knife Punk slashes a loose or low-flying ball directly
    if (this.state === 'loose' || this.state === 'thrown') {
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (
          entity.kind !== EntityKind.Enemy ||
          entity.combat.isDead ||
          entity.ai?.archetypeId !== 'knife_punk'
        ) {
          continue;
        }
        if (entity.combat.activeMoveId === 'knife_punk_slash' && entity.combat.moveElapsed >= 0.14) {
          const slashX = entity.position.x + entity.facing * 72;
          if (
            Math.abs(slashX - this.position.x) <= 92 &&
            Math.abs(entity.position.z - this.position.z) <= 46 &&
            this.position.y <= 150
          ) {
            this.punctureBall(this.position, entity.facing, particles, callbacks);
            return;
          }
        }
      }
    }

    switch (this.state) {
      case 'loose': {
        this.integrateLoosePhysics(dt, cfg, false);

        // Walk over loose intact ball to pick it up
        if (
          player &&
          !player.combat.isDead &&
          !player.combat.isKnockedDown &&
          this.pickupCooldown <= 0 &&
          this.position.y <= 54
        ) {
          const dx = Math.abs(player.position.x - this.position.x);
          const dz = Math.abs(player.position.z - this.position.z);
          if (dx <= 56 && dz <= 38) {
            this.state = 'held';
            this.dribbleClock = 0;
            this.bus.emit('audio:cue', { cueId: 'ball_pickup', volume: 0.45 });
            particles.emitBurst(
              { x: this.position.x, y: 24, z: this.position.z },
              6,
              {
                color: '#f5b041',
                speedMin: 35,
                speedMax: 110,
                sizeMin: 2,
                sizeMax: 4,
                lifeMin: 0.15,
                lifeMax: 0.28,
                gravity: 80,
              }
            );
          }
        }
        break;
      }

      case 'held': {
        if (!player || player.combat.isDead) {
          this.state = 'loose';
          this.velocity = { x: 60, y: 150, z: 0 };
          this.pickupCooldown = 0.5;
          break;
        }

        const speed = Math.hypot(player.velocity.x, player.velocity.z);
        if (speed > 25 && player.grounded) {
          this.dribbleClock += dt * 11.5;
          const bounce = Math.abs(Math.sin(this.dribbleClock));
          this.position.x = player.position.x + player.facing * 42;
          this.position.z = player.position.z + 5;
          this.position.y = 14 + bounce * 94;
          this.spinAngle += player.facing * dt * 8;
        } else {
          // Held firmly in front chest/guard position ready to deflect punches or shoot
          this.position.x = player.position.x + player.facing * 36;
          this.position.z = player.position.z + 5;
          this.position.y = player.position.y + 124;
          this.spinAngle += player.facing * dt * 1.4;
        }
        break;
      }

      case 'shot': {
        this.shotElapsed += dt;
        const t = Math.min(1, this.shotElapsed / this.shotDuration);

        // Linear X/Z interpolation + smooth parabolic arc peaking above the rim
        this.position.x = this.shotStart.x + (this.shotTarget.x - this.shotStart.x) * t;
        this.position.z = this.shotStart.z + (this.shotTarget.z - this.shotStart.z) * t;
        const baseLineY = this.shotStart.y + (this.shotTarget.y - this.shotStart.y) * t;
        const arcBoost = Math.max(40, this.shotArcPeakY - Math.max(this.shotStart.y, this.shotTarget.y));
        this.position.y = Math.max(0, baseLineY + 4 * arcBoost * t * (1 - t));
        this.spinAngle += (this.shotTarget.x >= this.shotStart.x ? 1 : -1) * dt * 14;

        // Bonk any enemy struck along the ball's flight path
        this.checkProjectileEnemyHits(entities, particles, callbacks, 16, 175);

        if (t >= 1) {
          if (this.shotWillScore) {
            // SWISH! Clean bucket!
            this.basketsScored += 1;
            this.netSwishTimer = 0.65;
            this.rimGlowTimer = 0.85;
            this.bus.emit('audio:cue', { cueId: 'ball_swish', volume: 0.7 });

            const rimPoint: Vec3 = {
              x: cfg.hoopRimX,
              y: Math.max(180, cfg.hoopLaneZ - cfg.hoopRimScreenY),
              z: cfg.hoopLaneZ,
            };
            particles.emitBurst(rimPoint, 18, {
              color: '#f7d16b',
              speedMin: 70,
              speedMax: 220,
              sizeMin: 2.5,
              sizeMax: 5.5,
              lifeMin: 0.25,
              lifeMax: 0.55,
              gravity: 220,
            });
            this.spawnCallout('SWISH! +500', cfg.hoopRimX, rimPoint.y + 42, cfg.hoopLaneZ, '#ffd86b');
            callbacks.onScoreBasket(500);

            // Drop cleanly down through the chain net back onto the court
            this.state = 'loose';
            this.position = {
              x: cfg.hoopRimX - 4,
              y: rimPoint.y - 26,
              z: cfg.hoopLaneZ,
            };
            this.velocity = {
              x: -95,
              y: -140,
              z: 28,
            };
          } else {
            // Clanked off-lane miss
            this.bus.emit('audio:cue', { cueId: 'ball_clank', volume: 0.58 });
            particles.emitBurst(this.position, 10, {
              color: '#d8dee9',
              speedMin: 60,
              speedMax: 185,
              sizeMin: 2,
              sizeMax: 4.5,
              lifeMin: 0.16,
              lifeMax: 0.34,
              gravity: 260,
            });
            this.spawnCallout(
              'ALIGN WITH HOOP LANE!',
              this.position.x - 24,
              this.position.y + 28,
              this.position.z,
              '#e6c8a8'
            );
            this.state = 'loose';
            this.velocity = {
              x: -220,
              y: 165,
              z: this.position.z < cfg.hoopLaneZ ? -55 : 55,
            };
          }
        }
        break;
      }

      case 'thrown': {
        this.integrateLoosePhysics(dt, cfg, false);
        this.checkProjectileEnemyHits(entities, particles, callbacks, 20, 260);
        if (this.position.y <= 1 && Math.abs(this.velocity.y) < 160) {
          this.state = 'loose';
        }
        break;
      }

      case 'punctured': {
        this.integrateLoosePhysics(dt, cfg, true);
        if (this.punctureHissTimer > 0) {
          this.punctureHissTimer = Math.max(0, this.punctureHissTimer - dt);
          if (Math.random() < dt * 16) {
            particles.emitBurst(
              { x: this.position.x, y: this.position.y + 6, z: this.position.z },
              2,
              {
                color: 'rgba(220, 224, 236, 0.55)',
                speedMin: 20,
                speedMax: 75,
                sizeMin: 1.5,
                sizeMax: 3.5,
                lifeMin: 0.16,
                lifeMax: 0.32,
                gravity: -40,
              }
            );
          }
        }
        break;
      }
    }
  }

  private integrateLoosePhysics(
    dt: number,
    cfg: BasketballCourtConfig,
    isPunctured: boolean
  ): void {
    const gravity = isPunctured ? 1700 : 1480;
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.position.y += this.velocity.y * dt;
    this.velocity.y -= gravity * dt;

    if (this.position.y <= 0) {
      this.position.y = 0;
      if (isPunctured) {
        this.velocity.y = 0;
        this.velocity.x *= Math.exp(-10 * dt);
        this.velocity.z *= Math.exp(-10 * dt);
      } else {
        if (Math.abs(this.velocity.y) > 95) {
          this.velocity.y = -this.velocity.y * 0.62;
          this.bus.emit('audio:cue', {
            cueId: 'ball_bounce',
            volume: Math.min(0.45, Math.abs(this.velocity.y) / 700),
          });
        } else {
          this.velocity.y = 0;
        }
        this.velocity.x *= Math.exp(-2.8 * dt);
        this.velocity.z *= Math.exp(-3.4 * dt);
      }
    }

    if (!isPunctured) {
      this.spinAngle += (this.velocity.x / Math.max(1, this.ballRadius)) * dt * 0.7;
    }

    // Keep ball cleanly inside the basketball court playfield
    const minX = cfg.courtMinX + 36;
    const maxX = cfg.courtMaxX - 36;
    if (this.position.x < minX) {
      this.position.x = minX;
      this.velocity.x = Math.abs(this.velocity.x) * 0.65;
    } else if (this.position.x > maxX) {
      this.position.x = maxX;
      this.velocity.x = -Math.abs(this.velocity.x) * 0.65;
    }

    if (this.position.z < cfg.courtMinZ + 12) {
      this.position.z = cfg.courtMinZ + 12;
      this.velocity.z = Math.abs(this.velocity.z) * 0.6;
    } else if (this.position.z > cfg.courtMaxZ - 12) {
      this.position.z = cfg.courtMaxZ - 12;
      this.velocity.z = -Math.abs(this.velocity.z) * 0.6;
    }
  }

  private checkProjectileEnemyHits(
    entities: GameEntity[],
    particles: ParticlePool,
    callbacks: BasketballUpdateCallbacks,
    damage: number,
    knockback: number
  ): void {
    for (let i = 0; i < entities.length; i++) {
      const enemy = entities[i];
      if (enemy.kind !== EntityKind.Enemy || enemy.combat.isDead) continue;
      if (this.hitEnemyIds.has(enemy.id)) continue;

      const dx = Math.abs(this.position.x - enemy.position.x);
      const dz = Math.abs(this.position.z - enemy.position.z);
      const withinY =
        this.position.y >= enemy.position.y - 12 &&
        this.position.y <= enemy.position.y + enemy.dimensions.height + 10;

      if (dx <= enemy.dimensions.width * 0.48 + this.ballRadius && dz <= 42 && withinY) {
        this.hitEnemyIds.add(enemy.id);
        const dir = this.shotTarget.x >= this.shotStart.x || this.velocity.x >= 0 ? 1 : -1;
        callbacks.onBallHitEnemy(enemy, damage, dir * knockback);
        this.bus.emit('audio:cue', { cueId: 'ball_deflect', volume: 0.56 });
        particles.emitBurst(this.position, 10, {
          color: '#f5b041',
          speedMin: 70,
          speedMax: 210,
          sizeMin: 2.5,
          sizeMax: 5.5,
          lifeMin: 0.16,
          lifeMax: 0.32,
          gravity: 140,
        });

        // Thrown fastballs bounce back off the enemy; aligned hoop shots keep arcing to the basket
        if (this.state === 'thrown') {
          this.velocity.x = -this.velocity.x * 0.42;
          this.velocity.y = Math.max(150, this.velocity.y + 90);
          this.state = 'loose';
        }
        break;
      }
    }
  }

  getRenderView(player: GameEntity | null): BasketballRenderView {
    if (!this.config || this.state === 'inactive') {
      return {
        active: false,
        state: 'inactive',
        position: { ...this.position },
        spinAngle: 0,
        radius: this.ballRadius,
        hoop: null,
        playerInHoopLane: false,
        aimPreview: { visible: false, inLane: false, points: [] },
        basketsScored: 0,
        callouts: this.callouts,
      };
    }

    const cfg = this.config;
    const playerInHoopLane = Boolean(
      player && Math.abs(player.position.z - cfg.hoopLaneZ) <= cfg.hoopLaneTolerance
    );

    // Subtle dotted arc preview when holding the ball and aiming toward the hoop
    const aimPoints: Vec3[] = [];
    let aimVisible = false;

    if (this.state === 'held' && player && !player.combat.isDead) {
      const facingHoop =
        (cfg.hoopRimX >= player.position.x && player.facing === FacingDirection.Right) ||
        (cfg.hoopRimX < player.position.x && player.facing === FacingDirection.Left);

      if (facingHoop) {
        aimVisible = true;
        const startX = player.position.x + player.facing * 42;
        const startY = player.position.y + 156;
        const startZ = player.position.z;
        const rimElevationY = Math.max(180, cfg.hoopLaneZ - cfg.hoopRimScreenY);
        const endX = playerInHoopLane ? cfg.hoopRimX : cfg.hoopRimX - 18;
        const endY = playerInHoopLane ? rimElevationY : rimElevationY - 6;
        const endZ = playerInHoopLane ? cfg.hoopLaneZ : player.position.z;
        const arcPeak = Math.max(startY, endY) + (playerInHoopLane ? 125 : 108);
        const arcBoost = Math.max(40, arcPeak - Math.max(startY, endY));

        const steps = 11;
        for (let i = 1; i <= steps; i++) {
          const t = i / (steps + 1);
          const baseY = startY + (endY - startY) * t;
          aimPoints.push({
            x: startX + (endX - startX) * t,
            y: baseY + 4 * arcBoost * t * (1 - t),
            z: startZ + (endZ - startZ) * t,
          });
        }
      }
    }

    return {
      active: true,
      state: this.state,
      position: { ...this.position },
      spinAngle: this.spinAngle,
      radius: this.ballRadius,
      hoop: {
        rimX: cfg.hoopRimX,
        rimScreenY: cfg.hoopRimScreenY,
        laneZ: cfg.hoopLaneZ,
        laneTolerance: cfg.hoopLaneTolerance,
        courtMinX: cfg.courtMinX,
        courtMaxX: cfg.courtMaxX,
        netSwishTimer: this.netSwishTimer,
        rimGlowTimer: this.rimGlowTimer,
      },
      playerInHoopLane,
      aimPreview: {
        visible: aimVisible,
        inLane: playerInHoopLane,
        points: aimPoints,
      },
      basketsScored: this.basketsScored,
      callouts: this.callouts,
    };
  }
}
