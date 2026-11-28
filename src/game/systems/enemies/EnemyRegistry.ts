import { createEntity, GameEntity } from '../../core/Entity';
import { EntityKind, FacingDirection, Faction } from '../../core/types';
import { EnemyArchetype, EnemySpawnRequest } from './EnemyTypes';

/**
 * Extensible EnemyRegistry holding enemy archetype definitions and factory methods.
 * No placeholder enemies are spawned by default; future chapters simply register
 * illustrated enemy archetypes here and reference them in LevelDefinition waves.
 */
export class EnemyRegistry {
  private archetypes = new Map<string, EnemyArchetype>();
  private spawnCounter = 0;

  registerArchetype(archetype: EnemyArchetype): void {
    this.archetypes.set(archetype.id, archetype);
  }

  getArchetype(id: string): EnemyArchetype | undefined {
    return this.archetypes.get(id);
  }

  listArchetypeIds(): string[] {
    return Array.from(this.archetypes.keys());
  }

  createEnemyEntity(request: EnemySpawnRequest): GameEntity | null {
    const archetype = this.archetypes.get(request.archetypeId);
    if (!archetype) return null;

    this.spawnCounter += 1;
    return createEntity({
      id: `enemy_${archetype.id}_${this.spawnCounter}`,
      label: archetype.label,
      kind: EntityKind.Enemy,
      faction: Faction.Enemy,
      position: { x: request.x, y: 0, z: request.z },
      facing: request.facing === -1 ? FacingDirection.Left : FacingDirection.Right,
      moveSpeedX: archetype.moveSpeedX,
      moveSpeedZ: archetype.moveSpeedZ,
      dimensions: archetype.dimensions,
      maxHp: archetype.maxHp,
      artworkAssetId: archetype.artworkAssetId,
      animationSetId: archetype.animationSetId,
      markerAccent: archetype.markerAccent,
      aiArchetypeId: archetype.id,
    });
  }
}
