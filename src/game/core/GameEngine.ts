import { AssetRegistry } from './AssetRegistry';
import { GAME_CONFIG } from './constants';
import { createEntity, GameEntity } from './Entity';
import { EventBus } from './EventBus';
import { EntityKind, FacingDirection, Faction, GameScreenState, GameSettings } from './types';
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
import {
  registerRichardCharacter,
  RICHARD_ANIMATION_SET_ID,
  RICHARD_ASSET_IDS,
  RICHARD_WALK_CONFIG,
} from '../characters/richard';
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
  readonly renderer: RenderPipeline;
  readonly raccoon: RaccoonSequence;
  readonly basketball: BasketballSystem;
  readonly velvetProps: VelvetRoomPropsSystem;
  readonly showroom: GrandShowroomSystem;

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
  private leanSmokeClock = 0;
  private isPlayerWallLeaning = true;
  private isIntroStandup = false;
  private introStandupElapsed = 0;
  private introFlickSparked = false;
  private titleBuzzStage = 0;
  private lastLeanAudioStage = 0;
  private lastHitEnemyId: string | null = null;

  private static readonly WALL_LEAN_POS = { x: 472, y: 0, z: 626 } as const;
  private static readonly INTRO_STANDUP_DURATION = 1.18;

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
    this.particles = new ParticlePool(96);
    this.renderer = new RenderPipeline(this.assets, this.animation);
    this.raccoon = new RaccoonSequence(this.bus);
    this.basketball = new BasketballSystem(this.bus);
    this.velvetProps = new VelvetRoomPropsSystem(this.bus);
    this.showroom = new GrandShowroomSystem(this.bus);

    this.audio.updateSettings(this.menus.getSettings());
    this.bindEngineEvents();
    registerStageAssets(this.assets);
    registerRichardCharacter(this.assets, this.animation.registry);
    registerEnemyRoster(
      this.assets,
      this.animation.registry,
      this.combat.moves,
      this.enemies.registry
    );

    this.basketballCallbacks = this.createBasketballCallbacks();
    this.velvetRoomCallbacks = this.createVelvetRoomCallbacks();
    this.showroomCallbacks = this.createShowroomCallbacks();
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
      this.bus.on('combat:hit', ({ attackerId, defenderId, hitstopMs, shakeTrauma, impactPoint, damage }) => {
        this.hitstopTimer = Math.max(this.hitstopTimer, hitstopMs / 1000);
        this.camera.addTrauma(shakeTrauma);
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
        this.particles.emitBurst(impactPoint, 10, {
          color: damage >= 18 ? GAME_CONFIG.PALETTE.crimson : GAME_CONFIG.PALETTE.gold,
          speedMin: 80,
          speedMax: 240,
          sizeMin: 2.5,
          sizeMax: 6,
        });
        if (this.velvetProps.isActive() && damage >= 14) {
          this.velvetProps.triggerChandelierShimmer(0.7, this.particles);
        }
      }),
      this.bus.on('combat:ko', ({ entityId }) => {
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

  startGame(stageId?: string): void {
    this.audio.unlock();
    this.audio.setRainAmbience(false);
    this.audio.playCue('ui_confirm');
    const targetStageId = stageId ?? this.levels.getActiveLevel().id;
    this.loadStage(targetStageId);
    if (targetStageId === 'confessions_alley') {
      this.isPlayerWallLeaning = true;
      this.isIntroStandup = true;
      this.introStandupElapsed = 0;
      this.introFlickSparked = false;
    }
    this.menus.setScreen(GameScreenState.Playing);
    this.bus.emit('engine:started', { stageId: this.levels.getActiveLevel().id });
    this.pushHudSnapshot();
  }

  pauseGame(): void {
    if (this.menus.getScreen() !== GameScreenState.Playing) return;
    this.audio.playCue('ui_pause');
    this.input.clearAll();
    this.menus.setScreen(GameScreenState.Paused);
  }

  resumeGame(): void {
    if (this.menus.getScreen() !== GameScreenState.Paused) return;
    this.audio.unlock();
    this.audio.playCue('ui_select');
    this.input.clearAll();
    this.menus.setScreen(GameScreenState.Playing);
  }

  restartStage(): void {
    this.audio.unlock();
    this.audio.setRainAmbience(false);
    this.audio.playCue('ui_confirm');
    this.input.clearAll();
    const defaultId = this.levels.registry.getDefaultLevel().id;
    this.loadStage(defaultId);
    this.isPlayerWallLeaning = false;
    this.isIntroStandup = false;
    if (this.player) {
      this.player.position.x = GameEngine.WALL_LEAN_POS.x + 14;
      this.player.position.z = GameEngine.WALL_LEAN_POS.z + 6;
      this.animation.play(this.player, 'idle', true);
    }
    this.menus.setScreen(GameScreenState.Playing);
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
    }

    this.menus.setScreen(GameScreenState.Playing);
    this.bus.emit('engine:started', { stageId });
    this.pushHudSnapshot();
  }

  returnToTitle(): void {
    this.audio.playCue('ui_select');
    this.input.clearAll();
    this.titleElapsed = 0;
    this.titleBuzzStage = 0;
    this.leanSmokeClock = 0;
    this.isIntroStandup = false;
    this.introStandupElapsed = 0;
    this.introFlickSparked = false;
    this.lastLeanAudioStage = 0;
    this.loadStage(this.levels.registry.getDefaultLevel().id);
    this.menus.setScreen(GameScreenState.Title);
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

  loadStage(stageId: string): void {
    const level = this.levels.loadLevel(stageId, this.camera);
    this.particles.clear();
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

    const startsLeaningAtWall = level.id === 'confessions_alley';
    this.isPlayerWallLeaning = startsLeaningAtWall;
    this.isIntroStandup = false;
    this.introStandupElapsed = 0;
    this.introFlickSparked = false;

    const spawnPos = startsLeaningAtWall
      ? { ...GameEngine.WALL_LEAN_POS }
      : { ...level.playerSpawn };

    // Create Richard with his registered illustrated sprite sheet and ground anchor
    this.player = createEntity({
      id: 'player_richard',
      label: 'Richard',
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
      artworkAssetId: RICHARD_ASSET_IDS.walkSheet,
      animationSetId: RICHARD_ANIMATION_SET_ID,
      scale: {
        x: RICHARD_WALK_CONFIG.visualScale,
        y: RICHARD_WALK_CONFIG.visualScale,
      },
      markerAccent: GAME_CONFIG.PALETTE.crimson,
    });

    this.entities = [this.player];
    this.raccoon.reset(level.id === 'confessions_alley');
    this.basketball.reset(level.basketballCourt);
    this.velvetProps.reset(level.id === 'velvet_grand_entrance');
    this.showroom.reset(level.id === 'velvet_grand_showroom');
    this.camera.snapTo(
      startsLeaningAtWall ? 0 : this.player.position.x,
      this.levels.getDesiredCameraYAt(this.player.position.x)
    );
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
    this.player.render.scale.x = RICHARD_WALK_CONFIG.visualScale;
    this.player.render.scale.y = RICHARD_WALK_CONFIG.visualScale;
    this.player.grounded = true;
    this.player.combat.activeMoveId = null;
    this.player.combat.hitstunTimer = 0;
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
    this.hitstopTimer = 0;
    this.basketball.reset(targetLevel.basketballCourt);
    this.velvetProps.reset(targetLevel.id === 'velvet_grand_entrance');
    this.showroom.reset(targetLevel.id === 'velvet_grand_showroom');
    this.camera.snapTo(
      this.player.position.x,
      this.levels.getDesiredCameraYAt(this.player.position.x)
    );
    this.pushHudSnapshot();
  }

  // --- Main Fixed-Timestep 60fps Loop ---

  private frameLoop(timestamp: number): void {
    if (!this.running) return;

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const clampedDt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.MAX_FRAME_DT);

    const screen = this.menus.getScreen();
    const snapshot = this.input.update(clampedDt);

    // Handle global pause / confirm shortcuts cleanly
    if (screen === GameScreenState.Playing && snapshot.justPressed[InputAction.Pause]) {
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

    if (activeScreen === GameScreenState.Title) {
      this.camera.snapTo(0, 0);
      this.updateTitleSequence(clampedDt);
    } else if (activeScreen === GameScreenState.Playing) {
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
    const wallLean = this.buildWallLeanRenderView(
      isTitleBackdrop || (activeLevel.id === 'confessions_alley' && this.isPlayerWallLeaning)
    );
    const openingTitle = this.buildOpeningTitleRenderView(isTitleBackdrop);

    this.renderer.render({
      level: activeLevel,
      camera: this.camera,
      entities: this.entities,
      activeHitboxes: this.combat.getActiveHitboxes(),
      particles: this.particles,
      raccoon:
        activeLevel.id === 'confessions_alley'
          ? this.raccoon.getRenderView()
          : GameEngine.HIDDEN_RACCOON_VIEW,
      basketball: this.basketball.getRenderView(this.player),
      velvetRoom: this.velvetProps.getRenderView(),
      showroom: this.showroom.getRenderView(this.player),
      getGroundHeightAt: (x, z) => this.levels.getGroundHeightAt(x, z),
      smokeEmber: this.getSmokeEmberView(),
      wallLean,
      openingTitle,
      perspective2DBlend: this.perspective2DBlend,
      portalFadeAlpha: this.portalFadeAlpha,
      velvetLoungeDoorsOpen: this.velvetDoorsOpenProgress,
      allEncountersCleared: this.levels.isLevelCompleted(activeLevel.id),
      showStageGuides: settings.showStageGuides,
      isTitleBackdrop,
    });

    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  private updateTitleSequence(dt: number): void {
    const prevElapsed = this.titleElapsed;
    this.titleElapsed += dt;
    this.leanSmokeClock += dt;

    // Subtle neon electrical flicker ticks as the pink Confessions sign comes to life
    if (prevElapsed < 0.25 && this.titleElapsed >= 0.25 && this.titleBuzzStage < 1) {
      this.titleBuzzStage = 1;
      this.audio.playCue('neon_buzz', 0.24);
    } else if (prevElapsed < 0.54 && this.titleElapsed >= 0.54 && this.titleBuzzStage < 2) {
      this.titleBuzzStage = 2;
      this.audio.playCue('neon_buzz', 0.28);
    }

    // Soft inhale/exhale audio accents synced to Richard's leaning cigarette loop
    const cyclePos = this.leanSmokeClock % 7.4;
    if (cyclePos >= 2.55 && cyclePos < 3.3 && this.lastLeanAudioStage !== 1) {
      this.lastLeanAudioStage = 1;
      this.audio.playCue('smoke_inhale', 0.2);
    } else if (cyclePos >= 5.55 && cyclePos < 6.4 && this.lastLeanAudioStage !== 2) {
      this.lastLeanAudioStage = 2;
      this.audio.playCue('smoke_exhale', 0.22);
    } else if (cyclePos < 1.4) {
      this.lastLeanAudioStage = 0;
    }
  }

  private buildOpeningTitleRenderView(active: boolean): OpeningTitleRenderView {
    if (!active) {
      return {
        active: false,
        elapsed: 0,
        neonPower: 1,
        bgReveal: 1,
        rainIntensity: 0,
      };
    }

    const t = this.titleElapsed;
    let neonPower = 0;
    if (t < 0.24) {
      neonPower = 0;
    } else if (t < 0.34) {
      neonPower = 0.78;
    } else if (t < 0.52) {
      neonPower = 0.08;
    } else if (t < 0.61) {
      neonPower = 0.94;
    } else if (t < 0.77) {
      neonPower = 0.14;
    } else if (t < 0.87) {
      neonPower = 0.72;
    } else if (t < 0.98) {
      neonPower = 0.25;
    } else if (t < 1.18) {
      neonPower = 0.25 + ((t - 0.98) / 0.2) * 0.75;
    } else {
      // Steady neon hum with tiny organic electrical shimmer
      neonPower = 0.94 + Math.sin(t * 9.5) * 0.03 + Math.sin(t * 27) * 0.025;
    }

    // Background fades in smoothly after the neon pink sign flickers into view
    const bgReveal = Math.max(0, Math.min(1, (t - 1.25) / 1.85));
    const rainIntensity = Math.max(0, Math.min(1, t / 1.1));

    return {
      active: true,
      elapsed: t,
      neonPower: Math.max(0, Math.min(1, neonPower)),
      bgReveal,
      rainIntensity,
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
      };
    }

    // Bottom row (frames 5 -> 6 -> 7 -> 8 -> 9): flick cigarette butt & stand up off the wall
    if (this.isIntroStandup) {
      const t = this.introStandupElapsed;
      const total = GameEngine.INTRO_STANDUP_DURATION;
      const flickProgress = Math.max(0, Math.min(1, t / total));
      let frameA = 5;
      let frameB = 5;
      let blend = 0;
      let offsetX = 0;
      let offsetZ = 0;

      if (t < 0.19) {
        frameA = 5;
        frameB = 6;
        blend = Math.max(0, (t - 0.11) / 0.08);
      } else if (t < 0.38) {
        frameA = 6;
        frameB = 7;
        blend = Math.max(0, (t - 0.3) / 0.08);
      } else if (t < 0.58) {
        frameA = 7;
        frameB = 8;
        blend = Math.max(0, (t - 0.48) / 0.1);
      } else if (t < 0.88) {
        frameA = 8;
        frameB = 9;
        blend = Math.max(0, (t - 0.74) / 0.14);
      } else {
        frameA = 9;
        frameB = 9;
        blend = 0;
        const stepT = Math.max(0, Math.min(1, (t - 0.88) / Math.max(0.01, total - 0.88)));
        offsetX = stepT * 14;
        offsetZ = stepT * 6;
      }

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
        emberIntensity: flickProgress < 0.78 ? 0.82 : 0,
        exhaleProgress: 0,
        flickProgress,
        loopTime: this.leanSmokeClock,
      };
    }

    // Top row (frames 0 -> 1 -> 2 -> 3 -> 4): smooth looping wall-lean smoking animation
    const cycle = this.leanSmokeClock % 7.4;
    let frameA = 0;
    let frameB = 0;
    let blend = 0;
    let emberAtMouth = false;
    let emberProgress = 0; // 0 = at waist hand, 1 = at lips
    let emberIntensity = 0.5 + Math.sin(this.leanSmokeClock * 3.8) * 0.14;
    let exhaleProgress = 0;

    if (cycle < 1.65) {
      frameA = 0;
      frameB = 0;
      blend = 0;
    } else if (cycle < 2.15) {
      frameA = 0;
      frameB = 1;
      blend = (cycle - 1.65) / 0.5;
      emberProgress = blend * 0.58;
    } else if (cycle < 2.55) {
      frameA = 1;
      frameB = 2;
      blend = (cycle - 2.15) / 0.4;
      emberProgress = 0.58 + blend * 0.42;
      emberAtMouth = blend > 0.55;
      emberIntensity = 0.58 + blend * 0.42;
    } else if (cycle < 3.3) {
      frameA = 2;
      frameB = 2;
      blend = 0;
      emberAtMouth = true;
      emberProgress = 1;
      emberIntensity = 0.9 + Math.sin((cycle - 2.55) * 10) * 0.1;
    } else if (cycle < 3.7) {
      frameA = 2;
      frameB = 3;
      blend = (cycle - 3.3) / 0.4;
      emberProgress = 1 - blend * 0.25;
      emberAtMouth = blend < 0.4;
      emberIntensity = 0.88 - blend * 0.26;
    } else if (cycle < 5.25) {
      // Holds the smoke briefly before dropping his arm to exhale
      frameA = 3;
      frameB = 3;
      blend = 0;
      emberProgress = 0.72;
      emberIntensity = 0.54 + Math.sin(this.leanSmokeClock * 3.2) * 0.12;
    } else if (cycle < 5.6) {
      frameA = 3;
      frameB = 4;
      blend = (cycle - 5.25) / 0.35;
      emberProgress = 0.72 * (1 - blend);
      emberIntensity = 0.52 * (1 - blend * 0.85);
      exhaleProgress = blend * 0.22;
    } else if (cycle < 6.95) {
      frameA = 4;
      frameB = 4;
      blend = 0;
      emberProgress = 0;
      emberIntensity = 0.08;
      exhaleProgress = 0.22 + ((cycle - 5.6) / 1.35) * 0.78;
    } else {
      frameA = 4;
      frameB = 0;
      blend = (cycle - 6.95) / 0.45;
      emberProgress = 0;
      emberIntensity = 0.08 + blend * 0.42;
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
          this.player.position.z = Math.max(582, this.player.position.z - 125 * dt);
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
    if (this.isIntroStandup) {
      this.introStandupElapsed += dt;
      this.leanSmokeClock += dt;

      // Trigger subtle ember spark & flick cue right as Richard flicks the butt (frame 7)
      if (!this.introFlickSparked && this.introStandupElapsed >= 0.39) {
        this.introFlickSparked = true;
        this.audio.playCue('lighter_flick', 0.28);
        this.particles.emitBurst(
          { x: GameEngine.WALL_LEAN_POS.x + 62, y: 138, z: GameEngine.WALL_LEAN_POS.z },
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
      this.leanSmokeClock += dt;
    }
    this.updateBreatherAndPerspective(dt);
    this.processPlayerInput(dt);
    this.enemies.update(
      this.entities,
      this.player,
      dt,
      (x, z) => this.levels.isFootprintBlocked(x, z),
      {
        x: ballPos.x,
        z: ballPos.z,
        state: this.basketball.getState(),
      }
    );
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
    this.animation.update(this.entities, dt);
    if (this.player && this.levels.getActiveLevel().id === 'confessions_alley') {
      this.raccoon.update(dt, this.player.position.x, this.elapsedStageSeconds, this.particles);
    }
    this.particles.update(dt);

    const deferEncounterTriggers = this.smokeState !== 'idle' && !this.camera.isLocked();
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
          for (let i = 0; i < requests.length; i++) {
            const spawned = this.enemies.registry.createEnemyEntity(requests[i]);
            if (spawned) {
              spawned.position.y = this.levels.getGroundHeightAt(
                spawned.position.x,
                spawned.position.z
              );
              this.entities.push(spawned);
              if (this.showroom.isActive()) {
                if (spawned.position.x >= 900) fromCurtains = true;
                else fromBooths = true;
              }
            }
          }
          if (this.showroom.isActive() && (fromCurtains || fromBooths)) {
            this.showroom.triggerEmergenceFlash(fromCurtains, fromBooths);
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

    // Swing open the Velvet Lounge exterior double doors once all confessions_alley encounters are complete
    if (
      this.levels.getActiveLevel().id === 'confessions_alley' &&
      this.levels.isLevelCompleted('confessions_alley')
    ) {
      if (this.velvetDoorsOpenProgress < 1) {
        this.velvetDoorsOpenProgress = Math.min(1, this.velvetDoorsOpenProgress + dt * 1.12);
      }
      if (!this.velvetDoorsAnnounced) {
        this.velvetDoorsAnnounced = true;
        this.bus.emit('audio:cue', { cueId: 'ui_confirm', volume: 0.6 });
        this.basketball.spawnCallout(
          'VELVET LOUNGE DOORS OPEN! ▲',
          7019,
          268,
          620,
          '#f7c865'
        );
        this.breatherTimer = 7.2;
        this.breatherMessage = 'The Velvet Lounge doors are open · Move Up at the doorway to enter';
      }
    }

    // Check enterable stage portals (e.g. moving Up into the open Velvet Lounge doors or fence break)
    if (this.player && this.portalCooldown <= 0) {
      const moveZ = this.input.getSnapshot().move.z;
      const triggeredPortal = this.levels.findTriggeredPortal(this.player, this.camera, moveZ);
      const velvetDoorReady =
        !triggeredPortal ||
        triggeredPortal.id !== 'portal_to_velvet_room' ||
        this.velvetDoorsOpenProgress >= 0.45;
      if (triggeredPortal && velvetDoorReady) {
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

  private emitSmokePuff(player: GameEntity, count: number): void {
    const tipX = player.position.x + player.facing * 24;
    const tipY = player.position.y + 188;
    const tipZ = player.position.z + 2;
    this.particles.emitBurst({ x: tipX, y: tipY, z: tipZ }, count, {
      color: 'rgba(226, 224, 234, 0.78)',
      speedMin: 12,
      speedMax: 34,
      sizeMin: 3.5,
      sizeMax: 8.5,
      lifeMin: 0.55,
      lifeMax: 1.05,
      gravity: -38,
      spreadY: 1.4,
    });
  }

  private getSmokeEmberView(): {
    active: boolean;
    x: number;
    y: number;
    z: number;
    intensity: number;
    isLighting: boolean;
  } {
    if (!this.player || this.smokeState === 'idle') {
      return { active: false, x: 0, y: 0, z: 0, intensity: 0, isLighting: false };
    }
    const clipId = this.player.animation.clipId;
    const isLighting = clipId === 'smoke_light' && this.player.animation.frameIndex >= 1;
    const pulse = 0.72 + Math.sin(this.elapsedStageSeconds * 11) * 0.28;
    const offsetX = isLighting ? 18 : 24;
    const offsetY = isLighting ? 174 : 186;
    return {
      active: clipId !== 'smoke_light' || isLighting,
      x: this.player.position.x + this.player.facing * offsetX,
      y: this.player.position.y + offsetY,
      z: this.player.position.z + 2,
      intensity: isLighting ? 1 : pulse,
      isLighting,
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
      snap.justPressed[InputAction.Jump];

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
      if (player.combat.hp >= player.combat.maxHp) {
        this.basketball.spawnCallout(
          'FULL VITALITY',
          player.position.x,
          236,
          player.position.z,
          '#e6c280'
        );
        return false;
      }
      if (player.combat.focus < 8) {
        this.basketball.spawnCallout(
          'LOW NERVE',
          player.position.x,
          236,
          player.position.z,
          '#ff6861'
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

    // Active hold-to-smoke state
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
        const before = player.combat.hp;
        player.combat.hp = Math.min(player.combat.maxHp, player.combat.hp + quickHeal);
        const gained = Math.round(player.combat.hp - before);
        player.combat.focus = Math.max(0, player.combat.focus - (inSafeZone ? 7 : 11));
        this.cigarettes = Math.max(0, this.cigarettes - 1);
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
          if (totalHealed >= 4) {
            this.basketball.spawnCallout(
              `+${totalHealed} HP`,
              player.position.x,
              238,
              player.position.z,
              '#f7c865'
            );
          }
        }
        this.smokeState = 'idle';
        this.healHoldTime = 0;
        this.smokeHealedThisCig = 0;
        this.animation.play(player, 'idle', true);
        return false;
      }

      // Sustained hold past 0.28s: chill hunched-over drag slowly trickling vitality back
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
        } else {
          // Cigarette finished (full HP, cap reached, or nerve depleted)
          const totalHealed = Math.round(this.smokeHealedThisCig);
          this.cigarettes = Math.max(0, this.cigarettes - 1);
          this.smokeState = 'idle';
          this.healHoldTime = 0;
          this.smokeHealedThisCig = 0;
          this.emitSmokePuff(player, 5);
          this.bus.emit('audio:cue', { cueId: 'smoke_exhale', volume: 0.48 });
          if (totalHealed > 0) {
            this.basketball.spawnCallout(
              `+${totalHealed} HP`,
              player.position.x,
              240,
              player.position.z,
              '#f7c865'
            );
          }
          this.animation.play(player, 'idle', true);
          return false;
        }

        // Rising cigarette smoke curls & faint warm ember sparks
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

    if (this.updateSmokeMechanic(player, dt)) {
      return;
    }

    const infiniteAmmo = this.menus.getSettings().cheats.infiniteAmmo;
    const snap = this.input.getSnapshot();

    // Hold player input cleanly while Richard flicks the butt and stands up off the wall
    if (this.isIntroStandup) {
      player.velocity.x = 0;
      player.velocity.z = 0;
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
      } else if (this.combat.tryStartMove(player, 'heavy_strike')) {
        this.emitActionDust(player, GAME_CONFIG.PALETTE.crimson, 5);
      }
    } else if (this.input.consumeBuffered(InputAction.Kick)) {
      if (this.basketball.isHeld()) {
        this.basketball.shootFromPlayer(player, this.particles);
        this.animation.play(player, 'attack_heavy', true);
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

      this.levels.constrainEntityToStage(entity, this.camera);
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

    const velvetDoorsOpenHere =
      level.id === 'confessions_alley' &&
      this.levels.isLevelCompleted('confessions_alley') &&
      this.player !== null &&
      this.player.position.x >= 6500;
    const showAdvanceCue =
      (level.id === 'confessions_alley' || level.id === 'velvet_grand_entrance') &&
      !velvetDoorsOpenHere &&
      !this.camera.isLocked() &&
      activeEnemyCount === 0 &&
      !this.levels.isStageCleared() &&
      (level.id === 'velvet_grand_entrance'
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
    });
  }
}
