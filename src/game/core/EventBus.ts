import { GameScreenState, GameSettings, HudSnapshot, Vec3 } from './types';

export interface GameEventMap {
  'engine:started': { stageId: string };
  'engine:reset': { stageId: string };
  'ui:screenChange': { previous: GameScreenState; current: GameScreenState };
  'ui:settingsChange': { settings: GameSettings };
  'hud:update': { snapshot: HudSnapshot };
  'animation:event': { entityId: string; eventName: string };
  'combat:attackStarted': { attackerId: string; moveId: string; isHeavy: boolean };
  'combat:hit': {
    attackerId: string;
    defenderId: string;
    moveId: string;
    damage: number;
    isHeavy?: boolean;
    strikeDirX?: number;
    hitstopMs: number;
    shakeTrauma: number;
    impactPoint: Vec3;
  };
  'combat:ko': { entityId: string; killerId: string };
  'entity:jumped': { entityId: string };
  'entity:landed': { entityId: string };
  'camera:locked': { zoneId: string; minX: number; maxX: number };
  'camera:unlocked': { zoneId: string };
  'level:loaded': { stageId: string; title: string };
  'level:zoneEntered': { zoneId: string; label: string };
  'level:stageCleared': { stageId: string };
  'audio:cue': { cueId: string; volume?: number; pitchJitter?: number };
}

type EventHandler<T> = (payload: T) => void;

/**
 * Strongly typed pub/sub event bus enabling decoupled communication between
 * rendering, input, animation, combat, enemies, levels, audio, and menus.
 */
export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<EventHandler<unknown>>>();

  on<K extends keyof GameEventMap>(
    event: K,
    handler: EventHandler<GameEventMap[K]>
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as EventHandler<unknown>);
    return () => this.off(event, handler);
  }

  off<K extends keyof GameEventMap>(
    event: K,
    handler: EventHandler<GameEventMap[K]>
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(handler as EventHandler<unknown>);
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    for (const handler of set) {
      (handler as EventHandler<GameEventMap[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
