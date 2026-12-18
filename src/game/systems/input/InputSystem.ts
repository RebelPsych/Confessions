import { GAME_CONFIG } from '../../core/constants';
import { InputAction, InputSnapshot } from './InputTypes';
import { KeyboardSource } from './KeyboardSource';
import { TouchSource } from './TouchSource';

const ALL_ACTIONS: InputAction[] = [
  InputAction.Kick,
  InputAction.HeavyAttack,
  InputAction.Jump,
  InputAction.Dodge,
  InputAction.Heal,
  InputAction.Pause,
  InputAction.Confirm,
];

function createActionRecord(initial = false): Record<InputAction, boolean> {
  return {
    [InputAction.Kick]: initial,
    [InputAction.HeavyAttack]: initial,
    [InputAction.Jump]: initial,
    [InputAction.Dodge]: initial,
    [InputAction.Heal]: initial,
    [InputAction.Pause]: initial,
    [InputAction.Confirm]: initial,
  };
}

/**
 * Unified Input System merging keyboard, mobile touchscreen controls, and
 * standard HTML5 gamepads into a clean per-frame InputSnapshot with
 * edge-triggered actions and responsive input buffering.
 */
export class InputSystem {
  readonly keyboard: KeyboardSource;
  readonly touch: TouchSource;

  private prevHeld: Record<InputAction, boolean> = createActionRecord(false);
  private currentHeld: Record<InputAction, boolean> = createActionRecord(false);
  private justPressed: Record<InputAction, boolean> = createActionRecord(false);
  private bufferedTimers: Record<InputAction, number> = {
    [InputAction.Kick]: 0,
    [InputAction.HeavyAttack]: 0,
    [InputAction.Jump]: 0,
    [InputAction.Dodge]: 0,
    [InputAction.Heal]: 0,
    [InputAction.Pause]: 0,
    [InputAction.Confirm]: 0,
  };

  private move = { x: 0, z: 0 };
  private activeDevice: 'keyboard' | 'touch' | 'gamepad' = 'keyboard';
  private lastGamepadActivity = 0;

  constructor() {
    this.keyboard = new KeyboardSource();
    this.touch = new TouchSource();
  }

  attach(): void {
    this.keyboard.attach(window);
  }

  detach(): void {
    this.keyboard.detach(window);
    this.touch.clear();
  }

  clearAll(): void {
    this.keyboard.clear();
    this.touch.clear();
    for (const action of ALL_ACTIONS) {
      this.prevHeld[action] = false;
      this.currentHeld[action] = false;
      this.justPressed[action] = false;
      this.bufferedTimers[action] = 0;
    }
    this.move.x = 0;
    this.move.z = 0;
  }

  update(dt: number): InputSnapshot {
    const kbAxis = this.keyboard.getAxis();
    const touchAxis = this.touch.getAxis();
    const gpState = this.readGamepad();

    // Combine axes with normalization so diagonal movement never exceeds unit speed
    let x = kbAxis.x + touchAxis.x + gpState.x;
    let z = kbAxis.z + touchAxis.z + gpState.z;
    const mag = Math.hypot(x, z);
    if (mag > 1) {
      x /= mag;
      z /= mag;
    }
    this.move.x = x;
    this.move.z = z;

    for (const action of ALL_ACTIONS) {
      const heldNow =
        this.keyboard.isActionHeld(action) ||
        this.touch.isActionHeld(action) ||
        gpState.actions[action];

      const edge = heldNow && !this.prevHeld[action];
      this.currentHeld[action] = heldNow;
      this.justPressed[action] = edge;
      this.prevHeld[action] = heldNow;

      if (edge) {
        this.bufferedTimers[action] = GAME_CONFIG.INPUT_BUFFER_SECONDS;
      } else if (this.bufferedTimers[action] > 0) {
        this.bufferedTimers[action] = Math.max(0, this.bufferedTimers[action] - dt);
      }
    }

    const kbTime = this.keyboard.getLastActivityTime();
    const touchTime = this.touch.getLastActivityTime();
    if (touchTime >= kbTime && touchTime >= this.lastGamepadActivity && touchTime > 0) {
      this.activeDevice = 'touch';
    } else if (this.lastGamepadActivity > kbTime && this.lastGamepadActivity > touchTime) {
      this.activeDevice = 'gamepad';
    } else {
      this.activeDevice = 'keyboard';
    }

    return this.getSnapshot();
  }

  /**
   * Consumes a buffered edge-triggered input if it was pressed within the
   * input buffer window, making combos and jump timing crisp on touch & keyboard.
   */
  consumeBuffered(action: InputAction): boolean {
    if (this.bufferedTimers[action] > 0) {
      this.bufferedTimers[action] = 0;
      return true;
    }
    return false;
  }

  getSnapshot(): InputSnapshot {
    return {
      move: { x: this.move.x, z: this.move.z },
      held: this.currentHeld,
      justPressed: this.justPressed,
      activeDevice: this.activeDevice,
    };
  }

  private readGamepad(): { x: number; z: number; actions: Record<InputAction, boolean> } {
    const actions = createActionRecord(false);
    let x = 0;
    let z = 0;

    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      return { x, z, actions };
    }

    const pads = navigator.getGamepads();
    const pad = pads?.[0];
    if (!pad || !pad.connected) {
      return { x, z, actions };
    }

    const rawX = pad.axes[0] ?? 0;
    const rawZ = pad.axes[1] ?? 0;
    if (Math.abs(rawX) > 0.2) x = rawX;
    if (Math.abs(rawZ) > 0.2) z = rawZ;

    // D-pad support (standard mapping buttons 12..15)
    if (pad.buttons[14]?.pressed) x = -1;
    if (pad.buttons[15]?.pressed) x = 1;
    if (pad.buttons[12]?.pressed) z = -1;
    if (pad.buttons[13]?.pressed) z = 1;

    actions[InputAction.Kick] = Boolean(pad.buttons[2]?.pressed);
    actions[InputAction.HeavyAttack] = Boolean(pad.buttons[3]?.pressed);
    actions[InputAction.Jump] = Boolean(pad.buttons[0]?.pressed);
    actions[InputAction.Dodge] = Boolean(pad.buttons[4]?.pressed || pad.buttons[5]?.pressed);
    actions[InputAction.Heal] = Boolean(pad.buttons[1]?.pressed);
    actions[InputAction.Pause] = Boolean(pad.buttons[9]?.pressed);
    actions[InputAction.Confirm] = Boolean(pad.buttons[0]?.pressed || pad.buttons[9]?.pressed);

    if (x !== 0 || z !== 0 || Object.values(actions).some(Boolean)) {
      this.lastGamepadActivity = performance.now();
    }

    return { x, z, actions };
  }
}
