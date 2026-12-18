import { AssetRegistry } from '../core/AssetRegistry';
import { AnimationRegistry } from '../systems/animation/AnimationRegistry';
import { AnimationSet } from '../systems/animation/AnimationTypes';

export const EVELYN_ASSET_IDS = {
  combatSheet: 'evelyn_playable_combat_sheet',
  dodgeRollSheet: 'evelyn_playable_dodge_roll_sheet',
} as const;

export const EVELYN_ANIMATION_SET_ID = 'evelyn';

/**
 * Evelyn — Playable Noir Operative 5-Pose HD Sprite Sheet (`/assets/aistudio/evelyn_playable_clean.png`, 1485x290, 5x1 grid of 297x290 cells, 280px standing height):
 * - Frame 0: IDLE   (ready tactical stance)
 * - Frame 1: WALK   (forward stride)
 * - Frame 2: KICK   (high martial side kick)
 * - Frame 3: PISTOL (two-handed semi-auto aim & fire)
 * - Frame 4: DODGE  (forward tactical dash / leap)
 *
 * Pre-cleaned transparent HD sheet preserving every pixel of her dark charcoal tactical suit
 * and normalized to match Richard's ~248px hero standing height pixel-for-pixel.
 */
export const EVELYN_PLAYABLE_CONFIG = {
  src: '/assets/aistudio/evelyn_playable_clean.png',
  frameCount: 5,
  gridCols: 5,
  gridRows: 1,
  /** Matches Richard's visualScale (1.56) * ~158px normalized standing height ≈ 246px */
  visualScale: 1.56,
  renderScale: 158 / 280,
} as const;

/**
 * Evelyn — 5-Frame Backwards Roll Dodge Sheet (`/assets/aistudio/evelyn_dodge_roll_clean.png`, 1485x290, 5x1 grid of 297x290 cells):
 * - Frame 0: 1. DROP
 * - Frame 1: 2. ROLL
 * - Frame 2: 3. TUMBLE
 * - Frame 3: 4. LAND & SLIDE
 * - Frame 4: 5. RECOVERY & AIM (kneeling with pistol aimed forward)
 */
export const EVELYN_DODGE_ROLL_CONFIG = {
  src: '/assets/aistudio/evelyn_dodge_roll_clean.png',
  frameCount: 5,
  gridCols: 5,
  gridRows: 1,
  renderScale: EVELYN_PLAYABLE_CONFIG.renderScale,
} as const;

export function createEvelynAnimationSet(): AnimationSet {
  return {
    id: EVELYN_ANIMATION_SET_ID,
    clips: {
      idle: {
        id: 'idle',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.34, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 0, duration: 0.32, squashStretch: { x: 1.012, y: 0.988 } },
          { frameIndex: 0, duration: 0.34, squashStretch: { x: 1, y: 1 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: true,
        frames: [
          { frameIndex: 1, duration: 0.125, squashStretch: { x: 1.01, y: 0.99 }, events: ['footstep'] },
          { frameIndex: 0, duration: 0.11, squashStretch: { x: 0.99, y: 1.015 } },
          { frameIndex: 4, duration: 0.115, squashStretch: { x: 1.02, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 1, duration: 0.115, squashStretch: { x: 1, y: 1 } },
        ],
      },
      jump: {
        id: 'jump',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.055, squashStretch: { x: 1.05, y: 0.94 } },
          { frameIndex: 4, duration: 0.19, squashStretch: { x: 0.98, y: 1.04 } },
          { frameIndex: 4, duration: 0.34, squashStretch: { x: 1.03, y: 0.98 } },
        ],
      },
      land: {
        id: 'land',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.06, squashStretch: { x: 1.06, y: 0.94 } },
          { frameIndex: 0, duration: 0.055, squashStretch: { x: 1, y: 1 } },
        ],
      },
      /** Backwards Tactical Roll Dodge (DROP -> ROLL -> TUMBLE -> LAND & SLIDE -> RECOVERY & AIM) */
      dodge_roll: {
        id: 'dodge_roll',
        assetId: EVELYN_ASSET_IDS.dodgeRollSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          {
            frameIndex: 0,
            duration: 0.075,
            squashStretch: { x: 1.05, y: 0.94 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 1, duration: 0.085, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 2, duration: 0.085, squashStretch: { x: 1.04, y: 0.96 } },
          {
            frameIndex: 3,
            duration: 0.105,
            squashStretch: { x: 1.08, y: 0.92 },
            events: ['footstep'],
          },
          { frameIndex: 4, duration: 0.18, squashStretch: { x: 1, y: 1 } },
        ],
      },
      /** High Martial Side Kick (IDLE -> KICK snap -> IDLE) */
      attack_light: {
        id: 'attack_light',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.04, squashStretch: { x: 0.96, y: 1.03 } },
          {
            frameIndex: 2,
            duration: 0.12,
            squashStretch: { x: 1.06, y: 0.97 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 2, duration: 0.075, squashStretch: { x: 1.03, y: 0.99 } },
          { frameIndex: 0, duration: 0.07, squashStretch: { x: 1, y: 1 } },
        ],
      },
      /** Tactical Pistol Shot (IDLE -> PISTOL fire with recoil -> IDLE) */
      attack_heavy: {
        id: 'attack_heavy',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.05, squashStretch: { x: 0.98, y: 1.02 } },
          {
            frameIndex: 3,
            duration: 0.065,
            squashStretch: { x: 1.04, y: 0.98 },
            events: ['pistol_shot'],
          },
          { frameIndex: 3, duration: 0.14, squashStretch: { x: 0.97, y: 1.02 } },
          { frameIndex: 3, duration: 0.09, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 0, duration: 0.08, squashStretch: { x: 1, y: 1 } },
        ],
      },
      smoke_light: {
        id: 'smoke_light',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        nextClipId: 'smoke_drag',
        frames: [
          { frameIndex: 0, duration: 0.16, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 0, duration: 0.2, squashStretch: { x: 0.99, y: 1.01 }, events: ['lighter_flick'] },
        ],
      },
      smoke_drag: {
        id: 'smoke_drag',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.42, squashStretch: { x: 0.99, y: 1.01 }, events: ['smoke_inhale'] },
          { frameIndex: 0, duration: 0.44, squashStretch: { x: 1.01, y: 0.99 }, events: ['smoke_exhale'] },
        ],
      },
      smoke_tap: {
        id: 'smoke_tap',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.18, squashStretch: { x: 0.99, y: 1.01 }, events: ['smoke_inhale'] },
          { frameIndex: 0, duration: 0.24, squashStretch: { x: 1.01, y: 0.99 }, events: ['smoke_exhale'] },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 1, duration: 0.13, squashStretch: { x: 0.93, y: 1.06 } },
          { frameIndex: 0, duration: 0.12, squashStretch: { x: 1.03, y: 0.97 } },
        ],
      },
      hurt_heavy: {
        id: 'hurt_heavy',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 1, duration: 0.14, squashStretch: { x: 0.9, y: 1.08 } },
          { frameIndex: 4, duration: 0.15, squashStretch: { x: 1.06, y: 0.94 } },
          { frameIndex: 0, duration: 0.1, squashStretch: { x: 1, y: 1 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        frames: [
          { frameIndex: 4, duration: 0.14, squashStretch: { x: 1.06, y: 0.92 } },
          { frameIndex: 1, duration: 0.22, squashStretch: { x: 1.12, y: 0.84 } },
          { frameIndex: 0, duration: 0.34, squashStretch: { x: 1.05, y: 0.92 } },
        ],
      },
      death: {
        id: 'death',
        assetId: EVELYN_ASSET_IDS.combatSheet,
        loop: false,
        frames: [
          { frameIndex: 1, duration: 0.14, squashStretch: { x: 0.94, y: 1.05 } },
          { frameIndex: 4, duration: 0.18, squashStretch: { x: 1.1, y: 0.86 } },
          { frameIndex: 4, duration: 2.2, squashStretch: { x: 1.16, y: 0.78 } },
        ],
      },
    },
  };
}

export function registerEvelynCharacter(
  assets: AssetRegistry,
  animations: AnimationRegistry
): void {
  animations.registerSet(createEvelynAnimationSet());

  void assets.registerBatch([
    {
      id: EVELYN_ASSET_IDS.combatSheet,
      src: EVELYN_PLAYABLE_CONFIG.src,
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: EVELYN_PLAYABLE_CONFIG.renderScale,
      spriteSheet: {
        frameCount: EVELYN_PLAYABLE_CONFIG.frameCount,
        frameDetection: 'grid',
        gridCols: EVELYN_PLAYABLE_CONFIG.gridCols,
        gridRows: EVELYN_PLAYABLE_CONFIG.gridRows,
        horizontalAnchor: 'slice_center',
        normalizeGroundAnchor: true,
      },
    },
    {
      id: EVELYN_ASSET_IDS.dodgeRollSheet,
      src: EVELYN_DODGE_ROLL_CONFIG.src,
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: EVELYN_DODGE_ROLL_CONFIG.renderScale,
      spriteSheet: {
        frameCount: EVELYN_DODGE_ROLL_CONFIG.frameCount,
        frameDetection: 'grid',
        gridCols: EVELYN_DODGE_ROLL_CONFIG.gridCols,
        gridRows: EVELYN_DODGE_ROLL_CONFIG.gridRows,
        horizontalAnchor: 'slice_center',
        normalizeGroundAnchor: true,
      },
    },
  ]);
}
