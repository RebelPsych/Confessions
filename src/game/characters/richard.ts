import { AssetRegistry } from '../core/AssetRegistry';
import { AnimationRegistry } from '../systems/animation/AnimationRegistry';
import { AnimationFrame, AnimationSet } from '../systems/animation/AnimationTypes';

export const RICHARD_ASSET_IDS = {
  walkSheet: 'richard_walk_spritesheet',
  punchSheet: 'richard_punch_spritesheet',
  kickSheet: 'richard_kick_spritesheet',
  jumpSheet: 'richard_jump_spritesheet',
  smokeSheet: 'richard_smoke_spritesheet',
  leanSmokeSheet: 'richard_lean_smoke_spritesheet',
} as const;

export const RICHARD_ANIMATION_SET_ID = 'richard';

export const RICHARD_WALK_CONFIG = {
  src: '/assets/aistudio/Richard_Walk_Spritesheet_668f20f8.png',
  frameCount: 6,
  fps: 8,
  /** Arcade beat-'em-up hero scale (~250px tall) matching Confessions doorway & alley architecture */
  visualScale: 1.56,
  idleFrameIndex: 2,
} as const;

export const RICHARD_PUNCH_CONFIG = {
  src: '/assets/aistudio/Richard_Punch_Sheet_9cfebee0.png',
  frameCount: 5,
  renderScale: 160 / 231,
} as const;

export const RICHARD_KICK_CONFIG = {
  src: '/src/assets/images/richard_kick_clean.jpg',
  frameCount: 4,
  renderScale: 160 / 592,
} as const;

export const RICHARD_JUMP_CONFIG = {
  src: '/src/assets/images/richard_jump_spritesheet_1795849903720.jpg',
  frameCount: 4,
  renderScale: 160 / 495,
} as const;

export const RICHARD_SMOKE_CONFIG = {
  src: '/src/assets/images/richard_smoke_spritesheet_1795849904451.jpg',
  frameCount: 5,
  renderScale: 160 / 664,
} as const;

export const RICHARD_LEAN_SMOKE_CONFIG = {
  src: '/assets/aistudio/image_cd57b577.jpg',
  frameCount: 10,
  gridCols: 5,
  gridRows: 2,
  renderScale: 160 / 252,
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
      /**
       * Dedicated 4-frame jump cycle with billowing trench coat:
       * Frame 0: Launch crouch (coat sweeps down)
       * Frame 1: Rising leap (coat flares back)
       * Frame 2: Mid-air apex (coat streams behind like wings)
       * Frame 3: Descent prep (coat trails upward)
       */
      jump: {
        id: 'jump',
        assetId: RICHARD_ASSET_IDS.jumpSheet,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.065, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.145, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.165, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.32, squashStretch: { x: 1, y: 1 } },
        ],
      },
      land: {
        id: 'land',
        assetId: RICHARD_ASSET_IDS.jumpSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          {
            frameIndex: 0,
            duration: 0.085,
            squashStretch: { x: 1.03, y: 0.96 },
          },
        ],
      },
      /**
       * Quick street-brawler front kick (formerly Light Attack, now dedicated Kick):
       * Frame 0: Knee chamber windup
       * Frame 1: Full snap boot kick extension (active hitbox)
       * Frame 2: Recoil follow-through with coat whip
       * Frame 3: Fighting stance recovery
       */
      attack_light: {
        id: 'attack_light',
        assetId: RICHARD_ASSET_IDS.kickSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.075, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 1,
            duration: 0.1,
            squashStretch: { x: 1, y: 1 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 2, duration: 0.075, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.065, squashStretch: { x: 1, y: 1 } },
        ],
      },
      /**
       * Heavy punch knockout strike (5-frame punch sheet)
       */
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
      /**
       * Hold-to-Smoke lighting intro: pull cigarette & flick brass lighter with amber glow
       */
      smoke_light: {
        id: 'smoke_light',
        assetId: RICHARD_ASSET_IDS.smokeSheet,
        loop: false,
        nextClipId: 'smoke_drag',
        frames: [
          { frameIndex: 0, duration: 0.16, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 1,
            duration: 0.22,
            squashStretch: { x: 1, y: 1 },
            events: ['lighter_flick'],
          },
        ],
      },
      /**
       * Hold-to-Smoke chill hunched drag cycle: glows cherry red & exhales rising smoke plumes
       */
      smoke_drag: {
        id: 'smoke_drag',
        assetId: RICHARD_ASSET_IDS.smokeSheet,
        loop: true,
        frames: [
          {
            frameIndex: 2,
            duration: 0.42,
            squashStretch: { x: 1, y: 1 },
            events: ['smoke_inhale'],
          },
          { frameIndex: 3, duration: 0.34, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 4,
            duration: 0.44,
            squashStretch: { x: 1, y: 1 },
            events: ['smoke_exhale'],
          },
        ],
      },
      /**
       * Tap-to-Smoke quick puff: immediate short drag & exhale without locking into a long cycle
       */
      smoke_tap: {
        id: 'smoke_tap',
        assetId: RICHARD_ASSET_IDS.smokeSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          {
            frameIndex: 2,
            duration: 0.18,
            squashStretch: { x: 1, y: 1 },
            events: ['smoke_inhale'],
          },
          {
            frameIndex: 4,
            duration: 0.24,
            squashStretch: { x: 1, y: 1 },
            events: ['smoke_exhale'],
          },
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
    {
      id: RICHARD_ASSET_IDS.kickSheet,
      src: RICHARD_KICK_CONFIG.src,
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: RICHARD_KICK_CONFIG.renderScale,
      spriteSheet: {
        frameCount: RICHARD_KICK_CONFIG.frameCount,
        stripAxis: 'horizontal',
        frameDetection: 'content_gaps',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: RICHARD_ASSET_IDS.jumpSheet,
      src: RICHARD_JUMP_CONFIG.src,
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: RICHARD_JUMP_CONFIG.renderScale,
      spriteSheet: {
        frameCount: RICHARD_JUMP_CONFIG.frameCount,
        stripAxis: 'horizontal',
        frameDetection: 'content_gaps',
        horizontalAnchor: 'bounds_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: RICHARD_ASSET_IDS.smokeSheet,
      src: RICHARD_SMOKE_CONFIG.src,
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: RICHARD_SMOKE_CONFIG.renderScale,
      spriteSheet: {
        frameCount: RICHARD_SMOKE_CONFIG.frameCount,
        stripAxis: 'horizontal',
        frameDetection: 'content_gaps',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: RICHARD_ASSET_IDS.leanSmokeSheet,
      src: RICHARD_LEAN_SMOKE_CONFIG.src,
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: RICHARD_LEAN_SMOKE_CONFIG.renderScale,
      spriteSheet: {
        frameCount: RICHARD_LEAN_SMOKE_CONFIG.frameCount,
        frameDetection: 'grid',
        gridCols: RICHARD_LEAN_SMOKE_CONFIG.gridCols,
        gridRows: RICHARD_LEAN_SMOKE_CONFIG.gridRows,
        horizontalAnchor: 'feet_center',
        removeExteriorBorderColor: true,
        normalizeGroundAnchor: true,
      },
    },
  ]);
}
