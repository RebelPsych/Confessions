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
    if (
      entity.combat.isDead ||
      entity.combat.isKnockedDown ||
      entity.combat.hitstunTimer > 0 ||
      entity.ai?.behaviorState === 'stagger' ||
      entity.ai?.behaviorState === 'get_up' ||
      entity.ai?.behaviorState === 'miss_recovery'
    ) {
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
          if (entity.ai?.archetypeId === 'the_junkie') {
            // STATE 9 — GET_UP: play JNK_10 get-up animation before restoring combat control
            entity.ai.behaviorState = 'get_up';
            entity.ai.getUpTimer = 0.62;
            entity.ai.stateTimer = 0.62;
            entity.ai.hasAttackToken = false;
            combat.invulnerableTimer = 0.66;
          }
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
          const didHit = combat.hasHitTargets.size > 0;
          if (entity.ai?.archetypeId === 'the_greaser') {
            if (!didHit) {
              const nextWhiffs = (entity.ai.consecutiveWhiffs ?? 0) + 1;
              if (nextWhiffs >= 2) {
                entity.ai.combatMood = 'MOOD_FRUSTRATED';
                entity.ai.defendDisabledTimer = 3.0;
                entity.ai.consecutiveWhiffs = 0;
              } else {
                entity.ai.consecutiveWhiffs = nextWhiffs;
              }
            } else {
              entity.ai.consecutiveWhiffs = 0;
            }
          } else if (entity.ai?.archetypeId === 'the_junkie') {
            entity.ai.lastAttackMissed = !didHit;
          } else if (entity.kind === EntityKind.Player && !didHit && move.isHeavy) {
            // Notify nearby Greasers that Richard whiffed a heavy punch so they can space/retreat or punish
            for (let g = 0; g < entities.length; g++) {
              const other = entities[g];
              if (
                other.kind === EntityKind.Enemy &&
                !other.combat.isDead &&
                other.ai?.archetypeId === 'the_greaser' &&
                Math.abs(other.position.x - entity.position.x) <= 340
              ) {
                other.ai.playerWhiffedHeavyTimer = 0.85;
              }
            }
          }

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

      // STATE_DEFEND (Forearm Guard): reduces incoming physical damage by 70% and prevents knockback/hitstun
      const isForearmGuarding =
        target.ai?.behaviorState === 'defend' &&
        target.ai.defendType === 'guard' &&
        !(cheats?.oneHitKill && attacker.kind === EntityKind.Player);

      if (isForearmGuarding) {
        const guardedDamage = Math.max(1, Math.round(move.damage * 0.3));
        target.combat.hp = Math.max(0, target.combat.hp - guardedDamage);
        target.render.hitFlashTimer = 0.06;
        target.velocity.x = 0;
        target.velocity.z = 0;

        this.bus.emit('combat:hit', {
          attackerId: attacker.id,
          defenderId: target.id,
          moveId: move.id,
          damage: guardedDamage,
          isHeavy: false,
          strikeDirX: attacker.facing,
          hitstopMs: Math.round(move.hitstopMs * 0.45),
          shakeTrauma: move.shakeTrauma * 0.32,
          impactPoint,
        });

        if (target.combat.hp <= 0) {
          target.combat.isDead = true;
          target.combat.deathTimer = 0;
          target.combat.isKnockedDown = false;
          target.combat.hitstunTimer = 0;
          target.velocity.x = attacker.facing * 130;
          target.velocity.z = 0;
          const set = this.animation.registry.getSet(target.render.animationSetId);
          this.animation.play(target, set?.clips.death ? 'death' : 'knockdown', true);
          this.bus.emit('combat:ko', {
            entityId: target.id,
            killerId: attacker.id,
          });
        }
        continue;
      }

      attacker.combat.comboStep += 1;
      attacker.combat.comboResetTimer = 2.4;

      if (attacker.ai?.archetypeId === 'the_greaser') {
        attacker.ai.consecutiveWhiffs = 0;
        attacker.ai.recentHitTimer = 3.2;
      }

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

      const isGreaserTarget = target.ai?.archetypeId === 'the_greaser';
      const isJunkieTarget = target.ai?.archetypeId === 'the_junkie';
      const isGirlTarget = target.ai?.archetypeId === 'the_girl';
      const isDoormanTarget = target.ai?.archetypeId === 'the_doorman';
      const isBarberTarget = target.ai?.archetypeId === 'the_barber';

      // Apply damage & reaction state
      target.combat.hp = Math.max(0, target.combat.hp - resolvedDamage);
      target.combat.activeMoveId = null;

      const isEvelynPushKick = move.id.startsWith('evelyn_kick');

      if (isGreaserTarget && target.ai) {
        // STATE_HURT: brief 10-15 frame stagger (~0.17-0.21s) with anti-stunlock recovery snap
        const poiseActive = (target.ai.antiStunlockTimer ?? 0) > 0;
        target.combat.hitstunTimer = poiseActive
          ? 0.16
          : Math.min(0.24, Math.max(0.17, move.hitstunSeconds * (isEvelynPushKick ? 0.88 : 0.72)));
        target.ai.defendType = null;
        target.ai.antiStunlockTimer = 0.55;
        if (poiseActive) {
          target.ai.defendCooldown = Math.min(target.ai.defendCooldown ?? 0, 0.05);
        }
        target.velocity.x =
          attacker.facing *
          (isEvelynPushKick ? move.knockbackX * 0.92 : Math.min(185, move.knockbackX * 0.78));
      } else if ((isDoormanTarget || isBarberTarget) && target.ai) {
        // Heavyweight Doorman & Mini-Boss Barber poise: tight stagger on jabs, full launch on heavy blows
        const heavyImpact = move.isHeavy || move.knocksDown;
        target.combat.hitstunTimer = heavyImpact
          ? Math.max(0.28, move.hitstunSeconds)
          : Math.min(0.24, move.hitstunSeconds * 0.85);
        target.velocity.x =
          attacker.facing *
          (heavyImpact || isEvelynPushKick ? Math.max(210, move.knockbackX * 0.85) : move.knockbackX * 0.72);
        if (move.knockbackY > 0) {
          target.velocity.y = move.knockbackY * 0.85;
          target.grounded = false;
        }
        if (move.knocksDown && target.combat.hp > 0) {
          target.combat.isKnockedDown = true;
          target.combat.knockdownTimer = 0.82;
        }
      } else if (isGirlTarget && target.ai) {
        // GIRL_ENEMY: 100% interruptible on ANY player hit -> DAMAGE_STAGGER (0.3s) + 80px post-stagger back-step
        target.ai.hasAggro = true;
        target.ai.hasAttackToken = false;
        target.ai.isSprinting = false;
        target.ai.comboQueue = [];
        target.ai.retreatDistanceRemaining = 80;
        target.combat.hitstunTimer = 0.3;
        target.velocity.x =
          attacker.facing *
          (isEvelynPushKick
            ? move.knockbackX * 0.95
            : Math.min(200, Math.max(125, move.knockbackX * 0.85)));
        if (move.knockbackY > 0) {
          target.velocity.y = move.knockbackY;
          target.grounded = false;
        }
      } else if (isJunkieTarget && target.ai) {
        // ENEMY_JUNKIE_01 (low defense 15/100): hit reaction (JNK_07), stagger (JNK_08), & knockdown (JNK_09)
        target.ai.isSprinting = false;
        target.ai.scrambleStep = 0;
        target.ai.hasAttackToken = false;
        target.ai.hitChainDecayTimer = 1.65;
        const nextChain = (target.ai.consecutiveHitsTaken ?? 0) + 1;
        target.ai.consecutiveHitsTaken = nextChain;

        target.velocity.x = attacker.facing * move.knockbackX;
        if (move.knockbackY > 0) {
          target.velocity.y = move.knockbackY;
          target.grounded = false;
        }

        if ((move.knocksDown || nextChain >= 4) && target.combat.hp > 0) {
          target.combat.isKnockedDown = true;
          target.combat.knockdownTimer = 0.92;
          target.combat.hitstunTimer = 0;
          target.ai.staggerTimer = 0;
          target.ai.consecutiveHitsTaken = 0;
        } else if ((move.isHeavy || nextChain >= 2) && target.combat.hp > 0) {
          // Brief impact flinch (JNK_07) flowing into STAGGER (JNK_08) interrupting actions
          target.combat.hitstunTimer = 0.22;
          target.ai.staggerTimer = 0.42;
          target.ai.consecutiveHitsTaken = nextChain >= 2 ? 0 : nextChain;
        } else {
          target.combat.hitstunTimer = Math.max(0.24, move.hitstunSeconds);
        }
      } else {
        // Player (Richard) & generic targets: guarantee unmistakable hit-recoil animation on every hit
        const minStun = target.kind === EntityKind.Player ? (move.isHeavy ? 0.36 : 0.28) : move.hitstunSeconds;
        target.combat.hitstunTimer = Math.max(minStun, move.hitstunSeconds);
        target.velocity.x = attacker.facing * move.knockbackX;
        if (move.knockbackY > 0) {
          target.velocity.y = move.knockbackY;
          target.grounded = false;
        }
        if (move.knocksDown && target.combat.hp > 0) {
          target.combat.isKnockedDown = true;
          target.combat.knockdownTimer = 0.85;
        }
      }

      target.render.hitFlashTimer = 0.13;

      // Immediately force-restart the hurt/knockdown animation on hit so consecutive hits visibly recoil
      if (target.combat.hp > 0 || (target.kind === EntityKind.Player && Boolean(cheats?.invulnerability))) {
        const set = this.animation.registry.getSet(target.render.animationSetId);
        if (target.combat.isKnockedDown && set?.clips.knockdown) {
          this.animation.play(target, 'knockdown', true);
        } else if (move.isHeavy && set?.clips.hurt_heavy) {
          this.animation.play(target, 'hurt_heavy', true);
        } else if (set?.clips.hurt) {
          this.animation.play(target, 'hurt', true);
        }
      }

      this.bus.emit('combat:hit', {
        attackerId: attacker.id,
        defenderId: target.id,
        moveId: move.id,
        damage: resolvedDamage,
        isHeavy: move.isHeavy || Boolean(move.knocksDown) || resolvedDamage >= 16,
        strikeDirX: attacker.facing,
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
        if (isGirlTarget) {
          // GIRL_ENEMY KNOCKDOWN & DEATH: launched backward slightly into airborne fall before hitting ground
          target.velocity.x = attacker.facing * 195;
          target.velocity.y = 175;
          target.grounded = false;
        }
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
