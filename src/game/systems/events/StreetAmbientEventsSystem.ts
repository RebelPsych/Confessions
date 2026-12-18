import { GAME_CONFIG } from '../../core/constants';

export interface StreetRatView {
  active: boolean;
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  frameIndex: number;
  scale: number;
  alpha: number;
}

export interface BlowingTrashView {
  active: boolean;
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  frameIndex: number;
  rotationRad: number;
  scale: number;
  alpha: number;
}

export interface StreetAmbientEventsRenderView {
  active: boolean;
  rats: readonly StreetRatView[];
  trashItems: readonly BlowingTrashView[];
}

interface RatSlot extends StreetRatView {
  vx: number;
  vz: number;
  animTimer: number;
  fps: number;
  hopPhase: number;
  minX: number;
  maxX: number;
}

interface TrashSlot extends BlowingTrashView {
  vx: number;
  vz: number;
  baseY: number;
  gustPhase: number;
  gustFreq: number;
  liftAmp: number;
  animTimer: number;
  fps: number;
  minX: number;
  maxX: number;
}

/**
 * Coordinates sparse Neo-Noir ambient street life events strictly across outdoor street/alley stages
 * (`confessions_alley` and the Velvet Lounge exterior `velvet_lounge_street`):
 * - Triggers at most ONCE per screen area, roughly every 2 to 3 screens (and never repeats in the same area).
 * - Each triggered area spawns either a single scurrying street rat OR a single gust of blowing trash.
 */
export class StreetAmbientEventsSystem {
  private active = false;
  private visitedAreas = new Set<number>();
  private areasSinceLastTrigger = 0;
  private targetAreaGap = 2;
  private pendingEvent: {
    kind: 'rat' | 'trash';
    delay: number;
    areaIndex: number;
  } | null = null;
  private rats: RatSlot[] = [];
  private trashItems: TrashSlot[] = [];

  private static readonly MAX_RATS = 1;
  private static readonly MAX_TRASH = 1;
  private static readonly RAT_FRAMES = 8;
  private static readonly TRASH_FRAMES = 10;

  constructor() {
    for (let i = 0; i < StreetAmbientEventsSystem.MAX_RATS; i++) {
      this.rats.push({
        active: false,
        x: 0,
        y: 0,
        z: 620,
        facing: 1,
        frameIndex: 0,
        scale: 1,
        alpha: 1,
        vx: 0,
        vz: 0,
        animTimer: 0,
        fps: 14,
        hopPhase: 0,
        minX: 0,
        maxX: 1280,
      });
    }
    for (let i = 0; i < StreetAmbientEventsSystem.MAX_TRASH; i++) {
      this.trashItems.push({
        active: false,
        x: 0,
        y: 0,
        z: 620,
        facing: 1,
        frameIndex: 0,
        rotationRad: 0,
        scale: 1,
        alpha: 1,
        vx: 0,
        vz: 0,
        baseY: 0,
        gustPhase: 0,
        gustFreq: 2.2,
        liftAmp: 16,
        animTimer: 0,
        fps: 9.5,
        minX: 0,
        maxX: 1280,
      });
    }
  }

  reset(isOutdoorStreet: boolean): void {
    this.active = isOutdoorStreet;
    this.visitedAreas.clear();
    // Start with a randomized 1..2 screen lead-in so ambient events space out every 2-3 screens
    this.areasSinceLastTrigger = Math.random() < 0.5 ? 1 : 0;
    this.targetAreaGap = Math.random() < 0.5 ? 2 : 3;
    this.pendingEvent = null;
    for (let i = 0; i < this.rats.length; i++) {
      this.rats[i].active = false;
    }
    for (let i = 0; i < this.trashItems.length; i++) {
      this.trashItems[i].active = false;
    }
  }

  isActive(): boolean {
    return this.active;
  }

  update(
    dt: number,
    cameraX: number,
    worldWidth: number,
    getFloorBoundsAt: (x: number) => { zMin: number; zMax: number }
  ): void {
    if (!this.active) return;

    const viewW = GAME_CONFIG.LOGICAL_WIDTH;
    const areaIndex = Math.max(0, Math.floor((cameraX + viewW * 0.5) / viewW));

    // Evaluate each street screen area at most once — never repeat in the same area
    if (!this.visitedAreas.has(areaIndex)) {
      this.visitedAreas.add(areaIndex);

      const isSingleScreenEntrance = worldWidth <= viewW + 40;
      if (isSingleScreenEntrance) {
        // Velvet Lounge street entrance: optional single ambient moment (~55% chance)
        if (Math.random() < 0.55) {
          this.pendingEvent = {
            kind: Math.random() < 0.45 ? 'rat' : 'trash',
            delay: 2.0 + Math.random() * 2.6,
            areaIndex,
          };
        }
      } else {
        this.areasSinceLastTrigger += 1;
        if (this.areasSinceLastTrigger >= this.targetAreaGap) {
          this.areasSinceLastTrigger = 0;
          this.targetAreaGap = Math.random() < 0.5 ? 2 : 3;
          // ~80% chance on an eligible area so it stays organic and never mechanical
          if (Math.random() < 0.8) {
            this.pendingEvent = {
              kind: Math.random() < 0.5 ? 'rat' : 'trash',
              delay: 1.4 + Math.random() * 2.4,
              areaIndex,
            };
          }
        }
      }
    }

    // Fire the single scheduled ambient animation once its natural delay elapses
    if (this.pendingEvent) {
      this.pendingEvent.delay -= dt;
      if (this.pendingEvent.delay <= 0) {
        const hasActiveAnimation =
          this.rats.some((r) => r.active) || this.trashItems.some((tr) => tr.active);
        if (!hasActiveAnimation) {
          if (this.pendingEvent.kind === 'rat') {
            this.trySpawnRat(cameraX, viewW, worldWidth, getFloorBoundsAt);
          } else {
            this.trySpawnTrash(cameraX, viewW, worldWidth, getFloorBoundsAt);
          }
        }
        this.pendingEvent = null;
      }
    }

    // 3. Advance active rats
    for (let i = 0; i < this.rats.length; i++) {
      const r = this.rats[i];
      if (!r.active) continue;

      r.x += r.vx * dt;
      r.z += r.vz * dt;
      r.hopPhase += dt * 16;
      // Subtle quick bounding scurry lift
      r.y = Math.max(0, Math.sin(r.hopPhase) * 3.5);

      r.animTimer += dt * r.fps;
      r.frameIndex = Math.floor(r.animTimer) % StreetAmbientEventsSystem.RAT_FRAMES;

      const bounds = getFloorBoundsAt(Math.max(0, Math.min(worldWidth, r.x)));
      r.z = Math.max(bounds.zMin + 6, Math.min(bounds.zMax - 4, r.z));

      // Fade cleanly near edges of travel span
      const distLeft = r.x - r.minX;
      const distRight = r.maxX - r.x;
      const edgeFade = Math.min(1, Math.min(distLeft, distRight) / 68);
      r.alpha = Math.max(0, Math.min(1, edgeFade));

      if ((r.facing > 0 && r.x >= r.maxX) || (r.facing < 0 && r.x <= r.minX)) {
        r.active = false;
      }
    }

    // 4. Advance active blowing trash gusts
    for (let i = 0; i < this.trashItems.length; i++) {
      const tr = this.trashItems[i];
      if (!tr.active) continue;

      tr.gustPhase += dt * tr.gustFreq;
      const gustBoost = 1 + Math.sin(tr.gustPhase * 0.85) * 0.28;
      tr.x += tr.vx * gustBoost * dt;
      tr.z += (tr.vz + Math.sin(tr.gustPhase * 1.1) * 14) * dt;
      // Bag lifts gently on wind gusts and skims back along the wet pavement
      tr.y = Math.max(0, tr.baseY + Math.sin(tr.gustPhase) * tr.liftAmp);
      tr.rotationRad = Math.sin(tr.gustPhase * 0.9) * 0.14 * tr.facing;

      tr.animTimer += dt * tr.fps;
      tr.frameIndex = Math.floor(tr.animTimer) % StreetAmbientEventsSystem.TRASH_FRAMES;

      const bounds = getFloorBoundsAt(Math.max(0, Math.min(worldWidth, tr.x)));
      tr.z = Math.max(bounds.zMin + 4, Math.min(bounds.zMax + 14, tr.z));

      const distLeft = tr.x - tr.minX;
      const distRight = tr.maxX - tr.x;
      const edgeFade = Math.min(1, Math.min(distLeft, distRight) / 96);
      tr.alpha = Math.max(0, Math.min(0.95, edgeFade));

      if ((tr.facing > 0 && tr.x >= tr.maxX) || (tr.facing < 0 && tr.x <= tr.minX)) {
        tr.active = false;
      }
    }
  }

  private trySpawnRat(
    cameraX: number,
    viewW: number,
    worldWidth: number,
    getFloorBoundsAt: (x: number) => { zMin: number; zMax: number }
  ): void {
    const slot = this.rats.find((r) => !r.active);
    if (!slot) return;

    const goingRight = Math.random() < 0.55;
    const facing: 1 | -1 = goingRight ? 1 : -1;
    const startX = goingRight ? cameraX - 74 : cameraX + viewW + 74;
    const minX = cameraX - 110;
    const maxX = cameraX + viewW + 110;
    const sampleX = Math.max(0, Math.min(worldWidth, cameraX + viewW * (goingRight ? 0.25 : 0.75)));
    const bounds = getFloorBoundsAt(sampleX);
    const zSpan = Math.max(18, bounds.zMax - bounds.zMin - 16);
    const startZ = bounds.zMin + 10 + Math.random() * zSpan;
    const speed = 330 + Math.random() * 115;

    slot.active = true;
    slot.x = startX;
    slot.y = 0;
    slot.z = startZ;
    slot.facing = facing;
    slot.vx = facing * speed;
    slot.vz = (Math.random() - 0.5) * 32;
    slot.animTimer = Math.random() * StreetAmbientEventsSystem.RAT_FRAMES;
    slot.frameIndex = Math.floor(slot.animTimer);
    slot.fps = 14 + Math.random() * 3;
    slot.hopPhase = Math.random() * Math.PI * 2;
    slot.scale = 0.88 + Math.random() * 0.24;
    slot.alpha = 0;
    slot.minX = minX;
    slot.maxX = maxX;
  }

  private trySpawnTrash(
    cameraX: number,
    viewW: number,
    worldWidth: number,
    getFloorBoundsAt: (x: number) => { zMin: number; zMax: number }
  ): void {
    const slot = this.trashItems.find((t) => !t.active);
    if (!slot) return;

    // Midnight street wind mostly sweeps left-to-right with occasional crosswind reversals
    const goingRight = Math.random() < 0.68;
    const facing: 1 | -1 = goingRight ? 1 : -1;
    const startX = goingRight ? cameraX - 96 : cameraX + viewW + 96;
    const minX = cameraX - 135;
    const maxX = cameraX + viewW + 135;
    const sampleX = Math.max(0, Math.min(worldWidth, cameraX + viewW * 0.5));
    const bounds = getFloorBoundsAt(sampleX);
    const zSpan = Math.max(24, bounds.zMax - bounds.zMin);
    const startZ = bounds.zMin + 8 + Math.random() * zSpan;
    const speed = 155 + Math.random() * 95;

    slot.active = true;
    slot.x = startX;
    slot.baseY = 6 + Math.random() * 20;
    slot.y = slot.baseY;
    slot.z = startZ;
    slot.facing = facing;
    slot.vx = facing * speed;
    slot.vz = (Math.random() - 0.5) * 20;
    slot.gustPhase = Math.random() * Math.PI * 2;
    slot.gustFreq = 1.9 + Math.random() * 1.1;
    slot.liftAmp = 10 + Math.random() * 18;
    slot.animTimer = Math.random() * StreetAmbientEventsSystem.TRASH_FRAMES;
    slot.frameIndex = Math.floor(slot.animTimer);
    slot.fps = 8.5 + Math.random() * 2.5;
    slot.rotationRad = 0;
    slot.scale = 0.85 + Math.random() * 0.3;
    slot.alpha = 0;
    slot.minX = minX;
    slot.maxX = maxX;
  }

  getRenderView(): StreetAmbientEventsRenderView {
    return {
      active: this.active,
      rats: this.rats,
      trashItems: this.trashItems,
    };
  }
}
