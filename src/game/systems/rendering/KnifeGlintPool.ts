import { EventBus } from '../../core/EventBus';
import { FacingDirection } from '../../core/types';

export interface KnifeGlintSlot {
  active: boolean;
  /** Optional entity ID to anchor to; null = world-anchored (e.g. scripted Barber intro pose) */
  entityId: string | null;
  /** Fallback world anchor if entityId is null */
  worldX: number;
  worldY: number;
  worldZ: number;
  facing: FacingDirection;
  /** Offset from entity feet/anchor to blade base (facing-relative X, upward Y) */
  baseOffsetX: number;
  baseOffsetY: number;
  /** Offset from entity feet/anchor to blade tip (facing-relative X, upward Y) */
  tipOffsetX: number;
  tipOffsetY: number;
  /** Visual scale multiplier for the blade length & star flare */
  scale: number;
  /** Elapsed time in seconds (0.0 -> 0.22) */
  elapsed: number;
  /** Whether the 0.12s metallic ting audio cue has fired */
  tingFired: boolean;
  /** Volume for the 0.12s metallic ting cue */
  tingVolume: number;
}

export interface TriggerKnifeGlintOptions {
  entityId?: string | null;
  worldX?: number;
  worldY?: number;
  worldZ?: number;
  facing?: FacingDirection;
  baseOffsetX: number;
  baseOffsetY: number;
  tipOffsetX: number;
  tipOffsetY: number;
  scale?: number;
  tingVolume?: number;
}

/**
 * Zero-allocation pooled 3-stage Knife Glint controller:
 * 1. The Sweep (0.00s - 0.12s): Thin angled white gradient streak sliding from blade base to tip (Additive blend).
 * 2. The Pop (0.12s - 0.22s): Sharp 4-point star flare at the blade tip scaling 0 -> 1.3 over 3 frames (0.05s),
 *    rotating 20 degrees, and snapping back to 0.
 * 3. The Cue (0.12s): Fires a crisp high-pitched metallic ting audio cue at the exact moment the streak reaches the tip.
 */
export class KnifeGlintPool {
  static readonly SWEEP_DURATION = 0.12;
  static readonly POP_PEAK_DURATION = 0.05; // 3 frames at 60fps (0.12s -> 0.17s)
  static readonly TOTAL_DURATION = 0.22; // snaps back to 0 by 0.22s
  static readonly POP_MAX_SCALE = 1.3;
  static readonly POP_ROTATE_RAD = (20 * Math.PI) / 180;

  private pool: KnifeGlintSlot[];
  private cursor = 0;

  constructor(capacity = 16) {
    this.pool = Array.from({ length: capacity }, () => ({
      active: false,
      entityId: null,
      worldX: 0,
      worldY: 0,
      worldZ: 0,
      facing: FacingDirection.Right,
      baseOffsetX: 20,
      baseOffsetY: 110,
      tipOffsetX: 54,
      tipOffsetY: 132,
      scale: 1,
      elapsed: 0,
      tingFired: false,
      tingVolume: 0.62,
    }));
  }

  trigger(options: TriggerKnifeGlintOptions): void {
    // Avoid duplicating an overlapping glint on the same entity while one is mid-sweep
    if (options.entityId) {
      for (let i = 0; i < this.pool.length; i++) {
        const slot = this.pool[i];
        if (slot.active && slot.entityId === options.entityId && slot.elapsed < 0.16) {
          return;
        }
      }
    }

    const slot = this.acquire();
    slot.active = true;
    slot.entityId = options.entityId ?? null;
    slot.worldX = options.worldX ?? 0;
    slot.worldY = options.worldY ?? 0;
    slot.worldZ = options.worldZ ?? 0;
    slot.facing = options.facing ?? FacingDirection.Right;
    slot.baseOffsetX = options.baseOffsetX;
    slot.baseOffsetY = options.baseOffsetY;
    slot.tipOffsetX = options.tipOffsetX;
    slot.tipOffsetY = options.tipOffsetY;
    slot.scale = options.scale ?? 1;
    slot.elapsed = 0;
    slot.tingFired = false;
    slot.tingVolume = options.tingVolume ?? 0.62;
  }

  private acquire(): KnifeGlintSlot {
    const len = this.pool.length;
    for (let step = 0; step < len; step++) {
      const idx = (this.cursor + step) % len;
      if (!this.pool[idx].active) {
        this.cursor = (idx + 1) % len;
        return this.pool[idx];
      }
    }
    const recycled = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % len;
    return recycled;
  }

  update(dt: number, bus: EventBus): void {
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      if (!slot.active) continue;

      slot.elapsed += dt;

      // Exact 0.12s cue when the sweep hits the blade tip & the 4-point star flare ignites
      if (!slot.tingFired && slot.elapsed >= KnifeGlintPool.SWEEP_DURATION) {
        slot.tingFired = true;
        if (slot.tingVolume > 0.01) {
          bus.emit('audio:cue', {
            cueId: 'knife_glint_ting',
            volume: slot.tingVolume,
          });
        }
      }

      if (slot.elapsed >= KnifeGlintPool.TOTAL_DURATION) {
        slot.active = false;
      }
    }
  }

  getSlots(): readonly KnifeGlintSlot[] {
    return this.pool;
  }

  clear(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
  }
}
