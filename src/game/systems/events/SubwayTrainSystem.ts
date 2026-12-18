import { EventBus } from '../../core/EventBus';
import { GameEntity } from '../../core/Entity';
import { EntityKind, FacingDirection } from '../../core/types';

export interface SubwayTrainCarSpec {
  /** 0 = Rear Car (Car 5), 1..3 = Middle Cars (Cars 4..2), 4 = Front Lead Car (Car 1) */
  index: number;
  carNumber: number;
  variant: 'rear' | 'mid_amber' | 'mid_flicker' | 'mid_velvet' | 'front';
  worldX: number;
  /** Left crop X in 1280x720 virtual image space */
  srcX: number;
  /** Visible stitched width in 1280x720 virtual space */
  width: number;
}

export interface SubwayCarDoorSeam {
  seamIndex: number;
  seamX: number;
  /** Right-end interior door X of the left car */
  leftDoorX: number;
  /** Left-end interior door X of the right car */
  rightDoorX: number;
}

export interface SubwayCarInteriorBounds {
  carIndex: number;
  minX: number;
  maxX: number;
}

/**
 * Single source of truth for the stitched 5-car cutaway subway train (`worldWidth: 5432`).
 * Each car connects right along the center of its accordion gangway bellows:
 * - Rear Car (`subwayCarRear`): 0..1166 (right bellows center at 1166)
 * - Middle Cars (`subwayCarMid`): 132..1166 -> 1034px each (3 distinct themed variants)
 * - Front Car (`subwayCarFront`): 116..1280 -> 1164px (left bellows center at 116)
 */
export const SUBWAY_TRAIN_LAYOUT = {
  worldWidth: 5432,
  floorZMin: 466,
  floorZMax: 522,
  rearInteriorMinX: 278,
  frontInteriorMaxX: 5165,
  frontCarBrakeTriggerX: 4320,
  frontExitDoorMinX: 4947,
  frontExitDoorMaxX: 5067,
  cars: [
    { index: 0, carNumber: 194, variant: 'rear', worldX: 0, srcX: 0, width: 1166 },
    { index: 1, carNumber: 195, variant: 'mid_amber', worldX: 1166, srcX: 132, width: 1034 },
    { index: 2, carNumber: 196, variant: 'mid_flicker', worldX: 2200, srcX: 132, width: 1034 },
    { index: 3, carNumber: 197, variant: 'mid_velvet', worldX: 3234, srcX: 132, width: 1034 },
    { index: 4, carNumber: 198, variant: 'front', worldX: 4268, srcX: 116, width: 1164 },
  ] as readonly SubwayTrainCarSpec[],
  /** Inter-car vestibule doors where the player dissolves into the bulkhead door and appears inside the next car */
  carDoors: [
    { seamIndex: 0, seamX: 1166, leftDoorX: 1068, rightDoorX: 1262 },
    { seamIndex: 1, seamX: 2200, leftDoorX: 2102, rightDoorX: 2296 },
    { seamIndex: 2, seamX: 3234, leftDoorX: 3136, rightDoorX: 3330 },
    { seamIndex: 3, seamX: 4268, leftDoorX: 4170, rightDoorX: 4364 },
  ] as readonly SubwayCarDoorSeam[],
  /** Walkable interior floor spans for each of the 5 subway cars */
  carInteriors: [
    { carIndex: 0, minX: 282, maxX: 1068 },
    { carIndex: 1, minX: 1262, maxX: 2102 },
    { carIndex: 2, minX: 2296, maxX: 3136 },
    { carIndex: 3, minX: 3330, maxX: 4170 },
    { carIndex: 4, minX: 4364, maxX: 5156 },
  ] as readonly SubwayCarInteriorBounds[],
} as const;

export type SubwayTrainPhase = 'inactive' | 'cruising' | 'braking' | 'stopped';

interface CarDoorTransitionState {
  seamIndex: number;
  direction: 1 | -1;
  phase: 'fade_out' | 'fade_in';
  timer: number;
  doorEntryX: number;
  doorExitX: number;
  targetZ: number;
}

export interface SubwayTrainRenderView {
  active: boolean;
  phase: SubwayTrainPhase;
  /** Current exterior tunnel scroll offset in virtual pixels */
  tunnelScrollX: number;
  /** Current train speed in virtual pixels/sec (1480 cruising -> 0 stopped) */
  speed: number;
  /** Normalized speed (0..1) for tunnel blur & strap sway */
  normalizedSpeed: number;
  /** Braking deceleration intensity (0..1) causing overhead straps to lean forward */
  brakeTilt: number;
  /** Subtle vertical rail-clack bounce offset in pixels while moving */
  railBounceY: number;
  /** Progress (0..1) of the District 3 · Velvet Access station pulling into view */
  stationArrivalProgress: number;
  /** Progress (0..1) of front metro exit doors sliding open once stopped */
  exitDoorsOpenProgress: number;
  /** Continuous clock for flickering fluorescent tubes and tunnel lights */
  elapsed: number;
  /** Player dissolve alpha (0..1) while passing through an inter-car doorway */
  playerDoorAlpha: number;
  /** Active doorway shimmer effect when dissolving into or out of a car end door */
  doorDissolve: {
    active: boolean;
    x: number;
    z: number;
    intensity: number;
  };
  /** When true, pulsing section-end arrows appear on unlocked car exit doors */
  showSectionArrows: boolean;
  /** Index (0..4) of the car the player is currently inside */
  activeCarIndex: number;
}

export interface SubwayTrainCallbacks {
  onCallout?: (text: string, x: number, y: number, z: number, color: string) => void;
  onStationArrived?: () => void;
}

/**
 * Coordinates the 5-Car Moving Subway Metro Train stage (`subway_metro_train`):
 * - Player boards at the rear car (Car 5) while the train speeds through the neon-lit tunnel.
 * - Between every car coupling, walking into the car-end doorway triggers a smooth door dissolve
 *   transition so the player never ghosts over the exterior cutaway bellows/background.
 * - Pulsing neon arrows mark each unlocked car section end, and clearing Car 1 brings the train
 *   to a braking halt at District 3 · Station Platform (`subway_exit_platform`).
 */
export class SubwayTrainSystem {
  private bus: EventBus;
  private active = false;
  private phase: SubwayTrainPhase = 'inactive';
  private tunnelScrollX = 0;
  private speed = 0;
  private brakeTimer = 0;
  private exitDoorsOpenProgress = 0;
  private elapsed = 0;
  private stationArrivedNotified = false;
  private carTransition: CarDoorTransitionState | null = null;
  private doorCooldown = 0;
  private activeCarIndex = 0;
  private cameraLockedLastFrame = false;

  static readonly CRUISE_SPEED = 1480;
  static readonly BRAKE_DURATION = 2.45;
  static readonly DOOR_FADE_OUT_DURATION = 0.22;
  static readonly DOOR_FADE_IN_DURATION = 0.24;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  reset(isSubwayTrainStage: boolean, alreadyCleared = false): void {
    this.active = isSubwayTrainStage;
    this.elapsed = 0;
    this.tunnelScrollX = 0;
    this.brakeTimer = 0;
    this.stationArrivedNotified = alreadyCleared;
    this.carTransition = null;
    this.doorCooldown = 0;
    this.activeCarIndex = 0;
    this.cameraLockedLastFrame = false;

    if (!isSubwayTrainStage) {
      this.phase = 'inactive';
      this.speed = 0;
      this.exitDoorsOpenProgress = 0;
      return;
    }

    if (alreadyCleared) {
      this.phase = 'stopped';
      this.speed = 0;
      this.exitDoorsOpenProgress = 1;
    } else {
      this.phase = 'cruising';
      this.speed = SubwayTrainSystem.CRUISE_SPEED;
      this.exitDoorsOpenProgress = 0;
    }
  }

  isActive(): boolean {
    return this.active;
  }

  isExitReady(): boolean {
    return this.active && this.phase === 'stopped' && this.exitDoorsOpenProgress >= 0.45;
  }

  isCarTransitionActive(): boolean {
    return this.active && this.carTransition !== null;
  }

  getPlayerDoorAlpha(): number {
    if (!this.active || !this.carTransition) return 1;
    if (this.carTransition.phase === 'fade_out') {
      const t = Math.min(1, this.carTransition.timer / SubwayTrainSystem.DOOR_FADE_OUT_DURATION);
      return Math.max(0, 1 - t * t);
    }
    const t = Math.min(1, this.carTransition.timer / SubwayTrainSystem.DOOR_FADE_IN_DURATION);
    return Math.min(1, 1 - (1 - t) * (1 - t));
  }

  static getCarIndexForX(x: number): number {
    const cars = SUBWAY_TRAIN_LAYOUT.cars;
    for (let i = cars.length - 1; i >= 0; i--) {
      if (x >= cars[i].worldX) {
        return i;
      }
    }
    return 0;
  }

  /**
   * Keeps all actors cleanly inside each car's interior floor (never ghosting over the
   * exterior accordion bellows between cars) and triggers smooth door dissolve transitions
   * whenever the player enters an unlocked car-end doorway.
   */
  constrainActorsAndHandleDoors(
    player: GameEntity | null,
    entities: GameEntity[],
    cameraLocked: boolean,
    moveInputX: number
  ): void {
    if (!this.active) return;
    this.cameraLockedLastFrame = cameraLocked;

    // Keep enemies strictly inside their assigned car's walkable interior
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.kind !== EntityKind.Enemy || e.combat.isDead) continue;
      const carIdx = SubwayTrainSystem.getCarIndexForX(e.position.x);
      const interior = SUBWAY_TRAIN_LAYOUT.carInteriors[carIdx];
      if (!interior) continue;
      if (e.position.x < interior.minX + 12) {
        e.position.x = interior.minX + 12;
        if (e.velocity.x < 0) e.velocity.x = 0;
      } else if (e.position.x > interior.maxX - 12) {
        e.position.x = interior.maxX - 12;
        if (e.velocity.x > 0) e.velocity.x = 0;
      }
    }

    if (!player || this.carTransition) return;

    const carIdx = SubwayTrainSystem.getCarIndexForX(player.position.x);
    this.activeCarIndex = carIdx;
    const interior = SUBWAY_TRAIN_LAYOUT.carInteriors[carIdx];
    if (!interior) return;

    // Right-end exit doorway of cars 0..3 -> dissolve into next car
    if (carIdx < SUBWAY_TRAIN_LAYOUT.carDoors.length) {
      const rightDoor = SUBWAY_TRAIN_LAYOUT.carDoors[carIdx];
      const approachingRightDoor = player.position.x >= rightDoor.leftDoorX - 6;
      if (approachingRightDoor) {
        if (!cameraLocked && this.doorCooldown <= 0 && (moveInputX > 0.15 || player.velocity.x > 12)) {
          this.startCarDoorTransition(rightDoor.seamIndex, 1, player);
          return;
        }
        player.position.x = Math.min(player.position.x, rightDoor.leftDoorX - 8);
        if (player.velocity.x > 0) player.velocity.x = 0;
      }
    }

    // Left-end doorway of cars 1..4 -> dissolve back into previous car
    if (carIdx > 0) {
      const leftDoor = SUBWAY_TRAIN_LAYOUT.carDoors[carIdx - 1];
      const approachingLeftDoor = player.position.x <= leftDoor.rightDoorX + 6;
      if (approachingLeftDoor) {
        if (!cameraLocked && this.doorCooldown <= 0 && (moveInputX < -0.15 || player.velocity.x < -12)) {
          this.startCarDoorTransition(leftDoor.seamIndex, -1, player);
          return;
        }
        player.position.x = Math.max(player.position.x, leftDoor.rightDoorX + 8);
        if (player.velocity.x < 0) player.velocity.x = 0;
      }
    }
  }

  private startCarDoorTransition(
    seamIndex: number,
    direction: 1 | -1,
    player: GameEntity
  ): void {
    const seam = SUBWAY_TRAIN_LAYOUT.carDoors[seamIndex];
    if (!seam) return;

    const doorEntryX = direction > 0 ? seam.leftDoorX - 4 : seam.rightDoorX + 4;
    const doorExitX = direction > 0 ? seam.rightDoorX + 26 : seam.leftDoorX - 26;
    const targetZ = Math.max(478, Math.min(506, player.position.z));

    this.carTransition = {
      seamIndex,
      direction,
      phase: 'fade_out',
      timer: 0,
      doorEntryX,
      doorExitX,
      targetZ,
    };
    player.velocity.x = 0;
    player.velocity.z = 0;
    player.facing = direction > 0 ? FacingDirection.Right : FacingDirection.Left;
    this.bus.emit('audio:cue', { cueId: 'subway_door_slide', volume: 0.48 });
  }

  update(
    dt: number,
    player: GameEntity | null,
    allTrainEncountersCleared: boolean,
    callbacks: SubwayTrainCallbacks
  ): void {
    if (!this.active) return;

    this.elapsed += dt;
    if (this.doorCooldown > 0) {
      this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    }

    // Step active inter-car door dissolve transition
    if (this.carTransition && player) {
      const tr = this.carTransition;
      tr.timer += dt;
      player.velocity.x = 0;
      player.velocity.z = 0;
      player.facing = tr.direction > 0 ? FacingDirection.Right : FacingDirection.Left;

      if (tr.phase === 'fade_out') {
        const t = Math.min(1, tr.timer / SubwayTrainSystem.DOOR_FADE_OUT_DURATION);
        // Gently step slightly into the recessed steel doorway as silhouette dissolves
        player.position.x = tr.doorEntryX + tr.direction * (14 * t);
        player.position.z += (tr.targetZ - player.position.z) * Math.min(1, dt * 10);
        if (t >= 1) {
          // Teleport cleanly across the solid exterior bellows onto the inside of the next car's door
          player.position.x = tr.doorExitX - tr.direction * 14;
          player.position.z = tr.targetZ;
          this.activeCarIndex = SubwayTrainSystem.getCarIndexForX(player.position.x);
          tr.phase = 'fade_in';
          tr.timer = 0;
        }
      } else {
        const t = Math.min(1, tr.timer / SubwayTrainSystem.DOOR_FADE_IN_DURATION);
        // Emerge smoothly out of the next car's entrance door onto the interior floor
        player.position.x = tr.doorExitX - tr.direction * (14 * (1 - t));
        player.position.z = tr.targetZ;
        if (t >= 1) {
          player.position.x = tr.doorExitX;
          this.activeCarIndex = SubwayTrainSystem.getCarIndexForX(player.position.x);
          this.carTransition = null;
          this.doorCooldown = 0.45;
        }
      }
    } else if (player) {
      this.activeCarIndex = SubwayTrainSystem.getCarIndexForX(player.position.x);
    }

    if (this.phase === 'cruising') {
      this.speed = SubwayTrainSystem.CRUISE_SPEED;
      this.tunnelScrollX += this.speed * dt;

      // Once player has cleared all 5 train cars and reached Car 1, pull into District 3!
      if (
        allTrainEncountersCleared &&
        (!player || player.position.x >= SUBWAY_TRAIN_LAYOUT.frontCarBrakeTriggerX)
      ) {
        this.phase = 'braking';
        this.brakeTimer = 0;
        this.bus.emit('audio:cue', { cueId: 'subway_brake', volume: 0.62 });
        if (player) {
          callbacks.onCallout?.(
            'PULLING INTO DISTRICT 3 · VELVET ACCESS',
            Math.min(5080, Math.max(4540, player.position.x + 80)),
            235,
            player.position.z,
            '#00e5ff'
          );
        }
      }
      return;
    }

    if (this.phase === 'braking') {
      this.brakeTimer += dt;
      const t = Math.min(1, this.brakeTimer / SubwayTrainSystem.BRAKE_DURATION);
      // Cubic ease-out deceleration to a smooth hydraulic rail halt
      const eased = 1 - Math.pow(1 - t, 3);
      this.speed = SubwayTrainSystem.CRUISE_SPEED * Math.max(0, 1 - eased);
      this.tunnelScrollX += this.speed * dt;

      if (t >= 1) {
        this.phase = 'stopped';
        this.speed = 0;
        this.bus.emit('audio:cue', { cueId: 'subway_chime', volume: 0.68 });
      }
      return;
    }

    if (this.phase === 'stopped') {
      this.speed = 0;
      if (this.exitDoorsOpenProgress < 1) {
        this.exitDoorsOpenProgress = Math.min(1, this.exitDoorsOpenProgress + dt * 1.15);
      }
      if (!this.stationArrivedNotified && this.exitDoorsOpenProgress >= 0.5) {
        this.stationArrivedNotified = true;
        callbacks.onCallout?.(
          'DISTRICT 3 · STEP ONTO PLATFORM ▲',
          5005,
          232,
          496,
          '#f5b841'
        );
        callbacks.onStationArrived?.();
      }
    }
  }

  getRenderView(): SubwayTrainRenderView {
    const normalizedSpeed = this.speed / SubwayTrainSystem.CRUISE_SPEED;
    const railBounceY =
      this.active && normalizedSpeed > 0.04
        ? (Math.sin(this.elapsed * 23) * 1.35 + Math.sin(this.elapsed * 9.5) * 0.85) *
          normalizedSpeed
        : 0;
    const brakeTilt =
      this.phase === 'braking'
        ? Math.sin(Math.min(1, this.brakeTimer / SubwayTrainSystem.BRAKE_DURATION) * Math.PI)
        : 0;
    const stationArrivalProgress =
      this.phase === 'stopped'
        ? 1
        : this.phase === 'braking'
          ? Math.max(0, Math.min(1, (this.brakeTimer / SubwayTrainSystem.BRAKE_DURATION - 0.18) / 0.82))
          : 0;

    const playerDoorAlpha = this.getPlayerDoorAlpha();
    const tr = this.carTransition;
    const doorDissolve = tr
      ? {
          active: true,
          x: tr.phase === 'fade_out' ? tr.doorEntryX + tr.direction * 6 : tr.doorExitX - tr.direction * 6,
          z: tr.targetZ,
          intensity: 1 - playerDoorAlpha,
        }
      : { active: false, x: 0, z: 0, intensity: 0 };

    return {
      active: this.active,
      phase: this.phase,
      tunnelScrollX: this.tunnelScrollX,
      speed: this.speed,
      normalizedSpeed,
      brakeTilt,
      railBounceY,
      stationArrivalProgress,
      exitDoorsOpenProgress: this.exitDoorsOpenProgress,
      elapsed: this.elapsed,
      playerDoorAlpha,
      doorDissolve,
      showSectionArrows: this.active && !this.cameraLockedLastFrame,
      activeCarIndex: this.activeCarIndex,
    };
  }
}
