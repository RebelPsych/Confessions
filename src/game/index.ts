export { AssetRegistry } from './core/AssetRegistry';
export type {
  IllustratedAssetMetadata,
  LoadedImageEntry,
  SpriteSheetProcessingConfig,
} from './core/AssetRegistry';
export {
  createRichardAnimationSet,
  registerRichardCharacter,
  RICHARD_ANIMATION_SET_ID,
  RICHARD_ASSET_IDS,
  RICHARD_PUNCH_CONFIG,
  RICHARD_WALK_CONFIG,
} from './characters/richard';
export {
  createGirlAnimationSet,
  createJunkieAnimationSet,
  ENEMY_ARCHETYPE_IDS,
  ENEMY_ASSET_IDS,
  registerEnemyRoster,
} from './characters/enemies';
export {
  RACCOON_SPRITE_CONFIG,
  registerStageAssets,
  STAGE_ASSET_IDS,
} from './characters/stageAssets';
export { GAME_CONFIG } from './core/constants';
export { createEntity } from './core/Entity';
export type { CreateEntityParams, GameEntity } from './core/Entity';
export { EventBus } from './core/EventBus';
export type { GameEventMap } from './core/EventBus';
export { GameEngine } from './core/GameEngine';
export * from './core/types';

export { AnimationRegistry } from './systems/animation/AnimationRegistry';
export { AnimationSystem } from './systems/animation/AnimationSystem';
export type { AnimationClip, AnimationFrame, AnimationSet } from './systems/animation/AnimationTypes';

export { AudioSystem } from './systems/audio/AudioSystem';
export type { AudioChannel, AudioCueDefinition, AudioVolumeSettings } from './systems/audio/AudioTypes';

export { CombatSystem } from './systems/combat/CombatSystem';
export type { ActiveHitboxView, MoveDefinition, MoveHitboxOffset } from './systems/combat/CombatTypes';
export { MoveRegistry } from './systems/combat/MoveRegistry';

export { EnemyAISystem } from './systems/enemies/EnemyAISystem';
export { EnemyRegistry } from './systems/enemies/EnemyRegistry';
export type { EnemyArchetype, EnemySpawnRequest } from './systems/enemies/EnemyTypes';

export { RaccoonSequence } from './systems/events/RaccoonSequence';
export type { RaccoonPhase, RaccoonRenderView } from './systems/events/RaccoonSequence';

export { InputSystem } from './systems/input/InputSystem';
export { DEFAULT_KEY_BINDINGS, InputAction } from './systems/input/InputTypes';
export type { InputAxis, InputSnapshot, KeyBindingMap } from './systems/input/InputTypes';
export { KeyboardSource } from './systems/input/KeyboardSource';
export { TouchSource } from './systems/input/TouchSource';

export { LevelRegistry } from './systems/levels/LevelRegistry';
export { LevelSystem } from './systems/levels/LevelSystem';
export type {
  BackgroundPanelDefinition,
  EncounterZoneDefinition,
  LevelDefinition,
  ParallaxLayerDefinition,
} from './systems/levels/LevelTypes';

export { MenuSystem } from './systems/menus/MenuSystem';
export type { MenuStateSnapshot } from './systems/menus/MenuSystem';

export { Camera25D } from './systems/rendering/Camera25D';
export { ParticlePool } from './systems/rendering/ParticlePool';
export { RenderPipeline } from './systems/rendering/RenderPipeline';
