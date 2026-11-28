import { STAGE_ASSET_IDS } from '../../characters/stageAssets';
import { FacingDirection } from '../../core/types';
import { LevelDefinition, LevelSelectEntry } from './LevelTypes';

export const LEVEL_SELECT_ENTRIES: readonly LevelSelectEntry[] = [
  {
    id: 'select_confessions_alley',
    stageId: 'confessions_alley',
    name: 'Confessions Alley',
    subtitle: 'Outside Confessions',
    previewSrc: '/src/assets/images/stage_tile_0.jpg',
    spawnX: 486,
    spawnZ: 632,
  },
  {
    id: 'select_straight_street',
    stageId: 'confessions_alley',
    name: 'Lower Street',
    subtitle: 'Straight Street Ambush',
    previewSrc: '/src/assets/images/straight_street_section_1795861506589.jpg',
    spawnX: 5220,
    spawnZ: 650,
  },
  {
    id: 'select_basketball_court',
    stageId: 'basketball_court_minigame',
    name: 'Basketball Court',
    subtitle: 'Street Court Brawl',
    previewSrc: '/src/assets/images/basketball_court_arena.png',
    spawnX: 295,
    spawnZ: 612,
  },
  {
    id: 'select_velvet_exterior',
    stageId: 'confessions_alley',
    name: 'Velvet Lounge Doors',
    subtitle: '2D Neon Sidewalk',
    previewSrc: '/src/assets/images/stage_tile_5.jpg',
    spawnX: 6540,
    spawnZ: 644,
  },
  {
    id: 'select_velvet_entrance',
    stageId: 'velvet_grand_entrance',
    name: 'Grand Entrance',
    subtitle: 'Velvet Room · Screen 1',
    previewSrc: '/assets/aistudio/1795864352349_555d98e7.jpg',
    spawnX: 168,
    spawnZ: 618,
    cropBottomCaption: true,
  },
  {
    id: 'select_velvet_showroom',
    stageId: 'velvet_grand_showroom',
    name: 'Grand Showroom',
    subtitle: 'Velvet Room · Screen 2',
    previewSrc: '/assets/aistudio/1795864389001_c1e4a3db.jpg',
    spawnX: 168,
    spawnZ: 616,
    cropBottomCaption: true,
  },
];

/**
 * Extensible LevelRegistry holding stage configurations:
 * 1. `confessions_alley`: One continuous seamlessly stitched graphic-novel stage
 *    opening outside Confessions (2.5D), scrolling through the Back Alley past the
 *    torn chain-link fence break into the Basketball Court mini-game, descending
 *    down-and-right into the lower neon strip, and transitioning into a signature
 *    flat 2D side-view showdown outside The Velvet Lounge entrance.
 * 2. `basketball_court_minigame`: Standalone street basketball court mini-game
 *    entered through the break in the chain-link fence.
 * 3. `velvet_grand_entrance`: Screen 1 of The Velvet Room (black marble foyer & Doormen).
 * 4. `velvet_grand_showroom`: Screen 2 of The Velvet Room (elevated stage, tables & brawl).
 */
export class LevelRegistry {
  private levels = new Map<string, LevelDefinition>();

  constructor() {
    this.registerLevel(createConfessionsAlleyStage());
    this.registerLevel(createBasketballCourtMiniGame());
    this.registerLevel(createVelvetGrandEntranceStage());
    this.registerLevel(createVelvetGrandShowroomStage());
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
    worldHeight: 720,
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
      { x: 5120, zMin: 540, zMax: 702 },
      { x: 5200, zMin: 566, zMax: 702 },
      { x: 6400, zMin: 566, zMax: 702 },
      { x: 6480, zMin: 608, zMax: 702 },
      { x: 7680, zMin: 608, zMax: 702 },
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
        laneZ: 644,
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
        minZ: 590,
        maxZ: 700,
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
      {
        id: 'portal_to_velvet_room',
        label: 'MOVE UP · ENTER',
        hintDirection: 'up',
        minX: 6895,
        maxX: 7142,
        minZ: 580,
        maxZ: 702,
        targetLevelId: 'velvet_grand_entrance',
        targetSpawn: { x: 168, y: 0, z: 618 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
        requireAllEncountersCleared: true,
        requireMoveUp: true,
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
        height: 720,
      },
      {
        id: 'panel_master_5',
        assetId: STAGE_ASSET_IDS.masterTile5,
        worldX: 6400,
        worldY: -260,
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
            { archetypeId: 'the_greaser', x: 2340, z: 626, facing: -1 },
            { archetypeId: 'the_girl', x: 2430, z: 676, facing: -1 },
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
            { archetypeId: 'the_greaser', x: 3420, z: 678, facing: -1 },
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
        label: 'Neon Strip · Straight Street',
        triggerX: 5520,
        cameraLockMinX: 5120,
        cameraLockMaxX: 6400,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_greaser', x: 6170, z: 618, facing: -1 },
            { archetypeId: 'the_junkie', x: 6280, z: 676, facing: -1 },
          ],
        ],
      },
      {
        id: 'zone_velvet_lounge',
        label: 'The Velvet Lounge · 2D Showdown',
        triggerX: 6840,
        cameraLockMinX: 6400,
        cameraLockMaxX: 7680,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_greaser', x: 7430, z: 644, facing: -1 },
            { archetypeId: 'the_junkie', x: 6520, z: 644, facing: 1 },
            { archetypeId: 'knife_punk', x: 7510, z: 644, facing: -1 },
          ],
        ],
      },
    ],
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

/**
 * STAGE: THE VELVET ROOM — SCREEN 1: GRAND ENTRANCE
 * - Richard enters from the left through the large ornate double doors.
 * - Black marble floor, deep crimson velvet walls, gold-trimmed columns, giant crystal chandelier,
 *   coat check, reception podium with hostess, decorative gold mirror, and open archway revealing
 *   the Grand Showroom in the background.
 * - Two suited Doormen become hostile and defend the foyer.
 * - Foreground crimson velvet ropes & brass stanchions layer in front of combat for theatrical depth.
 * - Right archway hallway stays open & empty for layering in the next Velvet Lounge screen.
 */
function createVelvetGrandEntranceStage(): LevelDefinition {
  return {
    id: 'velvet_grand_entrance',
    title: 'The Velvet Room · Grand Entrance',
    subtitle: 'Black Marble Foyer · Hostile Doormen & Grand Showroom Archway',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 516,
    floorZMax: 690,
    floorProfile: [
      { x: 0, zMin: 636, zMax: 690 },
      { x: 218, zMin: 560, zMax: 690 },
      { x: 300, zMin: 516, zMax: 690 },
      { x: 940, zMin: 516, zMax: 690 },
      { x: 1125, zMin: 564, zMax: 690 },
      { x: 1280, zMin: 606, zMax: 690 },
    ],
    obstacles: [
      {
        id: 'obs_velvet_reception_podium',
        label: 'Reception Podium',
        minX: 512,
        maxX: 612,
        minZ: 510,
        maxZ: 562,
      },
      {
        id: 'obs_velvet_foreground_settee',
        label: 'Foreground Velvet Settee',
        minX: 808,
        maxX: 1134,
        minZ: 668,
        maxZ: 720,
      },
      {
        id: 'obs_velvet_foreground_palm',
        label: 'Foreground Potted Palm',
        minX: 1166,
        maxX: 1280,
        minZ: 652,
        maxZ: 720,
      },
    ],
    foregroundVelvetRopes: true,
    nextLayeredScreen: {
      assetId: STAGE_ASSET_IDS.velvetGrandShowroom,
      archwayBounds: { x: 938, y: 92, width: 306, height: 552 },
      label: 'GRAND SHOWROOM',
    },
    portals: [
      {
        id: 'portal_velvet_to_street',
        label: 'STREET',
        hintDirection: 'left',
        minX: 0,
        maxX: 84,
        minZ: 575,
        maxZ: 692,
        targetLevelId: 'confessions_alley',
        targetSpawn: { x: 6810, y: 0, z: 644 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_entrance_to_showroom',
        label: 'GRAND SHOWROOM',
        hintDirection: 'right',
        minX: 1090,
        maxX: 1280,
        minZ: 530,
        maxZ: 690,
        targetLevelId: 'velvet_grand_showroom',
        targetSpawn: { x: 168, y: 0, z: 616 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    playerSpawn: {
      x: 168,
      y: 0,
      z: 618,
    },
    backgroundPanels: [
      {
        id: 'panel_velvet_grand_entrance',
        assetId: STAGE_ASSET_IDS.velvetGrandEntrance,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [
      {
        id: 'zone_velvet_grand_entrance',
        label: 'The Velvet Room · Grand Entrance',
        triggerX: 185,
        cameraLockMinX: 0,
        cameraLockMaxX: 1280,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_doorman', x: 695, z: 590, facing: -1 },
            { archetypeId: 'the_doorman', x: 920, z: 640, facing: -1 },
          ],
        ],
      },
    ],
  };
}

/**
 * STAGE: THE VELVET ROOM — SCREEN 2: GRAND SHOWROOM
 * - Main entertainment floor with large elevated performance stage (3 brass dance poles,
 *   heavy red velvet curtains, purple/blue/crimson spotlights, NO dancers on stage).
 * - Three-tier table depth: background curved leather booths & patron tables, midground
 *   interactive overturnable round cocktail tables, and foreground tables/chairs/champagne buckets.
 * - Enemies emerge from behind red velvet curtains & leather booths; bottles & chairs act as
 *   pickupable weapons, and enemies can be slammed into tables, booths, DJ booth & champagne stations.
 */
function createVelvetGrandShowroomStage(): LevelDefinition {
  return {
    id: 'velvet_grand_showroom',
    title: 'The Velvet Room · Grand Showroom',
    subtitle: 'Elevated Performance Stage · Overturnable Tables & Lounge Brawl',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 472,
    floorZMax: 682,
    floorProfile: [
      { x: 0, zMin: 562, zMax: 682 },
      { x: 255, zMin: 518, zMax: 682 },
      { x: 455, zMin: 504, zMax: 682 },
      { x: 855, zMin: 504, zMax: 682 },
      { x: 890, zMin: 472, zMax: 682 },
      { x: 1280, zMin: 472, zMax: 682 },
    ],
    obstacles: [
      {
        id: 'obs_showroom_champagne_station',
        label: 'Champagne Service Station',
        minX: 1012,
        maxX: 1126,
        minZ: 596,
        maxZ: 644,
        height: 46,
      },
      {
        id: 'obs_showroom_fg_palm',
        label: 'Foreground Potted Palm',
        minX: 1170,
        maxX: 1280,
        minZ: 640,
        maxZ: 720,
      },
    ],
    elevatedPlatforms: [
      {
        id: 'stage_velvet_performance_deck',
        label: 'Grand Performance Stage',
        minX: 882,
        maxX: 1265,
        minZ: 472,
        maxZ: 590,
        elevationY: 56,
        rampWidthX: 52,
      },
    ],
    grandShowroomStage: true,
    foregroundShowroomTables: true,
    portals: [
      {
        id: 'portal_showroom_to_entrance',
        label: 'ENTRANCE',
        hintDirection: 'left',
        minX: 0,
        maxX: 92,
        minZ: 558,
        maxZ: 682,
        targetLevelId: 'velvet_grand_entrance',
        targetSpawn: { x: 1015, y: 0, z: 615 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
    ],
    playerSpawn: {
      x: 168,
      y: 0,
      z: 616,
    },
    backgroundPanels: [
      {
        id: 'panel_velvet_grand_showroom',
        assetId: STAGE_ASSET_IDS.velvetGrandShowroom,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [
      {
        id: 'zone_velvet_grand_showroom',
        label: 'The Velvet Room · Grand Showroom',
        triggerX: 195,
        cameraLockMinX: 0,
        cameraLockMaxX: 1280,
        cameraLockY: 0,
        waves: [
          [
            // Wave 1: Emerge from behind curved leather booths & red velvet stage curtains
            { archetypeId: 'the_doorman', x: 1045, z: 545, facing: -1 },
            { archetypeId: 'the_girl', x: 520, z: 522, facing: -1 },
            { archetypeId: 'the_greaser', x: 760, z: 536, facing: -1 },
          ],
          [
            // Wave 2: Curtain ambush onto elevated stage + booth enforcers
            { archetypeId: 'the_doorman', x: 1110, z: 528, facing: -1 },
            { archetypeId: 'knife_punk', x: 970, z: 560, facing: -1 },
            { archetypeId: 'the_doorman', x: 355, z: 528, facing: 1 },
            { archetypeId: 'the_girl', x: 690, z: 526, facing: -1 },
          ],
        ],
        midWaveAmbush: {
          defeatCount: 2,
          calloutText: 'CURTAIN AMBUSH!',
          audioCueId: 'knife_draw',
          spawns: [{ archetypeId: 'the_junkie', x: 1140, z: 542, facing: -1 }],
        },
      },
    ],
  };
}
