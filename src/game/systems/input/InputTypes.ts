export enum InputAction {
  Kick = 'kick',
  HeavyAttack = 'heavy_attack',
  Jump = 'jump',
  Heal = 'heal',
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
  kick: string[];
  heavyAttack: string[];
  jump: string[];
  heal: string[];
  pause: string[];
  confirm: string[];
}

export const DEFAULT_KEY_BINDINGS: KeyBindingMap = {
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  moveUp: ['KeyW', 'ArrowUp'],
  moveDown: ['KeyS', 'ArrowDown'],
  kick: ['KeyJ', 'KeyZ'],
  heavyAttack: ['KeyK', 'KeyX'],
  jump: ['Space'],
  heal: ['KeyH', 'KeyE', 'KeyC', 'KeyL'],
  pause: ['Escape', 'KeyP'],
  confirm: ['Enter', 'Space'],
};
