import { EntityKind, FacingDirection, Faction, Rect, Vec2, Vec3 } from './types';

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
  /** Outgoing pose snapshot used for crisp real-time 60fps in-between blending */
  prevAssetId: string | null;
  prevFrameIndex: number;
  prevSourceRect: Rect | null;
  prevOffsetX: number;
  prevOffsetY: number;
  /** Remaining duration of the current in-between blend window (seconds) */
  transitionTimer: number;
  /** Total duration of the current in-between blend window (seconds) */
  transitionDuration: number;
  /** True when the current transition is a fast combat strike smear */
  transitionIsStrike: boolean;
  /** Continuous 60fps phase accumulator for smooth stride bob & organic idle breathing */
  locomotionPhase: number;
  /** Smoothed kinetic body lean angle (radians) during walks, runs, and retreats */
  leanAngle: number;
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

export type EnemyCombatMood =
  | 'MOOD_CONFIDENT'
  | 'MOOD_AGGRESSIVE'
  | 'MOOD_FRUSTRATED'
  | 'MOOD_WOUNDED'
  | 'MOOD_OUTNUMBERED';

export interface EntityAIState {
  archetypeId: string;
  behaviorState:
    | 'idle'
    | 'patrol'
    | 'approach'
    | 'reposition'
    | 'windup'
    | 'attack'
    | 'recover'
    | 'hurt'
    | 'stagger'
    | 'knockdown'
    | 'get_up'
    | 'defend'
    | 'retreat'
    | 'taunt'
    | 'feint'
    | 'glance_back'
    | 'scramble'
    | 'miss_recovery';
  stateTimer: number;
  hasAttackToken: boolean;
  targetZOffset: number;
  queuedMoveId: string | null;
  /** Dynamic combat personality mood (used by The Greaser & advanced fighters) */
  combatMood?: EnemyCombatMood;
  /** Active defense variant when behaviorState === 'defend' */
  defendType?: 'roll' | 'guard' | null;
  /** Remaining seconds during which STATE_DEFEND is disabled (e.g. MOOD_FRUSTRATED) */
  defendDisabledTimer?: number;
  /** Cooldown between consecutive defensive reactions */
  defendCooldown?: number;
  /** Consecutive missed attacks (2+ triggers MOOD_FRUSTRATED) */
  consecutiveWhiffs?: number;
  /** Remaining strikes in an aggressive 2-to-3 hit combo chain */
  comboChainRemaining?: number;
  /** Cooldown before next periodic confident taunt */
  tauntCooldown?: number;
  /** Whether the quick glance-back for backup animation has played since becoming outnumbered */
  glanceBackDone?: boolean;
  /** Lateral Z circling direction & timer for MOOD_CONFIDENT */
  circleDirZ?: number;
  circleTimer?: number;
  /** Recent hit aggression timer (MOOD_AGGRESSIVE after landing a hit) */
  recentHitTimer?: number;
  /** Tracks recent heavy attack whiff by Richard for retreat/punish response */
  playerWhiffedHeavyTimer?: number;
  /** Brief anti-stunlock poise window after snapping back from STATE_HURT */
  antiStunlockTimer?: number;
  /** One-time Desperation Mode flag (< 30% HP, persists until defeat) for ENEMY_JUNKIE_01 */
  desperationActive?: boolean;
  /** True when the enemy's most recent completed attack whiffed (triggers miss recovery) */
  lastAttackMissed?: boolean;
  /** Remaining duration of STAGGER state interrupting movement & attacks */
  staggerTimer?: number;
  /** Remaining duration of GET_UP recovery animation after knockdown */
  getUpTimer?: number;
  /** Sub-step index for Attack C — Double Scramble (2 impulses + pre-attack pause) */
  scrambleStep?: number;
  /** Cooldown between panic retreats */
  retreatCooldown?: number;
  /** Consecutive unblocked hits taken recently (used to trigger STAGGER) */
  consecutiveHitsTaken?: number;
  /** Decay timer for consecutiveHitsTaken */
  hitChainDecayTimer?: number;
  /** Flag enabling desperate sprint animation during approach/retreat */
  isSprinting?: boolean;
  /** Spawn anchor X used for tight horizontal patrol radius (GIRL_ENEMY) */
  spawnOriginX?: number;
  /** Patrol horizontal pacing direction (+1 or -1) */
  patrolDir?: number;
  /** Whether the enemy has spotted Richard and entered hostile aggro state */
  hasAggro?: boolean;
  /** Erratic rushdown burst sub-state (dash / micro-pause / juke feint) */
  burstPhase?: 'dash' | 'pause' | 'feint';
  /** Remaining time in current erratic rushdown burst phase */
  burstTimer?: number;
  /** Lateral Z direction for brief feint/juke */
  feintDirZ?: number;
  /** Queued multi-hit combo string (e.g. jab -> jab -> claw) */
  comboQueue?: string[];
  /** Remaining distance in pixels for post-stagger quick back-step retreat */
  retreatDistanceRemaining?: number;
  /** Minimum 1.5s cooldown timer between Z-axis direction changes to prevent vertical jitter */
  zDecisionCooldown?: number;
  /** Currently committed Z-axis travel direction (-1, 0, or +1) */
  committedDirZ?: number;
  /** Floor-clamped smooth Z target coordinate */
  smoothedTargetZ?: number;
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
      prevAssetId: null,
      prevFrameIndex: 0,
      prevSourceRect: null,
      prevOffsetX: 0,
      prevOffsetY: 0,
      transitionTimer: 0,
      transitionDuration: 0,
      transitionIsStrike: false,
      locomotionPhase: Math.random() * Math.PI * 2,
      leanAngle: 0,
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
