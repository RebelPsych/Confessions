import { Box25D } from '../../core/types';

export interface MoveHitboxOffset {
  /** Forward offset from entity center along facing direction */
  forwardOffset: number;
  /** Vertical offset above entity feet (y=0) */
  verticalOffset: number;
  width: number;
  height: number;
  /** Allowable |attacker.z - defender.z| depth tolerance */
  depthTolerance: number;
}

export interface MoveDefinition {
  id: string;
  label: string;
  animationClipId: string;
  isHeavy: boolean;
  /** Startup window before hitbox becomes active (seconds) */
  startup: number;
  /** Active hitbox duration (seconds) */
  active: number;
  /** Recovery window after hitbox ends (seconds) */
  recovery: number;
  /** Time after which a follow-up combo move may be chained */
  cancelAfter?: number;
  /** Next move ID if light attack is chained during cancel window */
  nextComboMoveId?: string;
  damage: number;
  focusCost?: number;
  focusGainOnHit?: number;
  knockbackX: number;
  knockbackY: number;
  knocksDown?: boolean;
  hitstunSeconds: number;
  hitstopMs: number;
  shakeTrauma: number;
  hitbox: MoveHitboxOffset;
}

export interface ActiveHitboxView {
  attackerId: string;
  moveId: string;
  box: Box25D;
}
