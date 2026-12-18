import { EventBus } from '../../core/EventBus';
import {
  GameScreenState,
  GameSettings,
  HudSnapshot,
  TouchControlsMode,
} from '../../core/types';

const SETTINGS_STORAGE_KEY = 'confessions_game_settings_v2';

const DEFAULT_CHEATS = {
  invulnerability: false,
  infiniteAmmo: false,
  oneHitKill: false,
  doubleSpeed: false,
};

const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  musicVolume: 0.6,
  touchControlsMode: TouchControlsMode.Auto,
  showStageGuides: false,
  cheats: { ...DEFAULT_CHEATS },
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
      selectedCharacter: 'richard',
      stageId: 'confessions_alley',
      stageTitle: 'Confessions Alley',
      zoneLabel: 'Outside Confessions',
      cameraLocked: false,
      playerHp: 100,
      playerMaxHp: 100,
      playerFocus: 100,
      playerMaxFocus: 100,
      enemyTargetName: null,
      enemyTargetHp: 0,
      enemyTargetMaxHp: 100,
      cigarettes: 5,
      maxCigarettes: 5,
      isSmoking: false,
      smokeHoldProgress: 0,
      isBreatherBeat: false,
      breatherMessage: null,
      perspectiveMode: '2.5d',
      comboCount: 0,
      score: 0,
      activeEnemyCount: 0,
      elapsedSeconds: 0,
      showAdvanceCue: false,
      nearbyArcadeCabinet: null,
      showBarberSplash: false,
      showLighterButton: false,
      isSubwayDialogueActive: false,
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
    return {
      ...this.settings,
      cheats: { ...this.settings.cheats },
    };
  }

  getSnapshot(): MenuStateSnapshot {
    return {
      screen: this.screen,
      settings: this.getSettings(),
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
    this.settings = {
      ...this.settings,
      ...patch,
      cheats: patch.cheats
        ? { ...this.settings.cheats, ...patch.cheats }
        : { ...this.settings.cheats },
    };
    this.persistSettings();
    this.bus.emit('ui:settingsChange', { settings: this.getSettings() });
    this.notify();
  }

  syncHud(nextHud: HudSnapshot): void {
    const changed =
      this.hud.playerHp !== nextHud.playerHp ||
      this.hud.playerMaxHp !== nextHud.playerMaxHp ||
      Math.floor(this.hud.playerFocus) !== Math.floor(nextHud.playerFocus) ||
      this.hud.enemyTargetName !== nextHud.enemyTargetName ||
      this.hud.enemyTargetHp !== nextHud.enemyTargetHp ||
      this.hud.enemyTargetMaxHp !== nextHud.enemyTargetMaxHp ||
      this.hud.comboCount !== nextHud.comboCount ||
      this.hud.score !== nextHud.score ||
      this.hud.zoneLabel !== nextHud.zoneLabel ||
      this.hud.cameraLocked !== nextHud.cameraLocked ||
      this.hud.stageTitle !== nextHud.stageTitle ||
      this.hud.activeEnemyCount !== nextHud.activeEnemyCount ||
      this.hud.showAdvanceCue !== nextHud.showAdvanceCue ||
      this.hud.cigarettes !== nextHud.cigarettes ||
      this.hud.isSmoking !== nextHud.isSmoking ||
      Math.round(this.hud.smokeHoldProgress * 20) !==
        Math.round(nextHud.smokeHoldProgress * 20) ||
      this.hud.isBreatherBeat !== nextHud.isBreatherBeat ||
      this.hud.breatherMessage !== nextHud.breatherMessage ||
      this.hud.perspectiveMode !== nextHud.perspectiveMode ||
      this.hud.screen !== nextHud.screen ||
      this.hud.selectedCharacter !== nextHud.selectedCharacter ||
      this.hud.nearbyArcadeCabinet?.id !== nextHud.nearbyArcadeCabinet?.id ||
      this.hud.showBarberSplash !== nextHud.showBarberSplash ||
      this.hud.showLighterButton !== nextHud.showLighterButton ||
      this.hud.isSubwayDialogueActive !== nextHud.isSubwayDialogueActive;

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
    if (typeof window === 'undefined') {
      return { ...DEFAULT_SETTINGS, cheats: { ...DEFAULT_CHEATS } };
    }
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS, cheats: { ...DEFAULT_CHEATS } };
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        cheats: {
          ...DEFAULT_CHEATS,
          ...(parsed.cheats ?? {}),
        },
      };
    } catch {
      return { ...DEFAULT_SETTINGS, cheats: { ...DEFAULT_CHEATS } };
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
