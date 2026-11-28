import { AssetRegistry } from '../core/AssetRegistry';
import { AnimationRegistry } from '../systems/animation/AnimationRegistry';
import { AnimationSet } from '../systems/animation/AnimationTypes';
import { MoveRegistry } from '../systems/combat/MoveRegistry';
import { EnemyRegistry } from '../systems/enemies/EnemyRegistry';

export const ENEMY_ASSET_IDS = {
  girlSheet: 'enemy_girl_sheet',
  junkieReference: 'enemy_junkie_reference_sheet',
  junkieSheetAMovement: 'enemy_junkie_sheet_a_movement',
  junkieSheetBCombat: 'enemy_junkie_sheet_b_combat',
  junkieSheetCDamage: 'enemy_junkie_sheet_c_damage',
  junkieSheetDDefeat: 'enemy_junkie_sheet_d_defeat',
  knifePunkWalk: 'enemy_knife_punk_walk_sheet',
  knifePunkAttack: 'enemy_knife_punk_attack_sheet',
  knifePunkDeath: 'enemy_knife_punk_death_sheet',
  greaserLocomotion: 'enemy_greaser_locomotion_sheet',
  greaserAttack: 'enemy_greaser_attack_sheet',
  greaserDefense: 'enemy_greaser_defense_sheet',
  greaserDefeat: 'enemy_greaser_defeat_sheet',
  doormanSheet: 'enemy_doorman_sheet',
} as const;

export const ENEMY_ARCHETYPE_IDS = {
  theGirl: 'the_girl',
  theJunkie: 'the_junkie',
  knifePunk: 'knife_punk',
  theGreaser: 'the_greaser',
  theDoorman: 'the_doorman',
} as const;

/**
 * ENEMY_JUNKIE_01 configurable design-to-engine balancing profile.
 * Normalized 0-100 design ratings:
 *   Health: 35 | Damage: 45 | Speed: 70 | Reach: 35 | Aggression: 90 | Defense: 15
 */
export const JUNKIE_BALANCE_CONFIG = {
  enemyId: 'ENEMY_JUNKIE_01',
  ratings: {
    health: 35,
    damage: 45,
    speed: 70,
    reach: 35,
    aggression: 90,
    defense: 15,
  },
  stats: {
    maxHp: 64,
    moveSpeedX: 235,
    moveSpeedZ: 152,
    engageRangeX: 118,
    engageRangeZ: 36,
    lungeTriggerMinX: 112,
    lungeTriggerMaxX: 230,
    lungeDisplacementSpeedX: 375,
    lungeDamage: 11,
    wildSwingDamage: 14,
    windupSeconds: 0.22,
    recoverySeconds: 0.44,
    missRecoverySeconds: 0.58,
    staggerDurationSeconds: 0.42,
    getUpDurationSeconds: 0.62,
    desperationHpThreshold: 0.3,
    desperationSpeedMult: 1.26,
    desperationWindupMult: 0.65,
    desperationRecoveryMult: 0.8,
    normalRetreatChance: 0.24,
    desperationRetreatChance: 0.06,
  },
} as const;

/**
 * GIRL_ENEMY (Punk Brawler Archetype) — Glass-Cannon Rushdown / Close-Range Brawler.
 */
export const GIRL_BALANCE_CONFIG = {
  enemyId: 'GIRL_ENEMY',
  stats: {
    maxHp: 52,
    walkSpeedX: 120,
    sprintSpeedX: 280,
    moveSpeedZ: 155,
    jabDamage: 8,
    clawDamage: 12,
    patrolRadius: 150,
    aggroRange: 350,
    faceLockRange: 120,
    meleeRangeX: 64,
    meleeRangeZ: 34,
    tauntTriggerChance: 0.25,
    tauntDurationSeconds: 0.5,
    feintChance: 0.2,
    feintDurationSeconds: 0.24,
    dashMinSeconds: 0.4,
    dashMaxSeconds: 0.7,
    microPauseSeconds: 0.15,
    attackRecoverySeconds: 0.6,
    damageStaggerSeconds: 0.3,
    retreatDistancePx: 80,
    retreatSpeedX: 260,
    defeatHoldSeconds: 1.5,
    defeatFadeSeconds: 0.5,
  },
} as const;

/**
 * VELVET ROOM DOORMAN (Heavy Suited Bouncer Archetype).
 */
export const DOORMAN_BALANCE_CONFIG = {
  enemyId: 'ENEMY_DOORMAN',
  stats: {
    maxHp: 125,
    moveSpeedX: 165,
    moveSpeedZ: 125,
    engageRangeX: 118,
    engageRangeZ: 38,
    shoveMinX: 118,
    shoveMaxX: 255,
    shoveBurstSpeedX: 355,
    quickPunchDamage: 12,
    shoulderShoveDamage: 20,
    windupSeconds: 0.24,
    shoveWindupSeconds: 0.34,
    recoverySeconds: 0.48,
  },
} as const;

/**
 * Native generated pose scaling to match Richard's ~250px arcade hero height:
 * - The Girl: ~238px tall across 4-row master punk brawler sheet (~136px standing pose)
 * - The Junkie (ENEMY_JUNKIE_01): ~242px tall across 3-row Sheets A/B (~232px) & 2-row Sheets C/D (~345px)
 * - Knife Punk: ~248px tall
 * - The Greaser: ~248px tall
 * - Velvet Room Doorman: ~266px tall imposing suited bouncer (~300px standing pose in 2752x1536 sheet)
 */
const GIRL_RENDER_SCALE = 238 / 136;
const JUNKIE_3ROW_RENDER_SCALE = 242 / 232;
const JUNKIE_2ROW_RENDER_SCALE = 242 / 345;
const KNIFE_PUNK_RENDER_SCALE = 248 / 648;
const GREASER_RENDER_SCALE = 248 / 620;
const DOORMAN_RENDER_SCALE = 266 / 300;

/**
 * GIRL_ENEMY 29-frame 4-row Punk Brawler animation set (/assets/aistudio/image_ed7f9c0b.jpg):
 * - Row 0 (0..7):   0..2 = 3/4 combat ready/idle/taunt stance; 3..7 = patrol walk cycle
 * - Row 1 (8..15):  8..12 = erratic sprint/charge dash; 13 = turn/juke feint; 14..15 = lunge step
 * - Row 2 (16..22): 16..19 = Quick Jab; 20..21 = Claw Scratch; 22 = combat recovery stance
 * - Row 3 (23..28): 23..24 = Damage Stagger; 25..26 = Knockdown airborne fall; 27..28 = Defeated pose
 */
export function createGirlAnimationSet(): AnimationSet {
  return {
    id: 'enemy_the_girl',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.22, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.18, squashStretch: { x: 1.01, y: 0.99 } },
          { frameIndex: 2, duration: 0.22, squashStretch: { x: 1, y: 1 } },
        ],
      },
      taunt: {
        id: 'taunt',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.1, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 1, duration: 0.1, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 2, duration: 0.12, squashStretch: { x: 1.03, y: 0.97 } },
          { frameIndex: 1, duration: 0.09, squashStretch: { x: 1.01, y: 0.99 } },
          { frameIndex: 0, duration: 0.09, squashStretch: { x: 1, y: 1 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: true,
        frames: [
          { frameIndex: 3, duration: 0.115, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 4, duration: 0.115, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 5, duration: 0.115, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 6, duration: 0.115, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 7, duration: 0.115, squashStretch: { x: 1, y: 1 } },
        ],
      },
      run: {
        id: 'run',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: true,
        frames: [
          { frameIndex: 8, duration: 0.075, squashStretch: { x: 1.03, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 9, duration: 0.075, squashStretch: { x: 1.04, y: 0.97 } },
          { frameIndex: 10, duration: 0.075, squashStretch: { x: 1.02, y: 0.99 } },
          { frameIndex: 11, duration: 0.075, squashStretch: { x: 1.04, y: 0.97 }, events: ['footstep'] },
          { frameIndex: 12, duration: 0.075, squashStretch: { x: 1.03, y: 0.98 } },
        ],
      },
      feint: {
        id: 'feint',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 13, duration: 0.08, squashStretch: { x: 0.97, y: 1.03 } },
          { frameIndex: 14, duration: 0.08, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 15, duration: 0.08, squashStretch: { x: 1.04, y: 0.97 } },
        ],
      },
      retreat: {
        id: 'retreat',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: true,
        frames: [
          { frameIndex: 14, duration: 0.09, squashStretch: { x: 0.98, y: 1.02 }, events: ['footstep'] },
          { frameIndex: 13, duration: 0.09, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      girl_jab: {
        id: 'girl_jab',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 16, duration: 0.05, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 17, duration: 0.04, squashStretch: { x: 1.03, y: 0.98 } },
          {
            frameIndex: 18,
            duration: 0.09,
            squashStretch: { x: 1.06, y: 0.96 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 19, duration: 0.08, squashStretch: { x: 1, y: 1 } },
        ],
      },
      girl_claw_scratch: {
        id: 'girl_claw_scratch',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 20, duration: 0.12, squashStretch: { x: 0.96, y: 1.04 } },
          {
            frameIndex: 21,
            duration: 0.12,
            squashStretch: { x: 1.08, y: 0.95 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 22, duration: 0.14, squashStretch: { x: 1, y: 1 } },
        ],
      },
      recover: {
        id: 'recover',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: true,
        frames: [
          { frameIndex: 22, duration: 0.3, squashStretch: { x: 0.99, y: 1.01 } },
          { frameIndex: 0, duration: 0.3, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 23, duration: 0.15, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 24, duration: 0.15, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: false,
        frames: [
          { frameIndex: 25, duration: 0.14, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 26, duration: 0.16, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 27, duration: 0.2, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 28, duration: 0.55, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: false,
        frames: [
          { frameIndex: 25, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 26, duration: 0.14, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 27, duration: 0.16, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 28, duration: 1.7, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

/**
 * ENEMY_JUNKIE_01 full 56-frame animation set mapped across Sheets A-D:
 * - Sheet A (20f): JNK_01 Idle Twitch (0..5), JNK_02 Walking (6..13), JNK_03 Desperate Run (14..19)
 * - Sheet B (17f): JNK_04 Desperate Lunge (0..5), JNK_05 Wild Punch (6..11), JNK_06 Miss/Recovery (12..16)
 * - Sheet C (8f):  JNK_07 Hit Reaction (0..3), JNK_08 Stagger (4..7)
 * - Sheet D (11f): JNK_09 Knockdown (0..4), JNK_10 Get Up (5..10)
 */
export function createJunkieAnimationSet(): AnimationSet {
  return {
    id: 'enemy_the_junkie',
    clips: {
      // JNK_01: Idle Twitch (6 frames) — restless weight shifts, hand rubbing, abrupt glances
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.junkieSheetAMovement,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.22, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.14, squashStretch: { x: 1.01, y: 0.99 } },
          { frameIndex: 2, duration: 0.19, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.16, squashStretch: { x: 0.99, y: 1.01 } },
          { frameIndex: 4, duration: 0.13, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 5, duration: 0.2, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_01 (Desperation Mode variant): faster, more agitated twitching idle
      idle_desperate: {
        id: 'idle_desperate',
        assetId: ENEMY_ASSET_IDS.junkieSheetAMovement,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.1, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 1, duration: 0.08, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 2, duration: 0.09, squashStretch: { x: 1.03, y: 0.97 } },
          { frameIndex: 3, duration: 0.08, squashStretch: { x: 0.99, y: 1.01 } },
          { frameIndex: 4, duration: 0.07, squashStretch: { x: 1.03, y: 0.97 } },
          { frameIndex: 5, duration: 0.09, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_02: Walking (8 frames) — uneven dragging steps & occasional stumble hitch
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.junkieSheetAMovement,
        loop: true,
        frames: [
          { frameIndex: 6, duration: 0.125, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 7, duration: 0.105, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 8, duration: 0.145, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 9, duration: 0.11, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 10, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 11, duration: 0.095, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 12, duration: 0.15, squashStretch: { x: 1.03, y: 0.97 }, events: ['footstep'] },
          { frameIndex: 13, duration: 0.115, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_03: Desperate Run (6 frames) — frantic leaning-forward uncoordinated sprint
      run: {
        id: 'run',
        assetId: ENEMY_ASSET_IDS.junkieSheetAMovement,
        loop: true,
        frames: [
          { frameIndex: 14, duration: 0.085, squashStretch: { x: 1.03, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 15, duration: 0.08, squashStretch: { x: 1.04, y: 0.97 } },
          { frameIndex: 16, duration: 0.09, squashStretch: { x: 1, y: 1.02 } },
          { frameIndex: 17, duration: 0.085, squashStretch: { x: 1.03, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 18, duration: 0.08, squashStretch: { x: 1.05, y: 0.96 } },
          { frameIndex: 19, duration: 0.085, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_04: Desperate Lunge Attack (6 frames) — fast startup body-throw with extended arms
      junkie_lunge: {
        id: 'junkie_lunge',
        assetId: ENEMY_ASSET_IDS.junkieSheetBCombat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.06, squashStretch: { x: 0.96, y: 1.04 } },
          { frameIndex: 1, duration: 0.07, squashStretch: { x: 1.03, y: 0.97 } },
          {
            frameIndex: 2,
            duration: 0.07,
            squashStretch: { x: 1.07, y: 0.95 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 3, duration: 0.07, squashStretch: { x: 1.08, y: 0.94 } },
          { frameIndex: 4, duration: 0.09, squashStretch: { x: 1.04, y: 0.97 } },
          { frameIndex: 5, duration: 0.1, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_05: Wild Punch Attack (6 frames) — slower readable overhead windup, wide unbalanced arc
      junkie_wild_punch: {
        id: 'junkie_wild_punch',
        assetId: ENEMY_ASSET_IDS.junkieSheetBCombat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 6, duration: 0.12, squashStretch: { x: 0.96, y: 1.03 } },
          { frameIndex: 7, duration: 0.12, squashStretch: { x: 0.95, y: 1.04 } },
          {
            frameIndex: 8,
            duration: 0.08,
            squashStretch: { x: 1.04, y: 0.97 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 9, duration: 0.09, squashStretch: { x: 1.07, y: 0.95 } },
          { frameIndex: 10, duration: 0.1, squashStretch: { x: 1.03, y: 0.98 } },
          { frameIndex: 11, duration: 0.11, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_06: Attack Miss / Recovery (5 frames) — off-balance overextension stumble leaving counter window
      junkie_miss_recovery: {
        id: 'junkie_miss_recovery',
        assetId: ENEMY_ASSET_IDS.junkieSheetBCombat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 12, duration: 0.12, squashStretch: { x: 1.05, y: 0.95 } },
          { frameIndex: 13, duration: 0.12, squashStretch: { x: 1.03, y: 0.97 } },
          { frameIndex: 14, duration: 0.11, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 15, duration: 0.11, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 16, duration: 0.12, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_07: Hit Reaction (4 frames) — snapping head back & flailing bony arms defensively
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.junkieSheetCDamage,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.065, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 1, duration: 0.07, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 2, duration: 0.065, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.065, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_08: Stagger (4 frames) — dazed off-balance knees buckling, interrupting actions
      stagger: {
        id: 'stagger',
        assetId: ENEMY_ASSET_IDS.junkieSheetCDamage,
        loop: true,
        frames: [
          { frameIndex: 4, duration: 0.11, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 5, duration: 0.1, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 6, duration: 0.11, squashStretch: { x: 1.03, y: 0.97 } },
          { frameIndex: 7, duration: 0.1, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_09: Knockdown (5 frames) — swept off feet onto back, collapsed flat
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.junkieSheetDDefeat,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.11, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.11, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.14, squashStretch: { x: 1.05, y: 0.95 } },
          { frameIndex: 4, duration: 0.55, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // JNK_10: Get Up (6 frames) — pushing weakly off ground back into unsteady stance
      get_up: {
        id: 'get_up',
        assetId: ENEMY_ASSET_IDS.junkieSheetDDefeat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 5, duration: 0.1, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 6, duration: 0.11, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 7, duration: 0.1, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 8, duration: 0.1, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 9, duration: 0.11, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 10, duration: 0.1, squashStretch: { x: 1, y: 1 } },
        ],
      },
      // Persistent defeat collapse using JNK_09 frames 0..4
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.junkieSheetDDefeat,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.14, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.16, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 4, duration: 2.0, squashStretch: { x: 1, y: 1 } },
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

export function createGreaserAnimationSet(): AnimationSet {
  return {
    id: 'enemy_the_greaser',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.greaserLocomotion,
        loop: true,
        frames: [{ frameIndex: 1, duration: 0.48, squashStretch: { x: 1, y: 1 } }],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.greaserLocomotion,
        loop: true,
        frames: [
          { frameIndex: 1, duration: 0.145, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.145, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.145, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 0, duration: 0.145, squashStretch: { x: 1, y: 1 } },
        ],
      },
      retreat: {
        id: 'retreat',
        assetId: ENEMY_ASSET_IDS.greaserLocomotion,
        loop: true,
        frames: [
          { frameIndex: 2, duration: 0.17, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 1, duration: 0.17, squashStretch: { x: 1, y: 1 } },
        ],
      },
      taunt: {
        id: 'taunt',
        assetId: ENEMY_ASSET_IDS.greaserLocomotion,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 3, duration: 0.34, squashStretch: { x: 1.02, y: 0.99 } },
        ],
      },
      defend_guard: {
        id: 'defend_guard',
        assetId: ENEMY_ASSET_IDS.greaserDefense,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.42, squashStretch: { x: 0.98, y: 1.01 } },
        ],
      },
      defend_roll: {
        id: 'defend_roll',
        assetId: ENEMY_ASSET_IDS.greaserDefense,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 1, duration: 0.3, squashStretch: { x: 1.06, y: 0.94 } },
        ],
      },
      glance_back: {
        id: 'glance_back',
        assetId: ENEMY_ASSET_IDS.greaserDefense,
        loop: false,
        nextClipId: 'retreat',
        frames: [
          { frameIndex: 2, duration: 0.48, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.greaserDefense,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 3, duration: 0.2, squashStretch: { x: 1.03, y: 0.97 } },
        ],
      },
      greaser_jab: {
        id: 'greaser_jab',
        assetId: ENEMY_ASSET_IDS.greaserAttack,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.11, squashStretch: { x: 0.98, y: 1.01 } },
          {
            frameIndex: 0,
            duration: 0.11,
            squashStretch: { x: 1.04, y: 0.98 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 0, duration: 0.11, squashStretch: { x: 1, y: 1 } },
        ],
      },
      greaser_cross: {
        id: 'greaser_cross',
        assetId: ENEMY_ASSET_IDS.greaserAttack,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.12, squashStretch: { x: 0.98, y: 1.01 } },
          {
            frameIndex: 1,
            duration: 0.14,
            squashStretch: { x: 1.05, y: 0.97 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 1, duration: 0.13, squashStretch: { x: 1, y: 1 } },
        ],
      },
      haymaker_windup: {
        id: 'haymaker_windup',
        assetId: ENEMY_ASSET_IDS.greaserAttack,
        loop: true,
        frames: [
          { frameIndex: 2, duration: 0.36, squashStretch: { x: 0.96, y: 1.03 } },
        ],
      },
      greaser_haymaker: {
        id: 'greaser_haymaker',
        assetId: ENEMY_ASSET_IDS.greaserAttack,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 2, duration: 0.26, squashStretch: { x: 0.95, y: 1.04 } },
          {
            frameIndex: 3,
            duration: 0.16,
            squashStretch: { x: 1.08, y: 0.94 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 3, duration: 0.41, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.greaserDefeat,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.16, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.65, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.greaserDefeat,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.15, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 1.9, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

/**
 * VELVET ROOM SUITED DOORMAN 25-frame 5-row sprite sheet (/assets/aistudio/1795864919805_ef1bfdcf.jpg):
 * - Row 0 (0..5):   Idle / Walk heavy bouncer stride
 * - Row 1 (6..9):   Light Attack - Quick Punch
 * - Row 2 (10..14): Heavy Attack - Shoulder Shove (frame 15 omitted as it depicts a bystander)
 * - Row 3 (16..21): Damage & Hit Reaction (16..19 stagger/brace, 20..21 airborne/knockdown impact)
 * - Row 4 (22..24): Defeated collapsed poses
 */
export function createDoormanAnimationSet(): AnimationSet {
  return {
    id: 'enemy_the_doorman',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.doormanSheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.34, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.34, squashStretch: { x: 1.01, y: 0.99 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.doormanSheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.13, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 1, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 2, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.13, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 4, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 5, duration: 0.13, squashStretch: { x: 1, y: 1 } },
        ],
      },
      doorman_quick_punch: {
        id: 'doorman_quick_punch',
        assetId: ENEMY_ASSET_IDS.doormanSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 6, duration: 0.1, squashStretch: { x: 0.97, y: 1.02 } },
          {
            frameIndex: 7,
            duration: 0.09,
            squashStretch: { x: 1.05, y: 0.97 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 8, duration: 0.11, squashStretch: { x: 1.07, y: 0.96 } },
          { frameIndex: 9, duration: 0.12, squashStretch: { x: 1, y: 1 } },
        ],
      },
      doorman_shoulder_shove: {
        id: 'doorman_shoulder_shove',
        assetId: ENEMY_ASSET_IDS.doormanSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 10, duration: 0.18, squashStretch: { x: 0.95, y: 1.04 } },
          {
            frameIndex: 11,
            duration: 0.12,
            squashStretch: { x: 1.06, y: 0.96 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 12, duration: 0.14, squashStretch: { x: 1.09, y: 0.94 } },
          { frameIndex: 13, duration: 0.14, squashStretch: { x: 1.08, y: 0.95 } },
          { frameIndex: 14, duration: 0.2, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.doormanSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 16, duration: 0.08, squashStretch: { x: 1.03, y: 0.97 } },
          { frameIndex: 17, duration: 0.1, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 18, duration: 0.1, squashStretch: { x: 1, y: 1 } },
        ],
      },
      stagger: {
        id: 'stagger',
        assetId: ENEMY_ASSET_IDS.doormanSheet,
        loop: true,
        frames: [
          { frameIndex: 18, duration: 0.16, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 19, duration: 0.16, squashStretch: { x: 0.99, y: 1.01 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.doormanSheet,
        loop: false,
        frames: [
          { frameIndex: 20, duration: 0.16, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 21, duration: 0.65, squashStretch: { x: 1.04, y: 0.96 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.doormanSheet,
        loop: false,
        frames: [
          { frameIndex: 20, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 22, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 23, duration: 0.18, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 24, duration: 1.9, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

/**
 * Registers The Girl, The Junkie, Knife Punk, The Greaser, and Velvet Room Doorman
 * assets, animation sets, combat moves, and enemy archetypes into the modular registries.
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
  animations.registerSet(createGreaserAnimationSet());
  animations.registerSet(createDoormanAnimationSet());

  void assets.registerBatch([
    {
      id: ENEMY_ASSET_IDS.girlSheet,
      src: '/assets/aistudio/image_ed7f9c0b.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GIRL_RENDER_SCALE,
      spriteSheet: {
        frameCount: 29,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        rowBandCount: 4,
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.junkieReference,
      src: '/src/assets/images/junkie_reference_sheet_1795862766081.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: JUNKIE_2ROW_RENDER_SCALE,
      spriteSheet: {
        frameCount: 5,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        horizontalAnchor: 'bounds_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.junkieSheetAMovement,
      src: '/src/assets/images/junkie_sheet_a_movement_1795862769308.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: JUNKIE_3ROW_RENDER_SCALE,
      spriteSheet: {
        frameCount: 20,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        rowBandCount: 3,
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.junkieSheetBCombat,
      src: '/src/assets/images/junkie_sheet_b_combat_1795862772530.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: JUNKIE_3ROW_RENDER_SCALE,
      spriteSheet: {
        frameCount: 17,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        rowBandCount: 3,
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.junkieSheetCDamage,
      src: '/src/assets/images/junkie_sheet_c_damage_1795862775540.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: JUNKIE_2ROW_RENDER_SCALE,
      spriteSheet: {
        frameCount: 8,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        rowBandCount: 2,
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.junkieSheetDDefeat,
      src: '/src/assets/images/junkie_sheet_d_defeat_1795862776893.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: JUNKIE_2ROW_RENDER_SCALE,
      spriteSheet: {
        frameCount: 11,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        rowBandCount: 2,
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
    {
      id: ENEMY_ASSET_IDS.greaserLocomotion,
      src: '/src/assets/images/greaser_locomotion_sheet_1795861511493.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GREASER_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        stripGrayGroundShadow: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.greaserAttack,
      src: '/src/assets/images/greaser_attack_sheet_1795861512878.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GREASER_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        stripGrayGroundShadow: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.greaserDefense,
      src: '/src/assets/images/greaser_defense_sheet_1795861515381.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GREASER_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        horizontalAnchor: 'feet_center',
        removeExteriorWhiteBackground: true,
        stripGrayGroundShadow: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.greaserDefeat,
      src: '/src/assets/images/greaser_defeat_sheet_1795861517368.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GREASER_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        horizontalAnchor: 'bounds_center',
        removeExteriorWhiteBackground: true,
        stripGrayGroundShadow: true,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: ENEMY_ASSET_IDS.doormanSheet,
      src: '/assets/aistudio/1795864919805_ef1bfdcf.jpg',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: DOORMAN_RENDER_SCALE,
      spriteSheet: {
        frameCount: 25,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        rowBandCount: 5,
        horizontalAnchor: 'feet_center',
        removeExteriorBorderColor: true,
        normalizeGroundAnchor: true,
      },
    },
  ]);

  moves.registerMove({
    id: 'girl_jab',
    label: 'Quick Jab',
    animationClipId: 'girl_jab',
    isHeavy: false,
    startup: 0.09,
    active: 0.09,
    recovery: 0.08,
    damage: GIRL_BALANCE_CONFIG.stats.jabDamage,
    knockbackX: 85,
    knockbackY: 0,
    hitstunSeconds: 0.19,
    hitstopMs: 32,
    shakeTrauma: 0.18,
    hitbox: {
      forwardOffset: 44,
      verticalOffset: 80,
      width: 76,
      height: 102,
      depthTolerance: 34,
    },
  });

  moves.registerMove({
    id: 'girl_claw_scratch',
    label: 'Claw Scratch',
    animationClipId: 'girl_claw_scratch',
    isHeavy: true,
    startup: 0.12,
    active: 0.12,
    recovery: 0.14,
    damage: GIRL_BALANCE_CONFIG.stats.clawDamage,
    knockbackX: 160,
    knockbackY: 0,
    hitstunSeconds: 0.24,
    hitstopMs: 44,
    shakeTrauma: 0.28,
    hitbox: {
      forwardOffset: 48,
      verticalOffset: 78,
      width: 82,
      height: 108,
      depthTolerance: 36,
    },
  });

  // ATTACK A — DESPERATE LUNGE: fast startup, forward displacement, short active window
  moves.registerMove({
    id: 'junkie_desperate_lunge',
    label: 'Desperate Lunge',
    animationClipId: 'junkie_lunge',
    isHeavy: false,
    startup: 0.13,
    active: 0.14,
    recovery: 0.19,
    damage: JUNKIE_BALANCE_CONFIG.stats.lungeDamage,
    knockbackX: 165,
    knockbackY: 0,
    hitstunSeconds: 0.24,
    hitstopMs: 42,
    shakeTrauma: 0.25,
    hitbox: {
      forwardOffset: 78,
      verticalOffset: 76,
      width: 96,
      height: 102,
      depthTolerance: 36,
    },
  });

  // ATTACK B — WILD SWING: slower startup than Greaser jab, wide arc, moderate damage
  moves.registerMove({
    id: 'junkie_wild_swing',
    label: 'Wild Swing',
    animationClipId: 'junkie_wild_punch',
    isHeavy: true,
    startup: 0.24,
    active: 0.17,
    recovery: 0.21,
    damage: JUNKIE_BALANCE_CONFIG.stats.wildSwingDamage,
    knockbackX: 235,
    knockbackY: 0,
    hitstunSeconds: 0.28,
    hitstopMs: 54,
    shakeTrauma: 0.32,
    hitbox: {
      forwardOffset: 84,
      verticalOffset: 74,
      width: 116,
      height: 110,
      depthTolerance: 40,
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

  moves.registerMove({
    id: 'greaser_jab',
    label: 'Brass Jab',
    animationClipId: 'greaser_jab',
    isHeavy: false,
    startup: 0.11,
    active: 0.1,
    recovery: 0.12,
    damage: 9,
    knockbackX: 115,
    knockbackY: 0,
    hitstunSeconds: 0.22,
    hitstopMs: 36,
    shakeTrauma: 0.2,
    hitbox: {
      forwardOffset: 84,
      verticalOffset: 82,
      width: 102,
      height: 104,
      depthTolerance: 38,
    },
  });

  moves.registerMove({
    id: 'greaser_cross',
    label: 'Knuckle Cross',
    animationClipId: 'greaser_cross',
    isHeavy: false,
    startup: 0.12,
    active: 0.13,
    recovery: 0.14,
    damage: 13,
    knockbackX: 170,
    knockbackY: 0,
    hitstunSeconds: 0.25,
    hitstopMs: 46,
    shakeTrauma: 0.28,
    hitbox: {
      forwardOffset: 90,
      verticalOffset: 80,
      width: 110,
      height: 108,
      depthTolerance: 40,
    },
  });

  moves.registerMove({
    id: 'greaser_combo_finisher',
    label: 'Switch-Step Hook',
    animationClipId: 'greaser_cross',
    isHeavy: true,
    startup: 0.14,
    active: 0.13,
    recovery: 0.22,
    damage: 16,
    knockbackX: 245,
    knockbackY: 0,
    hitstunSeconds: 0.3,
    hitstopMs: 56,
    shakeTrauma: 0.34,
    hitbox: {
      forwardOffset: 94,
      verticalOffset: 78,
      width: 114,
      height: 110,
      depthTolerance: 42,
    },
  });

  moves.registerMove({
    id: 'greaser_haymaker',
    label: 'Reckless Haymaker',
    animationClipId: 'greaser_haymaker',
    isHeavy: true,
    startup: 0.26,
    active: 0.16,
    recovery: 0.41,
    damage: 24,
    knockbackX: 310,
    knockbackY: 115,
    knocksDown: true,
    hitstunSeconds: 0.34,
    hitstopMs: 68,
    shakeTrauma: 0.44,
    hitbox: {
      forwardOffset: 98,
      verticalOffset: 74,
      width: 122,
      height: 116,
      depthTolerance: 44,
    },
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.theGirl,
    label: 'The Girl',
    maxHp: GIRL_BALANCE_CONFIG.stats.maxHp,
    moveSpeedX: GIRL_BALANCE_CONFIG.stats.walkSpeedX,
    moveSpeedZ: GIRL_BALANCE_CONFIG.stats.moveSpeedZ,
    dimensions: {
      width: 88,
      height: 238,
      depth: 40,
    },
    artworkAssetId: ENEMY_ASSET_IDS.girlSheet,
    animationSetId: 'enemy_the_girl',
    engageRangeX: GIRL_BALANCE_CONFIG.stats.meleeRangeX,
    engageRangeZ: GIRL_BALANCE_CONFIG.stats.meleeRangeZ,
    windupSeconds: 0.12,
    recoverySeconds: GIRL_BALANCE_CONFIG.stats.attackRecoverySeconds,
    movePool: ['girl_jab', 'girl_claw_scratch'],
    markerAccent: '#4a8ec2',
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.theJunkie,
    label: 'The Junkie',
    maxHp: JUNKIE_BALANCE_CONFIG.stats.maxHp,
    moveSpeedX: JUNKIE_BALANCE_CONFIG.stats.moveSpeedX,
    moveSpeedZ: JUNKIE_BALANCE_CONFIG.stats.moveSpeedZ,
    dimensions: {
      width: 92,
      height: 242,
      depth: 42,
    },
    artworkAssetId: ENEMY_ASSET_IDS.junkieSheetAMovement,
    animationSetId: 'enemy_the_junkie',
    engageRangeX: JUNKIE_BALANCE_CONFIG.stats.engageRangeX,
    engageRangeZ: JUNKIE_BALANCE_CONFIG.stats.engageRangeZ,
    windupSeconds: JUNKIE_BALANCE_CONFIG.stats.windupSeconds,
    recoverySeconds: JUNKIE_BALANCE_CONFIG.stats.recoverySeconds,
    movePool: ['junkie_desperate_lunge', 'junkie_wild_swing'],
    markerAccent: '#8e8c58',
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

  moves.registerMove({
    id: 'doorman_quick_punch',
    label: 'Quick Punch',
    animationClipId: 'doorman_quick_punch',
    isHeavy: false,
    startup: 0.11,
    active: 0.15,
    recovery: 0.16,
    damage: DOORMAN_BALANCE_CONFIG.stats.quickPunchDamage,
    knockbackX: 155,
    knockbackY: 0,
    hitstunSeconds: 0.24,
    hitstopMs: 42,
    shakeTrauma: 0.26,
    hitbox: {
      forwardOffset: 88,
      verticalOffset: 88,
      width: 108,
      height: 112,
      depthTolerance: 40,
    },
  });

  moves.registerMove({
    id: 'doorman_shoulder_shove',
    label: 'Shoulder Shove',
    animationClipId: 'doorman_shoulder_shove',
    isHeavy: true,
    startup: 0.2,
    active: 0.28,
    recovery: 0.3,
    damage: DOORMAN_BALANCE_CONFIG.stats.shoulderShoveDamage,
    knockbackX: 315,
    knockbackY: 120,
    knocksDown: true,
    hitstunSeconds: 0.34,
    hitstopMs: 68,
    shakeTrauma: 0.44,
    hitbox: {
      forwardOffset: 94,
      verticalOffset: 80,
      width: 124,
      height: 122,
      depthTolerance: 44,
    },
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.theGreaser,
    label: 'The Greaser',
    maxHp: 110,
    moveSpeedX: 220,
    moveSpeedZ: 145,
    dimensions: {
      width: 104,
      height: 250,
      depth: 46,
    },
    artworkAssetId: ENEMY_ASSET_IDS.greaserLocomotion,
    animationSetId: 'enemy_the_greaser',
    engageRangeX: 136,
    engageRangeZ: 38,
    windupSeconds: 0.28,
    recoverySeconds: 0.42,
    movePool: ['greaser_jab', 'greaser_cross'],
    markerAccent: '#b83232',
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.theDoorman,
    label: 'Velvet Doorman',
    maxHp: DOORMAN_BALANCE_CONFIG.stats.maxHp,
    moveSpeedX: DOORMAN_BALANCE_CONFIG.stats.moveSpeedX,
    moveSpeedZ: DOORMAN_BALANCE_CONFIG.stats.moveSpeedZ,
    dimensions: {
      width: 112,
      height: 266,
      depth: 48,
    },
    artworkAssetId: ENEMY_ASSET_IDS.doormanSheet,
    animationSetId: 'enemy_the_doorman',
    engageRangeX: DOORMAN_BALANCE_CONFIG.stats.engageRangeX,
    engageRangeZ: DOORMAN_BALANCE_CONFIG.stats.engageRangeZ,
    windupSeconds: DOORMAN_BALANCE_CONFIG.stats.windupSeconds,
    recoverySeconds: DOORMAN_BALANCE_CONFIG.stats.recoverySeconds,
    movePool: ['doorman_quick_punch', 'doorman_shoulder_shove'],
    markerAccent: '#d4a348',
  });
}
