import { GAME_CONFIG } from '../../core/constants';
import { FacingDirection, Vec2 } from '../../core/types';

export interface CameraLockBounds {
  minX: number;
  maxX: number;
}

/**
 * Side-scrolling 2.5D Camera featuring:
 * - Automatic smooth tracking of the active player target
 * - Directional look-ahead + horizontal deadzone to avoid jitter
 * - World bounds & encounter arena lock clamping
 * - Decaying trauma-based screen shake for combat impact weight
 */
export class Camera25D {
  readonly viewportWidth: number;
  readonly viewportHeight: number;

  private x = 0;
  private worldMinX = 0;
  private worldMaxX: number = GAME_CONFIG.LOGICAL_WIDTH;
  private lockBounds: CameraLockBounds | null = null;

  private trauma = 0;
  private shakeOffset: Vec2 = { x: 0, y: 0 };
  private shakeClock = 0;

  /** Ambient pan phase used on the Title Screen */
  private ambientPhase = 0;

  constructor(
    viewportWidth: number = GAME_CONFIG.LOGICAL_WIDTH,
    viewportHeight: number = GAME_CONFIG.LOGICAL_HEIGHT
  ) {
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
  }

  setWorldBounds(minX: number, maxX: number): void {
    this.worldMinX = minX;
    this.worldMaxX = Math.max(minX + this.viewportWidth, maxX);
    this.x = this.clampCameraX(this.x);
  }

  lock(minX: number, maxX: number): void {
    this.lockBounds = {
      minX: Math.max(this.worldMinX, minX),
      maxX: Math.min(this.worldMaxX, Math.max(minX + this.viewportWidth, maxX)),
    };
  }

  unlock(): void {
    this.lockBounds = null;
  }

  isLocked(): boolean {
    return this.lockBounds !== null;
  }

  getLockBounds(): CameraLockBounds | null {
    return this.lockBounds;
  }

  snapTo(targetWorldX: number): void {
    const desiredLeft = targetWorldX - this.viewportWidth * 0.42;
    this.x = this.clampCameraX(desiredLeft);
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /**
   * Automatic smooth side-scrolling tracking with directional look-ahead
   * and a soft deadzone so micro-adjustments do not shake the camera.
   */
  follow(targetWorldX: number, facing: FacingDirection, dt: number): void {
    const lookAhead = facing * GAME_CONFIG.CAMERA_LOOKAHEAD_X;
    const idealCenterX = this.x + this.viewportWidth * 0.5;
    const desiredFocusX = targetWorldX + lookAhead;
    const delta = desiredFocusX - idealCenterX;

    let targetLeft = this.x;
    if (Math.abs(delta) > GAME_CONFIG.CAMERA_DEADZONE_X) {
      const excess = delta - Math.sign(delta) * GAME_CONFIG.CAMERA_DEADZONE_X;
      targetLeft = this.x + excess;
    }

    const clampedTarget = this.clampCameraX(targetLeft);
    const factor = 1 - Math.exp(-GAME_CONFIG.CAMERA_FOLLOW_SMOOTHING * dt);
    this.x += (clampedTarget - this.x) * factor;
    this.updateShake(dt);
  }

  /**
   * Gentle atmospheric horizontal drift for the Title Screen live-stage canvas,
   * keeping the Confessions Club exterior framed.
   */
  updateAmbientPan(dt: number): void {
    const scrollable = Math.max(0, this.worldMaxX - this.viewportWidth);
    if (scrollable <= 0) {
      this.x = this.worldMinX;
      return;
    }
    this.ambientPhase += dt * 0.22;
    const normalized = (Math.sin(this.ambientPhase - Math.PI * 0.5) + 1) * 0.5;
    this.x = this.worldMinX + Math.min(84, scrollable) * normalized;
    this.updateShake(dt);
  }

  getX(): number {
    return this.x;
  }

  getRenderOffset(): Vec2 {
    return {
      x: this.x + this.shakeOffset.x,
      y: this.shakeOffset.y,
    };
  }

  worldToScreen(worldX: number, worldY: number, worldZ: number): Vec2 {
    const offset = this.getRenderOffset();
    return {
      x: worldX - offset.x,
      y: worldZ - worldY - offset.y,
    };
  }

  private clampCameraX(candidateLeft: number): number {
    const minLeft = this.lockBounds ? this.lockBounds.minX : this.worldMinX;
    const maxRight = this.lockBounds ? this.lockBounds.maxX : this.worldMaxX;
    const maxLeft = Math.max(minLeft, maxRight - this.viewportWidth);
    return Math.max(minLeft, Math.min(maxLeft, candidateLeft));
  }

  private updateShake(dt: number): void {
    if (this.trauma <= 0.001) {
      this.trauma = 0;
      this.shakeOffset.x = 0;
      this.shakeOffset.y = 0;
      return;
    }
    this.shakeClock += dt * 42;
    const strength = this.trauma * this.trauma;
    const maxOffset = 14;
    this.shakeOffset.x = Math.sin(this.shakeClock * 1.3) * maxOffset * strength;
    this.shakeOffset.y = Math.cos(this.shakeClock * 1.9) * maxOffset * 0.7 * strength;
    this.trauma = Math.max(0, this.trauma - GAME_CONFIG.CAMERA_SHAKE_DECAY * dt);
  }
}
