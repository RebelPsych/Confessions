import { GameEntity } from '../../core/Entity';
import { EventBus } from '../../core/EventBus';
import { AnimationFrame } from './AnimationTypes';
import { AnimationRegistry } from './AnimationRegistry';

function isCombatStrikeClip(clipId: string): boolean {
  return (
    clipId.startsWith('attack_') ||
    clipId.includes('jab') ||
    clipId.includes('punch') ||
    clipId.includes('claw') ||
    clipId.includes('lunge') ||
    clipId.includes('cross') ||
    clipId.includes('haymaker') ||
    clipId.includes('shove') ||
    clipId.includes('slash') ||
    clipId.includes('scissor') ||
    clipId.includes('razor') ||
    clipId.includes('towel') ||
    clipId.includes('kick')
  );
}

/**
 * Advances frame-based 2D cel animations for all characters and enemies,
 * generating smooth real-time in-between transitions (cross-frame & cross-clip),
 * continuous 60fps squash-and-stretch interpolation, stride bob, organic idle
 * breathing, and frame-synced gameplay events.
 */
export class AnimationSystem {
  readonly registry: AnimationRegistry;
  private bus: EventBus;

  constructor(bus: EventBus, registry = new AnimationRegistry()) {
    this.bus = bus;
    this.registry = registry;
  }

  play(entity: GameEntity, clipId: string, forceRestart = false): void {
    if (entity.animation.clipId === clipId && !forceRestart) {
      return;
    }

    // Snapshot outgoing pose before switching clips so transitions never hard-pop
    this.captureOutgoingPose(entity, clipId, true);

    entity.animation.clipId = clipId;
    entity.animation.frameIndex = 0;
    entity.animation.elapsed = 0;
    entity.animation.finished = false;
    entity.animation.lastTriggeredFrame = -1;
  }

  getCurrentClip(entity: GameEntity) {
    return this.registry.getClip(entity.render.animationSetId, entity.animation.clipId);
  }

  getCurrentFrame(entity: GameEntity): AnimationFrame | null {
    const clip = this.getCurrentClip(entity);
    if (!clip || clip.frames.length === 0) return null;
    const idx = Math.min(entity.animation.frameIndex, clip.frames.length - 1);
    return clip.frames[idx];
  }

  update(entities: GameEntity[], dt: number): void {
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      this.syncLocomotionClip(entity);
      this.advanceEntityAnimation(entity, dt);

      if (entity.render.hitFlashTimer > 0) {
        entity.render.hitFlashTimer = Math.max(0, entity.render.hitFlashTimer - dt);
      }
    }
  }

  /**
   * Captures the currently displayed sprite pose as the outgoing in-between source
   * and starts a crisp sub-frame transition window toward the incoming pose.
   */
  private captureOutgoingPose(
    entity: GameEntity,
    incomingClipId: string,
    isClipChange: boolean
  ): void {
    const anim = entity.animation;
    const curClip = this.getCurrentClip(entity);
    if (!curClip || curClip.frames.length === 0) return;

    const curFrame = curClip.frames[Math.min(anim.frameIndex, curClip.frames.length - 1)];
    const curAssetId = curClip.assetId ?? entity.render.artworkAssetId;
    const curFrameIdx = curFrame.frameIndex ?? 0;

    // Peek incoming frame to avoid redundant self-blends on identical poses
    const nextClip = isClipChange
      ? this.registry.getClip(entity.render.animationSetId, incomingClipId)
      : curClip;
    if (nextClip && nextClip.frames.length > 0) {
      const nextIdx = isClipChange
        ? 0
        : anim.frameIndex + 1 < curClip.frames.length
          ? anim.frameIndex + 1
          : curClip.loop
            ? 0
            : anim.frameIndex;
      const nextFrame = nextClip.frames[Math.min(nextIdx, nextClip.frames.length - 1)];
      const nextAssetId = nextClip.assetId ?? entity.render.artworkAssetId;
      const nextFrameIdx = nextFrame.frameIndex ?? 0;
      if (nextAssetId === curAssetId && nextFrameIdx === curFrameIdx && !nextFrame.sourceRect && !curFrame.sourceRect) {
        return;
      }
    }

    const isStrike = isCombatStrikeClip(incomingClipId);
    const baseDur = isClipChange
      ? isStrike
        ? 0.044
        : 0.072
      : isStrike
        ? Math.min(0.042, curFrame.duration * 0.45)
        : Math.min(0.068, curFrame.duration * 0.56);

    anim.prevAssetId = curAssetId;
    anim.prevFrameIndex = curFrameIdx;
    anim.prevSourceRect = curFrame.sourceRect ?? null;
    anim.prevOffsetX = curFrame.offset?.x ?? 0;
    anim.prevOffsetY = curFrame.offset?.y ?? 0;
    anim.transitionDuration = Math.max(0.024, baseDur);
    anim.transitionTimer = anim.transitionDuration;
    anim.transitionIsStrike = isStrike;
  }

  private syncLocomotionClip(entity: GameEntity): void {
    if (entity.combat.isDead) {
      const set = this.registry.getSet(entity.render.animationSetId);
      const deadClip = set?.clips.death ? 'death' : 'knockdown';
      this.play(entity, deadClip);
      return;
    }
    if (entity.combat.isKnockedDown) {
      this.play(entity, 'knockdown');
      return;
    }
    if (entity.combat.hitstunTimer > 0) {
      if (entity.animation.clipId !== 'hurt' && entity.animation.clipId !== 'hurt_heavy') {
        this.play(entity, 'hurt');
      }
      return;
    }
    if (entity.combat.activeMoveId) {
      return;
    }
    if (entity.animation.clipId === 'dodge_roll' && !entity.animation.finished) {
      return;
    }
    if (
      entity.animation.clipId === 'smoke_light' ||
      entity.animation.clipId === 'smoke_drag' ||
      (entity.animation.clipId === 'smoke_tap' && !entity.animation.finished)
    ) {
      return;
    }
    if (!entity.grounded) {
      this.play(entity, 'jump');
      return;
    }
    if (entity.animation.clipId === 'land' && !entity.animation.finished) {
      return;
    }

    if (entity.ai) {
      const set = this.registry.getSet(entity.render.animationSetId);
      if (entity.ai.behaviorState === 'get_up' && set?.clips.get_up) {
        this.play(entity, 'get_up');
        return;
      }
      if (entity.ai.behaviorState === 'stagger' && set?.clips.stagger) {
        this.play(entity, 'stagger');
        return;
      }
      if (entity.ai.behaviorState === 'miss_recovery' && set?.clips.junkie_miss_recovery) {
        this.play(entity, 'junkie_miss_recovery');
        return;
      }
      if (entity.ai.behaviorState === 'defend') {
        const defendClip = entity.ai.defendType === 'roll' ? 'defend_roll' : 'defend_guard';
        if (set?.clips[defendClip]) {
          this.play(entity, defendClip);
          return;
        }
      }
      if (entity.ai.behaviorState === 'taunt' && set?.clips.taunt) {
        this.play(entity, 'taunt');
        return;
      }
      if (entity.ai.behaviorState === 'feint' && set?.clips.feint) {
        this.play(entity, 'feint');
        return;
      }
      if (entity.ai.behaviorState === 'recover' && set?.clips.recover) {
        this.play(entity, 'recover');
        return;
      }
      if (entity.ai.behaviorState === 'glance_back' && set?.clips.glance_back) {
        this.play(entity, 'glance_back');
        return;
      }
      if (entity.ai.behaviorState === 'scramble') {
        const speed = Math.hypot(entity.velocity.x, entity.velocity.z);
        if (speed > 10 && set?.clips.run) {
          this.play(entity, 'run');
          return;
        }
        if (entity.ai.desperationActive && set?.clips.idle_desperate) {
          this.play(entity, 'idle_desperate');
          return;
        }
      }
      if (entity.ai.behaviorState === 'retreat') {
        if (set?.clips.retreat) {
          this.play(entity, 'retreat');
          return;
        }
        if (set?.clips.run) {
          this.play(entity, 'run');
          return;
        }
      }
      if (
        entity.ai.behaviorState === 'windup' &&
        entity.ai.queuedMoveId === 'greaser_haymaker' &&
        set?.clips.haymaker_windup
      ) {
        this.play(entity, 'haymaker_windup');
        return;
      }
      if (entity.ai.isSprinting && set?.clips.run) {
        const speed = Math.hypot(entity.velocity.x, entity.velocity.z);
        if (speed > 20) {
          this.play(entity, 'run');
          return;
        }
      }
      if (entity.ai.desperationActive && set?.clips.idle_desperate) {
        const speed = Math.hypot(entity.velocity.x, entity.velocity.z);
        if (speed <= 4) {
          this.play(entity, 'idle_desperate');
          return;
        }
      }
    }

    const speed = Math.hypot(entity.velocity.x, entity.velocity.z);
    if (speed > 4) {
      this.play(entity, 'walk');
    } else {
      this.play(entity, 'idle');
    }
  }

  private advanceEntityAnimation(entity: GameEntity, dt: number): void {
    const clip = this.registry.getClip(entity.render.animationSetId, entity.animation.clipId);
    if (!clip || clip.frames.length === 0) return;

    const anim = entity.animation;
    const curIdx = Math.min(anim.frameIndex, clip.frames.length - 1);
    const frame = clip.frames[curIdx];

    // Decay in-between transition timer smoothly at 60fps
    if (anim.transitionTimer > 0) {
      anim.transitionTimer = Math.max(0, anim.transitionTimer - dt);
    }

    // Advance continuous locomotion/breathing phase & smooth kinetic body lean
    const clipId = anim.clipId;
    const isMoving = clipId === 'walk' || clipId === 'run' || clipId === 'retreat';
    const isRun = clipId === 'run';
    const isRetreat = clipId === 'retreat';
    const phaseRate = isRun ? 13.5 : isMoving ? 9.2 : 2.6;
    anim.locomotionPhase += dt * phaseRate;

    let targetLean = 0;
    if (isRun) {
      targetLean = 0.042;
    } else if (isRetreat) {
      targetLean = -0.032;
    } else if (clipId === 'walk') {
      const horizSpeed = Math.abs(entity.velocity.x);
      targetLean = horizSpeed > 15 ? 0.02 : 0.008;
    } else if (clipId === 'hurt' || clipId === 'stagger') {
      targetLean = -0.048;
    }
    const leanBlend = Math.min(1, dt * 14);
    anim.leanAngle += (targetLean - anim.leanAngle) * leanBlend;

    // Trigger frame events once per frame entry
    if (anim.lastTriggeredFrame !== anim.frameIndex) {
      anim.lastTriggeredFrame = anim.frameIndex;
      if (frame.events) {
        for (let e = 0; e < frame.events.length; e++) {
          this.bus.emit('animation:event', {
            entityId: entity.id,
            eventName: frame.events[e],
          });
        }
      }
    }

    // Continuously interpolate squash & stretch between current frame and upcoming frame
    const nextIdx =
      curIdx + 1 < clip.frames.length ? curIdx + 1 : clip.loop ? 0 : curIdx;
    const nextFrame = clip.frames[nextIdx];
    const curSq = frame.squashStretch ?? { x: 1, y: 1 };
    const nextSq = nextFrame.squashStretch ?? curSq;
    const frameProgress = frame.duration > 0 ? Math.min(1, anim.elapsed / frame.duration) : 1;
    const smoothT = frameProgress * frameProgress * (3 - 2 * frameProgress);
    const interpSqX = curSq.x + (nextSq.x - curSq.x) * smoothT;
    const interpSqY = curSq.y + (nextSq.y - curSq.y) * smoothT;

    const blend = Math.min(1, dt * 22);
    entity.render.squashStretch.x += (interpSqX - entity.render.squashStretch.x) * blend;
    entity.render.squashStretch.y += (interpSqY - entity.render.squashStretch.y) * blend;

    anim.elapsed += dt;
    if (anim.elapsed >= frame.duration) {
      anim.elapsed -= frame.duration;
      if (anim.frameIndex + 1 < clip.frames.length) {
        this.captureOutgoingPose(entity, clip.id, false);
        anim.frameIndex += 1;
      } else if (clip.loop) {
        if (clip.frames.length > 1) {
          this.captureOutgoingPose(entity, clip.id, false);
        }
        anim.frameIndex = 0;
        anim.lastTriggeredFrame = -1;
      } else {
        anim.finished = true;
        if (clip.nextClipId) {
          this.play(entity, clip.nextClipId, true);
        }
      }
    }
  }
}
