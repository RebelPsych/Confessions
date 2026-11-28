import { GameEntity } from '../../core/Entity';
import { EventBus } from '../../core/EventBus';
import { AnimationFrame } from './AnimationTypes';
import { AnimationRegistry } from './AnimationRegistry';

/**
 * Advances frame-based 2D cel animations, drives smooth squash-and-stretch
 * deformation, decays hit-flash timers, and emits frame-synced events.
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
      this.play(entity, 'hurt');
      return;
    }
    if (entity.combat.activeMoveId) {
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
    const frame = clip.frames[Math.min(anim.frameIndex, clip.frames.length - 1)];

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

    // Smoothly interpolate squash/stretch toward target cel curve
    const targetSq = frame.squashStretch ?? { x: 1, y: 1 };
    const blend = Math.min(1, dt * 18);
    entity.render.squashStretch.x += (targetSq.x - entity.render.squashStretch.x) * blend;
    entity.render.squashStretch.y += (targetSq.y - entity.render.squashStretch.y) * blend;

    anim.elapsed += dt;
    if (anim.elapsed >= frame.duration) {
      anim.elapsed -= frame.duration;
      if (anim.frameIndex + 1 < clip.frames.length) {
        anim.frameIndex += 1;
      } else if (clip.loop) {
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
