import { EventBus } from '../../core/EventBus';
import {
  GameScreenState,
  GameSettings,
  HudSnapshot,
  TouchControlsMode,
} from '../../core/types';

const SETTINGS_STORAGE_KEY = 'confessions_game_settings_v2';

const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  musicVolume: 0.6,
  touchControlsMode: TouchControlsMode.Auto,
  showStageGuides: false,
};

export type MenuSubscriber = (state: MenuStateSnapshot) => void;

export interface MenuStateSnapshot {
  screen: GameScreenState;
  settings: GameSettings;
  hud: HudSnapshot;
}

/**
 * Manages screen flow (Title -> Playing -> Paused -> Stage Clear / Game Over),
 * persisted user settings, and throttled UI state broadcasts so React UI
 * never forces re-renders on the 60fps simulation loop.
 */
export class MenuSystem {
  private bus: EventBus;
  private screen: GameScreenState = GameScreenState.Title;
  private subModalOpen = false;
  private settings: GameSettings;
  private hud: HudSnapshot;
  private subscribers = new Set<MenuSubscriber>();

  constructor(bus: EventBus) {
    this.bus = bus;
    this.settings = this.loadSettings();
    this.hud = {
      screen: GameScreenState.Title,
      stageId: 'confessions_alley',
      stageTitle: 'Confessions Alley',
      zoneLabel: 'Outside Confessions',
      cameraLocked: false,
      playerHp: 100,
      playerMaxHp: 100,
      playerFocus: 100,
      playerMaxFocus: 100,
      comboCount: 0,
      score: 0,
      activeEnemyCount: 0,
      elapsedSeconds: 0,
      showAdvanceCue: false,
    };
  }

  getScreen(): GameScreenState {
    return this.screen;
  }

  isSubModalOpen(): boolean {
    return this.subModalOpen;
  }

  setSubModalOpen(open: boolean): void {
    this.subModalOpen = open;
  }

  getSettings(): GameSettings {
    return { ...this.settings };
  }

  getSnapshot(): MenuStateSnapshot {
    return {
      screen: this.screen,
      settings: { ...this.settings },
      hud: { ...this.hud },
    };
  }

  subscribe(listener: MenuSubscriber): () => void {
    this.subscribers.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.subscribers.delete(listener);
    };
  }

  setScreen(next: GameScreenState): void {
    if (this.screen === next) return;
    const previous = this.screen;
    this.screen = next;
    this.hud = { ...this.hud, screen: next };
    this.bus.emit('ui:screenChange', { previous, current: next });
    this.notify();
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.persistSettings();
    this.bus.emit('ui:settingsChange', { settings: this.getSettings() });
    this.notify();
  }

  syncHud(nextHud: HudSnapshot): void {
    const changed =
      this.hud.playerHp !== nextHud.playerHp ||
      this.hud.playerMaxHp !== nextHud.playerMaxHp ||
      Math.floor(this.hud.playerFocus) !== Math.floor(nextHud.playerFocus) ||
      this.hud.comboCount !== nextHud.comboCount ||
      this.hud.score !== nextHud.score ||
      this.hud.zoneLabel !== nextHud.zoneLabel ||
      this.hud.cameraLocked !== nextHud.cameraLocked ||
      this.hud.stageTitle !== nextHud.stageTitle ||
      this.hud.activeEnemyCount !== nextHud.activeEnemyCount ||
      this.hud.showAdvanceCue !== nextHud.showAdvanceCue ||
      this.hud.screen !== nextHud.screen;

    this.hud = { ...nextHud };
    if (changed) {
      this.bus.emit('hud:update', { snapshot: this.hud });
      this.notify();
    }
  }

  private notify(): void {
    const snap = this.getSnapshot();
    for (const listener of this.subscribers) {
      listener(snap);
    }
  }

  private loadSettings(): GameSettings {
    if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private persistSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }
}
