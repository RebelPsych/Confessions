import { GAME_CONFIG } from '../../core/constants';
import { GameEntity } from '../../core/Entity';
import { EventBus } from '../../core/EventBus';
import { EntityKind, PerspectiveMode } from '../../core/types';
import { EnemySpawnRequest } from '../enemies/EnemyTypes';
import { Camera25D } from '../rendering/Camera25D';
import { LevelRegistry } from './LevelRegistry';
import {
  EncounterZoneDefinition,
  LevelDefinition,
  MidWaveAmbushDefinition,
  StagePortalDefinition,
} from './LevelTypes';

export interface LevelUpdateCallbacks {
  spawnEnemies: (requests: EnemySpawnRequest[]) => void;
  onWaveStarted?: (zone: EncounterZoneDefinition, waveIndex: number) => void;
  onAmbushTriggered?: (ambush: MidWaveAmbushDefinition) => void;
  onZoneCleared?: (zone: EncounterZoneDefinition, level: LevelDefinition) => void;
}

/**
 * Manages active stage loading, 2.5D walkable floor & downhill slope clamping,
 * enterable sub-area portals (such as the torn fence break into the Basketball
 * Court mini-game), encounter zone triggers, and 2D camera lock/unlock orchestration.
 */
export class LevelSystem {
  readonly registry: LevelRegistry;
  private bus: EventBus;
  private activeLevel: LevelDefinition;
  private completedZonesByLevel = new Map<string, Set<string>>();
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

  private getCompletedZonesFor(levelId: string): Set<string> {
    let set = this.completedZonesByLevel.get(levelId);
    if (!set) {
      set = new Set<string>();
      this.completedZonesByLevel.set(levelId, set);
    }
    return set;
  }

  getActiveLevel(): LevelDefinition {
    return this.activeLevel;
  }

  getCurrentZoneLabel(): string {
    return this.currentZoneLabel;
  }

  getCompletedZoneCount(): number {
    return this.getCompletedZonesFor(this.activeLevel.id).size;
  }

  isLevelCompleted(levelId: string): boolean {
    const level = this.registry.getLevel(levelId);
    if (!level) return false;
    return this.getCompletedZonesFor(levelId).size >= level.encounterZones.length;
  }

  isStageCleared(): boolean {
    return this.stageCleared;
  }

  /**
   * Fresh stage load (resets all completed zone progress across main alley & mini-games).
   */
  loadLevel(levelId: string, camera: Camera25D): LevelDefinition {
    const level = this.registry.getLevel(levelId) ?? this.registry.getDefaultLevel();
    this.activeLevel = level;
    this.completedZonesByLevel.clear();
    this.activeZone = null;
    this.activeWaveIndex = 0;
    this.zoneDefeatCount = 0;
    this.zoneAmbushTriggered = false;
    this.currentZoneLabel =
      level.id === 'confessions_alley' ? 'Outside Confessions' : level.title;
    this.stageCleared = false;

    const worldHeight = level.worldHeight ?? GAME_CONFIG.LOGICAL_HEIGHT;
    camera.setWorldBounds(0, level.worldWidth, 0, worldHeight);
    camera.unlock();
    camera.snapTo(level.playerSpawn.x, this.getDesiredCameraYAt(level.playerSpawn.x));

    this.bus.emit('level:loaded', {
      stageId: level.id,
      title: level.title,
    });

    return level;
  }

  /**
   * Marks any encounter zones whose trigger lies well behind a direct warp spawnX
   * as already cleared so Level Select warps into mid-stage sections start cleanly.
   */
  markZonesBeforeXCompleted(spawnX: number): void {
    const level = this.activeLevel;
    const completed = this.getCompletedZonesFor(level.id);
    for (let i = 0; i < level.encounterZones.length; i++) {
      const zone = level.encounterZones[i];
      if (zone.cameraLockMaxX < spawnX - 80) {
        completed.add(zone.id);
      }
    }
    if (level.id === 'confessions_alley') {
      this.currentZoneLabel =
        spawnX >= 7680
          ? 'Subway Tunnel Stop · Stairs'
          : spawnX >= 6400
            ? "Joe's Barber Shop · Block"
            : spawnX >= 4800
              ? 'Lower Street · Neon Strip'
              : spawnX >= 4096
                ? 'Back Alley · Fenced Descent'
                : 'Outside Confessions';
    } else if (level.id === 'subway_metro_train') {
      this.currentZoneLabel =
        spawnX >= 4268
          ? 'Subway Train · Car 1 (Front Cab)'
          : spawnX >= 3234
            ? 'Subway Train · Car 2 (Velvet Express)'
            : spawnX >= 2200
              ? 'Subway Train · Car 3 (Blackout Car)'
              : spawnX >= 1166
                ? 'Subway Train · Car 4 (Amber Car)'
                : 'Subway Train · Car 5 (Rear)';
    } else if (level.id === 'subway_exit_platform') {
      this.currentZoneLabel = 'District 3 · Station Platform';
    } else if (level.id === 'velvet_lounge_street') {
      this.currentZoneLabel = 'District 3 · Velvet Access';
    }
  }

  /**
   * Switches between connected areas (e.g. main alley <-> Basketball Court mini-game)
   * while preserving cleared encounter progress in both areas.
   */
  switchLevelPreserveProgress(
    levelId: string,
    camera: Camera25D,
    spawnX: number
  ): LevelDefinition {
    const level = this.registry.getLevel(levelId) ?? this.registry.getDefaultLevel();
    this.activeLevel = level;
    this.activeZone = null;
    this.activeWaveIndex = 0;
    this.zoneDefeatCount = 0;
    this.zoneAmbushTriggered = false;
    this.currentZoneLabel =
      level.id === 'basketball_court_minigame'
        ? 'Street Court · Mini-Game'
        : level.id === 'subway_metro_train'
          ? spawnX >= 4268
            ? 'Subway Train · Car 1 (Front Cab)'
            : 'Subway Train · Car 5 (Rear)'
          : level.id === 'subway_exit_platform'
            ? 'District 3 · Station Platform'
            : level.id === 'velvet_lounge_street'
              ? 'District 3 · Velvet Access'
              : level.id === 'velvet_grand_entrance'
                ? 'The Velvet Room · Grand Entrance'
                : level.id === 'velvet_grand_showroom'
                  ? 'The Velvet Room · Grand Showroom'
                  : level.id === 'velvet_sapphire_lounge'
                    ? 'The Velvet Room · Sapphire Lounge'
                    : level.id === 'velvet_vip_corridor'
                      ? 'The Velvet Room · VIP Corridor'
                      : level.id === 'velvet_backstage'
                        ? 'The Velvet Room · Backstage'
                        : level.id === 'industrial_butcher_room'
                          ? 'Industrial Zone · Cold Storage'
                          : level.id === 'industrial_freezer_hall'
                            ? 'Industrial Zone · Freezer Hall'
                            : level.id === 'industrial_chem_lab'
                              ? 'Industrial Zone · Chem Lab'
                              : level.id === 'industrial_sector_4'
                                ? 'Industrial Zone · Sector 4 Bay'
                                : level.id === 'industrial_vat_catwalk'
                                  ? 'Industrial Zone · Acid Vat Catwalk'
                                  : level.id === 'parking_garage'
                                    ? 'Parking Garage · Ramp Level'
                                    : level.id === 'gridlock_sniper_street'
                                      ? 'Gridlock · The Sniper Trap'
                                      : level.id === 'gridlock_hunters_truck'
                                        ? 'Gridlock · Bradley & Manning'
                                        : level.id === 'sloan_tower_blockade'
                                          ? 'Sloan Tower · Blockade'
                                          : spawnX >= 7680
                                            ? 'Subway Tunnel Stop · Stairs'
                                    : spawnX >= 6400
                                      ? "Joe's Barber Shop · Block"
                                      : spawnX >= 4096
                                        ? 'Back Alley · Fenced Descent'
                                        : 'Outside Confessions';

    const worldHeight = level.worldHeight ?? GAME_CONFIG.LOGICAL_HEIGHT;
    camera.setWorldBounds(0, level.worldWidth, 0, worldHeight);
    camera.unlock();
    camera.snapTo(spawnX, this.getDesiredCameraYAt(spawnX));

    this.bus.emit('level:loaded', {
      stageId: level.id,
      title: level.title,
    });

    return level;
  }

  /**
   * Computes the target vertical camera offset for downhill sections so the walkable
   * alley floor stays framed cleanly in the lower third of the 1280x720 viewport.
   */
  getDesiredCameraYAt(x: number): number {
    const level = this.activeLevel;
    const maxCamY = Math.max(
      0,
      (level.worldHeight ?? GAME_CONFIG.LOGICAL_HEIGHT) - GAME_CONFIG.LOGICAL_HEIGHT
    );
    if (maxCamY <= 0) return 0;

    const bounds = this.getFloorBoundsAt(x);
    return Math.max(0, Math.min(maxCamY, bounds.zMax - level.floorZMax));
  }

  /**
   * Returns whether a world X coordinate is inside a flat 2D side-view scene
   * (such as The Velvet Lounge entrance) or standard 2.5D brawler depth.
   */
  getPerspectiveModeAt(x: number): { mode: PerspectiveMode; laneZ?: number } {
    const zones = this.activeLevel.perspectiveZones;
    if (zones && zones.length > 0) {
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (x >= z.minX && x <= z.maxX) {
          return { mode: z.mode, laneZ: z.laneZ };
        }
      }
    }
    return { mode: '2.5d' };
  }

  /**
   * Checks whether the player has stepped into an active enterable stage portal
   * (such as the torn break in the chain-link fence, the open Velvet Lounge doors,
   * or the court exit back to the alley).
   */
  findTriggeredPortal(
    player: GameEntity,
    camera: Camera25D,
    moveZ = 0
  ): StagePortalDefinition | null {
    const portals = this.activeLevel.portals;
    if (!portals || portals.length === 0 || player.combat.isDead) return null;

    const locked = camera.isLocked() || this.activeZone !== null;
    const levelCompleted = this.isLevelCompleted(this.activeLevel.id);
    const px = player.position.x;
    const pz = player.position.z;

    for (let i = 0; i < portals.length; i++) {
      const portal = portals[i];
      if (portal.requireUnlocked && locked) continue;
      if (portal.requireAllEncountersCleared && !levelCompleted) continue;
      if (portal.requireMoveUp && moveZ > -0.25) continue;
      if (
        px >= portal.minX &&
        px <= portal.maxX &&
        pz >= portal.minZ &&
        pz <= portal.maxZ
      ) {
        return portal;
      }
    }

    return null;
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
   * Returns the walkable ground elevation Y at a world (x, z) point.
   * Supports elevated 2.5D stage decks (such as the Grand Showroom performance stage)
   * with smooth step/ramp transition along the stage edge.
   */
  getGroundHeightAt(x: number, z: number): number {
    const platforms = this.activeLevel.elevatedPlatforms;
    if (!platforms || platforms.length === 0) return 0;

    let highest = 0;
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      let h = p.elevationY;
      if (p.rampWidthX && p.rampWidthX > 0 && x < p.minX + p.rampWidthX) {
        const t = Math.max(0, Math.min(1, (x - p.minX) / p.rampWidthX));
        h = p.elevationY * t;
      }
      if (h > highest) {
        highest = h;
      }
    }
    return highest;
  }

  /**
   * Checks whether a 2.5D ground footprint overlaps any solid wall or environmental
   * obstacle so AI pathing can smoothly steer around props.
   */
  isFootprintBlocked(x: number, z: number, halfW = 24, halfD = 10): boolean {
    const level = this.activeLevel;
    if (x - halfW < 14 || x + halfW > level.worldWidth - 14) {
      return true;
    }

    const wallLeft = this.getFloorBoundsAt(x - halfW);
    const wallCenter = this.getFloorBoundsAt(x);
    const wallRight = this.getFloorBoundsAt(x + halfW);
    const effectiveZMin = Math.max(wallLeft.zMin, wallCenter.zMin, wallRight.zMin);
    const effectiveZMax = Math.min(wallLeft.zMax, wallCenter.zMax, wallRight.zMax);

    if (z - halfD < effectiveZMin || z + halfD > effectiveZMax) {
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
    const edgeMargin = lockBounds ? 18 : 14;
    const minX = (lockBounds ? lockBounds.minX : 0) + stageHalfW + edgeMargin;
    const maxX = (lockBounds ? lockBounds.maxX : level.worldWidth) - stageHalfW - edgeMargin;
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

    // Smoothly guide entities onto the crisp 2D sidewalk plane when inside a 2D scene
    const perspective = this.getPerspectiveModeAt(entity.position.x);
    if (perspective.mode === '2d' && perspective.laneZ !== undefined) {
      const diff = perspective.laneZ - entity.position.z;
      if (Math.abs(diff) <= 1.2) {
        entity.position.z = perspective.laneZ;
      } else {
        entity.position.z += diff * 0.24;
      }
      entity.velocity.z = 0;
    }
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
    callbacks: LevelUpdateCallbacks,
    deferZoneTriggers = false
  ): void {
    if (!player || this.stageCleared) return;

    const level = this.activeLevel;
    const completedZones = this.getCompletedZonesFor(level.id);

    // Check encounter zone activation when no encounter is currently locked
    if (!this.activeZone) {
      if (!deferZoneTriggers) {
        for (let i = 0; i < level.encounterZones.length; i++) {
          const zone = level.encounterZones[i];
          if (completedZones.has(zone.id)) continue;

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
              camera.lock(zone.cameraLockMinX, zone.cameraLockMaxX, zone.cameraLockY);
              this.bus.emit('camera:locked', {
                zoneId: zone.id,
                minX: zone.cameraLockMinX,
                maxX: zone.cameraLockMaxX,
              });
              callbacks.spawnEnemies(zone.waves[0]);
              callbacks.onWaveStarted?.(zone, 0);
            } else {
              completedZones.add(zone.id);
            }
            break;
          }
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
          callbacks.onWaveStarted?.(this.activeZone, this.activeWaveIndex);
        } else {
          const finishedZone = this.activeZone;
          completedZones.add(finishedZone.id);
          this.activeZone = null;
          camera.unlock();
          this.bus.emit('camera:unlocked', { zoneId: finishedZone.id });
          callbacks.onZoneCleared?.(finishedZone, level);
        }
      }
    }

    // Optional stage exit check once all zones in the main stage are complete
    if (
      level.stageExitX !== undefined &&
      !this.activeZone &&
      completedZones.size >= level.encounterZones.length &&
      player.position.x >= level.stageExitX
    ) {
      this.stageCleared = true;
      this.bus.emit('level:stageCleared', { stageId: level.id });
    }
  }
}
