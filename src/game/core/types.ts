export interface Vec2 {
  x: number;
  y: number;
}

/**
 * 2.5D World Coordinates:
 * - x: Horizontal scrolling axis (left -> right across the stage)
 * - y: Vertical elevation above the floor plane (0 = grounded, > 0 = airborne)
 * - z: Depth axis across the walkable 2.5D lane (floorZMin = back -> floorZMax = foreground)
 */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Box25D {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
}

export enum FacingDirection {
  Right = 1,
  Left = -1,
}

export enum Faction {
  Player = 'player',
  Enemy = 'enemy',
  Neutral = 'neutral',
}

export enum EntityKind {
  Player = 'player',
  Enemy = 'enemy',
  Prop = 'prop',
}

export enum GameScreenState {
  Title = 'TITLE',
  Playing = 'PLAYING',
  Paused = 'PAUSED',
  StageClear = 'STAGE_CLEAR',
  GameOver = 'GAME_OVER',
}

export enum TouchControlsMode {
  Auto = 'auto',
  AlwaysOn = 'always_on',
  Off = 'off',
}

export interface GameSettings {
  muted: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  touchControlsMode: TouchControlsMode;
  showStageGuides: boolean;
}

export interface HudSnapshot {
  screen: GameScreenState;
  stageId: string;
  stageTitle: string;
  zoneLabel: string;
  cameraLocked: boolean;
  playerHp: number;
  playerMaxHp: number;
  playerFocus: number;
  playerMaxFocus: number;
  comboCount: number;
  score: number;
  activeEnemyCount: number;
  elapsedSeconds: number;
  showAdvanceCue: boolean;
}
