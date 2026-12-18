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
    id: 'select_midnight_arcade',
    stageId: 'midnight_arcade',
    name: 'Midnight Arcade',
    subtitle: '5 Playable Cabinets',
    previewSrc: '/src/assets/images/straight_street_section_1795861506589.jpg',
    spawnX: 245,
    spawnZ: 595,
  },
  {
    id: 'select_barber_shop',
    stageId: 'confessions_alley',
    name: "Joe's Barber Shop",
    subtitle: 'Mini-Boss · The Barber',
    previewSrc: '/src/assets/images/barber_street_clean_1797267200565.jpg',
    spawnX: 6560,
    spawnZ: 644,
  },
  {
    id: 'select_subway_stop',
    stageId: 'confessions_alley',
    name: 'Subway Tunnel Stop',
    subtitle: 'Stairs to District 3 Metro',
    previewSrc: '/assets/aistudio/subway_entrance_6c815313.webp',
    spawnX: 7840,
    spawnZ: 644,
  },
  {
    id: 'select_subway_train',
    stageId: 'subway_metro_train',
    name: 'Subway Metro Train',
    subtitle: '5-Car Moving Train Brawl',
    previewSrc: '/assets/aistudio/7b179334-51ed-4290-af93-b025989072c6_372b048f.webp',
    spawnX: 370,
    spawnZ: 498,
  },
  {
    id: 'select_subway_platform',
    stageId: 'subway_exit_platform',
    name: 'District 3 Platform',
    subtitle: 'Subway Exit · Stairs to Street',
    previewSrc: '/assets/aistudio/6a49851a-d90d-4490-836e-123b95d00314_04a399d8.webp',
    spawnX: 295,
    spawnZ: 496,
  },
  {
    id: 'select_velvet_exterior',
    stageId: 'velvet_lounge_street',
    name: 'Velvet Lounge Street',
    subtitle: 'District 3 · Velvet Access',
    previewSrc: '/assets/aistudio/419e4eb3-2f7d-4b2d-beec-2089dab76686_f9ab726c.webp',
    spawnX: 175,
    spawnZ: 642,
  },
  {
    id: 'select_velvet_entrance',
    stageId: 'velvet_grand_entrance',
    name: 'Grand Entrance',
    subtitle: 'Velvet Room · Screen 1',
    previewSrc: '/assets/aistudio/velvet_grand_entrance_scaled.png',
    spawnX: 168,
    spawnZ: 618,
  },
  {
    id: 'select_velvet_showroom',
    stageId: 'velvet_grand_showroom',
    name: 'The Stages',
    subtitle: 'Velvet Room · Section 2',
    previewSrc: '/assets/aistudio/image_cf17663e.jpg',
    spawnX: 558,
    spawnZ: 545,
  },
  {
    id: 'select_velvet_sapphire',
    stageId: 'velvet_sapphire_lounge',
    name: 'Sapphire Lounge',
    subtitle: 'Velvet Room · Screen 3',
    previewSrc: '/assets/aistudio/velvet_sapphire_lounge.jpg',
    spawnX: 160,
    spawnZ: 622,
  },
  {
    id: 'select_velvet_vip_corridor',
    stageId: 'velvet_vip_corridor',
    name: 'VIP Corridor',
    subtitle: 'Velvet Room · Screen 4',
    previewSrc: '/assets/aistudio/velvet_vip_corridor.jpg',
    spawnX: 160,
    spawnZ: 632,
  },
  {
    id: 'select_velvet_backstage',
    stageId: 'velvet_backstage',
    name: 'Backstage',
    subtitle: 'Velvet Room · Screen 5',
    previewSrc: '/assets/aistudio/velvet_backstage.jpg',
    spawnX: 160,
    spawnZ: 628,
  },
  {
    id: 'select_industrial_butcher',
    stageId: 'industrial_butcher_room',
    name: 'Cold Storage',
    subtitle: 'Industrial Zone · Area 1',
    previewSrc: '/assets/aistudio/2dec4060-5b76-4ed1-86ca-cd5470fb1803_64da7d6f.webp',
    spawnX: 155,
    spawnZ: 618,
  },
  {
    id: 'select_industrial_freezer',
    stageId: 'industrial_freezer_hall',
    name: 'Freezer Hall',
    subtitle: 'Industrial Zone · Area 2',
    previewSrc: '/assets/aistudio/Gemini_Generated_Image_cmfm5qcmfm5qcmfm_e83d37b7.jpeg',
    spawnX: 155,
    spawnZ: 622,
  },
  {
    id: 'select_industrial_chem_lab',
    stageId: 'industrial_chem_lab',
    name: 'Chem Lab',
    subtitle: 'Industrial Zone · Area 3',
    previewSrc: '/assets/aistudio/Gemini_Generated_Image_dajzqfdajzqfdajz_30c298dd.jpeg',
    spawnX: 155,
    spawnZ: 618,
  },
  {
    id: 'select_industrial_sector_4',
    stageId: 'industrial_sector_4',
    name: 'Sector 4 Bay',
    subtitle: 'Industrial Zone · Area 4',
    previewSrc: '/assets/aistudio/Gemini_Generated_Image_pb658spb658spb65_99caafbe.jpeg',
    spawnX: 155,
    spawnZ: 618,
  },
  {
    id: 'select_industrial_vat_catwalk',
    stageId: 'industrial_vat_catwalk',
    name: 'Acid Vat Catwalk',
    subtitle: 'Industrial Zone · Area 5',
    previewSrc: '/assets/aistudio/Gemini_Generated_Image_73u3g473u3g473u3_c55a5abc.jpeg',
    spawnX: 155,
    spawnZ: 604,
  },
  {
    id: 'select_parking_garage',
    stageId: 'parking_garage',
    name: 'Parking Garage',
    subtitle: 'Sub-Level Ramp Ambush',
    previewSrc: '/assets/aistudio/1796840772177_fccb3061.jpg',
    spawnX: 155,
    spawnZ: 618,
  },
  {
    id: 'select_gridlock_sniper',
    stageId: 'gridlock_sniper_street',
    name: 'Gridlock · Sniper Street',
    subtitle: 'Rooftop Sniper & Evelyn Overwatch',
    previewSrc: '/assets/aistudio/fb597e59-789a-442d-98a3-d75daaea4694_a6515f7b.webp',
    spawnX: 155,
    spawnZ: 618,
  },
  {
    id: 'select_gridlock_hunters',
    stageId: 'gridlock_hunters_truck',
    name: 'Gridlock · The Hunters',
    subtitle: 'Bradley & Manning · Pickup Truck',
    previewSrc: '/assets/aistudio/fb597e59-789a-442d-98a3-d75daaea4694_a6515f7b.webp',
    spawnX: 165,
    spawnZ: 626,
  },
  {
    id: 'select_sloan_tower',
    stageId: 'sloan_tower_blockade',
    name: 'Sloan Tower',
    subtitle: 'Gridlock Finale · Police Blockade',
    previewSrc: '/assets/aistudio/5f920f99-eeb6-43a0-a1d9-27dde8c6c129_60972133.webp',
    spawnX: 165,
    spawnZ: 622,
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
 * 5. `velvet_sapphire_lounge`: Screen 3 of The Velvet Room (walkable Sapphire Lounge).
 * 6. `velvet_vip_corridor`: Screen 4 of The Velvet Room (walkable VIP Corridor).
 * 7. `velvet_backstage`: Screen 5 of The Velvet Room (walkable Backstage & Frankie Graves door).
 */
export class LevelRegistry {
  private levels = new Map<string, LevelDefinition>();

  constructor() {
    this.registerLevel(createConfessionsAlleyStage());
    this.registerLevel(createBasketballCourtMiniGame());
    this.registerLevel(createMidnightArcadeStage());
    this.registerLevel(createSubwayMetroTrainStage());
    this.registerLevel(createSubwayExitPlatformStage());
    this.registerLevel(createVelvetLoungeStreetStage());
    this.registerLevel(createVelvetGrandEntranceStage());
    this.registerLevel(createVelvetGrandShowroomStage());
    this.registerLevel(createVelvetSapphireLoungeStage());
    this.registerLevel(createVelvetVipCorridorStage());
    this.registerLevel(createVelvetBackstageStage());
    this.registerLevel(createIndustrialButcherRoomStage());
    this.registerLevel(createIndustrialFreezerHallStage());
    this.registerLevel(createIndustrialChemLabStage());
    this.registerLevel(createIndustrialSector4Stage());
    this.registerLevel(createIndustrialVatCatwalkStage());
    this.registerLevel(createParkingGarageStage());
    this.registerLevel(createGridlockSniperStreetStage());
    this.registerLevel(createGridlockHuntersTruckStage());
    this.registerLevel(createSloanTowerBlockadeStage());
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
    worldWidth: 8960,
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
      { x: 7680, zMin: 566, zMax: 702 },
      { x: 8160, zMin: 558, zMax: 702 },
      { x: 8480, zMin: 558, zMax: 702 },
      { x: 8960, zMin: 586, zMax: 702 },
    ],
    perspectiveZones: [],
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
        id: 'obs_subway_barricade',
        label: 'Subway Plaza Far Right Curb',
        minX: 8845,
        maxX: 8960,
        minZ: 545,
        maxZ: 660,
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
        id: 'portal_to_arcade',
        label: 'ARCADE',
        hintDirection: 'up',
        minX: 5820,
        maxX: 5984,
        minZ: 556,
        maxZ: 614,
        targetLevelId: 'midnight_arcade',
        targetSpawn: { x: 150, y: 0, z: 626 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
        requireMoveUp: true,
      },
      {
        id: 'portal_to_subway_train',
        label: 'SUBWAY STAIRS',
        hintDirection: 'up',
        minX: 8485,
        maxX: 8745,
        minZ: 548,
        maxZ: 648,
        targetLevelId: 'subway_metro_train',
        targetSpawn: { x: 370, y: 0, z: 498 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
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
        id: 'panel_barber_shop',
        assetId: STAGE_ASSET_IDS.barberShopTile,
        worldX: 6400,
        worldY: 0,
        width: 1280,
        height: 720,
      },
      {
        id: 'panel_subway_entrance',
        assetId: STAGE_ASSET_IDS.subwayEntranceStage,
        worldX: 7680,
        worldY: 0,
        width: 1280,
        height: 720,
        seamFeatherPx: 26,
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
        minX: 500,
        maxX: 632,
        minZ: 510,
        maxZ: 572,
      },
      {
        id: 'obs_velvet_foreground_settee',
        label: 'Foreground Velvet Settee',
        minX: 774,
        maxX: 1152,
        minZ: 660,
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
    depthPerspective: {
      minScale: 0.74,
      maxScale: 1.04,
    },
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
        targetLevelId: 'velvet_lounge_street',
        targetSpawn: { x: 960, y: 0, z: 632 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_entrance_to_showroom',
        label: '',
        hintDirection: 'right',
        minX: 1090,
        maxX: 1280,
        minZ: 530,
        maxZ: 690,
        targetLevelId: 'velvet_grand_showroom',
        targetSpawn: { x: 558, y: 0, z: 548 },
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
 * STAGE: THE VELVET ROOM — SECTION 2: THE STAGES (GRAND SHOWROOM)
 * - Twin crimson & blue/purple elevated stages with animated pole dancers from sprite sheets.
 * - Animated crowds waving glowing green bills standing in front of both stages.
 * - Wide misty central showroom combat floor with overturnable cocktail tables & pickupable
 *   bottles/chairs, framed by animated cigar-smoking patron tables in the foreground.
 */
function createVelvetGrandShowroomStage(): LevelDefinition {
  return {
    id: 'velvet_grand_showroom',
    title: 'The Velvet Room · The Stages',
    subtitle: 'Twin Stages · Animated Dancers, Money Crowds & Smoky Lounge Brawl',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 484,
    floorZMax: 686,
    floorProfile: [
      { x: 0, zMin: 582, zMax: 686 },
      { x: 375, zMin: 582, zMax: 686 },
      { x: 445, zMin: 488, zMax: 686 },
      { x: 860, zMin: 488, zMax: 686 },
      { x: 925, zMin: 594, zMax: 686 },
      { x: 1280, zMin: 594, zMax: 686 },
    ],
    obstacles: [],
    elevatedPlatforms: [],
    grandShowroomStage: true,
    foregroundShowroomTables: true,
    depthPerspective: {
      minScale: 0.82,
      maxScale: 1.02,
    },
    portals: [
      {
        id: 'portal_showroom_to_entrance',
        label: 'ENTRANCE',
        hintDirection: 'up',
        minX: 495,
        maxX: 620,
        minZ: 484,
        maxZ: 526,
        targetLevelId: 'velvet_grand_entrance',
        targetSpawn: { x: 1015, y: 0, z: 615 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
        requireMoveUp: true,
      },
      {
        id: 'portal_showroom_exit',
        label: 'SAPPHIRE LOUNGE',
        hintDirection: 'right',
        minX: 1110,
        maxX: 1276,
        minZ: 604,
        maxZ: 686,
        targetLevelId: 'velvet_sapphire_lounge',
        targetSpawn: { x: 160, y: 0, z: 622 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    playerSpawn: {
      x: 558,
      y: 0,
      z: 548,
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
        label: 'The Velvet Room · The Stages',
        triggerX: 120,
        cameraLockMinX: 0,
        cameraLockMaxX: 1280,
        cameraLockY: 0,
        waves: [
          [
            // Wave 1: Suited Velvet Room enforcers close in across the showroom floor
            { archetypeId: 'the_doorman', x: 865, z: 562, facing: -1 },
            { archetypeId: 'the_doorman', x: 340, z: 624, facing: 1 },
            { archetypeId: 'the_doorman', x: 960, z: 636, facing: -1 },
          ],
          [
            // Wave 2: Reinforcing suited security from both stage flanks
            { archetypeId: 'the_doorman', x: 1050, z: 628, facing: -1 },
            { archetypeId: 'the_doorman', x: 780, z: 538, facing: -1 },
            { archetypeId: 'the_doorman', x: 245, z: 622, facing: 1 },
            { archetypeId: 'the_doorman', x: 645, z: 650, facing: -1 },
          ],
        ],
        midWaveAmbush: {
          defeatCount: 2,
          calloutText: 'VELVET SECURITY!',
          audioCueId: 'ui_confirm',
          spawns: [{ archetypeId: 'the_doorman', x: 890, z: 535, facing: -1 }],
        },
      },
    ],
  };
}

/**
 * Playable Midnight Arcade Interior Room entered through the neon ARCADE storefront
 * on Lower Street. Features 5 upright retro arcade cabinets Richard can walk up to
 * and play with keyboard or touchscreen controls.
 */
function createMidnightArcadeStage(): LevelDefinition {
  return {
    id: 'midnight_arcade',
    title: 'Midnight Arcade',
    subtitle: 'Retro Cabinets · Walk Up To Play',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 508,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.84,
      maxScale: 1.04,
    },
    playerSpawn: {
      x: 150,
      y: 0,
      z: 626,
    },
    portals: [
      {
        id: 'portal_arcade_to_street',
        label: 'STREET',
        hintDirection: 'left',
        minX: 0,
        maxX: 76,
        minZ: 560,
        maxZ: 688,
        targetLevelId: 'confessions_alley',
        targetSpawn: { x: 5902, y: 0, z: 622 },
        targetFacing: FacingDirection.Right,
      },
    ],
    backgroundPanels: [],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: 5-CAR MOVING SUBWAY METRO TRAIN (`subway_metro_train`)
 * Entered via the Subway Tunnel Stop stairs after Joe's Barber Shop.
 * Richard starts in Car 5 (Rear Tail Car) and fights forward through 5 visually distinct
 * cutaway metro cars while the neon-lit tunnel rushes past outside. Clearing Car 1 (Front)
 * brakes the train into District 3 and slides open the doors onto the arrival platform.
 */
function createSubwayMetroTrainStage(): LevelDefinition {
  return {
    id: 'subway_metro_train',
    title: 'Subway Metro Train',
    subtitle: 'Line 3 Express · 5-Car Moving Train Brawl',
    worldWidth: 5432,
    worldHeight: 720,
    floorZMin: 466,
    floorZMax: 522,
    depthPerspective: {
      minScale: 0.72,
      maxScale: 0.8,
    },
    obstacles: [
      {
        id: 'obs_train_rear_bulkhead',
        label: 'Rear Car End Bulkhead',
        minX: 0,
        maxX: 278,
        minZ: 450,
        maxZ: 540,
      },
      {
        id: 'obs_train_front_cab',
        label: 'Front Conductor Cab Bulkhead',
        minX: 5165,
        maxX: 5432,
        minZ: 450,
        maxZ: 540,
      },
    ],
    playerSpawn: {
      x: 370,
      y: 0,
      z: 498,
    },
    portals: [
      {
        id: 'portal_subway_to_platform',
        label: 'EXIT TO PLATFORM',
        hintDirection: 'up',
        minX: 4910,
        maxX: 5115,
        minZ: 462,
        maxZ: 522,
        targetLevelId: 'subway_exit_platform',
        targetSpawn: { x: 295, y: 0, z: 496 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
        requireAllEncountersCleared: true,
        requireMoveUp: true,
      },
    ],
    backgroundPanels: [],
    parallaxLayers: [],
    encounterZones: [
      {
        id: 'zone_subway_car_5',
        label: 'Subway Train · Car 5 (Rear)',
        triggerX: 430,
        cameraLockMinX: 0,
        cameraLockMaxX: 1280,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_greaser', x: 930, z: 486, facing: -1 },
            { archetypeId: 'the_girl', x: 1030, z: 514, facing: -1 },
          ],
        ],
      },
      {
        id: 'zone_subway_car_4',
        label: 'Subway Train · Car 4 (Amber Car)',
        triggerX: 1410,
        cameraLockMinX: 1060,
        cameraLockMaxX: 2340,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_junkie', x: 1960, z: 484, facing: -1 },
            { archetypeId: 'the_greaser', x: 2055, z: 514, facing: -1 },
          ],
        ],
      },
      {
        id: 'zone_subway_car_3',
        label: 'Subway Train · Car 3 (Blackout Car)',
        triggerX: 2440,
        cameraLockMinX: 2090,
        cameraLockMaxX: 3370,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_girl', x: 2295, z: 512, facing: 1 },
            { archetypeId: 'the_junkie', x: 3010, z: 484, facing: -1 },
            { archetypeId: 'the_greaser', x: 3085, z: 514, facing: -1 },
          ],
        ],
        midWaveAmbush: {
          defeatCount: 2,
          calloutText: 'BLADE PUNK ON BOARD!',
          audioCueId: 'knife_draw',
          spawns: [{ archetypeId: 'knife_punk', x: 3110, z: 498, facing: -1 }],
        },
      },
      {
        id: 'zone_subway_car_2',
        label: 'Subway Train · Car 2 (Velvet Express)',
        triggerX: 3480,
        cameraLockMinX: 3130,
        cameraLockMaxX: 4410,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_junkie', x: 4035, z: 490, facing: -1 },
            { archetypeId: 'the_girl', x: 4120, z: 514, facing: -1 },
            { archetypeId: 'the_greaser', x: 3340, z: 506, facing: 1 },
          ],
        ],
      },
      {
        id: 'zone_subway_car_1',
        label: 'Subway Train · Car 1 (Front Cab)',
        triggerX: 4510,
        cameraLockMinX: 4152,
        cameraLockMaxX: 5432,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'the_greaser', x: 4960, z: 488, facing: -1 },
            { archetypeId: 'knife_punk', x: 5065, z: 514, facing: -1 },
            { archetypeId: 'the_junkie', x: 4405, z: 504, facing: 1 },
          ],
        ],
      },
    ],
  };
}

/**
 * STAGE: DISTRICT 3 · STATION PLATFORM (`subway_exit_platform`)
 * Uses the user's illuminated station arrival artwork showing the stopped train with
 * open passenger doors on the left and the "STAIRS TO STREET · EXIT" stairwell on the right.
 */
function createSubwayExitPlatformStage(): LevelDefinition {
  return {
    id: 'subway_exit_platform',
    title: 'District 3 · Station Platform',
    subtitle: 'Subway Exit · Stairs to Velvet Lounge Street',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 462,
    floorZMax: 526,
    depthPerspective: {
      minScale: 0.72,
      maxScale: 0.8,
    },
    playerSpawn: {
      x: 295,
      y: 0,
      z: 496,
    },
    portals: [
      {
        id: 'portal_platform_to_train',
        label: '',
        hintDirection: 'up',
        minX: 215,
        maxX: 358,
        minZ: 460,
        maxZ: 484,
        targetLevelId: 'subway_metro_train',
        targetSpawn: { x: 4980, y: 0, z: 498 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
        requireMoveUp: true,
      },
      {
        id: 'portal_platform_to_velvet_street',
        label: '',
        hintDirection: 'up',
        minX: 885,
        maxX: 1165,
        minZ: 460,
        maxZ: 526,
        targetLevelId: 'velvet_lounge_street',
        targetSpawn: { x: 175, y: 0, z: 642 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
        requireMoveUp: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_subway_exit_platform',
        assetId: STAGE_ASSET_IDS.subwayExitPlatform,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: DISTRICT 3 · VELVET ACCESS (Across the Street from The Velvet Lounge)
 * Uses the user's attached wet neo-noir street artwork. Richard emerges on the left
 * after exiting the stopped subway train, crosses past the idling cab & rain steam,
 * clears the entrance guard crew, and steps into The Velvet Lounge Grand Entrance.
 */
function createVelvetLoungeStreetStage(): LevelDefinition {
  return {
    id: 'velvet_lounge_street',
    title: 'District 3 · Velvet Access',
    subtitle: 'Across the Street from The Velvet Lounge',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 562,
    floorZMax: 698,
    floorProfile: [
      { x: 0, zMin: 596, zMax: 698 },
      { x: 340, zMin: 584, zMax: 698 },
      { x: 640, zMin: 562, zMax: 698 },
      { x: 960, zMin: 572, zMax: 698 },
      { x: 1280, zMin: 588, zMax: 698 },
    ],
    depthPerspective: {
      minScale: 0.8,
      maxScale: 1.04,
    },
    playerSpawn: {
      x: 175,
      y: 0,
      z: 642,
    },
    portals: [
      {
        id: 'portal_velvet_street_to_grand_entrance',
        label: 'VELVET LOUNGE',
        hintDirection: 'up',
        minX: 955,
        maxX: 1235,
        minZ: 568,
        maxZ: 672,
        targetLevelId: 'velvet_grand_entrance',
        targetSpawn: { x: 168, y: 0, z: 618 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
        requireMoveUp: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_velvet_lounge_street',
        assetId: STAGE_ASSET_IDS.velvetLoungeStreet,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: THE VELVET ROOM · SCREEN 3 — SAPPHIRE LOUNGE (`velvet_sapphire_lounge`)
 * Empty walkable screen immediately following the Grand Showroom / main stage area.
 */
function createVelvetSapphireLoungeStage(): LevelDefinition {
  return {
    id: 'velvet_sapphire_lounge',
    title: 'The Velvet Room · Sapphire Lounge',
    subtitle: 'Screen 3 · Sapphire Lounge',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 526,
    floorZMax: 686,
    depthPerspective: {
      minScale: 0.8,
      maxScale: 1.0,
    },
    playerSpawn: {
      x: 160,
      y: 0,
      z: 622,
    },
    portals: [
      {
        id: 'portal_sapphire_to_showroom',
        label: 'THE STAGES',
        hintDirection: 'left',
        minX: 0,
        maxX: 98,
        minZ: 526,
        maxZ: 686,
        targetLevelId: 'velvet_grand_showroom',
        targetSpawn: { x: 1060, y: 0, z: 642 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_sapphire_to_vip',
        label: 'VIP CORRIDOR',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 526,
        maxZ: 686,
        targetLevelId: 'velvet_vip_corridor',
        targetSpawn: { x: 160, y: 0, z: 632 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_velvet_sapphire_lounge',
        assetId: STAGE_ASSET_IDS.velvetSapphireLounge,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: THE VELVET ROOM · SCREEN 4 — VIP CORRIDOR (`velvet_vip_corridor`)
 * Empty walkable screen connecting the Sapphire Lounge to the Backstage area.
 */
function createVelvetVipCorridorStage(): LevelDefinition {
  return {
    id: 'velvet_vip_corridor',
    title: 'The Velvet Room · VIP Corridor',
    subtitle: 'Screen 4 · VIP Corridor',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 512,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.78,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 160,
      y: 0,
      z: 632,
    },
    portals: [
      {
        id: 'portal_vip_to_sapphire',
        label: 'SAPPHIRE',
        hintDirection: 'left',
        minX: 0,
        maxX: 98,
        minZ: 512,
        maxZ: 688,
        targetLevelId: 'velvet_sapphire_lounge',
        targetSpawn: { x: 1085, y: 0, z: 622 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_vip_to_backstage',
        label: 'BACKSTAGE',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 512,
        maxZ: 688,
        targetLevelId: 'velvet_backstage',
        targetSpawn: { x: 160, y: 0, z: 628 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_velvet_vip_corridor',
        assetId: STAGE_ASSET_IDS.velvetVipCorridor,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: THE VELVET ROOM · SCREEN 5 — BACKSTAGE (`velvet_backstage`)
 * Empty walkable backstage dressing room leading to Frankie Graves' private door.
 */
function createVelvetBackstageStage(): LevelDefinition {
  return {
    id: 'velvet_backstage',
    title: 'The Velvet Room · Backstage',
    subtitle: 'Screen 5 · Backstage',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 518,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.8,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 160,
      y: 0,
      z: 628,
    },
    portals: [
      {
        id: 'portal_backstage_to_vip',
        label: 'VIP CORRIDOR',
        hintDirection: 'left',
        minX: 0,
        maxX: 98,
        minZ: 518,
        maxZ: 688,
        targetLevelId: 'velvet_vip_corridor',
        targetSpawn: { x: 1085, y: 0, z: 632 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_backstage_exit',
        label: 'INDUSTRIAL ZONE',
        hintDirection: 'right',
        minX: 1135,
        maxX: 1280,
        minZ: 518,
        maxZ: 688,
        targetLevelId: 'industrial_butcher_room',
        targetSpawn: { x: 155, y: 0, z: 618 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_velvet_backstage',
        assetId: STAGE_ASSET_IDS.velvetBackstage,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: INDUSTRIAL ZONE · AREA 1 — COLD STORAGE (`industrial_butcher_room`)
 * Empty walkable filler zone: vinyl strip curtains, meat hooks, steel prep tables & wet tile floor.
 */
function createIndustrialButcherRoomStage(): LevelDefinition {
  return {
    id: 'industrial_butcher_room',
    title: 'Industrial Zone · Cold Storage',
    subtitle: 'Industrial Zone · Area 1',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 496,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.78,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 155,
      y: 0,
      z: 618,
    },
    portals: [
      {
        id: 'portal_butcher_to_backstage',
        label: 'BACKSTAGE',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 496,
        maxZ: 688,
        targetLevelId: 'velvet_backstage',
        targetSpawn: { x: 1085, y: 0, z: 628 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_butcher_to_freezer',
        label: 'FREEZER HALL',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 496,
        maxZ: 688,
        targetLevelId: 'industrial_freezer_hall',
        targetSpawn: { x: 155, y: 0, z: 622 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_industrial_butcher_room',
        assetId: STAGE_ASSET_IDS.industrialButcherRoom,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: INDUSTRIAL ZONE · AREA 2 — FREEZER HALL (`industrial_freezer_hall`)
 * Empty walkable filler zone: frosted ribbed glass corridor with hulking silhouette behind the ice.
 */
function createIndustrialFreezerHallStage(): LevelDefinition {
  return {
    id: 'industrial_freezer_hall',
    title: 'Industrial Zone · Freezer Hall',
    subtitle: 'Industrial Zone · Area 2',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 526,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.8,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 155,
      y: 0,
      z: 622,
    },
    portals: [
      {
        id: 'portal_freezer_to_butcher',
        label: 'COLD STORAGE',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 526,
        maxZ: 688,
        targetLevelId: 'industrial_butcher_room',
        targetSpawn: { x: 1085, y: 0, z: 618 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_freezer_to_chemlab',
        label: 'CHEM LAB',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 526,
        maxZ: 688,
        targetLevelId: 'industrial_chem_lab',
        targetSpawn: { x: 155, y: 0, z: 618 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_industrial_freezer_hall',
        assetId: STAGE_ASSET_IDS.industrialFreezerHall,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: INDUSTRIAL ZONE · AREA 3 — CHEM LAB (`industrial_chem_lab`)
 * Empty walkable filler zone: distillation vats, steel vault door & wrapped brick pallets.
 */
function createIndustrialChemLabStage(): LevelDefinition {
  return {
    id: 'industrial_chem_lab',
    title: 'Industrial Zone · Chem Lab',
    subtitle: 'Industrial Zone · Area 3',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 492,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.78,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 155,
      y: 0,
      z: 618,
    },
    portals: [
      {
        id: 'portal_chemlab_to_freezer',
        label: 'FREEZER HALL',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 492,
        maxZ: 688,
        targetLevelId: 'industrial_freezer_hall',
        targetSpawn: { x: 1085, y: 0, z: 622 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_chemlab_to_sector4',
        label: 'SECTOR 4 BAY',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 492,
        maxZ: 688,
        targetLevelId: 'industrial_sector_4',
        targetSpawn: { x: 155, y: 0, z: 618 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_industrial_chem_lab',
        assetId: STAGE_ASSET_IDS.industrialChemLab,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: INDUSTRIAL ZONE · AREA 4 — SECTOR 4 BAY (`industrial_sector_4`)
 * Empty walkable filler zone: brick loading shutters, biohazard drums & lab benches.
 */
function createIndustrialSector4Stage(): LevelDefinition {
  return {
    id: 'industrial_sector_4',
    title: 'Industrial Zone · Sector 4 Bay',
    subtitle: 'Industrial Zone · Area 4',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 506,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.78,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 155,
      y: 0,
      z: 618,
    },
    portals: [
      {
        id: 'portal_sector4_to_chemlab',
        label: 'CHEM LAB',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 506,
        maxZ: 688,
        targetLevelId: 'industrial_chem_lab',
        targetSpawn: { x: 1085, y: 0, z: 618 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_sector4_to_catwalk',
        label: 'VAT CATWALK',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 506,
        maxZ: 688,
        targetLevelId: 'industrial_vat_catwalk',
        targetSpawn: { x: 155, y: 0, z: 604 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_industrial_sector_4',
        assetId: STAGE_ASSET_IDS.industrialSector4,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: INDUSTRIAL ZONE · AREA 5 — ACID VAT CATWALK (`industrial_vat_catwalk`)
 * Empty walkable filler zone: elevated steel grating catwalk overlooking glowing chemical vats.
 */
function createIndustrialVatCatwalkStage(): LevelDefinition {
  return {
    id: 'industrial_vat_catwalk',
    title: 'Industrial Zone · Acid Vat Catwalk',
    subtitle: 'Industrial Zone · Area 5',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 560,
    floorZMax: 642,
    depthPerspective: {
      minScale: 0.88,
      maxScale: 0.98,
    },
    playerSpawn: {
      x: 155,
      y: 0,
      z: 604,
    },
    portals: [
      {
        id: 'portal_catwalk_to_sector4',
        label: 'SECTOR 4 BAY',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 560,
        maxZ: 642,
        targetLevelId: 'industrial_sector_4',
        targetSpawn: { x: 1085, y: 0, z: 618 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_catwalk_exit',
        label: 'PARKING GARAGE',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 560,
        maxZ: 642,
        targetLevelId: 'parking_garage',
        targetSpawn: { x: 155, y: 0, z: 618 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_industrial_vat_catwalk',
        assetId: STAGE_ASSET_IDS.industrialVatCatwalk,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}

/**
 * STAGE: PARKING GARAGE (`parking_garage`)
 * Immediately follows the Industrial Zone Acid Vat Catwalk. Fluorescent-lit concrete
 * sub-level parking deck with masked street punks blocking the ramp up to Gridlock.
 */
function createParkingGarageStage(): LevelDefinition {
  return {
    id: 'parking_garage',
    title: 'Parking Garage',
    subtitle: 'Sub-Level Deck · Exit to Gridlock Street',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 526,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.78,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 155,
      y: 0,
      z: 618,
    },
    portals: [
      {
        id: 'portal_parking_to_catwalk',
        label: 'VAT CATWALK',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 526,
        maxZ: 688,
        targetLevelId: 'industrial_vat_catwalk',
        targetSpawn: { x: 1085, y: 0, z: 604 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_parking_to_gridlock',
        label: 'GRIDLOCK STREET',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 526,
        maxZ: 688,
        targetLevelId: 'gridlock_sniper_street',
        targetSpawn: { x: 155, y: 0, z: 618 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_parking_garage',
        assetId: STAGE_ASSET_IDS.parkingGarage,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [
      {
        id: 'zone_parking_garage_ambush',
        label: 'Parking Garage · Ramp Ambush',
        triggerX: 250,
        cameraLockMinX: 0,
        cameraLockMaxX: 1280,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'masked_punk', x: 930, z: 575, facing: -1 },
            { archetypeId: 'the_greaser', x: 1060, z: 646, facing: -1 },
          ],
          [
            { archetypeId: 'masked_punk', x: 1040, z: 562, facing: -1 },
            { archetypeId: 'the_girl', x: 245, z: 652, facing: 1 },
            { archetypeId: 'masked_punk', x: 1120, z: 654, facing: -1 },
          ],
        ],
      },
    ],
  };
}

/**
 * STAGE: GRIDLOCK · BUSY STREET — THE SNIPER TRAP (`gridlock_sniper_street`)
 * 4-wave gridlock street ambush:
 * - Waves 1–2 (Phase 1): Enemy rooftop sniper locks crimson reticle onto Richard (1.2s lock);
 *   tall white delivery vans break line-of-sight; knocking enemies inside causes friendly fire.
 * - Wave 3 Start: Rooftop silhouette brawl — Evelyn Cross ambushes & defeats the sniper,
 *   takes the rifle, and shifts the targeting reticle from crimson to neon cyan (#00F0FF).
 * - Waves 3–4 (Phase 2): Evelyn Overwatch Assist executes any enemy that drops below 25% HP.
 */
function createGridlockSniperStreetStage(): LevelDefinition {
  return {
    id: 'gridlock_sniper_street',
    title: 'Gridlock · The Sniper Trap',
    subtitle: 'Busy Street Ambush · Rooftop Sniper & Evelyn Overwatch',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 528,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.78,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 155,
      y: 0,
      z: 618,
    },
    portals: [
      {
        id: 'portal_gridlock_to_parking',
        label: 'PARKING GARAGE',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 528,
        maxZ: 688,
        targetLevelId: 'parking_garage',
        targetSpawn: { x: 1085, y: 0, z: 618 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_sniper_to_hunters',
        label: 'THE HUNTERS',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 528,
        maxZ: 688,
        targetLevelId: 'gridlock_hunters_truck',
        targetSpawn: { x: 165, y: 0, z: 626 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_gridlock_sniper_street',
        assetId: STAGE_ASSET_IDS.gridlockBusyStreet,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [
      {
        id: 'zone_gridlock_sniper_street',
        label: 'Gridlock · The Sniper Trap',
        triggerX: 215,
        cameraLockMinX: 0,
        cameraLockMaxX: 1280,
        cameraLockY: 0,
        waves: [
          // Wave 1 (Phase 1 — Enemy Sniper)
          [
            { archetypeId: 'masked_punk', x: 960, z: 585, facing: -1 },
            { archetypeId: 'masked_punk', x: 1090, z: 652, facing: -1 },
          ],
          // Wave 2 (Phase 1 — Enemy Sniper)
          [
            { archetypeId: 'masked_punk', x: 1045, z: 572, facing: -1 },
            { archetypeId: 'the_greaser', x: 240, z: 658, facing: 1 },
            { archetypeId: 'masked_punk', x: 1130, z: 648, facing: -1 },
          ],
          // Wave 3 (Triggers Evelyn Rooftop Brawl -> Phase 2 Neon Cyan Overwatch!)
          [
            { archetypeId: 'masked_punk', x: 985, z: 564, facing: -1 },
            { archetypeId: 'the_girl', x: 1110, z: 632, facing: -1 },
            { archetypeId: 'masked_punk', x: 255, z: 652, facing: 1 },
          ],
          // Wave 4 (Phase 2 — Evelyn Overwatch Finisher)
          [
            { archetypeId: 'masked_punk', x: 950, z: 562, facing: -1 },
            { archetypeId: 'the_greaser', x: 1085, z: 616, facing: -1 },
            { archetypeId: 'knife_punk', x: 1140, z: 668, facing: -1 },
          ],
        ],
      },
    ],
  };
}

/**
 * STAGE: GRIDLOCK · SPECIAL ENCOUNTER — BRADLEY & MANNING (`gridlock_hunters_truck`)
 * Richard confronts Knife Hunter Bradley and Shotgun Hunter Manning directly in front
 * of their 4x4 camo hunting pickup truck with the dead deer strapped in the bed.
 */
function createGridlockHuntersTruckStage(): LevelDefinition {
  return {
    id: 'gridlock_hunters_truck',
    title: 'Gridlock · Bradley & Manning',
    subtitle: 'Special Encounter · The Hunters & Their 4x4 Pickup Truck',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 536,
    floorZMax: 688,
    obstacles: [
      {
        id: 'obs_hunters_pickup_truck',
        label: "Hunters' 4x4 Pickup Truck",
        minX: 595,
        maxX: 1020,
        minZ: 520,
        maxZ: 576,
      },
    ],
    depthPerspective: {
      minScale: 0.8,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 165,
      y: 0,
      z: 626,
    },
    portals: [
      {
        id: 'portal_hunters_to_sniper',
        label: 'SNIPER STREET',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 536,
        maxZ: 688,
        targetLevelId: 'gridlock_sniper_street',
        targetSpawn: { x: 1085, y: 0, z: 618 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_hunters_to_sloan',
        label: 'SLOAN TOWER',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 536,
        maxZ: 688,
        targetLevelId: 'sloan_tower_blockade',
        targetSpawn: { x: 165, y: 0, z: 622 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_gridlock_hunters_street',
        assetId: STAGE_ASSET_IDS.gridlockBusyStreet,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [
      {
        id: 'zone_gridlock_hunters_duo',
        label: 'The Hunters · Bradley & Manning',
        triggerX: 225,
        cameraLockMinX: 0,
        cameraLockMaxX: 1280,
        cameraLockY: 0,
        waves: [
          [
            { archetypeId: 'hunter_bradley', x: 760, z: 612, facing: -1 },
            { archetypeId: 'hunter_manning', x: 1015, z: 656, facing: -1 },
          ],
        ],
      },
    ],
  };
}

/**
 * STAGE: SLOAN TOWER · POLICE BLOCKADE (`sloan_tower_blockade`)
 * Walkable finale block outside Sloan Tower right after defeating Bradley & Manning.
 */
function createSloanTowerBlockadeStage(): LevelDefinition {
  return {
    id: 'sloan_tower_blockade',
    title: 'Sloan Tower · Blockade',
    subtitle: 'Gridlock Finale · Sloan Tower Entrance',
    worldWidth: 1280,
    worldHeight: 720,
    floorZMin: 556,
    floorZMax: 688,
    depthPerspective: {
      minScale: 0.82,
      maxScale: 1.02,
    },
    playerSpawn: {
      x: 165,
      y: 0,
      z: 622,
    },
    portals: [
      {
        id: 'portal_sloan_to_hunters',
        label: 'THE HUNTERS',
        hintDirection: 'left',
        minX: 0,
        maxX: 95,
        minZ: 556,
        maxZ: 688,
        targetLevelId: 'gridlock_hunters_truck',
        targetSpawn: { x: 1085, y: 0, z: 626 },
        targetFacing: FacingDirection.Left,
        requireUnlocked: true,
      },
      {
        id: 'portal_sloan_exit',
        label: 'STAGE EXIT',
        hintDirection: 'right',
        minX: 1140,
        maxX: 1280,
        minZ: 556,
        maxZ: 688,
        targetLevelId: 'sloan_tower_blockade',
        targetSpawn: { x: 165, y: 0, z: 622 },
        targetFacing: FacingDirection.Right,
        requireUnlocked: true,
        isNextStageExit: true,
      },
    ],
    backgroundPanels: [
      {
        id: 'panel_sloan_tower_blockade',
        assetId: STAGE_ASSET_IDS.sloanTowerBlockade,
        worldX: 0,
        worldY: 0,
        width: 1280,
        height: 720,
      },
    ],
    parallaxLayers: [],
    encounterZones: [],
  };
}



