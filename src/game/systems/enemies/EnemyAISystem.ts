import { GameEntity } from '../../core/Entity';
import { EntityKind, FacingDirection } from '../../core/types';
import { CombatSystem } from '../combat/CombatSystem';
import { EnemyRegistry } from './EnemyRegistry';

/**
 * Modular Beat-'em-up Enemy AI System featuring:
 * - Z-lane alignment and flanking approach
 * - Visible windup telegraph state before attacks
 * - Fair token-based simultaneous attacker cap (prevents unfair pileups)
 */
export class EnemyAISystem {
  readonly registry: EnemyRegistry;
  private combat: CombatSystem;
  private maxConcurrentAttackers: number;

  constructor(combat: CombatSystem, registry = new EnemyRegistry(), maxConcurrentAttackers = 2) {
    this.combat = combat;
    this.registry = registry;
    this.maxConcurrentAttackers = maxConcurrentAttackers;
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
    }
  ): void {
    if (!player || player.combat.isDead) return;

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
          const targetX = focusX + desiredSide * desiredDistX;
          const targetZ = huntingLooseBall ? focusZ : focusZ + enemy.ai.targetZOffset;

          const moveDx = targetX - enemy.position.x;
          const moveDz = targetZ - enemy.position.z;
          const speedBoost = huntingLooseBall || huntingHeldBall ? 1.12 : 0.85;

          enemy.velocity.x =
            Math.abs(moveDx) > 14 ? Math.sign(moveDx) * enemy.moveSpeedX * speedBoost : 0;
          enemy.velocity.z =
            Math.abs(moveDz) > 10 ? Math.sign(moveDz) * enemy.moveSpeedZ * speedBoost : 0;

          // Step downward into the clear street if an obstacle or angled wall blocks horizontal approach
          if (
            isBlocked &&
            enemy.velocity.x !== 0 &&
            isBlocked(enemy.position.x + Math.sign(enemy.velocity.x) * 34, enemy.position.z)
          ) {
            enemy.velocity.z = enemy.moveSpeedZ * 0.88;
          }

          const engageX = huntingLooseBall ? 105 : archetype.engageRangeX;
          const engageZ = huntingLooseBall ? 36 : archetype.engageRangeZ;
          const inRange = absDx <= engageX && absDz <= engageZ;

          if (inRange) {
            const canTakeToken =
              huntingLooseBall ||
              huntingHeldBall ||
              activeTokens < this.maxConcurrentAttackers;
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
              enemy.ai.stateTimer = 0.65;
              enemy.ai.targetZOffset = (Math.random() - 0.5) * 70;
            }
          } else {
            enemy.ai.behaviorState = 'approach';
          }
          break;
        }

        case 'reposition': {
          enemy.ai.stateTimer -= dt;
          enemy.velocity.x = -Math.sign(dx || 1) * enemy.moveSpeedX * 0.35;
          enemy.velocity.z =
            Math.sign(player.position.z + enemy.ai.targetZOffset - enemy.position.z) *
            enemy.moveSpeedZ *
            0.6;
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
    }
  }
}
