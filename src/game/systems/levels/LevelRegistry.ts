import { STAGE_ASSET_IDS } from '../../characters/stageAssets';
import { FacingDirection } from '../../core/types';
import { LevelDefinition } from './LevelTypes';

/**
 * Extensible LevelRegistry holding stage configurations:
 * 1. `confessions_alley`: One continuous seamlessly stitched graphic-novel stage
 *    opening outside Confessions (2.5D), scrolling through the Back Alley past the
 *    torn chain-link fence break into the Basketball Court mini-game, descending
 *    down-and-right into the lower neon strip, and transitioning into a signature
 *    flat 2D side-view showdown outside The Velvet Lounge entrance.
 * 2. `basketball_court_minigame`: Standalone street basketball court mini-game
 *    entered through the break in the chain-link fence.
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
    title: 'Confessions to Velvet Lounge',
    subtitle: 'Confessions Alley, Fenced Court & The Velvet Lounge',
    worldWidth: 7680,
    worldHeight: 980,
    floorZMin: 458,
    floorZMax: 702,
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
      { x: 5240, zMin: 576, zMax: 748 },
      { x: 5450, zMin: 635, zMax: 842 },
      { x: 5700, zMin: 748, zMax: 956 },
      { x: 5950, zMin: 788, zMax: 964 },
      { x: 6340, zMin: 816, zMax: 964 },
      { x: 6480, zMin: 868, zMax: 964 },
      { x: 7680, zMin: 868, zMax: 964 },
    ],
    /**
     * Signature 2.5D -> 2D scene switch as Richard steps onto the flat front sidewalk
     * outside The Velvet Lounge entrance.
     */
    perspectiveZones: [
      {
        minX: 6480,
        maxX: 7680,
        mode: '2d',
        laneZ: 904,
      },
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
      {
        id: 'obs_velvet_trashcan',
        label: 'Velvet Lounge Trash Can',
        minX: 7548,
        maxX: 7680,
        minZ: 850,
        maxZ: 960,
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
    /**
     * Six seamless, non-overlapping opaque 1280px slices cut from the unified
     * color-harmonized master panorama (zero overdraw, zero visible seams).
     */
    backgroundPanels: [
      {
        id: 'panel_master_0',
        assetId: STAGE_ASSET_IDS.masterTile0,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
      {
        id: 'panel_master_1',
        assetId: STAGE_ASSET_IDS.masterTile1,
        worldX: 1280,
        worldY: 0,
        width: 1280,
        height: 720,
      },
      {
        id: 'panel_master_2',
        assetId: STAGE_ASSET_IDS.masterTile2,
        worldX: 2560,
        worldY: 0,
        width: 1280,
        height: 720,
      },
      {
        id: 'panel_master_3',
        assetId: STAGE_ASSET_IDS.masterTile3,
        worldX: 3840,
        worldY: 0,
        width: 1280,
        height: 980,
      },
      {
        id: 'panel_master_4',
        assetId: STAGE_ASSET_IDS.masterTile4,
        worldX: 5120,
        worldY: 0,
        width: 1280,
        height: 980,
      },
      {
        id: 'panel_master_5',
        assetId: STAGE_ASSET_IDS.masterTile5,
        worldX: 6400,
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
        triggerX: 2580,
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
        triggerX: 3580,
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
        label: 'Lower Alley · Neon Descent',
        triggerX: 5520,
        cameraLockMinX: 5120,
        cameraLockMaxX: 6400,
        cameraLockY: 260,
        waves: [
          [
            { archetypeId: 'the_girl', x: 6180, z: 845, facing: -1 },
            { archetypeId: 'the_junkie', x: 6280, z: 910, facing: -1 },
          ],
        ],
      },
      {
        id: 'zone_velvet_lounge',
        label: 'The Velvet Lounge · 2D Showdown',
        triggerX: 6840,
        cameraLockMinX: 6400,
        cameraLockMaxX: 7680,
        cameraLockY: 260,
        waves: [
          [
            { archetypeId: 'the_girl', x: 7440, z: 904, facing: -1 },
            { archetypeId: 'the_junkie', x: 6520, z: 904, facing: 1 },
            { archetypeId: 'knife_punk', x: 7510, z: 904, facing: -1 },
          ],
        ],
      },
    ],
    stageExitX: 7160,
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
