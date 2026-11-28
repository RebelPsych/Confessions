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
import { RenderPipeline } from '../systems/rendering/RenderPipeline';
import { RaccoonRenderView, RaccoonSequence } from '../systems/events/RaccoonSequence';
import { BasketballSystem, BasketballUpdateCallbacks } from '../systems/events/BasketballSystem';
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
      }),
      this.bus.on('combat:hit', ({ hitstopMs, shakeTrauma, impactPoint, damage }) => {
        this.hitstopTimer = Math.max(this.hitstopTimer, hitstopMs / 1000);
        this.camera.addTrauma(shakeTrauma);
        this.score += damage * 10;
        this.particles.emitBurst(impactPoint, 10, {
          color: damage >= 18 ? GAME_CONFIG.PALETTE.crimson : GAME_CONFIG.PALETTE.gold,
          speedMin: 80,
          speedMax: 240,
          sizeMin: 2.5,
          sizeMax: 6,
        });
      }),
      this.bus.on('combat:ko', ({ entityId }) => {
        if (this.player && entityId === this.player.id) {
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

  startGame(stageId?: string): void {
    this.audio.unlock();
    this.audio.playCue('ui_confirm');
    this.loadStage(stageId ?? this.levels.getActiveLevel().id);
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
    this.audio.playCue('ui_confirm');
    this.input.clearAll();
    const defaultId = this.levels.registry.getDefaultLevel().id;
    this.loadStage(defaultId);
    this.menus.setScreen(GameScreenState.Playing);
    this.bus.emit('engine:reset', { stageId: defaultId });
    this.pushHudSnapshot();
  }

  returnToTitle(): void {
    this.audio.playCue('ui_select');
    this.input.clearAll();
    this.loadStage(this.levels.registry.getDefaultLevel().id);
    this.menus.setScreen(GameScreenState.Title);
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

    // Create Richard with his registered illustrated sprite sheet and ground anchor
    this.player = createEntity({
      id: 'player_richard',
      label: 'Richard',
      kind: EntityKind.Player,
      faction: Faction.Player,
      position: { ...level.playerSpawn },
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
    this.camera.snapTo(
      this.player.position.x,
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
    this.player.grounded = true;
    this.player.combat.activeMoveId = null;
    this.player.combat.hitstunTimer = 0;
    if (portal.targetFacing !== undefined) {
      this.player.facing = portal.targetFacing;
    }

    this.entities = [this.player];
    this.particles.clear();
    this.hitstopTimer = 0;
    this.basketball.reset(targetLevel.basketballCourt);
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
    if (activeScreen === GameScreenState.Title) {
      this.camera.updateAmbientPan(clampedDt);
    } else if (activeScreen === GameScreenState.Playing) {
      this.accumulator += clampedDt;
      while (this.accumulator >= GAME_CONFIG.FIXED_DT) {
        this.stepSimulation(GAME_CONFIG.FIXED_DT);
        this.accumulator -= GAME_CONFIG.FIXED_DT;
      }

      this.hudSyncTimer += clampedDt;
      if (this.hudSyncTimer >= 0.08) {
        this.hudSyncTimer = 0;
        this.pushHudSnapshot();
      }
    }

    const activeLevel = this.levels.getActiveLevel();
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
      portalFadeAlpha: this.portalFadeAlpha,
      showStageGuides: this.menus.getSettings().showStageGuides,
      isTitleBackdrop: activeScreen === GameScreenState.Title,
    });

    this.rafId = requestAnimationFrame(this.boundLoop);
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
        enemy.combat.hp = Math.max(0, enemy.combat.hp - damage);
        enemy.combat.activeMoveId = null;
        enemy.combat.hitstunTimer = 0.28;
        enemy.render.hitFlashTimer = 0.11;
        enemy.velocity.x = knockbackX;
        this.score += damage * 10;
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

  private stepSimulation(dt: number): void {
    // Handle smooth fade transitions through stage portals (e.g. fence break <-> Basketball Court)
    if (this.portalTransition) {
      const fadeSpeed = 1 / 0.16;
      if (this.player) {
        this.player.velocity.x = 0;
        this.player.velocity.z = 0;
      }

      if (this.portalTransition.phase === 'fade_out') {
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

    this.elapsedStageSeconds += dt;
    this.processPlayerInput();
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
    this.combat.update(this.entities, dt, (attacker, defender, move, impactPoint) => {
      if (this.player && defender.id === this.player.id) {
        return this.basketball.handleIncomingAttackOnPlayer(
          attacker,
          this.player,
          move,
          impactPoint,
          this.particles,
          ballCallbacks
        );
      }
      return 'allow';
    });
    this.integratePhysics(dt);
    this.basketball.update(dt, this.player, this.entities, this.particles, ballCallbacks);
    this.animation.update(this.entities, dt);
    if (this.player && this.levels.getActiveLevel().id === 'confessions_alley') {
      this.raccoon.update(dt, this.player.position.x, this.elapsedStageSeconds, this.particles);
    }
    this.particles.update(dt);

    this.levels.update(this.player, this.entities, this.camera, {
      spawnEnemies: (requests) => {
        for (let i = 0; i < requests.length; i++) {
          const spawned = this.enemies.registry.createEnemyEntity(requests[i]);
          if (spawned) {
            this.entities.push(spawned);
          }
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
        }
      },
    });

    // Check enterable stage portals (e.g. walking into the break in the chain-link fence)
    if (this.player && this.portalCooldown <= 0) {
      const triggeredPortal = this.levels.findTriggeredPortal(this.player, this.camera);
      if (triggeredPortal) {
        this.portalTransition = {
          phase: 'fade_out',
          portal: triggeredPortal,
        };
        this.input.clearAll();
        this.audio.playCue('ui_select');
      }
    }

    // Prune defeated enemies in-place after their 4-frame death animation and fade-out finish
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const entity = this.entities[i];
      if (
        entity.kind === EntityKind.Enemy &&
        entity.combat.isDead &&
        entity.combat.deathTimer >= 2.15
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

  private processPlayerInput(): void {
    const player = this.player;
    if (!player || player.combat.isDead || player.combat.isKnockedDown) return;

    const snap = this.input.getSnapshot();

    // Update facing toward active horizontal input so moving + attacking feels responsive
    if (player.combat.hitstunTimer <= 0 && Math.abs(snap.move.x) > 0.1) {
      player.facing = snap.move.x > 0 ? FacingDirection.Right : FacingDirection.Left;
    }

    // Combat actions consume buffered presses; punching while holding the basketball shoots it
    if (this.input.consumeBuffered(InputAction.Special)) {
      if (this.combat.tryStartMove(player, 'special_break')) {
        this.emitActionDust(player, GAME_CONFIG.PALETTE.gold, 8);
      }
    } else if (this.input.consumeBuffered(InputAction.HeavyAttack)) {
      if (this.basketball.isHeld()) {
        this.basketball.shootFromPlayer(player, this.particles);
        this.animation.play(player, 'attack_light', true);
      } else if (this.combat.tryStartMove(player, 'heavy_strike')) {
        this.emitActionDust(player, GAME_CONFIG.PALETTE.crimson, 5);
      }
    } else if (this.input.consumeBuffered(InputAction.LightAttack)) {
      if (this.basketball.isHeld()) {
        this.basketball.shootFromPlayer(player, this.particles);
        this.animation.play(player, 'attack_light', true);
      } else {
        this.combat.tryStartMove(player, 'light_1');
      }
    }

    // Jump input (grounded, allowed seamlessly alongside movement or attacks)
    if (player.grounded && this.input.consumeBuffered(InputAction.Jump)) {
      player.velocity.y = player.jumpVelocity;
      player.grounded = false;
      this.bus.emit('entity:jumped', { entityId: player.id });
      this.emitActionDust(player, 'rgba(242, 236, 228, 0.55)', 6);
    }

    // Full 2.5D horizontal & floor-depth locomotion enabled even while attacking
    if (player.combat.hitstunTimer <= 0) {
      player.velocity.x = snap.move.x * player.moveSpeedX;
      player.velocity.z = snap.move.z * player.moveSpeedZ;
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

      // Vertical elevation (jump arc & gravity)
      if (!entity.grounded || entity.velocity.y !== 0) {
        entity.position.y += entity.velocity.y * dt;
        entity.velocity.y -= GAME_CONFIG.GRAVITY * dt;

        if (entity.position.y <= 0) {
          entity.position.y = 0;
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
    const activeEnemyCount = this.entities.filter(
      (e) => e.kind === EntityKind.Enemy && !e.combat.isDead
    ).length;

    const showAdvanceCue =
      level.id === 'confessions_alley' &&
      !this.camera.isLocked() &&
      activeEnemyCount === 0 &&
      !this.levels.isStageCleared() &&
      (this.raccoon.hasLedPlayerRight() || this.levels.getCompletedZoneCount() > 0);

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
      comboCount: this.player ? this.player.combat.comboStep : 0,
      score: this.score,
      activeEnemyCount,
      elapsedSeconds: Math.floor(this.elapsedStageSeconds),
      showAdvanceCue,
    });
  }
}
