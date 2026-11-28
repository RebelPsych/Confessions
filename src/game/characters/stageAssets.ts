import { AssetRegistry } from '../core/AssetRegistry';

export const STAGE_ASSET_IDS = {
  masterTile0: 'stage_master_tile_0',
  masterTile1: 'stage_master_tile_1',
  masterTile2: 'stage_master_tile_2',
  masterTile3: 'stage_master_tile_3',
  masterTile4: 'stage_master_tile_4',
  masterTile5: 'stage_master_tile_5',
  alleyBasketballCourt: 'stage_alley_basketball_court',
  velvetGrandEntrance: 'stage_velvet_grand_entrance',
  velvetGrandShowroom: 'stage_velvet_grand_showroom',
  raccoonSheet: 'prop_raccoon_escape_sheet',
} as const;

export const RACCOON_SPRITE_CONFIG = {
  src: '/src/assets/images/raccoon_sprite_sheet_1795827291575.jpg',
  frameCount: 6,
  /** Scaled proportionally (~68px tall) beside ~250px Richard and the green dumpster */
  renderScale: 0.37,
} as const;

/**
 * Registers the unified, color-harmonized continuous panorama tiles
 * (Confessions -> Loading Dock -> Overpass -> Cross-Street -> Fenced Court Descent ->
 * Lower Street -> The Velvet Lounge Entrance), the standalone Basketball Court arena,
 * The Velvet Room screens, and the isolated 6-frame raccoon sheet.
 */
export function registerStageAssets(assets: AssetRegistry): void {
  void assets.registerBatch([
    {
      id: STAGE_ASSET_IDS.masterTile0,
      src: '/src/assets/images/stage_tile_0.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.masterTile1,
      src: '/src/assets/images/stage_tile_1.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.masterTile2,
      src: '/src/assets/images/stage_tile_2.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.masterTile3,
      src: '/src/assets/images/stage_tile_3.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.masterTile4,
      src: '/src/assets/images/straight_street_section_1795861506589.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.masterTile5,
      src: '/src/assets/images/stage_tile_5.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.alleyBasketballCourt,
      src: '/src/assets/images/basketball_court_arena.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.velvetGrandEntrance,
      src: '/assets/aistudio/1795864352349_555d98e7.jpg',
      category: 'environment',
      sourceCropBottomRatio: 84 / 1536,
    },
    {
      id: STAGE_ASSET_IDS.velvetGrandShowroom,
      src: '/assets/aistudio/1795864389001_c1e4a3db.jpg',
      category: 'environment',
      sourceCropBottomRatio: 84 / 1536,
    },
    {
      id: STAGE_ASSET_IDS.raccoonSheet,
      src: RACCOON_SPRITE_CONFIG.src,
      category: 'prop',
      pivotX: 0.5,
      pivotY: 1.0,
      renderScale: RACCOON_SPRITE_CONFIG.renderScale,
      spriteSheet: {
        frameCount: RACCOON_SPRITE_CONFIG.frameCount,
        stripAxis: 'horizontal',
        frameDetection: 'islands_2d',
        islandSortOrder: 'row_first',
        horizontalAnchor: 'bounds_center',
        removeExteriorWhiteBackground: true,
        normalizeGroundAnchor: true,
      },
    },
  ]);
}
