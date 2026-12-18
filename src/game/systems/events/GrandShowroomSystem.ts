import { GameEntity } from '../../core/Entity';
import { EventBus } from '../../core/EventBus';
import { EntityKind, Vec3 } from '../../core/types';
import { ParticlePool } from '../rendering/ParticlePool';

export interface ShowroomTable {
  id: string;
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  overturned: boolean;
  tiltDirection: number;
  /** 0 = upright, 1 = fully overturned on its side */
  tiltProgress: number;
  shakeTimer: number;
  hasLamp: boolean;
  hasBottle: boolean;
  spawnedLoot: boolean;
}

export type ShowroomWeaponKind = 'bottle' | 'chair';

export interface ShowroomWeaponItem {
  id: string;
  kind: ShowroomWeaponKind;
  state: 'ground' | 'held' | 'thrown';
  position: Vec3;
  velocity: Vec3;
  spinAngle: number;
  durability: number;
  facing: number;
  hitIds: Set<string>;
}

export interface ShowroomFurnitureZone {
  id: string;
  label: string;
  callout: string;
  kind: 'booth' | 'dj_booth' | 'champagne_station';
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  cooldown: number;
  shakeTimer: number;
}

export interface ShowroomRenderView {
  active: boolean;
  elapsed: number;
  curtainWaveFlash: number;
  boothWaveFlash: number;
  tables: readonly ShowroomTable[];
  weapons: readonly ShowroomWeaponItem[];
  furnitureZones: readonly ShowroomFurnitureZone[];
  heldWeaponKind: ShowroomWeaponKind | null;
  heldWeaponDurability: number;
  nearbyPickupPrompt: {
    text: string;
    x: number;
    y: number;
    z: number;
  } | null;
}

export interface GrandShowroomCallbacks {
  onFurnitureSlamEnemy: (
    enemy: GameEntity,
    bonusDamage: number,
    stunSeconds: number,
    knockbackX?: number
  ) => void;
  onWeaponHitEnemy: (
    enemy: GameEntity,
    damage: number,
    knockbackX: number,
    knockdown: boolean,
    calloutText: string,
    calloutColor: string
  ) => void;
  onShowroomCallout: (text: string, x: number, y: number, z: number, color: string) => void;
  onCameraTrauma: (amount: number) => void;
}

/**
 * Interactive combat props, overturnable midground cocktail tables, pickupable
 * bottle & chair weapons, and booth/stage curtain ambush feedback for
 * STAGE: THE VELVET ROOM — SCREEN 2: GRAND SHOWROOM.
 */
export class GrandShowroomSystem {
  private bus: EventBus;
  private active = false;
  private elapsed = 0;
  private curtainWaveFlash = 0;
  private boothWaveFlash = 0;
  private tables: ShowroomTable[] = [];
  private weapons: ShowroomWeaponItem[] = [];
  private furnitureZones: ShowroomFurnitureZone[] = [];
  private nextWeaponUid = 1;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  reset(active: boolean): void {
    this.active = active;
    this.elapsed = 0;
    this.curtainWaveFlash = 0;
    this.boothWaveFlash = 0;
    this.nextWeaponUid = 1;

    if (!active) {
      this.tables = [];
      this.weapons = [];
      this.furnitureZones = [];
      return;
    }

    // 2 Midground round cocktail tables depth-sorted cleanly in the central showroom floor
    this.tables = [
      {
        id: 'table_mid_left',
        x: 472,
        z: 598,
        radiusX: 50,
        radiusZ: 26,
        overturned: false,
        tiltDirection: 1,
        tiltProgress: 0,
        shakeTimer: 0,
        hasLamp: true,
        hasBottle: true,
        spawnedLoot: false,
      },
      {
        id: 'table_mid_right',
        x: 808,
        z: 604,
        radiusX: 50,
        radiusZ: 26,
        overturned: false,
        tiltDirection: -1,
        tiltProgress: 0,
        shakeTimer: 0,
        hasLamp: true,
        hasBottle: true,
        spawnedLoot: false,
      },
    ];

    // Pre-placed champagne bottle & club chair ready for immediate pickup on the showroom floor
    this.weapons = [
      {
        id: 'weapon_init_bottle',
        kind: 'bottle',
        state: 'ground',
        position: { x: 635, y: 0, z: 576 },
        velocity: { x: 0, y: 0, z: 0 },
        spinAngle: 0.35,
        durability: 1,
        facing: 1,
        hitIds: new Set(),
      },
      {
        id: 'weapon_init_chair',
        kind: 'chair',
        state: 'ground',
        position: { x: 725, y: 0, z: 642 },
        velocity: { x: 0, y: 0, z: 0 },
        spinAngle: 0,
        durability: 1,
        facing: -1,
        hitIds: new Set(),
      },
    ];

    // Background red lounge booth & Velvet Lounge bar counter furniture slam targets
    this.furnitureZones = [
      {
        id: 'furn_leather_booth',
        label: 'Crimson Velvet Booth',
        callout: 'BOOTH SLAM! +12',
        kind: 'booth',
        x: 432,
        z: 498,
        radiusX: 72,
        radiusZ: 38,
        cooldown: 0,
        shakeTimer: 0,
      },
      {
        id: 'furn_lounge_bar',
        label: 'Velvet Lounge Bar',
        callout: 'BAR CRASH! +14',
        kind: 'champagne_station',
        x: 785,
        z: 494,
        radiusX: 118,
        radiusZ: 38,
        cooldown: 0,
        shakeTimer: 0,
      },
    ];
  }

  isActive(): boolean {
    return this.active;
  }

  triggerEmergenceFlash(fromCurtains: boolean, fromBooths: boolean): void {
    if (!this.active) return;
    if (fromCurtains) this.curtainWaveFlash = 1.15;
    if (fromBooths) this.boothWaveFlash = 1.15;
  }

  getHeldWeapon(): ShowroomWeaponItem | null {
    for (let i = 0; i < this.weapons.length; i++) {
      if (this.weapons[i].state === 'held') return this.weapons[i];
    }
    return null;
  }

  dropHeldWeapon(player: GameEntity): void {
    const held = this.getHeldWeapon();
    if (!held) return;
    held.state = 'ground';
    held.position = {
      x: player.position.x + player.facing * 24,
      y: Math.max(0, player.position.y),
      z: player.position.z + 6,
    };
    held.velocity = { x: player.facing * 60, y: 120, z: 0 };
  }

  /**
   * Attempts to pick up a nearby bottle/chair OR unleash a held weapon attack
   * when Richard presses Punch in the Grand Showroom.
   * Returns true if the input was consumed by a Showroom weapon action.
   */
  tryHandleWeaponPunch(
    player: GameEntity,
    entities: GameEntity[],
    particles: ParticlePool,
    callbacks: GrandShowroomCallbacks
  ): boolean {
    if (!this.active) return false;

    const held = this.getHeldWeapon();
    if (held) {
      // Throw either held champagne bottle OR velvet club chair cleanly across the showroom
      const isChair = held.kind === 'chair';
      held.state = 'thrown';
      held.facing = player.facing;
      held.hitIds.clear();
      held.position = {
        x: player.position.x + player.facing * (isChair ? 46 : 40),
        y: player.position.y + (isChair ? 148 : 138),
        z: player.position.z,
      };
      held.velocity = {
        x: player.facing * (isChair ? 545 : 660),
        y: isChair ? 175 : 115,
        z: 0,
      };
      this.bus.emit('audio:cue', { cueId: 'whoosh_heavy', volume: isChair ? 0.74 : 0.6 });
      particles.emitBurst(held.position, isChair ? 8 : 6, {
        color: isChair ? '#c9884c' : '#ffe29e',
        speedMin: 35,
        speedMax: 125,
        sizeMin: 2.2,
        sizeMax: isChair ? 4.8 : 4,
        lifeMin: 0.14,
        lifeMax: 0.28,
        gravity: 130,
      });
      return true;
    }

    // Unarmed: check if Richard is standing right beside a pickupable ground Bottle or Chair
    const candidate = this.findNearestGroundWeapon(player, 74);
    if (candidate) {
      candidate.state = 'held';
      candidate.velocity = { x: 0, y: 0, z: 0 };
      candidate.spinAngle = 0;
      this.bus.emit('audio:cue', { cueId: 'ui_select', volume: 0.52 });
      callbacks.onShowroomCallout(
        candidate.kind === 'bottle' ? 'GRABBED BOTTLE!' : 'GRABBED CHAIR!',
        player.position.x,
        player.position.y + 235,
        player.position.z,
        '#f7d682'
      );
      return true;
    }

    return false;
  }

  private findNearestGroundWeapon(player: GameEntity, maxDist: number): ShowroomWeaponItem | null {
    let best: ShowroomWeaponItem | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < this.weapons.length; i++) {
      const w = this.weapons[i];
      if (w.state !== 'ground') continue;
      const dx = Math.abs(w.position.x - player.position.x);
      const dz = Math.abs(w.position.z - player.position.z);
      const dy = Math.abs(w.position.y - player.position.y);
      if (dx <= maxDist && dz <= 42 && dy <= 42) {
        const dist = dx + dz * 1.4;
        if (dist < bestScore) {
          bestScore = dist;
          best = w;
        }
      }
    }
    return best;
  }

  private spawnLooseWeapon(kind: ShowroomWeaponKind, x: number, z: number, dirX: number): void {
    // Keep ground weapon clutter tidy (cap at 5 total active weapons)
    if (this.weapons.length >= 5) return;
    this.weapons.push({
      id: `weapon_${this.nextWeaponUid++}`,
      kind,
      state: 'ground',
      position: {
        x: Math.max(110, Math.min(1140, x + dirX * 42)),
        y: 36,
        z: Math.max(524, Math.min(660, z + 10)),
      },
      velocity: {
        x: dirX * 115,
        y: 165,
        z: 18,
      },
      spinAngle: 0,
      durability: kind === 'chair' ? 2 : 1,
      facing: dirX >= 0 ? 1 : -1,
      hitIds: new Set(),
    });
  }

  private overturnTable(
    table: ShowroomTable,
    dirX: number,
    slammedEnemy: GameEntity | null,
    particles: ParticlePool,
    callbacks: GrandShowroomCallbacks
  ): void {
    table.overturned = true;
    table.tiltDirection = dirX >= 0 ? 1 : -1;
    table.shakeTimer = 0.45;

    this.bus.emit('audio:cue', { cueId: 'hit_heavy', volume: 0.78 });
    callbacks.onCameraTrauma(0.32);

    // Burst of shattered cocktail glasses, champagne foam & warm wood splinters
    particles.emitBurst({ x: table.x, y: 66, z: table.z }, 16, {
      color: '#f2f6ff',
      speedMin: 65,
      speedMax: 220,
      sizeMin: 2.2,
      sizeMax: 5.2,
      lifeMin: 0.3,
      lifeMax: 0.68,
      gravity: 480,
      spreadY: 1.15,
    });
    particles.emitBurst({ x: table.x, y: 74, z: table.z }, 10, {
      color: '#ffd984',
      speedMin: 45,
      speedMax: 155,
      sizeMin: 2.5,
      sizeMax: 5.4,
      lifeMin: 0.35,
      lifeMax: 0.72,
      gravity: 300,
    });

    if (slammedEnemy) {
      callbacks.onFurnitureSlamEnemy(slammedEnemy, 14, 0.52, table.tiltDirection * 185);
      callbacks.onShowroomCallout('TABLE CRASH! +14', table.x, 224, table.z, '#f7c865');
    } else {
      callbacks.onShowroomCallout('TABLE OVERTURNED!', table.x, 224, table.z, '#f7d894');
    }

    if (!table.spawnedLoot) {
      table.spawnedLoot = true;
      this.spawnLooseWeapon(table.hasBottle ? 'bottle' : 'chair', table.x, table.z, table.tiltDirection);
      if (table.hasLamp) {
        this.spawnLooseWeapon('chair', table.x - table.tiltDirection * 24, table.z + 12, -table.tiltDirection);
      }
    }
  }

  update(
    dt: number,
    player: GameEntity | null,
    entities: GameEntity[],
    particles: ParticlePool,
    getGroundHeightAt: (x: number, z: number) => number,
    callbacks: GrandShowroomCallbacks
  ): void {
    if (!this.active) return;
    this.elapsed += dt;

    if (this.curtainWaveFlash > 0) {
      this.curtainWaveFlash = Math.max(0, this.curtainWaveFlash - dt * 1.1);
    }
    if (this.boothWaveFlash > 0) {
      this.boothWaveFlash = Math.max(0, this.boothWaveFlash - dt * 1.1);
    }

    // 1. Update midground cocktail tables (animate overturning + check enemy slams & player attacks)
    for (let i = 0; i < this.tables.length; i++) {
      const table = this.tables[i];
      if (table.shakeTimer > 0) {
        table.shakeTimer = Math.max(0, table.shakeTimer - dt);
      }
      if (table.overturned && table.tiltProgress < 1) {
        table.tiltProgress = Math.min(1, table.tiltProgress + dt * 5.2);
      }
      if (table.overturned) continue;

      // Enemy knocked back or thrown into an upright midground table
      let crashed = false;
      for (let e = 0; e < entities.length; e++) {
        const enemy = entities[e];
        if (enemy.kind !== EntityKind.Enemy || enemy.combat.isDead) continue;
        const beingKnocked =
          (enemy.combat.hitstunTimer > 0 || enemy.combat.isKnockedDown) &&
          Math.abs(enemy.velocity.x) >= 65;
        if (!beingKnocked) continue;

        if (
          Math.abs(enemy.position.x - table.x) <= table.radiusX + 18 &&
          Math.abs(enemy.position.z - table.z) <= table.radiusZ + 18 &&
          enemy.position.y <= 44
        ) {
          this.overturnTable(table, Math.sign(enemy.velocity.x) || 1, enemy, particles, callbacks);
          crashed = true;
          break;
        }
      }
      if (crashed) continue;

      // Richard directly striking an upright table flips it into nearby foes
      if (
        player &&
        !player.combat.isDead &&
        player.combat.activeMoveId &&
        player.combat.moveElapsed >= 0.08 &&
        player.combat.moveElapsed <= 0.24 &&
        player.position.y <= 34
      ) {
        const strikeX = player.position.x + player.facing * 68;
        if (
          Math.abs(strikeX - table.x) <= table.radiusX + 14 &&
          Math.abs(player.position.z - table.z) <= table.radiusZ + 18
        ) {
          let nearbyEnemy: GameEntity | null = null;
          for (let e = 0; e < entities.length; e++) {
            const ent = entities[e];
            if (ent.kind !== EntityKind.Enemy || ent.combat.isDead) continue;
            if (Math.abs(ent.position.x - table.x) <= 120 && Math.abs(ent.position.z - table.z) <= 56) {
              nearbyEnemy = ent;
              break;
            }
          }
          this.overturnTable(table, player.facing, nearbyEnemy, particles, callbacks);
        }
      }
    }

    // 2. Background curved leather booths, DJ booth & champagne stations furniture slams
    for (let i = 0; i < this.furnitureZones.length; i++) {
      const zone = this.furnitureZones[i];
      if (zone.cooldown > 0) zone.cooldown = Math.max(0, zone.cooldown - dt);
      if (zone.shakeTimer > 0) zone.shakeTimer = Math.max(0, zone.shakeTimer - dt);
      if (zone.cooldown > 0) continue;

      for (let e = 0; e < entities.length; e++) {
        const enemy = entities[e];
        if (enemy.kind !== EntityKind.Enemy || enemy.combat.isDead) continue;
        const slammed =
          (enemy.combat.hitstunTimer > 0 || enemy.combat.isKnockedDown) &&
          Math.abs(enemy.velocity.x) >= 75;
        if (!slammed) continue;

        if (
          Math.abs(enemy.position.x - zone.x) <= zone.radiusX &&
          Math.abs(enemy.position.z - zone.z) <= zone.radiusZ
        ) {
          zone.cooldown = 1.15;
          zone.shakeTimer = 0.48;
          const bonusDmg = zone.kind === 'dj_booth' ? 14 : 12;
          const color =
            zone.kind === 'dj_booth'
              ? '#c59bff'
              : zone.kind === 'champagne_station'
                ? '#ffe08a'
                : '#ff8a9e';

          this.bus.emit('audio:cue', { cueId: 'hit_heavy', volume: 0.76 });
          callbacks.onCameraTrauma(0.32);
          callbacks.onFurnitureSlamEnemy(enemy, bonusDmg, 0.48);
          callbacks.onShowroomCallout(zone.callout, zone.x, 232, zone.z, color);

          particles.emitBurst({ x: zone.x, y: 112, z: zone.z }, 16, {
            color,
            speedMin: 60,
            speedMax: 220,
            sizeMin: 2.4,
            sizeMax: 5.5,
            lifeMin: 0.28,
            lifeMax: 0.68,
            gravity: 380,
          });

          if (zone.kind === 'champagne_station') {
            this.spawnLooseWeapon('bottle', zone.x - 36, zone.z + 18, -1);
          }
          break;
        }
      }
    }

    // 3. Update ground, held, and thrown Champagne Bottles & Velvet Chairs
    for (let i = this.weapons.length - 1; i >= 0; i--) {
      const weapon = this.weapons[i];

      if (weapon.state === 'held') {
        if (!player || player.combat.isDead || player.combat.isKnockedDown) {
          weapon.state = 'ground';
          weapon.velocity = { x: 0, y: 80, z: 0 };
        } else {
          weapon.facing = player.facing;
          weapon.position.x = player.position.x + player.facing * (weapon.kind === 'chair' ? 20 : 26);
          weapon.position.y = player.position.y + (weapon.kind === 'chair' ? 168 : 114);
          weapon.position.z = player.position.z + 2;
        }
        continue;
      }

      if (weapon.state === 'ground') {
        const groundY = getGroundHeightAt(weapon.position.x, weapon.position.z);
        if (weapon.position.y > groundY || weapon.velocity.y !== 0) {
          weapon.position.x = Math.max(84, Math.min(1210, weapon.position.x + weapon.velocity.x * dt));
          weapon.position.z = Math.max(518, Math.min(666, weapon.position.z + weapon.velocity.z * dt));
          weapon.position.y += weapon.velocity.y * dt;
          weapon.velocity.y -= 920 * dt;
          weapon.spinAngle += dt * 7;
          if (weapon.position.y <= groundY) {
            weapon.position.y = groundY;
            weapon.velocity.x *= 0.35;
            weapon.velocity.z = 0;
            weapon.velocity.y = Math.abs(weapon.velocity.y) > 130 ? -weapon.velocity.y * 0.28 : 0;
          }
        } else {
          weapon.velocity.x *= Math.exp(-9 * dt);
        }
        continue;
      }

      // Thrown champagne bottle or velvet club chair projectile
      const isChair = weapon.kind === 'chair';
      weapon.position.x += weapon.velocity.x * dt;
      weapon.position.y += weapon.velocity.y * dt;
      weapon.velocity.y -= (isChair ? 580 : 520) * dt;
      weapon.spinAngle += weapon.facing * (isChair ? 9.5 : 16) * dt;

      let shattered = false;

      // Enemy collision check
      for (let e = 0; e < entities.length; e++) {
        const enemy = entities[e];
        if (enemy.kind !== EntityKind.Enemy || enemy.combat.isDead) continue;
        if (weapon.hitIds.has(enemy.id)) continue;

        const dx = Math.abs(enemy.position.x - weapon.position.x);
        const dz = Math.abs(enemy.position.z - weapon.position.z);
        const dy = weapon.position.y - enemy.position.y;
        const hitRadiusX = isChair ? 66 : 52;
        const hitRadiusZ = isChair ? 48 : 42;
        if (dx <= hitRadiusX && dz <= hitRadiusZ && dy >= -10 && dy <= enemy.dimensions.height + 26) {
          weapon.hitIds.add(enemy.id);
          shattered = true;
          this.bus.emit('audio:cue', { cueId: 'hit_heavy', volume: isChair ? 0.88 : 0.82 });
          callbacks.onCameraTrauma(isChair ? 0.38 : 0.3);
          callbacks.onWeaponHitEnemy(
            enemy,
            isChair ? 30 : 24,
            weapon.facing * (isChair ? 420 : 320),
            isChair,
            isChair ? 'CHAIR THROW! +30' : 'BOTTLE SMASH! +24',
            isChair ? '#f7c865' : '#ffe08a'
          );
          break;
        }
      }

      // Check thrown bottle/chair smashing upright tables too
      if (!shattered) {
        for (let t = 0; t < this.tables.length; t++) {
          const table = this.tables[t];
          if (
            !table.overturned &&
            Math.abs(table.x - weapon.position.x) <= table.radiusX + (isChair ? 14 : 0) &&
            Math.abs(table.z - weapon.position.z) <= table.radiusZ + 14 &&
            weapon.position.y <= (isChair ? 120 : 95)
          ) {
            this.overturnTable(table, weapon.facing, null, particles, callbacks);
            shattered = true;
            break;
          }
        }
      }

      const floorY = getGroundHeightAt(weapon.position.x, weapon.position.z);
      if (
        shattered ||
        weapon.position.y <= floorY + (isChair ? 18 : 6) ||
        weapon.position.x < 40 ||
        weapon.position.x > 1255
      ) {
        this.bus.emit('audio:cue', { cueId: isChair ? 'hit_heavy' : 'hit_light', volume: 0.7 });
        particles.emitBurst(weapon.position, isChair ? 18 : 16, {
          color: isChair ? '#5a2d1b' : '#e8f5ff',
          speedMin: 70,
          speedMax: 245,
          sizeMin: isChair ? 3 : 2,
          sizeMax: isChair ? 6.8 : 4.8,
          lifeMin: 0.24,
          lifeMax: 0.56,
          gravity: 480,
        });
        particles.emitBurst(weapon.position, isChair ? 12 : 10, {
          color: isChair ? '#782238' : '#ffd97a',
          speedMin: 45,
          speedMax: 175,
          sizeMin: 2.6,
          sizeMax: 6,
          lifeMin: 0.25,
          lifeMax: 0.56,
          gravity: 300,
        });
        this.weapons.splice(i, 1);
      }
    }
  }

  getRenderView(player: GameEntity | null): ShowroomRenderView {
    const held = this.getHeldWeapon();
    let nearbyPickupPrompt: ShowroomRenderView['nearbyPickupPrompt'] = null;
    if (this.active && player && !player.combat.isDead && !held) {
      const nearby = this.findNearestGroundWeapon(player, 78);
      if (nearby) {
        nearbyPickupPrompt = {
          text: nearby.kind === 'bottle' ? 'BOTTLE · THROW' : 'CHAIR · THROW',
          x: nearby.position.x,
          y: nearby.position.y + (nearby.kind === 'chair' ? 96 : 52),
          z: nearby.position.z,
        };
      }
    }

    return {
      active: this.active,
      elapsed: this.elapsed,
      curtainWaveFlash: this.curtainWaveFlash,
      boothWaveFlash: this.boothWaveFlash,
      tables: this.tables,
      weapons: this.weapons,
      furnitureZones: this.furnitureZones,
      heldWeaponKind: held ? held.kind : null,
      heldWeaponDurability: held ? held.durability : 0,
      nearbyPickupPrompt,
    };
  }
}
