import { GameEntity } from '../../core/Entity';
import { EventBus } from '../../core/EventBus';
import { EntityKind } from '../../core/types';
import { EnemySpawnRequest } from '../enemies/EnemyTypes';
import { Camera25D } from '../rendering/Camera25D';
import { LevelRegistry } from './LevelRegistry';
import { EncounterZoneDefinition, LevelDefinition, MidWaveAmbushDefinition } from './LevelTypes';

export interface LevelUpdateCallbacks {
  spawnEnemies: (requests: EnemySpawnRequest[]) => void;
  onAmbushTriggered?: (ambush: MidWaveAmbushDefinition) => void;
}

/**
 * Manages active stage loading, 2.5D walkable floor & world bounds clamping,
 * encounter zone triggers, camera lock/unlock orchestration, and wave progression.
 */
export class LevelSystem {
  readonly registry: LevelRegistry;
  private bus: EventBus;
  private activeLevel: LevelDefinition;
  private completedZones = new Set<string>();
  private activeZone: EncounterZoneDefinition | null = null;
  private activeWaveIndex = 0;
  private zoneDefeatCount = 0;
  private zoneAmbushTriggered = false;
  private currentZoneLabel = 'Outside Confessions';
  private stageCleared = false;

  constructor(bus: EventBus, registry = new LevelRegistry()) {
    this.bus = bus;
    this.registry = registry;
    this.activeLevel = this.registry.getDefaultLevel();
  }

  getActiveLevel(): LevelDefinition {
    return this.activeLevel;
  }

  getCurrentZoneLabel(): string {
    return this.currentZoneLabel;
  }

  getCompletedZoneCount(): number {
    return this.completedZones.size;
  }

  isStageCleared(): boolean {
    return this.stageCleared;
  }

  loadLevel(levelId: string, camera: Camera25D): LevelDefinition {
    const level = this.registry.getLevel(levelId) ?? this.registry.getDefaultLevel();
    this.activeLevel = level;
    this.completedZones.clear();
    this.activeZone = null;
    this.activeWaveIndex = 0;
    this.zoneDefeatCount = 0;
    this.zoneAmbushTriggered = false;
    this.currentZoneLabel = 'Outside Confessions';
    this.stageCleared = false;

    camera.setWorldBounds(0, level.worldWidth);
    camera.unlock();
    camera.snapTo(level.playerSpawn.x);

    this.bus.emit('level:loaded', {
      stageId: level.id,
      title: level.title,
    });

    return level;
  }

  /**
   * Evaluates the walkable 2.5D back-wall (zMin) and front-curb (zMax) bounds at a
   * given world X coordinate using piecewise-linear interpolation along floorProfile.
   */
  getFloorBoundsAt(x: number): { zMin: number; zMax: number } {
    const level = this.activeLevel;
    const profile = level.floorProfile;
    if (!profile || profile.length === 0) {
      return { zMin: level.floorZMin, zMax: level.floorZMax };
    }

    if (x <= profile[0].x) {
      return {
        zMin: profile[0].zMin,
        zMax: profile[0].zMax ?? level.floorZMax,
      };
    }

    const last = profile[profile.length - 1];
    if (x >= last.x) {
      return {
        zMin: last.zMin,
        zMax: last.zMax ?? level.floorZMax,
      };
    }

    for (let i = 0; i < profile.length - 1; i++) {
      const a = profile[i];
      const b = profile[i + 1];
      if (x >= a.x && x <= b.x) {
        const span = Math.max(0.0001, b.x - a.x);
        const t = (x - a.x) / span;
        const aMax = a.zMax ?? level.floorZMax;
        const bMax = b.zMax ?? level.floorZMax;
        return {
          zMin: a.zMin + (b.zMin - a.zMin) * t,
          zMax: aMax + (bMax - aMax) * t,
        };
      }
    }

    return { zMin: level.floorZMin, zMax: level.floorZMax };
  }

  /**
   * Checks whether a 2.5D ground footprint overlaps any solid wall or environmental
   * obstacle so AI pathing can smoothly steer around props.
   */
  isFootprintBlocked(x: number, z: number, halfW = 24, halfD = 10): boolean {
    const level = this.activeLevel;
    const wallLeft = this.getFloorBoundsAt(x - halfW);
    const wallCenter = this.getFloorBoundsAt(x);
    const wallRight = this.getFloorBoundsAt(x + halfW);
    const effectiveZMin = Math.max(wallLeft.zMin, wallCenter.zMin, wallRight.zMin);

    if (z - halfD < effectiveZMin) {
      return true;
    }

    const obstacles = level.obstacles;
    if (!obstacles || obstacles.length === 0) return false;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (
        x + halfW > obs.minX &&
        x - halfW < obs.maxX &&
        z + halfD > obs.minZ &&
        z - halfD < obs.maxZ
      ) {
        return true;
      }
    }

    return false;
  }

  constrainEntityToStage(entity: GameEntity, camera: Camera25D): void {
    const level = this.activeLevel;
    const stageHalfW = entity.dimensions.width * 0.5;
    // Tight realistic boot/stance footprint for crisp obstacle & wall collision
    const colliderHalfW = Math.max(20, entity.dimensions.width * 0.34);
    const colliderHalfD = Math.max(8, entity.dimensions.depth * 0.32);

    const lockBounds = camera.getLockBounds();
    const minX = (lockBounds ? lockBounds.minX : 0) + stageHalfW + 14;
    const maxX = (lockBounds ? lockBounds.maxX : level.worldWidth) - stageHalfW - 14;
    const obstacles = level.obstacles ?? [];

    const clampWorldAndWalls = () => {
      if (entity.position.x < minX) {
        entity.position.x = minX;
        if (entity.velocity.x < 0) entity.velocity.x = 0;
      } else if (entity.position.x > maxX) {
        entity.position.x = maxX;
        if (entity.velocity.x > 0) entity.velocity.x = 0;
      }

      // Evaluate back wall across entity stance width so shoulders/boots never clip angled walls
      const leftB = this.getFloorBoundsAt(entity.position.x - colliderHalfW);
      const midB = this.getFloorBoundsAt(entity.position.x);
      const rightB = this.getFloorBoundsAt(entity.position.x + colliderHalfW);
      const effectiveZMin = Math.max(leftB.zMin, midB.zMin, rightB.zMin) + colliderHalfD;
      const effectiveZMax = Math.min(leftB.zMax, midB.zMax, rightB.zMax);

      if (entity.position.z < effectiveZMin) {
        entity.position.z = effectiveZMin;
        if (entity.velocity.z < 0) entity.velocity.z = 0;
      } else if (entity.position.z > effectiveZMax) {
        entity.position.z = effectiveZMax;
        if (entity.velocity.z > 0) entity.velocity.z = 0;
      }
    };

    // Two-pass collision resolution: resolve solid obstacles along minimum penetration axis
    // and re-clamp to angled walls and stage bounds so actors slide cleanly without tunneling.
    for (let pass = 0; pass < 2; pass++) {
      clampWorldAndWalls();

      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        if (obs.height !== undefined && entity.position.y >= obs.height) {
          continue;
        }

        const entMinX = entity.position.x - colliderHalfW;
        const entMaxX = entity.position.x + colliderHalfW;
        const entMinZ = entity.position.z - colliderHalfD;
        const entMaxZ = entity.position.z + colliderHalfD;

        if (
          entMaxX <= obs.minX ||
          entMinX >= obs.maxX ||
          entMaxZ <= obs.minZ ||
          entMinZ >= obs.maxZ
        ) {
          continue;
        }

        const pushLeft = entMaxX - obs.minX;
        const pushRight = obs.maxX - entMinX;
        const pushUp = entMaxZ - obs.minZ;
        const pushDown = obs.maxZ - entMinZ;

        const minPushX = pushLeft < pushRight ? -pushLeft : pushRight;
        const minPushZ = pushUp < pushDown ? -pushUp : pushDown;

        if (Math.abs(minPushX) < Math.abs(minPushZ)) {
          entity.position.x += minPushX;
          if ((minPushX < 0 && entity.velocity.x > 0) || (minPushX > 0 && entity.velocity.x < 0)) {
            entity.velocity.x = 0;
          }
        } else {
          entity.position.z += minPushZ;
          if ((minPushZ < 0 && entity.velocity.z > 0) || (minPushZ > 0 && entity.velocity.z < 0)) {
            entity.velocity.z = 0;
          }
        }
      }
    }

    clampWorldAndWalls();
  }

  notifyEnemyDefeated(): void {
    if (this.activeZone) {
      this.zoneDefeatCount += 1;
    }
  }

  update(
    player: GameEntity | null,
    entities: GameEntity[],
    camera: Camera25D,
    callbacks: LevelUpdateCallbacks
  ): void {
    if (!player || this.stageCleared) return;

    const level = this.activeLevel;

    // Check encounter zone activation when no encounter is currently locked
    if (!this.activeZone) {
      for (let i = 0; i < level.encounterZones.length; i++) {
        const zone = level.encounterZones[i];
        if (this.completedZones.has(zone.id)) continue;

        if (player.position.x >= zone.triggerX) {
          this.currentZoneLabel = zone.label;
          this.bus.emit('level:zoneEntered', {
            zoneId: zone.id,
            label: zone.label,
          });

          if (zone.waves.length > 0) {
            this.activeZone = zone;
            this.activeWaveIndex = 0;
            this.zoneDefeatCount = 0;
            this.zoneAmbushTriggered = false;
            camera.lock(zone.cameraLockMinX, zone.cameraLockMaxX);
            this.bus.emit('camera:locked', {
              zoneId: zone.id,
              minX: zone.cameraLockMinX,
              maxX: zone.cameraLockMaxX,
            });
            callbacks.spawnEnemies(zone.waves[0]);
          } else {
            // Empty zone in foundation stage marks progression without locking the player
            this.completedZones.add(zone.id);
          }
          break;
        }
      }
    } else {
      // Mid-wave ambush check (e.g. Knife Punk entering once half the court punks are defeated)
      const ambush = this.activeZone.midWaveAmbush;
      if (ambush && !this.zoneAmbushTriggered && this.zoneDefeatCount >= ambush.defeatCount) {
        this.zoneAmbushTriggered = true;
        callbacks.spawnEnemies(ambush.spawns);
        callbacks.onAmbushTriggered?.(ambush);
      }

      // Progress waves inside an active locked encounter zone
      const livingEnemies = entities.filter(
        (entity) => entity.kind === EntityKind.Enemy && !entity.combat.isDead
      ).length;

      if (livingEnemies === 0) {
        this.activeWaveIndex += 1;
        if (this.activeWaveIndex < this.activeZone.waves.length) {
          callbacks.spawnEnemies(this.activeZone.waves[this.activeWaveIndex]);
        } else {
          const finishedZoneId = this.activeZone.id;
          this.completedZones.add(finishedZoneId);
          this.activeZone = null;
          camera.unlock();
          this.bus.emit('camera:unlocked', { zoneId: finishedZoneId });
        }
      }
    }

    // Optional stage exit check once all zones are complete
    if (
      level.stageExitX !== undefined &&
      !this.activeZone &&
      this.completedZones.size >= level.encounterZones.length &&
      player.position.x >= level.stageExitX
    ) {
      this.stageCleared = true;
      this.bus.emit('level:stageCleared', { stageId: level.id });
    }
  }
}
