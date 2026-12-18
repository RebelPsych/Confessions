import { AssetRegistry } from '../core/AssetRegistry';
import { AnimationRegistry } from '../systems/animation/AnimationRegistry';
import { AnimationSet } from '../systems/animation/AnimationTypes';
import { MoveRegistry } from '../systems/combat/MoveRegistry';
import { EnemyRegistry } from '../systems/enemies/EnemyRegistry';

export const ENEMY_ASSET_IDS = {
  girlSheet: 'enemy_girl_sheet',
  girlCombatSheet: 'enemy_girl_combat_sheet',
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
  barberLocomotion: 'enemy_barber_locomotion_sheet',
  barberCombat: 'enemy_barber_combat_sheet',
  maskedPunkSheet: 'enemy_masked_punk_sheet',
  hunterBradleySheet: 'enemy_hunter_bradley_sheet',
  hunterManningSheet: 'enemy_hunter_manning_sheet',
} as const;

export const ENEMY_ARCHETYPE_IDS = {
  theGirl: 'the_girl',
  theJunkie: 'the_junkie',
  knifePunk: 'knife_punk',
  theGreaser: 'the_greaser',
  theDoorman: 'the_doorman',
  theBarber: 'the_barber',
  maskedPunk: 'masked_punk',
  hunterBradley: 'hunter_bradley',
  hunterManning: 'hunter_manning',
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
    lungeDamage: 6,
    wildSwingDamage: 8,
    windupSeconds: 0.34,
    recoverySeconds: 0.96,
    missRecoverySeconds: 1.08,
    staggerDurationSeconds: 0.45,
    getUpDurationSeconds: 0.65,
    desperationHpThreshold: 0.3,
    desperationSpeedMult: 1.18,
    desperationWindupMult: 0.8,
    desperationRecoveryMult: 0.88,
    normalRetreatChance: 0.36,
    desperationRetreatChance: 0.14,
  },
} as const;

/**
 * GIRL_ENEMY (Punk Brawler Archetype) — Agile Tactical Rushdown / Close-Range Brawler.
 */
export const GIRL_BALANCE_CONFIG = {
  enemyId: 'GIRL_ENEMY',
  stats: {
    maxHp: 52,
    walkSpeedX: 118,
    sprintSpeedX: 255,
    moveSpeedZ: 148,
    jabDamage: 4,
    clawDamage: 6,
    patrolRadius: 150,
    aggroRange: 350,
    faceLockRange: 120,
    meleeRangeX: 64,
    meleeRangeZ: 34,
    tauntTriggerChance: 0.32,
    tauntDurationSeconds: 0.65,
    feintChance: 0.28,
    feintDurationSeconds: 0.34,
    dashMinSeconds: 0.4,
    dashMaxSeconds: 0.68,
    microPauseSeconds: 0.24,
    attackRecoverySeconds: 1.05,
    damageStaggerSeconds: 0.34,
    retreatDistancePx: 95,
    retreatSpeedX: 250,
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
    moveSpeedX: 158,
    moveSpeedZ: 120,
    engageRangeX: 118,
    engageRangeZ: 38,
    shoveMinX: 118,
    shoveMaxX: 255,
    shoveBurstSpeedX: 330,
    quickPunchDamage: 7,
    shoulderShoveDamage: 11,
    windupSeconds: 0.36,
    shoveWindupSeconds: 0.48,
    recoverySeconds: 1.05,
  },
} as const;

/**
 * THE BARBER ("THE CUTTHROAT STYLIST") — Streets Section Mini-Boss.
 */
export const BARBER_BALANCE_CONFIG = {
  enemyId: 'MINI_BOSS_BARBER',
  stats: {
    maxHp: 215,
    moveSpeedX: 196,
    moveSpeedZ: 142,
    engageRangeX: 126,
    engageRangeZ: 40,
    razorDashMinX: 130,
    razorDashMaxX: 295,
    razorDashSpeedX: 405,
    scissorDamage: 7,
    razorDashDamage: 12,
    towelBlastDamage: 8,
    highKickDamage: 10,
    windupSeconds: 0.34,
    dashWindupSeconds: 0.46,
    recoverySeconds: 0.94,
  },
} as const;

/**
 * Native generated pose scaling to match Richard's ~250px arcade hero height:
 * - The Girl (Greaser-tier ultra-HD): ~240px tall (635px loco sheet & 345px combat/defeat sheet)
 * - The Barber (Streets Mini-Boss): ~254px tall (638px loco sheet & 322px combat/defeat sheet)
 * - The Junkie (ENEMY_JUNKIE_01): ~242px tall across 3-row Sheets A/B (~232px) & 2-row Sheets C/D (~345px)
 * - Knife Punk: ~248px tall
 * - The Greaser: ~248px tall
 * - Velvet Room Doorman: ~266px tall imposing suited bouncer (~300px standing pose in 2752x1536 sheet)
 */
const GIRL_LOCO_RENDER_SCALE = 240 / 635;
const GIRL_COMBAT_RENDER_SCALE = 240 / 345;
const BARBER_LOCO_RENDER_SCALE = 254 / 636;
const BARBER_COMBAT_RENDER_SCALE = 254 / 318;
const JUNKIE_3ROW_RENDER_SCALE = 242 / 232;
const JUNKIE_2ROW_RENDER_SCALE = 242 / 345;
const KNIFE_PUNK_RENDER_SCALE = 248 / 648;
const GREASER_RENDER_SCALE = 248 / 620;
const DOORMAN_RENDER_SCALE = 266 / 300;
const MASKED_PUNK_RENDER_SCALE = 246 / 230;
const HUNTER_BRADLEY_RENDER_SCALE = 256 / 264;
const HUNTER_MANNING_RENDER_SCALE = 262 / 264;

/**
 * GIRL_ENEMY Ultra-HD Greaser-tier sprite sheets:
 * - girl_hd_loco_clean.png (4x1): 0 = Fierce 3/4 Boxing Guard, 1 = Walk Stride A, 2 = Walk Stride B, 3 = Sprint Rush
 * - girl_hd_combat_clean.png (4x2):
 *     Row 0: 0 = Quick Straight Jab, 1 = Fierce Downward Claw Slash, 2 = Defensive Guard/Feint, 3 = Cocky Smirk Taunt
 *     Row 1: 4 = Hit Stagger Recoil, 5 = Airborne Knockback, 6 = Ground Impact, 7 = Defeated Flat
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
          { frameIndex: 0, duration: 0.3, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 0, duration: 0.28, squashStretch: { x: 1.015, y: 0.985 } },
          { frameIndex: 0, duration: 0.3, squashStretch: { x: 1, y: 1 } },
        ],
      },
      taunt: {
        id: 'taunt',
        assetId: ENEMY_ASSET_IDS.girlCombatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 2, duration: 0.1, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 3, duration: 0.3, squashStretch: { x: 1.02, y: 0.98 } },
          { frameIndex: 2, duration: 0.1, squashStretch: { x: 1, y: 1 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: true,
        frames: [
          { frameIndex: 1, duration: 0.14, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.14, squashStretch: { x: 1.01, y: 0.99 } },
          { frameIndex: 1, duration: 0.14, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.14, squashStretch: { x: 0.99, y: 1.01 } },
        ],
      },
      run: {
        id: 'run',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: true,
        frames: [
          { frameIndex: 3, duration: 0.095, squashStretch: { x: 1.04, y: 0.97 }, events: ['footstep'] },
          { frameIndex: 1, duration: 0.085, squashStretch: { x: 1.02, y: 0.99 } },
          { frameIndex: 3, duration: 0.095, squashStretch: { x: 1.04, y: 0.97 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.085, squashStretch: { x: 1.02, y: 0.99 } },
        ],
      },
      feint: {
        id: 'feint',
        assetId: ENEMY_ASSET_IDS.girlCombatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 2, duration: 0.12, squashStretch: { x: 0.96, y: 1.04 } },
          { frameIndex: 2, duration: 0.12, squashStretch: { x: 1.03, y: 0.97 } },
        ],
      },
      retreat: {
        id: 'retreat',
        assetId: ENEMY_ASSET_IDS.girlSheet,
        loop: true,
        frames: [
          { frameIndex: 2, duration: 0.1, squashStretch: { x: 0.98, y: 1.02 }, events: ['footstep'] },
          { frameIndex: 1, duration: 0.1, squashStretch: { x: 1.01, y: 0.99 } },
        ],
      },
      girl_jab: {
        id: 'girl_jab',
        assetId: ENEMY_ASSET_IDS.girlCombatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 2, duration: 0.075, squashStretch: { x: 0.97, y: 1.03 } },
          {
            frameIndex: 0,
            duration: 0.11,
            squashStretch: { x: 1.06, y: 0.96 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 2, duration: 0.085, squashStretch: { x: 1, y: 1 } },
        ],
      },
      girl_claw_scratch: {
        id: 'girl_claw_scratch',
        assetId: ENEMY_ASSET_IDS.girlCombatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 2, duration: 0.11, squashStretch: { x: 0.96, y: 1.04 } },
          {
            frameIndex: 1,
            duration: 0.14,
            squashStretch: { x: 1.07, y: 0.95 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 2, duration: 0.13, squashStretch: { x: 1, y: 1 } },
        ],
      },
      recover: {
        id: 'recover',
        assetId: ENEMY_ASSET_IDS.girlCombatSheet,
        loop: true,
        frames: [
          { frameIndex: 2, duration: 0.28, squashStretch: { x: 0.99, y: 1.01 } },
          { frameIndex: 2, duration: 0.28, squashStretch: { x: 1.01, y: 0.99 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.girlCombatSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 4, duration: 0.17, squashStretch: { x: 0.94, y: 1.06 } },
          { frameIndex: 4, duration: 0.13, squashStretch: { x: 1.03, y: 0.97 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.girlCombatSheet,
        loop: false,
        frames: [
          { frameIndex: 5, duration: 0.15, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 6, duration: 0.22, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 7, duration: 0.62, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.girlCombatSheet,
        loop: false,
        frames: [
          { frameIndex: 4, duration: 0.09, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 5, duration: 0.14, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 6, duration: 0.16, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 7, duration: 1.7, squashStretch: { x: 1, y: 1 } },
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
 * THE BARBER ("THE CUTTHROAT STYLIST") Ultra-HD Mini-Boss animation set:
 * - barber_locomotion_clean.png (4x1): 0 = Haircut/Ready, 1 = Walk Stride A, 2 = Walk Stride B, 3 = Iconic Scissors+Comb Fighting Stance
 * - barber_combat_defeat_clean.png (4x2):
 *     Row 0: 0 = Scissor Thrust Slash, 1 = Straight-Razor Crimson Dash, 2 = Hot Towel & Talcum Blast, 3 = High Side Kick
 *     Row 1: 4 = Hit Stagger Recoil, 5 = Airborne Knockback, 6 = Ground Impact, 7 = Defeated Flat
 */
export function createBarberAnimationSet(): AnimationSet {
  return {
    id: 'enemy_the_barber',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.barberLocomotion,
        loop: true,
        frames: [
          { frameIndex: 3, duration: 0.34, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.32, squashStretch: { x: 1.015, y: 0.985 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.barberLocomotion,
        loop: true,
        frames: [
          { frameIndex: 1, duration: 0.13, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.13, squashStretch: { x: 1.01, y: 0.99 } },
          { frameIndex: 1, duration: 0.13, squashStretch: { x: 1, y: 1 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.13, squashStretch: { x: 0.99, y: 1.01 } },
        ],
      },
      barber_scissor_slash: {
        id: 'barber_scissor_slash',
        assetId: ENEMY_ASSET_IDS.barberCombat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.11, squashStretch: { x: 0.96, y: 1.04 } },
          {
            frameIndex: 0,
            duration: 0.16,
            squashStretch: { x: 1.07, y: 0.95 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 0, duration: 0.13, squashStretch: { x: 1, y: 1 } },
        ],
      },
      barber_razor_dash: {
        id: 'barber_razor_dash',
        assetId: ENEMY_ASSET_IDS.barberCombat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.14, squashStretch: { x: 0.94, y: 1.05 } },
          {
            frameIndex: 1,
            duration: 0.28,
            squashStretch: { x: 1.1, y: 0.93 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 1, duration: 0.22, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      barber_towel_blast: {
        id: 'barber_towel_blast',
        assetId: ENEMY_ASSET_IDS.barberCombat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 2, duration: 0.13, squashStretch: { x: 0.96, y: 1.04 } },
          {
            frameIndex: 2,
            duration: 0.18,
            squashStretch: { x: 1.07, y: 0.95 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 2, duration: 0.16, squashStretch: { x: 1, y: 1 } },
        ],
      },
      barber_high_kick: {
        id: 'barber_high_kick',
        assetId: ENEMY_ASSET_IDS.barberCombat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 3, duration: 0.12, squashStretch: { x: 0.96, y: 1.04 } },
          {
            frameIndex: 3,
            duration: 0.19,
            squashStretch: { x: 1.08, y: 0.94 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 3, duration: 0.16, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.barberCombat,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 4, duration: 0.15, squashStretch: { x: 0.94, y: 1.06 } },
          { frameIndex: 4, duration: 0.12, squashStretch: { x: 1.03, y: 0.97 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.barberCombat,
        loop: false,
        frames: [
          { frameIndex: 5, duration: 0.16, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 6, duration: 0.22, squashStretch: { x: 1.05, y: 0.95 } },
          { frameIndex: 7, duration: 0.52, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.barberCombat,
        loop: false,
        frames: [
          { frameIndex: 4, duration: 0.1, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 5, duration: 0.15, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 6, duration: 0.18, squashStretch: { x: 1.04, y: 0.96 } },
          { frameIndex: 7, duration: 2.0, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

export function createMaskedPunkAnimationSet(): AnimationSet {
  return {
    id: 'enemy_masked_punk',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.maskedPunkSheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.22, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.22, squashStretch: { x: 1.01, y: 0.99 } },
          { frameIndex: 2, duration: 0.22, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 3, duration: 0.22, squashStretch: { x: 0.99, y: 1.01 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.maskedPunkSheet,
        loop: true,
        frames: [
          { frameIndex: 4, duration: 0.12, squashStretch: { x: 1.02, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 5, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 6, duration: 0.12, squashStretch: { x: 1.02, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 7, duration: 0.12, squashStretch: { x: 1, y: 1 } },
        ],
      },
      masked_slash: {
        id: 'masked_slash',
        assetId: ENEMY_ASSET_IDS.maskedPunkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 8, duration: 0.1, squashStretch: { x: 0.97, y: 1.03 } },
          {
            frameIndex: 9,
            duration: 0.11,
            squashStretch: { x: 1.06, y: 0.96 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 11, duration: 0.12, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      masked_lunge: {
        id: 'masked_lunge',
        assetId: ENEMY_ASSET_IDS.maskedPunkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 8, duration: 0.13, squashStretch: { x: 0.95, y: 1.04 } },
          {
            frameIndex: 10,
            duration: 0.16,
            squashStretch: { x: 1.09, y: 0.94 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 11, duration: 0.14, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.maskedPunkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 16, duration: 0.12, squashStretch: { x: 0.95, y: 1.05 } },
          { frameIndex: 17, duration: 0.12, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.maskedPunkSheet,
        loop: false,
        frames: [
          { frameIndex: 18, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 19, duration: 0.14, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 20, duration: 0.56, squashStretch: { x: 1.04, y: 0.96 } },
        ],
      },
      get_up: {
        id: 'get_up',
        assetId: ENEMY_ASSET_IDS.maskedPunkSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 21, duration: 0.12, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 22, duration: 0.12, squashStretch: { x: 0.98, y: 1.02 } },
          { frameIndex: 23, duration: 0.12, squashStretch: { x: 1, y: 1 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.maskedPunkSheet,
        loop: false,
        frames: [
          { frameIndex: 16, duration: 0.08, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 18, duration: 0.13, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 19, duration: 0.14, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 20, duration: 1.85, squashStretch: { x: 1, y: 1 } },
        ],
      },
    },
  };
}

export function createHunterBradleyAnimationSet(): AnimationSet {
  return {
    id: 'enemy_hunter_bradley',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.hunterBradleySheet,
        loop: true,
        frames: [
          { frameIndex: 1, duration: 0.34, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 1, duration: 0.34, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.hunterBradleySheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.15, squashStretch: { x: 1.02, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 1, duration: 0.15, squashStretch: { x: 0.99, y: 1.01 } },
          { frameIndex: 0, duration: 0.15, squashStretch: { x: 1.02, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 1, duration: 0.15, squashStretch: { x: 1, y: 1 } },
        ],
      },
      bradley_slash: {
        id: 'bradley_slash',
        assetId: ENEMY_ASSET_IDS.hunterBradleySheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 1, duration: 0.11, squashStretch: { x: 0.96, y: 1.04 } },
          {
            frameIndex: 2,
            duration: 0.16,
            squashStretch: { x: 1.08, y: 0.95 },
            events: ['attack_whoosh'],
          },
          { frameIndex: 1, duration: 0.12, squashStretch: { x: 1, y: 1 } },
        ],
      },
      bradley_lunge: {
        id: 'bradley_lunge',
        assetId: ENEMY_ASSET_IDS.hunterBradleySheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 1, duration: 0.14, squashStretch: { x: 0.94, y: 1.05 } },
          {
            frameIndex: 3,
            duration: 0.22,
            squashStretch: { x: 1.11, y: 0.93 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 2, duration: 0.14, squashStretch: { x: 1.02, y: 0.98 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.hunterBradleySheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.18, squashStretch: { x: 0.93, y: 1.07 } },
          { frameIndex: 0, duration: 0.1, squashStretch: { x: 1.03, y: 0.97 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.hunterBradleySheet,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.24, squashStretch: { x: 0.92, y: 1.08 } },
          { frameIndex: 0, duration: 0.56, squashStretch: { x: 1.12, y: 0.84 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.hunterBradleySheet,
        loop: false,
        frames: [
          { frameIndex: 0, duration: 0.2, squashStretch: { x: 0.92, y: 1.06 } },
          { frameIndex: 0, duration: 1.9, squashStretch: { x: 1.18, y: 0.72 } },
        ],
      },
    },
  };
}

export function createHunterManningAnimationSet(): AnimationSet {
  return {
    id: 'enemy_hunter_manning',
    clips: {
      idle: {
        id: 'idle',
        assetId: ENEMY_ASSET_IDS.hunterManningSheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.36, squashStretch: { x: 1, y: 1 } },
          { frameIndex: 0, duration: 0.36, squashStretch: { x: 1.015, y: 0.985 } },
        ],
      },
      walk: {
        id: 'walk',
        assetId: ENEMY_ASSET_IDS.hunterManningSheet,
        loop: true,
        frames: [
          { frameIndex: 0, duration: 0.16, squashStretch: { x: 1.02, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 2, duration: 0.16, squashStretch: { x: 0.99, y: 1.01 } },
          { frameIndex: 0, duration: 0.16, squashStretch: { x: 1.02, y: 0.98 }, events: ['footstep'] },
          { frameIndex: 0, duration: 0.16, squashStretch: { x: 1, y: 1 } },
        ],
      },
      manning_shotgun: {
        id: 'manning_shotgun',
        assetId: ENEMY_ASSET_IDS.hunterManningSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 2, duration: 0.2, squashStretch: { x: 0.96, y: 1.04 } },
          {
            frameIndex: 1,
            duration: 0.18,
            squashStretch: { x: 1.09, y: 0.94 },
            events: ['pistol_shot'],
          },
          { frameIndex: 2, duration: 0.24, squashStretch: { x: 1, y: 1 } },
        ],
      },
      manning_buttstroke: {
        id: 'manning_buttstroke',
        assetId: ENEMY_ASSET_IDS.hunterManningSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 0, duration: 0.13, squashStretch: { x: 0.96, y: 1.03 } },
          {
            frameIndex: 1,
            duration: 0.16,
            squashStretch: { x: 1.07, y: 0.95 },
            events: ['attack_heavy_whoosh'],
          },
          { frameIndex: 0, duration: 0.14, squashStretch: { x: 1, y: 1 } },
        ],
      },
      hurt: {
        id: 'hurt',
        assetId: ENEMY_ASSET_IDS.hunterManningSheet,
        loop: false,
        nextClipId: 'idle',
        frames: [
          { frameIndex: 3, duration: 0.2, squashStretch: { x: 0.94, y: 1.06 } },
          { frameIndex: 3, duration: 0.1, squashStretch: { x: 1.03, y: 0.97 } },
        ],
      },
      knockdown: {
        id: 'knockdown',
        assetId: ENEMY_ASSET_IDS.hunterManningSheet,
        loop: false,
        frames: [
          { frameIndex: 3, duration: 0.24, squashStretch: { x: 0.94, y: 1.06 } },
          { frameIndex: 3, duration: 0.56, squashStretch: { x: 1.12, y: 0.84 } },
        ],
      },
      death: {
        id: 'death',
        assetId: ENEMY_ASSET_IDS.hunterManningSheet,
        loop: false,
        frames: [
          { frameIndex: 3, duration: 0.22, squashStretch: { x: 0.94, y: 1.06 } },
          { frameIndex: 3, duration: 1.9, squashStretch: { x: 1.18, y: 0.72 } },
        ],
      },
    },
  };
}

/**
 * Registers The Girl, The Junkie, Knife Punk, The Greaser, Velvet Room Doorman, Mini-Boss Barber,
 * Masked Punk, and Special Hunters Bradley & Manning into the modular registries.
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
  animations.registerSet(createBarberAnimationSet());
  animations.registerSet(createMaskedPunkAnimationSet());
  animations.registerSet(createHunterBradleyAnimationSet());
  animations.registerSet(createHunterManningAnimationSet());

  void assets.registerBatch([
    {
      id: ENEMY_ASSET_IDS.girlSheet,
      src: '/assets/aistudio/girl_hd_loco_clean.png',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GIRL_LOCO_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        frameDetection: 'grid',
        gridCols: 4,
        gridRows: 1,
      },
    },
    {
      id: ENEMY_ASSET_IDS.girlCombatSheet,
      src: '/assets/aistudio/girl_hd_combat_clean.png',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: GIRL_COMBAT_RENDER_SCALE,
      spriteSheet: {
        frameCount: 8,
        frameDetection: 'grid',
        gridCols: 4,
        gridRows: 2,
      },
    },
    {
      id: ENEMY_ASSET_IDS.barberLocomotion,
      src: '/assets/aistudio/barber_locomotion_clean.png',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: BARBER_LOCO_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        frameDetection: 'grid',
        gridCols: 4,
        gridRows: 1,
      },
    },
    {
      id: ENEMY_ASSET_IDS.barberCombat,
      src: '/assets/aistudio/barber_combat_defeat_clean.png',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: BARBER_COMBAT_RENDER_SCALE,
      spriteSheet: {
        frameCount: 8,
        frameDetection: 'grid',
        gridCols: 4,
        gridRows: 2,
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
    {
      id: ENEMY_ASSET_IDS.maskedPunkSheet,
      src: '/assets/aistudio/masked_punk_clean.png',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: MASKED_PUNK_RENDER_SCALE,
      spriteSheet: {
        frameCount: 24,
        frameDetection: 'grid',
        gridCols: 8,
        gridRows: 3,
      },
    },
    {
      id: ENEMY_ASSET_IDS.hunterBradleySheet,
      src: '/assets/aistudio/bradley_hunter_clean.png',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: HUNTER_BRADLEY_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        frameDetection: 'grid',
        gridCols: 4,
        gridRows: 1,
      },
    },
    {
      id: ENEMY_ASSET_IDS.hunterManningSheet,
      src: '/assets/aistudio/manning_hunter_clean.png',
      category: 'character',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: HUNTER_MANNING_RENDER_SCALE,
      spriteSheet: {
        frameCount: 4,
        frameDetection: 'grid',
        gridCols: 4,
        gridRows: 1,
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
    startup: 0.18,
    active: 0.14,
    recovery: 0.2,
    damage: 9,
    knockbackX: 195,
    knockbackY: 0,
    hitstunSeconds: 0.24,
    hitstopMs: 48,
    shakeTrauma: 0.28,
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
    startup: 0.14,
    active: 0.1,
    recovery: 0.18,
    damage: 5,
    knockbackX: 105,
    knockbackY: 0,
    hitstunSeconds: 0.2,
    hitstopMs: 32,
    shakeTrauma: 0.18,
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
    startup: 0.15,
    active: 0.12,
    recovery: 0.2,
    damage: 7,
    knockbackX: 155,
    knockbackY: 0,
    hitstunSeconds: 0.22,
    hitstopMs: 42,
    shakeTrauma: 0.24,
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
    startup: 0.18,
    active: 0.12,
    recovery: 0.28,
    damage: 9,
    knockbackX: 220,
    knockbackY: 0,
    hitstunSeconds: 0.26,
    hitstopMs: 50,
    shakeTrauma: 0.3,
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
    startup: 0.3,
    active: 0.15,
    recovery: 0.48,
    damage: 12,
    knockbackX: 280,
    knockbackY: 110,
    knocksDown: true,
    hitstunSeconds: 0.3,
    hitstopMs: 60,
    shakeTrauma: 0.38,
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
    windupSeconds: 0.26,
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
    windupSeconds: 0.4,
    recoverySeconds: 1.05,
    movePool: ['knife_punk_slash'],
    markerAccent: '#d94c4c',
  });

  moves.registerMove({
    id: 'doorman_quick_punch',
    label: 'Quick Punch',
    animationClipId: 'doorman_quick_punch',
    isHeavy: false,
    startup: 0.14,
    active: 0.14,
    recovery: 0.22,
    damage: DOORMAN_BALANCE_CONFIG.stats.quickPunchDamage,
    knockbackX: 145,
    knockbackY: 0,
    hitstunSeconds: 0.22,
    hitstopMs: 40,
    shakeTrauma: 0.22,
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
    startup: 0.24,
    active: 0.26,
    recovery: 0.36,
    damage: DOORMAN_BALANCE_CONFIG.stats.shoulderShoveDamage,
    knockbackX: 280,
    knockbackY: 110,
    knocksDown: true,
    hitstunSeconds: 0.3,
    hitstopMs: 60,
    shakeTrauma: 0.36,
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
    moveSpeedX: 210,
    moveSpeedZ: 140,
    dimensions: {
      width: 104,
      height: 250,
      depth: 46,
    },
    artworkAssetId: ENEMY_ASSET_IDS.greaserLocomotion,
    animationSetId: 'enemy_the_greaser',
    engageRangeX: 136,
    engageRangeZ: 38,
    windupSeconds: 0.38,
    recoverySeconds: 0.95,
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

  moves.registerMove({
    id: 'barber_scissor_slash',
    label: 'Scissor Slash',
    animationClipId: 'barber_scissor_slash',
    isHeavy: false,
    startup: 0.11,
    active: 0.16,
    recovery: 0.13,
    damage: BARBER_BALANCE_CONFIG.stats.scissorDamage,
    knockbackX: 165,
    knockbackY: 0,
    hitstunSeconds: 0.28,
    hitstopMs: 44,
    shakeTrauma: 0.28,
    hitbox: {
      forwardOffset: 94,
      verticalOffset: 88,
      width: 114,
      height: 108,
      depthTolerance: 42,
    },
  });

  moves.registerMove({
    id: 'barber_razor_dash',
    label: 'Cutthroat Razor Dash',
    animationClipId: 'barber_razor_dash',
    isHeavy: true,
    startup: 0.15,
    active: 0.28,
    recovery: 0.22,
    damage: BARBER_BALANCE_CONFIG.stats.razorDashDamage,
    knockbackX: 295,
    knockbackY: 105,
    knocksDown: true,
    hitstunSeconds: 0.36,
    hitstopMs: 68,
    shakeTrauma: 0.45,
    hitbox: {
      forwardOffset: 102,
      verticalOffset: 76,
      width: 132,
      height: 116,
      depthTolerance: 44,
    },
  });

  moves.registerMove({
    id: 'barber_towel_blast',
    label: 'Hot Towel & Talcum',
    animationClipId: 'barber_towel_blast',
    isHeavy: false,
    startup: 0.13,
    active: 0.18,
    recovery: 0.16,
    damage: BARBER_BALANCE_CONFIG.stats.towelBlastDamage,
    knockbackX: 205,
    knockbackY: 0,
    hitstunSeconds: 0.32,
    hitstopMs: 50,
    shakeTrauma: 0.32,
    hitbox: {
      forwardOffset: 104,
      verticalOffset: 84,
      width: 128,
      height: 112,
      depthTolerance: 44,
    },
  });

  moves.registerMove({
    id: 'barber_high_kick',
    label: 'Stylist Side Kick',
    animationClipId: 'barber_high_kick',
    isHeavy: true,
    startup: 0.12,
    active: 0.19,
    recovery: 0.16,
    damage: BARBER_BALANCE_CONFIG.stats.highKickDamage,
    knockbackX: 280,
    knockbackY: 95,
    knocksDown: true,
    hitstunSeconds: 0.34,
    hitstopMs: 60,
    shakeTrauma: 0.4,
    hitbox: {
      forwardOffset: 98,
      verticalOffset: 88,
      width: 118,
      height: 114,
      depthTolerance: 42,
    },
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.theBarber,
    label: 'BARBER · Cutthroat Stylist',
    maxHp: BARBER_BALANCE_CONFIG.stats.maxHp,
    moveSpeedX: BARBER_BALANCE_CONFIG.stats.moveSpeedX,
    moveSpeedZ: BARBER_BALANCE_CONFIG.stats.moveSpeedZ,
    dimensions: {
      width: 108,
      height: 254,
      depth: 46,
    },
    artworkAssetId: ENEMY_ASSET_IDS.barberLocomotion,
    animationSetId: 'enemy_the_barber',
    engageRangeX: BARBER_BALANCE_CONFIG.stats.engageRangeX,
    engageRangeZ: BARBER_BALANCE_CONFIG.stats.engageRangeZ,
    windupSeconds: BARBER_BALANCE_CONFIG.stats.windupSeconds,
    recoverySeconds: BARBER_BALANCE_CONFIG.stats.recoverySeconds,
    movePool: [
      'barber_scissor_slash',
      'barber_razor_dash',
      'barber_towel_blast',
      'barber_high_kick',
    ],
    markerAccent: '#dc2626',
  });

  // --- MASKED PUNK (Gridlock Street Crew) ---
  moves.registerMove({
    id: 'masked_slash',
    label: 'Masked Knife Slash',
    animationClipId: 'masked_slash',
    isHeavy: false,
    startup: 0.1,
    active: 0.12,
    recovery: 0.12,
    damage: 7,
    knockbackX: 135,
    knockbackY: 0,
    hitstunSeconds: 0.24,
    hitstopMs: 38,
    shakeTrauma: 0.24,
    hitbox: {
      forwardOffset: 74,
      verticalOffset: 84,
      width: 96,
      height: 102,
      depthTolerance: 38,
    },
  });

  moves.registerMove({
    id: 'masked_lunge',
    label: 'Masked Knife Lunge',
    animationClipId: 'masked_lunge',
    isHeavy: true,
    startup: 0.14,
    active: 0.16,
    recovery: 0.16,
    damage: 10,
    knockbackX: 210,
    knockbackY: 0,
    hitstunSeconds: 0.3,
    hitstopMs: 48,
    shakeTrauma: 0.32,
    hitbox: {
      forwardOffset: 92,
      verticalOffset: 88,
      width: 118,
      height: 104,
      depthTolerance: 40,
    },
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.maskedPunk,
    label: 'Masked Punk',
    maxHp: 88,
    moveSpeedX: 224,
    moveSpeedZ: 146,
    dimensions: {
      width: 102,
      height: 246,
      depth: 44,
    },
    artworkAssetId: ENEMY_ASSET_IDS.maskedPunkSheet,
    animationSetId: 'enemy_masked_punk',
    engageRangeX: 124,
    engageRangeZ: 38,
    windupSeconds: 0.36,
    recoverySeconds: 0.94,
    movePool: ['masked_slash', 'masked_lunge'],
    markerAccent: '#ff1e56',
  });

  // --- SPECIAL HUNTER: BRADLEY (KNIFE HUNTER) ---
  moves.registerMove({
    id: 'bradley_slash',
    label: 'Hunting Knife Slash',
    animationClipId: 'bradley_slash',
    isHeavy: false,
    startup: 0.11,
    active: 0.16,
    recovery: 0.14,
    damage: 9,
    knockbackX: 165,
    knockbackY: 0,
    hitstunSeconds: 0.28,
    hitstopMs: 44,
    shakeTrauma: 0.3,
    hitbox: {
      forwardOffset: 88,
      verticalOffset: 86,
      width: 112,
      height: 108,
      depthTolerance: 40,
    },
  });

  moves.registerMove({
    id: 'bradley_lunge',
    label: 'Hunter Lunge Stab',
    animationClipId: 'bradley_lunge',
    isHeavy: true,
    startup: 0.15,
    active: 0.22,
    recovery: 0.18,
    damage: 13,
    knockbackX: 265,
    knockbackY: 90,
    knocksDown: true,
    hitstunSeconds: 0.34,
    hitstopMs: 58,
    shakeTrauma: 0.42,
    hitbox: {
      forwardOffset: 106,
      verticalOffset: 82,
      width: 134,
      height: 110,
      depthTolerance: 42,
    },
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.hunterBradley,
    label: 'BRADLEY · Knife Hunter',
    maxHp: 175,
    moveSpeedX: 228,
    moveSpeedZ: 152,
    dimensions: {
      width: 108,
      height: 256,
      depth: 46,
    },
    artworkAssetId: ENEMY_ASSET_IDS.hunterBradleySheet,
    animationSetId: 'enemy_hunter_bradley',
    engageRangeX: 134,
    engageRangeZ: 40,
    windupSeconds: 0.36,
    recoverySeconds: 0.92,
    movePool: ['bradley_slash', 'bradley_lunge'],
    markerAccent: '#f97316',
  });

  // --- SPECIAL HUNTER: MANNING (SHOTGUN HUNTER) ---
  moves.registerMove({
    id: 'manning_shotgun',
    label: 'Crouched Buckshot',
    animationClipId: 'manning_shotgun',
    isHeavy: true,
    startup: 0.24,
    active: 0.16,
    recovery: 0.32,
    damage: 14,
    knockbackX: 300,
    knockbackY: 110,
    knocksDown: true,
    hitstunSeconds: 0.36,
    hitstopMs: 62,
    shakeTrauma: 0.48,
    hitbox: {
      forwardOffset: 178,
      verticalOffset: 76,
      width: 310,
      height: 116,
      depthTolerance: 44,
    },
  });

  moves.registerMove({
    id: 'manning_buttstroke',
    label: 'Shotgun Butt-Stroke',
    animationClipId: 'manning_buttstroke',
    isHeavy: false,
    startup: 0.13,
    active: 0.16,
    recovery: 0.16,
    damage: 9,
    knockbackX: 215,
    knockbackY: 0,
    hitstunSeconds: 0.28,
    hitstopMs: 46,
    shakeTrauma: 0.3,
    hitbox: {
      forwardOffset: 86,
      verticalOffset: 86,
      width: 110,
      height: 108,
      depthTolerance: 40,
    },
  });

  enemies.registerArchetype({
    id: ENEMY_ARCHETYPE_IDS.hunterManning,
    label: 'MANNING · Shotgun Hunter',
    maxHp: 195,
    moveSpeedX: 172,
    moveSpeedZ: 126,
    dimensions: {
      width: 114,
      height: 262,
      depth: 48,
    },
    artworkAssetId: ENEMY_ASSET_IDS.hunterManningSheet,
    animationSetId: 'enemy_hunter_manning',
    engageRangeX: 285,
    engageRangeZ: 42,
    windupSeconds: 0.44,
    recoverySeconds: 1.12,
    movePool: ['manning_shotgun', 'manning_buttstroke'],
    markerAccent: '#65a30d',
  });
}
