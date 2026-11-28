import { AssetRegistry } from '../core/AssetRegistry';
import { AnimationRegistry } from '../systems/animation/AnimationRegistry';
import { AnimationFrame, AnimationSet } from '../systems/animation/AnimationTypes';

export const RICHARD_ASSET_IDS = {
  walkSheet: 'richard_walk_spritesheet',
  punchSheet: 'richard_punch_spritesheet',
} as const;

export const RICHARD_ANIMATION_SET_ID = 'richard';

export const RICHARD_WALK_CONFIG = {
  src: '/assets/aistudio/Richard_Walk_Spritesheet_668f20f8.png',
  frameCount: 6,
  fps: 8,
  /** Arcade beat-'em-up hero scale (~250px tall) matching Confessions doorway & alley architecture */
  visualScale: 1.56,
  /** Neutral standing stance frame used for stationary idle until a dedicated idle sheet is supplied */
  idleFrameIndex: 2,
} as const;

export const RICHARD_PUNCH_CONFIG = {
  src: '/assets/aistudio/Richard_Punch_Sheet_9cfebee0.png',
  frameCount: 5,
  /**
   * Native punch artwork height (~231px) normalized to match walk/idle height (~160px)
   * so Richard maintains identical visual proportions when transitioning into attacks.
   */
  renderScale: 160 / 231,
} as const;

function buildSequentialWalkFrames(frameCount: number, fps: number): AnimationFrame[] {
  const frameDuration = 1 / fps;
  return Array.from({ length: frameCount }, (_, index) => {
    const events: string[] = [];
    if (index === 0 || index === 3) {
      events.push('footstep');
    }
    return {
      frameIndex: index,
      duration: frameDuration,
      squashStretch: { x: 1, y: 1 },
      events: events.length > 0 ? events : undefined,
    };
  });
}

export function createRichardAnimationSet(): AnimationSet {
  const walkFrames = buildSequentialWalkFrames(
    RICHARD_WALK_CONFIG.frameCount,
    RICHARD_WALK_CONFIG.fps
  );

  return {
    id: RICHARD_ANIMATION_SET_ID,
    clips: {
      idle: {
        id: 'idle',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: true,
        frames: [
          {
            frameIndex: RICHARD_WALK_CONFIG.idleFrameIndex,
            duration: 0.5,
            squashStretch: { x: 1, y: 1 },
          },
        ],
      },
      walk: {
        id: 'walk',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: true,
        frames: walkFrames,
      },
      jump: {
        id: 'jump',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        frames: [
          { frameIndex: 1, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 4, duration: 0.45, squashStretch: { x: 1, y: 1 } },
        ],
      },
      land: {
        id: 'land',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          {
            frameIndex: RICHARD_WALK_CONFIG.idleFrameIndex,
            duration: 0.08,
            squashStretch: { x: 1, y: 1 },
          },
        ],
      },
      /**
       * Richard's 5-frame basic punch animation (0.30s total):
       * - Frames 0..1 (0.090s): Guard windup & shoulder chamber (startup)
       * - Frame 2     (0.085s): Full straight punch extension (active hitbox window)
       * - Frames 3..4 (0.125s): Retract & return to fighting guard (recovery)
       */
      attack_light: {
        id: 'attack_light',
        assetId: RICHARD_ASSET_IDS.punchSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.045, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.045, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 2,
            duration: 0.085,
            squashStretch: { x: 1, y: 1 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 3, duration: 0.065, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 4, duration: 0.06, squashStretch: { x: 1, y: 1 } },
        ],
      },
      attack_heavy: {
        id: 'attack_heavy',
        assetId: RICHARD_ASSET_IDS.punchSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.075, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.065, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 2,
            duration: 0.12,
            squashStretch: { x: 1, y: 1 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 3, duration: 0.11, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 4, duration: 0.11, squashStretch: { x: 1, y: 1 } },
        ],
      },
      attack_special: {
        id: 'attack_special',
        assetId: RICHARD_ASSET_IDS.punchSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.06, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.05, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 2,
            duration: 0.18,
            squashStretch: { x: 1, y: 1 },
            events: ['attack_special_whoosh'],
          },
          { frameIndex: 3, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 4, duration: 0.12, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 5, duration: 0.14, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.12, squashStretch: { x: 1, y: 1 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        frames: [
          { frameIndex: 5, duration: 0.35, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

/**
 * Registers Richard's supplied sprite sheet assets and animation set
 * into the core registries without coupling character data to engine systems.
 */
export function registerRichardCharacter(
  assets: AssetRegistry,
  animations: AnimationRegistry
): void {
  animations.registerSet(createRichardAnimationSet());

  void assets.registerBatch([
    {
      id: RICHARD_ASSET_IDS.walkSheet,
      src: RICHARD_WALK_CONFIG.src,
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: 1,
      spriteSheet: {
        frameCount: RICHARD_WALK_CONFIG.frameCount,
        stripAxis: 'auto',
        frameDetection: 'equal',
        horizontalAnchor: 'slice_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: RICHARD_ASSET_IDS.punchSheet,
      src: RICHARD_PUNCH_CONFIG.src,
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: RICHARD_PUNCH_CONFIG.renderScale,
      spriteSheet: {
        frameCount: RICHARD_PUNCH_CONFIG.frameCount,
        stripAxis: 'horizontal',
        frameDetection: 'content_gaps',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
  ]);
}
