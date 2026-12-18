import { AssetRegistry } from '../core/AssetRegistry';

export const STAGE_ASSET_IDS = {
  masterTile0: 'stage_master_tile_0',
  masterTile1: 'stage_master_tile_1',
  masterTile2: 'stage_master_tile_2',
  masterTile3: 'stage_master_tile_3',
  masterTile4: 'stage_master_tile_4',
  barberShopTile: 'stage_barber_shop_tile',
  subwayEntranceStage: 'stage_subway_entrance',
  masterTile5: 'stage_master_tile_5',
  velvetLoungeStreet: 'stage_velvet_lounge_street',
  alleyBasketballCourt: 'stage_alley_basketball_court',
  velvetGrandEntrance: 'stage_velvet_grand_entrance',
  velvetGrandShowroom: 'stage_velvet_grand_showroom',
  velvetSapphireLounge: 'stage_velvet_sapphire_lounge',
  velvetVipCorridor: 'stage_velvet_vip_corridor',
  velvetBackstage: 'stage_velvet_backstage',
  industrialButcherRoom: 'stage_industrial_butcher_room',
  industrialFreezerHall: 'stage_industrial_freezer_hall',
  industrialChemLab: 'stage_industrial_chem_lab',
  industrialSector4: 'stage_industrial_sector_4',
  industrialVatCatwalk: 'stage_industrial_vat_catwalk',
  velvetShowroomDancerLeft: 'prop_velvet_showroom_dancer_left',
  velvetShowroomDancerRight: 'prop_velvet_showroom_dancer_right',
  velvetShowroomSmokingTables: 'prop_velvet_showroom_smoking_tables',
  velvetShowroomMoneyCrowd: 'prop_velvet_showroom_money_crowd',
  raccoonSheet: 'prop_raccoon_escape_sheet',
  streetRatSheet: 'prop_street_rat_sheet',
  blowingTrashSheet: 'prop_blowing_trash_sheet',
  subwayTunnelBg: 'stage_subway_tunnel_bg',
  subwayCarRear: 'stage_subway_car_rear',
  subwayCarMid: 'stage_subway_car_mid',
  subwayCarFront: 'stage_subway_car_front',
  subwayExitPlatform: 'stage_subway_exit_platform',
  evelynLeanSheet: 'npc_evelyn_lean_sheet',
  evelynCigSheet: 'npc_evelyn_cig_sheet',
  evelynLightSheet: 'npc_evelyn_light_sheet',
  parkingGarage: 'stage_parking_garage',
  gridlockBusyStreet: 'stage_gridlock_busy_street',
  sloanTowerBlockade: 'stage_sloan_tower_blockade',
  rooftopSniperEvelyn: 'prop_rooftop_sniper_evelyn_sheet',
  huntersPickupTruck: 'prop_hunters_pickup_truck',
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
 * The Velvet Room screens (Grand Entrance + Section 2 Stages with animated dancers,
 * money-waving crowds & foreground smoking tables), and the isolated 6-frame raccoon sheet.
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
      id: STAGE_ASSET_IDS.barberShopTile,
      src: '/src/assets/images/barber_street_clean_1797267200565.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.subwayEntranceStage,
      src: '/assets/aistudio/subway_entrance_6c815313.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.masterTile5,
      src: '/src/assets/images/stage_tile_5.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.velvetLoungeStreet,
      src: '/assets/aistudio/419e4eb3-2f7d-4b2d-beec-2089dab76686_f9ab726c.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.alleyBasketballCourt,
      src: '/src/assets/images/basketball_court_arena.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.velvetGrandEntrance,
      src: '/assets/aistudio/velvet_grand_entrance_scaled.png',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.velvetGrandShowroom,
      src: '/assets/aistudio/image_cf17663e.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.velvetSapphireLounge,
      src: '/assets/aistudio/velvet_sapphire_lounge.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.velvetVipCorridor,
      src: '/assets/aistudio/velvet_vip_corridor.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.velvetBackstage,
      src: '/assets/aistudio/velvet_backstage.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.industrialButcherRoom,
      src: '/assets/aistudio/2dec4060-5b76-4ed1-86ca-cd5470fb1803_64da7d6f.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.industrialFreezerHall,
      src: '/assets/aistudio/Gemini_Generated_Image_cmfm5qcmfm5qcmfm_e83d37b7.jpeg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.industrialChemLab,
      src: '/assets/aistudio/Gemini_Generated_Image_dajzqfdajzqfdajz_30c298dd.jpeg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.industrialSector4,
      src: '/assets/aistudio/Gemini_Generated_Image_pb658spb658spb65_99caafbe.jpeg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.industrialVatCatwalk,
      src: '/assets/aistudio/Gemini_Generated_Image_73u3g473u3g473u3_c55a5abc.jpeg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.velvetShowroomDancerLeft,
      src: '/assets/aistudio/velvet_dancer_left_clean.png',
      category: 'prop',
      spriteSheet: {
        frameCount: 12,
        frameDetection: 'grid',
        gridCols: 12,
        gridRows: 1,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: STAGE_ASSET_IDS.velvetShowroomDancerRight,
      src: '/assets/aistudio/velvet_dancer_right_clean.png',
      category: 'prop',
      spriteSheet: {
        frameCount: 12,
        frameDetection: 'grid',
        gridCols: 12,
        gridRows: 1,
        normalizeGroundAnchor: true,
      },
    },
    {
      id: STAGE_ASSET_IDS.velvetShowroomSmokingTables,
      src: '/assets/aistudio/velvet_smoking_tables_clean.png',
      category: 'prop',
      spriteSheet: {
        frameCount: 8,
        frameDetection: 'grid',
        gridCols: 4,
        gridRows: 2,
      },
    },
    {
      id: STAGE_ASSET_IDS.velvetShowroomMoneyCrowd,
      src: '/assets/aistudio/velvet_money_crowd_clean.png',
      category: 'prop',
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
    {
      id: STAGE_ASSET_IDS.streetRatSheet,
      src: '/assets/aistudio/6944c728-2a6c-4c77-b040-5e3176e210d6_0b8f8f0c.webp',
      category: 'prop',
    },
    {
      id: STAGE_ASSET_IDS.blowingTrashSheet,
      src: '/assets/aistudio/72b11708-868d-446e-9b7d-a4fcb60ff3db_7501ba9c.webp',
      category: 'prop',
    },
    {
      id: STAGE_ASSET_IDS.subwayTunnelBg,
      src: '/assets/aistudio/4c34f798-8b05-4aaa-803e-c5bcbd566c58_33abc68a.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.subwayCarRear,
      src: '/assets/aistudio/7b179334-51ed-4290-af93-b025989072c6_372b048f.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.subwayCarMid,
      src: '/assets/aistudio/a97404eb-3475-4636-9ab6-53d007fe8ef4_73e5bf61.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.subwayCarFront,
      src: '/assets/aistudio/bb69128f-2a32-435d-b5c8-45cfc3da774b_17102d2f.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.subwayExitPlatform,
      src: '/assets/aistudio/6a49851a-d90d-4490-836e-123b95d00314_04a399d8.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.evelynLeanSheet,
      src: '/assets/aistudio/3d607da8-deda-4942-8740-53bd6fd71842_27a27902.webp',
      category: 'prop',
    },
    {
      id: STAGE_ASSET_IDS.evelynCigSheet,
      src: '/assets/aistudio/79f76af9-eeaf-4869-a20a-caf694e2cf8a_7389cb78.webp',
      category: 'prop',
    },
    {
      id: STAGE_ASSET_IDS.evelynLightSheet,
      src: '/assets/aistudio/fe50d42a-3c44-405c-aa47-57144248867b_85f7c2c9.webp',
      category: 'prop',
    },
    {
      id: STAGE_ASSET_IDS.parkingGarage,
      src: '/assets/aistudio/1796840772177_fccb3061.jpg',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.gridlockBusyStreet,
      src: '/assets/aistudio/fb597e59-789a-442d-98a3-d75daaea4694_a6515f7b.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.sloanTowerBlockade,
      src: '/assets/aistudio/5f920f99-eeb6-43a0-a1d9-27dde8c6c129_60972133.webp',
      category: 'environment',
    },
    {
      id: STAGE_ASSET_IDS.rooftopSniperEvelyn,
      src: '/assets/aistudio/rooftop_sniper_evelyn_clean.png',
      category: 'prop',
      spriteSheet: {
        frameCount: 12,
        frameDetection: 'grid',
        gridCols: 4,
        gridRows: 3,
      },
    },
    {
      id: STAGE_ASSET_IDS.huntersPickupTruck,
      src: '/assets/aistudio/hunters_truck_clean.png',
      category: 'prop',
    },
  ]);
}
