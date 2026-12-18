import { GameEntity } from '../../core/Entity';
import { FacingDirection } from '../../core/types';

export type BarberIntroPhase =
  | 'inactive'
  | 'cutting_inside'
  | 'alert_inside'
  | 'running_to_door'
  | 'running_outside'
  | 'stance_hold'
  | 'splash_showing'
  | 'fighting'
  | 'defeated';

export interface BarberEventRenderView {
  active: boolean;
  phase: BarberIntroPhase;
  /** World X/Z coordinates for the scripted pre-fight Barber actor */
  actorX: number;
  actorZ: number;
  actorFacing: FacingDirection;
  /** Scale multiplier (smaller inside shop window for interior depth) */
  actorScale: number;
  /** Which frame index on `barber_locomotion_clean.png` (0=snip/stance, 1=walkA, 2=walkB, 3=combat stance) */
  frameIndex: number;
  /** Whether the actor should be clipped inside the shop window glass */
  insideWindow: boolean;
  /** 0 = closed, 1 = swung wide open */
  doorOpenProgress: number;
  /** Barber pole continuous spin clock */
  poleSpinClock: number;
  /** Brief alert "!" above his head inside the shop */
  showAlertMark: boolean;
  /** Snip gleam intensity while cutting hair inside */
  snipClock: number;
}

export interface BarberEventCallbacks {
  onLockCamera: (minX: number, maxX: number) => void;
  onUnlockCamera: () => void;
  onRichardQuip: (text: string, x: number, y: number, z: number) => void;
  onAudioCue: (cueId: string, volume?: number) => void;
  onSpawnBarberBoss: (x: number, z: number) => void;
  onBossCleared: () => void;
  onBladeGlint?: (x: number, y: number, z: number, facing: FacingDirection) => void;
}

/**
 * Coordinates the Joe's Barber Shop street sequence in `confessions_alley` (worldX 6400..7680):
 * 1. Barber starts inside the glowing shop window cutting a customer's hair.
 * 2. When Richard walks onto the block (x >= 6815), Barber spots him, drops the haircut,
 *    runs to the shop door, bursts out onto the street, and strikes his iconic scissor-and-comb pose.
 * 3. Richard mutters "Whole town's trying to kill me", the Mini-Boss Splash Page slams on screen.
 * 4. Splash clears and the live Barber Mini-Boss fight begins!
 */
export class BarberEventSystem {
  private active = false;
  private phase: BarberIntroPhase = 'inactive';
  private phaseTimer = 0;
  private poleSpinClock = 0;
  private snipClock = 0;
  private doorOpenProgress = 0;

  // World coordinates on panel_barber_shop (worldX: 6400..7680)
  // Window spans roughly worldX 7128..7508, shop door sits at worldX ~6985
  private actorX = 7248;
  private actorZ = 500;
  private actorFacing: FacingDirection = FacingDirection.Right;
  private actorScale = 0.56;
  private frameIndex = 0;
  private bossEntityId: string | null = null;
  private completedOnce = false;

  static readonly PANEL_WORLD_X = 6400;
  static readonly TRIGGER_PLAYER_X = 6815;
  static readonly DOOR_WORLD_X = 6982;
  static readonly STANCE_WORLD_X = 7240;
  static readonly STANCE_WORLD_Z = 640;

  reset(isConfessionsAlley: boolean, preserveCompleted = false): void {
    this.active = isConfessionsAlley;
    this.poleSpinClock = 0;
    this.snipClock = 0;
    this.bossEntityId = null;

    if (!preserveCompleted) {
      this.completedOnce = false;
    }

    if (!isConfessionsAlley) {
      this.phase = 'inactive';
      this.doorOpenProgress = 0;
      return;
    }

    if (this.completedOnce) {
      this.phase = 'defeated';
      this.doorOpenProgress = 0.25;
      return;
    }

    this.phase = 'cutting_inside';
    this.phaseTimer = 0;
    this.actorX = 7248;
    this.actorZ = 500;
    this.actorFacing = FacingDirection.Right;
    this.actorScale = 0.56;
    this.frameIndex = 0;
    this.doorOpenProgress = 0;
  }

  isSplashShowing(): boolean {
    return this.active && this.phase === 'splash_showing';
  }

  isIntroBlockingControl(): boolean {
    return (
      this.active &&
      (this.phase === 'alert_inside' ||
        this.phase === 'running_to_door' ||
        this.phase === 'running_outside' ||
        this.phase === 'stance_hold' ||
        this.phase === 'splash_showing')
    );
  }

  isFightActiveOrPending(): boolean {
    return this.active && !this.completedOnce && this.phase !== 'inactive' && this.phase !== 'defeated';
  }

  isCompleted(): boolean {
    return this.completedOnce;
  }

  markCompleted(): void {
    this.completedOnce = true;
    this.phase = 'defeated';
    this.doorOpenProgress = 0.25;
  }

  registerSpawnedBossId(id: string): void {
    this.bossEntityId = id;
  }

  static readonly SPLASH_DURATION_SECONDS = 5.6;
  static readonly SPLASH_MIN_HOLD_SECONDS = 1.1;

  dismissSplash(callbacks: BarberEventCallbacks, force = false): void {
    if (!this.active || this.phase !== 'splash_showing') return;
    if (!force && this.phaseTimer < BarberEventSystem.SPLASH_MIN_HOLD_SECONDS) return;
    this.phase = 'fighting';
    this.phaseTimer = 0;
    callbacks.onAudioCue('ui_confirm', 0.6);
    callbacks.onSpawnBarberBoss(BarberEventSystem.STANCE_WORLD_X, BarberEventSystem.STANCE_WORLD_Z);
  }

  update(
    dt: number,
    player: GameEntity | null,
    entities: readonly GameEntity[],
    callbacks: BarberEventCallbacks
  ): void {
    if (!this.active) return;
    this.poleSpinClock += dt;
    this.snipClock += dt;

    if (this.phase === 'cutting_inside') {
      // Gently animate cutting hair behind the seated customer inside the shop window
      this.frameIndex = Math.floor(this.snipClock * 2.2) % 2 === 0 ? 0 : 3;
      this.actorX = 7242 + Math.sin(this.snipClock * 1.4) * 3;
      this.actorZ = 500;
      this.actorFacing = FacingDirection.Right;
      this.actorScale = 0.55;

      if (player && !player.combat.isDead && player.position.x >= BarberEventSystem.TRIGGER_PLAYER_X) {
        this.phase = 'alert_inside';
        this.phaseTimer = 0;
        this.actorFacing = FacingDirection.Left;
        callbacks.onLockCamera(6400, 7680);
        callbacks.onAudioCue('ui_select', 0.65);
      }
      return;
    }

    if (this.phase === 'alert_inside') {
      this.phaseTimer += dt;
      this.frameIndex = 3;
      this.actorFacing = FacingDirection.Left;
      if (this.phaseTimer >= 0.45) {
        this.phase = 'running_to_door';
        this.phaseTimer = 0;
      }
      return;
    }

    if (this.phase === 'running_to_door') {
      this.phaseTimer += dt;
      const t = Math.min(1, this.phaseTimer / 0.55);
      this.actorX = 7242 + (BarberEventSystem.DOOR_WORLD_X - 7242) * t;
      this.actorZ = 500;
      this.actorFacing = FacingDirection.Left;
      this.actorScale = 0.55 + t * 0.14;
      this.frameIndex = Math.floor(this.phaseTimer * 10) % 2 === 0 ? 1 : 2;
      if (t >= 0.65) {
        this.doorOpenProgress = Math.min(1, (t - 0.65) / 0.35);
      }
      if (t >= 1) {
        this.phase = 'running_outside';
        this.phaseTimer = 0;
        this.doorOpenProgress = 1;
        callbacks.onAudioCue('attack_whoosh', 0.55);
      }
      return;
    }

    if (this.phase === 'running_outside') {
      this.phaseTimer += dt;
      const t = Math.min(1, this.phaseTimer / 0.72);
      const ease = 1 - Math.pow(1 - t, 2);
      // Bursts out the shop door onto the street and dashes into his classic fighting spot on the right
      this.actorX =
        BarberEventSystem.DOOR_WORLD_X +
        (BarberEventSystem.STANCE_WORLD_X - BarberEventSystem.DOOR_WORLD_X) * ease;
      this.actorZ = 548 + (BarberEventSystem.STANCE_WORLD_Z - 548) * ease;
      this.actorScale = 0.78 + ease * 0.22;
      this.actorFacing = t < 0.88 ? FacingDirection.Right : FacingDirection.Left;
      this.frameIndex = Math.floor(this.phaseTimer * 11) % 2 === 0 ? 1 : 2;
      this.doorOpenProgress = Math.max(0.25, 1 - t * 0.75);

      if (t >= 1) {
        this.phase = 'stance_hold';
        this.phaseTimer = 0;
        this.actorX = BarberEventSystem.STANCE_WORLD_X;
        this.actorZ = BarberEventSystem.STANCE_WORLD_Z;
        this.actorScale = 1.0;
        this.actorFacing = FacingDirection.Left;
        this.frameIndex = 3; // Iconic comb-and-scissors fighting pose!
        if (player) {
          player.facing = FacingDirection.Right;
          callbacks.onRichardQuip(
            `"Whole town's trying to kill me"`,
            player.position.x + 20,
            262,
            player.position.z
          );
        }
        callbacks.onAudioCue('attack_heavy_whoosh', 0.6);
        callbacks.onBladeGlint?.(
          BarberEventSystem.STANCE_WORLD_X,
          0,
          BarberEventSystem.STANCE_WORLD_Z,
          FacingDirection.Left
        );
      }
      return;
    }

    if (this.phase === 'stance_hold') {
      this.phaseTimer += dt;
      this.frameIndex = 3;
      this.actorFacing = FacingDirection.Left;
      if (this.phaseTimer >= 0.82) {
        this.phase = 'splash_showing';
        this.phaseTimer = 0;
        callbacks.onAudioCue('ui_confirm', 0.75);
      }
      return;
    }

    if (this.phase === 'splash_showing') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= BarberEventSystem.SPLASH_DURATION_SECONDS) {
        this.dismissSplash(callbacks, true);
      }
      return;
    }

    if (this.phase === 'fighting') {
      const boss = this.bossEntityId
        ? entities.find((e) => e.id === this.bossEntityId)
        : entities.find((e) => e.ai?.archetypeId === 'the_barber');
      if (!boss || boss.combat.isDead) {
        this.phase = 'defeated';
        this.completedOnce = true;
        callbacks.onUnlockCamera();
        callbacks.onBossCleared();
      }
    }
  }

  getRenderView(): BarberEventRenderView {
    const insideWindow =
      this.phase === 'cutting_inside' ||
      this.phase === 'alert_inside' ||
      this.phase === 'running_to_door';
    return {
      active: this.active,
      phase: this.phase,
      actorX: this.actorX,
      actorZ: this.actorZ,
      actorFacing: this.actorFacing,
      actorScale: this.actorScale,
      frameIndex: this.frameIndex,
      insideWindow,
      doorOpenProgress: this.doorOpenProgress,
      poleSpinClock: this.poleSpinClock,
      showAlertMark: this.phase === 'alert_inside',
      snipClock: this.snipClock,
    };
  }
}
