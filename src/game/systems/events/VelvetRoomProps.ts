import { GameEntity } from '../../core/Entity';
import { EventBus } from '../../core/EventBus';
import { EntityKind } from '../../core/types';
import { ParticlePool } from '../rendering/ParticlePool';

export type VelvetPropKind = 'podium' | 'mirror' | 'stanchion' | 'palm';

export interface VelvetInteractiveProp {
  id: string;
  label: string;
  kind: VelvetPropKind;
  x: number;
  z: number;
  triggerRadiusX: number;
  triggerRadiusZ: number;
  maxDurability: number;
  durability: number;
  shakeTimer: number;
  cooldown: number;
  tipped: boolean;
  tipDirection: number;
  crackStage: number;
}

export interface VelvetRoomRenderView {
  active: boolean;
  elapsed: number;
  chandelierShimmer: number;
  hostessStartleTimer: number;
  props: readonly VelvetInteractiveProp[];
}

export interface VelvetRoomCallbacks {
  onPropSlamEnemy: (enemy: GameEntity, bonusDamage: number, stunSeconds: number) => void;
  onPropCallout: (text: string, x: number, y: number, z: number, color: string) => void;
  onCameraTrauma: (amount: number) => void;
}

/**
 * Interactive environmental furniture & decorative objects for
 * STAGE: THE VELVET ROOM — SCREEN 1: GRAND ENTRANCE:
 * - Mahogany Reception Podium (rattles, bursts guestbook pages, startles Hostess, deals slam damage)
 * - Ornate Gold Wall Mirror (cracks in 2 stages with glittering glass shard bursts)
 * - Brass Velvet-Rope Stanchions (tip over with metallic clang & shockwave stun)
 * - Potted Brass Palm Urn (shakes & sheds emerald palm fronds on impact)
 * - Overhead Crystal Chandelier (shimmers & drops warm golden dust motes on heavy blows)
 */
export class VelvetRoomPropsSystem {
  private bus: EventBus;
  private active = false;
  private elapsed = 0;
  private chandelierShimmer = 0;
  private hostessStartleTimer = 0;
  private props: VelvetInteractiveProp[] = [];

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  reset(active: boolean): void {
    this.active = active;
    this.elapsed = 0;
    this.chandelierShimmer = 0;
    this.hostessStartleTimer = 0;

    if (!active) {
      this.props = [];
      return;
    }

    this.props = [
      {
        id: 'prop_gold_mirror',
        label: 'Decorative Mirror',
        kind: 'mirror',
        x: 266,
        z: 536,
        triggerRadiusX: 72,
        triggerRadiusZ: 56,
        maxDurability: 2,
        durability: 2,
        shakeTimer: 0,
        cooldown: 0,
        tipped: false,
        tipDirection: 1,
        crackStage: 0,
      },
      {
        id: 'prop_reception_podium',
        label: 'Reception Podium',
        kind: 'podium',
        x: 562,
        z: 536,
        triggerRadiusX: 76,
        triggerRadiusZ: 52,
        maxDurability: 3,
        durability: 3,
        shakeTimer: 0,
        cooldown: 0,
        tipped: false,
        tipDirection: 1,
        crackStage: 0,
      },
      {
        id: 'prop_bench_stanchion',
        label: 'Brass Stanchion',
        kind: 'stanchion',
        x: 752,
        z: 524,
        triggerRadiusX: 66,
        triggerRadiusZ: 46,
        maxDurability: 1,
        durability: 1,
        shakeTimer: 0,
        cooldown: 0,
        tipped: false,
        tipDirection: 1,
        crackStage: 0,
      },
      {
        id: 'prop_arch_palm',
        label: 'Brass Palm Urn',
        kind: 'palm',
        x: 896,
        z: 530,
        triggerRadiusX: 64,
        triggerRadiusZ: 48,
        maxDurability: 2,
        durability: 2,
        shakeTimer: 0,
        cooldown: 0,
        tipped: false,
        tipDirection: 1,
        crackStage: 0,
      },
      {
        id: 'prop_arch_stanchion',
        label: 'Showroom Stanchion',
        kind: 'stanchion',
        x: 974,
        z: 556,
        triggerRadiusX: 62,
        triggerRadiusZ: 46,
        maxDurability: 1,
        durability: 1,
        shakeTimer: 0,
        cooldown: 0,
        tipped: false,
        tipDirection: 1,
        crackStage: 0,
      },
    ];
  }

  isActive(): boolean {
    return this.active;
  }

  triggerChandelierShimmer(intensity = 0.85, particles?: ParticlePool): void {
    if (!this.active) return;
    this.chandelierShimmer = Math.max(this.chandelierShimmer, Math.min(1, intensity));
    if (particles) {
      particles.emitBurst({ x: 640, y: 495, z: 540 }, 6, {
        color: '#ffe4a3',
        speedMin: 18,
        speedMax: 70,
        sizeMin: 1.8,
        sizeMax: 3.8,
        lifeMin: 0.55,
        lifeMax: 1.05,
        gravity: 65,
        spreadY: 0.5,
      });
    }
  }

  update(
    dt: number,
    player: GameEntity | null,
    entities: GameEntity[],
    particles: ParticlePool,
    callbacks: VelvetRoomCallbacks
  ): void {
    if (!this.active) return;
    this.elapsed += dt;

    if (this.chandelierShimmer > 0) {
      this.chandelierShimmer = Math.max(0, this.chandelierShimmer - dt * 1.45);
    }
    if (this.hostessStartleTimer > 0) {
      this.hostessStartleTimer = Math.max(0, this.hostessStartleTimer - dt);
    }

    for (let i = 0; i < this.props.length; i++) {
      const prop = this.props[i];
      if (prop.shakeTimer > 0) prop.shakeTimer = Math.max(0, prop.shakeTimer - dt);
      if (prop.cooldown > 0) prop.cooldown = Math.max(0, prop.cooldown - dt);
      if (prop.cooldown > 0) continue;

      // 1. Check knocked-back enemies slamming into furniture/decorative objects
      let triggered = false;
      for (let e = 0; e < entities.length; e++) {
        const entity = entities[e];
        if (entity.kind !== EntityKind.Enemy || entity.combat.isDead) continue;
        const speed = Math.abs(entity.velocity.x);
        const beingSlammed =
          (entity.combat.hitstunTimer > 0 || entity.combat.isKnockedDown) && speed >= 75;
        if (!beingSlammed) continue;

        if (
          Math.abs(entity.position.x - prop.x) <= prop.triggerRadiusX &&
          Math.abs(entity.position.z - prop.z) <= prop.triggerRadiusZ
        ) {
          this.triggerPropImpact(prop, Math.sign(entity.velocity.x) || 1, entity, particles, callbacks);
          triggered = true;
          break;
        }
      }

      if (triggered) continue;

      // 2. Check player directly striking near an intact prop for tactical environmental interaction
      if (
        player &&
        !player.combat.isDead &&
        player.combat.activeMoveId &&
        player.combat.moveElapsed >= 0.08 &&
        player.combat.moveElapsed <= 0.24
      ) {
        const strikeX = player.position.x + player.facing * 72;
        if (
          Math.abs(strikeX - prop.x) <= prop.triggerRadiusX &&
          Math.abs(player.position.z - prop.z) <= prop.triggerRadiusZ
        ) {
          // Find any nearby living enemy next to this prop to receive splash stagger
          let splashTarget: GameEntity | null = null;
          for (let e = 0; e < entities.length; e++) {
            const ent = entities[e];
            if (ent.kind !== EntityKind.Enemy || ent.combat.isDead) continue;
            if (Math.abs(ent.position.x - prop.x) <= 125 && Math.abs(ent.position.z - prop.z) <= 68) {
              splashTarget = ent;
              break;
            }
          }
          this.triggerPropImpact(prop, player.facing, splashTarget, particles, callbacks);
        }
      }
    }
  }

  private triggerPropImpact(
    prop: VelvetInteractiveProp,
    dirX: number,
    hitEnemy: GameEntity | null,
    particles: ParticlePool,
    callbacks: VelvetRoomCallbacks
  ): void {
    prop.shakeTimer = 0.42;
    prop.cooldown = 0.85;
    prop.tipDirection = dirX >= 0 ? 1 : -1;

    if (prop.durability > 0) {
      prop.durability = Math.max(0, prop.durability - 1);
    }

    this.triggerChandelierShimmer(0.75, particles);

    if (prop.kind === 'mirror') {
      if (prop.crackStage < 2) {
        prop.crackStage += 1;
      }
      this.bus.emit('audio:cue', { cueId: 'hit_heavy', volume: 0.72 });
      callbacks.onCameraTrauma(0.32);
      particles.emitBurst({ x: prop.x, y: 185, z: prop.z }, 14, {
        color: '#e4f2ff',
        speedMin: 70,
        speedMax: 240,
        sizeMin: 2.2,
        sizeMax: 5.2,
        lifeMin: 0.35,
        lifeMax: 0.75,
        gravity: 520,
        spreadY: 1.1,
      });
      if (hitEnemy) {
        callbacks.onPropSlamEnemy(hitEnemy, 12, 0.48);
        callbacks.onPropCallout('MIRROR SLAM! +12', prop.x, 245, prop.z, '#e4f2ff');
      } else {
        callbacks.onPropCallout(
          prop.crackStage >= 2 ? 'SHATTERED MIRROR!' : 'CRACKED MIRROR!',
          prop.x,
          245,
          prop.z,
          '#e4f2ff'
        );
      }
    } else if (prop.kind === 'podium') {
      this.hostessStartleTimer = 1.65;
      this.bus.emit('audio:cue', { cueId: 'hit_heavy', volume: 0.68 });
      callbacks.onCameraTrauma(0.28);
      // Flying velvet guestbook pages & gold sparks
      particles.emitBurst({ x: prop.x, y: 120, z: prop.z + 6 }, 12, {
        color: '#f2ece4',
        speedMin: 40,
        speedMax: 155,
        sizeMin: 3,
        sizeMax: 6.2,
        lifeMin: 0.45,
        lifeMax: 0.95,
        gravity: 130,
        spreadY: 1.35,
      });
      if (hitEnemy) {
        callbacks.onPropSlamEnemy(hitEnemy, 10, 0.44);
        callbacks.onPropCallout('PODIUM SLAM! +10', prop.x, 232, prop.z, '#f7c865');
      } else {
        callbacks.onPropCallout('WATCH THE PODIUM!', prop.x, 232, prop.z, '#f7c865');
      }
    } else if (prop.kind === 'stanchion') {
      prop.tipped = true;
      this.bus.emit('audio:cue', { cueId: 'hit_light', volume: 0.72 });
      callbacks.onCameraTrauma(0.24);
      particles.emitBurst({ x: prop.x, y: 68, z: prop.z }, 10, {
        color: '#f2c96d',
        speedMin: 55,
        speedMax: 185,
        sizeMin: 2,
        sizeMax: 4.2,
        lifeMin: 0.28,
        lifeMax: 0.58,
        gravity: 420,
        spreadY: 0.9,
      });
      if (hitEnemy) {
        callbacks.onPropSlamEnemy(hitEnemy, 8, 0.42);
        callbacks.onPropCallout('BRASS CLANG! +8', prop.x, 215, prop.z, '#f2c96d');
      }
    } else if (prop.kind === 'palm') {
      this.bus.emit('audio:cue', { cueId: 'hit_light', volume: 0.62 });
      callbacks.onCameraTrauma(0.2);
      particles.emitBurst({ x: prop.x, y: 125, z: prop.z }, 12, {
        color: '#4e8a48',
        speedMin: 38,
        speedMax: 140,
        sizeMin: 3.2,
        sizeMax: 6.4,
        lifeMin: 0.45,
        lifeMax: 0.92,
        gravity: 175,
        spreadY: 1.25,
      });
      if (hitEnemy) {
        callbacks.onPropSlamEnemy(hitEnemy, 8, 0.36);
        callbacks.onPropCallout('URN SMASH! +8', prop.x, 224, prop.z, '#89d47d');
      }
    }
  }

  getRenderView(): VelvetRoomRenderView {
    return {
      active: this.active,
      elapsed: this.elapsed,
      chandelierShimmer: this.chandelierShimmer,
      hostessStartleTimer: this.hostessStartleTimer,
      props: this.props,
    };
  }
}
