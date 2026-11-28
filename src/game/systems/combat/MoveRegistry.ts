import { MoveDefinition } from './CombatTypes';

/**
 * Extensible MoveRegistry housing player kick combos, heavy punches,
 * and enemy attack movesets.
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
        label: 'Snap Kick',
        animationClipId: 'attack_light',
        isHeavy: false,
        startup: 0.075,
        active: 0.1,
        recovery: 0.14,
        cancelAfter: 0.19,
        nextComboMoveId: 'light_2',
        damage: 11,
        focusGainOnHit: 9,
        knockbackX: 135,
        knockbackY: 0,
        hitstunSeconds: 0.24,
        hitstopMs: 38,
        shakeTrauma: 0.18,
        hitbox: {
          forwardOffset: 98,
          verticalOffset: 92,
          width: 122,
          height: 102,
          depthTolerance: 46,
        },
      },
      {
        id: 'light_2',
        label: 'Double Snap Kick',
        animationClipId: 'attack_light',
        isHeavy: false,
        startup: 0.075,
        active: 0.1,
        recovery: 0.14,
        cancelAfter: 0.19,
        nextComboMoveId: 'light_3',
        damage: 13,
        focusGainOnHit: 11,
        knockbackX: 185,
        knockbackY: 0,
        hitstunSeconds: 0.26,
        hitstopMs: 46,
        shakeTrauma: 0.22,
        hitbox: {
          forwardOffset: 102,
          verticalOffset: 92,
          width: 126,
          height: 104,
          depthTolerance: 48,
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
        damage: 21,
        focusGainOnHit: 16,
        knockbackX: 365,
        knockbackY: 260,
        knocksDown: true,
        hitstunSeconds: 0.34,
        hitstopMs: 72,
        shakeTrauma: 0.42,
        hitbox: {
          forwardOffset: 98,
          verticalOffset: 56,
          width: 130,
          height: 124,
          depthTolerance: 50,
        },
      },
      {
        id: 'heavy_strike',
        label: 'Heavy Punch',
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
