import { AssetRegistry } from './AssetRegistry';
import { GAME_CONFIG } from './constants';
import { createEntity, GameEntity } from './Entity';
import { EventBus } from './EventBus';
import {
  EntityKind,
  FacingDirection,
  Faction,
  GameScreenState,
  GameSettings,
  PlayableCharacterId,
} from './types';
import { AnimationSystem } from '../systems/animation/AnimationSystem';
import { AudioSystem } from '../systems/audio/AudioSystem';
import { CombatSystem } from '../systems/combat/CombatSystem';
import { EnemyAISystem } from '../systems/enemies/EnemyAISystem';
import { InputSystem } from '../systems/input/InputSystem';
import { InputAction } from '../systems/input/InputTypes';
import { LevelSystem } from '../systems/levels/LevelSystem';
import { StagePortalDefinition } from '../systems/levels/LevelTypes';
import { MenuSystem } from '../systems/menus/MenuSystem';
import { Camera25D } from '../systems/rendering/Camera25D';
import { KnifeGlintPool } from '../systems/rendering/KnifeGlintPool';
import { ParticlePool } from '../systems/rendering/ParticlePool';
import {
  OpeningTitleRenderView,
  RenderPipeline,
  WallLeanRenderView,
} from '../systems/rendering/RenderPipeline';
import { RaccoonRenderView, RaccoonSequence } from '../systems/events/RaccoonSequence';
import { BasketballSystem, BasketballUpdateCallbacks } from '../systems/events/BasketballSystem';
import { VelvetRoomCallbacks, VelvetRoomPropsSystem } from '../systems/events/VelvetRoomProps';
import { GrandShowroomCallbacks, GrandShowroomSystem } from '../systems/events/GrandShowroomSystem';
import { ArcadeRoomSystem } from '../systems/events/ArcadeRoomSystem';
import { BarberEventCallbacks, BarberEventSystem } from '../systems/events/BarberEventSystem';
import { SubwayTrainSystem } from '../systems/events/SubwayTrainSystem';
import { StreetAmbientEventsSystem } from '../systems/events/StreetAmbientEventsSystem';
import { EvelynSubwayEventSystem } from '../systems/events/EvelynSubwayEventSystem';
import { FirstEncounterIntroSystem } from '../systems/events/FirstEncounterIntroSystem';
import {
  GridlockSniperCallbacks,
  GridlockSniperSystem,
} from '../systems/events/GridlockSniperSystem';
import {
  registerRichardCharacter,
  RICHARD_ANIMATION_SET_ID,
  RICHARD_ASSET_IDS,
  RICHARD_WALK_CONFIG,
} from '../characters/richard';
import {
  EVELYN_ANIMATION_SET_ID,
  EVELYN_ASSET_IDS,
  EVELYN_PLAYABLE_CONFIG,
  registerEvelynCharacter,
} from '../characters/evelyn';
import { registerEnemyRoster } from '../characters/enemies';
import { registerStageAssets } from '../characters/stageAssets';

/**
 * Decoupled GameEngine orchestrating all 8 game systems:
 * 1. Rendering (RenderPipeline + Camera25D + ParticlePool)
 * 2. Input (InputSystem: keyboard + mobile touch + gamepad)
 * 3. Animation (AnimationSystem + AnimationRegistry)
 * 4. Combat (CombatSystem + MoveRegistry)
 * 5. Enemies (EnemyAISystem + EnemyRegistry)
 * 6. Levels (LevelSystem + LevelRegistry)
 * 7. Audio (AudioSystem)
 * 8. Menus (MenuSystem)
 */
export class GameEngine {
  readonly bus: EventBus;
  readonly assets: AssetRegistry;
  readonly input: InputSystem;
  readonly animation: AnimationSystem;
  readonly combat: CombatSystem;
  readonly enemies: EnemyAISystem;
  readonly levels: LevelSystem;
  readonly audio: AudioSystem;
  readonly menus: MenuSystem;
  readonly camera: Camera25D;
  readonly particles: ParticlePool;
  readonly knifeGlints: KnifeGlintPool;
  readonly renderer: RenderPipeline;
  readonly raccoon: RaccoonSequence;
  readonly basketball: BasketballSystem;
  readonly velvetProps: VelvetRoomPropsSystem;
  readonly showroom: GrandShowroomSystem;
  readonly arcadeRoom: ArcadeRoomSystem;
  readonly barberEvent: BarberEventSystem;
  readonly subwayTrain: SubwayTrainSystem;
  readonly streetEvents: StreetAmbientEventsSystem;
  readonly evelynSubway: EvelynSubwayEventSystem;
  readonly firstEncounterIntro: FirstEncounterIntroSystem;
  readonly gridlockSniper: GridlockSniperSystem;

  private entities: GameEntity[] = [];
  private player: GameEntity | null = null;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private hitstopTimer = 0;
  private elapsedStageSeconds = 0;
  private score = 0;
  private hudSyncTimer = 0;
  private running = false;
  private arcadeModalOpen = false;
  private portalFadeAlpha = 0;
  private portalCooldown = 0;
  private portalTransition: {
    phase: 'fade_out' | 'fade_in';
    portal: StagePortalDefinition;
  } | null = null;

  // Smoke / Heal mechanic state (Hold vs. Tap, Pack Limit & Nerve/Focus trade-off)
  private cigarettes = 5;
  private readonly maxCigarettes = 5;
  private smokeState: 'idle' | 'holding' | 'tap_puff' = 'idle';
  private healHoldTime = 0;
  private smokeHealedThisCig = 0;
  private smokeTapTimer = 0;
  private smokeParticleTimer = 0;
  private wasHealHeld = false;

  // Breather beat between fights + signature 2.5D -> 2D Velvet Lounge framing
  private breatherTimer = 0;
  private breatherMessage: string | null = null;
  private velvetBreatherTriggered = false;
  private velvetDoorsOpenProgress = 0;
  private velvetDoorsAnnounced = false;
  private perspective2DBlend = 0;

  // Opening Title Screen & First-Screen Wall-Leaning Cigarette choreography
  private titleElapsed = 0;
  private visualClock = 0;
  private introCrossfadeTimer = 0;
  private leanSmokeClock = 0;
  private isPlayerWallLeaning = true;
  private isIntroStandup = false;
  private introStandupElapsed = 0;
  private introFlickSparked = false;
  private titleBuzzStage = 0;
  private lastLeanAudioStage = 0;
  private lastHitEnemyId: string | null = null;
  private prevCameraX = 0;
  private titleSmokeTimer = 0;
  private bladeGlintStates = new Map<string, string>();
  private selectedCharacter: PlayableCharacterId = 'richard';
  private characterSwitchBlend = 0;

  // Evelyn's tactical backwards roll dodge state
  private dodgeRollTimer = 0;
  private dodgeRollElapsed = 0;
  private dodgeRollCooldown = 0;
  private dodgeRollDir: 1 | -1 = -1;
  private dodgeSlideDustEmitted = false;

  private static readonly WALL_LEAN_POS = { x: 472, y: 0, z: 626 } as const;
  private static readonly INTRO_STANDUP_DURATION = 1.24;
  private static readonly INTRO_CROSSFADE_DURATION = 0.65;
  private static readonly DODGE_ROLL_DURATION = 0.53;
  private static readonly DODGE_ROLL_COOLDOWN = 0.16;

  private static cubicEaseInOut(t: number): number {
    const c = Math.max(0, Math.min(1, t));
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }

  private static readonly HIDDEN_RACCOON_VIEW: RaccoonRenderView = {
    visible: false,
    assetId: '',
    frameIndex: 0,
    position: { x: 0, y: 0, z: 0 },
    clipBottomScreenY: null,
    rotationRad: 0,
    hasLedRight: true,
  };

  private boundLoop: (timestamp: number) => void;
  private boundResize: () => void;
  private unsubscribers: Array<() => void> = [];
  private basketballCallbacks: BasketballUpdateCallbacks;
  private velvetRoomCallbacks: VelvetRoomCallbacks;
  private showroomCallbacks: GrandShowroomCallbacks;
  private barberCallbacks: BarberEventCallbacks;
  private gridlockSniperCallbacks: GridlockSniperCallbacks;

  constructor() {
    this.bus = new EventBus();
    this.assets = new AssetRegistry();
    this.input = new InputSystem();
    this.animation = new AnimationSystem(this.bus);
    this.combat = new CombatSystem(this.bus, this.animation);
    this.enemies = new EnemyAISystem(this.combat);
    this.levels = new LevelSystem(this.bus);
    this.audio = new AudioSystem(this.bus);
    this.menus = new MenuSystem(this.bus);
    this.camera = new Camera25D();
    this.particles = new ParticlePool(240, 128, 150, 48);
    this.knifeGlints = new KnifeGlintPool(16);
    this.renderer = new RenderPipeline(this.assets, this.animation);
    this.raccoon = new RaccoonSequence(this.bus);
    this.basketball = new BasketballSystem(this.bus);
    this.velvetProps = new VelvetRoomPropsSystem(this.bus);
    this.showroom = new GrandShowroomSystem(this.bus);
    this.arcadeRoom = new ArcadeRoomSystem();
    this.barberEvent = new BarberEventSystem();
    this.subwayTrain = new SubwayTrainSystem(this.bus);
    this.streetEvents = new StreetAmbientEventsSystem();
    this.evelynSubway = new EvelynSubwayEventSystem();
    this.firstEncounterIntro = new FirstEncounterIntroSystem();
    this.gridlockSniper = new GridlockSniperSystem();

    this.audio.updateSettings(this.menus.getSettings());
    this.bindEngineEvents();
    registerStageAssets(this.assets);
    registerRichardCharacter(this.assets, this.animation.registry);
    registerEvelynCharacter(this.assets, this.animation.registry);
    registerEnemyRoster(
      this.assets,
      this.animation.registry,
      this.combat.moves,
      this.enemies.registry
    );

    this.basketballCallbacks = this.createBasketballCallbacks();
    this.velvetRoomCallbacks = this.createVelvetRoomCallbacks();
    this.showroomCallbacks = this.createShowroomCallbacks();
    this.barberCallbacks = this.createBarberCallbacks();
    this.gridlockSniperCallbacks = this.createGridlockSniperCallbacks();
    this.boundLoop = this.frameLoop.bind(this);
    this.boundResize = () => this.renderer.resize();

    // Load default foundation stage so the Title Screen live backdrop is immediately ready
    this.loadStage(this.levels.registry.getDefaultLevel().id);
  }

  private bindEngineEvents(): void {
    if (this.unsubscribers.length > 0) return;
    this.unsubscribers.push(
      this.bus.on('ui:settingsChange', ({ settings }) => {
        this.audio.updateSettings(settings);
        if (this.menus.getScreen() === GameScreenState.Title) {
          this.audio.setRainAmbience(!settings.muted, 0.34);
        }
      }),
      this.bus.on(
        'combat:hit',
        ({
          attackerId,
          defenderId,
          moveId,
          hitstopMs,
          shakeTrauma,
          impactPoint,
          damage,
          isHeavy,
          strikeDirX,
        }) => {
          this.hitstopTimer = Math.max(this.hitstopTimer, hitstopMs / 1000);
          const dirX = strikeDirX ?? 1;
          const isHeavyHit = Boolean(isHeavy) || damage >= 16;
          const isBladedHit =
            moveId.includes('knife') || moveId.includes('razor') || moveId.includes('scissor');

          // Brief, impact-scaled screen shake with directional punch
          const impactShake = isHeavyHit
            ? Math.min(1.0, Math.max(shakeTrauma * 1.35, 0.56 + damage * 0.012))
            : Math.min(0.45, Math.max(shakeTrauma * 0.85, 0.22));
          this.camera.addImpactShake(impactShake, dirX);

          this.score += damage * 10;
          if (this.player) {
            if (defenderId !== this.player.id) {
              this.lastHitEnemyId = defenderId;
            } else if (attackerId !== this.player.id) {
              this.lastHitEnemyId = attackerId;
            }
          } else {
            this.lastHitEnemyId = defenderId;
          }

          if (isHeavyHit || isBladedHit) {
            // Bold black-and-white graphic hit sparks + stylized Neo-Noir neon kinetic slashes (Google Play compliant)
            const intensity = isHeavyHit ? Math.min(1.45, 0.95 + damage * 0.016) : 0.85;
            this.particles.emitHeavyImpact(impactPoint, dirX, intensity, true);
            this.particles.emitImpactRing(
              impactPoint,
              '#ffffff',
              isHeavyHit ? 64 : 46,
              isHeavyHit ? 0.24 : 0.18
            );
          } else {
            // Crisp lighter neo-noir impact pop
            this.particles.emitHeavyImpact(impactPoint, dirX, 0.58, false);
            this.particles.emitImpactRing(
              impactPoint,
              attackerId === this.player?.id
                ? GAME_CONFIG.PALETTE.cyan
                : GAME_CONFIG.PALETTE.crimson,
              36,
              0.17
            );
          }

          if (this.velvetProps.isActive() && damage >= 14) {
            this.velvetProps.triggerChandelierShimmer(0.7, this.particles);
          }
        }
      ),
      this.bus.on('combat:ko', ({ entityId }) => {
        const koEntity = this.entities.find((e) => e.id === entityId);
        if (koEntity) {
          const koPoint = {
            x: koEntity.position.x,
            y: koEntity.position.y + 92,
            z: koEntity.position.z,
          };
          this.camera.addImpactShake(0.92, -koEntity.facing);
          this.particles.emitHeavyImpact(koPoint, -koEntity.facing, 1.38, true);
          this.particles.emitImpactRing(koPoint, '#ffffff', 92, 0.32);
        }
        if (this.player && entityId === this.player.id) {
          if (this.menus.getSettings().cheats.invulnerability) {
            this.player.combat.isDead = false;
            return;
          }
          this.menus.setScreen(GameScreenState.GameOver);
        } else {
          this.score += 250;
          this.levels.notifyEnemyDefeated();
        }
      }),
      this.bus.on('level:stageCleared', () => {
        this.menus.setScreen(GameScreenState.StageClear);
      })
    );
  }

  mount(canvas: HTMLCanvasElement): void {
    this.bindEngineEvents();
    this.renderer.attachCanvas(canvas);
    this.input.attach();
    window.addEventListener('resize', this.boundResize);

    if (this.menus.getScreen() === GameScreenState.Title && !this.menus.getSettings().muted) {
      this.audio.setRainAmbience(true, 0.34);
    }

    if (!this.running) {
      this.running = true;
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.boundLoop);
    }
  }

  unmount(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.boundResize);
    this.input.detach();
    this.renderer.detachCanvas();
  }

  dispose(): void {
    this.unmount();
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.audio.dispose();
    this.bus.clear();
  }

  // --- Public Game Shell Actions ---

  /**
   * Unlocks Web Audio on first user pointer/key gesture on the Title Screen so the
   * procedural rain sound fades in immediately.
   */
  unlockTitleAmbience(): void {
    this.audio.unlock();
    if (this.menus.getScreen() === GameScreenState.Title && !this.menus.getSettings().muted) {
      this.audio.setRainAmbience(true, 0.34);
    }
  }

  selectCharacter(character: PlayableCharacterId): void {
    if (this.selectedCharacter === character) return;
    this.selectedCharacter = character;
    this.audio.unlock();
    this.audio.playCue('ui_select', 0.45);
    this.applySelectedCharacterToPlayer();
    this.pushHudSnapshot();
  }

  private applySelectedCharacterToPlayer(): void {
    if (!this.player) return;
    const isEvelyn = this.selectedCharacter === 'evelyn';
    this.player.label = isEvelyn ? 'Evelyn' : 'Richard';
    this.player.render.artworkAssetId = isEvelyn
      ? EVELYN_ASSET_IDS.combatSheet
      : RICHARD_ASSET_IDS.walkSheet;
    this.player.render.animationSetId = isEvelyn
      ? EVELYN_ANIMATION_SET_ID
      : RICHARD_ANIMATION_SET_ID;
    const scale = isEvelyn ? EVELYN_PLAYABLE_CONFIG.visualScale : RICHARD_WALK_CONFIG.visualScale;
    this.player.render.scale.x = scale;
    this.player.render.scale.y = scale;
    this.player.render.markerAccent = isEvelyn ? '#00e5ff' : GAME_CONFIG.PALETTE.crimson;
    this.animation.play(this.player, 'idle', true);
  }

  startGame(stageId?: string): void {
    this.audio.unlock();
    this.audio.setRainAmbience(false);
    this.audio.playCue('ui_confirm');
    const targetStageId = stageId ?? this.levels.getActiveLevel().id;
    const prevLeanClock = this.leanSmokeClock;
    this.loadStage(targetStageId);
    if (targetStageId === 'confessions_alley') {
      if (this.selectedCharacter === 'richard') {
        this.leanSmokeClock = prevLeanClock;
        this.isPlayerWallLeaning = true;
        this.isIntroStandup = true;
        this.introStandupElapsed = 0;
        this.introFlickSparked = false;
        this.introCrossfadeTimer = GameEngine.INTRO_CROSSFADE_DURATION;
      } else {
        // Playable Evelyn steps immediately off the brick wall ready for action
        this.isPlayerWallLeaning = false;
        this.isIntroStandup = false;
        if (this.player) {
          this.player.position.x = GameEngine.WALL_LEAN_POS.x + 14;
          this.player.position.z = GameEngine.WALL_LEAN_POS.z + 6;
          this.player.facing = FacingDirection.Right;
          this.animation.play(this.player, 'idle', true);
        }
      }
    }
    this.menus.setScreen(GameScreenState.Playing);
    this.audio.setMusicPaused(false);
    this.syncStageMusic(this.levels.getActiveLevel().id);
    this.bus.emit('engine:started', { stageId: this.levels.getActiveLevel().id });
    this.pushHudSnapshot();
  }

  private static readonly SUBWAY_MUSIC_SRC = '/assets/aistudio/5-Got-a-Light_8cd76f7c.MP4';

  private syncStageMusic(stageId: string): void {
    const isSubway =
      stageId === 'subway_metro_train' || stageId === 'subway_exit_platform';
    if (isSubway && this.menus.getScreen() === GameScreenState.Playing) {
      this.audio.setMusicTrack(GameEngine.SUBWAY_MUSIC_SRC, 0.72);
    } else {
      this.audio.setMusicTrack(null);
    }
  }

  pauseGame(): void {
    if (this.menus.getScreen() !== GameScreenState.Playing) return;
    this.audio.playCue('ui_pause');
    this.audio.setMusicPaused(true);
    this.input.clearAll();
    this.menus.setScreen(GameScreenState.Paused);
  }

  resumeGame(): void {
    if (this.menus.getScreen() !== GameScreenState.Paused) return;
    this.audio.unlock();
    this.audio.setMusicPaused(false);
    this.audio.playCue('ui_select');
    this.input.clearAll();
    this.menus.setScreen(GameScreenState.Playing);
  }

  restartStage(): void {
    this.audio.unlock();
    this.audio.playCue('ui_confirm');
    this.input.clearAll();
    this.arcadeModalOpen = false;
    this.selectedCharacter = 'richard';
    this.characterSwitchBlend = 0;
    this.titleElapsed = 0;
    this.titleBuzzStage = 0;
    this.titleSmokeTimer = 0;
    this.leanSmokeClock = 0;
    this.isIntroStandup = false;
    this.introStandupElapsed = 0;
    this.introFlickSparked = false;
    this.introCrossfadeTimer = 0;
    this.lastLeanAudioStage = 0;
    const defaultId = this.levels.registry.getDefaultLevel().id;
    this.loadStage(defaultId);
    this.menus.setScreen(GameScreenState.Title);
    this.audio.setMusicPaused(false);
    this.audio.setMusicTrack(null);
    if (!this.menus.getSettings().muted) {
      this.audio.setRainAmbience(true, 0.34);
    }
    this.bus.emit('engine:reset', { stageId: defaultId });
    this.pushHudSnapshot();
  }

  enterVelvetRoom(): void {
    this.warpToLevel('velvet_grand_entrance');
  }

  warpToLevel(stageId: string, spawnX?: number, spawnZ?: number): void {
    this.audio.unlock();
    this.audio.setRainAmbience(false);
    this.audio.playCue('ui_confirm');
    this.input.clearAll();
    this.loadStage(stageId);
    this.isPlayerWallLeaning = false;
    this.isIntroStandup = false;

    if (this.player) {
      if (spawnX !== undefined) {
        this.player.position.x = spawnX;
        this.levels.markZonesBeforeXCompleted(spawnX);
        if (stageId === 'confessions_alley' && spawnX > 7680) {
          this.barberEvent.markCompleted();
        }
      }
      if (spawnZ !== undefined) {
        this.player.position.z = spawnZ;
      }
      this.player.position.y = this.levels.getGroundHeightAt(
        this.player.position.x,
        this.player.position.z
      );
      this.player.grounded = true;
      this.animation.play(this.player, 'idle', true);
      this.camera.snapTo(
        this.player.position.x,
        this.levels.getDesiredCameraYAt(this.player.position.x)
      );
      this.prevCameraX = this.camera.getX();
    }

    this.menus.setScreen(GameScreenState.Playing);
    this.audio.setMusicPaused(false);
    this.syncStageMusic(stageId);
    this.bus.emit('engine:started', { stageId });
    this.pushHudSnapshot();
  }

  returnToTitle(): void {
    this.audio.playCue('ui_select');
    this.input.clearAll();
    this.arcadeModalOpen = false;
    this.selectedCharacter = 'richard';
    this.characterSwitchBlend = 0;
    this.titleElapsed = 0;
    this.titleBuzzStage = 0;
    this.titleSmokeTimer = 0;
    this.leanSmokeClock = 0;
    this.isIntroStandup = false;
    this.introStandupElapsed = 0;
    this.introFlickSparked = false;
    this.introCrossfadeTimer = 0;
    this.lastLeanAudioStage = 0;
    this.loadStage(this.levels.registry.getDefaultLevel().id);
    this.menus.setScreen(GameScreenState.Title);
    this.audio.setMusicPaused(false);
    this.audio.setMusicTrack(null);
    if (!this.menus.getSettings().muted) {
      this.audio.setRainAmbience(true, 0.34);
    }
    this.pushHudSnapshot();
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.audio.unlock();
    this.menus.updateSettings(patch);
  }

  toggleMute(): void {
    const current = this.menus.getSettings();
    this.updateSettings({ muted: !current.muted });
  }

  setArcadeModalOpen(open: boolean): void {
    this.arcadeModalOpen = open;
    if (open) {
      this.input.clearAll();
      if (this.player) {
        this.player.velocity.x = 0;
        this.player.velocity.z = 0;
      }
    }
  }

  dismissBarberSplash(): void {
    this.barberEvent.dismissSplash(this.barberCallbacks);
    this.pushHudSnapshot();
  }

  advanceSubwayDialogue(): boolean {
    if (this.firstEncounterIntro.isInDialogue()) {
      const advanced = this.firstEncounterIntro.advanceDialogue();
      if (advanced) {
        this.bus.emit('audio:cue', { cueId: 'ui_select', volume: 0.34 });
        this.input.clearAll();
        this.pushHudSnapshot();
      }
      return advanced;
    }
    if (!this.evelynSubway.isInDialogue()) return false;
    const advanced = this.evelynSubway.advanceDialogue();
    if (advanced) {
      this.bus.emit('audio:cue', { cueId: 'ui_select', volume: 0.34 });
      this.input.clearAll();
      this.pushHudSnapshot();
    }
    return advanced;
  }

  /**
   * Triggers Evelyn's 5-frame tactical backwards roll dodge away from her facing direction
   * (DROP -> ROLL -> TUMBLE -> LAND & SLIDE -> RECOVERY & AIM) with brief evasive i-frames.
   */
  triggerEvelynDodge(): boolean {
    if (
      this.selectedCharacter !== 'evelyn' ||
      this.menus.getScreen() !== GameScreenState.Playing ||
      this.arcadeModalOpen
    ) {
      return false;
    }
    const player = this.player;
    if (
      !player ||
      player.combat.isDead ||
      player.combat.isKnockedDown ||
      player.combat.hitstunTimer > 0 ||
      !player.grounded ||
      this.dodgeRollTimer > 0 ||
      this.dodgeRollCooldown > 0 ||
      this.isIntroStandup ||
      this.barberEvent.isIntroBlockingControl() ||
      this.evelynSubway.isControlLocked() ||
      this.firstEncounterIntro.isActive() ||
      this.subwayTrain.isCarTransitionActive()
    ) {
      return false;
    }

    this.cancelSmoking(false);
    this.isPlayerWallLeaning = false;
    player.combat.activeMoveId = null;
    player.combat.moveElapsed = 0;
    player.combat.hasHitTargets.clear();

    // Always roll away from the direction Evelyn is facing so she creates distance while staying aimed at the enemy
    this.dodgeRollDir = player.facing === FacingDirection.Right ? -1 : 1;
    this.dodgeRollTimer = GameEngine.DODGE_ROLL_DURATION;
    this.dodgeRollElapsed = 0;
    this.dodgeRollCooldown = GameEngine.DODGE_ROLL_COOLDOWN;
    this.dodgeSlideDustEmitted = false;
    player.combat.invulnerableTimer = Math.max(player.combat.invulnerableTimer, 0.36);
    player.velocity.x = 360 * this.dodgeRollDir;
    player.velocity.z = 0;

    this.animation.play(player, 'dodge_roll', true);
    this.emitActionDust(player, 'rgba(0, 229, 255, 0.45)', 6);
    return true;
  }

  loadStage(stageId: string): void {
    const level = this.levels.loadLevel(stageId, this.camera);
    this.particles.clear();
    this.knifeGlints.clear();
    this.bladeGlintStates.clear();
    this.hitstopTimer = 0;
    this.elapsedStageSeconds = 0;
    this.score = 0;
    this.portalFadeAlpha = 0;
    this.portalCooldown = 0;
    this.portalTransition = null;
    this.cigarettes = this.maxCigarettes;
    this.smokeState = 'idle';
    this.healHoldTime = 0;
    this.smokeHealedThisCig = 0;
    this.smokeTapTimer = 0;
    this.smokeParticleTimer = 0;
    this.wasHealHeld = false;
    this.breatherTimer = 0;
    this.breatherMessage = null;
    this.velvetBreatherTriggered = false;
    this.velvetDoorsOpenProgress = 0;
    this.velvetDoorsAnnounced = false;
    this.perspective2DBlend = 0;
    this.lastHitEnemyId = null;
    this.dodgeRollTimer = 0;
    this.dodgeRollElapsed = 0;
    this.dodgeRollCooldown = 0;
    this.dodgeSlideDustEmitted = false;

    const startsLeaningAtWall = level.id === 'confessions_alley';
    this.isPlayerWallLeaning = startsLeaningAtWall;
    this.isIntroStandup = false;
    this.introStandupElapsed = 0;
    this.introFlickSparked = false;

    const spawnPos = startsLeaningAtWall
      ? { ...GameEngine.WALL_LEAN_POS }
      : { ...level.playerSpawn };

    const isEvelyn = this.selectedCharacter === 'evelyn';
    const playerVisualScale = isEvelyn
      ? EVELYN_PLAYABLE_CONFIG.visualScale
      : RICHARD_WALK_CONFIG.visualScale;

    // Create active playable character (Richard or Evelyn) with registered sprite sheet and ground anchor
    this.player = createEntity({
      id: isEvelyn ? 'player_evelyn' : 'player_richard',
      label: isEvelyn ? 'Evelyn' : 'Richard',
      kind: EntityKind.Player,
      faction: Faction.Player,
      position: spawnPos,
      facing: FacingDirection.Right,
      moveSpeedX: GAME_CONFIG.DEFAULT_MOVE_SPEED_X,
      moveSpeedZ: GAME_CONFIG.DEFAULT_MOVE_SPEED_Z,
      jumpVelocity: GAME_CONFIG.DEFAULT_JUMP_VELOCITY,
      dimensions: {
        width: 106,
        height: 252,
        depth: 44,
      },
      maxHp: 100,
      maxFocus: 100,
      artworkAssetId: isEvelyn ? EVELYN_ASSET_IDS.combatSheet : RICHARD_ASSET_IDS.walkSheet,
      animationSetId: isEvelyn ? EVELYN_ANIMATION_SET_ID : RICHARD_ANIMATION_SET_ID,
      scale: {
        x: playerVisualScale,
        y: playerVisualScale,
      },
      markerAccent: isEvelyn ? '#00e5ff' : GAME_CONFIG.PALETTE.crimson,
    });

    this.entities = [this.player];
    this.raccoon.reset(level.id === 'confessions_alley');
    this.basketball.reset(level.basketballCourt);
    this.velvetProps.reset(level.id === 'velvet_grand_entrance');
    this.showroom.reset(level.id === 'velvet_grand_showroom');
    this.arcadeRoom.configureForLevel(level.id);
    this.barberEvent.reset(level.id === 'confessions_alley', false);
    this.subwayTrain.reset(level.id === 'subway_metro_train', false);
    this.streetEvents.reset(
      level.id === 'confessions_alley' || level.id === 'velvet_lounge_street'
    );
    this.evelynSubway.reset(level.id === 'subway_exit_platform' && !isEvelyn);
    this.firstEncounterIntro.reset();
    this.gridlockSniper.reset(level.id === 'gridlock_sniper_street');
    this.camera.snapTo(
      startsLeaningAtWall ? 0 : this.player.position.x,
      this.levels.getDesiredCameraYAt(this.player.position.x)
    );
    this.prevCameraX = this.camera.getX();
  }

  private executePortalTransition(portal: StagePortalDefinition): void {
    if (!this.player) return;

    const targetLevel = this.levels.switchLevelPreserveProgress(
      portal.targetLevelId,
      this.camera,
      portal.targetSpawn.x
    );

    this.player.position.x = portal.targetSpawn.x;
    this.player.position.y = portal.targetSpawn.y;
    this.player.position.z = portal.targetSpawn.z;
    this.player.velocity.x = 0;
    this.player.velocity.y = 0;
    this.player.velocity.z = 0;
    const activeScale =
      this.selectedCharacter === 'evelyn'
        ? EVELYN_PLAYABLE_CONFIG.visualScale
        : RICHARD_WALK_CONFIG.visualScale;
    this.player.render.scale.x = activeScale;
    this.player.render.scale.y = activeScale;
    this.player.grounded = true;
    this.player.combat.activeMoveId = null;
    this.player.combat.hitstunTimer = 0;
    this.dodgeRollTimer = 0;
    this.dodgeRollElapsed = 0;
    this.dodgeRollCooldown = 0;
    this.dodgeSlideDustEmitted = false;
    this.cancelSmoking(false);
    if (portal.targetFacing !== undefined) {
      this.player.facing = portal.targetFacing;
    }

    if (
      targetLevel.id === 'confessions_alley' &&
      this.levels.isLevelCompleted('confessions_alley')
    ) {
      this.velvetDoorsOpenProgress = 1;
      this.velvetDoorsAnnounced = true;
    }

    this.entities = [this.player];
    this.particles.clear();
    this.knifeGlints.clear();
    this.bladeGlintStates.clear();
    this.hitstopTimer = 0;
    this.basketball.reset(targetLevel.basketballCourt);
    this.velvetProps.reset(targetLevel.id === 'velvet_grand_entrance');
    this.showroom.reset(targetLevel.id === 'velvet_grand_showroom');
    this.arcadeRoom.configureForLevel(targetLevel.id);
    this.barberEvent.reset(targetLevel.id === 'confessions_alley', true);
    this.subwayTrain.reset(
      targetLevel.id === 'subway_metro_train',
      this.levels.isLevelCompleted('subway_metro_train')
    );
    this.streetEvents.reset(
      targetLevel.id === 'confessions_alley' || targetLevel.id === 'velvet_lounge_street'
    );
    this.evelynSubway.reset(
      targetLevel.id === 'subway_exit_platform' && this.selectedCharacter !== 'evelyn'
    );
    this.gridlockSniper.reset(targetLevel.id === 'gridlock_sniper_street');
    this.camera.snapTo(
      this.player.position.x,
      this.levels.getDesiredCameraYAt(this.player.position.x)
    );
    this.prevCameraX = this.camera.getX();
    this.syncStageMusic(targetLevel.id);
    this.pushHudSnapshot();
  }

  // --- Main Fixed-Timestep 60fps Loop ---

  private frameLoop(timestamp: number): void {
    if (!this.running) return;

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const clampedDt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.MAX_FRAME_DT);

    const screen = this.menus.getScreen();
    const snapshot = this.arcadeModalOpen
      ? this.input.getSnapshot()
      : this.input.update(clampedDt);

    // Handle global pause / confirm shortcuts cleanly
    if (
      !this.arcadeModalOpen &&
      !this.barberEvent.isSplashShowing() &&
      screen === GameScreenState.Playing &&
      snapshot.justPressed[InputAction.Pause]
    ) {
      this.pauseGame();
    } else if (
      screen === GameScreenState.Paused &&
      !this.menus.isSubModalOpen() &&
      snapshot.justPressed[InputAction.Pause]
    ) {
      this.resumeGame();
    } else if (
      screen === GameScreenState.Title &&
      !this.menus.isSubModalOpen() &&
      snapshot.justPressed[InputAction.Confirm]
    ) {
      this.startGame();
    }

    const activeScreen = this.menus.getScreen();
    const settings = this.menus.getSettings();
    const speedScale = settings.cheats.doubleSpeed ? 2 : 1;

    this.visualClock += clampedDt;
    if (this.introCrossfadeTimer > 0) {
      this.introCrossfadeTimer = Math.max(0, this.introCrossfadeTimer - clampedDt);
    }

    if (activeScreen === GameScreenState.Title) {
      this.camera.snapTo(0, 0);
      this.updateTitleSequence(clampedDt);
    } else if (activeScreen === GameScreenState.Playing && !this.arcadeModalOpen) {
      // Smooth 60fps delta-time progression for Richard's intro flick-standup animation
      if (this.isIntroStandup) {
        this.introStandupElapsed += clampedDt;
        this.leanSmokeClock += clampedDt;

        // Trigger subtle ember spark & flick cue right as Richard flicks the butt (frame 7)
        if (!this.introFlickSparked && this.introStandupElapsed >= 0.42) {
          this.introFlickSparked = true;
          this.audio.playCue('lighter_flick', 0.28);
          this.particles.emitBurst(
            { x: GameEngine.WALL_LEAN_POS.x + 42, y: 189, z: GameEngine.WALL_LEAN_POS.z },
            8,
            {
              color: '#ff8a3d',
              speedMin: 45,
              speedMax: 150,
              sizeMin: 1.8,
              sizeMax: 3.6,
              lifeMin: 0.22,
              lifeMax: 0.48,
              gravity: 340,
              spreadY: 0.75,
            }
          );
        }

        if (this.introStandupElapsed >= GameEngine.INTRO_STANDUP_DURATION) {
          this.isIntroStandup = false;
          this.isPlayerWallLeaning = false;
          if (this.player) {
            this.player.position.x = GameEngine.WALL_LEAN_POS.x + 14;
            this.player.position.z = GameEngine.WALL_LEAN_POS.z + 6;
            this.player.facing = FacingDirection.Right;
            this.animation.play(this.player, 'idle', true);
          }
          this.input.clearAll();
        }
      } else if (this.isPlayerWallLeaning) {
        this.leanSmokeClock += clampedDt;
      }

      this.accumulator += clampedDt * speedScale;
      let steps = 0;
      const maxSteps = speedScale > 1 ? 8 : 4;
      while (this.accumulator >= GAME_CONFIG.FIXED_DT && steps < maxSteps) {
        this.stepSimulation(GAME_CONFIG.FIXED_DT);
        this.accumulator -= GAME_CONFIG.FIXED_DT;
        steps += 1;
      }
      if (steps >= maxSteps) {
        this.accumulator = 0;
      }

      this.hudSyncTimer += clampedDt;
      if (this.hudSyncTimer >= 0.08) {
        this.hudSyncTimer = 0;
        this.pushHudSnapshot();
      }
    }

    const activeLevel = this.levels.getActiveLevel();
    const isTitleBackdrop = activeScreen === GameScreenState.Title;
    const openingTitle = this.buildOpeningTitleRenderView(isTitleBackdrop);

    // Advance zero-allocation pooled rain streaks for title & outdoor neo-noir gameplay
    const isOutdoorStage =
      activeLevel.id === 'confessions_alley' ||
      activeLevel.id === 'basketball_court_minigame' ||
      activeLevel.id === 'velvet_lounge_street' ||
      activeLevel.id === 'gridlock_sniper_street' ||
      activeLevel.id === 'gridlock_hunters_truck' ||
      activeLevel.id === 'sloan_tower_blockade';
    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
    const camXNow = this.camera.getX();
    const camDeltaX = camXNow - this.prevCameraX;
    this.prevCameraX = camXNow;

    if (isTitleBackdrop) {
      const targetRain = Math.round((isMobileViewport ? 72 : 128) * openingTitle.rainIntensity);
      this.particles.updateRain(
        clampedDt,
        GAME_CONFIG.LOGICAL_WIDTH,
        GAME_CONFIG.LOGICAL_HEIGHT,
        targetRain,
        0
      );
      this.particles.update(clampedDt);
    } else if (activeScreen === GameScreenState.Playing && !this.arcadeModalOpen) {
      const targetRain = isOutdoorStage ? (isMobileViewport ? 44 : 78) : 0;
      this.particles.updateRain(
        clampedDt,
        GAME_CONFIG.LOGICAL_WIDTH,
        GAME_CONFIG.LOGICAL_HEIGHT,
        targetRain,
        camDeltaX
      );
    }

    const wallLean = this.buildWallLeanRenderView(
      isTitleBackdrop || (activeLevel.id === 'confessions_alley' && this.isPlayerWallLeaning)
    );
    const introCrossfadeAlpha =
      this.introCrossfadeTimer > 0
        ? GameEngine.cubicEaseInOut(this.introCrossfadeTimer / GameEngine.INTRO_CROSSFADE_DURATION)
        : 0;

    this.renderer.render({
      level: activeLevel,
      camera: this.camera,
      entities: this.entities,
      activeHitboxes: this.combat.getActiveHitboxes(),
      particles: this.particles,
      knifeGlints: this.knifeGlints,
      raccoon:
        activeLevel.id === 'confessions_alley'
          ? this.raccoon.getRenderView()
          : GameEngine.HIDDEN_RACCOON_VIEW,
      basketball: this.basketball.getRenderView(this.player),
      velvetRoom: this.velvetProps.getRenderView(),
      showroom: this.showroom.getRenderView(this.player),
      arcadeRoom: this.arcadeRoom.getRenderView(),
      barberEvent: this.barberEvent.getRenderView(),
      subwayTrain: this.subwayTrain.getRenderView(),
      streetEvents: this.streetEvents.getRenderView(),
      evelynSubway: this.evelynSubway.getRenderView(),
      firstEncounterIntro: this.firstEncounterIntro.getRenderView(),
      gridlockSniper: this.gridlockSniper.getRenderView(),
      getGroundHeightAt: (x, z) => this.levels.getGroundHeightAt(x, z),
      smokeEmber: this.getSmokeEmberView(),
      wallLean,
      openingTitle,
      visualClock: this.visualClock,
      introCrossfadeAlpha,
      perspective2DBlend: this.perspective2DBlend,
      portalFadeAlpha: this.portalFadeAlpha,
      velvetLoungeDoorsOpen: this.velvetDoorsOpenProgress,
      allEncountersCleared:
        activeLevel.id === 'subway_metro_train'
          ? this.subwayTrain.isExitReady()
          : this.levels.isLevelCompleted(activeLevel.id) &&
            !this.barberEvent.isFightActiveOrPending(),
      showStageGuides: settings.showStageGuides,
      isTitleBackdrop,
    });

    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  private updateTitleSequence(dt: number): void {
    const prevElapsed = this.titleElapsed;
    this.titleElapsed += dt;
    this.leanSmokeClock += dt;

    // Slow moody neon ballast buzz ticks synced to the centered sign flickering on out of pure black
    if (prevElapsed < 0.65 && this.titleElapsed >= 0.65 && this.titleBuzzStage < 1) {
      this.titleBuzzStage = 1;
      this.audio.playCue('neon_buzz', 0.2);
    } else if (prevElapsed < 1.38 && this.titleElapsed >= 1.38 && this.titleBuzzStage < 2) {
      this.titleBuzzStage = 2;
      this.audio.playCue('neon_buzz', 0.25);
    } else if (prevElapsed < 2.12 && this.titleElapsed >= 2.12 && this.titleBuzzStage < 3) {
      this.titleBuzzStage = 3;
      this.audio.playCue('neon_buzz', 0.3);
    }

    const targetCharBlend = this.selectedCharacter === 'evelyn' ? 1 : 0;
    const blendStep = Math.min(1, dt * 7.5);
    this.characterSwitchBlend += (targetCharBlend - this.characterSwitchBlend) * blendStep;

    // Soft inhale/exhale audio accents & pooled smoke trails synced to Richard's leaning cigarette loop
    if (this.titleElapsed >= 4.75 && this.selectedCharacter === 'richard') {
      const cyclePos = this.leanSmokeClock % 7.4;
      if (cyclePos >= 2.55 && cyclePos < 3.3 && this.lastLeanAudioStage !== 1) {
        this.lastLeanAudioStage = 1;
        this.audio.playCue('smoke_inhale', 0.2);
      } else if (cyclePos >= 5.55 && cyclePos < 6.4 && this.lastLeanAudioStage !== 2) {
        this.lastLeanAudioStage = 2;
        this.audio.playCue('smoke_exhale', 0.22);
        this.particles.emitSmokeTrail(
          { x: GameEngine.WALL_LEAN_POS.x + 12, y: 204, z: GameEngine.WALL_LEAN_POS.z + 2 },
          4,
          {
            driftX: 16,
            riseSpeedMin: 26,
            riseSpeedMax: 48,
            startSize: 5,
            endSize: 22,
            lifeMin: 0.9,
            lifeMax: 1.55,
            alpha: 0.36,
          }
        );
      } else if (cyclePos < 1.4) {
        this.lastLeanAudioStage = 0;
      }

      this.titleSmokeTimer += dt;
      if (this.titleSmokeTimer >= 0.24) {
        this.titleSmokeTimer = 0;
        const atMouth = cyclePos >= 2.15 && cyclePos < 3.7;
        this.particles.emitSmokeTrail(
          {
            x: GameEngine.WALL_LEAN_POS.x + (atMouth ? 16 : 28),
            y: atMouth ? 202 : 178,
            z: GameEngine.WALL_LEAN_POS.z + 2,
          },
          1,
          {
            driftX: 7,
            riseSpeedMin: 22,
            riseSpeedMax: 42,
            startSize: 3.2,
            endSize: 15,
            lifeMin: 0.85,
            lifeMax: 1.45,
            alpha: 0.28,
          }
        );
      }
    }
  }

  private buildOpeningTitleRenderView(active: boolean): OpeningTitleRenderView {
    if (!active) {
      return {
        active: false,
        elapsed: this.visualClock,
        neonPower: 1,
        bgReveal: 1,
        rainIntensity: 0,
        cameraPanT: 1,
        signMoveT: 1,
      };
    }

    const t = this.titleElapsed;
    let neonPower = 0;

    // Phase 1 (0.00s - 0.65s): Pure pitch-black opening screen
    // Phase 2 (0.65s - 3.55s): Slow dramatic neon flicker-in centered BIG on screen, then hero hold
    // Phase 3 (3.55s - 6.55s): Slow cubic-eased shrink & glide to original brick-facade position
    // Phase 4 (4.75s - 6.95s): Alley, rain & wall-leaning Richard smoothly emerge from black
    if (t < 0.65) {
      neonPower = 0;
    } else if (t < 0.78) {
      // First faint hesitant spark
      neonPower = GameEngine.cubicEaseInOut((t - 0.65) / 0.13) * 0.36;
    } else if (t < 0.92) {
      neonPower = 0.36 * (1 - (t - 0.78) / 0.14) + 0.03;
    } else if (t < 1.38) {
      // Dark suspenseful beat
      neonPower = 0.03;
    } else if (t < 1.52) {
      // Second stronger sputter
      neonPower = 0.03 + GameEngine.cubicEaseInOut((t - 1.38) / 0.14) * 0.68;
    } else if (t < 1.62) {
      neonPower = 0.14;
    } else if (t < 1.74) {
      neonPower = 0.62;
    } else if (t < 2.12) {
      // Dim hum before full ignition
      neonPower = 0.11;
    } else if (t < 2.34) {
      neonPower = 0.11 + GameEngine.cubicEaseInOut((t - 2.12) / 0.22) * 0.81;
    } else if (t < 2.44) {
      neonPower = 0.42;
    } else if (t < 2.78) {
      neonPower = 0.42 + GameEngine.cubicEaseInOut((t - 2.44) / 0.34) * 0.58;
    } else {
      // Steady 90% glow with occasional rapid 2-frame (~33ms) electrical micro-flickers
      const cycle = (t - 2.78) % 4.2;
      const microFlickerA = cycle >= 2.1 && cycle < 2.135;
      const microFlickerB = cycle >= 2.2 && cycle < 2.235;
      const microFlickerC = cycle >= 3.85 && cycle < 3.885;
      if (microFlickerA || microFlickerC) {
        neonPower = 0.34;
      } else if (microFlickerB) {
        neonPower = 0.48;
      } else {
        neonPower = 0.97 + Math.sin(t * 14) * 0.018;
      }
    }

    // Slow 3.0s shrink & glide from big center-screen hero to exact original building position
    const signMoveT = GameEngine.cubicEaseInOut((t - 3.55) / 3.0);
    // Alley & Richard gently emerge out of darkness as the sign nears its home above the doorway
    const bgReveal = GameEngine.cubicEaseInOut((t - 4.75) / 2.2);
    const rainIntensity = GameEngine.cubicEaseInOut((t - 4.35) / 2.3);
    const cameraPanT = 1;

    return {
      active: true,
      elapsed: t,
      neonPower: Math.max(0, Math.min(1, neonPower)),
      bgReveal,
      rainIntensity,
      cameraPanT,
      signMoveT,
    };
  }

  private buildWallLeanRenderView(active: boolean): WallLeanRenderView {
    if (!active) {
      return {
        active: false,
        mode: 'smoke_loop',
        assetId: RICHARD_ASSET_IDS.leanSmokeSheet,
        position: { ...GameEngine.WALL_LEAN_POS },
        scale: RICHARD_WALK_CONFIG.visualScale,
        frameA: 0,
        frameB: 0,
        blend: 0,
        emberAtMouth: false,
        emberProgress: 0,
        emberIntensity: 0,
        exhaleProgress: 0,
        flickProgress: 0,
        loopTime: 0,
        selectedCharacter: this.selectedCharacter,
        characterSwitchBlend: this.characterSwitchBlend,
      };
    }

    // Bottom row (frames 5 -> 6 -> 7 -> 8 -> 9): smooth cubic-eased flick & stand-up off the wall
    if (this.isIntroStandup) {
      const t = this.introStandupElapsed;
      const total = GameEngine.INTRO_STANDUP_DURATION;
      const flickProgress = Math.max(0, Math.min(1, t / total));
      let frameA = 5;
      let frameB = 5;
      let blend = 0;
      let offsetX = 0;
      let offsetZ = 0;

      if (t < 0.21) {
        frameA = 5;
        frameB = 6;
        blend = GameEngine.cubicEaseInOut((t - 0.08) / 0.13);
      } else if (t < 0.42) {
        frameA = 6;
        frameB = 7;
        blend = GameEngine.cubicEaseInOut((t - 0.29) / 0.13);
      } else if (t < 0.64) {
        frameA = 7;
        frameB = 8;
        blend = GameEngine.cubicEaseInOut((t - 0.5) / 0.14);
      } else if (t < 0.94) {
        frameA = 8;
        frameB = 9;
        blend = GameEngine.cubicEaseInOut((t - 0.76) / 0.18);
      } else {
        frameA = 9;
        frameB = 9;
        blend = 0;
        const stepT = GameEngine.cubicEaseInOut((t - 0.94) / Math.max(0.01, total - 0.94));
        offsetX = stepT * 14;
        offsetZ = stepT * 6;
      }

      const emberPulse08 = 0.5 + 0.5 * Math.sin((this.leanSmokeClock * Math.PI * 2) / 0.8);
      return {
        active: true,
        mode: 'flick_standup',
        assetId: RICHARD_ASSET_IDS.leanSmokeSheet,
        position: {
          x: GameEngine.WALL_LEAN_POS.x + offsetX,
          y: 0,
          z: GameEngine.WALL_LEAN_POS.z + offsetZ,
        },
        scale: RICHARD_WALK_CONFIG.visualScale,
        frameA,
        frameB,
        blend,
        emberAtMouth: false,
        emberProgress: 0,
        emberIntensity: flickProgress < 0.78 ? 0.72 + emberPulse08 * 0.28 : 0,
        exhaleProgress: 0,
        flickProgress,
        loopTime: this.leanSmokeClock,
        selectedCharacter: 'richard',
        characterSwitchBlend: 0,
      };
    }

    // Top row (frames 0 -> 1 -> 2 -> 3 -> 4): seamless cubic-eased wall-lean smoking loop
    const cycle = this.leanSmokeClock % 7.4;
    const emberPulse08 = 0.5 + 0.5 * Math.sin((this.leanSmokeClock * Math.PI * 2) / 0.8);
    let frameA = 0;
    let frameB = 0;
    let blend = 0;
    let emberAtMouth = false;
    let emberProgress = 0;
    let emberIntensity = 0.52 + emberPulse08 * 0.26;
    let exhaleProgress = 0;

    if (cycle < 1.65) {
      frameA = 0;
      frameB = 0;
      blend = 0;
    } else if (cycle < 2.15) {
      frameA = 0;
      frameB = 1;
      blend = GameEngine.cubicEaseInOut((cycle - 1.65) / 0.5);
      emberProgress = blend * 0.58;
    } else if (cycle < 2.55) {
      frameA = 1;
      frameB = 2;
      blend = GameEngine.cubicEaseInOut((cycle - 2.15) / 0.4);
      emberProgress = 0.58 + blend * 0.42;
      emberAtMouth = blend > 0.55;
      emberIntensity = 0.62 + blend * 0.34 + emberPulse08 * 0.08;
    } else if (cycle < 3.3) {
      frameA = 2;
      frameB = 2;
      blend = 0;
      emberAtMouth = true;
      emberProgress = 1;
      emberIntensity = 0.84 + emberPulse08 * 0.16;
    } else if (cycle < 3.7) {
      frameA = 2;
      frameB = 3;
      blend = GameEngine.cubicEaseInOut((cycle - 3.3) / 0.4);
      emberProgress = 1 - blend * 0.25;
      emberAtMouth = blend < 0.4;
      emberIntensity = 0.86 - blend * 0.24 + emberPulse08 * 0.12;
    } else if (cycle < 5.25) {
      frameA = 3;
      frameB = 3;
      blend = 0;
      emberProgress = 0.72;
      emberIntensity = 0.54 + emberPulse08 * 0.24;
    } else if (cycle < 5.6) {
      frameA = 3;
      frameB = 4;
      blend = GameEngine.cubicEaseInOut((cycle - 5.25) / 0.35);
      emberProgress = 0.72 * (1 - blend);
      emberIntensity = (0.56 + emberPulse08 * 0.2) * (1 - blend);
      exhaleProgress = blend * 0.22;
    } else if (cycle < 6.95) {
      frameA = 4;
      frameB = 4;
      blend = 0;
      emberProgress = 0;
      emberIntensity = 0;
      exhaleProgress = 0.22 + ((cycle - 5.6) / 1.35) * 0.78;
    } else {
      frameA = 4;
      frameB = 0;
      blend = GameEngine.cubicEaseInOut((cycle - 6.95) / 0.45);
      emberProgress = 0;
      emberIntensity = blend * (0.52 + emberPulse08 * 0.26);
      exhaleProgress = 1;
    }

    return {
      active: true,
      mode: 'smoke_loop',
      assetId: RICHARD_ASSET_IDS.leanSmokeSheet,
      position: { ...GameEngine.WALL_LEAN_POS },
      scale: RICHARD_WALK_CONFIG.visualScale,
      frameA,
      frameB,
      blend,
      emberAtMouth,
      emberProgress,
      emberIntensity,
      exhaleProgress,
      flickProgress: 0,
      loopTime: this.leanSmokeClock,
      selectedCharacter: this.selectedCharacter,
      characterSwitchBlend: this.characterSwitchBlend,
    };
  }

  private createBasketballCallbacks(): BasketballUpdateCallbacks {
    return {
      onScoreBasket: (points) => {
        this.score += points;
        if (this.player && !this.player.combat.isDead) {
          this.player.combat.hp = Math.min(this.player.combat.maxHp, this.player.combat.hp + 10);
          this.player.combat.focus = Math.min(
            this.player.combat.maxFocus,
            this.player.combat.focus + 20
          );
        }
        this.camera.addTrauma(0.2);
      },
      onBallHitEnemy: (enemy, damage, knockbackX) => {
        const oneHit = this.menus.getSettings().cheats.oneHitKill;
        const resolvedDamage = oneHit ? Math.max(damage, enemy.combat.hp) : damage;
        enemy.combat.hp = Math.max(0, enemy.combat.hp - resolvedDamage);
        enemy.combat.activeMoveId = null;
        enemy.combat.hitstunTimer = 0.28;
        enemy.render.hitFlashTimer = 0.11;
        enemy.velocity.x = knockbackX;
        this.lastHitEnemyId = enemy.id;
        this.score += resolvedDamage * 10;
        this.camera.addTrauma(0.18);

        if (enemy.combat.hp <= 0 && !enemy.combat.isDead) {
          enemy.combat.isDead = true;
          enemy.combat.deathTimer = 0;
          enemy.combat.isKnockedDown = false;
          enemy.combat.hitstunTimer = 0;
          const set = this.animation.registry.getSet(enemy.render.animationSetId);
          this.animation.play(enemy, set?.clips.death ? 'death' : 'knockdown', true);
          this.bus.emit('combat:ko', {
            entityId: enemy.id,
            killerId: this.player?.id ?? 'basketball',
          });
        }
      },
      onBallDeflectHit: () => {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
        this.camera.addTrauma(0.22);
      },
      onBallPunctured: () => {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.085);
        this.camera.addTrauma(0.45);
      },
    };
  }

  private createVelvetRoomCallbacks(): VelvetRoomCallbacks {
    return {
      onPropSlamEnemy: (enemy, bonusDamage, stunSeconds) => {
        const oneHit = this.menus.getSettings().cheats.oneHitKill;
        const resolvedDamage = oneHit ? Math.max(bonusDamage, enemy.combat.hp) : bonusDamage;
        enemy.combat.hp = Math.max(0, enemy.combat.hp - resolvedDamage);
        enemy.combat.activeMoveId = null;
        enemy.combat.hitstunTimer = Math.max(enemy.combat.hitstunTimer, 0.24);
        if (enemy.ai) {
          enemy.ai.staggerTimer = Math.max(enemy.ai.staggerTimer ?? 0, stunSeconds);
        }
        enemy.render.hitFlashTimer = 0.12;
        this.lastHitEnemyId = enemy.id;
        this.score += resolvedDamage * 15;
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);

        if (enemy.combat.hp <= 0 && !enemy.combat.isDead) {
          enemy.combat.isDead = true;
          enemy.combat.deathTimer = 0;
          enemy.combat.isKnockedDown = false;
          enemy.combat.hitstunTimer = 0;
          const set = this.animation.registry.getSet(enemy.render.animationSetId);
          this.animation.play(enemy, set?.clips.death ? 'death' : 'knockdown', true);
          this.bus.emit('combat:ko', {
            entityId: enemy.id,
            killerId: this.player?.id ?? 'velvet_prop',
          });
        }
      },
      onPropCallout: (text, x, y, z, color) => {
        this.basketball.spawnCallout(text, x, y, z, color);
      },
      onCameraTrauma: (amount) => {
        this.camera.addTrauma(amount);
      },
    };
  }

  private createShowroomCallbacks(): GrandShowroomCallbacks {
    const applyEnemyImpact = (
      enemy: GameEntity,
      rawDamage: number,
      stunSeconds: number,
      knockbackX?: number,
      knockdown = false
    ) => {
      const oneHit = this.menus.getSettings().cheats.oneHitKill;
      const resolvedDamage = oneHit ? Math.max(rawDamage, enemy.combat.hp) : rawDamage;
      enemy.combat.hp = Math.max(0, enemy.combat.hp - resolvedDamage);
      enemy.combat.activeMoveId = null;
      enemy.combat.hitstunTimer = Math.max(enemy.combat.hitstunTimer, 0.28);
      if (enemy.ai) {
        enemy.ai.staggerTimer = Math.max(enemy.ai.staggerTimer ?? 0, stunSeconds);
      }
      if (knockbackX !== undefined) {
        enemy.velocity.x = knockbackX;
      }
      if (knockdown && enemy.combat.hp > 0) {
        enemy.combat.isKnockedDown = true;
        enemy.combat.knockdownTimer = 0.78;
        enemy.velocity.y = Math.max(enemy.velocity.y, 170);
        enemy.grounded = false;
        this.animation.play(enemy, 'knockdown', true);
      }
      enemy.render.hitFlashTimer = 0.12;
      this.lastHitEnemyId = enemy.id;
      this.score += resolvedDamage * 15;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);

      if (enemy.combat.hp <= 0 && !enemy.combat.isDead) {
        enemy.combat.isDead = true;
        enemy.combat.deathTimer = 0;
        enemy.combat.isKnockedDown = false;
        enemy.combat.hitstunTimer = 0;
        const set = this.animation.registry.getSet(enemy.render.animationSetId);
        this.animation.play(enemy, set?.clips.death ? 'death' : 'knockdown', true);
        this.bus.emit('combat:ko', {
          entityId: enemy.id,
          killerId: this.player?.id ?? 'showroom_prop',
        });
      }
    };

    return {
      onFurnitureSlamEnemy: (enemy, bonusDamage, stunSeconds, knockbackX) => {
        applyEnemyImpact(enemy, bonusDamage, stunSeconds, knockbackX, false);
      },
      onWeaponHitEnemy: (enemy, damage, knockbackX, knockdown, calloutText, calloutColor) => {
        applyEnemyImpact(enemy, damage, 0.45, knockbackX, knockdown);
        this.basketball.spawnCallout(
          calloutText,
          enemy.position.x,
          enemy.position.y + 228,
          enemy.position.z,
          calloutColor
        );
      },
      onShowroomCallout: (text, x, y, z, color) => {
        this.basketball.spawnCallout(text, x, y, z, color);
      },
      onCameraTrauma: (amount) => {
        this.camera.addTrauma(amount);
      },
    };
  }

  private createGridlockSniperCallbacks(): GridlockSniperCallbacks {
    return {
      onAudioCue: (cueId, volume) => {
        this.bus.emit('audio:cue', { cueId, volume });
      },
      onCameraTrauma: (amount) => {
        this.camera.addTrauma(amount);
      },
      onCallout: (text, x, y, z, color) => {
        this.basketball.spawnCallout(text, x, y, z, color);
      },
      onHitEnemy: (enemy, damage, knockbackX, knockdown, calloutText, calloutColor, killerId) => {
        if (enemy.combat.isDead) return;
        const oneHit = this.menus.getSettings().cheats.oneHitKill;
        const resolvedDamage = oneHit ? Math.max(damage, enemy.combat.hp) : damage;
        enemy.combat.hp = Math.max(0, enemy.combat.hp - resolvedDamage);
        enemy.combat.activeMoveId = null;
        enemy.combat.hitstunTimer = Math.max(enemy.combat.hitstunTimer, 0.32);
        enemy.velocity.x = knockbackX;
        enemy.render.hitFlashTimer = 0.14;
        this.lastHitEnemyId = enemy.id;
        this.score += resolvedDamage * 15;
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);

        this.basketball.spawnCallout(
          calloutText,
          enemy.position.x,
          enemy.position.y + 236,
          enemy.position.z,
          calloutColor
        );

        if (enemy.combat.hp <= 0) {
          enemy.combat.isDead = true;
          enemy.combat.deathTimer = 0;
          enemy.combat.isKnockedDown = false;
          enemy.combat.hitstunTimer = 0;
          const set = this.animation.registry.getSet(enemy.render.animationSetId);
          this.animation.play(enemy, set?.clips.death ? 'death' : 'knockdown', true);
          this.bus.emit('combat:ko', {
            entityId: enemy.id,
            killerId,
          });
        } else if (knockdown) {
          enemy.combat.isKnockedDown = true;
          enemy.combat.knockdownTimer = 0.82;
          enemy.velocity.y = Math.max(enemy.velocity.y, 175);
          enemy.grounded = false;
          this.animation.play(enemy, 'knockdown', true);
        }
      },
      onHitPlayer: (player, damage, knockbackX) => {
        if (player.combat.isDead || player.combat.invulnerableTimer > 0) return;
        const invuln = this.menus.getSettings().cheats.invulnerability;
        const applied = invuln ? 0 : damage;
        player.combat.hp = Math.max(0, player.combat.hp - applied);
        player.combat.activeMoveId = null;
        player.combat.hitstunTimer = Math.max(player.combat.hitstunTimer, 0.34);
        player.combat.invulnerableTimer = Math.max(player.combat.invulnerableTimer, 0.55);
        player.velocity.x = knockbackX;
        player.render.hitFlashTimer = 0.14;
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
        this.camera.addImpactShake(0.62, Math.sign(knockbackX) || 1);
        this.animation.play(player, 'hurt', true);

        if (player.combat.hp <= 0 && !invuln) {
          player.combat.isDead = true;
          player.combat.deathTimer = 0;
          this.animation.play(player, 'knockdown', true);
          this.bus.emit('combat:ko', {
            entityId: player.id,
            killerId: 'enemy_sniper',
          });
        }
      },
    };
  }

  private createBarberCallbacks(): BarberEventCallbacks {
    return {
      onLockCamera: (minX, maxX) => {
        this.camera.lock(minX, maxX, 0);
        this.bus.emit('camera:locked', { zoneId: 'boss_barber', minX, maxX });
      },
      onUnlockCamera: () => {
        this.camera.unlock();
        this.bus.emit('camera:unlocked', { zoneId: 'boss_barber' });
      },
      onRichardQuip: (text, x, y, z) => {
        this.basketball.spawnCallout(text, x, y, z, '#f7efe0');
      },
      onAudioCue: (cueId, volume) => {
        this.bus.emit('audio:cue', { cueId, volume });
      },
      onBladeGlint: (x, y, z, facing) => {
        this.knifeGlints.trigger({
          worldX: x,
          worldY: y,
          worldZ: z,
          facing,
          baseOffsetX: 28,
          baseOffsetY: 136,
          tipOffsetX: 80,
          tipOffsetY: 168,
          scale: 1.28,
          tingVolume: 0.72,
        });
      },
      onSpawnBarberBoss: (x, z) => {
        const barber = this.enemies.registry.createEnemyEntity({
          archetypeId: 'the_barber',
          x,
          z,
          facing: -1,
        });
        if (barber) {
          barber.position.y = this.levels.getGroundHeightAt(barber.position.x, barber.position.z);
          this.entities.push(barber);
          this.barberEvent.registerSpawnedBossId(barber.id);
          this.lastHitEnemyId = barber.id;
        }
      },
      onBossCleared: () => {
        this.score += 1500;
        if (this.cigarettes < this.maxCigarettes) {
          this.cigarettes = Math.min(this.maxCigarettes, this.cigarettes + 1);
        }
        this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.65 });
        if (this.player) {
          this.basketball.spawnCallout(
            'BARBER DEFEATED! +1500',
            this.player.position.x,
            255,
            this.player.position.z,
            '#f7c865'
          );
        }
        this.breatherTimer = 5.8;
        this.breatherMessage = "Joe's Barber Shop cleared · Head right to the Subway Tunnel Stop";
      },
    };
  }

  private stepSimulation(dt: number): void {
    // Handle smooth fade transitions through stage portals (e.g. Velvet Lounge open doors, fence break)
    if (this.portalTransition) {
      const isUpDoorEntry = Boolean(this.portalTransition.portal.requireMoveUp);
      const fadeSpeed = isUpDoorEntry && this.portalTransition.phase === 'fade_out' ? 1 / 0.34 : 1 / 0.16;
      if (this.player) {
        this.player.velocity.x = 0;
        this.player.velocity.z = 0;
      }

      if (this.portalTransition.phase === 'fade_out') {
        if (isUpDoorEntry && this.player) {
          const doorCenterX =
            (this.portalTransition.portal.minX + this.portalTransition.portal.maxX) * 0.5;
          const dx = doorCenterX - this.player.position.x;
          this.player.position.x += dx * Math.min(1, dt * 8);
          this.player.position.z = Math.max(
            this.portalTransition.portal.minZ - 12,
            this.player.position.z - 125 * dt
          );
          const depthShrink = 1 - 0.14 * this.portalFadeAlpha;
          this.player.render.scale.x = RICHARD_WALK_CONFIG.visualScale * depthShrink;
          this.player.render.scale.y = RICHARD_WALK_CONFIG.visualScale * depthShrink;
          this.animation.update([this.player], dt);
        }
        this.portalFadeAlpha = Math.min(1, this.portalFadeAlpha + fadeSpeed * dt);
        if (this.portalFadeAlpha >= 1) {
          this.executePortalTransition(this.portalTransition.portal);
          this.portalTransition.phase = 'fade_in';
        }
      } else {
        this.portalFadeAlpha = Math.max(0, this.portalFadeAlpha - fadeSpeed * dt);
        if (this.portalFadeAlpha <= 0) {
          this.portalTransition = null;
          this.portalCooldown = 0.65;
        }
      }
      return;
    }

    if (this.portalCooldown > 0) {
      this.portalCooldown = Math.max(0, this.portalCooldown - dt);
    }

    // Hitstop pauses gameplay kinematics briefly on heavy hits while camera shake decays
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      if (this.player) {
        this.camera.follow(
          this.player.position.x,
          this.player.facing,
          dt,
          this.levels.getDesiredCameraYAt(this.player.position.x)
        );
      }
      return;
    }

    const ballCallbacks = this.basketballCallbacks;
    const ballPos = this.basketball.getBallPosition();

    const cheats = this.menus.getSettings().cheats;
    if (cheats.infiniteAmmo) {
      this.cigarettes = this.maxCigarettes;
      if (this.player) {
        this.player.combat.focus = this.player.combat.maxFocus;
      }
    }

    this.elapsedStageSeconds += dt;
    this.updateBreatherAndPerspective(dt);
    this.processPlayerInput(dt);
    if (!this.firstEncounterIntro.isActive()) {
      this.enemies.update(
        this.entities,
        this.player,
        dt,
        (x, z) => this.levels.isFootprintBlocked(x, z),
        {
          x: ballPos.x,
          z: ballPos.z,
          state: this.basketball.getState(),
        },
        (x) => this.levels.getFloorBoundsAt(x)
      );
    }
    this.combat.update(
      this.entities,
      dt,
      (attacker, defender, move, impactPoint) => {
        if (this.player && defender.id === this.player.id) {
          // Mid-fight smoking risk: getting clocked while smoking interrupts the drag for counter-hit damage
          if (this.smokeState !== 'idle') {
            this.cancelSmoking(true);
            const bonusDamage = Math.max(3, Math.round(move.damage * 0.25));
            this.player.combat.hp = Math.max(
              cheats.invulnerability ? 0 : 1,
              this.player.combat.hp - bonusDamage
            );
            this.basketball.spawnCallout(
              'CAUGHT SMOKING!',
              this.player.position.x,
              238,
              this.player.position.z,
              '#ff6861'
            );
          }
          const verdict = this.basketball.handleIncomingAttackOnPlayer(
            attacker,
            this.player,
            move,
            impactPoint,
            this.particles,
            ballCallbacks
          );
          if (verdict === 'punctured' && cheats.infiniteAmmo) {
            return 'deflected';
          }
          return verdict;
        }
        return 'allow';
      },
      cheats
    );
    this.integratePhysics(dt);
    if (this.subwayTrain.isActive()) {
      this.subwayTrain.constrainActorsAndHandleDoors(
        this.player,
        this.entities,
        this.camera.isLocked(),
        this.input.getSnapshot().move.x
      );
    }
    this.basketball.update(dt, this.player, this.entities, this.particles, ballCallbacks);
    if (this.velvetProps.isActive()) {
      this.velvetProps.update(
        dt,
        this.player,
        this.entities,
        this.particles,
        this.velvetRoomCallbacks
      );
    }
    if (this.showroom.isActive()) {
      this.showroom.update(
        dt,
        this.player,
        this.entities,
        this.particles,
        (x, z) => this.levels.getGroundHeightAt(x, z),
        this.showroomCallbacks
      );
    }
    if (this.arcadeRoom.isActive()) {
      this.arcadeRoom.update(dt, this.player);
    }
    if (this.subwayTrain.isActive()) {
      this.subwayTrain.update(
        dt,
        this.player,
        this.levels.isLevelCompleted('subway_metro_train'),
        {
          onCallout: (text, x, y, z, color) => {
            this.basketball.spawnCallout(text, x, y, z, color);
          },
          onStationArrived: () => {
            this.breatherTimer = 6.5;
            this.breatherMessage =
              'District 3 · Station Platform — Move Up at the front doors to step out';
          },
        }
      );
    }
    if (this.streetEvents.isActive()) {
      this.streetEvents.update(
        dt,
        this.camera.getX(),
        this.levels.getActiveLevel().worldWidth,
        (x) => this.levels.getFloorBoundsAt(x)
      );
    }
    if (this.evelynSubway.isActive()) {
      this.evelynSubway.update(dt, this.player, {
        onLighterFlick: () => {
          this.bus.emit('audio:cue', { cueId: 'lighter_flick', volume: 0.62 });
        },
        onSmokeExhale: (sx, sy, sz) => {
          this.bus.emit('audio:cue', { cueId: 'smoke_exhale', volume: 0.24 });
          this.particles.emitSmokeTrail({ x: sx, y: sy, z: sz }, 3, {
            driftX: -8,
            riseSpeedMin: 20,
            riseSpeedMax: 42,
            startSize: 4,
            endSize: 16,
            lifeMin: 0.85,
            lifeMax: 1.55,
            alpha: 0.42,
            tint: '226, 232, 246',
          });
        },
        onLightingComplete: () => {
          if (this.player) {
            this.animation.play(this.player, 'idle', true);
          }
        },
      });
    }
    if (this.firstEncounterIntro.isActive()) {
      this.firstEncounterIntro.update(dt, this.player, this.entities, this.animation);
    }
    if (this.gridlockSniper.isActive()) {
      this.gridlockSniper.update(
        dt,
        this.player,
        this.entities,
        this.particles,
        this.gridlockSniperCallbacks
      );
    }
    this.barberEvent.update(dt, this.player, this.entities, this.barberCallbacks);
    this.updateBladedEnemyGlints();
    this.animation.update(this.entities, dt);
    if (this.player && this.levels.getActiveLevel().id === 'confessions_alley') {
      this.raccoon.update(dt, this.player.position.x, this.elapsedStageSeconds, this.particles);
      // Rising steam from the Subway Entrance sidewalk vent grate in the custom stage artwork
      if (this.player.position.x >= 7200 && Math.random() < dt * 4.2) {
        this.particles.emitSmokeTrail({ x: 8198, y: 12, z: 558 }, 1, {
          driftX: 12,
          riseSpeedMin: 26,
          riseSpeedMax: 48,
          startSize: 9,
          endSize: 28,
          lifeMin: 0.9,
          lifeMax: 1.55,
          alpha: 0.26,
          tint: '198, 218, 248',
        });
      }
    } else if (this.levels.getActiveLevel().id === 'velvet_lounge_street') {
      // Subtle idling taxi exhaust & midnight street grate steam on District 3 · Velvet Access
      if (Math.random() < dt * 4.5) {
        this.particles.emitSmokeTrail({ x: 432, y: 20, z: 586 }, 1, {
          driftX: 18,
          riseSpeedMin: 24,
          riseSpeedMax: 44,
          startSize: 10,
          endSize: 32,
          lifeMin: 0.85,
          lifeMax: 1.45,
          alpha: 0.22,
          tint: '186, 206, 248',
        });
      }
    }
    this.particles.update(dt);
    this.knifeGlints.update(dt, this.bus);

    const deferEncounterTriggers =
      (this.smokeState !== 'idle' && !this.camera.isLocked()) ||
      this.barberEvent.isIntroBlockingControl() ||
      (this.barberEvent.isFightActiveOrPending() && this.camera.isLocked());
    this.levels.update(
      this.player,
      this.entities,
      this.camera,
      {
        spawnEnemies: (requests) => {
          this.breatherTimer = 0;
          this.breatherMessage = null;
          let fromCurtains = false;
          let fromBooths = false;
          const newlySpawned: GameEntity[] = [];
          for (let i = 0; i < requests.length; i++) {
            const spawned = this.enemies.registry.createEnemyEntity(requests[i]);
            if (spawned) {
              spawned.position.y = this.levels.getGroundHeightAt(
                spawned.position.x,
                spawned.position.z
              );
              this.entities.push(spawned);
              newlySpawned.push(spawned);
              if (spawned.ai?.archetypeId === 'knife_punk') {
                this.knifeGlints.trigger({
                  entityId: spawned.id,
                  baseOffsetX: 18,
                  baseOffsetY: 112,
                  tipOffsetX: 60,
                  tipOffsetY: 136,
                  scale: 1.12,
                  tingVolume: 0.65,
                });
              }
              if (this.showroom.isActive()) {
                if (spawned.position.x >= 900) fromCurtains = true;
                else fromBooths = true;
              }
            }
          }
          if (
            this.selectedCharacter === 'richard' &&
            this.player &&
            this.levels.getActiveLevel().id === 'confessions_alley' &&
            !this.firstEncounterIntro.hasPlayed() &&
            this.levels.getCurrentZoneLabel() === 'Back Alley · Loading Dock'
          ) {
            const lockBounds = this.camera.getLockBounds();
            this.firstEncounterIntro.begin(
              this.player,
              newlySpawned,
              lockBounds ? lockBounds.maxX : 2520,
              this.animation
            );
          }
          if (this.showroom.isActive() && (fromCurtains || fromBooths)) {
            this.showroom.triggerEmergenceFlash(fromCurtains, fromBooths);
          }
        },
        onWaveStarted: (zone, waveIndex) => {
          if (zone.id === 'zone_gridlock_sniper_street' && waveIndex === 2) {
            // Start of Wave 3: Evelyn Cross ambushes & defeats the rooftop sniper, shifting reticle to Neon Cyan
            this.gridlockSniper.triggerWave3Transition(this.gridlockSniperCallbacks);
          } else if (zone.id === 'zone_gridlock_hunters_duo' && waveIndex === 0) {
            this.basketball.spawnCallout('BRADLEY & MANNING!', 640, 265, 610, '#f97316');
          }
        },
        onAmbushTriggered: (ambush) => {
          if (ambush.audioCueId) {
            this.bus.emit('audio:cue', { cueId: ambush.audioCueId, volume: 0.65 });
          }
          if (ambush.calloutText && ambush.spawns.length > 0) {
            const lead = ambush.spawns[0];
            this.basketball.spawnCallout(ambush.calloutText, lead.x - 40, 265, lead.z, '#ff6861');
          }
        },
        onZoneCleared: (zone) => {
          // Recharge +1 smoke between fights and grant a natural calm breather beat
          const gainedSmoke = this.cigarettes < this.maxCigarettes;
          if (gainedSmoke) {
            this.cigarettes = Math.min(this.maxCigarettes, this.cigarettes + 1);
          }

          if (zone.id === 'zone_basketball_court' && this.player) {
            this.score += 1000;
            this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.55 });
            this.basketball.spawnCallout(
              'COURT CLEARED! +1000',
              this.player.position.x,
              245,
              this.player.position.z,
              '#f7c865'
            );
          } else if (zone.id === 'zone_velvet_grand_entrance' && this.player) {
            this.score += 800;
            this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.58 });
            this.basketball.spawnCallout(
              'DOORMEN DOWN! GRAND SHOWROOM ►',
              Math.min(920, Math.max(360, this.player.position.x)),
              250,
              this.player.position.z,
              '#f7c865'
            );
            this.breatherTimer = 6.0;
            this.breatherMessage = 'Grand Entrance clear · Step through the Showroom archway';
          } else if (zone.id === 'zone_velvet_grand_showroom' && this.player) {
            this.score += 1500;
            this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.62 });
            this.basketball.spawnCallout(
              'SHOWROOM CLEARED! +1500',
              Math.min(920, Math.max(360, this.player.position.x)),
              255,
              this.player.position.z,
              '#f7c865'
            );
            this.breatherTimer = 6.5;
            this.breatherMessage = 'Grand Showroom clear · Stage belongs to Richard';
          } else if (zone.id === 'zone_subway_car_3' && this.player) {
            this.score += 600;
            this.bus.emit('audio:cue', { cueId: 'breather_hum', volume: 0.52 });
            this.basketball.spawnCallout(
              'CAR 3 CLEAR · PUSH FORWARD ►',
              Math.min(1180, Math.max(260, this.player.position.x)),
              248,
              this.player.position.z,
              '#00e5ff'
            );
            this.breatherTimer = 4.6;
            this.breatherMessage = 'Car 3 clear · Fight forward into Car 2 ►';
          } else if (zone.id === 'zone_subway_car_2' && this.player) {
            this.score += 750;
            this.bus.emit('audio:cue', { cueId: 'breather_hum', volume: 0.54 });
            this.basketball.spawnCallout(
              'CAR 2 CLEAR · FRONT CAB ►',
              Math.min(2440, Math.max(1460, this.player.position.x)),
              248,
              this.player.position.z,
              '#00e5ff'
            );
            this.breatherTimer = 4.6;
            this.breatherMessage = 'Car 2 clear · Push forward to the Front Cab ►';
          } else if (zone.id === 'zone_subway_car_1' && this.player) {
            this.score += 1000;
            this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.6 });
            this.basketball.spawnCallout(
              'TRAIN CLEARED! BRAKING FOR DISTRICT 3',
              Math.min(3520, Math.max(2840, this.player.position.x)),
              252,
              this.player.position.z,
              '#f7c865'
            );
            this.breatherTimer = 5.4;
            this.breatherMessage = 'Train cleared · Pulling into District 3 · Velvet Access';
          } else if (zone.id === 'zone_velvet_street_crossing' && this.player) {
            this.score += 900;
            this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.62 });
            this.basketball.spawnCallout(
              'THE VELVET LOUNGE · ENTER ▲',
              Math.min(1080, Math.max(360, this.player.position.x)),
              250,
              this.player.position.z,
              '#d896ff'
            );
            this.breatherTimer = 6.2;
            this.breatherMessage = 'Crossing clear · Move Up at The Velvet Lounge entrance ▲';
          } else if (zone.id === 'zone_parking_garage_ambush' && this.player) {
            this.score += 900;
            this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.6 });
            this.basketball.spawnCallout(
              'GARAGE CLEAR · GRIDLOCK ►',
              Math.min(960, Math.max(320, this.player.position.x)),
              250,
              this.player.position.z,
              '#7ef9ff'
            );
            this.breatherTimer = 5.4;
            this.breatherMessage = 'Parking Garage clear · Head out to Gridlock Street ►';
          } else if (zone.id === 'zone_gridlock_sniper_street' && this.player) {
            this.gridlockSniper.markCleared();
            this.score += 1500;
            this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.64 });
            this.basketball.spawnCallout(
              'OVERWATCH CLEAR! +1500',
              Math.min(960, Math.max(320, this.player.position.x)),
              255,
              this.player.position.z,
              '#00F0FF'
            );
            this.breatherTimer = 6.0;
            this.breatherMessage = 'Gridlock Street clear · Advance right to The Hunters ►';
          } else if (zone.id === 'zone_gridlock_hunters_duo' && this.player) {
            this.score += 2000;
            this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.68 });
            this.basketball.spawnCallout(
              'HUNTERS DOWN! +2000',
              Math.min(960, Math.max(320, this.player.position.x)),
              258,
              this.player.position.z,
              '#f7c865'
            );
            this.breatherTimer = 6.2;
            this.breatherMessage = 'Bradley & Manning defeated · Advance to Sloan Tower ►';
          } else {
            this.bus.emit('audio:cue', { cueId: 'breather_hum', volume: 0.52 });
            if (this.player) {
              const injured = this.player.combat.hp < this.player.combat.maxHp;
              this.breatherTimer = 5.2;
              this.breatherMessage = injured
                ? 'Take a breather — Hold cigarette to heal'
                : gainedSmoke
                  ? 'Alley clear · +1 Smoke'
                  : 'Alley clear · Catch your breath';
            }
          }
        },
      },
      deferEncounterTriggers
    );

    // Check enterable stage portals (Subway stairs, Subway exit doors, Velvet Lounge entrance, Arcade, Court)
    if (this.player && this.portalCooldown <= 0) {
      const moveZ = this.input.getSnapshot().move.z;
      const triggeredPortal = this.levels.findTriggeredPortal(this.player, this.camera, moveZ);
      const portalReady =
        !triggeredPortal ||
        (triggeredPortal.id === 'portal_subway_to_velvet_street'
          ? this.subwayTrain.isExitReady()
          : triggeredPortal.id === 'portal_to_subway_train'
            ? !this.barberEvent.isFightActiveOrPending()
            : true);
      if (triggeredPortal && portalReady) {
        if (triggeredPortal.isNextStageExit) {
          this.portalCooldown = 1.4;
          this.input.clearAll();
          this.audio.playCue('ui_confirm');
          this.bus.emit('level:stageCleared', {
            stageId: this.levels.getActiveLevel().id,
          });
          return;
        }
        this.portalTransition = {
          phase: 'fade_out',
          portal: triggeredPortal,
        };
        if (triggeredPortal.requireMoveUp) {
          this.cancelSmoking(false);
          this.animation.play(this.player, 'walk', true);
        }
        this.input.clearAll();
        this.audio.playCue('ui_select');
      }
    }

    // Prune defeated enemies in-place after their death animation and fade-out finish
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const entity = this.entities[i];
      const despawnTime = entity.ai?.archetypeId === 'the_girl' ? 2.0 : 2.15;
      if (
        entity.kind === EntityKind.Enemy &&
        entity.combat.isDead &&
        entity.combat.deathTimer >= despawnTime
      ) {
        this.entities.splice(i, 1);
      }
    }

    if (this.player) {
      this.camera.follow(
        this.player.position.x,
        this.player.facing,
        dt,
        this.levels.getDesiredCameraYAt(this.player.position.x)
      );
    }
  }

  private updateBreatherAndPerspective(dt: number): void {
    if (this.breatherTimer > 0) {
      // Keep breather prompt gently alive while Richard is actively taking a drag
      const decayRate = this.smokeState !== 'idle' ? 0.25 : 1;
      this.breatherTimer = Math.max(0, this.breatherTimer - dt * decayRate);
      if (this.breatherTimer <= 0) {
        this.breatherMessage = null;
      }
    }

    if (!this.player) return;

    const perspective = this.levels.getPerspectiveModeAt(this.player.position.x);
    const target2D = perspective.mode === '2d' ? 1 : 0;
    const blendStep = Math.min(1, dt * 4.5);
    this.perspective2DBlend += (target2D - this.perspective2DBlend) * blendStep;

    // Quiet atmospheric breather beat right as Richard steps onto The Velvet Lounge 2D sidewalk
    if (
      !this.velvetBreatherTriggered &&
      this.levels.getActiveLevel().id === 'confessions_alley' &&
      perspective.mode === '2d' &&
      !this.camera.isLocked()
    ) {
      this.velvetBreatherTriggered = true;
      this.bus.emit('audio:cue', { cueId: 'breather_hum', volume: 0.56 });
      this.breatherTimer = 4.6;
      this.breatherMessage =
        this.player.combat.hp < this.player.combat.maxHp
          ? 'The Velvet Lounge · Catch a smoke before the doors'
          : 'The Velvet Lounge · 2D Entrance';
    }
  }

  private cancelSmoking(interruptedByHit: boolean): void {
    if (this.smokeState === 'idle') return;
    if (this.smokeState === 'holding' && this.smokeHealedThisCig >= 5 && this.cigarettes > 0) {
      this.cigarettes = Math.max(0, this.cigarettes - 1);
    }
    this.smokeState = 'idle';
    this.healHoldTime = 0;
    this.smokeHealedThisCig = 0;
    this.smokeTapTimer = 0;
    this.smokeParticleTimer = 0;
    if (this.player && !interruptedByHit) {
      const clipId = this.player.animation.clipId;
      if (clipId === 'smoke_light' || clipId === 'smoke_drag' || clipId === 'smoke_tap') {
        this.animation.play(this.player, 'idle', true);
      }
    }
  }

  /**
   * Resolves exact cigarette tip coordinates in world-offset space for each frame
   * of Richard's in-game smoking sprite sheet (frames 0..4, including frame 0).
   */
  private getSmokingTipAnchor(player: GameEntity): {
    offsetX: number;
    offsetY: number;
    showEmber: boolean;
    isLighting: boolean;
  } {
    const frame = this.animation.getCurrentFrame(player);
    const sheetIdx = frame ? frame.frameIndex : 0;
    // Pixel-measured world offsets against feet_center ground anchor on richard_smoke_spritesheet
    switch (sheetIdx) {
      case 0:
        // Frame 0: holding lighter spark in both hands at chest height
        return { offsetX: -7, offsetY: 174, showEmber: true, isLighting: true };
      case 1:
        // Frame 1: lighter flame touching cigarette tip right beneath chin
        return { offsetX: 25, offsetY: 207, showEmber: true, isLighting: true };
      case 2:
        // Frame 2: inhaling cigarette at lips
        return { offsetX: 24, offsetY: 208, showEmber: true, isLighting: false };
      case 3:
        // Frame 3: cigarette perched in lips
        return { offsetX: 21, offsetY: 216, showEmber: true, isLighting: false };
      case 4:
      default:
        // Frame 4: exhaling curling smoke plume from lips
        return { offsetX: 15, offsetY: 222, showEmber: false, isLighting: false };
    }
  }

  private updateBladedEnemyGlints(): void {
    for (let i = 0; i < this.entities.length; i++) {
      const entity = this.entities[i];
      const archetypeId = entity.ai?.archetypeId;
      if (entity.kind !== EntityKind.Enemy || entity.combat.isDead || !archetypeId) continue;
      if (
        archetypeId !== 'knife_punk' &&
        archetypeId !== 'the_barber' &&
        archetypeId !== 'masked_punk' &&
        archetypeId !== 'hunter_bradley' &&
        archetypeId !== 'hunter_manning'
      ) {
        continue;
      }

      const aiState = entity.ai?.behaviorState ?? 'idle';
      const queuedOrActive = entity.combat.activeMoveId ?? entity.ai?.queuedMoveId ?? '';
      const key = `${aiState}:${queuedOrActive}`;
      const prevKey = this.bladeGlintStates.get(entity.id);

      if (key !== prevKey) {
        this.bladeGlintStates.set(entity.id, key);
        if (archetypeId === 'hunter_manning') {
          if (entity.combat.activeMoveId === 'manning_shotgun') {
            // Crisp buckshot muzzle flare when Manning fires his pump-action shotgun
            const mx = entity.position.x + entity.facing * 92;
            const my = entity.position.y + 128;
            const mz = entity.position.z + 2;
            this.particles.emitBurst({ x: mx, y: my, z: mz }, 12, {
              color: '#ffb703',
              speedMin: 180,
              speedMax: 440,
              sizeMin: 2.6,
              sizeMax: 6.2,
              lifeMin: 0.08,
              lifeMax: 0.18,
              gravity: 80,
              spreadY: 0.45,
            });
          }
          continue;
        }
        const isBladedWindup =
          aiState === 'windup' &&
          (archetypeId === 'knife_punk' ||
            archetypeId === 'masked_punk' ||
            archetypeId === 'hunter_bradley' ||
            queuedOrActive === 'barber_scissor_slash' ||
            queuedOrActive === 'barber_razor_dash');
        const isBladedStrikeStart =
          entity.combat.activeMoveId === 'knife_punk_slash' ||
          entity.combat.activeMoveId === 'masked_lunge' ||
          entity.combat.activeMoveId === 'bradley_lunge' ||
          entity.combat.activeMoveId === 'barber_razor_dash';

        if (isBladedWindup || (isBladedStrikeStart && !prevKey?.startsWith('windup:'))) {
          if (
            archetypeId === 'knife_punk' ||
            archetypeId === 'masked_punk' ||
            archetypeId === 'hunter_bradley'
          ) {
            this.knifeGlints.trigger({
              entityId: entity.id,
              baseOffsetX: 22,
              baseOffsetY: 112,
              tipOffsetX: 66,
              tipOffsetY: 138,
              scale: archetypeId === 'hunter_bradley' ? 1.2 : 1.08,
              tingVolume: 0.62,
            });
          } else {
            const isRazorDash = queuedOrActive === 'barber_razor_dash';
            this.knifeGlints.trigger({
              entityId: entity.id,
              baseOffsetX: isRazorDash ? 20 : 28,
              baseOffsetY: isRazorDash ? 124 : 138,
              tipOffsetX: isRazorDash ? 88 : 78,
              tipOffsetY: isRazorDash ? 112 : 168,
              scale: isRazorDash ? 1.32 : 1.15,
              tingVolume: isRazorDash ? 0.74 : 0.6,
            });
          }
        }
      }

      // Emit pooled steam trail wisps during Barber's Hot Towel Snap
      if (
        archetypeId === 'the_barber' &&
        entity.combat.activeMoveId === 'barber_hot_towel' &&
        Math.random() < 0.45
      ) {
        this.particles.emitSmokeTrail(
          {
            x: entity.position.x + entity.facing * 56,
            y: entity.position.y + 132,
            z: entity.position.z + 2,
          },
          1,
          {
            driftX: entity.facing * 36,
            riseSpeedMin: 28,
            riseSpeedMax: 56,
            startSize: 6,
            endSize: 22,
            lifeMin: 0.45,
            lifeMax: 0.85,
            alpha: 0.34,
            tint: '236, 240, 248',
          }
        );
      }
    }
  }

  private emitSmokePuff(player: GameEntity, count: number): void {
    const anchor = this.getSmokingTipAnchor(player);
    const tipX = player.position.x + player.facing * anchor.offsetX;
    const tipY = player.position.y + anchor.offsetY;
    const tipZ = player.position.z + 2;
    this.particles.emitSmokeTrail({ x: tipX, y: tipY, z: tipZ }, count, {
      driftX: player.facing * 12,
      riseSpeedMin: 26,
      riseSpeedMax: 54,
      startSize: 4,
      endSize: 18,
      lifeMin: 0.72,
      lifeMax: 1.35,
      alpha: 0.44,
      tint: '226, 230, 242',
    });
  }

  private getSmokeEmberView(): {
    active: boolean;
    x: number;
    y: number;
    z: number;
    intensity: number;
    isLighting: boolean;
    pulse: number;
  } {
    if (!this.player || this.smokeState === 'idle') {
      return { active: false, x: 0, y: 0, z: 0, intensity: 0, isLighting: false, pulse: 0 };
    }
    const anchor = this.getSmokingTipAnchor(this.player);
    // Crisp 0.8-second radial ember pulse
    const pulse = 0.5 + 0.5 * Math.sin((this.visualClock * Math.PI * 2) / 0.8);
    return {
      active: anchor.showEmber,
      x: this.player.position.x + this.player.facing * anchor.offsetX,
      y: this.player.position.y + anchor.offsetY,
      z: this.player.position.z + 2,
      intensity: anchor.isLighting ? 0.88 + pulse * 0.12 : 0.72 + pulse * 0.28,
      isLighting: anchor.isLighting,
      pulse,
    };
  }

  private updateSmokeMechanic(player: GameEntity, dt: number): boolean {
    const snap = this.input.getSnapshot();
    const healHeld = snap.held[InputAction.Heal];
    const healJustPressed = snap.justPressed[InputAction.Heal];
    const healJustReleased = this.wasHealHeld && !healHeld;
    this.wasHealHeld = healHeld;

    const inSafeZone =
      !this.camera.isLocked() &&
      this.entities.every((e) => e.kind !== EntityKind.Enemy || e.combat.isDead);

    const wantsInterruptMove =
      Math.abs(snap.move.x) > 0.35 ||
      Math.abs(snap.move.z) > 0.35 ||
      snap.justPressed[InputAction.Kick] ||
      snap.justPressed[InputAction.HeavyAttack] ||
      snap.justPressed[InputAction.Jump] ||
      snap.justPressed[InputAction.Dodge];

    // Quick tap puff recovery lock (short & snappy, cancelable right at end)
    if (this.smokeState === 'tap_puff') {
      this.smokeTapTimer -= dt;
      this.smokeParticleTimer += dt;
      if (this.smokeParticleTimer >= 0.14) {
        this.smokeParticleTimer = 0;
        this.emitSmokePuff(player, 2);
      }
      player.velocity.x = 0;
      player.velocity.z = 0;
      if (this.smokeTapTimer <= 0 || player.combat.hitstunTimer > 0) {
        this.smokeState = 'idle';
        this.smokeTapTimer = 0;
      }
      return true;
    }

    // When close to Evelyn after she asks "Got a light?", the Heal button becomes a Bic Lighter
    if (
      this.smokeState === 'idle' &&
      healJustPressed &&
      player.grounded &&
      player.combat.hitstunTimer <= 0 &&
      !player.combat.activeMoveId &&
      this.evelynSubway.canOfferLight(player)
    ) {
      if (this.evelynSubway.triggerLightSequence(player)) {
        this.animation.play(player, 'walk', true);
        return true;
      }
    }

    // Start smoking when Heal button is pressed while grounded & able
    if (
      this.smokeState === 'idle' &&
      healJustPressed &&
      player.grounded &&
      player.combat.hitstunTimer <= 0 &&
      !player.combat.activeMoveId
    ) {
      if (this.cigarettes <= 0) {
        this.audio.playCue('ui_select');
        this.basketball.spawnCallout(
          'OUT OF SMOKES',
          player.position.x,
          236,
          player.position.z,
          '#b8afa6'
        );
        return false;
      }

      this.smokeState = 'holding';
      this.healHoldTime = 0;
      this.smokeHealedThisCig = 0;
      this.smokeParticleTimer = 0;
      player.velocity.x = 0;
      player.velocity.z = 0;
      this.animation.play(player, 'smoke_light', true);
      return true;
    }

    // Active hold-to-smoke state — Richard keeps smoking for as long as the button is held
    if (this.smokeState === 'holding') {
      if (player.combat.hitstunTimer > 0 || !player.grounded) {
        this.cancelSmoking(true);
        return false;
      }

      this.healHoldTime += dt;
      player.velocity.x = 0;
      player.velocity.z = 0;

      // Tap release (< 0.28s): Quick Puff for smaller instant heal without locking Richard in place
      if (healJustReleased && this.healHoldTime < 0.28) {
        const quickHeal = inSafeZone ? 12 : 9;
        const canQuickHeal = player.combat.hp < player.combat.maxHp && player.combat.focus >= 4;
        const before = player.combat.hp;
        if (canQuickHeal) {
          player.combat.hp = Math.min(player.combat.maxHp, player.combat.hp + quickHeal);
          player.combat.focus = Math.max(0, player.combat.focus - (inSafeZone ? 7 : 11));
          this.cigarettes = Math.max(0, this.cigarettes - 1);
        }
        const gained = Math.round(player.combat.hp - before);
        this.smokeState = 'tap_puff';
        this.smokeTapTimer = 0.42;
        this.smokeParticleTimer = 0;
        this.animation.play(player, 'smoke_tap', true);
        this.emitSmokePuff(player, 4);
        if (gained > 0) {
          this.basketball.spawnCallout(
            `+${gained} HP`,
            player.position.x,
            234,
            player.position.z,
            '#f7c865'
          );
        }
        return true;
      }

      // Released after sustained hold OR player actively dodges/attacks out of it
      if (!healHeld || wantsInterruptMove) {
        if (this.smokeHealedThisCig > 0) {
          this.cigarettes = Math.max(0, this.cigarettes - 1);
          const totalHealed = Math.round(this.smokeHealedThisCig);
          if (totalHealed >= 1) {
            this.basketball.spawnCallout(
              `+${totalHealed} HP`,
              player.position.x,
              238,
              player.position.z,
              '#f7c865'
            );
          }
        }
        this.emitSmokePuff(player, 4);
        this.bus.emit('audio:cue', { cueId: 'smoke_exhale', volume: 0.4 });
        this.smokeState = 'idle';
        this.healHoldTime = 0;
        this.smokeHealedThisCig = 0;
        this.animation.play(player, 'idle', true);
        return false;
      }

      // Sustained hold past 0.28s: keep smoking smoothly as long as held, trickling vitality while eligible
      if (this.healHoldTime >= 0.28) {
        const maxHealPerCig = inSafeZone ? 40 : 32;
        const healRate = inSafeZone ? 22 : 16;
        const focusDrainRate = inSafeZone ? 6 : 13;

        const canTrickle =
          player.combat.hp < player.combat.maxHp &&
          this.smokeHealedThisCig < maxHealPerCig &&
          player.combat.focus > 0;

        if (canTrickle) {
          const healDelta = Math.min(
            healRate * dt,
            player.combat.maxHp - player.combat.hp,
            maxHealPerCig - this.smokeHealedThisCig
          );
          player.combat.hp += healDelta;
          this.smokeHealedThisCig += healDelta;
          player.combat.focus = Math.max(0, player.combat.focus - focusDrainRate * dt);
        }

        // Continuous rising cigarette smoke curls while holding the smoke button
        this.smokeParticleTimer += dt;
        if (this.smokeParticleTimer >= 0.19) {
          this.smokeParticleTimer = 0;
          this.emitSmokePuff(player, 2);
        }
      }
      return true;
    }

    return false;
  }

  private processPlayerInput(dt: number): void {
    const player = this.player;
    if (!player || player.combat.isDead || player.combat.isKnockedDown) {
      this.cancelSmoking(true);
      return;
    }

    if (this.evelynSubway.isControlLocked() || this.firstEncounterIntro.isActive()) {
      this.cancelSmoking(true);
      player.velocity.x = 0;
      player.velocity.z = 0;
      player.facing = FacingDirection.Right;
      if (this.evelynSubway.isInDialogue() || this.firstEncounterIntro.isInDialogue()) {
        const dlgSnap = this.input.getSnapshot();
        if (
          dlgSnap.justPressed[InputAction.Kick] ||
          dlgSnap.justPressed[InputAction.HeavyAttack] ||
          dlgSnap.justPressed[InputAction.Jump] ||
          dlgSnap.justPressed[InputAction.Heal]
        ) {
          this.advanceSubwayDialogue();
        }
      }
      return;
    }

    if (this.subwayTrain.isCarTransitionActive()) {
      this.cancelSmoking(true);
      player.velocity.x = 0;
      player.velocity.z = 0;
      this.animation.play(player, 'walk');
      return;
    }

    if (this.updateSmokeMechanic(player, dt)) {
      return;
    }

    const infiniteAmmo = this.menus.getSettings().cheats.infiniteAmmo;
    const snap = this.input.getSnapshot();

    // Hold player input cleanly while Richard flicks the butt, lights Evelyn's cigarette, or during Barber's intro
    if (
      this.isIntroStandup ||
      this.barberEvent.isIntroBlockingControl() ||
      this.evelynSubway.isControlLocked()
    ) {
      player.velocity.x = 0;
      player.velocity.z = 0;
      if (this.barberEvent.isIntroBlockingControl() || this.evelynSubway.isControlLocked()) {
        player.facing = FacingDirection.Right;
      }
      return;
    }

    // Fallback wall-lean release if leaning outside the intro sequence
    if (this.isPlayerWallLeaning) {
      const wantsToStepOff =
        Math.abs(snap.move.x) > 0.12 ||
        Math.abs(snap.move.z) > 0.12 ||
        snap.justPressed[InputAction.Kick] ||
        snap.justPressed[InputAction.HeavyAttack] ||
        snap.justPressed[InputAction.Jump] ||
        snap.justPressed[InputAction.Heal];

      if (!wantsToStepOff) {
        player.velocity.x = 0;
        player.velocity.z = 0;
        return;
      }
      this.isPlayerWallLeaning = false;
      this.animation.play(player, 'idle', true);
    }

    if (infiniteAmmo) {
      this.cigarettes = this.maxCigarettes;
      player.combat.focus = player.combat.maxFocus;
    }

    // Active Evelyn Backwards Roll Dodge state: drop -> roll -> tumble -> land & slide -> recovery & aim
    if (this.dodgeRollTimer > 0) {
      if (player.combat.hitstunTimer > 0 || !player.grounded) {
        this.dodgeRollTimer = 0;
        this.dodgeRollElapsed = 0;
      } else {
        this.dodgeRollElapsed += dt;
        this.dodgeRollTimer = Math.max(0, this.dodgeRollTimer - dt);
        const t = this.dodgeRollElapsed;

        if (t < 0.075) {
          // 1. DROP — compact pushback launch away from enemy
          player.velocity.x = 360 * this.dodgeRollDir;
        } else if (t < 0.245) {
          // 2. ROLL & 3. TUMBLE — fast backwards separation arc
          player.velocity.x = 540 * this.dodgeRollDir;
        } else if (t < 0.35) {
          // 4. LAND & SLIDE — controlled heel/boot slide braking
          const slideT = Math.min(1, (t - 0.245) / 0.105);
          const slideSpeed = 340 - 260 * slideT;
          player.velocity.x = slideSpeed * this.dodgeRollDir;
          if (!this.dodgeSlideDustEmitted && t >= 0.255) {
            this.dodgeSlideDustEmitted = true;
            this.emitActionDust(player, 'rgba(220, 232, 248, 0.58)', 7);
          }
        } else {
          // 5. RECOVERY & AIM — planted kneeling with pistol aimed straight at the enemy
          player.velocity.x = 0;
          if (this.input.consumeBuffered(InputAction.HeavyAttack)) {
            this.dodgeRollTimer = 0;
            this.dodgeRollElapsed = 0;
            this.fireEvelynPistol(player);
            return;
          }
        }
        player.velocity.z = 0;
        return;
      }
    } else if (this.dodgeRollCooldown > 0) {
      this.dodgeRollCooldown = Math.max(0, this.dodgeRollCooldown - dt);
    }

    // Evelyn dedicated backwards dodge roll input (Shift / L / Q / HUD Dodge button)
    if (this.selectedCharacter === 'evelyn' && this.input.consumeBuffered(InputAction.Dodge)) {
      if (this.triggerEvelynDodge()) {
        return;
      }
    }

    // Update facing toward active horizontal input so moving + attacking feels responsive
    if (player.combat.hitstunTimer <= 0 && Math.abs(snap.move.x) > 0.1) {
      player.facing = snap.move.x > 0 ? FacingDirection.Right : FacingDirection.Left;
    }

    // Combat actions consume buffered presses; attacking while holding basketball or showroom weapon uses it
    if (this.input.consumeBuffered(InputAction.HeavyAttack)) {
      if (this.basketball.isHeld()) {
        this.basketball.shootFromPlayer(player, this.particles);
        this.animation.play(player, 'attack_heavy', true);
      } else if (
        this.showroom.isActive() &&
        this.showroom.tryHandleWeaponPunch(
          player,
          this.entities,
          this.particles,
          this.showroomCallbacks
        )
      ) {
        this.animation.play(player, 'attack_heavy', true);
      } else if (this.selectedCharacter === 'evelyn') {
        this.fireEvelynPistol(player);
      } else if (this.combat.tryStartMove(player, 'heavy_strike')) {
        this.emitActionDust(player, GAME_CONFIG.PALETTE.crimson, 5);
      }
    } else if (this.input.consumeBuffered(InputAction.Kick)) {
      if (this.basketball.isHeld()) {
        this.basketball.shootFromPlayer(player, this.particles);
        this.animation.play(player, 'attack_heavy', true);
      } else if (
        this.showroom.isActive() &&
        this.showroom.getHeldWeapon() &&
        this.showroom.tryHandleWeaponPunch(
          player,
          this.entities,
          this.particles,
          this.showroomCallbacks
        )
      ) {
        this.animation.play(player, 'attack_heavy', true);
      } else if (this.selectedCharacter === 'evelyn') {
        if (this.combat.tryStartMove(player, 'evelyn_kick')) {
          this.emitActionDust(player, 'rgba(0, 229, 255, 0.45)', 4);
        }
      } else {
        this.combat.tryStartMove(player, 'light_1');
      }
    }

    // Jump input (grounded, launches Richard's coat-billowing jump animation)
    if (player.grounded && this.input.consumeBuffered(InputAction.Jump)) {
      player.velocity.y = player.jumpVelocity;
      player.grounded = false;
      this.animation.play(player, 'jump', true);
      this.bus.emit('entity:jumped', { entityId: player.id });
      this.emitActionDust(player, 'rgba(242, 236, 228, 0.55)', 6);
    }

    // Movement: 2.5D depth locomotion normally, flat 2D left/right on 2D entrance scenes
    if (player.combat.hitstunTimer <= 0) {
      const perspective = this.levels.getPerspectiveModeAt(player.position.x);
      player.velocity.x = snap.move.x * player.moveSpeedX;
      player.velocity.z = perspective.mode === '2d' ? 0 : snap.move.z * player.moveSpeedZ;
    }
  }

  private fireEvelynPistol(player: GameEntity): void {
    if (this.combat.tryStartMove(player, 'evelyn_pistol')) {
      // Crisp golden muzzle flash + forward tracer spark from Evelyn's pistol barrel
      const muzzleX = player.position.x + player.facing * 72;
      const muzzleY = player.position.y + 150;
      const muzzleZ = player.position.z + 2;
      this.particles.emitBurst({ x: muzzleX, y: muzzleY, z: muzzleZ }, 7, {
        color: '#ffd166',
        speedMin: 120,
        speedMax: 320,
        sizeMin: 2.2,
        sizeMax: 5.2,
        lifeMin: 0.08,
        lifeMax: 0.16,
        gravity: 60,
        spreadY: 0.35,
      });
      this.particles.emitBurst(
        { x: muzzleX + player.facing * 54, y: muzzleY, z: muzzleZ },
        5,
        {
          color: '#00e5ff',
          speedMin: 260,
          speedMax: 520,
          sizeMin: 1.8,
          sizeMax: 3.4,
          lifeMin: 0.06,
          lifeMax: 0.12,
          gravity: 0,
          spreadY: 0.1,
        }
      );
    }
  }

  private integratePhysics(dt: number): void {
    for (let i = 0; i < this.entities.length; i++) {
      const entity = this.entities[i];

      // Horizontal & depth integration
      entity.position.x += entity.velocity.x * dt;
      entity.position.z += entity.velocity.z * dt;

      // Ground friction during hitstun, knockdown, or KO knockback slide
      if (
        entity.grounded &&
        (entity.combat.hitstunTimer > 0 ||
          entity.combat.isKnockedDown ||
          entity.combat.isDead)
      ) {
        const drag = Math.exp(-GAME_CONFIG.GROUND_FRICTION * dt);
        entity.velocity.x *= drag;
        entity.velocity.z *= drag;
      }

      // Vertical elevation (jump arc, gravity & elevated stage platforms)
      const groundY = this.levels.getGroundHeightAt(entity.position.x, entity.position.z);

      if (entity.grounded && entity.velocity.y === 0) {
        if (groundY > entity.position.y) {
          // Smoothly step up ramp/stage edge when elevation delta is climbable
          if (groundY - entity.position.y <= 34) {
            entity.position.y = groundY;
          }
        } else if (groundY < entity.position.y) {
          // Walked off the elevated stage lip: descend smoothly under gravity
          if (entity.position.y - groundY <= 18) {
            entity.position.y = groundY;
          } else {
            entity.grounded = false;
          }
        }
      }

      if (!entity.grounded || entity.velocity.y !== 0) {
        entity.position.y += entity.velocity.y * dt;
        entity.velocity.y -= GAME_CONFIG.GRAVITY * dt;

        if (entity.position.y <= groundY && entity.velocity.y <= 0) {
          entity.position.y = groundY;
          entity.velocity.y = 0;
          if (!entity.grounded) {
            entity.grounded = true;
            this.animation.play(entity, 'land', true);
            this.bus.emit('entity:landed', { entityId: entity.id });
            this.emitActionDust(entity, 'rgba(242, 236, 228, 0.4)', 5);
          }
        }
      }

      if (
        !(
          this.firstEncounterIntro.isWalkingIn() &&
          this.firstEncounterIntro.isActorEntity(entity.id)
        )
      ) {
        this.levels.constrainEntityToStage(entity, this.camera);
      }

      // Prevent Richard from passing Evelyn before her cigarette is lit & conversation finishes,
      // and ensure the player always passes in front of Evelyn and the steel girder post (never behind them)
      if (entity.kind === EntityKind.Player) {
        if (this.evelynSubway.isActive()) {
          const maxPlayerX = this.evelynSubway.getPlayerMaxX();
          if (maxPlayerX !== null && entity.position.x > maxPlayerX) {
            entity.position.x = maxPlayerX;
            if (entity.velocity.x > 0) {
              entity.velocity.x = 0;
            }
          }
        }
        if (this.levels.getActiveLevel().id === 'subway_exit_platform') {
          const foregroundMinZ = EvelynSubwayEventSystem.getForegroundMinZForX(entity.position.x);
          if (foregroundMinZ !== null && entity.position.z < foregroundMinZ) {
            entity.position.z = foregroundMinZ;
            if (entity.velocity.z < 0) {
              entity.velocity.z = 0;
            }
          }
        }
      }
    }
  }

  private emitActionDust(entity: GameEntity, color: string, count: number): void {
    this.particles.emitBurst(
      { x: entity.position.x, y: 4, z: entity.position.z },
      count,
      {
        color,
        speedMin: 30,
        speedMax: 120,
        sizeMin: 2,
        sizeMax: 4.5,
        lifeMin: 0.16,
        lifeMax: 0.3,
        gravity: 160,
        spreadY: 0.65,
      }
    );
  }

  private pushHudSnapshot(): void {
    const level = this.levels.getActiveLevel();
    const livingEnemies = this.entities.filter(
      (e) => e.kind === EntityKind.Enemy && !e.combat.isDead
    );
    const activeEnemyCount = livingEnemies.length;

    // Show only the enemy that was last engaged by or with Richard
    let targetEnemy: GameEntity | null = null;
    if (this.lastHitEnemyId) {
      targetEnemy =
        this.entities.find(
          (e) => e.kind === EntityKind.Enemy && e.id === this.lastHitEnemyId
        ) ?? null;
      if (!targetEnemy) {
        this.lastHitEnemyId = null;
      }
    }

    const atSubwayStairsHere =
      level.id === 'confessions_alley' &&
      this.player !== null &&
      this.player.position.x >= 8060;
    const atSubwayExitDoors =
      level.id === 'subway_metro_train' &&
      this.subwayTrain.isExitReady() &&
      this.player !== null &&
      this.player.position.x >= 4840;
    const atPlatformExitStairs =
      level.id === 'subway_exit_platform' &&
      this.player !== null &&
      this.player.position.x >= 875;
    const atVelvetStreetEntrance =
      level.id === 'velvet_lounge_street' &&
      this.player !== null &&
      this.player.position.x >= 920;
    const showAdvanceCue =
      (level.id === 'confessions_alley' ||
        level.id === 'subway_metro_train' ||
        level.id === 'subway_exit_platform' ||
        level.id === 'velvet_lounge_street' ||
        level.id === 'velvet_grand_entrance' ||
        level.id === 'velvet_grand_showroom' ||
        level.id === 'velvet_sapphire_lounge' ||
        level.id === 'velvet_vip_corridor' ||
        level.id === 'velvet_backstage' ||
        level.id === 'industrial_butcher_room' ||
        level.id === 'industrial_freezer_hall' ||
        level.id === 'industrial_chem_lab' ||
        level.id === 'industrial_sector_4' ||
        level.id === 'industrial_vat_catwalk' ||
        level.id === 'parking_garage' ||
        level.id === 'gridlock_sniper_street' ||
        level.id === 'gridlock_hunters_truck' ||
        level.id === 'sloan_tower_blockade') &&
      !atSubwayStairsHere &&
      !atSubwayExitDoors &&
      !atPlatformExitStairs &&
      !atVelvetStreetEntrance &&
      !this.camera.isLocked() &&
      activeEnemyCount === 0 &&
      !this.levels.isStageCleared() &&
      (level.id === 'subway_metro_train' ||
      level.id === 'velvet_lounge_street' ||
      level.id === 'velvet_sapphire_lounge' ||
      level.id === 'velvet_vip_corridor' ||
      level.id === 'velvet_backstage' ||
      level.id === 'industrial_butcher_room' ||
      level.id === 'industrial_freezer_hall' ||
      level.id === 'industrial_chem_lab' ||
      level.id === 'industrial_sector_4' ||
      level.id === 'industrial_vat_catwalk' ||
      level.id === 'sloan_tower_blockade'
        ? true
        : level.id === 'subway_exit_platform'
          ? this.evelynSubway.isLit()
          : level.id === 'velvet_grand_entrance' ||
              level.id === 'velvet_grand_showroom' ||
              level.id === 'parking_garage' ||
              level.id === 'gridlock_sniper_street' ||
              level.id === 'gridlock_hunters_truck'
            ? this.levels.getCompletedZoneCount() > 0
            : this.raccoon.hasLedPlayerRight() || this.levels.getCompletedZoneCount() > 0);

    const perspective = this.player
      ? this.levels.getPerspectiveModeAt(this.player.position.x)
      : { mode: '2.5d' as const };
    const inSafeZone = !this.camera.isLocked() && activeEnemyCount === 0;
    const maxHealPerCig = inSafeZone ? 40 : 32;
    const smokeHoldProgress =
      this.smokeState === 'holding'
        ? Math.max(0, Math.min(1, this.smokeHealedThisCig / maxHealPerCig))
        : 0;

    this.menus.syncHud({
      screen: this.menus.getScreen(),
      selectedCharacter: this.selectedCharacter,
      stageId: level.id,
      stageTitle: level.title,
      zoneLabel: this.levels.getCurrentZoneLabel(),
      cameraLocked: this.camera.isLocked(),
      playerHp: this.player ? Math.ceil(this.player.combat.hp) : 0,
      playerMaxHp: this.player ? this.player.combat.maxHp : 100,
      playerFocus: this.player ? Math.floor(this.player.combat.focus) : 0,
      playerMaxFocus: this.player ? this.player.combat.maxFocus : 100,
      enemyTargetName: targetEnemy ? targetEnemy.label : null,
      enemyTargetHp: targetEnemy ? Math.ceil(targetEnemy.combat.hp) : 0,
      enemyTargetMaxHp: targetEnemy ? targetEnemy.combat.maxHp : 100,
      cigarettes: this.cigarettes,
      maxCigarettes: this.maxCigarettes,
      isSmoking: this.smokeState !== 'idle',
      smokeHoldProgress,
      isBreatherBeat: this.breatherTimer > 0,
      breatherMessage: this.breatherMessage,
      perspectiveMode: perspective.mode,
      comboCount: this.player ? this.player.combat.comboStep : 0,
      score: this.score,
      activeEnemyCount,
      elapsedSeconds: Math.floor(this.elapsedStageSeconds),
      showAdvanceCue,
      nearbyArcadeCabinet: this.arcadeRoom.getNearbyCabinet(),
      showBarberSplash: this.barberEvent.isSplashShowing(),
      showLighterButton: this.evelynSubway.canOfferLight(this.player),
      isSubwayDialogueActive:
        this.evelynSubway.isInDialogue() || this.firstEncounterIntro.isInDialogue(),
    });
  }
}
