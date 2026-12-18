import {
  BARBER_BALANCE_CONFIG,
  DOORMAN_BALANCE_CONFIG,
  GIRL_BALANCE_CONFIG,
  JUNKIE_BALANCE_CONFIG,
} from '../../characters/enemies';
import { GameEntity } from '../../core/Entity';
import { EntityKind, FacingDirection } from '../../core/types';
import { CombatSystem } from '../combat/CombatSystem';
import { EnemyRegistry } from './EnemyRegistry';
import { EnemyArchetype } from './EnemyTypes';

interface ObstacleSteerMemory {
  steerDirZ: number;
  steerDirX: number;
  steerTimer: number;
  stuckTimer: number;
  lastX: number;
  lastZ: number;
}

interface CrowdSpacingMemory {
  /** Active timer during which this enemy deliberately backs off to give Richard breathing room */
  backoffTimer: number;
  /** Cooldown before another unprompted mid-fight back-off can trigger */
  backoffCooldown: number;
  /** Personal post-attack lockout so a single enemy paces its strikes strategically */
  attackLockoutTimer: number;
  /** Slow phase angle for tactical lateral flanking while holding the perimeter ring */
  circlingPhase: number;
  /** Accumulated seconds spent hovering close to Richard without backing off */
  closePressureTimer: number;
  /** Preferred lateral Z offset while holding the outer waiting ring */
  ringZBias: number;
  /** Preferred outer perimeter standoff distance */
  ringDistX: number;
  /** Previous frame behavior state used to detect attack-finish transitions */
  prevBehaviorState: string;
}

const MIN_Z_DECISION_COOLDOWN = 1.5;

/**
 * Modular Beat-'em-up Enemy AI System featuring:
 * - Z-lane alignment and flanking approach
 * - Anti-crowding tactical spacing: waiting perimeter ring, periodic & post-attack back-off,
 *   strategic turn-based attack rhythm, and soft inter-enemy personal space separation
 * - Bidirectional obstacle steering & stuck-recovery so enemies never hang on props or walls
 * - Visible windup telegraph state before attacks
 * - Fair token-based simultaneous attacker cap (prevents unfair pileups)
 */
export class EnemyAISystem {
  readonly registry: EnemyRegistry;
  private combat: CombatSystem;
  private maxConcurrentAttackers: number;
  private globalAttackCooldown = 0;
  private steerMemory = new WeakMap<GameEntity, ObstacleSteerMemory>();
  private spacingMemory = new WeakMap<GameEntity, CrowdSpacingMemory>();

  constructor(combat: CombatSystem, registry = new EnemyRegistry(), maxConcurrentAttackers = 1) {
    this.combat = combat;
    this.registry = registry;
    this.maxConcurrentAttackers = maxConcurrentAttackers;
  }

  private getSpacingMemory(enemy: GameEntity): CrowdSpacingMemory {
    let mem = this.spacingMemory.get(enemy);
    if (!mem) {
      mem = {
        backoffTimer: 0,
        backoffCooldown: 1.8 + Math.random() * 1.6,
        attackLockoutTimer: 0.45 + Math.random() * 0.65,
        circlingPhase: Math.random() * Math.PI * 2,
        closePressureTimer: 0,
        ringZBias: (Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 34),
        ringDistX: 220 + Math.random() * 75,
        prevBehaviorState: enemy.ai?.behaviorState ?? 'idle',
      };
      this.spacingMemory.set(enemy, mem);
    }
    return mem;
  }

  /**
   * Coordinates fair beat-'em-up crowd spacing around Richard so enemies don't mob or stack on him:
   * 1. Post-attack breather: enemies frequently back off briefly after completing an attack.
   * 2. Periodic back-off: enemies hovering close to Richard periodically step back to reset spacing.
   * 3. Outer perimeter ring: enemies without an attack token while another enemy is engaging
   *    hold a respectful standoff distance instead of crowding Richard's shoulders.
   * 4. Soft personal-space separation between nearby enemies & directly inside Richard's body.
   */
  private applyAntiCrowdingSpacing(
    enemy: GameEntity,
    entities: GameEntity[],
    player: GameEntity,
    dt: number,
    activeTokens: number,
    isBlocked?: (x: number, z: number) => boolean,
    getFloorBoundsAt?: (px: number) => { zMin: number; zMax: number }
  ): void {
    const ai = enemy.ai;
    if (!ai) return;
    const mem = this.getSpacingMemory(enemy);

    const isCommittedAction =
      ai.behaviorState === 'attack' ||
      ai.behaviorState === 'windup' ||
      ai.behaviorState === 'defend' ||
      ai.behaviorState === 'scramble' ||
      ai.behaviorState === 'hurt' ||
      ai.behaviorState === 'stagger' ||
      ai.behaviorState === 'knockdown' ||
      ai.behaviorState === 'get_up' ||
      ai.behaviorState === 'taunt' ||
      ai.behaviorState === 'glance_back' ||
      ai.behaviorState === 'patrol';

    const dx = player.position.x - enemy.position.x;
    const dz = player.position.z - enemy.position.z;
    const absDx = Math.abs(dx);
    const absDz = Math.abs(dz);
    const awayDirX = dx >= 0 ? -1 : 1;

    // Detect right when an enemy finishes an attack -> enforce tactical rhythm & back-off breather
    if (
      mem.prevBehaviorState === 'attack' &&
      ai.behaviorState !== 'attack' &&
      ai.behaviorState !== 'hurt' &&
      ai.behaviorState !== 'knockdown'
    ) {
      const isBoss = ai.archetypeId === 'the_barber';
      this.globalAttackCooldown = Math.max(
        this.globalAttackCooldown,
        isBoss ? 0.72 + Math.random() * 0.35 : 1.05 + Math.random() * 0.62
      );
      mem.attackLockoutTimer = (isBoss ? 1.15 : 1.85) + Math.random() * 0.95;

      const postAttackBackoffChance = isBoss ? 0.68 : 0.85;
      if (Math.random() < postAttackBackoffChance) {
        mem.backoffTimer = (isBoss ? 1.05 : 1.32) + Math.random() * 0.72;
        mem.backoffCooldown = 2.6 + Math.random() * 1.8;
        mem.closePressureTimer = 0;
        mem.ringZBias = (Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 36);
      }
    }
    mem.prevBehaviorState = ai.behaviorState;

    if (mem.backoffCooldown > 0) {
      mem.backoffCooldown = Math.max(0, mem.backoffCooldown - dt);
    }
    if (mem.attackLockoutTimer > 0) {
      mem.attackLockoutTimer = Math.max(0, mem.attackLockoutTimer - dt);
    }
    mem.circlingPhase += dt * 0.92;

    if (isCommittedAction) {
      return;
    }

    // Count how many other living enemies are already crowding close to Richard
    let nearbyAlliesCount = 0;
    for (let j = 0; j < entities.length; j++) {
      const other = entities[j];
      if (other.kind !== EntityKind.Enemy || other.id === enemy.id || other.combat.isDead) continue;
      if (Math.abs(player.position.x - other.position.x) < 185) {
        nearbyAlliesCount += 1;
      }
    }

    // Track continuous close-range hovering and periodically back off so Richard gets breathing room
    if (absDx < 170 && absDz < 76) {
      const crowdAccel = nearbyAlliesCount > 0 ? 1.6 : 1.05;
      mem.closePressureTimer += dt * crowdAccel;
    } else {
      mem.closePressureTimer = Math.max(0, mem.closePressureTimer - dt * 1.3);
    }

    const pressureThreshold = nearbyAlliesCount > 0 ? 1.55 : 2.45;
    if (
      mem.backoffTimer <= 0 &&
      mem.backoffCooldown <= 0 &&
      mem.closePressureTimer >= pressureThreshold
    ) {
      mem.backoffTimer = 1.15 + Math.random() * 0.75;
      mem.backoffCooldown = 2.8 + Math.random() * 2.1;
      mem.closePressureTimer = 0;
      mem.ringDistX = 220 + Math.random() * 75;
      mem.ringZBias = (Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 36);
      ai.hasAttackToken = false;
    }

    // 1. Active deliberate back-off step: calmly pace back to outer standoff distance while facing Richard
    if (mem.backoffTimer > 0) {
      mem.backoffTimer = Math.max(0, mem.backoffTimer - dt);
      enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
      const targetStandX = player.position.x + awayDirX * mem.ringDistX;
      const targetStandZ = this.clampTargetZ(
        player.position.z + mem.ringZBias,
        enemy.position.x,
        getFloorBoundsAt
      );
      const standDx = targetStandX - enemy.position.x;
      const standDz = targetStandZ - enemy.position.z;

      if (absDx < mem.ringDistX - 18) {
        enemy.velocity.x = awayDirX * enemy.moveSpeedX * 0.62;
      } else if (Math.abs(standDx) > 32) {
        enemy.velocity.x = Math.sign(standDx) * enemy.moveSpeedX * 0.28;
      } else {
        enemy.velocity.x = 0;
      }
      enemy.velocity.z = this.computeSmoothZVelocity(standDz, enemy.moveSpeedZ * 0.52, 14, 48);
      this.applyObstacleAvoidance(enemy, dt, enemy.velocity.x, enemy.velocity.z, isBlocked);
    } else if (
      !ai.hasAttackToken &&
      (activeTokens >= this.maxConcurrentAttackers ||
        this.globalAttackCooldown > 0 ||
        mem.attackLockoutTimer > 0 ||
        nearbyAlliesCount >= 2)
    ) {
      // 2. Strategic perimeter circling: enemies waiting for an opening hold standoff range
      //    and subtly flank laterally instead of rushing straight into Richard's shoulders.
      const minWaitDist = 205;
      const lateralFlankZ = mem.ringZBias + Math.sin(mem.circlingPhase) * 26;
      const targetWaitZ = this.clampTargetZ(
        player.position.z + lateralFlankZ,
        enemy.position.x,
        getFloorBoundsAt
      );

      if (absDx < minWaitDist) {
        enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        const retreatFactor = absDx < 135 ? 0.65 : 0.42;
        enemy.velocity.x = awayDirX * enemy.moveSpeedX * retreatFactor;
        enemy.velocity.z = this.computeSmoothZVelocity(
          targetWaitZ - enemy.position.z,
          enemy.moveSpeedZ * 0.48,
          14,
          48
        );
        this.applyObstacleAvoidance(enemy, dt, enemy.velocity.x, enemy.velocity.z, isBlocked);
      } else if (absDx < minWaitDist + 70) {
        // Circle patiently on the outer ring, sizing Richard up for the next opening
        enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        enemy.velocity.x *= 0.22;
        enemy.velocity.z = this.computeSmoothZVelocity(
          targetWaitZ - enemy.position.z,
          enemy.moveSpeedZ * 0.34,
          16,
          48
        );
      }
    }

    // 3. Soft personal-space buffer directly around Richard so idling/walking foes don't stand inside his sprite
    if (absDx < 74 && absDz < 30 && ai.behaviorState !== 'recover') {
      const pushFactor = (74 - absDx) / 74;
      enemy.velocity.x += awayDirX * enemy.moveSpeedX * (0.45 + 0.45 * pushFactor);
    }

    // 4. Soft inter-enemy separation so multiple enemies fan out instead of stacking on top of each other
    let sepVx = 0;
    let sepVz = 0;
    for (let j = 0; j < entities.length; j++) {
      const other = entities[j];
      if (other.kind !== EntityKind.Enemy || other.id === enemy.id || other.combat.isDead) continue;
      const ex = enemy.position.x - other.position.x;
      const ez = enemy.position.z - other.position.z;
      const absEx = Math.abs(ex);
      const absEz = Math.abs(ez);
      if (absEx < 96 && absEz < 38) {
        const weight = (1 - absEx / 96) * (1 - absEz / 38);
        const pushX = ex === 0 ? (enemy.id < other.id ? -1 : 1) : Math.sign(ex);
        const pushZ = ez === 0 ? (enemy.id < other.id ? -1 : 1) : Math.sign(ez);
        sepVx += pushX * enemy.moveSpeedX * 0.65 * weight;
        sepVz += pushZ * enemy.moveSpeedZ * 0.55 * weight;
      }
    }
    enemy.velocity.x += sepVx;
    enemy.velocity.z += sepVz;
  }

  private getSteerMemory(enemy: GameEntity): ObstacleSteerMemory {
    let mem = this.steerMemory.get(enemy);
    if (!mem) {
      mem = {
        steerDirZ: 1,
        steerDirX: 0,
        steerTimer: 0,
        stuckTimer: 0,
        lastX: enemy.position.x,
        lastZ: enemy.position.z,
      };
      this.steerMemory.set(enemy, mem);
    }
    return mem;
  }

  /**
   * Probes downward (+z) and upward (-z) lanes to pick the shortest unobstructed detour
   * around an obstacle or angled wall, staying inside walkable street bounds.
   */
  private chooseClearZDirection(
    x: number,
    z: number,
    dirX: number,
    preferredDirZ: number,
    isBlocked: (px: number, pz: number) => boolean
  ): number {
    const probeX = x + dirX * 42;
    let downScore = 0;
    let upScore = 0;

    for (let step = 1; step <= 4; step++) {
      const offset = step * 28;
      const downAtCurrent = !isBlocked(x, z + offset);
      const downAhead = !isBlocked(probeX, z + offset);
      if (downAtCurrent) downScore += 1;
      if (downAtCurrent && downAhead) downScore += 3;

      const upAtCurrent = !isBlocked(x, z - offset);
      const upAhead = !isBlocked(probeX, z - offset);
      if (upAtCurrent) upScore += 1;
      if (upAtCurrent && upAhead) upScore += 3;
    }

    if (downScore > upScore) return 1;
    if (upScore > downScore) return -1;
    return preferredDirZ !== 0 ? Math.sign(preferredDirZ) : 1;
  }

  /**
   * Probes left/right clear space when an obstacle sits directly above or below the enemy.
   */
  private chooseClearXDirection(
    x: number,
    z: number,
    dirZ: number,
    preferredDirX: number,
    isBlocked: (px: number, pz: number) => boolean
  ): number {
    const probeZ = z + dirZ * 30;
    let rightScore = 0;
    let leftScore = 0;

    for (let step = 1; step <= 4; step++) {
      const offset = step * 34;
      const rightAtCurrent = !isBlocked(x + offset, z);
      const rightAhead = !isBlocked(x + offset, probeZ);
      if (rightAtCurrent) rightScore += 1;
      if (rightAtCurrent && rightAhead) rightScore += 3;

      const leftAtCurrent = !isBlocked(x - offset, z);
      const leftAhead = !isBlocked(x - offset, probeZ);
      if (leftAtCurrent) leftScore += 1;
      if (leftAtCurrent && leftAhead) leftScore += 3;
    }

    if (rightScore > leftScore) return 1;
    if (leftScore > rightScore) return -1;
    return preferredDirX !== 0 ? Math.sign(preferredDirX) : 1;
  }

  /**
   * Applies obstacle-aware tangential steering + anti-hang recovery so enemies glide
   * smoothly around dumpsters, steps, walls, and poles instead of stalling on corners.
   */
  private applyObstacleAvoidance(
    enemy: GameEntity,
    dt: number,
    preferredDx: number,
    preferredDz: number,
    isBlocked?: (x: number, z: number) => boolean
  ): void {
    if (!isBlocked) return;
    const mem = this.getSteerMemory(enemy);

    const movedDist = Math.hypot(enemy.position.x - mem.lastX, enemy.position.z - mem.lastZ);
    const wantsToMove = Math.abs(enemy.velocity.x) > 15 || Math.abs(enemy.velocity.z) > 15;

    if (wantsToMove && movedDist < 16 * dt) {
      mem.stuckTimer += dt;
    } else {
      mem.stuckTimer = Math.max(0, mem.stuckTimer - dt * 2.5);
    }
    mem.lastX = enemy.position.x;
    mem.lastZ = enemy.position.z;

    if (mem.steerTimer > 0) {
      mem.steerTimer = Math.max(0, mem.steerTimer - dt);
    }

    const dirX = enemy.velocity.x !== 0 ? Math.sign(enemy.velocity.x) : Math.sign(preferredDx || 1);
    const dirZ = enemy.velocity.z !== 0 ? Math.sign(enemy.velocity.z) : Math.sign(preferredDz || 1);

    const blockedAheadX =
      Math.abs(enemy.velocity.x) > 5 &&
      (isBlocked(enemy.position.x + dirX * 36, enemy.position.z) ||
        isBlocked(enemy.position.x + dirX * 22, enemy.position.z));

    const blockedAheadZ =
      Math.abs(enemy.velocity.z) > 5 &&
      isBlocked(enemy.position.x, enemy.position.z + dirZ * 24);

    // Trigger committed detour whenever blocked ahead OR if displacement stalled against a corner
    if (blockedAheadX || mem.stuckTimer >= 0.24) {
      if (mem.steerTimer <= 0 || mem.stuckTimer >= 0.24) {
        mem.steerDirZ = this.chooseClearZDirection(
          enemy.position.x,
          enemy.position.z,
          dirX,
          mem.stuckTimer >= 0.24 ? -mem.steerDirZ : preferredDz,
          isBlocked
        );
        mem.steerDirX = 0;
        mem.steerTimer = mem.stuckTimer >= 0.24 ? 0.58 : 0.42;
        if (mem.stuckTimer >= 0.24) {
          mem.stuckTimer = 0;
          if (enemy.ai) {
            enemy.ai.targetZOffset = 0;
          }
        }
      }
    } else if (blockedAheadZ && mem.steerTimer <= 0) {
      mem.steerDirX = this.chooseClearXDirection(
        enemy.position.x,
        enemy.position.z,
        dirZ,
        preferredDx,
        isBlocked
      );
      mem.steerDirZ = 0;
      mem.steerTimer = 0.38;
    }

    if (mem.steerTimer > 0) {
      if (mem.steerDirZ !== 0) {
        // Slide smoothly along Z around the obstacle while gently probing X once clear
        const stillBlockedX = isBlocked(enemy.position.x + dirX * 34, enemy.position.z);
        enemy.velocity.z = mem.steerDirZ * enemy.moveSpeedZ * 0.92;
        enemy.velocity.x = stillBlockedX
          ? dirX * enemy.moveSpeedX * 0.22
          : dirX * enemy.moveSpeedX * 0.78;
      } else if (mem.steerDirX !== 0) {
        const stillBlockedZ = isBlocked(enemy.position.x, enemy.position.z + dirZ * 24);
        enemy.velocity.x = mem.steerDirX * enemy.moveSpeedX * 0.92;
        enemy.velocity.z = stillBlockedZ
          ? dirZ * enemy.moveSpeedZ * 0.15
          : dirZ * enemy.moveSpeedZ * 0.72;
      }
    }
  }

  /**
   * Proportional Z-axis approach velocity with deadzone and smooth deceleration ramp,
   * eliminating per-frame ±speed bang-bang jitter around the target lane.
   */
  private computeSmoothZVelocity(
    deltaZ: number,
    maxSpeedZ: number,
    deadzone = 12,
    rampSpan = 46
  ): number {
    const absDz = Math.abs(deltaZ);
    if (absDz <= deadzone) return 0;
    const t = Math.min(1, (absDz - deadzone) / Math.max(1, rampSpan));
    return Math.sign(deltaZ) * maxSpeedZ * (0.28 + 0.72 * t);
  }

  /**
   * Clamps a desired ground-plane Z target strictly inside the stage's playable floor bounds.
   */
  private clampTargetZ(
    targetZ: number,
    x: number,
    getFloorBoundsAt?: (px: number) => { zMin: number; zMax: number }
  ): number {
    if (!getFloorBoundsAt) return targetZ;
    const bounds = getFloorBoundsAt(x);
    const pad = 8;
    const minZ = bounds.zMin + pad;
    const maxZ = Math.max(minZ, bounds.zMax - pad);
    return Math.max(minZ, Math.min(maxZ, targetZ));
  }

  /**
   * Finalizes every enemy's movement each tick:
   * - Enforces a minimum 1.5-second decision cooldown between Z-axis direction changes
   * - Smoothly interpolates velocity (no instant snapping or per-frame random vertical jitter)
   * - Strictly clamps ground-plane vertical position inside playable floor boundaries
   */
  private finalizeSmoothMovement(
    enemy: GameEntity,
    prevVx: number,
    prevVz: number,
    dt: number,
    getFloorBoundsAt?: (px: number) => { zMin: number; zMax: number }
  ): void {
    const ai = enemy.ai;
    if (!ai) return;

    if (ai.zDecisionCooldown === undefined) ai.zDecisionCooldown = 0;
    if (ai.committedDirZ === undefined) ai.committedDirZ = 0;
    ai.zDecisionCooldown = Math.max(0, ai.zDecisionCooldown - dt);

    const bounds = getFloorBoundsAt ? getFloorBoundsAt(enemy.position.x) : null;
    if (bounds) {
      const clampedZ = Math.max(bounds.zMin + 2, Math.min(bounds.zMax - 2, enemy.position.z));
      enemy.position.z = clampedZ;
    }

    let desiredVx = enemy.velocity.x;
    let desiredVz = enemy.velocity.z;

    // Prevent driving into top/bottom floor edges
    if (bounds) {
      if (enemy.position.z <= bounds.zMin + 8 && desiredVz < 0) {
        desiredVz = 0;
        if (ai.committedDirZ < 0) {
          ai.committedDirZ = 0;
          ai.zDecisionCooldown = 0;
        }
      } else if (enemy.position.z >= bounds.zMax - 8 && desiredVz > 0) {
        desiredVz = 0;
        if (ai.committedDirZ > 0) {
          ai.committedDirZ = 0;
          ai.zDecisionCooldown = 0;
        }
      }
    }

    // Enforce minimum 1.5s decision cooldown between Z-axis direction reversals
    const desiredSignZ = Math.abs(desiredVz) > 12 ? Math.sign(desiredVz) : 0;
    if (desiredSignZ !== 0) {
      if (ai.committedDirZ === 0) {
        ai.committedDirZ = desiredSignZ;
        ai.zDecisionCooldown = MIN_Z_DECISION_COOLDOWN;
      } else if (desiredSignZ !== ai.committedDirZ) {
        if (ai.zDecisionCooldown > 0) {
          // Cooldown active: hold vertical lane smoothly instead of jittering/reversing
          desiredVz = 0;
        } else {
          ai.committedDirZ = desiredSignZ;
          ai.zDecisionCooldown = MIN_Z_DECISION_COOLDOWN;
        }
      }
    }

    // Apply smooth velocity-based damping on locomotion states while keeping combat lunges crisp
    const isCombatImpulse =
      ai.behaviorState === 'attack' ||
      ai.behaviorState === 'defend' ||
      ai.behaviorState === 'scramble';

    if (isCombatImpulse) {
      enemy.velocity.x = desiredVx;
      const zAlpha = 1 - Math.exp(-10 * dt);
      enemy.velocity.z = prevVz + (desiredVz - prevVz) * zAlpha;
    } else {
      const xAlpha = 1 - Math.exp(-10.5 * dt);
      const zAlpha = 1 - Math.exp(-6.5 * dt);
      enemy.velocity.x = prevVx + (desiredVx - prevVx) * xAlpha;
      enemy.velocity.z = prevVz + (desiredVz - prevVz) * zAlpha;
      if (Math.abs(enemy.velocity.x) < 2 && Math.abs(desiredVx) < 1) enemy.velocity.x = 0;
      if (Math.abs(enemy.velocity.z) < 2 && Math.abs(desiredVz) < 1) enemy.velocity.z = 0;
    }
  }

  update(
    entities: GameEntity[],
    player: GameEntity | null,
    dt: number,
    isBlocked?: (x: number, z: number) => boolean,
    basketballTarget?: {
      x: number;
      z: number;
      state: 'inactive' | 'loose' | 'held' | 'shot' | 'thrown' | 'punctured';
    },
    getFloorBoundsAt?: (x: number) => { zMin: number; zMax: number }
  ): void {
    if (!player || player.combat.isDead) return;

    if (this.globalAttackCooldown > 0) {
      this.globalAttackCooldown = Math.max(0, this.globalAttackCooldown - dt);
    }

    let activeTokens = 0;
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      if (entity.kind === EntityKind.Enemy && entity.ai?.hasAttackToken && !entity.combat.isDead) {
        activeTokens += 1;
      }
    }

    for (let i = 0; i < entities.length; i++) {
      const enemy = entities[i];
      if (enemy.kind !== EntityKind.Enemy || !enemy.ai) continue;

      if (enemy.combat.isDead) {
        enemy.ai.hasAttackToken = false;
        continue;
      }

      const archetype = this.registry.getArchetype(enemy.ai.archetypeId);
      if (!archetype) continue;

      // Defer to combat reactions
      if (enemy.combat.isKnockedDown) {
        enemy.ai.behaviorState = 'knockdown';
        enemy.ai.stateTimer = Math.max(0.12, enemy.combat.knockdownTimer);
        enemy.ai.hasAttackToken = false;
        continue;
      }

      if (enemy.combat.hitstunTimer > 0) {
        enemy.ai.behaviorState = 'hurt';
        enemy.ai.stateTimer = Math.max(0.12, enemy.combat.hitstunTimer);
        enemy.ai.hasAttackToken = false;
        continue;
      }

      const prevVx = enemy.velocity.x;
      const prevVz = enemy.velocity.z;

      const spacingMem = this.getSpacingMemory(enemy);
      const isTokenGated =
        !enemy.ai.hasAttackToken &&
        (this.globalAttackCooldown > 0 ||
          spacingMem.attackLockoutTimer > 0 ||
          spacingMem.backoffTimer > 0);
      const tokenBudget = isTokenGated
        ? Math.max(activeTokens, this.maxConcurrentAttackers)
        : activeTokens;

      // Dedicated dynamic combat personality & defensive reaction AI for The Greaser
      if (enemy.ai.archetypeId === 'the_greaser') {
        const nextTokens = this.updateGreaserAI(
          enemy,
          archetype,
          entities,
          player,
          dt,
          isBlocked,
          tokenBudget
        );
        if (nextTokens > tokenBudget) activeTokens += nextTokens - tokenBudget;
        else if (!isTokenGated) activeTokens = nextTokens;
        this.applyAntiCrowdingSpacing(
          enemy,
          entities,
          player,
          dt,
          activeTokens,
          isBlocked,
          getFloorBoundsAt
        );
        this.finalizeSmoothMovement(enemy, prevVx, prevVz, dt, getFloorBoundsAt);
        continue;
      }

      // Dedicated erratic, desperate 10-state AI + Desperation Mode for The Junkie (ENEMY_JUNKIE_01)
      if (enemy.ai.archetypeId === 'the_junkie') {
        const nextTokens = this.updateJunkieAI(
          enemy,
          archetype,
          player,
          dt,
          isBlocked,
          tokenBudget
        );
        if (nextTokens > tokenBudget) activeTokens += nextTokens - tokenBudget;
        else if (!isTokenGated) activeTokens = nextTokens;
        this.applyAntiCrowdingSpacing(
          enemy,
          entities,
          player,
          dt,
          activeTokens,
          isBlocked,
          getFloorBoundsAt
        );
        this.finalizeSmoothMovement(enemy, prevVx, prevVz, dt, getFloorBoundsAt);
        continue;
      }

      // Dedicated Glass-Cannon Rushdown Punk Brawler AI for The Girl (GIRL_ENEMY)
      if (enemy.ai.archetypeId === 'the_girl') {
        const nextTokens = this.updateGirlAI(
          enemy,
          archetype,
          player,
          dt,
          isBlocked,
          tokenBudget
        );
        if (nextTokens > tokenBudget) activeTokens += nextTokens - tokenBudget;
        else if (!isTokenGated) activeTokens = nextTokens;
        this.applyAntiCrowdingSpacing(
          enemy,
          entities,
          player,
          dt,
          activeTokens,
          isBlocked,
          getFloorBoundsAt
        );
        this.finalizeSmoothMovement(enemy, prevVx, prevVz, dt, getFloorBoundsAt);
        continue;
      }

      // Dedicated Heavyweight Suited Bouncer AI for Velvet Room Doormen
      if (enemy.ai.archetypeId === 'the_doorman') {
        const nextTokens = this.updateDoormanAI(
          enemy,
          archetype,
          player,
          dt,
          isBlocked,
          tokenBudget
        );
        if (nextTokens > tokenBudget) activeTokens += nextTokens - tokenBudget;
        else if (!isTokenGated) activeTokens = nextTokens;
        this.applyAntiCrowdingSpacing(
          enemy,
          entities,
          player,
          dt,
          activeTokens,
          isBlocked,
          getFloorBoundsAt
        );
        this.finalizeSmoothMovement(enemy, prevVx, prevVz, dt, getFloorBoundsAt);
        continue;
      }

      // Dedicated Streets Mini-Boss AI for The Barber ("The Cutthroat Stylist")
      if (enemy.ai.archetypeId === 'the_barber') {
        const nextTokens = this.updateBarberAI(
          enemy,
          archetype,
          player,
          dt,
          isBlocked,
          tokenBudget
        );
        if (nextTokens > tokenBudget) activeTokens += nextTokens - tokenBudget;
        else if (!isTokenGated) activeTokens = nextTokens;
        this.applyAntiCrowdingSpacing(
          enemy,
          entities,
          player,
          dt,
          activeTokens,
          isBlocked,
          getFloorBoundsAt
        );
        this.finalizeSmoothMovement(enemy, prevVx, prevVz, dt, getFloorBoundsAt);
        continue;
      }

      const isKnifePunk = enemy.ai.archetypeId === 'knife_punk';
      const huntingLooseBall = isKnifePunk && basketballTarget?.state === 'loose';
      const huntingHeldBall = isKnifePunk && basketballTarget?.state === 'held';

      const focusX = huntingLooseBall && basketballTarget ? basketballTarget.x : player.position.x;
      const focusZ = huntingLooseBall && basketballTarget ? basketballTarget.z : player.position.z;

      const dx = focusX - enemy.position.x;
      const dz = focusZ - enemy.position.z;
      const absDx = Math.abs(dx);
      const absDz = Math.abs(dz);

      enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;

      switch (enemy.ai.behaviorState) {
        case 'idle':
        case 'approach': {
          const desiredSide = dx >= 0 ? -1 : 1;
          const desiredDistX = huntingLooseBall ? 66 : archetype.engageRangeX * 0.85;
          let targetX = focusX + desiredSide * desiredDistX;
          let targetZ = this.clampTargetZ(
            huntingLooseBall ? focusZ : focusZ + enemy.ai.targetZOffset,
            targetX,
            getFloorBoundsAt
          );

          // If desired flank spot falls inside an obstacle or wall, aim directly at the open focus lane
          if (isBlocked && isBlocked(targetX, targetZ)) {
            const altTargetX = focusX - desiredSide * desiredDistX;
            if (!isBlocked(altTargetX, focusZ)) {
              targetX = altTargetX;
              targetZ = this.clampTargetZ(focusZ, altTargetX, getFloorBoundsAt);
            } else {
              targetX = focusX;
              targetZ = this.clampTargetZ(focusZ, focusX, getFloorBoundsAt);
            }
          }

          const moveDx = targetX - enemy.position.x;
          const moveDz = targetZ - enemy.position.z;
          const speedBoost = huntingLooseBall || huntingHeldBall ? 1.12 : 0.85;

          enemy.velocity.x =
            Math.abs(moveDx) > 14 ? Math.sign(moveDx) * enemy.moveSpeedX * speedBoost : 0;
          enemy.velocity.z = this.computeSmoothZVelocity(moveDz, enemy.moveSpeedZ * speedBoost);

          this.applyObstacleAvoidance(enemy, dt, moveDx, moveDz, isBlocked);

          const engageX = huntingLooseBall ? 105 : archetype.engageRangeX;
          const engageZ = huntingLooseBall ? 36 : archetype.engageRangeZ;
          const inRange = absDx <= engageX && absDz <= engageZ;

          if (inRange) {
            const canTakeToken =
              huntingLooseBall ||
              (!isTokenGated &&
                (huntingHeldBall || activeTokens < this.maxConcurrentAttackers));
            if (!enemy.ai.hasAttackToken && canTakeToken) {
              enemy.ai.hasAttackToken = true;
              activeTokens += 1;
            }
            if (enemy.ai.hasAttackToken && archetype.movePool.length > 0) {
              enemy.ai.behaviorState = 'windup';
              enemy.ai.stateTimer = huntingLooseBall ? 0.16 : archetype.windupSeconds;
              enemy.ai.queuedMoveId =
                archetype.movePool[Math.floor(Math.random() * archetype.movePool.length)];
              enemy.velocity.x = 0;
              enemy.velocity.z = 0;
            } else {
              enemy.ai.behaviorState = 'reposition';
              enemy.ai.stateTimer = 1.5;
              if ((enemy.ai.zDecisionCooldown ?? 0) <= 0) {
                enemy.ai.targetZOffset = (Math.random() - 0.5) * 64;
              }
            }
          } else {
            enemy.ai.behaviorState = 'approach';
          }
          break;
        }

        case 'reposition': {
          enemy.ai.stateTimer -= dt;
          const repDx = -Math.sign(dx || 1);
          const repTargetZ = this.clampTargetZ(
            player.position.z + enemy.ai.targetZOffset,
            enemy.position.x,
            getFloorBoundsAt
          );
          const repDz = repTargetZ - enemy.position.z;
          enemy.velocity.x = repDx * enemy.moveSpeedX * 0.35;
          enemy.velocity.z = this.computeSmoothZVelocity(repDz, enemy.moveSpeedZ * 0.58);
          this.applyObstacleAvoidance(enemy, dt, repDx, repDz, isBlocked);
          if (enemy.ai.stateTimer <= 0) {
            enemy.ai.behaviorState = 'approach';
          }
          break;
        }

        case 'windup': {
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
          enemy.ai.stateTimer -= dt;
          if (enemy.ai.stateTimer <= 0) {
            const moveId = enemy.ai.queuedMoveId ?? archetype.movePool[0];
            if (moveId) {
              this.combat.tryStartMove(enemy, moveId);
            }
            enemy.ai.behaviorState = 'attack';
          }
          break;
        }

        case 'attack': {
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
          if (!enemy.combat.activeMoveId) {
            enemy.ai.hasAttackToken = false;
            enemy.ai.behaviorState = 'recover';
            enemy.ai.stateTimer = archetype.recoverySeconds;
          }
          break;
        }

        case 'recover':
        case 'hurt':
        case 'knockdown': {
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
          enemy.ai.stateTimer -= dt;
          if (enemy.ai.stateTimer <= 0) {
            enemy.ai.behaviorState = 'approach';
          }
          break;
        }
      }

      this.applyAntiCrowdingSpacing(
        enemy,
        entities,
        player,
        dt,
        activeTokens,
        isBlocked,
        getFloorBoundsAt
      );
      this.finalizeSmoothMovement(enemy, prevVx, prevVz, dt, getFloorBoundsAt);
    }
  }

  /**
   * THE GREASER Dynamic Combat Personality & Defensive Reaction State Machine:
   * - Core Reaction States: STATE_DEFEND (shoulder roll i-frames / 70% forearm guard),
   *   STATE_HURT (brief 10-15f stagger snapping right back), STATE_RETREAT (60% backpedal locked facing Richard),
   *   STATE_DEFEAT (awkward collapse handled on KO).
   * - 5 Dynamic Moods: MOOD_CONFIDENT, MOOD_AGGRESSIVE, MOOD_FRUSTRATED, MOOD_WOUNDED, MOOD_OUTNUMBERED.
   */
  private updateGreaserAI(
    enemy: GameEntity,
    archetype: {
      engageRangeX: number;
      engageRangeZ: number;
      windupSeconds: number;
      recoverySeconds: number;
      movePool: string[];
    },
    entities: GameEntity[],
    player: GameEntity,
    dt: number,
    isBlocked: ((x: number, z: number) => boolean) | undefined,
    activeTokens: number
  ): number {
    const ai = enemy.ai!;

    // Initialize Greaser personality memory on first tick
    if (ai.combatMood === undefined) ai.combatMood = 'MOOD_CONFIDENT';
    if (ai.tauntCooldown === undefined) ai.tauntCooldown = 3.2 + Math.random() * 1.8;
    if (ai.circleDirZ === undefined) ai.circleDirZ = Math.random() < 0.5 ? 1 : -1;
    if (ai.circleTimer === undefined) ai.circleTimer = MIN_Z_DECISION_COOLDOWN;
    if (ai.defendDisabledTimer === undefined) ai.defendDisabledTimer = 0;
    if (ai.defendCooldown === undefined) ai.defendCooldown = 0;
    if (ai.recentHitTimer === undefined) ai.recentHitTimer = 0;
    if (ai.playerWhiffedHeavyTimer === undefined) ai.playerWhiffedHeavyTimer = 0;
    if (ai.antiStunlockTimer === undefined) ai.antiStunlockTimer = 0;
    if (ai.comboChainRemaining === undefined) ai.comboChainRemaining = 0;

    // Tick internal timers
    if (ai.defendDisabledTimer > 0) ai.defendDisabledTimer = Math.max(0, ai.defendDisabledTimer - dt);
    if (ai.defendCooldown > 0) ai.defendCooldown = Math.max(0, ai.defendCooldown - dt);
    if (ai.tauntCooldown > 0) ai.tauntCooldown = Math.max(0, ai.tauntCooldown - dt);
    if (ai.recentHitTimer > 0) ai.recentHitTimer = Math.max(0, ai.recentHitTimer - dt);
    if (ai.playerWhiffedHeavyTimer > 0) {
      ai.playerWhiffedHeavyTimer = Math.max(0, ai.playerWhiffedHeavyTimer - dt);
    }
    if (ai.antiStunlockTimer > 0) ai.antiStunlockTimer = Math.max(0, ai.antiStunlockTimer - dt);
    ai.circleTimer -= dt;
    if (ai.circleTimer <= 0) {
      ai.circleDirZ = -(ai.circleDirZ || 1);
      ai.circleTimer = MIN_Z_DECISION_COOLDOWN + 0.4 + Math.random() * 0.9;
    }

    const dx = player.position.x - enemy.position.x;
    const dz = player.position.z - enemy.position.z;
    const absDx = Math.abs(dx);
    const absDz = Math.abs(dz);

    // Always stay locked facing Richard (never turns his back while retreating or circling)
    enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;

    // Count living allies & HP ratios for dynamic mood shifts
    let livingAllies = 0;
    for (let j = 0; j < entities.length; j++) {
      const other = entities[j];
      if (other.kind === EntityKind.Enemy && other.id !== enemy.id && !other.combat.isDead) {
        livingAllies += 1;
      }
    }
    if (livingAllies > 0) {
      ai.glanceBackDone = false;
    }

    const enemyHpPct = enemy.combat.hp / Math.max(1, enemy.combat.maxHp);
    const playerHpPct = player.combat.hp / Math.max(1, player.combat.maxHp);
    const playerRetreating =
      Math.abs(player.velocity.x) > 42 && Math.sign(player.velocity.x) === Math.sign(dx || 1);

    // Evaluate dynamic combatMood
    if (ai.defendDisabledTimer > 0) {
      ai.combatMood = 'MOOD_FRUSTRATED';
    } else if (enemyHpPct < 0.3) {
      ai.combatMood = 'MOOD_WOUNDED';
    } else if (livingAllies === 0 && playerHpPct > 0.5) {
      ai.combatMood = 'MOOD_OUTNUMBERED';
    } else if (player.combat.hitstunTimer > 0 || ai.recentHitTimer > 0 || playerRetreating) {
      ai.combatMood = 'MOOD_AGGRESSIVE';
    } else {
      ai.combatMood = 'MOOD_CONFIDENT';
    }

    // Minimal recovery snap from STATE_HURT (prevents infinite stunlock)
    if (ai.behaviorState === 'hurt') {
      ai.behaviorState = 'approach';
      ai.stateTimer = 0;
    }

    // MOOD_OUTNUMBERED one-shot glance-back toward off-screen spawn areas for backup
    if (
      ai.combatMood === 'MOOD_OUTNUMBERED' &&
      !ai.glanceBackDone &&
      ai.behaviorState !== 'attack' &&
      ai.behaviorState !== 'defend' &&
      ai.behaviorState !== 'windup'
    ) {
      ai.glanceBackDone = true;
      ai.behaviorState = 'glance_back';
      ai.stateTimer = 0.48;
      ai.hasAttackToken = false;
      enemy.velocity.x = 0;
      enemy.velocity.z = 0;
      return activeTokens;
    }

    // STATE_DEFEND trigger: incoming player melee attack at close range while CONFIDENT or WOUNDED
    // (Disabled for 3s during MOOD_FRUSTRATED, and intentionally vulnerable during 20-frame taunt)
    const canAttemptDefend =
      (ai.combatMood === 'MOOD_CONFIDENT' || ai.combatMood === 'MOOD_WOUNDED') &&
      ai.defendDisabledTimer <= 0 &&
      ai.defendCooldown <= 0 &&
      ai.behaviorState !== 'taunt' &&
      ai.behaviorState !== 'defend' &&
      ai.behaviorState !== 'attack' &&
      ai.behaviorState !== 'glance_back' &&
      player.combat.activeMoveId !== null &&
      player.combat.moveElapsed <= 0.22 &&
      absDx <= 165 &&
      absDz <= 56;

    if (canAttemptDefend) {
      const defendChance = ai.combatMood === 'MOOD_WOUNDED' ? 0.6 : 0.4;
      if (Math.random() < defendChance) {
        const useGuard =
          ai.combatMood === 'MOOD_WOUNDED' ? Math.random() < 0.8 : Math.random() < 0.5;
        ai.behaviorState = 'defend';
        ai.defendType = useGuard ? 'guard' : 'roll';
        ai.hasAttackToken = false;
        ai.comboChainRemaining = 0;
        if (useGuard) {
          ai.stateTimer = 0.42;
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
        } else {
          // Shoulder roll evades linear high attacks with brief invulnerability frames
          ai.stateTimer = 0.3;
          enemy.combat.invulnerableTimer = 0.28;
          enemy.velocity.x = -Math.sign(dx || 1) * 115;
          enemy.velocity.z = (ai.circleDirZ || 1) * 90;
        }
        return activeTokens;
      } else {
        // Prevent re-rolling defense on the same incoming swing
        ai.defendCooldown = 0.42;
      }
    }

    switch (ai.behaviorState) {
      case 'defend': {
        ai.stateTimer -= dt;
        if (ai.defendType === 'guard') {
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
        } else {
          this.applyObstacleAvoidance(enemy, dt, enemy.velocity.x, enemy.velocity.z, isBlocked);
        }
        if (ai.stateTimer <= 0) {
          ai.defendType = null;
          ai.defendCooldown = ai.combatMood === 'MOOD_WOUNDED' ? 0.72 : 1.05;
          if (ai.combatMood === 'MOOD_WOUNDED') {
            ai.behaviorState = 'retreat';
            ai.stateTimer = 0.58;
          } else {
            ai.behaviorState = 'approach';
          }
        }
        break;
      }

      case 'taunt': {
        // 20-frame (~0.34s) cocky vulnerability window
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.tauntCooldown = 4.4 + Math.random() * 2.4;
          ai.behaviorState = 'approach';
        }
        break;
      }

      case 'glance_back': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'retreat';
          ai.stateTimer = 0.62;
        }
        break;
      }

      case 'retreat': {
        // STATE_RETREAT: Backpedal away from Richard at 60% speed while locked facing Richard
        ai.stateTimer -= dt;
        const backDirX = -Math.sign(dx || 1);
        enemy.velocity.x = backDirX * enemy.moveSpeedX * 0.6;
        enemy.velocity.z = this.computeSmoothZVelocity(dz, enemy.moveSpeedZ * 0.36, 22, 48);
        this.applyObstacleAvoidance(enemy, dt, backDirX, dz, isBlocked);
        if (ai.stateTimer <= 0 || absDx >= 265) {
          ai.behaviorState = 'approach';
        }
        break;
      }

      case 'idle':
      case 'approach':
      case 'reposition': {
        const mood = ai.combatMood;

        // Player whiffed heavy attack -> spacing reset via STATE_RETREAT (unless frustrated/aggressive)
        if (
          ai.playerWhiffedHeavyTimer > 0 &&
          absDx < 180 &&
          (mood === 'MOOD_CONFIDENT' || mood === 'MOOD_WOUNDED')
        ) {
          ai.playerWhiffedHeavyTimer = 0;
          ai.behaviorState = 'retreat';
          ai.stateTimer = 0.48;
          break;
        }

        // MOOD_CONFIDENT periodic taunt (20-frame vulnerability window)
        if (
          mood === 'MOOD_CONFIDENT' &&
          ai.tauntCooldown <= 0 &&
          absDx >= 135 &&
          absDx <= 285 &&
          absDz <= 68
        ) {
          ai.behaviorState = 'taunt';
          ai.stateTimer = 0.34;
          ai.hasAttackToken = false;
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
          break;
        }

        // MOOD_WOUNDED & MOOD_OUTNUMBERED favor STATE_RETREAT to maintain safe distance
        if (mood === 'MOOD_WOUNDED' && absDx < 142 && ai.defendCooldown > 0.25) {
          ai.behaviorState = 'retreat';
          ai.stateTimer = 0.6;
          break;
        }
        if (
          mood === 'MOOD_OUTNUMBERED' &&
          absDx < 178 &&
          ai.playerWhiffedHeavyTimer <= 0 &&
          !player.combat.activeMoveId
        ) {
          ai.behaviorState = 'retreat';
          ai.stateTimer = 0.56;
          break;
        }

        // Compute mood-driven speed and positioning
        const desiredSide = dx >= 0 ? -1 : 1;
        let speedMult = 0.9;
        let desiredDistX = archetype.engageRangeX * 0.85;
        let lateralZBias = 0;

        if (mood === 'MOOD_AGGRESSIVE') {
          speedMult = 1.2; // 120% aggressive rush speed
          desiredDistX = archetype.engageRangeX * 0.72;
        } else if (mood === 'MOOD_FRUSTRATED') {
          speedMult = 1.12; // Reckless rush forward
          desiredDistX = archetype.engageRangeX * 0.78;
        } else if (mood === 'MOOD_CONFIDENT') {
          speedMult = 0.92;
          desiredDistX = absDx > 195 ? archetype.engageRangeX * 0.92 : 162;
          lateralZBias = (ai.circleDirZ || 1) * 44; // Lateral Z-axis circling
        } else if (mood === 'MOOD_WOUNDED') {
          speedMult = 0.78;
          desiredDistX = 156;
        } else if (mood === 'MOOD_OUTNUMBERED') {
          speedMult = 0.84;
          desiredDistX = 186;
        }

        let targetX = player.position.x + desiredSide * desiredDistX;
        let targetZ = player.position.z + lateralZBias;

        if (isBlocked && isBlocked(targetX, targetZ)) {
          const altTargetX = player.position.x - desiredSide * desiredDistX;
          if (!isBlocked(altTargetX, player.position.z)) {
            targetX = altTargetX;
            targetZ = player.position.z;
          } else {
            targetX = player.position.x;
            targetZ = player.position.z;
          }
        }

        const moveDx = targetX - enemy.position.x;
        const moveDz = targetZ - enemy.position.z;

        enemy.velocity.x =
          Math.abs(moveDx) > 14 ? Math.sign(moveDx) * enemy.moveSpeedX * speedMult : 0;
        enemy.velocity.z = this.computeSmoothZVelocity(moveDz, enemy.moveSpeedZ * speedMult);

        this.applyObstacleAvoidance(enemy, dt, moveDx, moveDz, isBlocked);

        // Strike engagement rules per mood
        const inRange = absDx <= archetype.engageRangeX + 8 && absDz <= archetype.engageRangeZ + 4;
        const outnumberedOpening =
          mood !== 'MOOD_OUTNUMBERED' ||
          ai.playerWhiffedHeavyTimer > 0 ||
          player.combat.activeMoveId !== null ||
          absDx <= 112;

        if (inRange && outnumberedOpening) {
          const canTakeToken = activeTokens < this.maxConcurrentAttackers;

          if (!ai.hasAttackToken && canTakeToken) {
            ai.hasAttackToken = true;
            activeTokens += 1;
          }

          if (ai.hasAttackToken) {
            ai.behaviorState = 'windup';
            enemy.velocity.x = 0;
            enemy.velocity.z = 0;

            if (mood === 'MOOD_FRUSTRATED') {
              // Heavier, slower, high-damage reckless haymaker
              ai.queuedMoveId = 'greaser_haymaker';
              ai.stateTimer = 0.36;
              ai.comboChainRemaining = 0;
            } else if (mood === 'MOOD_AGGRESSIVE') {
              // Immediately chains 2-to-3 hit melee combinations
              ai.queuedMoveId = 'greaser_jab';
              ai.stateTimer = 0.14;
              ai.comboChainRemaining = Math.random() < 0.55 ? 2 : 1;
            } else if (mood === 'MOOD_WOUNDED') {
              // Hesitates before initiating attack
              ai.queuedMoveId = 'greaser_jab';
              ai.stateTimer = archetype.windupSeconds * 1.48;
              ai.comboChainRemaining = 0;
            } else if (mood === 'MOOD_OUTNUMBERED') {
              ai.queuedMoveId = 'greaser_cross';
              ai.stateTimer = archetype.windupSeconds * 0.92;
              ai.comboChainRemaining = 0;
            } else {
              // MOOD_CONFIDENT
              ai.queuedMoveId = Math.random() < 0.55 ? 'greaser_jab' : 'greaser_cross';
              ai.stateTimer = archetype.windupSeconds;
              ai.comboChainRemaining = Math.random() < 0.35 ? 1 : 0;
            }
          } else {
            ai.behaviorState = 'retreat';
            ai.stateTimer = 0.45;
          }
        } else {
          ai.behaviorState = 'approach';
        }
        break;
      }

      case 'windup': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          const moveId = ai.queuedMoveId ?? 'greaser_jab';
          this.combat.tryStartMove(enemy, moveId);
          ai.behaviorState = 'attack';
        }
        break;
      }

      case 'attack': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        if (!enemy.combat.activeMoveId) {
          // Chain 2-to-3 hit combo immediately if target remains in strike range
          if (
            ai.comboChainRemaining > 0 &&
            absDx <= archetype.engageRangeX + 28 &&
            absDz <= archetype.engageRangeZ + 14
          ) {
            const nextMove =
              ai.comboChainRemaining >= 2 ? 'greaser_cross' : 'greaser_combo_finisher';
            ai.comboChainRemaining -= 1;
            this.combat.tryStartMove(enemy, nextMove);
          } else {
            ai.hasAttackToken = false;
            ai.comboChainRemaining = 0;
            if (ai.combatMood === 'MOOD_WOUNDED' || ai.combatMood === 'MOOD_OUTNUMBERED') {
              ai.behaviorState = 'retreat';
              ai.stateTimer = 0.56;
            } else {
              ai.behaviorState = 'recover';
              ai.stateTimer =
                ai.combatMood === 'MOOD_FRUSTRATED'
                  ? 0.54
                  : ai.combatMood === 'MOOD_AGGRESSIVE'
                    ? 0.22
                    : archetype.recoverySeconds;
            }
          }
        }
        break;
      }

      case 'recover':
      case 'knockdown': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'approach';
        }
        break;
      }
    }

    return activeTokens;
  }

  /**
   * ENEMY_JUNKIE_01 — THE JUNKIE AI State Machine (10 States + 4 Attacks + Desperation Mode):
   * States: IDLE, APPROACH, ATTACK (with WINDUP + Double Scramble), RECOVERY / MISS_RECOVERY,
   *         HIT_REACTION, STAGGER, RETREAT, KNOCKDOWN, GET_UP, DEFEATED.
   * Attacks:
   *  - Attack A: Desperate Lunge (fast startup, forward body-throw displacement, vulnerable miss recovery)
   *  - Attack B: Wild Swing (slower readable startup, wide arc, off-balance miss recovery)
   *  - Attack C: Double Scramble (2 distinct erratic forward impulses + brief pause aiming at Richard)
   *  - Attack D: Panic Retreat (quick backward scramble with stumble hitch, then reevaluates/reengages)
   * Desperation Mode (< 30% HP, activates once, persists until defeat):
   *  - Increases speed, attack frequency, aggression, slight recovery speedup, agitated idle, lowers retreat rate
   *  - Does NOT automatically boost damage.
   */
  private updateJunkieAI(
    enemy: GameEntity,
    archetype: {
      engageRangeX: number;
      engageRangeZ: number;
      windupSeconds: number;
      recoverySeconds: number;
      movePool: string[];
    },
    player: GameEntity,
    dt: number,
    isBlocked: ((x: number, z: number) => boolean) | undefined,
    activeTokens: number
  ): number {
    const ai = enemy.ai!;
    const cfg = JUNKIE_BALANCE_CONFIG.stats;

    // Initialize Junkie memory on first tick
    if (ai.retreatCooldown === undefined) ai.retreatCooldown = 1.5;
    if (ai.staggerTimer === undefined) ai.staggerTimer = 0;
    if (ai.getUpTimer === undefined) ai.getUpTimer = 0;
    if (ai.scrambleStep === undefined) ai.scrambleStep = 0;
    if (ai.hitChainDecayTimer === undefined) ai.hitChainDecayTimer = 0;

    if (ai.retreatCooldown > 0) ai.retreatCooldown = Math.max(0, ai.retreatCooldown - dt);
    if (ai.hitChainDecayTimer > 0) {
      ai.hitChainDecayTimer = Math.max(0, ai.hitChainDecayTimer - dt);
      if (ai.hitChainDecayTimer === 0) {
        ai.consecutiveHitsTaken = 0;
      }
    }

    // One-time DESPERATION MODE activation below 30% HP (persists until defeat)
    const hpRatio = enemy.combat.hp / Math.max(1, enemy.combat.maxHp);
    if (!ai.desperationActive && hpRatio > 0 && hpRatio < cfg.desperationHpThreshold) {
      ai.desperationActive = true;
    }

    const desperate = Boolean(ai.desperationActive);
    const speedMult = desperate ? cfg.desperationSpeedMult : 1.0;
    const windupMult = desperate ? cfg.desperationWindupMult : 1.0;
    const recoveryMult = desperate ? cfg.desperationRecoveryMult : 1.0;

    const dx = player.position.x - enemy.position.x;
    const dz = player.position.z - enemy.position.z;
    const absDx = Math.abs(dx);
    const absDz = Math.abs(dz);

    // Preserve correct side-facing orientation toward Richard (except mid-lunge commitment)
    if (ai.behaviorState !== 'attack' && ai.behaviorState !== 'get_up') {
      enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
    }

    // Transition from HIT_REACTION into STAGGER if stagger was queued on heavy/chained impact
    if (ai.behaviorState === 'hurt') {
      if (ai.staggerTimer > 0) {
        ai.behaviorState = 'stagger';
        ai.stateTimer = ai.staggerTimer;
      } else {
        // After absorbing a hit, occasionally trigger Attack D (Panic Retreat) unless desperate
        const retreatRoll = desperate ? cfg.desperationRetreatChance : cfg.normalRetreatChance;
        if (ai.retreatCooldown <= 0 && absDx < 155 && Math.random() < retreatRoll) {
          ai.behaviorState = 'retreat';
          ai.stateTimer = 0.56;
          ai.retreatCooldown = desperate ? 4.8 : 2.6;
        } else {
          ai.behaviorState = 'approach';
          ai.stateTimer = 0;
        }
      }
    }

    switch (ai.behaviorState) {
      // STATE 9 — GET_UP: finishes JNK_10 get-up before restoring combat control
      case 'get_up': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.isSprinting = false;
        ai.hasAttackToken = false;
        ai.getUpTimer = Math.max(0, (ai.getUpTimer ?? ai.stateTimer) - dt);
        ai.stateTimer = ai.getUpTimer;
        if (ai.getUpTimer <= 0) {
          ai.behaviorState = 'idle';
          ai.stateTimer = desperate ? 0.14 : 0.3;
        }
        break;
      }

      // STATE 6 — STAGGER: plays JNK_08, interrupts movement & attacks until recovery
      case 'stagger': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.isSprinting = false;
        ai.hasAttackToken = false;
        ai.staggerTimer = Math.max(0, (ai.staggerTimer ?? ai.stateTimer) - dt);
        ai.stateTimer = ai.staggerTimer;
        if (ai.staggerTimer <= 0) {
          ai.behaviorState = 'approach';
        }
        break;
      }

      // STATE 1 — IDLE: plays JNK_01 Idle Twitch (agitated in Desperation Mode), monitors player distance
      case 'idle': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.isSprinting = false;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'approach';
        }
        break;
      }

      // STATE 2 — APPROACH: uneven walking (JNK_02) or desperate run (JNK_03) when closing fast
      case 'approach':
      case 'reposition': {
        // Attack D — PANIC RETREAT if cornered too closely after a pause (reduced frequency when desperate)
        const retreatRoll = desperate ? cfg.desperationRetreatChance : cfg.normalRetreatChance;
        if (
          ai.retreatCooldown <= 0 &&
          absDx < 92 &&
          player.combat.activeMoveId !== null &&
          Math.random() < retreatRoll * 0.45
        ) {
          ai.behaviorState = 'retreat';
          ai.stateTimer = 0.54;
          ai.retreatCooldown = desperate ? 5.2 : 2.8;
          ai.hasAttackToken = false;
          break;
        }

        // Attack C — DOUBLE SCRAMBLE: at mid-range (165..320px), burst forward in 2 uneven impulses
        if (
          absDx >= 165 &&
          absDx <= 325 &&
          absDz <= 64 &&
          Math.random() < (desperate ? 0.045 : 0.022)
        ) {
          ai.behaviorState = 'scramble';
          ai.scrambleStep = 0; // Impulse 1 -> micro-pause -> Impulse 2 -> pre-attack pause
          ai.stateTimer = 0.22;
          ai.isSprinting = true;
          break;
        }

        const desiredSide = dx >= 0 ? -1 : 1;
        const desiredDistX = archetype.engageRangeX * 0.84;
        let targetX = player.position.x + desiredSide * desiredDistX;
        let targetZ = player.position.z + ai.targetZOffset * 0.4;

        if (isBlocked && isBlocked(targetX, targetZ)) {
          const altTargetX = player.position.x - desiredSide * desiredDistX;
          if (!isBlocked(altTargetX, player.position.z)) {
            targetX = altTargetX;
            targetZ = player.position.z;
          } else {
            targetX = player.position.x;
            targetZ = player.position.z;
          }
        }

        const moveDx = targetX - enemy.position.x;
        const moveDz = targetZ - enemy.position.z;

        // Erratic uneven stride speed + Desperation sprint
        const sprintNow = desperate || absDx > 260;
        ai.isSprinting = sprintNow;
        const gaitSpeed = (sprintNow ? 1.06 : 0.84) * speedMult;

        enemy.velocity.x =
          Math.abs(moveDx) > 14 ? Math.sign(moveDx) * enemy.moveSpeedX * gaitSpeed : 0;
        enemy.velocity.z = this.computeSmoothZVelocity(moveDz, enemy.moveSpeedZ * gaitSpeed);

        this.applyObstacleAvoidance(enemy, dt, moveDx, moveDz, isBlocked);

        // Attack A — DESPERATE LUNGE from mid-close range to punish stationary players
        const inLungeRange =
          absDx >= cfg.lungeTriggerMinX &&
          absDx <= cfg.lungeTriggerMaxX &&
          absDz <= archetype.engageRangeZ + 4;
        const inMeleeRange = absDx <= archetype.engageRangeX && absDz <= archetype.engageRangeZ;

        if (inMeleeRange || (inLungeRange && Math.random() < (desperate ? 0.08 : 0.04))) {
          const canTakeToken = activeTokens < this.maxConcurrentAttackers;
          if (!ai.hasAttackToken && canTakeToken) {
            ai.hasAttackToken = true;
            activeTokens += 1;
          }
          if (ai.hasAttackToken) {
            const chooseLunge =
              inLungeRange && !inMeleeRange
                ? true
                : Math.random() < (desperate ? 0.58 : 0.45);
            ai.queuedMoveId = chooseLunge ? 'junkie_desperate_lunge' : 'junkie_wild_swing';
            ai.behaviorState = 'windup';
            ai.isSprinting = false;
            ai.stateTimer = (chooseLunge ? 0.14 : archetype.windupSeconds) * windupMult;
            enemy.velocity.x = 0;
            enemy.velocity.z = 0;
          } else {
            // Brief nervous twitch idle before repositioning
            ai.behaviorState = 'idle';
            ai.stateTimer = desperate ? 0.18 : 0.42;
            if ((ai.zDecisionCooldown ?? 0) <= 0) {
              ai.targetZOffset = (Math.random() - 0.5) * 64;
            }
          }
        }
        break;
      }

      // ATTACK C — DOUBLE SCRAMBLE: 2 distinct uneven forward impulses + brief pause -> tracks Richard into attack
      case 'scramble': {
        ai.stateTimer -= dt;
        const step = ai.scrambleStep ?? 0;
        const dirX = Math.sign(dx || enemy.facing);

        if (step === 0 || step === 2) {
          // Rapid forward movement impulse (impulse 1 or impulse 2)
          ai.isSprinting = true;
          const burst = (step === 0 ? 1.32 : 1.44) * speedMult;
          enemy.velocity.x = dirX * enemy.moveSpeedX * burst;
          enemy.velocity.z = this.computeSmoothZVelocity(dz, enemy.moveSpeedZ * 0.9, 14, 48);
          this.applyObstacleAvoidance(enemy, dt, dx, dz, isBlocked);
        } else {
          // Brief uneven stumble/pause between impulses or right before attacking
          ai.isSprinting = false;
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
        }

        if (ai.stateTimer <= 0) {
          if (step === 0) {
            ai.scrambleStep = 1;
            ai.stateTimer = desperate ? 0.08 : 0.12;
          } else if (step === 1) {
            ai.scrambleStep = 2;
            ai.stateTimer = 0.2;
          } else if (step === 2) {
            ai.scrambleStep = 3;
            ai.stateTimer = desperate ? 0.09 : 0.14; // Brief pause before attack
          } else {
            // Attack follows player's updated position if within combat reach
            ai.scrambleStep = 0;
            ai.isSprinting = false;
            enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
            if (
              absDx <= cfg.lungeTriggerMaxX &&
              absDz <= archetype.engageRangeZ + 8 &&
              (ai.hasAttackToken || activeTokens < this.maxConcurrentAttackers)
            ) {
              if (!ai.hasAttackToken) {
                ai.hasAttackToken = true;
                activeTokens += 1;
              }
              const useLunge = absDx > archetype.engageRangeX || Math.random() < 0.52;
              ai.queuedMoveId = useLunge ? 'junkie_desperate_lunge' : 'junkie_wild_swing';
              ai.lastAttackMissed = false;
              this.combat.tryStartMove(enemy, ai.queuedMoveId);
              ai.behaviorState = 'attack';
            } else {
              ai.behaviorState = 'approach';
            }
          }
        }
        break;
      }

      // STATE 7 — RETREAT (Attack D — Panic Retreat): quick backward scramble with stumble hitch
      case 'retreat': {
        ai.stateTimer -= dt;
        const backDirX = -Math.sign(dx || 1);
        // Brief stumble hitch midway through retreat communicating poor coordination
        const stumbling = ai.stateTimer > 0.2 && ai.stateTimer < 0.3;
        ai.isSprinting = !stumbling;
        const retreatSpeed = stumbling ? 0.35 : 1.12 * speedMult;
        enemy.velocity.x = backDirX * enemy.moveSpeedX * retreatSpeed;
        enemy.velocity.z = this.computeSmoothZVelocity(dz, enemy.moveSpeedZ * 0.42, 20, 48);
        this.applyObstacleAvoidance(enemy, dt, backDirX, dz, isBlocked);

        if (ai.stateTimer <= 0 || absDx >= 285) {
          ai.isSprinting = false;
          // Reevaluate player distance: either snap right back into Double Scramble or brief twitch idle
          if (absDx <= 265 && Math.random() < (desperate ? 0.72 : 0.45)) {
            ai.behaviorState = 'scramble';
            ai.scrambleStep = 0;
            ai.stateTimer = 0.2;
          } else {
            ai.behaviorState = 'idle';
            ai.stateTimer = desperate ? 0.14 : 0.34;
          }
        }
        break;
      }

      case 'windup': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.isSprinting = false;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          const moveId = ai.queuedMoveId ?? 'junkie_wild_swing';
          ai.lastAttackMissed = false;
          this.combat.tryStartMove(enemy, moveId);
          ai.behaviorState = 'attack';
        }
        break;
      }

      // STATE 3 — ATTACK: executes Desperate Lunge (with forward body-throw displacement) or Wild Swing
      case 'attack': {
        ai.isSprinting = false;
        if (
          enemy.combat.activeMoveId === 'junkie_desperate_lunge' &&
          enemy.combat.moveElapsed >= 0.05 &&
          enemy.combat.moveElapsed <= 0.27
        ) {
          // Attack A forward body-throw displacement
          enemy.velocity.x = enemy.facing * cfg.lungeDisplacementSpeedX * (desperate ? 1.1 : 1.0);
          enemy.velocity.z = this.computeSmoothZVelocity(dz, 55, 14, 44);
          this.applyObstacleAvoidance(enemy, dt, enemy.velocity.x, enemy.velocity.z, isBlocked);
        } else {
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
        }

        if (!enemy.combat.activeMoveId) {
          ai.hasAttackToken = false;
          if (ai.lastAttackMissed) {
            // STATE 4 (Miss Variant) — JNK_06 Attack Miss / Recovery leaving a vulnerable counter window
            ai.lastAttackMissed = false;
            ai.behaviorState = 'miss_recovery';
            ai.stateTimer = cfg.missRecoverySeconds * recoveryMult;
          } else {
            // STATE 4 (Hit Variant) — standard recovery
            ai.behaviorState = 'recover';
            ai.stateTimer = archetype.recoverySeconds * recoveryMult;
          }
        }
        break;
      }

      // STATE 4 — RECOVERY / MISS_RECOVERY: vulnerable counter window, then returns to approach/retreat
      case 'miss_recovery':
      case 'recover': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.isSprinting = false;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          const retreatChance = desperate ? cfg.desperationRetreatChance : cfg.normalRetreatChance;
          if (ai.retreatCooldown <= 0 && absDx < 145 && Math.random() < retreatChance) {
            ai.behaviorState = 'retreat';
            ai.stateTimer = 0.5;
            ai.retreatCooldown = desperate ? 5.0 : 2.8;
          } else if (Math.random() < (desperate ? 0.15 : 0.35)) {
            ai.behaviorState = 'idle';
            ai.stateTimer = desperate ? 0.16 : 0.38;
          } else {
            ai.behaviorState = 'approach';
          }
        }
        break;
      }

      case 'knockdown': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.isSprinting = false;
        break;
      }
    }

    return activeTokens;
  }

  /**
   * GIRL_ENEMY (Punk Brawler Archetype) — Glass-Cannon Rushdown / Close-Range Brawler AI:
   * 1. PATROL: Paces horizontally within 150px of spawn point at 120 px/s until Richard enters 350px aggro range.
   * 2. AGGRO / ERRATIC APPROACH: Charges at 280 px/s in short 0.4s-0.7s bursts separated by 0.15s micro-pauses
   *    or 20% lateral/backward feint jukes. Always locks horizontal facing toward Richard when within 120px.
   * 3. TAUNT / FEINT: 25% chance at mid-range to halt in 3/4 combat stance for 0.5s before lunging in.
   * 4. COMBAT / SHORT COMBOS: Only engages within < 65px melee range, executing 2-to-3 hit strings
   *    (Jab->Jab->Claw OR Claw->Jab) followed by mandatory 0.6s ATTACK_RECOVERY.
   * 5. HIT_STUN & RETREAT: 100% interruptible on hit (0.3s DAMAGE_STAGGER), immediately followed by a
   *    quick 80px back-step retreat before re-engaging aggressively.
   */
  private updateGirlAI(
    enemy: GameEntity,
    archetype: {
      engageRangeX: number;
      engageRangeZ: number;
      windupSeconds: number;
      recoverySeconds: number;
      movePool: string[];
    },
    player: GameEntity,
    dt: number,
    isBlocked: ((x: number, z: number) => boolean) | undefined,
    activeTokens: number
  ): number {
    const ai = enemy.ai!;
    const cfg = GIRL_BALANCE_CONFIG.stats;

    // Initialize Girl Brawler state memory on first tick
    if (ai.spawnOriginX === undefined) {
      ai.spawnOriginX = enemy.position.x;
      ai.patrolDir = enemy.facing === FacingDirection.Left ? -1 : 1;
      ai.hasAggro = false;
      ai.tauntCooldown = 1.6;
      ai.burstPhase = 'dash';
      ai.burstTimer = cfg.dashMinSeconds + Math.random() * (cfg.dashMaxSeconds - cfg.dashMinSeconds);
      ai.feintDirZ = Math.random() < 0.5 ? 1 : -1;
      ai.comboQueue = [];
      ai.retreatDistanceRemaining = 0;
      ai.behaviorState = 'patrol';
    }

    if (ai.tauntCooldown === undefined) ai.tauntCooldown = 0;
    if (ai.tauntCooldown > 0) ai.tauntCooldown = Math.max(0, ai.tauntCooldown - dt);

    const dx = player.position.x - enemy.position.x;
    const dz = player.position.z - enemy.position.z;
    const absDx = Math.abs(dx);
    const absDz = Math.abs(dz);
    const distToPlayer = Math.hypot(dx, dz);

    // 5. HIT_STUN & RETREAT: Recovering from 0.3s DAMAGE_STAGGER triggers an immediate 80px back-step retreat
    if (ai.behaviorState === 'hurt') {
      ai.hasAggro = true;
      ai.comboQueue = [];
      ai.hasAttackToken = false;
      ai.isSprinting = false;
      if ((ai.retreatDistanceRemaining ?? 0) > 0) {
        ai.behaviorState = 'retreat';
        ai.stateTimer = 0.42; // Safety cap in case her back is pinned against an obstacle/wall
      } else {
        ai.behaviorState = 'approach';
        ai.burstPhase = 'dash';
        ai.burstTimer = cfg.dashMinSeconds + Math.random() * (cfg.dashMaxSeconds - cfg.dashMinSeconds);
      }
    }

    // 1. PATROL -> AGGRO detection (350px aggro radius)
    if (!ai.hasAggro) {
      if (distToPlayer <= cfg.aggroRange) {
        ai.hasAggro = true;
        ai.behaviorState = 'approach';
        ai.burstPhase = 'dash';
        ai.burstTimer = cfg.dashMinSeconds + Math.random() * (cfg.dashMaxSeconds - cfg.dashMinSeconds);
      } else {
        ai.behaviorState = 'patrol';
      }
    }

    // Always flip horizontal facing (scaleX) toward Richard when within 120px or during active combat states
    if (
      ai.hasAggro &&
      absDx > 8 &&
      (absDx <= cfg.faceLockRange ||
        ai.behaviorState === 'windup' ||
        ai.behaviorState === 'attack' ||
        ai.behaviorState === 'taunt' ||
        ai.behaviorState === 'retreat' ||
        ai.behaviorState === 'recover')
    ) {
      enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
    }

    switch (ai.behaviorState) {
      // 1. PATROL: Paces horizontally within +/-150px of spawnOriginX at 120 px/s
      case 'patrol': {
        ai.isSprinting = false;
        ai.hasAttackToken = false;
        const originX = ai.spawnOriginX;
        let dir = ai.patrolDir ?? 1;

        if (enemy.position.x >= originX + cfg.patrolRadius) {
          dir = -1;
        } else if (enemy.position.x <= originX - cfg.patrolRadius) {
          dir = 1;
        } else if (isBlocked && isBlocked(enemy.position.x + dir * 32, enemy.position.z)) {
          dir = -dir;
        }

        ai.patrolDir = dir;
        enemy.facing = dir >= 0 ? FacingDirection.Right : FacingDirection.Left;
        enemy.velocity.x = dir * cfg.walkSpeedX;
        enemy.velocity.z = 0;
        break;
      }

      // 2. AGGRO / ERRATIC APPROACH: 280 px/s sudden 0.4s-0.7s bursts + 0.15s micro-pauses + 20% juke feints
      case 'idle':
      case 'approach':
      case 'reposition': {
        const inMeleeRange = absDx <= cfg.meleeRangeX && absDz <= cfg.meleeRangeZ;

        // 4. COMBAT / SHORT COMBOS: Engages strictly within melee range (< 65px)
        if (inMeleeRange) {
          const canTakeToken = activeTokens < this.maxConcurrentAttackers;
          if (!ai.hasAttackToken && canTakeToken) {
            ai.hasAttackToken = true;
            activeTokens += 1;
          }

          if (ai.hasAttackToken) {
            // Fast 2-to-3 hit strings: Quick Jab -> Quick Jab -> Claw Scratch OR Claw Scratch -> Quick Jab
            const combo: string[] =
              Math.random() < 0.55
                ? ['girl_jab', 'girl_jab', 'girl_claw_scratch']
                : ['girl_claw_scratch', 'girl_jab'];
            ai.queuedMoveId = combo.shift() ?? 'girl_jab';
            ai.comboQueue = combo;
            ai.behaviorState = 'windup';
            ai.stateTimer = 0.08;
            ai.isSprinting = false;
            enemy.velocity.x = 0;
            enemy.velocity.z = 0;
            enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
            break;
          } else {
            // If attack token cap is full, perform a brief lateral feint juke instead of idling passively
            ai.behaviorState = 'feint';
            ai.stateTimer = cfg.feintDurationSeconds;
            if ((ai.zDecisionCooldown ?? 0) <= 0) {
              ai.feintDirZ = Math.random() < 0.5 ? 1 : -1;
            }
            ai.isSprinting = false;
            break;
          }
        }

        ai.burstTimer = (ai.burstTimer ?? 0) - dt;

        if (ai.burstPhase === 'pause') {
          // 0.15s erratic micro-pause between bursts
          ai.isSprinting = false;
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
          enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;

          if (ai.burstTimer <= 0) {
            // 3. TAUNT / FEINT (25% trigger chance at mid-range)
            const atMidRange = absDx >= 105 && absDx <= 235 && absDz <= 72;
            if (atMidRange && ai.tauntCooldown <= 0 && Math.random() < cfg.tauntTriggerChance) {
              ai.behaviorState = 'taunt';
              ai.stateTimer = cfg.tauntDurationSeconds;
              ai.tauntCooldown = 3.0;
              ai.isSprinting = false;
              enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
              break;
            }

            // Resume sudden sprint dash burst (0.4s-0.7s)
            ai.burstPhase = 'dash';
            ai.burstTimer =
              cfg.dashMinSeconds + Math.random() * (cfg.dashMaxSeconds - cfg.dashMinSeconds);
          }
          break;
        }

        // Active sprint burst toward Richard at 280 px/s
        const desiredSide = dx >= 0 ? -1 : 1;
        let targetX = player.position.x + desiredSide * 46;
        let targetZ = player.position.z;

        if (isBlocked && isBlocked(targetX, targetZ)) {
          const altTargetX = player.position.x - desiredSide * 46;
          if (!isBlocked(altTargetX, player.position.z)) {
            targetX = altTargetX;
          } else {
            targetX = player.position.x;
          }
        }

        const moveDx = targetX - enemy.position.x;
        const moveDz = targetZ - enemy.position.z;

        ai.isSprinting = Math.abs(moveDx) > 14;
        enemy.velocity.x = Math.abs(moveDx) > 14 ? Math.sign(moveDx) * cfg.sprintSpeedX : 0;
        enemy.velocity.z = this.computeSmoothZVelocity(moveDz, cfg.moveSpeedZ * 1.1, 12, 44);
        if (absDx > cfg.faceLockRange && Math.abs(enemy.velocity.x) > 10) {
          enemy.facing = enemy.velocity.x >= 0 ? FacingDirection.Right : FacingDirection.Left;
        }

        this.applyObstacleAvoidance(enemy, dt, moveDx, moveDz, isBlocked);

        if (ai.burstTimer <= 0) {
          // End of burst: 25% mid-range Taunt check, 20% lateral/backward Feint juke, else 0.15s micro-pause
          const atMidRange = absDx >= 105 && absDx <= 235 && absDz <= 72;
          if (atMidRange && ai.tauntCooldown <= 0 && Math.random() < cfg.tauntTriggerChance) {
            ai.behaviorState = 'taunt';
            ai.stateTimer = cfg.tauntDurationSeconds;
            ai.tauntCooldown = 3.0;
            ai.isSprinting = false;
            enemy.velocity.x = 0;
            enemy.velocity.z = 0;
            enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
          } else if (Math.random() < cfg.feintChance) {
            ai.behaviorState = 'feint';
            ai.stateTimer = cfg.feintDurationSeconds;
            if ((ai.zDecisionCooldown ?? 0) <= 0) {
              ai.feintDirZ = Math.random() < 0.5 ? 1 : -1;
            }
            ai.isSprinting = false;
          } else {
            ai.burstPhase = 'pause';
            ai.burstTimer = cfg.microPauseSeconds;
            ai.isSprinting = false;
            enemy.velocity.x = 0;
            enemy.velocity.z = 0;
          }
        }
        break;
      }

      // 2b. ERRATIC FEINT JUKE: Brief lateral/backward juke before lunging back into a sprint burst
      case 'feint': {
        ai.isSprinting = false;
        ai.stateTimer -= dt;
        const backDirX = -Math.sign(dx || 1);
        enemy.velocity.x = backDirX * cfg.walkSpeedX * 1.1;
        enemy.velocity.z = (ai.feintDirZ || 1) * cfg.moveSpeedZ * 1.05;
        if (absDx <= cfg.faceLockRange) {
          enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        }
        this.applyObstacleAvoidance(enemy, dt, enemy.velocity.x, enemy.velocity.z, isBlocked);

        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'approach';
          ai.burstPhase = 'dash';
          ai.burstTimer =
            cfg.dashMinSeconds + Math.random() * (cfg.dashMaxSeconds - cfg.dashMinSeconds);
        }
        break;
      }

      // 3. TAUNT / FEINT: Halts in 3/4 combat stance for 0.5s before lunging into an attack
      case 'taunt': {
        ai.isSprinting = false;
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'approach';
          ai.burstPhase = 'dash';
          ai.burstTimer = 0.55;
        }
        break;
      }

      // 4a. SHORT COMBO WINDUP
      case 'windup': {
        ai.isSprinting = false;
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          const moveId = ai.queuedMoveId ?? 'girl_jab';
          this.combat.tryStartMove(enemy, moveId);
          ai.behaviorState = 'attack';
        }
        break;
      }

      // 4b. SHORT COMBO EXECUTION: Chains 2-to-3 hit string, then enters mandatory 0.6s ATTACK_RECOVERY
      case 'attack': {
        ai.isSprinting = false;
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        if (!enemy.combat.activeMoveId) {
          const queue = ai.comboQueue ?? [];
          if (queue.length > 0 && absDx <= cfg.meleeRangeX + 20 && absDz <= cfg.meleeRangeZ + 10) {
            const nextMove = queue.shift()!;
            enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
            this.combat.tryStartMove(enemy, nextMove);
          } else {
            ai.comboQueue = [];
            ai.hasAttackToken = false;
            ai.behaviorState = 'recover';
            ai.stateTimer = cfg.attackRecoverySeconds;
          }
        }
        break;
      }

      // 4c. MANDATORY 0.6s ATTACK_RECOVERY cooldown after combo finishes
      case 'recover': {
        ai.isSprinting = false;
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'approach';
          ai.burstPhase = 'dash';
          ai.burstTimer =
            cfg.dashMinSeconds + Math.random() * (cfg.dashMaxSeconds - cfg.dashMinSeconds);
        }
        break;
      }

      // 5. POST-STAGGER RETREAT: Quick 80px back-step while facing Richard, then immediately re-engages
      case 'retreat': {
        ai.isSprinting = false;
        ai.hasAttackToken = false;
        ai.stateTimer -= dt;
        const backDirX = -Math.sign(dx || 1);
        enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        enemy.velocity.x = backDirX * cfg.retreatSpeedX;
        enemy.velocity.z = 0;
        this.applyObstacleAvoidance(enemy, dt, backDirX, 0, isBlocked);

        const stepDist = Math.abs(enemy.velocity.x) * dt;
        ai.retreatDistanceRemaining = Math.max(0, (ai.retreatDistanceRemaining ?? 0) - stepDist);

        if (ai.retreatDistanceRemaining <= 0 || ai.stateTimer <= 0) {
          ai.retreatDistanceRemaining = 0;
          ai.behaviorState = 'approach';
          ai.burstPhase = 'dash';
          ai.burstTimer =
            cfg.dashMinSeconds + Math.random() * (cfg.dashMaxSeconds - cfg.dashMinSeconds);
        }
        break;
      }

      case 'knockdown': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.isSprinting = false;
        break;
      }
    }

    return activeTokens;
  }

  /**
   * VELVET ROOM SUITED DOORMAN AI:
   * - Heavy intimidating bouncer who stalks Richard in flanking Z-lanes
   * - Close range (<= 118px): crisp Quick Punch combinations
   * - Mid range (118..255px): telegraphed heavy Shoulder Shove lunge that knocks Richard back/down
   */
  private updateDoormanAI(
    enemy: GameEntity,
    archetype: {
      engageRangeX: number;
      engageRangeZ: number;
      windupSeconds: number;
      recoverySeconds: number;
      movePool: string[];
    },
    player: GameEntity,
    dt: number,
    isBlocked: ((x: number, z: number) => boolean) | undefined,
    activeTokens: number
  ): number {
    const ai = enemy.ai!;
    const cfg = DOORMAN_BALANCE_CONFIG.stats;

    if (ai.staggerTimer === undefined) ai.staggerTimer = 0;
    if (ai.antiStunlockTimer === undefined) ai.antiStunlockTimer = 0;
    if (ai.antiStunlockTimer > 0) {
      ai.antiStunlockTimer = Math.max(0, ai.antiStunlockTimer - dt);
    }

    const dx = player.position.x - enemy.position.x;
    const dz = player.position.z - enemy.position.z;
    const absDx = Math.abs(dx);
    const absDz = Math.abs(dz);

    if (ai.behaviorState !== 'attack') {
      enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
    }

    // Snap out of hurt into stagger (if slammed into furniture) or right back to stalking
    if (ai.behaviorState === 'hurt') {
      if (ai.staggerTimer > 0) {
        ai.behaviorState = 'stagger';
        ai.stateTimer = ai.staggerTimer;
      } else {
        ai.behaviorState = 'approach';
        ai.stateTimer = 0;
      }
    }

    switch (ai.behaviorState) {
      case 'stagger': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.hasAttackToken = false;
        ai.staggerTimer = Math.max(0, (ai.staggerTimer ?? ai.stateTimer) - dt);
        ai.stateTimer = ai.staggerTimer;
        if (ai.staggerTimer <= 0) {
          ai.behaviorState = 'approach';
        }
        break;
      }

      case 'idle':
      case 'approach': {
        const desiredSide = dx >= 0 ? -1 : 1;
        const desiredDistX = cfg.engageRangeX * 0.84;
        let targetX = player.position.x + desiredSide * desiredDistX;
        let targetZ = player.position.z + ai.targetZOffset * 0.55;

        if (isBlocked && isBlocked(targetX, targetZ)) {
          const altTargetX = player.position.x - desiredSide * desiredDistX;
          if (!isBlocked(altTargetX, player.position.z)) {
            targetX = altTargetX;
            targetZ = player.position.z;
          } else {
            targetX = player.position.x;
            targetZ = player.position.z;
          }
        }

        const moveDx = targetX - enemy.position.x;
        const moveDz = targetZ - enemy.position.z;
        enemy.velocity.x = Math.abs(moveDx) > 14 ? Math.sign(moveDx) * cfg.moveSpeedX : 0;
        enemy.velocity.z = this.computeSmoothZVelocity(moveDz, cfg.moveSpeedZ);
        this.applyObstacleAvoidance(enemy, dt, moveDx, moveDz, isBlocked);

        const inPunchRange = absDx <= cfg.engageRangeX && absDz <= cfg.engageRangeZ;
        const inShoveRange =
          absDx >= cfg.shoveMinX &&
          absDx <= cfg.shoveMaxX &&
          absDz <= cfg.engageRangeZ + 8;

        if (inPunchRange || (inShoveRange && Math.random() < 0.04)) {
          const canTakeToken = activeTokens < this.maxConcurrentAttackers;
          if (!ai.hasAttackToken && canTakeToken) {
            ai.hasAttackToken = true;
            activeTokens += 1;
          }

          if (ai.hasAttackToken) {
            const useShove = inShoveRange && (!inPunchRange || Math.random() < 0.42);
            ai.queuedMoveId = useShove ? 'doorman_shoulder_shove' : 'doorman_quick_punch';
            ai.behaviorState = 'windup';
            ai.stateTimer = useShove ? cfg.shoveWindupSeconds : archetype.windupSeconds;
            enemy.velocity.x = 0;
            enemy.velocity.z = 0;
            enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
          } else {
            ai.behaviorState = 'reposition';
            ai.stateTimer = MIN_Z_DECISION_COOLDOWN;
            if ((ai.zDecisionCooldown ?? 0) <= 0) {
              ai.targetZOffset = (Math.random() - 0.5) * 72;
            }
          }
        }
        break;
      }

      case 'reposition': {
        ai.stateTimer -= dt;
        const repDx = -Math.sign(dx || 1);
        const repDz = player.position.z + ai.targetZOffset - enemy.position.z;
        enemy.velocity.x = repDx * cfg.moveSpeedX * 0.42;
        enemy.velocity.z = this.computeSmoothZVelocity(repDz, cfg.moveSpeedZ * 0.62);
        this.applyObstacleAvoidance(enemy, dt, repDx, repDz, isBlocked);
        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'approach';
        }
        break;
      }

      case 'windup': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          const moveId = ai.queuedMoveId ?? 'doorman_quick_punch';
          this.combat.tryStartMove(enemy, moveId);
          ai.behaviorState = 'attack';
        }
        break;
      }

      case 'attack': {
        if (
          enemy.combat.activeMoveId === 'doorman_shoulder_shove' &&
          enemy.combat.moveElapsed >= 0.16 &&
          enemy.combat.moveElapsed <= 0.44
        ) {
          // Heavy forward shoulder-shove barge displacement
          enemy.velocity.x = enemy.facing * cfg.shoveBurstSpeedX;
          enemy.velocity.z = this.computeSmoothZVelocity(dz, 45, 14, 44);
          this.applyObstacleAvoidance(enemy, dt, enemy.velocity.x, enemy.velocity.z, isBlocked);
        } else {
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
        }

        if (!enemy.combat.activeMoveId) {
          ai.hasAttackToken = false;
          ai.behaviorState = 'recover';
          ai.stateTimer = archetype.recoverySeconds;
        }
        break;
      }

      case 'recover':
      case 'knockdown': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'approach';
        }
        break;
      }
    }

    return activeTokens;
  }

  /**
   * Tactical Mini-Boss AI for The Barber ("The Cutthroat Stylist"):
   * Cycles smoothly between Scissor Slash, Cutthroat Straight-Razor Dash,
   * Hot Towel & Talcum Blast, and High Side Kick with zero Y/Z jitter.
   */
  private updateBarberAI(
    enemy: GameEntity,
    archetype: EnemyArchetype,
    player: GameEntity,
    dt: number,
    isBlocked: ((x: number, z: number) => boolean) | undefined,
    activeTokens: number
  ): number {
    const ai = enemy.ai;
    if (!ai) return activeTokens;
    const cfg = BARBER_BALANCE_CONFIG.stats;

    const dx = player.position.x - enemy.position.x;
    const dz = player.position.z - enemy.position.z;
    const absDx = Math.abs(dx);
    const absDz = Math.abs(dz);
    const enraged = enemy.combat.hp <= enemy.combat.maxHp * 0.5;

    if (enemy.combat.isKnockedDown || enemy.combat.hitstunTimer > 0) {
      ai.hasAttackToken = false;
      ai.queuedMoveId = null;
      ai.behaviorState = enemy.combat.isKnockedDown ? 'knockdown' : 'recover';
      ai.stateTimer = enemy.combat.isKnockedDown ? 0.35 : 0.16;
      return activeTokens;
    }

    if (ai.behaviorState !== 'attack') {
      enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
    }

    switch (ai.behaviorState) {
      case 'idle':
      case 'approach': {
        const desiredSide = dx >= 0 ? -1 : 1;
        const desiredDistX = cfg.engageRangeX * 0.86;
        const targetX = player.position.x + desiredSide * desiredDistX;
        const targetZ = player.position.z + ai.targetZOffset * 0.45;
        const moveDx = targetX - enemy.position.x;
        const moveDz = targetZ - enemy.position.z;
        const speedMult = enraged ? 1.15 : 1.0;

        enemy.velocity.x =
          Math.abs(moveDx) > 14 ? Math.sign(moveDx) * cfg.moveSpeedX * speedMult : 0;
        enemy.velocity.z = this.computeSmoothZVelocity(moveDz, cfg.moveSpeedZ * speedMult);
        this.applyObstacleAvoidance(enemy, dt, moveDx, moveDz, isBlocked);

        const inMelee = absDx <= cfg.engageRangeX && absDz <= cfg.engageRangeZ;
        const inDash =
          absDx >= cfg.razorDashMinX &&
          absDx <= cfg.razorDashMaxX &&
          absDz <= cfg.engageRangeZ + 12;

        if (
          (ai.hasAttackToken || activeTokens < this.maxConcurrentAttackers) &&
          (inMelee || (inDash && Math.random() < (enraged ? 0.045 : 0.025)))
        ) {
          if (!ai.hasAttackToken) {
            ai.hasAttackToken = true;
            activeTokens += 1;
          }

          let moveId = 'barber_scissor_slash';
          if (inDash && !inMelee) {
            moveId = 'barber_razor_dash';
          } else {
            const roll = Math.random();
            if (roll < 0.34) moveId = 'barber_scissor_slash';
            else if (roll < 0.58) moveId = 'barber_towel_blast';
            else if (roll < 0.8) moveId = 'barber_high_kick';
            else moveId = 'barber_razor_dash';
          }

          ai.queuedMoveId = moveId;
          ai.behaviorState = 'windup';
          ai.stateTimer =
            (moveId === 'barber_razor_dash' ? cfg.dashWindupSeconds : cfg.windupSeconds) *
            (enraged ? 0.85 : 1.0);
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
          enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        }
        break;
      }

      case 'windup': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        enemy.facing = dx >= 0 ? FacingDirection.Right : FacingDirection.Left;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          this.combat.tryStartMove(enemy, ai.queuedMoveId ?? 'barber_scissor_slash');
          ai.behaviorState = 'attack';
        }
        break;
      }

      case 'attack': {
        if (
          enemy.combat.activeMoveId === 'barber_razor_dash' &&
          enemy.combat.moveElapsed >= 0.12 &&
          enemy.combat.moveElapsed <= 0.42
        ) {
          enemy.velocity.x = enemy.facing * cfg.razorDashSpeedX;
          enemy.velocity.z = this.computeSmoothZVelocity(dz, 50, 14, 42);
          this.applyObstacleAvoidance(enemy, dt, enemy.velocity.x, enemy.velocity.z, isBlocked);
        } else {
          enemy.velocity.x = 0;
          enemy.velocity.z = 0;
        }

        if (!enemy.combat.activeMoveId) {
          ai.hasAttackToken = false;
          ai.behaviorState = 'recover';
          ai.stateTimer = archetype.recoverySeconds * (enraged ? 0.82 : 1.0);
        }
        break;
      }

      case 'reposition':
      case 'recover':
      case 'knockdown':
      case 'stagger': {
        enemy.velocity.x = 0;
        enemy.velocity.z = 0;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.behaviorState = 'approach';
          if ((ai.zDecisionCooldown ?? 0) <= 0) {
            ai.targetZOffset = (Math.random() - 0.5) * 48;
          }
        }
        break;
      }
    }

    return activeTokens;
  }
}
