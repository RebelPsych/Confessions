import { InputAction, InputAxis } from './InputTypes';

/**
 * Direct low-latency touch state bridge populated by TouchControlsOverlay
 * via Pointer Events without triggering React re-renders during gameplay.
 */
export class TouchSource {
  private axis: InputAxis = { x: 0, z: 0 };
  private heldActions = new Set<InputAction>();
  private lastActivityTime = 0;

  setMoveAxis(x: number, z: number): void {
    const clampedX = Math.max(-1, Math.min(1, x));
    const clampedZ = Math.max(-1, Math.min(1, z));
    this.axis.x = Math.abs(clampedX) < 0.08 ? 0 : clampedX;
    this.axis.z = Math.abs(clampedZ) < 0.08 ? 0 : clampedZ;
    if (this.axis.x !== 0 || this.axis.z !== 0) {
      this.lastActivityTime = performance.now();
    }
  }

  setActionState(action: InputAction, pressed: boolean): void {
    if (pressed) {
      this.heldActions.add(action);
      this.lastActivityTime = performance.now();
    } else {
      this.heldActions.delete(action);
    }
  }

  clear(): void {
    this.axis.x = 0;
    this.axis.z = 0;
    this.heldActions.clear();
  }

  getAxis(): InputAxis {
    return this.axis;
  }

  isActionHeld(action: InputAction): boolean {
    return this.heldActions.has(action);
  }

  getLastActivityTime(): number {
    return this.lastActivityTime;
  }
}
