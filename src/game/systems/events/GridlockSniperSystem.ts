import { GameEntity } from '../../core/Entity';
import { EntityKind } from '../../core/types';
import { ParticlePool } from '../rendering/ParticlePool';

export type GridlockSniperPhase =
  | 'enemy_sniper'
  | 'rooftop_brawl'
  | 'evelyn_overwatch'
  | 'cleared';

export interface GridlockScorchMark {
  x: number;
  z: number;
  age: number;
  color: 'crimson' | 'cyan';
}

export interface GridlockShotBeam {
  active: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: 'crimson' | 'cyan';
  alpha: number;
}

export interface GridlockSniperRenderView {
  active: boolean;
  phase: GridlockSniperPhase;
  /** Frame index 0..11 in STAGE_ASSET_IDS.rooftopSniperEvelyn (4x3 grid) */
  rooftopFrame: number;
  /** World/screen anchor on the background center building rooftop parapet */
  rooftopX: number;
  rooftopY: number;
  /** Bright white-hot (crimson phase) or neon cyan (overwatch phase) sniper scope glint (0..1) */
  glintAlpha: number;
  glintColor: 'white' | 'cyan';
  reticle: {
    visible: boolean;
    x: number;
    z: number;
    colorMode: 'crimson' | 'cyan';
    /** 0 = roaming, 0..1 = shrinking lock-on telegraph */
    lockProgress: number;
    radius: number;
    locked: boolean;
  };
  inCover: boolean;
  /** Brief full-reticle color-shift pulse when Evelyn takes over the rooftop rifle */
  transitionFlashAlpha: number;
  shotBeam: GridlockShotBeam;
  scorchMarks: readonly GridlockScorchMark[];
  clock: number;
}

export interface GridlockSniperCallbacks {
  onAudioCue: (cueId: string, volume?: number) => void;
  onCameraTrauma: (amount: number) => void;
  onCallout: (text: string, x: number, y: number, z: number, color: string) => void;
  onHitEnemy: (
    enemy: GameEntity,
    damage: number,
    knockbackX: number,
    knockdown: boolean,
    calloutText: string,
    calloutColor: string,
    killerId: string
  ) => void;
  onHitPlayer: (player: GameEntity, damage: number, knockbackX: number) => void;
}

/**
 * Gridlock Busy Street — Rooftop Sniper Trap & Evelyn Cross Overwatch System:
 *
 * 1. PHASE 1 (Waves 1–2 — Enemy Sniper):
 *    - Crimson targeting reticle roams the street plane, locks onto Richard for a 1.2s
 *      shrinking telegraph with sharp chirps, and fires synced with a white-hot rooftop
 *      sniper glint, gunshot SFX, bullet tracer, and asphalt impact sparks/crater.
 *    - Friendly Fire: enemies baited or knocked into the locked crimson ring take heavy
 *      sniper damage + knockdown.
 *    - Environmental Cover: positioning behind either tall gridlocked delivery van along
 *      the upper street lane breaks line-of-sight and resets the sniper's lock-on timer.
 *
 * 2. MID-STAGE TRANSITION (Start of Wave 3):
 *    - Background rooftop layer plays the 10-frame silhouette brawl of Evelyn Cross ambushing
 *      and defeating the sniper in hand-to-hand combat, then picking up the rifle.
 *    - Transitions the targeting reticle from crimson to neon cyan (#00F0FF).
 *
 * 3. PHASE 2 (Waves 3–4 — Evelyn Overwatch Assist):
 *    - Whenever any living enemy drops below 25% HP, Evelyn's neon cyan reticle snaps to
 *      them, locks for 0.6s, and executes the weakened target with rooftop glint SFX/VFX
 *      without stealing full-health brawls from Richard.
 */
export class GridlockSniperSystem {
  private static readonly ROOFTOP_ANCHOR_X = 674;
  private static readonly ROOFTOP_ANCHOR_Y = 200;
  private static readonly ROOFTOP_MUZZLE_X = 696;
  private static readonly ROOFTOP_MUZZLE_Y = 188;

  // Two tall gridlocked white delivery vans on fb597e59...webp that break rooftop line-of-sight
  private static readonly COVER_ZONES = [
    { minX: 185, maxX: 432, maxZ: 572 },
    { minX: 912, maxX: 1138, maxZ: 572 },
  ] as const;

  private static readonly ENEMY_LOCK_DURATION = 1.2;
  private static readonly OVERWATCH_LOCK_DURATION = 0.6;

  private active = false;
  private phase: GridlockSniperPhase = 'enemy_sniper';
  private clock = 0;

  // Rooftop animation & glint state
  private rooftopFrame = 0;
  private glintTimer = 0;
  private glintColor: 'white' | 'cyan' = 'white';
  private transitionFlashAlpha = 0;

  // Wave 3 Evelyn vs Sniper silhouette brawl playback
  private brawlElapsed = 0;
  private brawlLastStep = -1;

  // Phase 1 crimson sniper state
  private enemyState: 'roaming' | 'locking' | 'cooldown' = 'roaming';
  private stateTimer = 1.6;
  private lockProgress = 0;
  private nextChirpProgress = 0.25;
  private reticleX = 640;
  private reticleZ = 605;
  private roamPhase = 0;
  private inCover = false;
  private coverNoticeCooldown = 0;

  // Phase 2 Evelyn cyan overwatch state
  private overwatchTargetId: string | null = null;
  private overwatchLockTimer = 0;
  private overwatchCooldown = 0.6;
  private overwatchFireFrameTimer = 0;

  // Shot tracer & scorch craters
  private shotBeam: GridlockShotBeam = {
    active: false,
    fromX: GridlockSniperSystem.ROOFTOP_MUZZLE_X,
    fromY: GridlockSniperSystem.ROOFTOP_MUZZLE_Y,
    toX: 640,
    toY: 605,
    color: 'crimson',
    alpha: 0,
  };
  private scorchMarks: GridlockScorchMark[] = [];

  reset(active: boolean): void {
    this.active = active;
    this.phase = 'enemy_sniper';
    this.clock = 0;
    this.rooftopFrame = 0;
    this.glintTimer = 0;
    this.glintColor = 'white';
    this.transitionFlashAlpha = 0;
    this.brawlElapsed = 0;
    this.brawlLastStep = -1;
    this.enemyState = 'roaming';
    this.stateTimer = 2.0;
    this.lockProgress = 0;
    this.nextChirpProgress = 0.25;
    this.reticleX = 640;
    this.reticleZ = 605;
    this.roamPhase = 0;
    this.inCover = false;
    this.coverNoticeCooldown = 0;
    this.overwatchTargetId = null;
    this.overwatchLockTimer = 0;
    this.overwatchCooldown = 0.5;
    this.overwatchFireFrameTimer = 0;
    this.shotBeam.active = false;
    this.shotBeam.alpha = 0;
    this.scorchMarks = [];
  }

  isActive(): boolean {
    return this.active;
  }

  getPhase(): GridlockSniperPhase {
    return this.phase;
  }

  /**
   * Called right as Wave 3 begins on the Gridlock Sniper Street stage.
   * Launches Evelyn's rooftop ambush brawl animation before switching to Cyan Overwatch.
   */
  triggerWave3Transition(callbacks: GridlockSniperCallbacks): void {
    if (!this.active || this.phase !== 'enemy_sniper') return;
    this.phase = 'rooftop_brawl';
    this.brawlElapsed = 0;
    this.brawlLastStep = -1;
    this.rooftopFrame = 1;
    this.lockProgress = 0;
    this.enemyState = 'cooldown';
    this.glintTimer = 0;
    callbacks.onAudioCue('ui_select', 0.45);
    callbacks.onCallout('ROOFTOP AMBUSH!', 640, 290, 560, '#00F0FF');
  }

  markCleared(): void {
    if (!this.active) return;
    this.phase = 'cleared';
    this.overwatchTargetId = null;
    this.lockProgress = 0;
    this.rooftopFrame = 10;
  }

  private isPlayerInCover(player: GameEntity): boolean {
    const px = player.position.x;
    const pz = player.position.z;
    for (let i = 0; i < GridlockSniperSystem.COVER_ZONES.length; i++) {
      const zone = GridlockSniperSystem.COVER_ZONES[i];
      if (px >= zone.minX && px <= zone.maxX && pz <= zone.maxZ) {
        return true;
      }
    }
    return false;
  }

  update(
    dt: number,
    player: GameEntity | null,
    entities: GameEntity[],
    particles: ParticlePool,
    callbacks: GridlockSniperCallbacks
  ): void {
    if (!this.active || !player) return;

    this.clock += dt;
    this.roamPhase += dt;
    if (this.glintTimer > 0) this.glintTimer = Math.max(0, this.glintTimer - dt);
    if (this.transitionFlashAlpha > 0) {
      this.transitionFlashAlpha = Math.max(0, this.transitionFlashAlpha - dt * 1.6);
    }
    if (this.coverNoticeCooldown > 0) {
      this.coverNoticeCooldown = Math.max(0, this.coverNoticeCooldown - dt);
    }
    if (this.shotBeam.active) {
      this.shotBeam.alpha = Math.max(0, this.shotBeam.alpha - dt * 4.8);
      if (this.shotBeam.alpha <= 0.01) {
        this.shotBeam.active = false;
      }
    }
    for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
      this.scorchMarks[i].age += dt;
      if (this.scorchMarks[i].age > 9.0) {
        this.scorchMarks.splice(i, 1);
      }
    }

    const livingEnemies = entities.filter(
      (e) => e.kind === EntityKind.Enemy && !e.combat.isDead
    );

    if (this.phase === 'cleared') {
      this.rooftopFrame = 10;
      this.inCover = false;
      return;
    }

    // --- PHASE 1: ENEMY SNIPER (WAVES 1-2) ---
    if (this.phase === 'enemy_sniper') {
      this.rooftopFrame = 0;
      if (livingEnemies.length === 0) {
        // Hold calm roam while player walks into the trigger or between waves
        this.enemyState = 'roaming';
        this.lockProgress = 0;
        this.inCover = false;
        this.reticleX += (640 + Math.sin(this.roamPhase * 1.2) * 260 - this.reticleX) * Math.min(1, dt * 2.5);
        this.reticleZ += (605 + Math.cos(this.roamPhase * 0.9) * 44 - this.reticleZ) * Math.min(1, dt * 2.5);
        return;
      }

      const playerCovered = this.isPlayerInCover(player);
      const justEnteredCover = playerCovered && !this.inCover;
      this.inCover = playerCovered;

      if (playerCovered && this.enemyState === 'locking') {
        // Tall gridlocked van breaks line-of-sight and resets lock-on timer
        this.enemyState = 'roaming';
        this.lockProgress = 0;
        this.stateTimer = 1.65;
        if (this.coverNoticeCooldown <= 0) {
          this.coverNoticeCooldown = 2.2;
          callbacks.onCallout('LINE OF SIGHT BROKEN', player.position.x, 245, player.position.z, '#7ef9ff');
        }
      } else if (justEnteredCover && this.coverNoticeCooldown <= 0) {
        this.coverNoticeCooldown = 2.6;
        callbacks.onCallout('IN COVER', player.position.x, 240, player.position.z, '#7ef9ff');
      }

      if (this.enemyState === 'cooldown') {
        this.stateTimer -= dt;
        // Drift lazily away after a shot
        const driftX = 640 + Math.sin(this.roamPhase * 1.45) * 310;
        const driftZ = 602 + Math.cos(this.roamPhase * 1.1) * 52;
        this.reticleX += (driftX - this.reticleX) * Math.min(1, dt * 2.2);
        this.reticleZ += (driftZ - this.reticleZ) * Math.min(1, dt * 2.2);
        if (this.stateTimer <= 0) {
          this.enemyState = 'roaming';
          this.stateTimer = 1.9 + Math.random() * 0.7;
        }
      } else if (this.enemyState === 'roaming') {
        this.stateTimer -= dt;
        const targetX = playerCovered
          ? 640 + Math.sin(this.roamPhase * 1.55) * 340
          : player.position.x + Math.sin(this.roamPhase * 2.2) * 58;
        const targetZ = playerCovered
          ? 608 + Math.cos(this.roamPhase * 1.2) * 55
          : player.position.z + Math.cos(this.roamPhase * 1.8) * 24;

        this.reticleX += (targetX - this.reticleX) * Math.min(1, dt * 2.8);
        this.reticleZ += (targetZ - this.reticleZ) * Math.min(1, dt * 2.8);
        this.reticleX = Math.max(90, Math.min(1190, this.reticleX));
        this.reticleZ = Math.max(534, Math.min(682, this.reticleZ));

        const distToPlayer = Math.hypot(
          player.position.x - this.reticleX,
          (player.position.z - this.reticleZ) * 1.8
        );
        if (!playerCovered && (this.stateTimer <= 0 || distToPlayer < 88)) {
          this.enemyState = 'locking';
          this.lockProgress = 0;
          this.nextChirpProgress = 0.2;
          callbacks.onAudioCue('ui_select', 0.34);
        }
      } else if (this.enemyState === 'locking') {
        this.lockProgress += dt / GridlockSniperSystem.ENEMY_LOCK_DURATION;

        // Track Richard smoothly during the first 62% of the telegraph, then commit to the spot
        // so Richard can step/dodge out OR knock a masked punk inside for friendly fire!
        if (this.lockProgress < 0.62) {
          const trackSpeed = 4.6 * (1 - this.lockProgress * 0.85);
          this.reticleX += (player.position.x - this.reticleX) * Math.min(1, dt * trackSpeed);
          this.reticleZ += (player.position.z - this.reticleZ) * Math.min(1, dt * trackSpeed);
        }

        // Sharp radar chirp ticks as lock tightens
        if (this.lockProgress >= this.nextChirpProgress && this.lockProgress < 0.98) {
          this.nextChirpProgress += 0.24;
          callbacks.onAudioCue('ui_select', 0.32 + this.lockProgress * 0.25);
        }

        // Brief pre-fire sniper glint flare on rooftop right before the shot
        if (this.lockProgress >= 0.86) {
          this.glintColor = 'white';
          this.glintTimer = Math.max(this.glintTimer, 0.22);
        }

        if (this.lockProgress >= 1.0) {
          this.fireEnemySniperShot(player, livingEnemies, particles, callbacks);
          this.lockProgress = 0;
          this.enemyState = 'cooldown';
          this.stateTimer = 1.65;
        }
      }
      return;
    }

    // --- MID-STAGE TRANSITION: EVELYN VS SNIPER ROOFTOP SILHOUETTE BRAWL ---
    if (this.phase === 'rooftop_brawl') {
      this.inCover = false;
      this.brawlElapsed += dt;

      // Choreographed 10-beat rooftop hand-to-hand takedown across frames 1..10 (~3.3s total)
      const timeline: Array<{ time: number; frame: number; cue?: string }> = [
        { time: 0.0, frame: 1 }, // Evelyn sneaking behind sniper
        { time: 0.36, frame: 2, cue: 'attack_whoosh' }, // Grapple
        { time: 0.72, frame: 3, cue: 'hit_light' }, // Throw back, rifle drops
        { time: 1.08, frame: 4, cue: 'attack_whoosh' }, // Sniper swings, Evelyn ducks
        { time: 1.42, frame: 5, cue: 'hit_heavy' }, // Evelyn high side-kick
        { time: 1.76, frame: 6 }, // Sniper staggering
        { time: 2.08, frame: 7, cue: 'hit_heavy' }, // Spinning KO kick
        { time: 2.42, frame: 8, cue: 'knockdown_thud' }, // Sniper KO'd on roof
        { time: 2.78, frame: 9, cue: 'knife_draw' }, // Evelyn picks up rifle
        { time: 3.18, frame: 10 }, // Evelyn takes overwatch aim
      ];

      let stepIdx = 0;
      for (let i = 0; i < timeline.length; i++) {
        if (this.brawlElapsed >= timeline[i].time) {
          stepIdx = i;
        }
      }
      this.rooftopFrame = timeline[stepIdx].frame;

      if (stepIdx !== this.brawlLastStep) {
        this.brawlLastStep = stepIdx;
        const cue = timeline[stepIdx].cue;
        if (cue) {
          callbacks.onAudioCue(cue, 0.52);
        }
      }

      if (this.brawlElapsed >= 3.35) {
        this.phase = 'evelyn_overwatch';
        this.rooftopFrame = 10;
        this.transitionFlashAlpha = 1.0;
        this.glintColor = 'cyan';
        this.glintTimer = 0.55;
        this.overwatchCooldown = 0.45;
        this.overwatchTargetId = null;
        this.overwatchLockTimer = 0;
        callbacks.onAudioCue('ui_confirm', 0.65);
        callbacks.onCallout('EVELYN OVERWATCH!', 640, 290, 560, '#00F0FF');
      }
      return;
    }

    // --- PHASE 2: EVELYN OVERWATCH ASSIST (WAVES 3-4) ---
    if (this.phase === 'evelyn_overwatch') {
      this.inCover = false;
      if (this.overwatchFireFrameTimer > 0) {
        this.overwatchFireFrameTimer = Math.max(0, this.overwatchFireFrameTimer - dt);
        this.rooftopFrame = 11;
      } else {
        this.rooftopFrame = 10;
      }

      if (this.overwatchCooldown > 0) {
        this.overwatchCooldown = Math.max(0, this.overwatchCooldown - dt);
        this.overwatchTargetId = null;
        this.lockProgress = 0;
        return;
      }

      // Check existing overwatch target or pick any enemy under 25% HP
      let target: GameEntity | null = null;
      if (this.overwatchTargetId) {
        target =
          livingEnemies.find(
            (e) =>
              e.id === this.overwatchTargetId &&
              e.combat.hp > 0 &&
              e.combat.hp / Math.max(1, e.combat.maxHp) <= 0.25
          ) ?? null;
      }
      if (!target) {
        let lowestRatio = 0.251;
        for (let i = 0; i < livingEnemies.length; i++) {
          const e = livingEnemies[i];
          const ratio = e.combat.hp / Math.max(1, e.combat.maxHp);
          if (e.combat.hp > 0 && ratio <= 0.25 && ratio < lowestRatio) {
            lowestRatio = ratio;
            target = e;
          }
        }
        if (target) {
          this.overwatchTargetId = target.id;
          this.overwatchLockTimer = 0;
          this.reticleX = target.position.x;
          this.reticleZ = target.position.z;
          callbacks.onAudioCue('ui_select', 0.36);
        } else {
          this.overwatchTargetId = null;
          this.lockProgress = 0;
          return;
        }
      }

      // Snap cyan reticle tightly onto the weakened enemy and execute after 0.6s
      this.reticleX += (target.position.x - this.reticleX) * Math.min(1, dt * 16);
      this.reticleZ += (target.position.z - this.reticleZ) * Math.min(1, dt * 16);
      this.overwatchLockTimer += dt;
      this.lockProgress = Math.min(1, this.overwatchLockTimer / GridlockSniperSystem.OVERWATCH_LOCK_DURATION);

      if (this.lockProgress >= 0.72) {
        this.glintColor = 'cyan';
        this.glintTimer = Math.max(this.glintTimer, 0.24);
      }

      if (this.overwatchLockTimer >= GridlockSniperSystem.OVERWATCH_LOCK_DURATION) {
        this.fireEvelynOverwatchShot(target, particles, callbacks);
        this.overwatchTargetId = null;
        this.overwatchLockTimer = 0;
        this.lockProgress = 0;
        this.overwatchCooldown = 0.65;
        this.overwatchFireFrameTimer = 0.28;
        this.rooftopFrame = 11;
      }
    }
  }

  private fireEnemySniperShot(
    player: GameEntity,
    livingEnemies: GameEntity[],
    particles: ParticlePool,
    callbacks: GridlockSniperCallbacks
  ): void {
    const sx = this.reticleX;
    const sz = this.reticleZ;

    this.glintColor = 'white';
    this.glintTimer = 0.34;
    this.shotBeam = {
      active: true,
      fromX: GridlockSniperSystem.ROOFTOP_MUZZLE_X,
      fromY: GridlockSniperSystem.ROOFTOP_MUZZLE_Y,
      toX: sx,
      toY: sz,
      color: 'crimson',
      alpha: 1,
    };
    this.scorchMarks.push({ x: sx, z: sz, age: 0, color: 'crimson' });
    if (this.scorchMarks.length > 10) this.scorchMarks.shift();

    callbacks.onAudioCue('pistol_shot', 0.85);
    callbacks.onCameraTrauma(0.36);

    // Asphalt bullet ricochet spark burst & impact shock ring
    particles.emitBurst({ x: sx, y: 8, z: sz }, 16, {
      color: '#ffd166',
      speedMin: 120,
      speedMax: 340,
      sizeMin: 2.2,
      sizeMax: 5.2,
      lifeMin: 0.16,
      lifeMax: 0.38,
      gravity: 480,
      spreadY: 1.0,
    });
    particles.emitImpactRing({ x: sx, y: 12, z: sz }, '#ff1e56', 74, 0.26);

    // 1. Friendly Fire check: any enemy knocked/baited into the red ring takes heavy sniper damage!
    for (let i = 0; i < livingEnemies.length; i++) {
      const enemy = livingEnemies[i];
      if (
        Math.abs(enemy.position.x - sx) <= 88 &&
        Math.abs(enemy.position.z - sz) <= 46
      ) {
        const kbDir = enemy.position.x >= GridlockSniperSystem.ROOFTOP_ANCHOR_X ? 1 : -1;
        callbacks.onHitEnemy(
          enemy,
          46,
          kbDir * 240,
          true,
          'FRIENDLY FIRE!',
          '#ffd166',
          'enemy_sniper'
        );
      }
    }

    // 2. Player hit check (dodging / invulnerable or stepping out of the ring avoids damage)
    if (
      !player.combat.isDead &&
      player.combat.invulnerableTimer <= 0 &&
      Math.abs(player.position.x - sx) <= 58 &&
      Math.abs(player.position.z - sz) <= 34
    ) {
      const kbDir = player.position.x >= GridlockSniperSystem.ROOFTOP_ANCHOR_X ? 1 : -1;
      callbacks.onHitPlayer(player, 14, kbDir * 210);
    }
  }

  private fireEvelynOverwatchShot(
    target: GameEntity,
    particles: ParticlePool,
    callbacks: GridlockSniperCallbacks
  ): void {
    const tx = target.position.x;
    const tz = target.position.z;

    this.glintColor = 'cyan';
    this.glintTimer = 0.38;
    this.shotBeam = {
      active: true,
      fromX: GridlockSniperSystem.ROOFTOP_MUZZLE_X,
      fromY: GridlockSniperSystem.ROOFTOP_MUZZLE_Y,
      toX: tx,
      toY: tz - 96,
      color: 'cyan',
      alpha: 1,
    };
    this.scorchMarks.push({ x: tx, z: tz, age: 0, color: 'cyan' });
    if (this.scorchMarks.length > 10) this.scorchMarks.shift();

    callbacks.onAudioCue('pistol_shot', 0.8);
    callbacks.onCameraTrauma(0.28);

    particles.emitBurst({ x: tx, y: 112, z: tz }, 18, {
      color: '#00F0FF',
      speedMin: 140,
      speedMax: 360,
      sizeMin: 2.2,
      sizeMax: 5.4,
      lifeMin: 0.16,
      lifeMax: 0.36,
      gravity: 240,
      spreadY: 0.85,
    });
    particles.emitImpactRing({ x: tx, y: 112, z: tz }, '#00F0FF', 82, 0.28);

    const kbDir = tx >= GridlockSniperSystem.ROOFTOP_ANCHOR_X ? 1 : -1;
    callbacks.onHitEnemy(
      target,
      Math.max(40, target.combat.hp + 10),
      kbDir * 260,
      true,
      'OVERWATCH!',
      '#00F0FF',
      'evelyn_overwatch'
    );
  }

  getRenderView(): GridlockSniperRenderView {
    const isCyan = this.phase === 'evelyn_overwatch' || this.phase === 'cleared';
    const reticleVisible =
      this.active &&
      ((this.phase === 'enemy_sniper' && this.enemyState !== 'cooldown') ||
        (this.phase === 'evelyn_overwatch' && this.overwatchTargetId !== null));

    const radius =
      this.phase === 'evelyn_overwatch'
        ? 50 - this.lockProgress * 32
        : this.enemyState === 'locking'
          ? 58 - this.lockProgress * 42
          : 58;

    return {
      active: this.active,
      phase: this.phase,
      rooftopFrame: this.rooftopFrame,
      rooftopX: GridlockSniperSystem.ROOFTOP_ANCHOR_X,
      rooftopY: GridlockSniperSystem.ROOFTOP_ANCHOR_Y,
      glintAlpha: Math.min(1, this.glintTimer / 0.28),
      glintColor: this.glintColor,
      reticle: {
        visible: reticleVisible,
        x: this.reticleX,
        z: this.reticleZ,
        colorMode: isCyan ? 'cyan' : 'crimson',
        lockProgress: this.lockProgress,
        radius,
        locked:
          (this.phase === 'enemy_sniper' && this.enemyState === 'locking') ||
          (this.phase === 'evelyn_overwatch' && this.overwatchTargetId !== null),
      },
      inCover: this.inCover,
      transitionFlashAlpha: this.transitionFlashAlpha,
      shotBeam: { ...this.shotBeam },
      scorchMarks: this.scorchMarks,
      clock: this.clock,
    };
  }
}
