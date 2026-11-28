export enum InputAction {
  LightAttack = 'light_attack',
  HeavyAttack = 'heavy_attack',
  Jump = 'jump',
  Special = 'special',
  Pause = 'pause',
  Confirm = 'confirm',
}

export interface InputAxis {
  /** Horizontal movement (-1 left .. +1 right) */
  x: number;
  /** Depth/vertical-lane movement (-1 up/back .. +1 down/front) */
  z: number;
}

export interface InputSnapshot {
  move: InputAxis;
  held: Readonly<Record<InputAction, boolean>>;
  justPressed: Readonly<Record<InputAction, boolean>>;
  activeDevice: 'keyboard' | 'touch' | 'gamepad';
}

export interface KeyBindingMap {
  moveLeft: string[];
  moveRight: string[];
  moveUp: string[];
  moveDown: string[];
  lightAttack: string[];
  heavyAttack: string[];
  jump: string[];
  special: string[];
  pause: string[];
  confirm: string[];
}

export const DEFAULT_KEY_BINDINGS: KeyBindingMap = {
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  moveUp: ['KeyW', 'ArrowUp'],
  moveDown: ['KeyS', 'ArrowDown'],
  lightAttack: ['KeyJ', 'KeyZ'],
  heavyAttack: ['KeyK', 'KeyX'],
  jump: ['Space'],
  special: ['KeyL', 'KeyC', 'ShiftLeft'],
  pause: ['Escape', 'KeyP'],
  confirm: ['Enter', 'Space'],
};
