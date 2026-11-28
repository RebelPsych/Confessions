import { STAGE_ASSET_IDS } from '../../characters/stageAssets';
import { FacingDirection } from '../../core/types';
import { LevelDefinition } from './LevelTypes';

/**
 * Extensible LevelRegistry holding stage configurations:
 * 1. `confessions_alley`: Main continuous stage opening outside Confessions,
 *    scrolling right across the Back Alley past the fenced Basketball Court
 *    (with an enterable torn break in the chain-link fence), then descending
 *    down and to the right into the neon-lit lower downtown street finale.
 * 2. `basketball_court_minigame`: Standalone street basketball court mini-game
 *    entered through the break in the chain-link fence, featuring full court
 *    basketball mechanics, 4 court punks, and the Knife Punk ball-puncture ambush.
 */
export class LevelRegistry {
  private levels = new Map<string, LevelDefinition>();

  constructor() {
    this.registerLevel(createConfessionsAlleyStage());
    this.registerLevel(createBasketballCourtMiniGame());
  }

  registerLevel(level: LevelDefinition): void {
    this.levels.set(level.id, level);
  }

  getLevel(id: string): LevelDefinition | undefined {
    return this.levels.get(id);
  }

  getDefaultLevel(): LevelDefinition {
    return this.levels.get('confessions_alley') ?? Array.from(this.levels.values())[0];
  }

  listLevelIds(): string[] {
    return Array.from(this.levels.keys());
  }
}

function createConfessionsAlleyStage(): LevelDefinition {
  return {
    id: 'confessions_alley',
    title: 'Confessions Alley',
    subtitle: 'Outside Confessions, Fenced Court & Lower Street Descent',
    worldWidth: 6400,
    worldHeight: 980,
    /** Fallback Z bounds; exact back-wall & downhill contour is defined by floorProfile */
    floorZMin: 458,
    floorZMax: 702,
    /**
     * Pixel-calibrated walkable floor profile matching:
     * - Confessions doorway & courtyard (x=0..1280)
     * - Loading dock, Overpass & Cross-Street flat back alley (x=1280..4280)
     * - Chain-link fenced stretch with torn break opening upward into the court (x=4536..4714)
     * - Down-and-right downhill slope into the lower neon downtown street (x=5120..6400)
     */
    floorProfile: [
      { x: 0, zMin: 634, zMax: 702 },
      { x: 430, zMin: 626, zMax: 702 },
      { x: 545, zMin: 604, zMax: 702 },
      { x: 870, zMin: 604, zMax: 702 },
      { x: 940, zMin: 632, zMax: 702 },
      { x: 1280, zMin: 640, zMax: 702 },
      { x: 1610, zMin: 566, zMax: 702 },
      { x: 4280, zMin: 566, zMax: 702 },
      { x: 4415, zMin: 540, zMax: 702 },
      { x: 4532, zMin: 526, zMax: 702 },
      { x: 4536, zMin: 458, zMax: 702 },
      { x: 4714, zMin: 458, zMax: 702 },
      { x: 4718, zMin: 528, zMax: 702 },
      { x: 5120, zMin: 528, zMax: 720 },
      { x: 5240, zMin: 576, zMax: 745 },
      { x: 5450, zMin: 635, zMax: 842 },
      { x: 5700, zMin: 748, zMax: 956 },
      { x: 5950, zMin: 788, zMax: 964 },
      { x: 6400, zMin: 812, zMax: 966 },
    ],
    obstacles: [
      {
        id: 'obs_left_trashcan',
        label: 'Trash Can',
        minX: 0,
        maxX: 74,
        minZ: 550,
        maxZ: 650,
      },
      {
        id: 'obs_confessions_steps',
        label: 'Club Entry Steps',
        minX: 130,
        maxX: 426,
        minZ: 550,
        maxZ: 638,
      },
      {
        id: 'obs_right_dumpster_trash',
        label: 'Dumpster & Trash Bags',
        minX: 895,
        maxX: 1284,
        minZ: 550,
        maxZ: 646,
      },
      {
        id: 'obs_corner_boxes',
        label: 'Alley Crates',
        minX: 1580,
        maxX: 1692,
        minZ: 545,
        maxZ: 576,
      },
      {
        id: 'obs_overpass_barrel',
        label: 'Rusted Barrel',
        minX: 2778,
        maxX: 2852,
        minZ: 540,
        maxZ: 574,
      },
      {
        id: 'obs_overpass_pallet',
        label: 'Wooden Pallet',
        minX: 2866,
        maxX: 2990,
        minZ: 540,
        maxZ: 574,
      },
      {
        id: 'obs_overpass_pillar',
        label: 'Steel Overpass Pier',
        minX: 3144,
        maxX: 3266,
        minZ: 540,
        maxZ: 586,
      },
    ],
    portals: [
      {
        id: 'portal_to_basketball_court',
        label: 'COURT',
        hintDirection: 'up',
        minX: 4520,
        maxX: 4730,
        minZ: 452,
        maxZ: 506,
        targetLevelId: 'basketball_court_minigame',
        targetSpawn: { x: 295, y: 0, z: 612 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    playerSpawn: {
      x: 245,
      y: 0,
      z: 668,
    },
    backgroundPanels: [
      {
        id: 'panel_confessions_club',
        assetId: STAGE_ASSET_IDS.confessionsExterior,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
      {
        id: 'panel_alley_loading_dock',
        assetId: STAGE_ASSET_IDS.alleyStretchOne,
        worldX: 1024,
        worldY: 0,
        width: 1280,
        height: 720,
      },
      {
        id: 'panel_alley_overpass',
        assetId: STAGE_ASSET_IDS.alleyStretchTwo,
        worldX: 2048,
        worldY: 0,
        width: 1280,
        height: 720,
      },
      {
        id: 'panel_alley_cross_street',
        assetId: STAGE_ASSET_IDS.alleyStretchThree,
        worldX: 3072,
        worldY: 0,
        width: 1280,
        height: 720,
      },
      {
        id: 'panel_alley_fence_descent',
        assetId: STAGE_ASSET_IDS.alleyFenceDescent,
        worldX: 4096,
        worldY: 0,
        width: 1280,
        height: 980,
      },
      {
        id: 'panel_alley_lower_street',
        assetId: STAGE_ASSET_IDS.alleyLowerStreet,
        worldX: 5120,
        worldY: 0,
        width: 1280,
        height: 980,
      },
    ],
    parallaxLayers: [],
    encounterZones: [
      {
        id: 'zone_loading_dock',
        label: 'Back Alley · Loading Dock',
        triggerX: 1460,
        cameraLockMinX: 1240,
        cameraLockMaxX: 2520,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_girl', x: 2340, z: 622, facing: -1 },
            { archetypeId: 'the_junkie', x: 2440, z: 678, facing: -1 },
          ],
        ],
      },
      {
        id: 'zone_underpass',
        label: 'Back Alley · Overpass',
        triggerX: 2560,
        cameraLockMinX: 2220,
        cameraLockMaxX: 3500,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_junkie', x: 3360, z: 618, facing: -1 },
            { archetypeId: 'the_girl', x: 2290, z: 652, facing: 1 },
            { archetypeId: 'the_girl', x: 3420, z: 678, facing: -1 },
          ],
        ],
      },
      {
        id: 'zone_cross_street',
        label: 'Back Alley · Cross-Street',
        triggerX: 3560,
        cameraLockMinX: 3072,
        cameraLockMaxX: 4352,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_girl', x: 4160, z: 614, facing: -1 },
            { archetypeId: 'the_junkie', x: 4240, z: 670, facing: -1 },
            { archetypeId: 'the_girl', x: 3150, z: 658, facing: 1 },
          ],
        ],
      },
      {
        id: 'zone_lower_street',
        label: 'Lower Alley · Neon Strip',
        triggerX: 5520,
        cameraLockMinX: 5120,
        cameraLockMaxX: 6400,
        cameraLockY: 260,
        waves: [
          [
            { archetypeId: 'the_girl', x: 6220, z: 845, facing: -1 },
            { archetypeId: 'the_junkie', x: 6290, z: 910, facing: -1 },
            { archetypeId: 'knife_punk', x: 5260, z: 745, facing: 1 },
          ],
        ],
      },
    ],
    stageExitX: 6260,
  };
}

function createBasketballCourtMiniGame(): LevelDefinition {
  return {
    id: 'basketball_court_minigame',
    title: 'Street Court Mini-Game',
    subtitle: 'Midnight Basketball Court · Shoot Hoops & Defend the Paint',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 506,
    floorZMax: 702,
    floorProfile: [
      { x: 0, zMin: 566, zMax: 702 },
      { x: 254, zMin: 566, zMax: 702 },
      { x: 262, zMin: 506, zMax: 702 },
      { x: 1062, zMin: 506, zMax: 702 },
      { x: 1280, zMin: 534, zMax: 702 },
    ],
    obstacles: [
      {
        id: 'obs_court_entry_wall_corner',
        label: 'Alley Brick Corner',
        minX: 200,
        maxX: 260,
        minZ: 492,
        maxZ: 570,
      },
      {
        id: 'obs_basketball_hoop_pole',
        label: 'Basketball Hoop Pole',
        minX: 1198,
        maxX: 1250,
        minZ: 496,
        maxZ: 572,
      },
    ],
    basketballCourt: {
      courtMinX: 260,
      courtMaxX: 1244,
      courtMinZ: 508,
      courtMaxZ: 700,
      ballSpawn: { x: 524, y: 0, z: 604 },
      hoopRimX: 1085,
      hoopRimScreenY: 212,
      hoopLaneZ: 564,
      hoopLaneTolerance: 34,
    },
    portals: [
      {
        id: 'portal_back_to_alley',
        label: 'ALLEY',
        hintDirection: 'left',
        minX: 0,
        maxX: 155,
        minZ: 560,
        maxZ: 702,
        targetLevelId: 'confessions_alley',
        targetSpawn: { x: 4625, y: 0, z: 582 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    playerSpawn: {
      x: 295,
      y: 0,
      z: 612,
    },
    backgroundPanels: [
      {
        id: 'panel_basketball_court_arena',
        assetId: STAGE_ASSET_IDS.alleyBasketballCourt,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [
      {
        id: 'zone_basketball_court',
        label: 'Street Court · Basketball Brawl',
        triggerX: 340,
        cameraLockMinX: 0,
        cameraLockMaxX: 1280,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_girl', x: 864, z: 548, facing: -1 },
            { archetypeId: 'the_junkie', x: 1024, z: 618, facing: -1 },
            { archetypeId: 'the_girl', x: 944, z: 674, facing: -1 },
            { archetypeId: 'the_junkie', x: 1114, z: 566, facing: -1 },
          ],
        ],
        midWaveAmbush: {
          defeatCount: 2,
          calloutText: 'KNIFE PUNK ENTERS!',
          audioCueId: 'knife_draw',
          spawns: [{ archetypeId: 'knife_punk', x: 1159, z: 626, facing: -1 }],
        },
      },
    ],
  };
}
