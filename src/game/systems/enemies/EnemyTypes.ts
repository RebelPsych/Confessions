import { EntityDimensions } from '../../core/Entity';

export interface EnemyArchetype {
  id: string;
  label: string;
  maxHp: number;
  moveSpeedX: number;
  moveSpeedZ: number;
  dimensions: EntityDimensions;
  /** Asset ID in AssetRegistry once illustrated enemy artwork is created */
  artworkAssetId: string | null;
  animationSetId: string;
  /** Preferred combat engagement distance along X */
  engageRangeX: number;
  /** Allowable Z difference to execute an attack */
  engageRangeZ: number;
  /** Visible telegraph duration before launching an attack */
  windupSeconds: number;
  /** Recovery pause after completing an attack */
  recoverySeconds: number;
  /** Ordered list of move IDs registered in MoveRegistry */
  movePool: string[];
  markerAccent: string;
}

export interface EnemySpawnRequest {
  archetypeId: string;
  x: number;
  z: number;
  facing?: 1 | -1;
}
