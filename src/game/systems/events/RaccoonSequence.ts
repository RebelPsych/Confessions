import { STAGE_ASSET_IDS } from '../../characters/stageAssets';
import { EventBus } from '../../core/EventBus';
import { Vec3 } from '../../core/types';
import { ParticlePool } from '../rendering/ParticlePool';

export type RaccoonPhase = 'waiting' | 'peek' | 'jump' | 'land' | 'run_off' | 'done';

export interface RaccoonRenderView {
  visible: boolean;
  assetId: string;
  frameIndex: number;
  position: Vec3;
  /** Optional screen-Y clip line while climbing up from inside the dumpster */
  clipBottomScreenY: number | null;
  /** Subtle bounce/tilt in radians during jump arc */
  rotationRad: number;
  /** Whether the raccoon has begun leading the player rightward */
  hasLedRight: boolean;
}

/**
 * Coordinates the opening scripted environmental beat outside Confessions:
 * The raccoon peeks out of the green smiley dumpster on the right, vaults over
 * the rim onto the wet street, lands with a dust puff, and sprints rightward
 * into the Back Alley to lead Richard toward his first fight.
 */
export class RaccoonSequence {
  private bus: EventBus;
  private phase: RaccoonPhase = 'waiting';
  private phaseTimer = 0;
  private runFrameTimer = 0;
  private dustTimer = 0;
  private position: Vec3 = { x: 1052, y: 175, z: 642 };
  private frameIndex = 0;
  private rotationRad = 0;
  private clipBottomScreenY: number | null = null;
  private activeForStage = true;

  /** Coordinates matched to the open mouth & front pavement of the green dumpster */
  private readonly dumpsterMouthX = 1052;
  private readonly dumpsterRimScreenY = 442;
  private readonly dumpsterStartZ = 636;
  private readonly landX = 1138;
  private readonly landZ = 656;
  private readonly exitWorldX = 1980;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  reset(enabledForStage: boolean): void {
    this.activeForStage = enabledForStage;
    this.phase = enabledForStage ? 'waiting' : 'done';
    this.phaseTimer = 0;
    this.runFrameTimer = 0;
    this.dustTimer = 0;
    this.frameIndex = 0;
    this.rotationRad = 0;
    this.clipBottomScreenY = null;
    this.position = {
      x: this.dumpsterMouthX,
      y: this.dumpsterStartZ - this.dumpsterRimScreenY - 30,
      z: this.dumpsterStartZ,
    };
  }

  hasLedPlayerRight(): boolean {
    return this.phase === 'run_off' || this.phase === 'done';
  }

  update(
    dt: number,
    playerX: number,
    stageElapsed: number,
    particles: ParticlePool
  ): void {
    if (!this.activeForStage || this.phase === 'done') return;

    this.phaseTimer += dt;

    switch (this.phase) {
      case 'waiting': {
        // Wait until Richard walks halfway across the opening Confessions screen (1280px wide)
        if (playerX >= 620) {
          this.phase = 'peek';
          this.phaseTimer = 0;
          this.frameIndex = 0;
          this.bus.emit('audio:cue', { cueId: 'raccoon_rustle', volume: 0.42 });
          particles.emitBurst(
            { x: this.dumpsterMouthX, y: 205, z: this.dumpsterStartZ },
            6,
            {
              color: 'rgba(182, 178, 196, 0.55)',
              speedMin: 25,
              speedMax: 95,
              sizeMin: 2,
              sizeMax: 4.5,
              lifeMin: 0.2,
              lifeMax: 0.36,
              gravity: 160,
            }
          );
        }
        break;
      }

      case 'peek': {
        // Raccoon climbs up over the dumpster lip (clipped neatly behind front rim)
        const duration = 0.42;
        const t = Math.min(1, this.phaseTimer / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const baseRimElevation = this.dumpsterStartZ - this.dumpsterRimScreenY;

        this.position.x = this.dumpsterMouthX + eased * 10;
        this.position.z = this.dumpsterStartZ;
        this.position.y = baseRimElevation - 44 + eased * 48;
        this.frameIndex = 0;
        this.rotationRad = 0;
        this.clipBottomScreenY = this.dumpsterRimScreenY + 12;

        if (this.phaseTimer >= duration) {
          this.phase = 'jump';
          this.phaseTimer = 0;
          this.clipBottomScreenY = null;
          this.bus.emit('audio:cue', { cueId: 'jump', volume: 0.28 });
        }
        break;
      }

      case 'jump': {
        // Parabolic leap out over the dumpster onto the wet street pavement
        const duration = 0.48;
        const t = Math.min(1, this.phaseTimer / duration);
        const startX = this.dumpsterMouthX + 10;
        const startY = this.dumpsterStartZ - this.dumpsterRimScreenY + 4;

        this.position.x = startX + (this.landX - startX) * t;
        this.position.z = this.dumpsterStartZ + (this.landZ - this.dumpsterStartZ) * t;

        // Smooth arc rising slightly above the rim then dropping cleanly to ground (y = 0)
        const arcPeak = 68;
        this.position.y = Math.max(0, startY * (1 - t) + Math.sin(t * Math.PI) * arcPeak);

        this.frameIndex = t < 0.22 ? 0 : 1;
        this.rotationRad = t < 0.5 ? -0.06 : 0.08 * ((t - 0.5) * 2);
        this.clipBottomScreenY = null;

        if (this.phaseTimer >= duration) {
          this.phase = 'land';
          this.phaseTimer = 0;
          this.position.x = this.landX;
          this.position.y = 0;
          this.position.z = this.landZ;
          this.frameIndex = 2;
          this.rotationRad = 0;
          this.bus.emit('audio:cue', { cueId: 'land', volume: 0.34 });
          particles.emitBurst(
            { x: this.landX, y: 4, z: this.landZ },
            9,
            {
              color: 'rgba(184, 198, 224, 0.55)',
              speedMin: 40,
              speedMax: 145,
              sizeMin: 2,
              sizeMax: 4.5,
              lifeMin: 0.18,
              lifeMax: 0.34,
              gravity: 220,
              spreadY: 0.7,
            }
          );
        }
        break;
      }

      case 'land': {
        // Brief crouched pause looking right before bolting into the Back Alley
        this.frameIndex = 2;
        this.rotationRad = 0;
        if (this.phaseTimer >= 0.24) {
          this.phase = 'run_off';
          this.phaseTimer = 0;
          this.runFrameTimer = 0;
          this.dustTimer = 0;
          this.frameIndex = 3;
        }
        break;
      }

      case 'run_off': {
        // Sprint briskly off to the right, leading Richard toward the Back Alley fight
        const speedX = 430;
        this.position.x += speedX * dt;
        this.position.y = 0;
        this.position.z = this.landZ + Math.sin(this.phaseTimer * 7) * 6;
        this.rotationRad = 0;

        this.runFrameTimer += dt;
        const runCycle = [3, 4, 5, 4];
        const fps = 11.5;
        const cycleIdx = Math.floor(this.runFrameTimer * fps) % runCycle.length;
        this.frameIndex = runCycle[cycleIdx];

        this.dustTimer += dt;
        if (this.dustTimer >= 0.11) {
          this.dustTimer = 0;
          particles.emitBurst(
            { x: this.position.x - 28, y: 4, z: this.position.z },
            3,
            {
              color: 'rgba(180, 186, 210, 0.42)',
              speedMin: 25,
              speedMax: 80,
              sizeMin: 1.8,
              sizeMax: 3.6,
              lifeMin: 0.16,
              lifeMax: 0.28,
              gravity: 130,
              spreadY: 0.5,
            }
          );
        }

        if (this.position.x >= this.exitWorldX) {
          this.phase = 'done';
        }
        break;
      }
    }
  }

  getRenderView(): RaccoonRenderView {
    return {
      visible: this.activeForStage && this.phase !== 'waiting' && this.phase !== 'done',
      assetId: STAGE_ASSET_IDS.raccoonSheet,
      frameIndex: this.frameIndex,
      position: { ...this.position },
      clipBottomScreenY: this.clipBottomScreenY,
      rotationRad: this.rotationRad,
      hasLedRight: this.hasLedPlayerRight(),
    };
  }
}
