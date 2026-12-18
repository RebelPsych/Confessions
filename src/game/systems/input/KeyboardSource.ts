import { DEFAULT_KEY_BINDINGS, InputAction, InputAxis, KeyBindingMap } from './InputTypes';

/**
 * Keyboard input source with automatic key-state clearing on window blur
 * and prevention of browser scroll hijacking for arcade control keys.
 */
export class KeyboardSource {
  private pressedCodes = new Set<string>();
  private bindings: KeyBindingMap;
  private lastActivityTime = 0;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private attached = false;

  constructor(bindings: KeyBindingMap = DEFAULT_KEY_BINDINGS) {
    this.bindings = bindings;
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.clear.bind(this);
  }

  attach(target: Window = window): void {
    if (this.attached) return;
    target.addEventListener('keydown', this.boundKeyDown, { passive: false });
    target.addEventListener('keyup', this.boundKeyUp);
    target.addEventListener('blur', this.boundBlur);
    this.attached = true;
  }

  detach(target: Window = window): void {
    if (!this.attached) return;
    target.removeEventListener('keydown', this.boundKeyDown);
    target.removeEventListener('keyup', this.boundKeyUp);
    target.removeEventListener('blur', this.boundBlur);
    this.attached = false;
    this.clear();
  }

  clear(): void {
    this.pressedCodes.clear();
  }

  getLastActivityTime(): number {
    return this.lastActivityTime;
  }

  setBindings(bindings: Partial<KeyBindingMap>): void {
    this.bindings = { ...this.bindings, ...bindings };
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.isBoundCode(event.code)) {
      event.preventDefault();
    }
    this.pressedCodes.add(event.code);
    this.lastActivityTime = performance.now();
  }

  private handleKeyUp(event: KeyboardEvent): void {
    this.pressedCodes.delete(event.code);
  }

  private isBoundCode(code: string): boolean {
    const allGroups = Object.values(this.bindings);
    return allGroups.some((codes) => codes.includes(code));
  }

  private isAnyHeld(codes: string[]): boolean {
    for (let i = 0; i < codes.length; i++) {
      if (this.pressedCodes.has(codes[i])) return true;
    }
    return false;
  }

  getAxis(): InputAxis {
    const left = this.isAnyHeld(this.bindings.moveLeft) ? 1 : 0;
    const right = this.isAnyHeld(this.bindings.moveRight) ? 1 : 0;
    const up = this.isAnyHeld(this.bindings.moveUp) ? 1 : 0;
    const down = this.isAnyHeld(this.bindings.moveDown) ? 1 : 0;
    return {
      x: right - left,
      z: down - up,
    };
  }

  isActionHeld(action: InputAction): boolean {
    switch (action) {
      case InputAction.Kick:
        return this.isAnyHeld(this.bindings.kick);
      case InputAction.HeavyAttack:
        return this.isAnyHeld(this.bindings.heavyAttack);
      case InputAction.Jump:
        return this.isAnyHeld(this.bindings.jump);
      case InputAction.Dodge:
        return this.isAnyHeld(this.bindings.dodge);
      case InputAction.Heal:
        return this.isAnyHeld(this.bindings.heal);
      case InputAction.Pause:
        return this.isAnyHeld(this.bindings.pause);
      case InputAction.Confirm:
        return this.isAnyHeld(this.bindings.confirm);
      default:
        return false;
    }
  }
}
