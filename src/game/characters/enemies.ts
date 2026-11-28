import { AssetRegistry } from '../core/AssetRegistry';
import { AnimationRegistry } from '../systems/animation/AnimationRegistry';
import { AnimationSet } from '../systems/animation/AnimationTypes';
import { MoveRegistry } from '../systems/combat/MoveRegistry';
import { EnemyRegistry } from '../systems/enemies/EnemyRegistry';

export const ENEMY_ASSET_IDS = {
  girlWalk: 'enemy_girl_walk_sheet',
  girlAttack: 'enemy_girl_attack_sheet',
  girlDeath: 'enemy_girl_death_sheet',
  junkieWalk: 'enemy_junkie_walk_sheet',
  junkieAttack: 'enemy_junkie_attack_sheet',
  junkieDeath: 'enemy_junkie_death_sheet',
  knifePunkWalk: 'enemy_knife_punk_walk_sheet',
  knifePunkAttack: 'enemy_knife_punk_attack_sheet',
  knifePunkDeath: 'enemy_knife_punk_death_sheet',
} as const;

export const ENEMY_ARCHETYPE_IDS = {
  theGirl: 'the_girl',
  theJunkie: 'the_junkie',
  knifePunk: 'knife_punk',
} as const;

/**
 * Native generated poses are ~635-655px tall on 1376x768 sheets.
 * Scaled up proportionally to match Richard's ~250px arcade hero height:
 * - The Girl: ~238px tall
 * - The Junkie: ~246px tall
 * - Knife Punk: ~248px tall
 */
const GIRL_RENDER_SCALE = 238 / 636;
const JUNKIE_RENDER_SCALE = 246 / 636;
const KNIFE_PUNK_RENDER_SCALE = 248 / 648;

export function createGirlAnimationSet(): AnimationSet {
  return {
    id: 'enemy_the_girl',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.girlWalk,
        loop: true,
        frames: [{ frameIndex: 0, duration: 0.45, squashStretch: { x: 1, y: 1 } }],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.girlWalk,
        loop: true,
        frames: [
          { frameIndex: 1, duration: 0.145, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.145, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.145, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.145, squashStretch: { x: 1, y: 1 } },
        ],
      },
      girl_attack: {
        id: 'girl_attack',
        assetId: ENEMY_ASSET_IDS.girlAttack,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.06, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.11, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 2,
            duration: 0.15,
            squashStretch: { x: 1, y: 1 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 3, duration: 0.14, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.girlDeath,
        loop: false,
        nextClipId: 'idle',
        frames: [{ frameIndex: 0, duration: 0.24, squashStretch: { x: 1, y: 1 } }],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.girlDeath,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.65, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.girlDeath,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.15, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 1.8, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

export function createJunkieAnimationSet(): AnimationSet {
  return {
    id: 'enemy_the_junkie',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.junkieWalk,
        loop: true,
        frames: [{ frameIndex: 1, duration: 0.5, squashStretch: { x: 1, y: 1 } }],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.junkieWalk,
        loop: true,
        frames: [
          { frameIndex: 1, duration: 0.165, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.165, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.165, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.165, squashStretch: { x: 1, y: 1 } },
        ],
      },
      junkie_attack: {
        id: 'junkie_attack',
        assetId: ENEMY_ASSET_IDS.junkieAttack,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.1, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 2,
            duration: 0.16,
            squashStretch: { x: 1, y: 1 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 3, duration: 0.18, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.junkieDeath,
        loop: false,
        nextClipId: 'idle',
        frames: [{ frameIndex: 0, duration: 0.24, squashStretch: { x: 1, y: 1 } }],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.junkieDeath,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.7, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.junkieDeath,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.15, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 1.8, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

export function createKnifePunkAnimationSet(): AnimationSet {
  return {
    id: 'enemy_knife_punk',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.knifePunkWalk,
        loop: true,
        frames: [{ frameIndex: 1, duration: 0.45, squashStretch: { x: 1, y: 1 } }],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.knifePunkWalk,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.13, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 1, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.13, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 3, duration: 0.13, squashStretch: { x: 1, y: 1 } },
        ],
      },
      knife_punk_attack: {
        id: 'knife_punk_attack',
        assetId: ENEMY_ASSET_IDS.knifePunkAttack,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.08, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.07, squashStretch: { x: 1, y: 1 } },
          {
            frameIndex: 2,
            duration: 0.15,
            squashStretch: { x: 1, y: 1 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 3, duration: 0.14, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.knifePunkDeath,
        loop: false,
        nextClipId: 'idle',
        frames: [{ frameIndex: 0, duration: 0.22, squashStretch: { x: 1, y: 1 } }],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.knifePunkDeath,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.65, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.knifePunkDeath,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.15, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 1.8, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

/**
 * Registers The Girl, The Junkie, and Knife Punk assets, animation sets,
 * combat moves, and enemy archetypes into the modular game registries.
 */
export function registerEnemyRoster(
  assets: AssetRegistry,
  animations: AnimationRegistry,
  moves: MoveRegistry,
  enemies: EnemyRegistry
): void {
  animations.registerSet(createGirlAnimationSet());
  animations.registerSet(createJunkieAnimationSet());
  animations.registerSet(createKnifePunkAnimationSet());

  void assets.registerBatch([
    {
      id: ENEMY_ASSET_IDS.girlWalk,
      src: '/src/assets/images/girl_walk_sheet_1795819422226.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GIRL_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.girlAttack,
      src: '/src/assets/images/girl_attack_sheet_1795819418117.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GIRL_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.girlDeath,
      src: '/src/assets/images/girl_death_sheet_1795819418150.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GIRL_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'bounds_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.junkieWalk,
      src: '/src/assets/images/junkie_walk_sheet_1795819426522.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: JUNKIE_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.junkieAttack,
      src: '/src/assets/images/junkie_attack_sheet_1795819424037.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: JUNKIE_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.junkieDeath,
      src: '/src/assets/images/junkie_death_sheet_1795819426887.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: JUNKIE_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'bounds_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.knifePunkWalk,
      src: '/src/assets/images/knife_punk_walk_sheet_1795837905601.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: KNIFE_PUNK_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.knifePunkAttack,
      src: '/src/assets/images/knife_punk_attack_sheet_1795837941784.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: KNIFE_PUNK_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.knifePunkDeath,
      src: '/src/assets/images/knife_punk_death_sheet_1795837940187.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: KNIFE_PUNK_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        horizontalAnchor: 'bounds_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
  ]);

  moves.registerMove({
    id: 'girl_kick_strike',
    label: 'Snap Strike',
    animationClipId: 'girl_attack',
    isHeavy: false,
    startup: 0.17,
    active: 0.15,
    recovery: 0.14,
    damage: 11,
    knockbackX: 185,
    knockbackY: 0,
    hitstunSeconds: 0.24,
    hitstopMs: 42,
    shakeTrauma: 0.24,
    hitbox: {
      forwardOffset: 82,
      verticalOffset: 76,
      width: 102,
      height: 108,
      depthTolerance: 38,
    },
  });

  moves.registerMove({
    id: 'junkie_wild_swing',
    label: 'Wild Swing',
    animationClipId: 'junkie_attack',
    isHeavy: true,
    startup: 0.22,
    active: 0.16,
    recovery: 0.18,
    damage: 15,
    knockbackX: 250,
    knockbackY: 0,
    hitstunSeconds: 0.28,
    hitstopMs: 56,
    shakeTrauma: 0.32,
    hitbox: {
      forwardOffset: 90,
      verticalOffset: 72,
      width: 114,
      height: 112,
      depthTolerance: 42,
    },
  });

  moves.registerMove({
    id: 'knife_punk_slash',
    label: 'Switchblade Slash',
    animationClipId: 'knife_punk_attack',
    isHeavy: true,
    startup: 0.15,
    active: 0.15,
    recovery: 0.14,
    damage: 16,
    knockbackX: 220,
    knockbackY: 0,
    hitstunSeconds: 0.28,
    hitstopMs: 54,
    shakeTrauma: 0.34,
    hitbox: {
      forwardOffset: 94,
      verticalOffset: 78,
      width: 118,
      height: 110,
      depthTolerance: 42,
    },
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.theGirl,
    label: 'The Girl',
    maxHp: 65,
    moveSpeedX: 225,
    moveSpeedZ: 145,
    dimensions: {
      width: 98,
      height: 240,
      depth: 44,
    },
    artworkAssetId: ENEMY_ASSET_IDS.girlWalk,
    animationSetId: 'enemy_the_girl',
    engageRangeX: 128,
    engageRangeZ: 36,
    windupSeconds: 0.36,
    recoverySeconds: 0.56,
    movePool: ['girl_kick_strike'],
    markerAccent: '#4a8ec2',
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.theJunkie,
    label: 'The Junkie',
    maxHp: 85,
    moveSpeedX: 175,
    moveSpeedZ: 118,
    dimensions: {
      width: 104,
      height: 248,
      depth: 46,
    },
    artworkAssetId: ENEMY_ASSET_IDS.junkieWalk,
    animationSetId: 'enemy_the_junkie',
    engageRangeX: 138,
    engageRangeZ: 40,
    windupSeconds: 0.46,
    recoverySeconds: 0.7,
    movePool: ['junkie_wild_swing'],
    markerAccent: '#b85348',
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.knifePunk,
    label: 'Knife Punk',
    maxHp: 95,
    moveSpeedX: 245,
    moveSpeedZ: 158,
    dimensions: {
      width: 104,
      height: 250,
      depth: 46,
    },
    artworkAssetId: ENEMY_ASSET_IDS.knifePunkWalk,
    animationSetId: 'enemy_knife_punk',
    engageRangeX: 142,
    engageRangeZ: 40,
    windupSeconds: 0.3,
    recoverySeconds: 0.5,
    movePool: ['knife_punk_slash'],
    markerAccent: '#d94c4c',
  });
}
