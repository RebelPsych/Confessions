import { STAGE_ASSET_IDS } from '../../characters/stageAssets';
import { LevelDefinition } from './LevelTypes';

/**
 * Extensible LevelRegistry holding stage configurations.
 * Stage 1 opens outside the neon-lit Confessions club (safe intro playfield where
 * the raccoon leaps out of the dumpster and leads Richard rightward), then scrolls
 * seamlessly into two gritty Back Alley fighting arenas.
 */
export class LevelRegistry {
  private levels = new Map<string, LevelDefinition>();

  constructor() {
    this.registerLevel(createConfessionsAlleyStage());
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
    subtitle: 'Outside Confessions, Back Alley & Street Court',
    worldWidth: 5376,
    /** Fallback Z bounds; exact back-wall contour is defined by floorProfile */
    floorZMin: 506,
    floorZMax: 702,
    /**
     * Pixel-calibrated walkable floor back-wall profile matching:
     * - Confessions left wall & doorway steps -> open center alley courtyard -> right wall
     * - 90-degree brick loading-dock building corner (x=1280..1610)
     * - Continuous flat side-scrolling sidewalk & wet street (x=1610..4352)
     * - Open chain-link midnight basketball court (x=4352..5376) with angled right fence
     */
    floorProfile: [
      { x: 0, zMin: 634 },
      { x: 430, zMin: 626 },
      { x: 545, zMin: 604 },
      { x: 870, zMin: 604 },
      { x: 940, zMin: 632 },
      { x: 1280, zMin: 640 },
      { x: 1610, zMin: 566 },
      { x: 4350, zMin: 566 },
      { x: 4358, zMin: 506 },
      { x: 5158, zMin: 506 },
      { x: 5376, zMin: 534 },
    ],
    /**
     * Solid 2.5D environmental colliders preventing actors from walking through
     * walls, trash cans, doorway steps, dumpsters, barrels, pallets, overpass pier, or hoop pole.
     */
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
        id: 'obs_court_entry_wall_corner',
        label: 'Alley Brick Corner',
        minX: 4296,
        maxX: 4356,
        minZ: 492,
        maxZ: 570,
      },
      {
        id: 'obs_basketball_hoop_pole',
        label: 'Basketball Hoop Pole',
        minX: 5294,
        maxX: 5346,
        minZ: 496,
        maxZ: 572,
      },
    ],
    basketballCourt: {
      courtMinX: 4356,
      courtMaxX: 5340,
      courtMinZ: 508,
      courtMaxZ: 700,
      ballSpawn: { x: 4620, y: 0, z: 604 },
      hoopRimX: 5181,
      hoopRimScreenY: 212,
      hoopLaneZ: 564,
      hoopLaneTolerance: 34,
    },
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
        width: 1280,
      },
      {
        id: 'panel_alley_loading_dock',
        assetId: STAGE_ASSET_IDS.alleyStretchOne,
        worldX: 1024,
        width: 1280,
      },
      {
        id: 'panel_alley_overpass',
        assetId: STAGE_ASSET_IDS.alleyStretchTwo,
        worldX: 2048,
        width: 1280,
      },
      {
        id: 'panel_alley_cross_street',
        assetId: STAGE_ASSET_IDS.alleyStretchThree,
        worldX: 3072,
        width: 1280,
      },
      {
        id: 'panel_alley_basketball_court',
        assetId: STAGE_ASSET_IDS.alleyBasketballCourt,
        worldX: 4096,
        width: 1280,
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
        waves: [
          [
            { archetypeId: 'the_girl', x: 4160, z: 614, facing: -1 },
            { archetypeId: 'the_junkie', x: 4240, z: 670, facing: -1 },
            { archetypeId: 'the_girl', x: 3150, z: 658, facing: 1 },
          ],
        ],
      },
      {
        id: 'zone_basketball_court',
        label: 'Back Alley · Basketball Court',
        triggerX: 4410,
        cameraLockMinX: 4096,
        cameraLockMaxX: 5376,
        waves: [
          [
            { archetypeId: 'the_girl', x: 4960, z: 548, facing: -1 },
            { archetypeId: 'the_junkie', x: 5120, z: 618, facing: -1 },
            { archetypeId: 'the_girl', x: 5040, z: 674, facing: -1 },
            { archetypeId: 'the_junkie', x: 5210, z: 566, facing: -1 },
          ],
        ],
        midWaveAmbush: {
          defeatCount: 2,
          calloutText: 'KNIFE PUNK ENTERS!',
          audioCueId: 'knife_draw',
          spawns: [{ archetypeId: 'knife_punk', x: 5255, z: 626, facing: -1 }],
        },
      },
    ],
    stageExitX: 5240,
  };
}
