import { MoveDefinition } from './CombatTypes';

/**
 * Extensible MoveRegistry housing player combo chains, heavy strikes,
 * specials, and enemy attack movesets.
 */
export class MoveRegistry {
  private moves = new Map<string, MoveDefinition>();

  constructor() {
    this.registerDefaults();
  }

  private registerDefaults(): void {
    const defaults: MoveDefinition[] = [
      {
        id: 'light_1',
        label: 'Light Strike I',
        animationClipId: 'attack_light',
        isHeavy: false,
        startup: 0.09,
        active: 0.085,
        recovery: 0.125,
        cancelAfter: 0.195,
        nextComboMoveId: 'light_2',
        damage: 10,
        focusGainOnHit: 8,
        knockbackX: 110,
        knockbackY: 0,
        hitstunSeconds: 0.22,
        hitstopMs: 36,
        shakeTrauma: 0.16,
        hitbox: {
          forwardOffset: 92,
          verticalOffset: 102,
          width: 112,
          height: 98,
          depthTolerance: 44,
        },
      },
      {
        id: 'light_2',
        label: 'Light Strike II',
        animationClipId: 'attack_light',
        isHeavy: false,
        startup: 0.09,
        active: 0.085,
        recovery: 0.125,
        cancelAfter: 0.195,
        nextComboMoveId: 'light_3',
        damage: 12,
        focusGainOnHit: 10,
        knockbackX: 165,
        knockbackY: 0,
        hitstunSeconds: 0.25,
        hitstopMs: 44,
        shakeTrauma: 0.2,
        hitbox: {
          forwardOffset: 96,
          verticalOffset: 102,
          width: 116,
          height: 100,
          depthTolerance: 46,
        },
      },
      {
        id: 'light_3',
        label: 'Combo Finisher',
        animationClipId: 'attack_heavy',
        isHeavy: true,
        startup: 0.09,
        active: 0.11,
        recovery: 0.2,
        damage: 20,
        focusGainOnHit: 16,
        knockbackX: 360,
        knockbackY: 260,
        knocksDown: true,
        hitstunSeconds: 0.34,
        hitstopMs: 72,
        shakeTrauma: 0.42,
        hitbox: {
          forwardOffset: 96,
          verticalOffset: 56,
          width: 128,
          height: 124,
          depthTolerance: 50,
        },
      },
      {
        id: 'heavy_strike',
        label: 'Heavy Strike',
        animationClipId: 'attack_heavy',
        isHeavy: true,
        startup: 0.14,
        active: 0.12,
        recovery: 0.22,
        damage: 24,
        focusGainOnHit: 14,
        knockbackX: 380,
        knockbackY: 220,
        knocksDown: true,
        hitstunSeconds: 0.36,
        hitstopMs: 76,
        shakeTrauma: 0.45,
        hitbox: {
          forwardOffset: 100,
          verticalOffset: 54,
          width: 136,
          height: 126,
          depthTolerance: 52,
        },
      },
      {
        id: 'special_break',
        label: 'Confession Break',
        animationClipId: 'attack_special',
        isHeavy: true,
        startup: 0.11,
        active: 0.18,
        recovery: 0.24,
        damage: 32,
        focusCost: 35,
        knockbackX: 440,
        knockbackY: 320,
        knocksDown: true,
        hitstunSeconds: 0.42,
        hitstopMs: 85,
        shakeTrauma: 0.55,
        hitbox: {
          forwardOffset: 30,
          verticalOffset: 34,
          width: 235,
          height: 158,
          depthTolerance: 76,
        },
      },
    ];

    for (const move of defaults) {
      this.moves.set(move.id, move);
    }
  }

  registerMove(move: MoveDefinition): void {
    this.moves.set(move.id, move);
  }

  getMove(id: string | null | undefined): MoveDefinition | undefined {
    if (!id) return undefined;
    return this.moves.get(id);
  }
}
