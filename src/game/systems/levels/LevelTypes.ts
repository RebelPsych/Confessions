import { FacingDirection, PerspectiveMode, Vec3 } from '../../core/types';
import { EnemySpawnRequest } from '../enemies/EnemyTypes';

export interface BackgroundPanelDefinition {
  id: string;
  /** Registered illustrated environment asset ID */
  assetId: string;
  /** Horizontal starting world X coordinate for this panel */
  worldX: number;
  /** Optional vertical starting world Y coordinate (default 0) */
  worldY?: number;
  /** Horizontal world width of this panel in logical pixels */
  width: number;
  /** Optional vertical world height of this panel in logical pixels (default 720) */
  height?: number;
  /** Optional soft seam shadow width blended across the left edge */
  seamFeatherPx?: number;
}

export interface ParallaxLayerDefinition {
  id: string;
  /** Scroll factor relative to camera X (0 = fixed sky, 0.3 = distant, 1.0 = world plane) */
  scrollFactorX: number;
  /** Vertical baseline offset in logical pixels */
  offsetY: number;
  /** Registered illustrated backdrop image ID (null in foundation stage) */
  assetId: string | null;
  /** Rendering order (lower draws behind) */
  zOrder: number;
  /** Optional subtle guide tint for architectural foundation mode */
  guideOpacity?: number;
}

export interface MidWaveAmbushDefinition {
  /** Number of defeated enemies in this zone required before ambush enters */
  defeatCount: number;
  /** Enemies spawned when the threshold is reached */
  spawns: EnemySpawnRequest[];
  /** Optional world callout & audio cue triggered on entrance */
  calloutText?: string;
  audioCueId?: string;
}

export interface EncounterZoneDefinition {
  id: string;
  label: string;
  /** Player X coordinate that triggers this zone */
  triggerX: number;
  /** Horizontal camera lock boundaries while active */
  cameraLockMinX: number;
  cameraLockMaxX: number;
  /** Optional vertical camera lock offset while this zone is active */
  cameraLockY?: number;
  /** Waves of enemies spawned when this zone activates */
  waves: EnemySpawnRequest[][];
  /** Optional mid-fight reinforcement ambush (e.g. Knife Punk entering once half the punks are down) */
  midWaveAmbush?: MidWaveAmbushDefinition;
}

export interface BasketballCourtConfig {
  /** Horizontal bounds of the basketball court area */
  courtMinX: number;
  courtMaxX: number;
  courtMinZ: number;
  courtMaxZ: number;
  /** Initial resting/bouncing ball world position */
  ballSpawn: Vec3;
  /** Calibrated basket rim center world X */
  hoopRimX: number;
  /** Calibrated basket rim screen-projected Y */
  hoopRimScreenY: number;
  /** Calibrated Z-lane aligned directly with the painted key & hoop */
  hoopLaneZ: number;
  /** Allowed ±Z tolerance around hoopLaneZ to sink a basket */
  hoopLaneTolerance: number;
}

export interface StagePortalDefinition {
  id: string;
  label: string;
  /** Directional cue for the diegetic marker */
  hintDirection: 'up' | 'left' | 'right';
  /** Trigger bounds in world X/Z */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Destination level ID */
  targetLevelId: string;
  /** Player spawn position inside the destination level */
  targetSpawn: Vec3;
  /** Optional facing direction on arrival */
  targetFacing?: FacingDirection;
  /** When true, portal is only active while no encounter camera lock is active */
  requireUnlocked?: boolean;
  /** When true, portal stays closed/locked until every encounter zone in the stage is cleared */
  requireAllEncountersCleared?: boolean;
  /** When true, player must press Up while standing at the doorway to enter */
  requireMoveUp?: boolean;
  /** When true, stepping into this exit cleanly completes the current stage while awaiting the next stage */
  isNextStageExit?: boolean;
}

export interface PerspectiveZoneDefinition {
  minX: number;
  maxX: number;
  mode: PerspectiveMode;
  /** Locked ground Z-plane used in crisp 2D side-view scenes (e.g. The Velvet Lounge facade) */
  laneZ?: number;
}

export interface FloorBoundaryPoint {
  /** World X coordinate (sorted ascending) */
  x: number;
  /** Minimum walkable Z (back wall / curb boundary at this X) */
  zMin: number;
  /** Optional maximum walkable Z override (defaults to level.floorZMax) */
  zMax?: number;
}

export interface StageObstacleDefinition {
  id: string;
  label: string;
  /** Solid 2.5D ground-plane blocking bounds in world coordinates */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /**
   * Optional jump-clearance height in logical pixels.
   * When omitted, the obstacle blocks at all elevations (walls, pillars, tall props).
   */
  height?: number;
}

export interface ElevatedPlatformDefinition {
  id: string;
  label: string;
  /** Walkable elevated deck bounds in world X/Z */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Elevation height in logical pixels above main floor (y = 0) */
  elevationY: number;
  /** Optional sloped step/ramp entry width along the left edge */
  rampWidthX?: number;
}

export interface LevelSelectEntry {
  id: string;
  stageId: string;
  name: string;
  subtitle: string;
  previewSrc: string;
  spawnX: number;
  spawnZ: number;
  cropBottomCaption?: boolean;
}

export interface LevelDefinition {
  id: string;
  title: string;
  subtitle: string;
  /** Total scrollable horizontal world width in logical pixels */
  worldWidth: number;
  /** Optional total scrollable vertical world height in logical pixels (default 720) */
  worldHeight?: number;
  /** 2.5D walkable floor plane Z bounds (in logical screen-projected Y coordinates) */
  floorZMin: number;
  floorZMax: number;
  /** Optional piecewise-linear walkable floor profile matching angled walls & downhill slopes */
  floorProfile?: FloorBoundaryPoint[];
  /** Optional solid environmental obstacles (dumpsters, steps, pillars, barrels, trash cans) */
  obstacles?: StageObstacleDefinition[];
  /** Optional elevated 2.5D combat platforms (e.g. Grand Showroom performance stage) */
  elevatedPlatforms?: ElevatedPlatformDefinition[];
  /** Optional interactive basketball court section config */
  basketballCourt?: BasketballCourtConfig;
  /** Optional enterable portals (e.g. break in chain-link fence into Basketball Court mini-game) */
  portals?: StagePortalDefinition[];
  /** Optional 2.5D <-> 2D perspective scene switches (e.g. 2D Velvet Lounge entrance facade) */
  perspectiveZones?: PerspectiveZoneDefinition[];
  /** Optional foreground velvet ropes & brass stanchions rendered in front of characters */
  foregroundVelvetRopes?: boolean;
  /** Optional Grand Showroom empty performance stage (no dancers), 3 poles & animated spotlights */
  grandShowroomStage?: boolean;
  /** Optional foreground cocktail tables, chairs & champagne buckets rendered in front of actors */
  foregroundShowroomTables?: boolean;
  /** Optional layered next-screen slot visible through an architectural hallway/archway */
  nextLayeredScreen?: {
    assetId?: string;
    archwayBounds: { x: number; y: number; width: number; height: number };
    label?: string;
  };
  playerSpawn: Vec3;
  /** Sequential side-scrolling & descending illustrated background panels */
  backgroundPanels?: BackgroundPanelDefinition[];
  parallaxLayers: ParallaxLayerDefinition[];
  encounterZones: EncounterZoneDefinition[];
  /** Optional 2.5D Z-depth visual perspective scaling from back wall (floorZMin) to foreground (floorZMax) */
  depthPerspective?: {
    minScale: number;
    maxScale: number;
  };
  /** Optional horizontal exit trigger X coordinate to clear the stage */
  stageExitX?: number;
}
