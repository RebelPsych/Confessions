import { AssetRegistry } from '../core/AssetRegistry';
import { AnimationRegistry } from '../systems/animation/AnimationRegistry';
import { AnimationSet } from '../systems/animation/AnimationTypes';

export const RICHARD_ASSET_IDS = {
  walkSheet: 'richard_walk_spritesheet',
  punchSheet: 'richard_punch_spritesheet',
  kickSheet: 'richard_kick_spritesheet',
  jumpSheet: 'richard_jump_spritesheet',
  smokeSheet: 'richard_smoke_spritesheet',
  leanSmokeSheet: 'richard_lean_smoke_spritesheet',
} as const;

export const RICHARD_ANIMATION_SET_ID = 'richard';

/**
 * Richard — Noir Agent 24-frame HD Sprite Sheet (6x4 grid, 368x300 cells, 280px standing height):
 * - Row 0 (0..6):   0 = Front; 1 = Idle 3/4; 2..6 = Walk 1..5
 * - Row 1 (7..12):  7..9 = Punch Attack 1..3; 10..12 = Kick Attack 4..6
 * - Row 2 (13..17): 13 = Combat Stance; 14 = Defensive Guard; 15 = Recoil; 16 = Counter Strike; 17 = Lunge
 * - Row 3 (18..23): 18 = Hit Reel; 19 = Knockback; 20 = Falling (fedora flying); 21 = Impact; 22 = Collapsing; 23 = Defeated
 *
 * Scaled so 280px standing height * renderScale (160/280) * visualScale (1.56) = ~250px hero height,
 * matching Richard's dedicated jump, smoking, and wall-lean sheets pixel-for-pixel.
 */
export const RICHARD_WALK_CONFIG = {
  src: '/assets/aistudio/richard_hd_clean.png',
  frameCount: 24,
  gridCols: 6,
  gridRows: 4,
  fps: 9.5,
  /** Arcade beat-'em-up hero scale (~250px tall) matching Confessions doorway & alley architecture */
  visualScale: 1.56,
  renderScale: 160 / 280,
  idleFrameIndex: 1,
} as const;

export const RICHARD_PUNCH_CONFIG = {
  src: '/assets/aistudio/richard_hd_clean.png',
  frameCount: 24,
  renderScale: 160 / 280,
} as const;

export const RICHARD_KICK_CONFIG = {
  src: '/assets/aistudio/richard_hd_clean.png',
  frameCount: 24,
  renderScale: 160 / 280,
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
  src: '/assets/aistudio/richard_lean_smoke_clean.png',
  frameCount: 10,
  gridCols: 5,
  gridRows: 2,
  renderScale: 160 / 252,
} as const;

export function createRichardAnimationSet(): AnimationSet {
  return {
    id: RICHARD_ANIMATION_SET_ID,
    clips: {
      idle: {
        id: 'idle',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: true,
        frames: [
          { frameIndex: 1, duration: 0.36, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.32, squashStretch: { x: 1.01, y: 0.99 } },
          { frameIndex: 1, duration: 0.36, squashStretch: { x: 1, y: 1 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: true,
        frames: [
          { frameIndex: 2, duration: 0.1, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 3, duration: 0.1, squashStretch: { x: 1.01, y: 0.99 } },
          { frameIndex: 4, duration: 0.1, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 5, duration: 0.1, squashStretch: { x: 1.01, y: 0.99 }, events: ['footstep'] },
          { frameIndex: 6, duration: 0.1, squashStretch: { x: 1, y: 1 } },
        ],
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
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 17, duration: 0.055, squashStretch: { x: 1.04, y: 0.95 } },
          { frameIndex: 13, duration: 0.055, squashStretch: { x: 1.01, y: 0.99 } },
        ],
      },
      /**
       * High-impact Noir Snap Kick combo (HD sheet frames 13 -> 10 -> 11 -> 12 -> 13)
       */
      attack_light: {
        id: 'attack_light',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 13, duration: 0.035, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 10, duration: 0.045, squashStretch: { x: 0.97, y: 1.03 } },
          {
            frameIndex: 11,
            duration: 0.075,
            squashStretch: { x: 1.05, y: 0.97 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 12, duration: 0.085, squashStretch: { x: 1.06, y: 0.96 } },
          { frameIndex: 13, duration: 0.075, squashStretch: { x: 1, y: 1 } },
        ],
      },
      /**
       * Heavy Punch & Counter Strike Knockout (HD sheet frames 13 -> 7 -> 8 -> 9 -> 16 -> 13)
       */
      attack_heavy: {
        id: 'attack_heavy',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 13, duration: 0.045, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 7, duration: 0.065, squashStretch: { x: 0.96, y: 1.04 } },
          {
            frameIndex: 8,
            duration: 0.055,
            squashStretch: { x: 1.05, y: 0.97 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 9, duration: 0.085, squashStretch: { x: 1.07, y: 0.95 } },
          { frameIndex: 16, duration: 0.11, squashStretch: { x: 1.08, y: 0.95 } },
          { frameIndex: 13, duration: 0.12, squashStretch: { x: 1, y: 1 } },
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
          { frameIndex: 18, duration: 0.14, squashStretch: { x: 0.94, y: 1.06 } },
          { frameIndex: 15, duration: 0.11, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 13, duration: 0.06, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt_heavy: {
        id: 'hurt_heavy',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 18, duration: 0.13, squashStretch: { x: 0.92, y: 1.08 } },
          { frameIndex: 19, duration: 0.14, squashStretch: { x: 1.06, y: 0.95 } },
          { frameIndex: 15, duration: 0.11, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        frames: [
          { frameIndex: 19, duration: 0.11, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 20, duration: 0.15, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 21, duration: 0.18, squashStretch: { x: 1.05, y: 0.95 } },
          { frameIndex: 22, duration: 0.34, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: RICHARD_ASSET_IDS.walkSheet,
        loop: false,
        frames: [
          { frameIndex: 18, duration: 0.1, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 19, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 20, duration: 0.14, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 21, duration: 0.16, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 22, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 23, duration: 2.2, squashStretch: { x: 1, y: 1 } },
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
      renderScale: RICHARD_WALK_CONFIG.renderScale,
      spriteSheet: {
        frameCount: RICHARD_WALK_CONFIG.frameCount,
        frameDetection: 'grid',
        gridCols: RICHARD_WALK_CONFIG.gridCols,
        gridRows: RICHARD_WALK_CONFIG.gridRows,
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
        preserveInteriorHighlights: true,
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
        preserveInteriorHighlights: true,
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
        normalizeGroundAnchor: true,
      },
    },
  ]);
}
