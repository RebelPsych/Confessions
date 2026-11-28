import { GameEntity } from '../../core/Entity';
import { EventBus } from '../../core/EventBus';
import { EntityKind, Box25D, Vec3 } from '../../core/types';
import { AnimationSystem } from '../animation/AnimationSystem';
import { ActiveHitboxView, MoveDefinition } from './CombatTypes';
import { MoveRegistry } from './MoveRegistry';

export interface CombatCheatModifiers {
  invulnerability: boolean;
  infiniteAmmo: boolean;
  oneHitKill: boolean;
}

export type HitInterceptor = (
  attacker: GameEntity,
  defender: GameEntity,
  move: MoveDefinition,
  impactPoint: Vec3
) => 'allow' | 'deflected' | 'punctured';

/**
 * 2.5D Beat-'em-up Combat System:
 * - Resolves startup -> active -> recovery frame windows
 * - Supports combo chaining via cancel windows
 * - Checks X/Y bounding overlap + Z-depth lane proximity
 * - Emits hit events for hitstop, camera shake, VFX, and audio
 */
export class CombatSystem {
  readonly moves: MoveRegistry;
  private bus: EventBus;
  private animation: AnimationSystem;
  private activeHitboxes: ActiveHitboxView[] = [];

  constructor(bus: EventBus, animation: AnimationSystem, moves = new MoveRegistry()) {
    this.bus = bus;
    this.animation = animation;
    this.moves = moves;
  }

  getActiveHitboxes(): readonly ActiveHitboxView[] {
    return this.activeHitboxes;
  }

  tryStartMove(entity: GameEntity, moveId: string): boolean {
    if (entity.combat.isDead || entity.combat.isKnockedDown || entity.combat.hitstunTimer > 0) {
      return false;
    }

    let resolvedMoveId = moveId;
    const currentMove = this.moves.getMove(entity.combat.activeMoveId);

    if (currentMove) {
      // Allow combo cancellation into next move when inside cancel window
      const canCancel =
        currentMove.cancelAfter !== undefined &&
        entity.combat.moveElapsed >= currentMove.cancelAfter;

      if (!canCancel) {
        return false;
      }

      if (moveId === 'light_1' && currentMove.nextComboMoveId) {
        resolvedMoveId = currentMove.nextComboMoveId;
      }
    }

    const move = this.moves.getMove(resolvedMoveId);
    if (!move) return false;

    if (move.focusCost && entity.combat.focus < move.focusCost) {
      return false;
    }
    if (move.focusCost) {
      entity.combat.focus = Math.max(0, entity.combat.focus - move.focusCost);
    }

    entity.combat.activeMoveId = move.id;
    entity.combat.moveElapsed = 0;
    entity.combat.hasHitTargets.clear();
    this.animation.play(entity, move.animationClipId, true);

    this.bus.emit('combat:attackStarted', {
      attackerId: entity.id,
      moveId: move.id,
      isHeavy: move.isHeavy,
    });

    return true;
  }

  update(
    entities: GameEntity[],
    dt: number,
    hitInterceptor?: HitInterceptor,
    cheats?: CombatCheatModifiers
  ): void {
    this.activeHitboxes = [];

    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      const combat = entity.combat;

      if (combat.isDead) {
        combat.deathTimer += dt;
        combat.activeMoveId = null;
        continue;
      }

      if (combat.invulnerableTimer > 0) {
        combat.invulnerableTimer = Math.max(0, combat.invulnerableTimer - dt);
      }

      if (combat.hitstunTimer > 0) {
        combat.hitstunTimer = Math.max(0, combat.hitstunTimer - dt);
      }

      if (combat.comboResetTimer > 0) {
        combat.comboResetTimer = Math.max(0, combat.comboResetTimer - dt);
        if (combat.comboResetTimer === 0) {
          combat.comboStep = 0;
        }
      }

      if (combat.isKnockedDown) {
        combat.knockdownTimer -= dt;
        if (combat.knockdownTimer <= 0 && entity.grounded && !combat.isDead) {
          combat.isKnockedDown = false;
          combat.invulnerableTimer = 0.55;
        }
      }

      // Passive focus regeneration (or instant max under Infinite Ammo)
      if (!combat.isDead && combat.focus < combat.maxFocus) {
        if (cheats?.infiniteAmmo && entity.kind === EntityKind.Player) {
          combat.focus = combat.maxFocus;
        } else {
          combat.focus = Math.min(combat.maxFocus, combat.focus + dt * 2.5);
        }
      }

      // Advance active attack move timeline
      if (combat.activeMoveId) {
        const move = this.moves.getMove(combat.activeMoveId);
        if (!move) {
          combat.activeMoveId = null;
          continue;
        }

        combat.moveElapsed += dt;
        const activeStart = move.startup;
        const activeEnd = move.startup + move.active;
        const totalDuration = activeEnd + move.recovery;

        if (combat.moveElapsed >= activeStart && combat.moveElapsed <= activeEnd) {
          const hitbox = this.computeMoveHitbox(entity, move);
          this.activeHitboxes.push({
            attackerId: entity.id,
            moveId: move.id,
            box: hitbox,
          });
          this.resolveHits(entity, move, hitbox, entities, hitInterceptor, cheats);
        }

        if (combat.moveElapsed >= totalDuration) {
          combat.activeMoveId = null;
          combat.moveElapsed = 0;
          combat.hasHitTargets.clear();
        }
      }
    }
  }

  getEntityHurtbox(entity: GameEntity): Box25D {
    return {
      x: entity.position.x - entity.dimensions.width * 0.5,
      y: entity.position.y,
      z: entity.position.z,
      width: entity.dimensions.width,
      height: entity.dimensions.height,
      depth: entity.dimensions.depth,
    };
  }

  private computeMoveHitbox(attacker: GameEntity, move: MoveDefinition): Box25D {
    const centerX = attacker.position.x + attacker.facing * move.hitbox.forwardOffset;
    return {
      x: centerX - move.hitbox.width * 0.5,
      y: attacker.position.y + move.hitbox.verticalOffset,
      z: attacker.position.z,
      width: move.hitbox.width,
      height: move.hitbox.height,
      depth: move.hitbox.depthTolerance,
    };
  }

  private resolveHits(
    attacker: GameEntity,
    move: MoveDefinition,
    hitbox: Box25D,
    entities: GameEntity[],
    hitInterceptor?: HitInterceptor,
    cheats?: CombatCheatModifiers
  ): void {
    for (let i = 0; i < entities.length; i++) {
      const target = entities[i];
      if (target.id === attacker.id) continue;
      if (target.faction === attacker.faction) continue;
      if (target.combat.isDead || target.combat.invulnerableTimer > 0) continue;
      if (attacker.combat.hasHitTargets.has(target.id)) continue;

      const hurtbox = this.getEntityHurtbox(target);
      if (!this.boxesOverlap25D(hitbox, hurtbox)) continue;

      attacker.combat.hasHitTargets.add(target.id);

      const impactPoint: Vec3 = {
        x: (attacker.position.x + target.position.x) * 0.5,
        y: target.position.y + target.dimensions.height * 0.55,
        z: target.position.z,
      };

      if (hitInterceptor) {
        const verdict = hitInterceptor(attacker, target, move, impactPoint);
        if (verdict === 'deflected') {
          continue;
        }
        if (verdict === 'punctured') {
          // Knife slices through the basketball shield: brief stagger & knockback, reduced graze damage
          target.combat.hp = Math.max(1, target.combat.hp - Math.round(move.damage * 0.35));
          target.combat.hitstunTimer = 0.24;
          target.render.hitFlashTimer = 0.1;
          target.velocity.x = attacker.facing * 170;
          continue;
        }
      }

      attacker.combat.comboStep += 1;
      attacker.combat.comboResetTimer = 2.4;

      if (move.focusGainOnHit) {
        attacker.combat.focus = Math.min(
          attacker.combat.maxFocus,
          attacker.combat.focus + move.focusGainOnHit
        );
      }

      // One Hit Kill cheat: any player attack instantly eliminates any enemy or boss
      const resolvedDamage =
        cheats?.oneHitKill &&
        attacker.kind === EntityKind.Player &&
        target.kind === EntityKind.Enemy
          ? Math.max(move.damage, target.combat.hp)
          : move.damage;

      // Apply damage & reaction state
      target.combat.hp = Math.max(0, target.combat.hp - resolvedDamage);
      target.combat.activeMoveId = null;
      target.combat.hitstunTimer = move.hitstunSeconds;
      target.render.hitFlashTimer = 0.11;
      target.velocity.x = attacker.facing * move.knockbackX;
      if (move.knockbackY > 0) {
        target.velocity.y = move.knockbackY;
        target.grounded = false;
      }

      if (move.knocksDown && target.combat.hp > 0) {
        target.combat.isKnockedDown = true;
        target.combat.knockdownTimer = 0.85;
      }

      this.bus.emit('combat:hit', {
        attackerId: attacker.id,
        defenderId: target.id,
        moveId: move.id,
        damage: resolvedDamage,
        hitstopMs: move.hitstopMs,
        shakeTrauma: move.shakeTrauma,
        impactPoint,
      });

      // Invulnerability cheat: when health runs out, Richard does not die
      const preventDeath = target.kind === EntityKind.Player && Boolean(cheats?.invulnerability);

      if (target.combat.hp <= 0 && !preventDeath) {
        target.combat.isDead = true;
        target.combat.deathTimer = 0;
        target.combat.isKnockedDown = false;
        target.combat.hitstunTimer = 0;
        target.velocity.x = attacker.facing * Math.max(150, move.knockbackX * 0.7);
        target.velocity.z = 0;
        const set = this.animation.registry.getSet(target.render.animationSetId);
        this.animation.play(target, set?.clips.death ? 'death' : 'knockdown', true);
        this.bus.emit('combat:ko', {
          entityId: target.id,
          killerId: attacker.id,
        });
      }
    }
  }

  private boxesOverlap25D(a: Box25D, b: Box25D): boolean {
    const zOverlap = Math.abs(a.z - b.z) <= Math.max(a.depth, b.depth);
    if (!zOverlap) return false;

    const xOverlap = a.x < b.x + b.width && a.x + a.width > b.x;
    if (!xOverlap) return false;

    const yOverlap = a.y < b.y + b.height && a.y + a.height > b.y;
    return yOverlap;
  }
}
