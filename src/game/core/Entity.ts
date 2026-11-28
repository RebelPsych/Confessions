import { EntityKind, FacingDirection, Faction, Vec2, Vec3 } from './types';

export interface EntityDimensions {
  width: number;
  height: number;
  depth: number;
}

export interface EntityRenderBinding {
  /** Registered illustrated sprite sheet or rig asset key (null until artwork is added) */
  artworkAssetId: string | null;
  /** Optional animation set identifier in AnimationRegistry */
  animationSetId: string;
  /** Render scale applied to illustrated artwork */
  scale: Vec2;
  /** Squash & stretch multiplier driven by animation/impacts */
  squashStretch: Vec2;
  /** Remaining seconds of white/crimson hit flash */
  hitFlashTimer: number;
  /** Accent tint used by foundation technical markers when artwork is not yet attached */
  markerAccent: string;
}

export interface EntityAnimationState {
  clipId: string;
  frameIndex: number;
  elapsed: number;
  finished: boolean;
  lastTriggeredFrame: number;
}

export interface EntityCombatState {
  hp: number;
  maxHp: number;
  focus: number;
  maxFocus: number;
  activeMoveId: string | null;
  moveElapsed: number;
  hasHitTargets: Set<string>;
  comboStep: number;
  comboResetTimer: number;
  hitstunTimer: number;
  invulnerableTimer: number;
  isKnockedDown: boolean;
  knockdownTimer: number;
  isDead: boolean;
  deathTimer: number;
}

export interface EntityAIState {
  archetypeId: string;
  behaviorState:
    | 'idle'
    | 'approach'
    | 'reposition'
    | 'windup'
    | 'attack'
    | 'recover'
    | 'hurt'
    | 'knockdown';
  stateTimer: number;
  hasAttackToken: boolean;
  targetZOffset: number;
  queuedMoveId: string | null;
}

export interface GameEntity {
  id: string;
  label: string;
  kind: EntityKind;
  faction: Faction;
  position: Vec3;
  velocity: Vec3;
  facing: FacingDirection;
  grounded: boolean;
  moveSpeedX: number;
  moveSpeedZ: number;
  jumpVelocity: number;
  dimensions: EntityDimensions;
  render: EntityRenderBinding;
  animation: EntityAnimationState;
  combat: EntityCombatState;
  ai: EntityAIState | null;
}

export interface CreateEntityParams {
  id: string;
  label: string;
  kind: EntityKind;
  faction: Faction;
  position: Vec3;
  facing?: FacingDirection;
  moveSpeedX?: number;
  moveSpeedZ?: number;
  jumpVelocity?: number;
  dimensions?: Partial<EntityDimensions>;
  maxHp?: number;
  maxFocus?: number;
  artworkAssetId?: string | null;
  animationSetId?: string;
  scale?: Vec2;
  markerAccent?: string;
  aiArchetypeId?: string;
}

export function createEntity(params: CreateEntityParams): GameEntity {
  const maxHp = params.maxHp ?? 100;
  const maxFocus = params.maxFocus ?? 100;
  return {
    id: params.id,
    label: params.label,
    kind: params.kind,
    faction: params.faction,
    position: { ...params.position },
    velocity: { x: 0, y: 0, z: 0 },
    facing: params.facing ?? FacingDirection.Right,
    grounded: params.position.y <= 0,
    moveSpeedX: params.moveSpeedX ?? 340,
    moveSpeedZ: params.moveSpeedZ ?? 210,
    jumpVelocity: params.jumpVelocity ?? 537,
    dimensions: {
      width: params.dimensions?.width ?? 76,
      height: params.dimensions?.height ?? 168,
      depth: params.dimensions?.depth ?? 34,
    },
    render: {
      artworkAssetId: params.artworkAssetId ?? null,
      animationSetId: params.animationSetId ?? 'default_fighter',
      scale: params.scale ? { ...params.scale } : { x: 1, y: 1 },
      squashStretch: { x: 1, y: 1 },
      hitFlashTimer: 0,
      markerAccent: params.markerAccent ?? '#c83a32',
    },
    animation: {
      clipId: 'idle',
      frameIndex: 0,
      elapsed: 0,
      finished: false,
      lastTriggeredFrame: -1,
    },
    combat: {
      hp: maxHp,
      maxHp,
      focus: maxFocus,
      maxFocus,
      activeMoveId: null,
      moveElapsed: 0,
      hasHitTargets: new Set<string>(),
      comboStep: 0,
      comboResetTimer: 0,
      hitstunTimer: 0,
      invulnerableTimer: 0,
      isKnockedDown: false,
      knockdownTimer: 0,
      isDead: false,
      deathTimer: 0,
    },
    ai: params.aiArchetypeId
      ? {
          archetypeId: params.aiArchetypeId,
          behaviorState: 'idle',
          stateTimer: 0,
          hasAttackToken: false,
          targetZOffset: 0,
          queuedMoveId: null,
        }
      : null,
  };
}
