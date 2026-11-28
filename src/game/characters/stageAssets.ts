import { AssetRegistry } from '../core/AssetRegistry';

export const STAGE_ASSET_IDS = {
  confessionsExterior: 'stage_confessions_exterior',
  alleyStretchOne: 'stage_alley_stretch_1',
  alleyStretchTwo: 'stage_alley_stretch_2',
  alleyStretchThree: 'stage_alley_stretch_3',
  alleyFenceDescent: 'stage_alley_fence_descent',
  alleyLowerStreet: 'stage_alley_lower_street',
  alleyBasketballCourt: 'stage_alley_basketball_court',
  raccoonSheet: 'prop_raccoon_escape_sheet',
} as const;

export const RACCOON_SPRITE_CONFIG = {
  src: '/src/assets/images/raccoon_sprite_sheet_1795827291575.jpg',
  frameCount: 6,
  /** Scaled proportionally (~68px tall) beside ~250px Richard and the green dumpster */
  renderScale: 0.37,
} as const;

/**
 * Registers the illustrated Confessions Club exterior, continuous stitched
 * side-scrolling & descending alley panels, standalone Basketball Court arena,
 * and the isolated 6-frame raccoon sheet.
 */
export function registerStageAssets(assets: AssetRegistry): void {
  void assets.registerBatch([
    {
      id: STAGE_ASSET_IDS.confessionsExterior,
      src: '/assets/aistudio/file_00000000bdc481f58fe4bc67e98e5406_88d78c64.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.alleyStretchOne,
      src: '/src/assets/images/alley_panel_1_stitched.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.alleyStretchTwo,
      src: '/src/assets/images/alley_panel_2_stitched.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.alleyStretchThree,
      src: '/src/assets/images/alley_panel_3_stitched.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.alleyFenceDescent,
      src: '/src/assets/images/alley_panel_fence_stitched.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.alleyLowerStreet,
      src: '/src/assets/images/alley_panel_lower_stitched.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.alleyBasketballCourt,
      src: '/src/assets/images/basketball_court_arena.png',
      category: 'environment',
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
