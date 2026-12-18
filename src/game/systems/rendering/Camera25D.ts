import { GAME_CONFIG } from '../../core/constants';
import { FacingDirection, Vec2 } from '../../core/types';

export interface CameraLockBounds {
  minX: number;
  maxX: number;
  lockY?: number;
}

/**
 * 2.5D Side- & Down-Scrolling Camera featuring:
 * - Automatic smooth horizontal + vertical tracking (supports descending downhill alleys)
 * - Directional look-ahead + horizontal deadzone to avoid jitter
 * - World bounds & encounter arena lock clamping
 * - Decaying trauma-based screen shake for combat impact weight
 */
export class Camera25D {
  readonly viewportWidth: number;
  readonly viewportHeight: number;

  private x = 0;
  private y = 0;
  private worldMinX = 0;
  private worldMaxX: number = GAME_CONFIG.LOGICAL_WIDTH;
  private worldMinY = 0;
  private worldMaxY: number = GAME_CONFIG.LOGICAL_HEIGHT;
  private lockBounds: CameraLockBounds | null = null;

  private trauma = 0;
  private impactMaxOffset = 14;
  private impactPunchX = 0;
  private impactPunchY = 0;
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

  setWorldBounds(
    minX: number,
    maxX: number,
    minY = 0,
    maxY: number = GAME_CONFIG.LOGICAL_HEIGHT
  ): void {
    this.worldMinX = minX;
    this.worldMaxX = Math.max(minX + this.viewportWidth, maxX);
    this.worldMinY = minY;
    this.worldMaxY = Math.max(minY + this.viewportHeight, maxY);
    this.x = this.clampCameraX(this.x);
    this.y = this.clampCameraY(this.y);
  }

  lock(minX: number, maxX: number, lockY?: number): void {
    this.lockBounds = {
      minX: Math.max(this.worldMinX, minX),
      maxX: Math.min(this.worldMaxX, Math.max(minX + this.viewportWidth, maxX)),
      lockY: lockY !== undefined ? this.clampCameraY(lockY) : undefined,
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

  snapTo(targetWorldX: number, targetCameraY = 0): void {
    const desiredLeft = targetWorldX - this.viewportWidth * 0.42;
    this.x = this.clampCameraX(desiredLeft);
    this.y = this.clampCameraY(targetCameraY);
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
    this.impactMaxOffset = Math.max(this.impactMaxOffset, 12 + amount * 10);
  }

  /**
   * Brief, visceral impact-scaled screen shake with a directional punch jolt
   * scaled by strike force (light jabs -> heavy finishers -> KOs).
   */
  addImpactShake(intensity: number, strikeDirX = 0): void {
    const clamped = Math.max(0.12, Math.min(1, intensity));
    this.trauma = Math.min(1, Math.max(this.trauma, clamped * 0.88) + clamped * 0.22);
    this.impactMaxOffset = Math.max(this.impactMaxOffset, 10 + clamped * 16);
    if (strikeDirX !== 0) {
      this.impactPunchX = Math.sign(strikeDirX) * (4 + clamped * 8);
      this.impactPunchY = -(1.5 + clamped * 3.5);
    }
  }

  /**
   * Automatic smooth horizontal & vertical tracking with directional look-ahead
   * and a soft deadzone so micro-adjustments do not shake the camera.
   * Uses snappy lock-in smoothing while invisible combat boundaries are locked.
   */
  follow(targetWorldX: number, facing: FacingDirection, dt: number, targetCameraY = 0): void {
    const lookAhead = facing * GAME_CONFIG.CAMERA_LOOKAHEAD_X;
    const idealCenterX = this.x + this.viewportWidth * 0.5;
    const desiredFocusX = targetWorldX + lookAhead;
    const delta = desiredFocusX - idealCenterX;

    let targetLeft = this.x;
    if (Math.abs(delta) > GAME_CONFIG.CAMERA_DEADZONE_X) {
      const excess = delta - Math.sign(delta) * GAME_CONFIG.CAMERA_DEADZONE_X;
      targetLeft = this.x + excess;
    }

    const clampedTargetX = this.clampCameraX(targetLeft);
    const desiredTopY =
      this.lockBounds?.lockY !== undefined ? this.lockBounds.lockY : targetCameraY;
    const clampedTargetY = this.clampCameraY(desiredTopY);

    const smoothing = this.lockBounds
      ? GAME_CONFIG.CAMERA_LOCK_SMOOTHING
      : GAME_CONFIG.CAMERA_FOLLOW_SMOOTHING;
    const factor = 1 - Math.exp(-smoothing * dt);
    this.x += (clampedTargetX - this.x) * factor;
    this.y += (clampedTargetY - this.y) * factor;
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
      this.y = this.worldMinY;
      return;
    }
    this.ambientPhase += dt * 0.22;
    const normalized = (Math.sin(this.ambientPhase - Math.PI * 0.5) + 1) * 0.5;
    this.x = this.worldMinX + Math.min(84, scrollable) * normalized;
    this.y = this.worldMinY;
    this.updateShake(dt);
  }

  getX(): number {
    return this.x;
  }

  getY(): number {
    return this.y;
  }

  getRenderOffset(): Vec2 {
    return {
      x: this.x + this.shakeOffset.x,
      y: this.y + this.shakeOffset.y,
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

  private clampCameraY(candidateTop: number): number {
    const maxTop = Math.max(this.worldMinY, this.worldMaxY - this.viewportHeight);
    return Math.max(this.worldMinY, Math.min(maxTop, candidateTop));
  }

  private updateShake(dt: number): void {
    const punchDecay = Math.exp(-26 * dt);
    this.impactPunchX *= punchDecay;
    this.impactPunchY *= punchDecay;
    if (Math.abs(this.impactPunchX) < 0.05) this.impactPunchX = 0;
    if (Math.abs(this.impactPunchY) < 0.05) this.impactPunchY = 0;

    if (this.trauma <= 0.001) {
      this.trauma = 0;
      this.impactMaxOffset = 14;
      this.shakeOffset.x = this.impactPunchX;
      this.shakeOffset.y = this.impactPunchY;
      return;
    }

    this.shakeClock += dt * 58;
    const strength = this.trauma * this.trauma;
    this.shakeOffset.x =
      Math.sin(this.shakeClock * 1.37) * this.impactMaxOffset * strength + this.impactPunchX;
    this.shakeOffset.y =
      Math.cos(this.shakeClock * 2.03) * this.impactMaxOffset * 0.68 * strength + this.impactPunchY;
    this.trauma = Math.max(0, this.trauma - GAME_CONFIG.CAMERA_SHAKE_DECAY * dt);
    if (this.trauma === 0) {
      this.impactMaxOffset = 14;
    }
  }
}
