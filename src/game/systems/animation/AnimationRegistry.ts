import { AnimationClip, AnimationSet } from './AnimationTypes';

/**
 * Data-driven AnimationRegistry for character and enemy illustrated sprite sets.
 * Adding new characters or swapping in hand-drawn frame sheets only requires
 * registering a new AnimationSet without touching the animation or render loop.
 */
export class AnimationRegistry {
  private sets = new Map<string, AnimationSet>();

  constructor() {
    this.registerSet(createDefaultFighterAnimationSet());
  }

  registerSet(set: AnimationSet): void {
    this.sets.set(set.id, set);
  }

  getSet(setId: string): AnimationSet | undefined {
    return this.sets.get(setId) ?? this.sets.get('default_fighter');
  }

  getClip(setId: string, clipId: string): AnimationClip | undefined {
    const set = this.getSet(setId);
    if (!set) return undefined;
    return set.clips[clipId] ?? set.clips.idle;
  }
}

function createDefaultFighterAnimationSet(): AnimationSet {
  return {
    id: 'default_fighter',
    clips: {
      idle: {
        id: 'idle',
        loop: true,
        frames: [
          { duration: 0.35, squashStretch: { x: 1.0, y: 1.0 } },
          { duration: 0.35, squashStretch: { x: 1.015, y: 0.985 } },
        ],
      },
      walk: {
        id: 'walk',
        loop: true,
        frames: [
          { duration: 0.14, squashStretch: { x: 1.03, y: 0.97 }, events: ['footstep'] },
          { duration: 0.14, squashStretch: { x: 0.98, y: 1.02 } },
          { duration: 0.14, squashStretch: { x: 1.03, y: 0.97 }, events: ['footstep'] },
          { duration: 0.14, squashStretch: { x: 0.98, y: 1.02 } },
        ],
      },
      jump: {
        id: 'jump',
        loop: false,
        frames: [
          { duration: 0.08, squashStretch: { x: 0.9, y: 1.12 } },
          { duration: 0.45, squashStretch: { x: 0.96, y: 1.04 } },
        ],
      },
      land: {
        id: 'land',
        loop: false,
        nextClipId: 'idle',
        frames: [
          { duration: 0.08, squashStretch: { x: 1.12, y: 0.88 } },
          { duration: 0.07, squashStretch: { x: 1.0, y: 1.0 } },
        ],
      },
      attack_light: {
        id: 'attack_light',
        loop: false,
        nextClipId: 'idle',
        frames: [
          { duration: 0.06, squashStretch: { x: 0.95, y: 1.04 } },
          { duration: 0.08, squashStretch: { x: 1.12, y: 0.94 }, events: ['attack_whoosh'] },
          { duration: 0.11, squashStretch: { x: 1.0, y: 1.0 } },
        ],
      },
      attack_heavy: {
        id: 'attack_heavy',
        loop: false,
        nextClipId: 'idle',
        frames: [
          { duration: 0.14, squashStretch: { x: 0.9, y: 1.08 } },
          { duration: 0.12, squashStretch: { x: 1.18, y: 0.9 }, events: ['attack_heavy_whoosh'] },
          { duration: 0.2, squashStretch: { x: 1.0, y: 1.0 } },
        ],
      },
      attack_special: {
        id: 'attack_special',
        loop: false,
        nextClipId: 'idle',
        frames: [
          { duration: 0.12, squashStretch: { x: 0.88, y: 1.1 } },
          { duration: 0.18, squashStretch: { x: 1.2, y: 0.9 }, events: ['attack_special_whoosh'] },
          { duration: 0.22, squashStretch: { x: 1.0, y: 1.0 } },
        ],
      },
      hurt: {
        id: 'hurt',
        loop: false,
        nextClipId: 'idle',
        frames: [
          { duration: 0.12, squashStretch: { x: 0.9, y: 1.08 } },
          { duration: 0.14, squashStretch: { x: 1.0, y: 1.0 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        loop: false,
        frames: [
          { duration: 0.25, squashStretch: { x: 1.18, y: 0.72 } },
          { duration: 0.55, squashStretch: { x: 1.24, y: 0.55 } },
        ],
      },
    },
  };
}
