import { AssetRegistry } from '../../core/AssetRegistry';
import { GAME_CONFIG } from '../../core/constants';
import { GameEntity } from '../../core/Entity';
import { EntityKind } from '../../core/types';
import { AnimationSystem } from '../animation/AnimationSystem';
import { ActiveHitboxView } from '../combat/CombatTypes';
import { RaccoonRenderView } from '../events/RaccoonSequence';
import { BasketballRenderView } from '../events/BasketballSystem';
import { VelvetRoomRenderView } from '../events/VelvetRoomProps';
import {
  ShowroomRenderView,
  ShowroomTable,
  ShowroomWeaponItem,
} from '../events/GrandShowroomSystem';
import {
  BackgroundPanelDefinition,
  LevelDefinition,
  ParallaxLayerDefinition,
  StagePortalDefinition,
} from '../levels/LevelTypes';
import { STAGE_ASSET_IDS } from '../../characters/stageAssets';
import { Camera25D } from './Camera25D';
import { ParticlePool } from './ParticlePool';

export interface SmokeEmberRenderView {
  active: boolean;
  x: number;
  y: number;
  z: number;
  intensity: number;
  isLighting: boolean;
}

export interface OpeningTitleRenderView {
  active: boolean;
  elapsed: number;
  neonPower: number;
  bgReveal: number;
  rainIntensity: number;
}

export interface WallLeanRenderView {
  active: boolean;
  mode: 'smoke_loop' | 'flick_standup';
  assetId: string;
  position: { x: number; y: number; z: number };
  scale: number;
  frameA: number;
  frameB: number;
  blend: number;
  emberAtMouth: boolean;
  emberProgress: number;
  emberIntensity: number;
  exhaleProgress: number;
  flickProgress: number;
  loopTime: number;
}

export interface RenderFrameContext {
  level: LevelDefinition;
  camera: Camera25D;
  entities: GameEntity[];
  activeHitboxes: readonly ActiveHitboxView[];
  particles: ParticlePool;
  raccoon: RaccoonRenderView;
  basketball: BasketballRenderView;
  velvetRoom: VelvetRoomRenderView;
  showroom: ShowroomRenderView;
  getGroundHeightAt: (x: number, z: number) => number;
  smokeEmber: SmokeEmberRenderView;
  wallLean: WallLeanRenderView;
  openingTitle: OpeningTitleRenderView;
  perspective2DBlend: number;
  portalFadeAlpha: number;
  velvetLoungeDoorsOpen: number;
  allEncountersCleared: boolean;
  showStageGuides: boolean;
  isTitleBackdrop: boolean;
}

/**
 * 16:9 High-DPI Canvas 2D Rendering Pipeline.
 *
 * Designed for illustrated 2D character artwork and multi-plane parallax
 * environments via AssetRegistry. When artwork is not yet attached (foundation
 * mode), renders a clean architectural 2.5D drafting stage without placeholder
 * character figures or fabricated scenery.
 */
export class RenderPipeline {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private assets: AssetRegistry;
  private animation: AnimationSystem;
  private dpr = 1;
  private isMobilePerfMode = false;
  private sortedEntities: GameEntity[] = [];
  private vignetteCanvas: HTMLCanvasElement | null = null;

  constructor(assets: AssetRegistry, animation: AnimationSystem) {
    this.assets = assets;
    this.animation = animation;
  }

  attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.resize();
  }

  detachCanvas(): void {
    this.canvas = null;
    this.ctx = null;
  }

  resize(): void {
    if (!this.canvas || !this.ctx) return;
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const isTouchOrCompact =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth <= 1024);

    this.isMobilePerfMode = isTouchOrCompact;

    if (isTouchOrCompact) {
      // Lock mobile backing store to native 1280x720 (4x faster than 2560x1440 with 1:1 panel clarity)
      this.dpr = 1;
    } else {
      const rect = this.canvas.getBoundingClientRect();
      const physicalScale =
        rect.width > 0 ? (rect.width * rawDpr) / GAME_CONFIG.LOGICAL_WIDTH : rawDpr;
      this.dpr = Math.max(1, Math.min(rawDpr, 1.5, physicalScale));
    }

    const targetW = Math.round(GAME_CONFIG.LOGICAL_WIDTH * this.dpr);
    const targetH = Math.round(GAME_CONFIG.LOGICAL_HEIGHT * this.dpr);

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'low';
  }

  render(frame: RenderFrameContext): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const W = GAME_CONFIG.LOGICAL_WIDTH;
    const H = GAME_CONFIG.LOGICAL_HEIGHT;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';

    // 0. Cinematic Opening Title Screen path:
    //    Dark rainy night -> flickering pink Confessions sign -> background fade-in ->
    //    Richard leaning against the brick wall by the LIVE MUSIC poster smoking in the rain.
    if (frame.isTitleBackdrop && frame.openingTitle.active) {
      this.drawOpeningTitleScene(ctx, frame, W, H);
      if (!this.isMobilePerfMode) {
        this.drawVignette(ctx, W, H);
      }
      return;
    }

    // 1. Illustrated sequential side-scrolling stage panels (Confessions -> Back Alley -> Court)
    const hasIllustratedStage = this.drawBackgroundPanels(
      ctx,
      frame.level.backgroundPanels ?? [],
      frame.camera,
      W,
      H
    );

    // 2. Fallback atmospheric backdrop ONLY when illustrated panels haven't loaded yet
    if (!hasIllustratedStage) {
      this.drawBackdrop(ctx, W, H);
    }

    // 2a. Confessions Alley -> Velvet Lounge exterior double doors swinging open after clearing encounters
    if (
      !frame.isTitleBackdrop &&
      frame.level.id === 'confessions_alley' &&
      frame.velvetLoungeDoorsOpen > 0.005
    ) {
      this.drawVelvetLoungeExteriorDoors(ctx, frame.camera, frame.velvetLoungeDoorsOpen);
    }

    // 2b. Velvet Room Grand Entrance: open archway next-layered-screen slot & theatrical showroom atmosphere
    if (!frame.isTitleBackdrop && frame.velvetRoom.active) {
      this.drawVelvetArchwayLayer(ctx, frame);
      this.drawVelvetRoomInteractiveOverlays(ctx, frame.velvetRoom, frame.camera);
    }

    // 2c. Velvet Room Grand Showroom: empty elevated performance stage (no dancers), 3 brass poles,
    //     heavy red velvet curtains, sweeping purple/blue/crimson spotlights & live club ambience
    if (!frame.isTitleBackdrop && frame.level.grandShowroomStage) {
      this.drawShowroomStageBackdrop(ctx, frame.showroom, frame.camera);
    }

    // 3. Optional parallax layers
    const parallaxLayers = frame.level.parallaxLayers;
    if (parallaxLayers.length > 0) {
      const sortedLayers =
        parallaxLayers.length === 1
          ? parallaxLayers
          : [...parallaxLayers].sort((a, b) => a.zOrder - b.zOrder);
      for (let i = 0; i < sortedLayers.length; i++) {
        this.drawParallaxLayer(ctx, sortedLayers[i], frame.camera, W, frame.level.floorZMin);
      }
    }

    // 4. 2.5D floor plane (only draw drafting floor surface when no illustrated panels are active)
    if (!hasIllustratedStage) {
      this.drawFloorPlane(ctx, frame.level, frame.camera, W, H, frame.showStageGuides);
    } else if (frame.showStageGuides) {
      this.drawFloorGuideRails(ctx, frame.level, frame.camera, W);
    }

    // 5. Depth-sorted entities, scripted raccoon & basketball court props (hidden on Title backdrop)
    if (!frame.isTitleBackdrop) {
      // Diegetic portal markers (e.g. open Velvet Lounge doors, torn fence break into Court)
      const portals = frame.level.portals;
      if (portals && portals.length > 0) {
        this.drawPortals(
          ctx,
          portals,
          frame.camera,
          frame.camera.isLocked(),
          frame.allEncountersCleared
        );
      }

      // Diegetic hoop-lane alignment guide on court floor when carrying the intact basketball
      if (frame.basketball.active) {
        this.drawBasketballCourtFloorCue(ctx, frame.basketball, frame.camera);
      }

      // Reuse pre-allocated sort buffer to avoid per-frame GC allocations
      const sortedEntities = this.sortedEntities;
      sortedEntities.length = frame.entities.length;
      for (let i = 0; i < frame.entities.length; i++) {
        sortedEntities[i] = frame.entities[i];
      }
      if (sortedEntities.length > 1) {
        sortedEntities.sort((a, b) => a.position.z - b.position.z);
      }

      for (let i = 0; i < sortedEntities.length; i++) {
        const ent = sortedEntities[i];
        const groundY = frame.getGroundHeightAt(ent.position.x, ent.position.z);
        this.drawEntityShadow(ctx, ent, frame.camera, groundY);
      }
      if (frame.raccoon.visible && frame.raccoon.clipBottomScreenY === null) {
        this.drawRaccoonShadow(ctx, frame.raccoon, frame.camera);
      }
      if (frame.basketball.active && frame.basketball.state !== 'punctured') {
        this.drawBasketballShadow(ctx, frame.basketball, frame.camera);
      }

      let raccoonDrawn = !frame.raccoon.visible;
      let ballDrawn =
        !frame.basketball.active ||
        frame.basketball.state === 'shot' ||
        frame.basketball.state === 'thrown';

      // Build Z-sorted list of Showroom midground tables & ground weapons when inside Grand Showroom
      const sortedShowroomProps: Array<
        | { kind: 'table'; z: number; table: ShowroomTable }
        | { kind: 'weapon'; z: number; weapon: ShowroomWeaponItem }
      > = [];
      if (frame.showroom.active) {
        for (let i = 0; i < frame.showroom.tables.length; i++) {
          const tbl = frame.showroom.tables[i];
          sortedShowroomProps.push({ kind: 'table', z: tbl.z, table: tbl });
        }
        for (let i = 0; i < frame.showroom.weapons.length; i++) {
          const w = frame.showroom.weapons[i];
          if (w.state === 'ground') {
            sortedShowroomProps.push({ kind: 'weapon', z: w.position.z, weapon: w });
          }
        }
        sortedShowroomProps.sort((a, b) => a.z - b.z);
      }
      let nextShowroomPropIdx = 0;

      for (let i = 0; i < sortedEntities.length; i++) {
        const entity = sortedEntities[i];
        while (
          nextShowroomPropIdx < sortedShowroomProps.length &&
          sortedShowroomProps[nextShowroomPropIdx].z <= entity.position.z
        ) {
          const item = sortedShowroomProps[nextShowroomPropIdx++];
          if (item.kind === 'table') {
            this.drawShowroomMidgroundTable(ctx, item.table, frame.camera, frame.showroom.elapsed);
          } else {
            this.drawShowroomWeapon(ctx, item.weapon, frame.camera, frame.showroom.elapsed);
          }
        }
        if (!raccoonDrawn && frame.raccoon.position.z <= entity.position.z) {
          this.drawRaccoon(ctx, frame.raccoon, frame.camera);
          raccoonDrawn = true;
        }
        if (!ballDrawn && frame.basketball.position.z <= entity.position.z) {
          this.drawBasketball(ctx, frame.basketball, frame.camera);
          ballDrawn = true;
        }
        if (entity.kind === EntityKind.Player && frame.wallLean.active) {
          this.drawWallLeaningRichard(ctx, frame.wallLean, frame.camera, 1);
        } else {
          this.drawEntity(ctx, entity, frame.camera, frame.showStageGuides);
        }
        if (
          entity.kind === EntityKind.Player &&
          frame.showroom.active &&
          frame.showroom.heldWeaponKind
        ) {
          for (let w = 0; w < frame.showroom.weapons.length; w++) {
            const held = frame.showroom.weapons[w];
            if (held.state === 'held') {
              this.drawShowroomWeapon(ctx, held, frame.camera, frame.showroom.elapsed);
              break;
            }
          }
        }
      }
      while (nextShowroomPropIdx < sortedShowroomProps.length) {
        const item = sortedShowroomProps[nextShowroomPropIdx++];
        if (item.kind === 'table') {
          this.drawShowroomMidgroundTable(ctx, item.table, frame.camera, frame.showroom.elapsed);
        } else {
          this.drawShowroomWeapon(ctx, item.weapon, frame.camera, frame.showroom.elapsed);
        }
      }
      if (!raccoonDrawn) {
        this.drawRaccoon(ctx, frame.raccoon, frame.camera);
      }
      if (!ballDrawn) {
        this.drawBasketball(ctx, frame.basketball, frame.camera);
      }

      // Draw airborne thrown Showroom bottles & pickup prompts cleanly over actors
      if (frame.showroom.active) {
        for (let w = 0; w < frame.showroom.weapons.length; w++) {
          const item = frame.showroom.weapons[w];
          if (item.state === 'thrown') {
            this.drawShowroomWeapon(ctx, item, frame.camera, frame.showroom.elapsed);
          }
        }
        if (frame.showroom.nearbyPickupPrompt) {
          this.drawShowroomPickupPrompt(ctx, frame.showroom.nearbyPickupPrompt, frame.camera, frame.showroom.elapsed);
        }
      }

      // Draw airborne basketball shots & dotted aim preview cleanly over actors
      if (frame.basketball.active) {
        this.drawBasketballAimPreview(ctx, frame.basketball, frame.camera);
        if (frame.basketball.state === 'shot' || frame.basketball.state === 'thrown') {
          this.drawBasketball(ctx, frame.basketball, frame.camera);
        }
        this.drawHoopSwishOverlay(ctx, frame.basketball, frame.camera);
      }

      // 6. Pooled particles, cigarette ember/lighter glow & comic floating callouts
      if (frame.smokeEmber.active) {
        this.drawSmokeEmberGlow(ctx, frame.smokeEmber, frame.camera);
      }
      this.drawParticles(ctx, frame.particles, frame.camera);

      // 6b. Foreground crimson velvet ropes & polished brass stanchions (Grand Entrance)
      if (frame.level.foregroundVelvetRopes) {
        this.drawForegroundVelvetRopes(ctx, frame.camera, frame.velvetRoom.elapsed);
      }

      // 6c. Foreground cocktail tables, chairs, champagne buckets & velvet booth edge (Grand Showroom)
      if (frame.level.foregroundShowroomTables) {
        this.drawForegroundShowroomTables(ctx, frame.camera, frame.showroom.elapsed);
      }

      this.drawFloatingCallouts(ctx, frame.basketball, frame.camera);

      // 7. Active combat hitboxes & camera bounds guides (when stage guides enabled)
      if (frame.showStageGuides) {
        this.drawStageGuidesOverlay(ctx, frame, W, H);
      }
    }

    // 8. Subtle cached editorial vignette framing (skipped on mobile to avoid full-screen alpha overdraw)
    if (!this.isMobilePerfMode) {
      this.drawVignette(ctx, W, H);
    }

    // 8b. Signature 2.5D -> 2D scene subtle cinematic letterbox framing (Velvet Lounge)
    if (!frame.isTitleBackdrop && frame.perspective2DBlend > 0.02) {
      this.drawPerspective2DFrame(ctx, W, H, frame.perspective2DBlend);
    }

    // 9. Smooth portal transition curtain when entering/exiting the Basketball Court mini-game
    if (frame.portalFadeAlpha > 0.005) {
      ctx.save();
      ctx.fillStyle = `rgba(9, 8, 14, ${Math.min(1, frame.portalFadeAlpha)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  private drawBackgroundPanels(
    ctx: CanvasRenderingContext2D,
    panels: BackgroundPanelDefinition[],
    camera: Camera25D,
    W: number,
    H: number
  ): boolean {
    if (panels.length === 0) return false;

    const offset = camera.getRenderOffset();
    let drewAny = false;

    for (let i = 0; i < panels.length; i++) {
      const panel = panels[i];
      const panelY = panel.worldY ?? 0;
      const panelH = panel.height ?? H;
      const screenX = panel.worldX - offset.x;
      const screenY = panelY - offset.y;
      if (screenX + panel.width < -2 || screenX > W + 2) continue;
      if (screenY + panelH < -2 || screenY > H + 2) continue;

      const asset = this.assets.getImage(panel.assetId);
      if (!asset) continue;

      // Slight +1px bleed prevents hairline subpixel gaps between adjacent scrolling panels
      ctx.drawImage(
        asset.image,
        Math.floor(screenX),
        Math.round(screenY),
        Math.ceil(panel.width) + 1,
        Math.ceil(panelH) + 1
      );
      drewAny = true;
    }

    // Blend subtle vertical architectural shadow across panel seams when configured
    for (let i = 0; i < panels.length; i++) {
      const panel = panels[i];
      if (!panel.seamFeatherPx || panel.worldX <= 0) continue;
      const seamX = panel.worldX - offset.x;
      const half = panel.seamFeatherPx;
      if (seamX + half < 0 || seamX - half > W) continue;

      const grad = ctx.createLinearGradient(seamX - half, 0, seamX + half, 0);
      grad.addColorStop(0, 'rgba(9, 8, 16, 0)');
      grad.addColorStop(0.5, 'rgba(9, 8, 16, 0.55)');
      grad.addColorStop(1, 'rgba(9, 8, 16, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(seamX - half, 0, half * 2, H);
    }

    return drewAny;
  }

  private drawVelvetLoungeExteriorDoors(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    openProgress: number
  ): void {
    const offset = camera.getRenderOffset();
    const W = GAME_CONFIG.LOGICAL_WIDTH;

    // Exact inner double-door frame on panel_master_5 (worldX: 6400..7680, worldY: -260..720)
    const doorLeft = 6900 - offset.x;
    const doorRight = 7138 - offset.x;
    const doorW = doorRight - doorLeft;
    const doorMid = doorLeft + doorW * 0.5;
    const doorTop = 258 - offset.y;
    const doorBottom = 578 - offset.y;
    const doorH = doorBottom - doorTop;

    if (doorRight < -120 || doorLeft > W + 120) return;

    const t = 1 - Math.pow(1 - Math.max(0, Math.min(1, openProgress)), 3);
    const pulse = (Math.sin(performance.now() * 0.0045) + 1) * 0.5;

    ctx.save();

    // 1. Clipped open doorway interior (revealing the Grand Entrance foyer behind the double doors)
    ctx.save();
    ctx.beginPath();
    ctx.rect(doorLeft, doorTop, doorW, doorH);
    ctx.clip();

    // Deep burgundy-noir foyer cavity
    const cavityGrad = ctx.createLinearGradient(doorMid, doorTop, doorMid, doorBottom);
    cavityGrad.addColorStop(0, '#2a0812');
    cavityGrad.addColorStop(0.55, '#461020');
    cavityGrad.addColorStop(1, '#18070d');
    ctx.fillStyle = cavityGrad;
    ctx.fillRect(doorLeft, doorTop, doorW, doorH);

    // Subtle recessed glimpse of the Grand Entrance interior backdrop
    const foyerAsset = this.assets.getImage(STAGE_ASSET_IDS.velvetGrandEntrance);
    if (foyerAsset) {
      ctx.save();
      ctx.globalAlpha = 0.72 * t;
      const img = foyerAsset.image;
      const sx = img.width * 0.24;
      const sy = img.height * 0.06;
      const sw = img.width * 0.52;
      const sh = img.height * 0.88;
      ctx.drawImage(img, sx, sy, sw, sh, doorLeft - 14, doorTop - 6, doorW + 28, doorH + 12);
      ctx.restore();
    }

    // Warm chandelier gold + crimson glow radiating from inside the Velvet Room
    const chandelierGlow = ctx.createRadialGradient(
      doorMid,
      doorTop + doorH * 0.26,
      10,
      doorMid,
      doorTop + doorH * 0.45,
      doorH * 0.75
    );
    chandelierGlow.addColorStop(0, `rgba(255, 224, 152, ${(0.52 + pulse * 0.08) * t})`);
    chandelierGlow.addColorStop(0.45, `rgba(226, 134, 68, ${0.26 * t})`);
    chandelierGlow.addColorStop(0.8, `rgba(154, 18, 52, ${0.18 * t})`);
    chandelierGlow.addColorStop(1, 'rgba(18, 6, 12, 0.35)');
    ctx.fillStyle = chandelierGlow;
    ctx.fillRect(doorLeft, doorTop, doorW, doorH);

    // Subtle recessed architectural jamb shadow around top & sides of the open frame
    const lintelShadow = ctx.createLinearGradient(0, doorTop, 0, doorTop + 36);
    lintelShadow.addColorStop(0, 'rgba(8, 4, 10, 0.78)');
    lintelShadow.addColorStop(1, 'rgba(8, 4, 10, 0)');
    ctx.fillStyle = lintelShadow;
    ctx.fillRect(doorLeft, doorTop, doorW, 36);

    // 2. Perspective-swinging left & right double-door leaves (hinged inward on outer jambs)
    const swingAngle = t * 1.24; // ~71 deg inward swing
    const halfW = doorW * 0.5;
    const leafW = Math.max(26, halfW * Math.cos(swingAngle));
    const recedeTop = Math.sin(swingAngle) * 18;
    const recedeBot = Math.sin(swingAngle) * 9;

    const drawDoorLeaf = (side: 'left' | 'right') => {
      const hingeX = side === 'left' ? doorLeft : doorRight;
      const innerX = side === 'left' ? doorLeft + leafW : doorRight - leafW;
      const innerTopY = doorTop + recedeTop;
      const innerBotY = doorBottom - recedeBot;

      // Dark wood leaf body in graphic-novel noir palette
      ctx.beginPath();
      ctx.moveTo(hingeX, doorTop);
      ctx.lineTo(innerX, innerTopY);
      ctx.lineTo(innerX, innerBotY);
      ctx.lineTo(hingeX, doorBottom);
      ctx.closePath();

      const woodGrad = ctx.createLinearGradient(hingeX, 0, innerX, 0);
      woodGrad.addColorStop(0, '#271a26');
      woodGrad.addColorStop(0.7, '#342230');
      woodGrad.addColorStop(1, '#482d38');
      ctx.fillStyle = woodGrad;
      ctx.fill();

      // Recessed inner door panel molding
      const padOuter = 0.14;
      const padInner = 0.84;
      const lerpX = (u: number) => hingeX + (innerX - hingeX) * u;
      const lerpTopY = (u: number) => doorTop + (innerTopY - doorTop) * u;
      const lerpBotY = (u: number) => doorBottom + (innerBotY - doorBottom) * u;
      const panelPt = (u: number, v: number) => {
        const ty = lerpTopY(u);
        const by = lerpBotY(u);
        return { x: lerpX(u), y: ty + (by - ty) * v };
      };

      const p1 = panelPt(padOuter, 0.08);
      const p2 = panelPt(padInner, 0.08);
      const p3 = panelPt(padInner, 0.84);
      const p4 = panelPt(padOuter, 0.84);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(18, 12, 20, 0.42)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 7, 14, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Bottom brass kickplate matching stage_tile_5.jpg
      const k1 = panelPt(0.06, 0.88);
      const k2 = panelPt(0.94, 0.88);
      const k3 = panelPt(0.94, 0.98);
      const k4 = panelPt(0.06, 0.98);
      ctx.beginPath();
      ctx.moveTo(k1.x, k1.y);
      ctx.lineTo(k2.x, k2.y);
      ctx.lineTo(k3.x, k3.y);
      ctx.lineTo(k4.x, k4.y);
      ctx.closePath();
      ctx.fillStyle = '#8b6a38';
      ctx.fill();
      ctx.strokeStyle = '#120b12';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Diagonal brass push-bars matching stage_tile_5.jpg
      for (const barOffset of [0, 0.085]) {
        const bStart = panelPt(0.12, 0.62 + barOffset);
        const bEnd = panelPt(0.92, 0.42 + barOffset);
        ctx.beginPath();
        ctx.moveTo(bStart.x, bStart.y);
        ctx.lineTo(bEnd.x, bEnd.y);
        ctx.strokeStyle = '#140c10';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#d3a552';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      // Warm golden chandelier rim-light catching the swinging inner edge of the door
      ctx.beginPath();
      ctx.moveTo(innerX, innerTopY);
      ctx.lineTo(innerX, innerBotY);
      ctx.strokeStyle = `rgba(255, 212, 134, ${0.72 * t})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Crisp dark comic-ink frame outline
      ctx.beginPath();
      ctx.moveTo(hingeX, doorTop);
      ctx.lineTo(innerX, innerTopY);
      ctx.lineTo(innerX, innerBotY);
      ctx.lineTo(hingeX, doorBottom);
      ctx.closePath();
      ctx.strokeStyle = '#0c0710';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    };

    drawDoorLeaf('left');
    drawDoorLeaf('right');

    ctx.restore(); // end doorway clip

    // 3. Warm golden-crimson interior light spilling outward across the wet sidewalk
    const spillDepth = 128;
    const spillGrad = ctx.createLinearGradient(doorMid, doorBottom - 4, doorMid, doorBottom + spillDepth);
    spillGrad.addColorStop(0, `rgba(255, 212, 132, ${(0.38 + pulse * 0.06) * t})`);
    spillGrad.addColorStop(0.45, `rgba(226, 98, 92, ${0.18 * t})`);
    spillGrad.addColorStop(1, 'rgba(226, 98, 92, 0)');
    ctx.fillStyle = spillGrad;
    ctx.beginPath();
    ctx.moveTo(doorLeft + 10, doorBottom);
    ctx.lineTo(doorRight - 10, doorBottom);
    ctx.lineTo(doorRight + 74, doorBottom + spillDepth);
    ctx.lineTo(doorLeft - 74, doorBottom + spillDepth);
    ctx.closePath();
    ctx.fill();

    // Subtle brass threshold highlight along the open doorway floor line
    ctx.strokeStyle = `rgba(255, 216, 138, ${0.65 * t})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(doorLeft + 16, doorBottom);
    ctx.lineTo(doorRight - 16, doorBottom);
    ctx.stroke();

    ctx.restore();
  }

  private drawPortals(
    ctx: CanvasRenderingContext2D,
    portals: StagePortalDefinition[],
    camera: Camera25D,
    cameraLocked: boolean,
    allEncountersCleared: boolean
  ): void {
    const offset = camera.getRenderOffset();
    const W = GAME_CONFIG.LOGICAL_WIDTH;
    const pulse = (Math.sin(performance.now() * 0.0055) + 1) * 0.5;

    ctx.save();
    for (let i = 0; i < portals.length; i++) {
      const portal = portals[i];
      if (portal.requireUnlocked && cameraLocked) continue;
      if (portal.requireAllEncountersCleared && !allEncountersCleared) continue;

      const centerX = (portal.minX + portal.maxX) * 0.5 - offset.x;
      const leftX = portal.minX - offset.x;
      const rightX = portal.maxX - offset.x;
      if (rightX < -40 || leftX > W + 40) continue;

      const topZ = portal.minZ - offset.y;
      const botZ = portal.maxZ - offset.y;
      const midZ = (topZ + botZ) * 0.5;

      // Subtle warm amber threshold glow on the ground at the break/exit
      const glow = ctx.createRadialGradient(
        centerX,
        midZ,
        6,
        centerX,
        midZ,
        Math.max(48, (portal.maxX - portal.minX) * 0.52)
      );
      glow.addColorStop(0, `rgba(247, 200, 101, ${0.22 + pulse * 0.14})`);
      glow.addColorStop(1, 'rgba(247, 200, 101, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(
        centerX,
        midZ,
        Math.max(44, (portal.maxX - portal.minX) * 0.48),
        22,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Diegetic comic arrow + crisp label floating gently above the threshold
      const bob = Math.sin(performance.now() * 0.0065) * 4;
      const markerX = portal.hintDirection === 'left' ? Math.max(66, centerX) : centerX;
      const markerY = portal.requireMoveUp
        ? topZ - 242 + bob
        : portal.hintDirection === 'up'
          ? topZ - 34 + bob
          : midZ - 64 + bob;

      ctx.textAlign = 'center';
      ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
      const arrow =
        portal.hintDirection === 'up' ? '▲' : portal.hintDirection === 'left' ? '◄' : '►';
      const caption =
        portal.hintDirection === 'left' ? `${arrow} ${portal.label}` : `${portal.label} ${arrow}`;

      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 9, 14, 0.92)';
      ctx.strokeText(caption, markerX, markerY);
      ctx.fillStyle = `rgba(255, 214, 107, ${0.82 + pulse * 0.18})`;
      ctx.fillText(caption, markerX, markerY);
    }
    ctx.restore();
  }

  private drawFloorGuideRails(
    ctx: CanvasRenderingContext2D,
    level: LevelDefinition,
    camera: Camera25D,
    W: number
  ): void {
    const offset = camera.getRenderOffset();
    const zMin = level.floorZMin - offset.y;
    const zMax = level.floorZMax - offset.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(201, 162, 91, 0.45)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;

    // Back-wall & front-curb contours (piecewise floorProfile if defined, else flat rails)
    ctx.beginPath();
    if (level.floorProfile && level.floorProfile.length > 0) {
      for (let i = 0; i < level.floorProfile.length; i++) {
        const pt = level.floorProfile[i];
        const sx = pt.x - offset.x;
        const sy = pt.zMin - offset.y;
        if (i === 0) {
          ctx.moveTo(sx, sy);
        } else {
          ctx.lineTo(sx, sy);
        }
      }
      for (let i = 0; i < level.floorProfile.length; i++) {
        const pt = level.floorProfile[i];
        const sx = pt.x - offset.x;
        const sy = (pt.zMax ?? level.floorZMax) - offset.y;
        if (i === 0) {
          ctx.moveTo(sx, sy);
        } else {
          ctx.lineTo(sx, sy);
        }
      }
    } else {
      ctx.moveTo(0, zMin);
      ctx.lineTo(W, zMin);
      ctx.moveTo(0, zMax);
      ctx.lineTo(W, zMax);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Solid 2.5D obstacle footprints
    const obstacles = level.obstacles ?? [];
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const left = obs.minX - offset.x;
      const width = obs.maxX - obs.minX;
      if (left + width < 0 || left > W) continue;
      const top = obs.minZ - offset.y;
      const height = obs.maxZ - obs.minZ;

      ctx.fillStyle = 'rgba(200, 58, 50, 0.22)';
      ctx.strokeStyle = 'rgba(200, 58, 50, 0.72)';
      ctx.lineWidth = 1.25;
      ctx.fillRect(left, top, width, height);
      ctx.strokeRect(left, top, width, height);
    }

    ctx.restore();
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#16141a');
    grad.addColorStop(0.55, '#25202a');
    grad.addColorStop(0.65, '#332c36');
    grad.addColorStop(1, '#1a161e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Warm atmospheric horizon backlight so dark-ink illustrated silhouettes read cleanly
    const bloom = ctx.createRadialGradient(W * 0.5, H * 0.56, 30, W * 0.5, H * 0.56, W * 0.62);
    bloom.addColorStop(0, 'rgba(225, 206, 186, 0.16)');
    bloom.addColorStop(0.45, 'rgba(201, 162, 91, 0.06)');
    bloom.addColorStop(1, 'rgba(16, 14, 19, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);
  }

  private drawParallaxLayer(
    ctx: CanvasRenderingContext2D,
    layer: ParallaxLayerDefinition,
    camera: Camera25D,
    W: number,
    floorZMin: number
  ): void {
    const camOffset = camera.getRenderOffset();
    const scrollX = camOffset.x * layer.scrollFactorX;

    // If an illustrated environment plate is registered, tile/draw it directly
    const asset = this.assets.getImage(layer.assetId);
    if (asset) {
      const img = asset.image;
      const drawW =
        ('naturalWidth' in img ? img.naturalWidth : img.width) || W;
      const drawH =
        ('naturalHeight' in img ? img.naturalHeight : img.height) || floorZMin;
      const startX = -((scrollX % drawW) + drawW) % drawW;
      for (let x = startX; x < W; x += drawW) {
        ctx.drawImage(img, Math.round(x), Math.round(layer.offsetY - camOffset.y), drawW, drawH);
      }
      return;
    }

    // Foundation architectural parallax guide planes (no fabricated buildings/props)
    const opacity = layer.guideOpacity ?? 0.1;
    const planeY = Math.round(layer.offsetY - camOffset.y * layer.scrollFactorX * 0.25);

    ctx.save();
    ctx.strokeStyle = `rgba(242, 236, 228, ${opacity})`;
    ctx.lineWidth = 1;

    // Horizontal parallax elevation rule
    ctx.beginPath();
    ctx.moveTo(0, planeY);
    ctx.lineTo(W, planeY);
    ctx.stroke();

    // Subtle parallax registration ticks to make camera scroll speed tangible
    const spacing = Math.round(160 + layer.zOrder * 60);
    const offset = -((scrollX % spacing) + spacing) % spacing;
    const tickHeight = 8 + layer.zOrder * 4;
    ctx.beginPath();
    for (let x = offset; x <= W; x += spacing) {
      ctx.moveTo(x, planeY - tickHeight);
      ctx.lineTo(x, planeY + tickHeight);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawFloorPlane(
    ctx: CanvasRenderingContext2D,
    level: LevelDefinition,
    camera: Camera25D,
    W: number,
    H: number,
    showStageGuides: boolean
  ): void {
    const offset = camera.getRenderOffset();
    const zMin = level.floorZMin - offset.y;
    const zMax = level.floorZMax - offset.y;
    const laneHeight = zMax - zMin;

    // Walkable 2.5D floor strip surface with soft ash-slate tonal contrast
    const floorGrad = ctx.createLinearGradient(0, zMin, 0, H);
    floorGrad.addColorStop(0, '#302a33');
    floorGrad.addColorStop(0.68, '#242028');
    floorGrad.addColorStop(1, '#17141b');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, zMin, W, H - zMin);

    ctx.save();

    // Horizontal depth-lane lines inside the walkable 2.5D band
    const depthSubdivisions = 4;
    ctx.strokeStyle = GAME_CONFIG.PALETTE.floorLine;
    ctx.lineWidth = 1;
    for (let i = 1; i < depthSubdivisions; i++) {
      const y = zMin + (laneHeight * i) / depthSubdivisions;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Subtle perspective vertical floor dividers scrolling 1:1 with world X
    const tileStep = 160;
    const firstTileX = Math.floor(offset.x / tileStep) * tileStep;
    const vanishingScreenX = W * 0.5;
    for (let wx = firstTileX - tileStep; wx <= offset.x + W + tileStep; wx += tileStep) {
      const topX = wx - offset.x;
      const perspectiveShift = (topX - vanishingScreenX) * 0.22;
      const bottomX = topX + perspectiveShift;

      ctx.strokeStyle =
        wx % (tileStep * 4) === 0
          ? 'rgba(201, 162, 91, 0.14)'
          : GAME_CONFIG.PALETTE.guideGrid;
      ctx.beginPath();
      ctx.moveTo(topX, zMin);
      ctx.lineTo(bottomX, zMax);
      ctx.stroke();

      if (showStageGuides && wx >= 0 && wx <= level.worldWidth && wx % (tileStep * 2) === 0) {
        ctx.fillStyle = 'rgba(242, 236, 228, 0.34)';
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.fillText(`${wx}px`, topX + 6, zMin + 16);
      }
    }

    // Top & bottom walkable 2.5D boundary rails
    ctx.strokeStyle = GAME_CONFIG.PALETTE.floorBoundLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, zMin);
    ctx.lineTo(W, zMin);
    ctx.moveTo(0, zMax);
    ctx.lineTo(W, zMax);
    ctx.stroke();

    // World start / end vertical boundary markers
    const worldStartScreenX = -offset.x;
    const worldEndScreenX = level.worldWidth - offset.x;
    ctx.strokeStyle = 'rgba(200, 58, 50, 0.45)';
    ctx.lineWidth = 2;
    if (worldStartScreenX >= -10 && worldStartScreenX <= W + 10) {
      ctx.beginPath();
      ctx.moveTo(worldStartScreenX, zMin - 32);
      ctx.lineTo(worldStartScreenX, zMax + 12);
      ctx.stroke();
    }
    if (worldEndScreenX >= -10 && worldEndScreenX <= W + 10) {
      ctx.beginPath();
      ctx.moveTo(worldEndScreenX, zMin - 32);
      ctx.lineTo(worldEndScreenX, zMax + 12);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawEntityShadow(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    camera: Camera25D,
    groundY = 0
  ): void {
    const fadeAlpha = this.computeEntityAlpha(entity);
    if (fadeAlpha <= 0.01) return;

    const groundPos = camera.worldToScreen(entity.position.x, groundY, entity.position.z);
    const heightAboveGround = Math.max(0, entity.position.y - groundY);
    const heightScale = Math.max(0.42, 1 - heightAboveGround / 320);
    const lyingFlat =
      entity.combat.isDead &&
      (entity.ai?.archetypeId === 'the_girl'
        ? entity.animation.frameIndex >= 2
        : entity.animation.frameIndex >= 3);
    const radiusX = entity.dimensions.width * (lyingFlat ? 0.95 : 0.56) * heightScale;
    const radiusY = entity.dimensions.depth * 0.44 * heightScale;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    ctx.fillStyle = GAME_CONFIG.PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(groundPos.x, groundPos.y, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private computeEntityAlpha(entity: GameEntity): number {
    if (!entity.combat.isDead) return 1;
    const isGirl = entity.ai?.archetypeId === 'the_girl';
    const fadeStart = isGirl ? 1.5 : 1.45;
    const fadeDuration = isGirl ? 0.5 : 0.7;
    if (entity.combat.deathTimer <= fadeStart) return 1;
    return Math.max(0, 1 - (entity.combat.deathTimer - fadeStart) / fadeDuration);
  }

  private drawEntity(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    camera: Camera25D,
    showStageGuides: boolean
  ): void {
    const screenPos = camera.worldToScreen(entity.position.x, entity.position.y, entity.position.z);
    const clip = this.animation.getCurrentClip(entity);
    const frame = this.animation.getCurrentFrame(entity);
    const assetId = clip?.assetId ?? entity.render.artworkAssetId;
    const asset = this.assets.getImage(assetId);

    const fadeAlpha = this.computeEntityAlpha(entity);
    if (fadeAlpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    ctx.translate(Math.round(screenPos.x), Math.round(screenPos.y));
    ctx.scale(
      entity.facing * entity.render.scale.x * entity.render.squashStretch.x,
      entity.render.scale.y * entity.render.squashStretch.y
    );

    if (asset) {
      // Illustrated 2D sprite sheet / cel artwork rendering path
      const img = asset.image;
      const pivotX = asset.meta.pivotX ?? 0.5;
      const pivotY = asset.meta.pivotY ?? 1.0;
      const assetScale = asset.renderScale || 1;

      if (assetScale !== 1) {
        ctx.scale(assetScale, assetScale);
      }

      // Fast arcade hit-flash / windup feedback without expensive Skia ctx.filter stalls
      if (entity.render.hitFlashTimer > 0) {
        ctx.globalAlpha = fadeAlpha * 0.62;
      }

      const resolvedRect =
        frame?.sourceRect ??
        (asset.frames.length > 0
          ? asset.frames[
              Math.max(0, Math.min(frame?.frameIndex ?? 0, asset.frames.length - 1))
            ]
          : null);

      const offsetX = frame?.offset?.x ?? 0;
      const offsetY = frame?.offset?.y ?? 0;

      let renderedHeight = (asset.frameHeight || entity.dimensions.height) * assetScale;

      if (resolvedRect) {
        const drawX = -resolvedRect.width * pivotX + offsetX;
        const drawY = -resolvedRect.height * pivotY + offsetY;
        renderedHeight = resolvedRect.height * entity.render.scale.y * assetScale;
        ctx.drawImage(
          img,
          resolvedRect.x,
          resolvedRect.y,
          resolvedRect.width,
          resolvedRect.height,
          drawX,
          drawY,
          resolvedRect.width,
          resolvedRect.height
        );
      } else {
        const w =
          asset.frameWidth ||
          ('naturalWidth' in img ? img.naturalWidth : img.width);
        const h =
          asset.frameHeight ||
          ('naturalHeight' in img ? img.naturalHeight : img.height);
        renderedHeight = h * entity.render.scale.y * assetScale;
        ctx.drawImage(img, -w * pivotX + offsetX, -h * pivotY + offsetY, w, h);
      }

      ctx.restore();

      // Drawn knife readability telegraph: crisp white metallic glint + bright slash trail
      if (
        entity.kind === EntityKind.Enemy &&
        entity.ai?.archetypeId === 'knife_punk' &&
        !entity.combat.isDead &&
        !entity.combat.isKnockedDown
      ) {
        this.drawKnifeTelegraphEffects(ctx, entity, screenPos.x, screenPos.y, renderedHeight, fadeAlpha);
      }

      // The Greaser diegetic combat cues: forearm guard brace sheen, frustrated haymaker flare, & brass-knuckle taunt glint
      if (
        entity.kind === EntityKind.Enemy &&
        entity.ai?.archetypeId === 'the_greaser' &&
        !entity.combat.isDead &&
        !entity.combat.isKnockedDown
      ) {
        this.drawGreaserCombatCues(ctx, entity, screenPos.x, screenPos.y, renderedHeight, fadeAlpha);
      }

      // The Junkie (ENEMY_JUNKIE_01) diegetic combat cues: wild swing arc, lunge speed streaks, & Desperation tremor lines
      if (
        entity.kind === EntityKind.Enemy &&
        entity.ai?.archetypeId === 'the_junkie' &&
        !entity.combat.isDead &&
        !entity.combat.isKnockedDown
      ) {
        this.drawJunkieCombatCues(ctx, entity, screenPos.x, screenPos.y, renderedHeight, fadeAlpha);
      }

      // The Girl (GIRL_ENEMY) diegetic combat cues: crisp punk triple claw-scratch arcs
      if (
        entity.kind === EntityKind.Enemy &&
        entity.ai?.archetypeId === 'the_girl' &&
        !entity.combat.isDead &&
        !entity.combat.isKnockedDown
      ) {
        this.drawGirlCombatCues(ctx, entity, screenPos.x, screenPos.y, renderedHeight, fadeAlpha);
      }

      // Velvet Room Suited Doorman combat cues: heavyweight gold-crimson shoulder shove barge streaks
      if (
        entity.kind === EntityKind.Enemy &&
        entity.ai?.archetypeId === 'the_doorman' &&
        !entity.combat.isDead &&
        !entity.combat.isKnockedDown
      ) {
        this.drawDoormanCombatCues(ctx, entity, screenPos.x, screenPos.y, renderedHeight, fadeAlpha);
      }

      // World-matched overhead health bar & windup telegraph for living enemies
      if (entity.kind === EntityKind.Enemy && !entity.combat.isDead) {
        this.drawEnemyOverheadBar(ctx, entity, screenPos.x, screenPos.y - renderedHeight - 10);
      }

      if (showStageGuides && !entity.combat.isDead) {
        ctx.save();
        // Ground anchor crosshair at exact feet origin (x, z - y)
        ctx.strokeStyle = GAME_CONFIG.PALETTE.gold;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(screenPos.x - 8, screenPos.y);
        ctx.lineTo(screenPos.x + 8, screenPos.y);
        ctx.moveTo(screenPos.x, screenPos.y - 5);
        ctx.lineTo(screenPos.x, screenPos.y + 5);
        ctx.stroke();

        if (entity.kind === EntityKind.Player) {
          ctx.fillStyle = GAME_CONFIG.PALETTE.parchmentMuted;
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${entity.label} · ${entity.animation.clipId}`,
            screenPos.x,
            screenPos.y - renderedHeight - 10
          );
        }
        ctx.restore();
      }
      return;
    }

    // Foundation actor spatial anchor (non-placeholder technical bounds volume)
    // Clearly represents 2.5D position, height, facing, animation squash, and active attack arc
    // until illustrated 2D character art is attached via AssetRegistry.
    const w = entity.dimensions.width;
    const h = entity.dimensions.height;
    const accent = entity.render.hitFlashTimer > 0 ? '#f2ece4' : entity.render.markerAccent;

    // Ground footprint ring & center crosshair
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.48, entity.dimensions.depth * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle translucent bounding volume frame
    ctx.fillStyle =
      entity.kind === EntityKind.Player
        ? 'rgba(200, 58, 50, 0.08)'
        : 'rgba(201, 162, 91, 0.08)';
    ctx.fillRect(-w * 0.5, -h, w, h);

    // Crisp corner brackets (no placeholder character art)
    const corner = 14;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(-w * 0.5, -h + corner);
    ctx.lineTo(-w * 0.5, -h);
    ctx.lineTo(-w * 0.5 + corner, -h);
    // Top-right
    ctx.moveTo(w * 0.5 - corner, -h);
    ctx.lineTo(w * 0.5, -h);
    ctx.lineTo(w * 0.5, -h + corner);
    // Bottom-left
    ctx.moveTo(-w * 0.5, -corner);
    ctx.lineTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.5 + corner, 0);
    // Bottom-right
    ctx.moveTo(w * 0.5 - corner, 0);
    ctx.lineTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, -corner);
    ctx.stroke();

    // Center axis line & facing directional chevron
    ctx.strokeStyle = 'rgba(242, 236, 228, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -h + 12);
    ctx.lineTo(0, -12);
    ctx.stroke();

    // Facing chevron on the right (+facing) edge
    ctx.fillStyle = GAME_CONFIG.PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + 14, -h * 0.5);
    ctx.lineTo(w * 0.5 + 4, -h * 0.5 - 7);
    ctx.lineTo(w * 0.5 + 4, -h * 0.5 + 7);
    ctx.closePath();
    ctx.fill();

    // Clean strike sweep indicator during active combat move
    if (entity.combat.activeMoveId) {
      const isSpecial = entity.combat.activeMoveId.includes('special');
      const isHeavy = entity.combat.activeMoveId.includes('heavy') || entity.combat.activeMoveId === 'light_3';
      ctx.strokeStyle = isSpecial
        ? GAME_CONFIG.PALETTE.gold
        : isHeavy
          ? GAME_CONFIG.PALETTE.crimson
          : GAME_CONFIG.PALETTE.parchment;
      ctx.lineWidth = isHeavy || isSpecial ? 3 : 2;
      ctx.beginPath();
      ctx.arc(w * 0.35, -h * 0.52, isSpecial ? 78 : isHeavy ? 56 : 42, -0.85, 0.85);
      ctx.stroke();
    }

    ctx.restore();

    // Optional technical label above bounds when stage guides are visible
    if (showStageGuides) {
      ctx.save();
      ctx.fillStyle = GAME_CONFIG.PALETTE.parchmentMuted;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${entity.label} · ${entity.animation.clipId}`,
        screenPos.x,
        screenPos.y - h - 10
      );
      ctx.restore();
    }
  }

  /**
   * Drawn-knife readability telegraph:
   * - Crisp white metallic 4-point glint on the switchblade (subtle periodic sheen
   *   when held ready, intense razor star-flare during attack windup/startup)
   * - Bright white-silver crescent slash trail sweeping across the active strike arc
   */
  private drawKnifeTelegraphEffects(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    screenX: number,
    screenY: number,
    renderedHeight: number,
    fadeAlpha: number
  ): void {
    const facing = entity.facing;
    const isWindup = entity.ai?.behaviorState === 'windup';
    const isSlashing =
      entity.combat.activeMoveId === 'knife_punk_slash' ||
      entity.animation.clipId === 'knife_punk_attack';
    const moveTimer = entity.combat.moveElapsed;
    const nowSec = performance.now() * 0.001;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;

    // 1. Crisp white metallic glint on the drawn blade
    let glintIntensity = 0;
    let glintScale = 1;
    let glintX = screenX + facing * 52;
    let glintY = screenY - renderedHeight * 0.49;

    if (isWindup) {
      // Strong unmistakable metallic telegraph flare while winding up to slash
      const windupProgress = Math.max(0, Math.min(1, 1 - (entity.ai?.stateTimer ?? 0) / 0.3));
      glintIntensity = 0.78 + Math.sin(windupProgress * Math.PI) * 0.22;
      glintScale = 1.25 + Math.sin(windupProgress * Math.PI) * 0.75;
      glintX = screenX + facing * 34;
      glintY = screenY - renderedHeight * 0.62;
    } else if (isSlashing && moveTimer < 0.17) {
      // Peak ignition flash right as the blade whips forward
      const startupT = Math.max(0, Math.min(1, moveTimer / 0.16));
      glintIntensity = 0.98;
      glintScale = 1.45 + (1 - startupT) * 0.55;
      glintX = screenX + facing * (34 + startupT * 52);
      glintY = screenY - renderedHeight * (0.62 - startupT * 0.11);
    } else if (!isSlashing) {
      // Periodic crisp metallic glint on the held blade so drawn knives read clearly at a glance
      const pulsePhase = (nowSec * 0.72 + (entity.position.x % 100) * 0.01) % 1;
      if (pulsePhase < 0.34) {
        const tri = Math.sin((pulsePhase / 0.34) * Math.PI);
        glintIntensity = 0.28 + tri * 0.58;
        glintScale = 0.65 + tri * 0.45;
      } else {
        glintIntensity = 0.22;
        glintScale = 0.52;
      }
    }

    if (glintIntensity > 0.05) {
      const gx = Math.round(glintX);
      const gy = Math.round(glintY);
      const outerR = 17 * glintScale;
      const rayLong = 24 * glintScale;
      const rayShort = 11 * glintScale;
      const rot = isWindup ? nowSec * 2.8 : 0.22;

      ctx.save();
      ctx.translate(gx, gy);

      // Cool metallic white-steel outer halo
      const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, outerR);
      halo.addColorStop(0, `rgba(255, 255, 255, ${0.95 * glintIntensity})`);
      halo.addColorStop(0.32, `rgba(220, 242, 255, ${0.58 * glintIntensity})`);
      halo.addColorStop(1, 'rgba(190, 226, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Razor 4-point crisp white metallic star glint
      ctx.rotate(rot);
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, glintIntensity * 1.05)})`;
      ctx.beginPath();
      ctx.moveTo(0, -rayLong);
      ctx.lineTo(2.4 * glintScale, -2.4 * glintScale);
      ctx.lineTo(rayLong, 0);
      ctx.lineTo(2.4 * glintScale, 2.4 * glintScale);
      ctx.lineTo(0, rayLong);
      ctx.lineTo(-2.4 * glintScale, 2.4 * glintScale);
      ctx.lineTo(-rayLong, 0);
      ctx.lineTo(-2.4 * glintScale, -2.4 * glintScale);
      ctx.closePath();
      ctx.fill();

      // Secondary crisp diagonal specular spikes
      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle = `rgba(235, 247, 255, ${0.78 * glintIntensity})`;
      ctx.beginPath();
      ctx.moveTo(0, -rayShort);
      ctx.lineTo(1.4 * glintScale, -1.4 * glintScale);
      ctx.lineTo(rayShort, 0);
      ctx.lineTo(1.4 * glintScale, 1.4 * glintScale);
      ctx.lineTo(0, rayShort);
      ctx.lineTo(-1.4 * glintScale, 1.4 * glintScale);
      ctx.lineTo(-rayShort, 0);
      ctx.lineTo(-1.4 * glintScale, -1.4 * glintScale);
      ctx.closePath();
      ctx.fill();

      // Hot pure white pinpoint core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.4 * glintScale, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 2. Bright curved metallic slash trail during active knife swing
    if (isSlashing && moveTimer >= 0.11 && moveTimer <= 0.43) {
      const slashT = Math.max(0, Math.min(1, (moveTimer - 0.11) / 0.31));
      const fade =
        slashT < 0.22
          ? slashT / 0.22
          : Math.max(0, 1 - (slashT - 0.22) / 0.78);

      if (fade > 0.03) {
        ctx.save();
        ctx.translate(Math.round(screenX), Math.round(screenY - renderedHeight * 0.5));
        ctx.scale(facing, 1);

        const sweepReach = 96 + slashT * 26;
        const topX = 18;
        const topY = -58;
        const midOuterX = sweepReach;
        const midOuterY = -6;
        const botX = 24;
        const botY = 48;

        const midInnerX = sweepReach - 22 * (0.45 + fade * 0.55);
        const midInnerY = -4;

        // Outer luminous icy-white metallic slash glow
        ctx.fillStyle = `rgba(205, 238, 255, ${0.46 * fade})`;
        ctx.beginPath();
        ctx.moveTo(topX - 6, topY - 4);
        ctx.quadraticCurveTo(midOuterX + 12, midOuterY, botX - 4, botY + 4);
        ctx.quadraticCurveTo(midInnerX - 8, midInnerY, topX - 6, topY - 4);
        ctx.closePath();
        ctx.fill();

        // Crisp pure-white tapered blade crescent
        const crescentGrad = ctx.createLinearGradient(topX, topY, midOuterX, botY);
        crescentGrad.addColorStop(0, `rgba(255, 255, 255, ${0.32 * fade})`);
        crescentGrad.addColorStop(0.45, `rgba(255, 255, 255, ${0.98 * fade})`);
        crescentGrad.addColorStop(1, `rgba(232, 246, 255, ${0.78 * fade})`);
        ctx.fillStyle = crescentGrad;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(midOuterX, midOuterY, botX, botY);
        ctx.quadraticCurveTo(midInnerX, midInnerY, topX, topY);
        ctx.closePath();
        ctx.fill();

        // Razor leading-edge specular stroke
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.98 * fade})`;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(topX + 4, topY + 3);
        ctx.quadraticCurveTo(midOuterX - 1, midOuterY, botX + 2, botY - 2);
        ctx.stroke();

        // Secondary sharp speed-streak echo trailing behind the main blade arc
        ctx.strokeStyle = `rgba(224, 244, 255, ${0.65 * fade})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(topX - 4, topY + 12);
        ctx.quadraticCurveTo(midInnerX - 6, midInnerY + 2, botX - 6, botY - 12);
        ctx.stroke();

        // Tiny crisp white metallic spark flecks along the outer tip
        ctx.fillStyle = `rgba(255, 255, 255, ${0.92 * fade})`;
        for (let s = 0; s < 3; s++) {
          const sx = midOuterX - 6 + s * 7 + slashT * 10;
          const sy = -18 + s * 19;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.8 - s * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    ctx.restore();
  }

  /**
   * Diegetic combat readability cues for The Greaser:
   * - Forearm Guard (STATE_DEFEND): crisp angled silver-white shield brace arc in front of his forearms
   * - Frustrated Reckless Haymaker (MOOD_FRUSTRATED): crimson brass-knuckle flare & heavy sweep trail
   * - Confident Taunt: subtle brass glint signaling the 20-frame vulnerability window
   */
  private drawGreaserCombatCues(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    screenX: number,
    screenY: number,
    renderedHeight: number,
    fadeAlpha: number
  ): void {
    const ai = entity.ai;
    if (!ai) return;
    const facing = entity.facing;

    // 1. Forearm guard brace arc
    if (ai.behaviorState === 'defend' && ai.defendType === 'guard') {
      ctx.save();
      ctx.globalAlpha = fadeAlpha * 0.86;
      ctx.translate(Math.round(screenX + facing * 28), Math.round(screenY - renderedHeight * 0.62));
      ctx.scale(facing, 1);

      ctx.strokeStyle = 'rgba(235, 244, 255, 0.92)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-6, 0, 28, -0.78, 0.78);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(180, 214, 255, 0.45)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(-4, 0, 28, -0.68, 0.68);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // 2. Reckless haymaker crimson telegraph during MOOD_FRUSTRATED windup & swing
    const isHaymakerWindup =
      ai.behaviorState === 'windup' && ai.queuedMoveId === 'greaser_haymaker';
    const isHaymakerSwing = entity.combat.activeMoveId === 'greaser_haymaker';

    if (isHaymakerWindup || isHaymakerSwing) {
      ctx.save();
      ctx.globalAlpha = fadeAlpha;
      const fistX = isHaymakerWindup
        ? screenX - facing * 28
        : screenX + facing * (26 + Math.min(1, entity.combat.moveElapsed / 0.34) * 58);
      const fistY = isHaymakerWindup
        ? screenY - renderedHeight * 0.72
        : screenY - renderedHeight * 0.58;

      const glow = ctx.createRadialGradient(fistX, fistY, 2, fistX, fistY, 28);
      glow.addColorStop(0, 'rgba(255, 232, 210, 0.95)');
      glow.addColorStop(0.4, 'rgba(218, 52, 52, 0.68)');
      glow.addColorStop(1, 'rgba(200, 32, 32, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fistX, fistY, 28, 0, Math.PI * 2);
      ctx.fill();

      if (isHaymakerSwing && entity.combat.moveElapsed >= 0.22 && entity.combat.moveElapsed <= 0.48) {
        const swingT = Math.max(0, Math.min(1, (entity.combat.moveElapsed - 0.22) / 0.26));
        const alpha = 1 - swingT;
        ctx.translate(Math.round(screenX), Math.round(screenY - renderedHeight * 0.56));
        ctx.scale(facing, 1);
        ctx.strokeStyle = `rgba(226, 62, 58, ${0.88 * alpha})`;
        ctx.lineWidth = 7 * alpha + 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(14, 4, 72, -1.05, 0.58);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // 3. Confident taunt brass-knuckle glint (signals brief vulnerability window)
    if (ai.behaviorState === 'taunt') {
      const gx = Math.round(screenX + facing * 34);
      const gy = Math.round(screenY - renderedHeight * 0.66);
      ctx.save();
      ctx.globalAlpha = fadeAlpha * 0.85;
      ctx.translate(gx, gy);
      ctx.fillStyle = '#f7c865';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(2.2, -2.2);
      ctx.lineTo(11, 0);
      ctx.lineTo(2.2, 2.2);
      ctx.lineTo(0, 11);
      ctx.lineTo(-2.2, 2.2);
      ctx.lineTo(-11, 0);
      ctx.lineTo(-2.2, -2.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Diegetic comic-book readability cues for The Junkie (ENEMY_JUNKIE_01):
   * - Wild Swing wide unbalanced arc smear during active frames
   * - Desperate Lunge frantic horizontal speed lines
   * - Desperation Mode (< 30% HP) subtle nervous noir shiver lines near shoulders
   */
  private drawJunkieCombatCues(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    screenX: number,
    screenY: number,
    renderedHeight: number,
    fadeAlpha: number
  ): void {
    const ai = entity.ai;
    if (!ai) return;
    const facing = entity.facing;

    // 1. Wild Swing wide curved comic motion arc
    if (
      entity.combat.activeMoveId === 'junkie_wild_swing' &&
      entity.combat.moveElapsed >= 0.21 &&
      entity.combat.moveElapsed <= 0.45
    ) {
      const t = Math.max(0, Math.min(1, (entity.combat.moveElapsed - 0.21) / 0.24));
      const alpha = (1 - t) * fadeAlpha;
      ctx.save();
      ctx.translate(Math.round(screenX), Math.round(screenY - renderedHeight * 0.56));
      ctx.scale(facing, 1);
      ctx.strokeStyle = `rgba(222, 214, 178, ${0.82 * alpha})`;
      ctx.lineWidth = 4 * alpha + 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(10, 0, 68, -1.12, 0.65);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Desperate Lunge speed streaks
    if (
      entity.combat.activeMoveId === 'junkie_desperate_lunge' &&
      entity.combat.moveElapsed >= 0.08 &&
      entity.combat.moveElapsed <= 0.3
    ) {
      const t = Math.max(0, Math.min(1, (entity.combat.moveElapsed - 0.08) / 0.22));
      const alpha = (1 - t) * fadeAlpha * 0.72;
      ctx.save();
      ctx.translate(Math.round(screenX), Math.round(screenY - renderedHeight * 0.54));
      ctx.scale(facing, 1);
      ctx.strokeStyle = `rgba(218, 216, 190, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const y = -28 + i * 26;
        ctx.beginPath();
        ctx.moveTo(-48 - i * 10, y);
        ctx.lineTo(-10 - i * 4, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Desperation Mode (< 30% HP) subtle agitated comic shiver ticks near shoulders
    if (ai.desperationActive) {
      const pulse = Math.sin(performance.now() * 0.028);
      if (pulse > -0.2) {
        const alpha = fadeAlpha * (0.35 + (pulse + 0.2) * 0.35);
        ctx.save();
        ctx.translate(Math.round(screenX), Math.round(screenY - renderedHeight * 0.78));
        ctx.strokeStyle = `rgba(196, 198, 128, ${alpha})`;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-36, -6);
        ctx.lineTo(-42, 4);
        ctx.moveTo(36, -6);
        ctx.lineTo(42, 4);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /**
   * Diegetic comic-book readability cues for The Girl (GIRL_ENEMY):
   * - Crisp triple silver/ice-blue punk claw-scratch slash arcs during Claw Scratch active frames
   */
  private drawGirlCombatCues(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    screenX: number,
    screenY: number,
    renderedHeight: number,
    fadeAlpha: number
  ): void {
    if (
      entity.combat.activeMoveId !== 'girl_claw_scratch' ||
      entity.combat.moveElapsed < 0.11 ||
      entity.combat.moveElapsed > 0.28
    ) {
      return;
    }

    const t = Math.max(0, Math.min(1, (entity.combat.moveElapsed - 0.11) / 0.17));
    const alpha = (1 - t) * fadeAlpha;
    const facing = entity.facing;

    ctx.save();
    ctx.translate(Math.round(screenX), Math.round(screenY - renderedHeight * 0.54));
    ctx.scale(facing, 1);
    ctx.lineCap = 'round';

    for (let i = 0; i < 3; i++) {
      const yOffset = (i - 1) * 14;
      const radius = 52 + i * 5;
      // Outer cyan-blue punk accent glow
      ctx.strokeStyle = `rgba(98, 198, 255, ${0.42 * alpha})`;
      ctx.lineWidth = 4.5 * alpha + 1.2;
      ctx.beginPath();
      ctx.arc(16, yOffset, radius, -0.78, 0.42);
      ctx.stroke();

      // Inner razor white-silver claw streak
      ctx.strokeStyle = `rgba(244, 250, 255, ${0.95 * alpha})`;
      ctx.lineWidth = 2.0 * alpha + 0.8;
      ctx.beginPath();
      ctx.arc(16, yOffset, radius, -0.74, 0.4);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawEnemyOverheadBar(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    centerX: number,
    barBottomY: number
  ): void {
    const barW = 64;
    const barH = 5;
    const leftX = Math.round(centerX - barW * 0.5);
    const topY = Math.round(barBottomY - barH);
    const hpRatio = Math.max(0, Math.min(1, entity.combat.hp / Math.max(1, entity.combat.maxHp)));

    ctx.save();
    // Subtle dark backing & crimson HP fill
    ctx.fillStyle = 'rgba(13, 12, 15, 0.82)';
    ctx.fillRect(leftX - 1, topY - 1, barW + 2, barH + 2);

    ctx.fillStyle = entity.ai?.behaviorState === 'windup'
      ? GAME_CONFIG.PALETTE.gold
      : GAME_CONFIG.PALETTE.crimson;
    ctx.fillRect(leftX, topY, Math.round(barW * hpRatio), barH);

    // Enemy name label
    ctx.fillStyle = 'rgba(242, 236, 228, 0.78)';
    ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(entity.label, centerX, topY - 5);

    // Clear telegraph diamond above head during attack windup
    if (entity.ai?.behaviorState === 'windup') {
      const cy = topY - 22;
      ctx.fillStyle = GAME_CONFIG.PALETTE.gold;
      ctx.strokeStyle = GAME_CONFIG.PALETTE.crimson;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(centerX, cy - 6);
      ctx.lineTo(centerX + 5, cy);
      ctx.lineTo(centerX, cy + 6);
      ctx.lineTo(centerX - 5, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRaccoonShadow(
    ctx: CanvasRenderingContext2D,
    raccoon: RaccoonRenderView,
    camera: Camera25D
  ): void {
    const groundPos = camera.worldToScreen(raccoon.position.x, 0, raccoon.position.z);
    const heightScale = Math.max(0.35, 1 - raccoon.position.y / 280);
    ctx.save();
    ctx.fillStyle = GAME_CONFIG.PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(groundPos.x, groundPos.y, 40 * heightScale, 11 * heightScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawRaccoon(
    ctx: CanvasRenderingContext2D,
    raccoon: RaccoonRenderView,
    camera: Camera25D
  ): void {
    if (!raccoon.visible) return;
    const asset = this.assets.getImage(raccoon.assetId);
    if (!asset || asset.frames.length === 0) return;

    const screenPos = camera.worldToScreen(
      raccoon.position.x,
      raccoon.position.y,
      raccoon.position.z
    );
    const rect =
      asset.frames[Math.max(0, Math.min(raccoon.frameIndex, asset.frames.length - 1))];
    const pivotX = asset.meta.pivotX ?? 0.5;
    const pivotY = asset.meta.pivotY ?? 1.0;
    const scale = asset.renderScale || 1;

    ctx.save();
    // During dumpster climb-out, clip neatly at the green dumpster front rim
    if (raccoon.clipBottomScreenY !== null) {
      const camOffset = camera.getRenderOffset();
      ctx.beginPath();
      ctx.rect(0, 0, GAME_CONFIG.LOGICAL_WIDTH, raccoon.clipBottomScreenY - camOffset.y);
      ctx.clip();
    }

    ctx.translate(Math.round(screenPos.x), Math.round(screenPos.y));
    if (raccoon.rotationRad !== 0) {
      ctx.rotate(raccoon.rotationRad);
    }
    ctx.scale(scale, scale);

    ctx.drawImage(
      asset.image,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      -rect.width * pivotX,
      -rect.height * pivotY,
      rect.width,
      rect.height
    );
    ctx.restore();
  }

  private drawBasketballCourtFloorCue(
    ctx: CanvasRenderingContext2D,
    ball: BasketballRenderView,
    camera: Camera25D
  ): void {
    if (!ball.hoop || ball.state !== 'held') return;

    const offset = camera.getRenderOffset();
    const left = ball.hoop.courtMinX - offset.x;
    const right = Math.min(ball.hoop.rimX + 32, ball.hoop.courtMaxX) - offset.x;
    if (right < 0 || left > GAME_CONFIG.LOGICAL_WIDTH) return;

    const top = ball.hoop.laneZ - ball.hoop.laneTolerance - offset.y;
    const height = ball.hoop.laneTolerance * 2;
    const width = Math.max(0, right - left);

    ctx.save();
    const aligned = ball.playerInHoopLane;
    const grad = ctx.createLinearGradient(left, 0, right, 0);
    grad.addColorStop(0, aligned ? 'rgba(247, 200, 101, 0.04)' : 'rgba(242, 236, 228, 0.02)');
    grad.addColorStop(1, aligned ? 'rgba(247, 200, 101, 0.22)' : 'rgba(242, 236, 228, 0.09)');
    ctx.fillStyle = grad;
    ctx.fillRect(left, top, width, height);

    ctx.strokeStyle = aligned ? 'rgba(247, 200, 101, 0.65)' : 'rgba(242, 236, 228, 0.24)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = aligned ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(right, top);
    ctx.moveTo(left, top + height);
    ctx.lineTo(right, top + height);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawBasketballShadow(
    ctx: CanvasRenderingContext2D,
    ball: BasketballRenderView,
    camera: Camera25D
  ): void {
    const ground = camera.worldToScreen(ball.position.x, 0, ball.position.z);
    if (ground.x < -60 || ground.x > GAME_CONFIG.LOGICAL_WIDTH + 60) return;
    const heightScale = Math.max(0.32, 1 - ball.position.y / 420);
    ctx.save();
    ctx.fillStyle = 'rgba(5, 4, 8, 0.58)';
    ctx.beginPath();
    ctx.ellipse(
      ground.x,
      ground.y,
      ball.radius * 1.15 * heightScale,
      ball.radius * 0.42 * heightScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }

  private drawBasketball(
    ctx: CanvasRenderingContext2D,
    ball: BasketballRenderView,
    camera: Camera25D
  ): void {
    const pos = camera.worldToScreen(ball.position.x, ball.position.y, ball.position.z);
    if (pos.x < -80 || pos.x > GAME_CONFIG.LOGICAL_WIDTH + 80) return;

    ctx.save();
    ctx.translate(Math.round(pos.x), Math.round(pos.y - ball.radius * 0.85));

    if (ball.state === 'punctured') {
      // Flattened, knife-slashed deflated basketball pancake lying on the asphalt
      ctx.translate(0, ball.radius * 0.58);
      ctx.fillStyle = '#8b3e1d';
      ctx.strokeStyle = '#0d0c0f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-22, 2);
      ctx.quadraticCurveTo(-12, -8, 2, -6);
      ctx.quadraticCurveTo(16, -7, 23, 3);
      ctx.quadraticCurveTo(10, 10, -2, 8);
      ctx.quadraticCurveTo(-16, 10, -22, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Jagged crimson knife gash across the deflated leather
      ctx.strokeStyle = '#140c10';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10, -3);
      ctx.lineTo(0, 1);
      ctx.lineTo(11, -2);
      ctx.stroke();

      ctx.strokeStyle = '#d94c4c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.lineTo(9, -1);
      ctx.stroke();

      ctx.restore();
      return;
    }

    const r = ball.radius;

    // Subtle golden shield aura when held by Richard (signals punch-deflection active)
    if (ball.state === 'held') {
      const aura = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.75);
      aura.addColorStop(0, 'rgba(247, 200, 101, 0.35)');
      aura.addColorStop(1, 'rgba(247, 200, 101, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // Comic-ink illustrated basketball with rotating seam ribs
    ctx.rotate(ball.spinAngle);

    const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.12, 0, 0, r);
    grad.addColorStop(0, '#f28b3b');
    grad.addColorStop(0.62, '#c85822');
    grad.addColorStop(1, '#6f2910');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Clip black-ink basketball seams inside sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = '#141016';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-r * 0.92, 0, r * 0.88, -0.95, 0.95);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(r * 0.92, 0, r * 0.88, Math.PI - 0.95, Math.PI + 0.95);
    ctx.stroke();
    ctx.restore();

    // Crisp outer heavy black graphic-novel outline
    ctx.strokeStyle = '#0d0b10';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawBasketballAimPreview(
    ctx: CanvasRenderingContext2D,
    ball: BasketballRenderView,
    camera: Camera25D
  ): void {
    if (!ball.aimPreview.visible || ball.aimPreview.points.length === 0) return;

    ctx.save();
    const inLane = ball.aimPreview.inLane;
    for (let i = 0; i < ball.aimPreview.points.length; i++) {
      const pt = ball.aimPreview.points[i];
      const sp = camera.worldToScreen(pt.x, pt.y, pt.z);
      const t = (i + 1) / (ball.aimPreview.points.length + 1);
      const dotR = inLane ? 3.8 - t * 1.1 : 2.6 - t * 0.6;
      ctx.fillStyle = inLane
        ? `rgba(255, 214, 107, ${0.88 - t * 0.35})`
        : `rgba(235, 228, 220, ${0.42 - t * 0.2})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(1.5, dotR), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHoopSwishOverlay(
    ctx: CanvasRenderingContext2D,
    ball: BasketballRenderView,
    camera: Camera25D
  ): void {
    if (!ball.hoop) return;
    if (ball.hoop.rimGlowTimer <= 0 && ball.hoop.netSwishTimer <= 0) return;

    const offset = camera.getRenderOffset();
    const rx = ball.hoop.rimX - offset.x;
    const ry = ball.hoop.rimScreenY - offset.y;
    if (rx < -80 || rx > GAME_CONFIG.LOGICAL_WIDTH + 80) return;

    ctx.save();
    if (ball.hoop.rimGlowTimer > 0) {
      const alpha = Math.min(1, ball.hoop.rimGlowTimer / 0.85);
      ctx.strokeStyle = `rgba(255, 216, 107, ${alpha * 0.9})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 34, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (ball.hoop.netSwishTimer > 0) {
      const swishT = ball.hoop.netSwishTimer / 0.65;
      const sway = Math.sin(swishT * Math.PI * 4) * 10 * swishT;
      ctx.strokeStyle = `rgba(255, 232, 168, ${swishT * 0.8})`;
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(rx + i * 11, ry + 4);
        ctx.quadraticCurveTo(rx + i * 8 + sway, ry + 28, rx + i * 5 + sway * 1.3, ry + 54);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawFloatingCallouts(
    ctx: CanvasRenderingContext2D,
    ball: BasketballRenderView,
    camera: Camera25D
  ): void {
    if (ball.callouts.length === 0) return;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';

    for (let i = 0; i < ball.callouts.length; i++) {
      const c = ball.callouts[i];
      const sp = camera.worldToScreen(c.x, c.y, c.z);
      const alpha = Math.min(1, c.life / Math.max(0.01, c.maxLife * 0.55));
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 9, 14, 0.92)';
      ctx.strokeText(c.text, sp.x, sp.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, sp.x, sp.y);
    }

    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    pool: ParticlePool,
    camera: Camera25D
  ): void {
    const particles = pool.getParticles();
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      const pos = camera.worldToScreen(p.x, p.y, p.z);
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSmokeEmberGlow(
    ctx: CanvasRenderingContext2D,
    ember: SmokeEmberRenderView,
    camera: Camera25D
  ): void {
    const pos = camera.worldToScreen(ember.x, ember.y, ember.z);
    const radius = ember.isLighting ? 34 : 18 + ember.intensity * 6;

    ctx.save();
    const grad = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, radius);
    if (ember.isLighting) {
      grad.addColorStop(0, 'rgba(255, 240, 175, 0.92)');
      grad.addColorStop(0.35, 'rgba(255, 162, 54, 0.52)');
      grad.addColorStop(1, 'rgba(255, 92, 24, 0)');
    } else {
      grad.addColorStop(0, `rgba(255, 196, 110, ${0.88 * ember.intensity})`);
      grad.addColorStop(0.32, `rgba(255, 76, 36, ${0.58 * ember.intensity})`);
      grad.addColorStop(1, 'rgba(220, 40, 20, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp hot cherry core pinpoint
    ctx.fillStyle = ember.isLighting ? '#fff4cc' : '#ff6838';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, ember.isLighting ? 3.2 : 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPerspective2DFrame(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    blend: number
  ): void {
    const barH = Math.round(18 * blend);
    if (barH <= 0) return;
    ctx.save();
    ctx.fillStyle = `rgba(8, 7, 11, ${0.78 * blend})`;
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);
    ctx.restore();
  }

  /**
   * Diegetic heavyweight combat readability cue for the Velvet Room Doorman:
   * bold gold-crimson shoulder barge impact arc & charge speed streaks during Shoulder Shove.
   */
  private drawDoormanCombatCues(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    screenX: number,
    screenY: number,
    renderedHeight: number,
    fadeAlpha: number
  ): void {
    const isShoveWindup =
      entity.ai?.behaviorState === 'windup' && entity.ai?.queuedMoveId === 'doorman_shoulder_shove';
    const isShoving = entity.combat.activeMoveId === 'doorman_shoulder_shove';
    if (!isShoveWindup && !isShoving) return;

    const facing = entity.facing;
    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    ctx.translate(Math.round(screenX), Math.round(screenY - renderedHeight * 0.54));
    ctx.scale(facing, 1);

    if (isShoveWindup) {
      // Heavy amber-gold telegraph flare at his leading shoulder
      const glow = ctx.createRadialGradient(14, -8, 2, 14, -8, 28);
      glow.addColorStop(0, 'rgba(255, 240, 194, 0.92)');
      glow.addColorStop(0.45, 'rgba(224, 158, 62, 0.55)');
      glow.addColorStop(1, 'rgba(184, 34, 42, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(14, -8, 28, 0, Math.PI * 2);
      ctx.fill();
    } else if (
      entity.combat.moveElapsed >= 0.14 &&
      entity.combat.moveElapsed <= 0.46
    ) {
      const t = Math.max(0, Math.min(1, (entity.combat.moveElapsed - 0.14) / 0.32));
      const alpha = 1 - t;

      // Broad curved shoulder-impact shockwave crescent ahead of the Doorman
      ctx.strokeStyle = `rgba(247, 200, 101, ${0.88 * alpha})`;
      ctx.lineWidth = 6 * alpha + 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(26, -4, 54, -0.82, 0.82);
      ctx.stroke();

      ctx.strokeStyle = `rgba(210, 44, 58, ${0.65 * alpha})`;
      ctx.lineWidth = 3.2 * alpha + 1;
      ctx.beginPath();
      ctx.arc(16, -4, 62, -0.7, 0.7);
      ctx.stroke();

      // Heavy horizontal barge momentum lines behind his broad shoulders
      ctx.strokeStyle = `rgba(255, 224, 152, ${0.68 * alpha})`;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        const y = -28 + i * 24;
        ctx.beginPath();
        ctx.moveTo(-66 - i * 8, y);
        ctx.lineTo(-18 - i * 4, y);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /**
   * Velvet Room Grand Entrance — Right Archway & Next-Layered-Screen Slot:
   * - Keeps the archway hallway completely open & unobstructed.
   * - If `level.nextLayeredScreen.assetId` is registered, clips cleanly to the arched
   *   doorway and renders the next Velvet Lounge screen inside it.
   * - Adds theatrical Grand Showroom volumetric spotlight shimmer & subtle drift haze,
   *   plus a pulsing gold entrance cue once the two Doormen are defeated.
   */
  private drawVelvetArchwayLayer(ctx: CanvasRenderingContext2D, frame: RenderFrameContext): void {
    const slot = frame.level.nextLayeredScreen;
    if (!slot) return;

    const offset = frame.camera.getRenderOffset();
    const b = slot.archwayBounds;
    const ax = b.x - offset.x;
    const ay = b.y - offset.y;
    const aw = b.width;
    const ah = b.height;
    const t = frame.velvetRoom.elapsed;

    // Trace the Grand Entrance arched hallway opening cleanly
    const traceArchPath = () => {
      const archCrownR = aw * 0.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay + ah);
      ctx.lineTo(ax, ay + archCrownR);
      ctx.quadraticCurveTo(ax + aw * 0.5, ay - archCrownR * 0.22, ax + aw, ay + archCrownR);
      ctx.lineTo(ax + aw, ay + ah);
      ctx.closePath();
    };

    ctx.save();
    traceArchPath();
    ctx.clip();

    // Optional next layered Velvet Lounge screen image composited right inside the empty archway
    if (slot.assetId) {
      const nextAsset = this.assets.getImage(slot.assetId);
      if (nextAsset) {
        ctx.drawImage(nextAsset.image, ax, ay, aw, ah);
      }
    }

    // Subtle theatrical Grand Showroom spotlight shimmer & ambient velvet-lounge haze
    const sway = Math.sin(t * 0.9) * 16;
    const beamGrad = ctx.createLinearGradient(ax + aw * 0.35 + sway, ay, ax + aw * 0.5, ay + ah);
    beamGrad.addColorStop(0, 'rgba(182, 214, 255, 0.11)');
    beamGrad.addColorStop(0.45, 'rgba(247, 198, 128, 0.06)');
    beamGrad.addColorStop(1, 'rgba(22, 12, 28, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(ax + aw * 0.18 + sway * 0.4, ay);
    ctx.lineTo(ax + aw * 0.56 + sway * 0.4, ay);
    ctx.lineTo(ax + aw * 0.92 + sway, ay + ah);
    ctx.lineTo(ax - aw * 0.08 + sway, ay + ah);
    ctx.closePath();
    ctx.fill();

    // Slow drifting theatrical stage smoke across the showroom background
    const hazeDrift = (t * 14) % 90;
    const haze = ctx.createRadialGradient(
      ax + aw * 0.48 + Math.sin(t * 0.65) * 24,
      ay + ah * 0.68,
      14,
      ax + aw * 0.5 + hazeDrift * 0.12,
      ay + ah * 0.72,
      aw * 0.68
    );
    haze.addColorStop(0, 'rgba(218, 214, 238, 0.09)');
    haze.addColorStop(1, 'rgba(218, 214, 238, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(ax, ay, aw, ah);

    ctx.restore();

    // When the Doormen are defeated (camera unlocked), gently highlight the open Showroom threshold
    const livingEnemies = frame.entities.some(
      (e) => e.kind === EntityKind.Enemy && !e.combat.isDead
    );
    if (!frame.camera.isLocked() && !livingEnemies && t > 1.0) {
      const pulse = (Math.sin(t * 4.5) + 1) * 0.5;
      const cx = ax + aw * 0.46;
      const cy = ay + ah - 118 + Math.sin(t * 5.2) * 4;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
      const label = `${slot.label ?? 'GRAND SHOWROOM'} ►`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 8, 14, 0.92)';
      ctx.strokeText(label, cx, cy);
      ctx.fillStyle = `rgba(255, 218, 122, ${0.78 + pulse * 0.22})`;
      ctx.fillText(label, cx, cy);
      ctx.restore();
    }
  }

  /**
   * Diegetic visual feedback for interactive Grand Entrance furniture & decor:
   * - Overhead crystal chandelier golden shimmer pulse
   * - Spiderweb glass cracks on the ornate gold wall mirror
   * - Rattled mahogany podium glint + startled comic exclamation over the Hostess
   * - Impact sheen & brass tilt cue on knocked stanchions
   */
  private drawVelvetRoomInteractiveOverlays(
    ctx: CanvasRenderingContext2D,
    velvet: VelvetRoomRenderView,
    camera: Camera25D
  ): void {
    const offset = camera.getRenderOffset();
    const t = velvet.elapsed;

    ctx.save();

    // 1. Overhead crystal chandelier warm golden ambient shimmer (amplifies on heavy combat hits)
    const baseGlow = 0.08 + Math.sin(t * 2.2) * 0.025 + velvet.chandelierShimmer * 0.28;
    const chX = 634 - offset.x;
    const chY = 78 - offset.y;
    const chGrad = ctx.createRadialGradient(chX, chY, 18, chX, chY, 235 + velvet.chandelierShimmer * 55);
    chGrad.addColorStop(0, `rgba(255, 232, 168, ${Math.min(0.48, baseGlow * 1.45)})`);
    chGrad.addColorStop(0.5, `rgba(240, 178, 86, ${Math.min(0.24, baseGlow * 0.7)})`);
    chGrad.addColorStop(1, 'rgba(240, 178, 86, 0)');
    ctx.fillStyle = chGrad;
    ctx.fillRect(chX - 300, 0, 600, 380);

    // 2. Interactive props visual state (cracked mirror, rattled podium, tipped stanchions)
    for (let i = 0; i < velvet.props.length; i++) {
      const prop = velvet.props[i];
      const px = prop.x - offset.x;
      const pz = prop.z - offset.y;

      if (prop.kind === 'mirror' && prop.crackStage > 0) {
        // Spiderweb glass fracture lines directly on the ornate gold wall mirror (x~266, y~326)
        const mx = 266 - offset.x;
        const my = 326 - offset.y;
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 246, 255, 0.88)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mx - 4, my - 4);
        ctx.lineTo(mx + 18, my - 38);
        ctx.moveTo(mx - 4, my - 4);
        ctx.lineTo(mx - 19, my - 26);
        ctx.moveTo(mx - 4, my - 4);
        ctx.lineTo(mx + 16, my + 32);
        ctx.moveTo(mx - 4, my - 4);
        ctx.lineTo(mx - 16, my + 24);
        if (prop.crackStage >= 2) {
          ctx.moveTo(mx + 6, my - 18);
          ctx.lineTo(mx - 17, my - 6);
          ctx.moveTo(mx - 8, my + 10);
          ctx.lineTo(mx + 18, my + 4);
          ctx.moveTo(mx - 4, my - 4);
          ctx.lineTo(mx + 2, my - 48);
          ctx.moveTo(mx - 4, my - 4);
          ctx.lineTo(mx - 4, my + 48);
        }
        ctx.stroke();

        // Crisp dark shadow crack edge for graphic-novel ink contrast
        ctx.strokeStyle = 'rgba(14, 12, 22, 0.72)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(mx - 3, my - 3);
        ctx.lineTo(mx + 19, my - 37);
        ctx.moveTo(mx - 3, my - 3);
        ctx.lineTo(mx + 17, my + 33);
        ctx.stroke();
        ctx.restore();
      }

      if (prop.shakeTimer > 0) {
        const shakeAlpha = Math.min(1, prop.shakeTimer / 0.42);
        const rippleR = 26 + (1 - shakeAlpha) * 34;
        ctx.save();
        ctx.strokeStyle = `rgba(247, 200, 101, ${shakeAlpha * 0.65})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(px, pz, rippleR, rippleR * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (prop.kind === 'stanchion' && prop.tipped) {
        // Subtle brass glint & crimson scuff mark on the black marble floor where the stanchion clanged
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 182, 82, 0.48)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - 14, pz + 2);
        ctx.lineTo(px + prop.tipDirection * 24, pz + 7);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Startled comic exclamation above the Reception Hostess when her podium gets slammed
    if (velvet.hostessStartleTimer > 0) {
      const alpha = Math.min(1, velvet.hostessStartleTimer / 0.45);
      const bob = Math.sin(velvet.hostessStartleTimer * 24) * 2.5;
      const hx = 556 - offset.x;
      const hy = 350 - offset.y + bob;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = '900 22px "Plus Jakarta Sans", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#120b14';
      ctx.strokeText('!', hx, hy);
      ctx.fillStyle = '#ffdf78';
      ctx.fillText('!', hx, hy);
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Inserts plush crimson braided velvet ropes & polished brass stanchions into the
   * foreground plane of The Velvet Room — Grand Entrance. Drawn AFTER all actors and
   * shadows so Richard and the Doormen fight visibly behind them for rich 2.5D depth.
   */
  private drawForegroundVelvetRopes(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    elapsed: number
  ): void {
    const offset = camera.getRenderOffset();
    const sway = Math.sin(elapsed * 1.4) * 1.6;

    // Foreground brass stanchion post anchors across the lower marble threshold
    // (Leaves a clean gap around x=815..1125 where the painted foreground velvet settee sits)
    const leftPosts = [
      { x: 42 - offset.x, baseY: 718 - offset.y, height: 102 },
      { x: 288 - offset.x, baseY: 720 - offset.y, height: 100 },
      { x: 536 - offset.x, baseY: 720 - offset.y, height: 100 },
      { x: 768 - offset.x, baseY: 719 - offset.y, height: 100 },
    ];
    const rightPosts = [
      { x: 1146 - offset.x, baseY: 719 - offset.y, height: 102 },
      { x: 1296 - offset.x, baseY: 718 - offset.y, height: 102 },
    ];

    const drawVelvetRopeSpan = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      sag: number
    ) => {
      const midX = (x1 + x2) * 0.5;
      const midY = (y1 + y2) * 0.5 + sag + sway;

      // Soft cast shadow on foreground floor beneath rope
      ctx.save();
      ctx.strokeStyle = 'rgba(6, 4, 10, 0.34)';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1 + 14);
      ctx.quadraticCurveTo(midX, midY + 14, x2, y2 + 14);
      ctx.stroke();

      // Heavy graphic-novel dark ink outer silhouette
      ctx.strokeStyle = '#12080e';
      ctx.lineWidth = 13.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, midY, x2, y2);
      ctx.stroke();

      // Deep plush burgundy-crimson velvet body
      ctx.strokeStyle = '#730f25';
      ctx.lineWidth = 9.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, midY, x2, y2);
      ctx.stroke();

      // Warm chandelier-lit ruby velvet upper sheen
      ctx.strokeStyle = '#be2542';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - 1.6);
      ctx.quadraticCurveTo(midX, midY - 1.8, x2, y2 - 1.6);
      ctx.stroke();

      // Subtle braided-cord highlight dashes along the velvet rope
      ctx.strokeStyle = 'rgba(255, 168, 178, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 9]);
      ctx.beginPath();
      ctx.moveTo(x1 + 8, y1 - 2.2);
      ctx.quadraticCurveTo(midX, midY - 2.4, x2 - 8, y2 - 2.2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Polished brass end-clasp ferrules gripping each post ring
      const drawClasp = (cx: number, cy: number, dir: number) => {
        ctx.fillStyle = '#d9a441';
        ctx.strokeStyle = '#140b0c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(cx + (dir > 0 ? 1 : -11), cy - 5, 10, 10, 2);
        ctx.fill();
        ctx.stroke();
      };
      drawClasp(x1, y1, 1);
      drawClasp(x2, y2, -1);
      ctx.restore();
    };

    const drawBrassStanchion = (px: number, baseY: number, height: number) => {
      const topY = baseY - height;
      ctx.save();

      // Ground contact shadow under weighted brass base
      ctx.fillStyle = 'rgba(6, 4, 10, 0.56)';
      ctx.beginPath();
      ctx.ellipse(px, baseY + 1, 25, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Weighted domed circular brass pedestal
      const baseGrad = ctx.createLinearGradient(px - 22, baseY - 10, px + 22, baseY);
      baseGrad.addColorStop(0, '#6e4c17');
      baseGrad.addColorStop(0.32, '#f5d27b');
      baseGrad.addColorStop(0.62, '#c89236');
      baseGrad.addColorStop(1, '#4f340e');
      ctx.fillStyle = baseGrad;
      ctx.strokeStyle = '#140b0e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(px, baseY - 3, 21, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tall cylindrical polished brass shaft
      const shaftGrad = ctx.createLinearGradient(px - 6, topY, px + 6, topY);
      shaftGrad.addColorStop(0, '#5d3d12');
      shaftGrad.addColorStop(0.35, '#fae096');
      shaftGrad.addColorStop(0.65, '#c68f33');
      shaftGrad.addColorStop(1, '#472d0b');
      ctx.fillStyle = shaftGrad;
      ctx.beginPath();
      ctx.roundRect(px - 5.5, topY + 11, 11, height - 15, 2);
      ctx.fill();
      ctx.stroke();

      // Rope-hook collar ring
      ctx.fillStyle = '#e8ba58';
      ctx.beginPath();
      ctx.roundRect(px - 8.5, topY + 15, 17, 7, 3);
      ctx.fill();
      ctx.stroke();

      // Ornate spherical brass ball finial on top
      const ballGrad = ctx.createRadialGradient(px - 3, topY + 4, 1.5, px, topY + 7, 10.5);
      ballGrad.addColorStop(0, '#fff2c2');
      ballGrad.addColorStop(0.45, '#e5b24d');
      ballGrad.addColorStop(1, '#5c3c11');
      ctx.fillStyle = ballGrad;
      ctx.beginPath();
      ctx.arc(px, topY + 7, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    // Draw sagging crimson velvet rope spans first, then stanchion posts cleanly over rope hooks
    drawVelvetRopeSpan(-20 - offset.x, leftPosts[0].baseY - leftPosts[0].height + 19, leftPosts[0].x, leftPosts[0].baseY - leftPosts[0].height + 19, 18);
    for (let i = 0; i < leftPosts.length - 1; i++) {
      const a = leftPosts[i];
      const b = leftPosts[i + 1];
      drawVelvetRopeSpan(
        a.x,
        a.baseY - a.height + 19,
        b.x,
        b.baseY - b.height + 19,
        42
      );
    }
    drawVelvetRopeSpan(
      rightPosts[0].x,
      rightPosts[0].baseY - rightPosts[0].height + 19,
      rightPosts[1].x,
      rightPosts[1].baseY - rightPosts[1].height + 19,
      32
    );

    for (let i = 0; i < leftPosts.length; i++) {
      drawBrassStanchion(leftPosts[i].x, leftPosts[i].baseY, leftPosts[i].height);
    }
    drawBrassStanchion(rightPosts[0].x, rightPosts[0].baseY, rightPosts[0].height);
  }

  /**
   * VELVET ROOM — SCREEN 2: GRAND SHOWROOM (Stage without Dancers + Live Club Ambience)
   * - Cleanly replaces the inner stage bay behind the proscenium with pleated heavy
   *   crimson velvet curtains so ZERO dancers appear on stage.
   * - Renders 3 gleaming brass dance poles mounted into circular floor flanges on the
   *   elevated wooden stage deck.
   * - Animates sweeping purple, electric blue, and crimson volumetric spotlights,
   *   DJ booth glow, warm background table lamp flicker, and curtain/booth ambush flashes.
   */
  private drawShowroomStageBackdrop(
    ctx: CanvasRenderingContext2D,
    showroom: ShowroomRenderView,
    camera: Camera25D
  ): void {
    const offset = camera.getRenderOffset();
    const t = showroom.elapsed;

    ctx.save();

    // 1. Cleanly paint over the inner stage dancer area with lush pleated heavy red velvet curtains
    //    matching the exact proscenium geometry of 1795864389001_c1e4a3db.jpg
    const stageLeft = 934 - offset.x;
    const stageRight = 1244 - offset.x;
    const stageTop = 128 - offset.y;
    const deckLeftY = 394 - offset.y;
    const deckRightY = 444 - offset.y;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(stageLeft, stageTop + 26);
    ctx.quadraticCurveTo(stageLeft + 150, stageTop - 22, stageRight, stageTop - 6);
    ctx.lineTo(stageRight, deckRightY + 14);
    ctx.lineTo(stageLeft, deckLeftY + 10);
    ctx.closePath();
    ctx.clip();

    // Deep theatrical velvet backdrop gradient
    const backGrad = ctx.createLinearGradient(stageLeft, stageTop, stageLeft, deckRightY + 10);
    backGrad.addColorStop(0, '#1e0713');
    backGrad.addColorStop(0.35, '#4c0d22');
    backGrad.addColorStop(0.75, '#681129');
    backGrad.addColorStop(1, '#2b0916');
    ctx.fillStyle = backGrad;
    ctx.fillRect(stageLeft - 4, stageTop - 30, stageRight - stageLeft + 12, deckRightY - stageTop + 55);

    // Rich hand-inked pleated vertical heavy red velvet curtain drapes
    const foldCount = 13;
    const foldW = (stageRight - stageLeft) / foldCount;
    for (let i = 0; i < foldCount; i++) {
      const fx = stageLeft + i * foldW;
      const sway = Math.sin(t * 1.1 + i * 0.7) * (1.2 + showroom.curtainWaveFlash * 5.5);
      const foldGrad = ctx.createLinearGradient(fx, 0, fx + foldW, 0);
      foldGrad.addColorStop(0, 'rgba(18, 4, 12, 0.72)');
      foldGrad.addColorStop(0.32, 'rgba(138, 22, 48, 0.58)');
      foldGrad.addColorStop(0.55, 'rgba(176, 36, 64, 0.44)');
      foldGrad.addColorStop(1, 'rgba(14, 3, 10, 0.78)');
      ctx.fillStyle = foldGrad;
      ctx.beginPath();
      ctx.moveTo(fx, stageTop - 20);
      ctx.lineTo(fx + foldW + 1, stageTop - 20);
      ctx.lineTo(fx + foldW + sway + 1, deckRightY + 16);
      ctx.lineTo(fx + sway, deckRightY + 16);
      ctx.closePath();
      ctx.fill();

      // Comic ink pleat crease line
      ctx.strokeStyle = 'rgba(12, 4, 10, 0.62)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fx, stageTop - 16);
      ctx.lineTo(fx + sway, deckRightY + 12);
      ctx.stroke();
    }

    // Upper draped velvet valance shadow softening the top seam
    const topShadow = ctx.createLinearGradient(0, stageTop - 10, 0, stageTop + 64);
    topShadow.addColorStop(0, 'rgba(10, 4, 12, 0.85)');
    topShadow.addColorStop(1, 'rgba(10, 4, 12, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(stageLeft, stageTop - 10, stageRight - stageLeft, 74);

    // Polished warm wood elevated stage deck surface (clean, empty, NO dancers!)
    const deckGrad = ctx.createLinearGradient(stageLeft, deckLeftY - 14, stageRight, deckRightY + 34);
    deckGrad.addColorStop(0, '#995338');
    deckGrad.addColorStop(0.45, '#be6c47');
    deckGrad.addColorStop(0.85, '#8c4435');
    deckGrad.addColorStop(1, '#582429');
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.moveTo(stageLeft, deckLeftY - 8);
    ctx.lineTo(stageRight, deckRightY - 12);
    ctx.lineTo(stageRight, deckRightY + 26);
    ctx.lineTo(stageLeft, deckLeftY + 22);
    ctx.closePath();
    ctx.fill();

    // Subtle wooden deck plank lines & spotlight reflection sheen
    ctx.strokeStyle = 'rgba(26, 10, 14, 0.42)';
    ctx.lineWidth = 1.2;
    for (let p = 1; p <= 4; p++) {
      const f = p / 5;
      ctx.beginPath();
      ctx.moveTo(stageLeft, deckLeftY - 8 + f * 26);
      ctx.lineTo(stageRight, deckRightY - 12 + f * 32);
      ctx.stroke();
    }

    ctx.restore();

    // 2. Three gleaming brass dance poles rising from the elevated stage deck to the top rigging
    const poles = [
      { x: 984 - offset.x, topY: 132 - offset.y, baseY: 406 - offset.y },
      { x: 1104 - offset.x, topY: 96 - offset.y, baseY: 432 - offset.y },
      { x: 1206 - offset.x, topY: 112 - offset.y, baseY: 454 - offset.y },
    ];

    for (let i = 0; i < poles.length; i++) {
      const pole = poles[i];
      // Circular polished brass stage floor flange
      ctx.fillStyle = '#c89236';
      ctx.strokeStyle = '#14090d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pole.x, pole.baseY, 18, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffe29c';
      ctx.beginPath();
      ctx.ellipse(pole.x, pole.baseY - 1.5, 10, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Vertical brushed-brass dance pole shaft
      const poleGrad = ctx.createLinearGradient(pole.x - 4, pole.topY, pole.x + 4, pole.topY);
      poleGrad.addColorStop(0, '#5a3a10');
      poleGrad.addColorStop(0.35, '#fff0ba');
      poleGrad.addColorStop(0.68, '#d49d3f');
      poleGrad.addColorStop(1, '#462a0b');
      ctx.fillStyle = poleGrad;
      ctx.strokeStyle = '#14090e';
      ctx.lineWidth = 1.6;
      ctx.fillRect(pole.x - 3.6, pole.topY, 7.2, pole.baseY - pole.topY);
      ctx.strokeRect(pole.x - 3.6, pole.topY, 7.2, pole.baseY - pole.topY);
    }

    // 3. Animated sweeping purple, electric blue, and crimson volumetric spotlights across the stage & floor
    const spots = [
      {
        sx: 1038 - offset.x,
        sy: 116 - offset.y,
        tx: 992 + Math.sin(t * 1.1) * 44 - offset.x,
        ty: 438 - offset.y,
        spread: 66,
        inner: 'rgba(188, 86, 255, 0.24)',
        pool: 'rgba(188, 86, 255, 0.3)',
      },
      {
        sx: 1152 - offset.x,
        sy: 102 - offset.y,
        tx: 1120 + Math.cos(t * 0.95) * 48 - offset.x,
        ty: 458 - offset.y,
        spread: 72,
        inner: 'rgba(84, 178, 255, 0.24)',
        pool: 'rgba(84, 178, 255, 0.3)',
      },
      {
        sx: 966 - offset.x,
        sy: 68 - offset.y,
        tx: 1054 + Math.sin(t * 1.35 + 1.4) * 52 - offset.x,
        ty: 452 - offset.y,
        spread: 76,
        inner: 'rgba(244, 58, 96, 0.22)',
        pool: 'rgba(244, 58, 96, 0.28)',
      },
    ];

    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const beamGrad = ctx.createLinearGradient(s.sx, s.sy, s.tx, s.ty);
      beamGrad.addColorStop(0, s.inner);
      beamGrad.addColorStop(0.75, s.inner.replace('0.24', '0.1').replace('0.22', '0.09'));
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(s.sx - 8, s.sy);
      ctx.lineTo(s.sx + 8, s.sy);
      ctx.lineTo(s.tx + s.spread, s.ty);
      ctx.lineTo(s.tx - s.spread, s.ty);
      ctx.closePath();
      ctx.fill();

      // Glowing oval spotlight pool on the elevated stage boards
      const poolGrad = ctx.createRadialGradient(s.tx, s.ty - 14, 6, s.tx, s.ty - 14, s.spread);
      poolGrad.addColorStop(0, s.pool);
      poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(s.tx, s.ty - 14, s.spread, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Live DJ booth deck pulse & warm background patron table lamp shimmer
    const djPulse = 0.22 + (Math.sin(t * 7.2) + 1) * 0.14;
    const djX = 788 - offset.x;
    const djY = 358 - offset.y;
    const djGlow = ctx.createRadialGradient(djX, djY, 4, djX, djY, 54);
    djGlow.addColorStop(0, `rgba(130, 198, 255, ${djPulse})`);
    djGlow.addColorStop(0.55, `rgba(182, 88, 255, ${djPulse * 0.55})`);
    djGlow.addColorStop(1, 'rgba(182, 88, 255, 0)');
    ctx.fillStyle = djGlow;
    ctx.beginPath();
    ctx.arc(djX, djY, 54, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm candlelight pulse on background curved booth & patron cocktail tables
    const bgLampSpots = [
      { x: 396 - offset.x, y: 406 - offset.y },
      { x: 584 - offset.x, y: 408 - offset.y },
      { x: 646 - offset.x, y: 394 - offset.y },
    ];
    const lampAlpha = 0.14 + Math.sin(t * 4.4) * 0.04;
    for (let i = 0; i < bgLampSpots.length; i++) {
      const lp = bgLampSpots[i];
      const lg = ctx.createRadialGradient(lp.x, lp.y, 2, lp.x, lp.y, 34);
      lg.addColorStop(0, `rgba(255, 224, 148, ${lampAlpha * 1.4})`);
      lg.addColorStop(1, 'rgba(255, 168, 66, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Curtain & Booth emergence ambush highlight pulses when enemies rush in
    if (showroom.curtainWaveFlash > 0.02) {
      const a = Math.min(1, showroom.curtainWaveFlash) * 0.34;
      const cg = ctx.createRadialGradient(1080 - offset.x, 340 - offset.y, 18, 1080 - offset.x, 340 - offset.y, 175);
      cg.addColorStop(0, `rgba(255, 72, 112, ${a})`);
      cg.addColorStop(1, 'rgba(255, 72, 112, 0)');
      ctx.fillStyle = cg;
      ctx.fillRect(stageLeft - 20, stageTop - 20, stageRight - stageLeft + 40, deckRightY - stageTop + 60);
    }
    if (showroom.boothWaveFlash > 0.02) {
      const a = Math.min(1, showroom.boothWaveFlash) * 0.32;
      const bg = ctx.createRadialGradient(420 - offset.x, 456 - offset.y, 14, 420 - offset.x, 456 - offset.y, 160);
      bg.addColorStop(0, `rgba(190, 96, 255, ${a})`);
      bg.addColorStop(1, 'rgba(190, 96, 255, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(250 - offset.x, 320 - offset.y, 360, 220);
    }

    // Furniture slam floor ripples (booths, DJ booth, champagne stations)
    for (let i = 0; i < showroom.furnitureZones.length; i++) {
      const fz = showroom.furnitureZones[i];
      if (fz.shakeTimer <= 0) continue;
      const a = Math.min(1, fz.shakeTimer / 0.48);
      const r = 28 + (1 - a) * 42;
      ctx.strokeStyle = `rgba(255, 214, 120, ${a * 0.65})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(fz.x - offset.x, fz.z - offset.y, r, r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Renders a depth-sorted interactive midground round cocktail table (upright or overturned)
   * right inside the main Grand Showroom combat floor.
   */
  private drawShowroomMidgroundTable(
    ctx: CanvasRenderingContext2D,
    table: ShowroomTable,
    camera: Camera25D,
    elapsed: number
  ): void {
    const pos = camera.worldToScreen(table.x, 0, table.z);
    const sx = Math.round(pos.x);
    const sy = Math.round(pos.y);

    ctx.save();

    // Ground contact shadow beneath the cocktail table
    ctx.fillStyle = 'rgba(7, 5, 12, 0.56)';
    ctx.beginPath();
    ctx.ellipse(
      sx + (table.overturned ? table.tiltDirection * 24 : 0),
      sy + 2,
      table.overturned ? 58 : 44,
      14,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Apply smooth overturning rotation around the table base when flipped
    ctx.translate(sx, sy);
    if (table.shakeTimer > 0 && !table.overturned) {
      ctx.translate(Math.sin(elapsed * 55) * 3, 0);
    }
    if (table.tiltProgress > 0) {
      const ease = 1 - Math.pow(1 - table.tiltProgress, 3);
      ctx.translate(table.tiltDirection * ease * 18, -ease * 12);
      ctx.rotate(table.tiltDirection * ease * 1.44);
    }

    // Cast-iron pedestal base & vertical column
    ctx.fillStyle = '#241c28';
    ctx.strokeStyle = '#0e0911';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -3, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#362a3a';
    ctx.fillRect(-5, -56, 10, 53);
    ctx.strokeRect(-5, -56, 10, 53);

    // Velvet-draped linen tablecloth skirt (crimson trim + ivory drape)
    const clothGrad = ctx.createLinearGradient(-44, -60, 44, -18);
    clothGrad.addColorStop(0, '#7c1934');
    clothGrad.addColorStop(0.5, '#a82346');
    clothGrad.addColorStop(1, '#581025');
    ctx.fillStyle = clothGrad;
    ctx.beginPath();
    ctx.moveTo(-42, -56);
    ctx.lineTo(42, -56);
    ctx.lineTo(36, -16);
    ctx.quadraticCurveTo(0, -8, -36, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold braided trim hem around tablecloth
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-36, -19);
    ctx.quadraticCurveTo(0, -11, 36, -19);
    ctx.stroke();

    // Round tabletop surface (ivory linen top with warm spotlight highlight)
    const topGrad = ctx.createRadialGradient(-10, -61, 4, 0, -56, 46);
    topGrad.addColorStop(0, '#f5ebd8');
    topGrad.addColorStop(0.7, '#d9c7b2');
    topGrad.addColorStop(1, '#a99186');
    ctx.fillStyle = topGrad;
    ctx.strokeStyle = '#120a12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -56, 44, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tabletop props when upright (glowing amber lamp & chilled champagne bottle)
    if (!table.overturned) {
      if (table.hasLamp) {
        // Warm brass cocktail table lamp
        ctx.fillStyle = '#c89236';
        ctx.fillRect(-3, -72, 6, 14);
        ctx.fillStyle = '#ffd984';
        ctx.strokeStyle = '#140b10';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-10, -70);
        ctx.lineTo(-6, -86);
        ctx.lineTo(6, -86);
        ctx.lineTo(10, -70);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Soft warm lamp glow halo
        const glow = ctx.createRadialGradient(0, -76, 2, 0, -76, 32);
        glow.addColorStop(0, `rgba(255, 224, 140, ${0.34 + Math.sin(elapsed * 5 + table.x) * 0.06})`);
        glow.addColorStop(1, 'rgba(255, 174, 70, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -76, 32, 0, Math.PI * 2);
        ctx.fill();
      }
      if (table.hasBottle) {
        // Dark emerald champagne bottle with gold foil neck sitting on the table
        const bx = table.hasLamp ? 18 : 2;
        ctx.fillStyle = '#1f4f32';
        ctx.strokeStyle = '#0d0910';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(bx - 5, -75, 10, 18, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e5b84b';
        ctx.fillRect(bx - 2.6, -84, 5.2, 10);
        ctx.strokeRect(bx - 2.6, -84, 5.2, 10);
      }
    }

    ctx.restore();
  }

  /**
   * Renders pickupable, held, or spinning thrown Champagne Bottles & Club Chairs
   * inside the Grand Showroom.
   */
  private drawShowroomWeapon(
    ctx: CanvasRenderingContext2D,
    weapon: ShowroomWeaponItem,
    camera: Camera25D,
    elapsed: number
  ): void {
    const pos = camera.worldToScreen(weapon.position.x, weapon.position.y, weapon.position.z);
    const sx = Math.round(pos.x);
    const sy = Math.round(pos.y);

    ctx.save();

    // Ground shadow + subtle golden interactive glint when lying on the floor
    if (weapon.state === 'ground') {
      const groundPos = camera.worldToScreen(weapon.position.x, 0, weapon.position.z);
      ctx.fillStyle = 'rgba(8, 5, 12, 0.5)';
      ctx.beginPath();
      ctx.ellipse(groundPos.x, groundPos.y + 1, weapon.kind === 'chair' ? 24 : 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const glint = 0.25 + (Math.sin(elapsed * 5.5 + weapon.position.x * 0.05) + 1) * 0.16;
      const aura = ctx.createRadialGradient(sx, sy - 14, 2, sx, sy - 14, 28);
      aura.addColorStop(0, `rgba(255, 222, 128, ${glint})`);
      aura.addColorStop(1, 'rgba(255, 222, 128, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(sx, sy - 14, 28, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(sx, sy - (weapon.state === 'ground' ? 12 : 0));
    if (weapon.state === 'thrown' || weapon.state === 'ground') {
      ctx.rotate(weapon.spinAngle);
    } else if (weapon.state === 'held') {
      ctx.scale(weapon.facing, 1);
      ctx.rotate(weapon.kind === 'chair' ? -0.22 : -0.35);
    }

    if (weapon.kind === 'bottle') {
      // Comic-ink illustrated emerald champagne bottle with gold foil neck
      ctx.fillStyle = '#1f5e3b';
      ctx.strokeStyle = '#0e0a12';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-7, -10, 14, 24, 4);
      ctx.fill();
      ctx.stroke();

      // Gold foil neck & cork
      ctx.fillStyle = '#ebb94d';
      ctx.fillRect(-3.6, -24, 7.2, 15);
      ctx.strokeRect(-3.6, -24, 7.2, 15);

      // Cream & gold bottle label
      ctx.fillStyle = '#f5e7c4';
      ctx.fillRect(-5.5, -2, 11, 9);
      ctx.fillStyle = '#a8223d';
      ctx.fillRect(-4, 1, 8, 3);
    } else {
      // Velvet Lounge Club Chair (mahogany frame + plush burgundy seat & backrest)
      ctx.strokeStyle = '#0f0912';
      ctx.lineWidth = 2.2;

      // Wooden chair legs
      ctx.fillStyle = '#4c2618';
      ctx.fillRect(-16, 2, 5, 22);
      ctx.strokeRect(-16, 2, 5, 22);
      ctx.fillRect(11, 2, 5, 22);
      ctx.strokeRect(11, 2, 5, 22);

      // Curved mahogany backrest frame & crimson velvet cushion
      ctx.fillStyle = '#5c2d1c';
      ctx.beginPath();
      ctx.roundRect(-17, -34, 12, 38, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#991b38';
      ctx.beginPath();
      ctx.roundRect(-14, -30, 8, 26, 3);
      ctx.fill();

      // Plush burgundy velvet seat cushion
      ctx.fillStyle = '#a61f3d';
      ctx.beginPath();
      ctx.roundRect(-18, -4, 36, 10, 3);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawShowroomPickupPrompt(
    ctx: CanvasRenderingContext2D,
    prompt: { text: string; x: number; y: number; z: number },
    camera: Camera25D,
    elapsed: number
  ): void {
    const sp = camera.worldToScreen(prompt.x, prompt.y, prompt.z);
    const bob = Math.sin(elapsed * 7) * 3;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10, 8, 14, 0.94)';
    ctx.strokeText(prompt.text, sp.x, sp.y + bob);
    ctx.fillStyle = '#ffe08a';
    ctx.fillText(prompt.text, sp.x, sp.y + bob);
    ctx.restore();
  }

  /**
   * Renders the foreground cocktail tables, burgundy velvet bistro chairs, chilled chrome
   * champagne ice buckets, and tufted ruby booth rim AFTER all actors & shadows so
   * Richard and enemies brawl visibly behind the foreground tables for rich 2.5D depth.
   */
  private drawForegroundShowroomTables(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    elapsed: number
  ): void {
    const offset = camera.getRenderOffset();
    const lampFlicker = 0.32 + Math.sin(elapsed * 4.2) * 0.05;

    ctx.save();

    // Helper: Foreground Velvet Bistro Chair silhouette (crisp dark comic ink + burgundy upholstery)
    const drawFgChair = (cx: number, topY: number, scaleX = 1) => {
      ctx.save();
      ctx.translate(cx, topY);
      ctx.scale(scaleX, 1);

      // Mahogany backrest oval frame
      ctx.fillStyle = '#3b1c1c';
      ctx.strokeStyle = '#0c070e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 16, 26, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner deep crimson velvet backrest cushion
      const backGrad = ctx.createLinearGradient(-20, -12, 20, 44);
      backGrad.addColorStop(0, '#8d1c39');
      backGrad.addColorStop(1, '#430b1b');
      ctx.fillStyle = backGrad;
      ctx.beginPath();
      ctx.ellipse(0, 17, 20, 27, 0, 0, Math.PI * 2);
      ctx.fill();

      // Chair seat & legs extending to bottom edge
      ctx.fillStyle = '#5c1428';
      ctx.beginPath();
      ctx.roundRect(-28, 46, 56, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#271316';
      ctx.fillRect(-24, 68, 8, 66);
      ctx.fillRect(16, 68, 8, 66);
      ctx.restore();
    };

    // Helper: Foreground Round Cocktail Table with white linen or dark mahogany top & glowing amber lamp
    const drawFgRoundTable = (
      tx: number,
      topY: number,
      rx: number,
      ry: number,
      drapedWhite: boolean,
      withLamp: boolean
    ) => {
      ctx.save();
      ctx.translate(tx, topY);

      if (drapedWhite) {
        // Heavy draped white-lavender club tablecloth reaching to the bottom frame
        const clothGrad = ctx.createLinearGradient(-rx, 0, rx, 90);
        clothGrad.addColorStop(0, '#6a5b73');
        clothGrad.addColorStop(0.45, '#b6a5ba');
        clothGrad.addColorStop(1, '#4c3e54');
        ctx.fillStyle = clothGrad;
        ctx.strokeStyle = '#0d0810';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-rx, 0);
        ctx.lineTo(rx, 0);
        ctx.lineTo(rx * 1.05, 130);
        ctx.lineTo(-rx * 1.05, 130);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Top tabletop surface
        const topGrad = ctx.createRadialGradient(0, -2, 6, 0, 0, rx);
        topGrad.addColorStop(0, '#dfd0dc');
        topGrad.addColorStop(0.75, '#a28ea8');
        topGrad.addColorStop(1, '#6f5c78');
        ctx.fillStyle = topGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Dark mahogany cocktail table pedestal & polished wood tabletop
        ctx.fillStyle = '#2a1816';
        ctx.strokeStyle = '#0d080f';
        ctx.lineWidth = 2.6;
        ctx.fillRect(-8, 6, 16, 118);
        ctx.strokeRect(-8, 6, 16, 118);

        const woodGrad = ctx.createRadialGradient(-10, -4, 4, 0, 0, rx);
        woodGrad.addColorStop(0, '#996444');
        woodGrad.addColorStop(0.7, '#643a25');
        woodGrad.addColorStop(1, '#3b1e14');
        ctx.fillStyle = woodGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (withLamp) {
        // Brass stem + warm glowing amber lamp shade
        ctx.fillStyle = '#c89236';
        ctx.fillRect(-4, -22, 8, 20);
        ctx.fillStyle = '#ffdc82';
        ctx.strokeStyle = '#120a10';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, -18);
        ctx.lineTo(-9, -40);
        ctx.lineTo(9, -40);
        ctx.lineTo(14, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const glow = ctx.createRadialGradient(0, -28, 3, 0, -28, 52);
        glow.addColorStop(0, `rgba(255, 224, 138, ${lampFlicker})`);
        glow.addColorStop(1, 'rgba(255, 174, 70, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -28, 52, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    // Helper: Tall silver chrome champagne ice bucket stand in the foreground
    const drawFgChampagneBucket = (bx: number, topY: number, withBottle: boolean) => {
      ctx.save();
      ctx.translate(bx, topY);
      ctx.strokeStyle = '#0d0911';
      ctx.lineWidth = 2.4;

      // Chrome stand pole
      ctx.fillStyle = '#8b8ca4';
      ctx.fillRect(-4, 24, 8, 128);
      ctx.strokeRect(-4, 24, 8, 128);

      // Chilled bottle poking out of ice
      if (withBottle) {
        ctx.save();
        ctx.rotate(0.42);
        ctx.fillStyle = '#205936';
        ctx.fillRect(0, -28, 9, 26);
        ctx.strokeRect(0, -28, 9, 26);
        ctx.fillStyle = '#ecc056';
        ctx.fillRect(1.5, -34, 6, 9);
        ctx.restore();
      }

      // Silver ice bucket chalice
      const bucketGrad = ctx.createLinearGradient(-20, -6, 20, -6);
      bucketGrad.addColorStop(0, '#54566e');
      bucketGrad.addColorStop(0.38, '#dce2f5');
      bucketGrad.addColorStop(0.7, '#8d92ab');
      bucketGrad.addColorStop(1, '#3b3d52');
      ctx.fillStyle = bucketGrad;
      ctx.beginPath();
      ctx.moveTo(-21, -8);
      ctx.lineTo(21, -8);
      ctx.lineTo(15, 28);
      ctx.lineTo(-15, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crushed ice rim
      ctx.fillStyle = '#e8f3ff';
      ctx.beginPath();
      ctx.ellipse(0, -8, 20, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    // 1. Left foreground white-cloth cocktail table + warm lamp + flanking chairs
    drawFgChair(48 - offset.x, 608 - offset.y, 1);
    drawFgChair(306 - offset.x, 636 - offset.y, -1);
    drawFgRoundTable(164 - offset.x, 668 - offset.y, 96, 28, true, true);
    drawFgChair(116 - offset.x, 676 - offset.y, 1);

    // 2. Center-left champagne ice bucket stand
    drawFgChampagneBucket(368 - offset.x, 614 - offset.y, false);

    // 3. Center dark-wood foreground cocktail table + flanking velvet chairs
    drawFgChair(452 - offset.x, 608 - offset.y, 1);
    drawFgChair(706 - offset.x, 610 - offset.y, -1);
    drawFgRoundTable(564 - offset.x, 650 - offset.y, 64, 19, false, false);

    // 4. Center-right champagne ice bucket stand (with chilled bottle)
    drawFgChampagneBucket(770 - offset.x, 606 - offset.y, true);

    // 5. Right foreground white-cloth cocktail table + warm lamp behind tufted velvet VIP booth rim
    drawFgRoundTable(934 - offset.x, 662 - offset.y, 92, 26, true, true);

    // Foreground curved tufted ruby-velvet VIP booth rim framing bottom-right
    ctx.fillStyle = '#5e1129';
    ctx.strokeStyle = '#0e070f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(796 - offset.x, 722 - offset.y);
    ctx.lineTo(806 - offset.x, 678 - offset.y);
    ctx.quadraticCurveTo(966 - offset.x, 654 - offset.y, 1148 - offset.x, 692 - offset.y);
    ctx.lineTo(1160 - offset.x, 722 - offset.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold-trimmed wooden crest rail along the VIP foreground booth
    ctx.strokeStyle = '#cfa048';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(808 - offset.x, 678 - offset.y);
    ctx.quadraticCurveTo(966 - offset.x, 654 - offset.y, 1146 - offset.x, 692 - offset.y);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Opening Title Sequence:
   * 1. Pitch-dark midnight blue rainy street
   * 2. Neon pink "Confessions" sign flickers into view on the left
   * 3. Background (awning, rusted metal door with viewing slot, LIVE MUSIC brick wall) fades in
   * 4. Richard leans against the brick wall with the LIVE MUSIC poster smoothly smoking a cigarette
   * 5. Rain patters continuously in front of the neon sign and alley
   */
  private drawOpeningTitleScene(
    ctx: CanvasRenderingContext2D,
    frame: RenderFrameContext,
    W: number,
    H: number
  ): void {
    const title = frame.openingTitle;
    const panels = frame.level.backgroundPanels ?? [];
    const firstPanel = panels[0];
    const firstAsset = firstPanel ? this.assets.getImage(firstPanel.assetId) : undefined;

    // Base midnight darkness
    ctx.fillStyle = '#06070d';
    ctx.fillRect(0, 0, W, H);

    // 1. Background fade-in (Confessions alley exterior)
    if (firstAsset && title.bgReveal > 0.005) {
      ctx.save();
      ctx.globalAlpha = title.bgReveal;
      ctx.drawImage(firstAsset.image, 0, 0, W, H);
      ctx.restore();
    }

    // 2. Flickering Neon Pink "Confessions" sign on the left side (visible even before bgReveal)
    if (firstAsset && title.neonPower > 0.02) {
      ctx.save();
      // Feather-clipped region around the neon pink Confessions sign so it illuminates out of darkness
      ctx.beginPath();
      ctx.ellipse(264, 146, 224, 108, -0.05, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = Math.max(title.bgReveal, title.neonPower);
      ctx.drawImage(firstAsset.image, 0, 0, W, H);
      ctx.restore();

      // Atmospheric neon magenta halo casting soft pink glow into the dark blue rain
      ctx.save();
      const glow = ctx.createRadialGradient(264, 148, 22, 264, 168, 290);
      glow.addColorStop(0, `rgba(255, 70, 210, ${0.24 * title.neonPower})`);
      glow.addColorStop(0.55, `rgba(218, 42, 180, ${0.1 * title.neonPower})`);
      glow.addColorStop(1, 'rgba(180, 20, 140, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 620, 440);
      ctx.restore();
    }

    // 3. Richard leaning casually against the brick wall beside the LIVE MUSIC poster, smoking
    if (frame.wallLean.active && title.bgReveal > 0.04) {
      this.drawWallLeaningRichard(ctx, frame.wallLean, frame.camera, title.bgReveal);
    }

    // 4. Pattering night rain falling in front of the neon sign & street
    if (title.rainIntensity > 0.01) {
      this.drawTitleRain(ctx, W, H, title.elapsed, title.rainIntensity, title.neonPower);
    }
  }

  /**
   * Renders Richard leaning back against the brick wall (one foot braced on the wall,
   * one hand in pocket) with smooth frame crossfading for his arm raising/lowering,
   * fiery cherry ember glow, and silky curling smoke ribbons.
   */
  private drawWallLeaningRichard(
    ctx: CanvasRenderingContext2D,
    lean: WallLeanRenderView,
    camera: Camera25D,
    alpha: number
  ): void {
    const asset = this.assets.getImage(lean.assetId);
    const pos = camera.worldToScreen(lean.position.x, lean.position.y, lean.position.z);

    // Grounded contact shadow at his planted front boot & wall base
    ctx.save();
    ctx.globalAlpha = alpha * 0.62;
    ctx.fillStyle = '#05040a';
    ctx.beginPath();
    ctx.ellipse(pos.x - 4, pos.y + 1, 56, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (asset && asset.frames.length > 0) {
      const img = asset.image;
      const pivotX = asset.meta.pivotX ?? 0.5;
      const pivotY = asset.meta.pivotY ?? 1.0;
      const totalScale = lean.scale * (asset.renderScale || 1);

      const drawFrame = (frameIdx: number, frameAlpha: number) => {
        if (frameAlpha <= 0.005) return;
        const rect = asset.frames[Math.max(0, Math.min(frameIdx, asset.frames.length - 1))];
        ctx.save();
        ctx.globalAlpha = alpha * frameAlpha;
        ctx.translate(Math.round(pos.x), Math.round(pos.y));
        ctx.scale(totalScale, totalScale);
        ctx.drawImage(
          img,
          rect.x,
          rect.y,
          rect.width,
          rect.height,
          -rect.width * pivotX,
          -rect.height * pivotY,
          rect.width,
          rect.height
        );
        ctx.restore();
      };

      if (lean.blend <= 0.01 || lean.frameA === lean.frameB) {
        drawFrame(lean.frameA, 1);
      } else {
        // Crossfade between adjacent frames so Richard's arm raises & lowers smoothly
        drawFrame(lean.frameA, 1 - lean.blend);
        drawFrame(lean.frameB, lean.blend);
      }
    }

    // Flick-butt & stand-up intro sequence (Bottom row frames 5..9)
    if (lean.mode === 'flick_standup') {
      ctx.save();
      ctx.globalAlpha = alpha;

      if (lean.flickProgress < 0.34) {
        // Holding cigarette outstretched before flick (frames 5-6)
        const preT = lean.flickProgress / 0.34;
        const tipX = pos.x + 48 + preT * 10;
        const tipY = pos.y - 130 - preT * 12;
        const grad = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, 14);
        grad.addColorStop(0, 'rgba(255, 224, 152, 0.88)');
        grad.addColorStop(0.35, 'rgba(255, 86, 36, 0.52)');
        grad.addColorStop(1, 'rgba(220, 38, 18, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff6b35';
        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.0, 0, Math.PI * 2);
        ctx.fill();

        this.drawSmoothSmokeCurl(ctx, tipX, tipY - 3, lean.loopTime, 0.28 * alpha, 0.85);
      } else if (lean.flickProgress < 0.78) {
        // Lit cherry tip sailing forward on the flicked cigarette butt (frames 7-8)
        const arcT = (lean.flickProgress - 0.34) / 0.44;
        const buttX = pos.x + 56 + arcT * 52;
        const buttY = pos.y - 144 - Math.sin(arcT * Math.PI) * 18 + arcT * 26;
        const fade = Math.max(0, 1 - arcT * 0.45);
        const grad = ctx.createRadialGradient(buttX, buttY, 1, buttX, buttY, 16);
        grad.addColorStop(0, `rgba(255, 232, 166, ${0.95 * fade})`);
        grad.addColorStop(0.38, `rgba(255, 92, 34, ${0.6 * fade})`);
        grad.addColorStop(1, 'rgba(220, 38, 18, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(buttX, buttY, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff7b3d';
        ctx.beginPath();
        ctx.arc(buttX, buttY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      return;
    }

    // Smoking loop (Top row frames 0..4): ember tracks smoothly from waist hand up to lips
    const handTipX = pos.x + 36;
    const handTipY = pos.y - 134;
    const mouthTipX = pos.x + 22;
    const mouthTipY = pos.y - 208;
    const tipX = handTipX + (mouthTipX - handTipX) * lean.emberProgress;
    const tipY = handTipY + (mouthTipY - handTipY) * lean.emberProgress;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Warm fiery ember glow (brightens dramatically on inhale to light his jaw/fedora brim)
    if (lean.emberIntensity > 0.04) {
      const emberR = lean.emberAtMouth ? 26 : 13 + lean.emberIntensity * 5;
      const emberGrad = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, emberR);
      emberGrad.addColorStop(0, `rgba(255, 224, 148, ${0.9 * lean.emberIntensity})`);
      emberGrad.addColorStop(0.32, `rgba(255, 82, 34, ${0.58 * lean.emberIntensity})`);
      emberGrad.addColorStop(1, 'rgba(220, 38, 18, 0)');
      ctx.fillStyle = emberGrad;
      ctx.beginPath();
      ctx.arc(tipX, tipY, emberR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff6b35';
      ctx.beginPath();
      ctx.arc(tipX, tipY, lean.emberAtMouth ? 2.8 : 2.0, 0, Math.PI * 2);
      ctx.fill();

      // Smooth continuous curling wisp rising from the lit cigarette tip
      this.drawSmoothSmokeCurl(ctx, tipX, tipY - 3, lean.loopTime, 0.34 * alpha, 1.0);
    }

    // Rich billowing smooth smoke ribbon curling forward & up during his exhale (frame 4)
    if (lean.exhaleProgress > 0.01) {
      const exhaleFade =
        lean.exhaleProgress < 0.2
          ? lean.exhaleProgress / 0.2
          : Math.max(0, 1 - (lean.exhaleProgress - 0.55) / 0.45);
      const exOriginX = mouthTipX + 8;
      const exOriginY = mouthTipY - 2;
      this.drawSmoothExhalePlume(
        ctx,
        exOriginX,
        exOriginY,
        lean.exhaleProgress,
        lean.loopTime,
        exhaleFade * 0.62 * alpha
      );
    }

    ctx.restore();
  }

  private drawSmoothSmokeCurl(
    ctx: CanvasRenderingContext2D,
    originX: number,
    originY: number,
    time: number,
    opacity: number,
    scale: number
  ): void {
    if (opacity <= 0.01) return;
    ctx.save();
    for (let strand = 0; strand < 2; strand++) {
      const phase = time * 1.4 + strand * 2.1;
      const h = (58 + strand * 16) * scale;
      const sway1 = Math.sin(phase) * 11 * scale;
      const sway2 = Math.cos(phase * 0.85 + 0.9) * 18 * scale;
      const driftX = (14 + strand * 6) * scale;

      const grad = ctx.createLinearGradient(originX, originY, originX + driftX, originY - h);
      grad.addColorStop(0, `rgba(222, 224, 240, ${opacity * (strand === 0 ? 0.65 : 0.42)})`);
      grad.addColorStop(0.55, `rgba(218, 206, 232, ${opacity * 0.36})`);
      grad.addColorStop(1, 'rgba(200, 198, 224, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = (strand === 0 ? 3.2 : 5.2) * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.bezierCurveTo(
        originX + sway1,
        originY - h * 0.34,
        originX + driftX * 0.6 + sway2,
        originY - h * 0.72,
        originX + driftX + sway1 * 0.8,
        originY - h
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSmoothExhalePlume(
    ctx: CanvasRenderingContext2D,
    originX: number,
    originY: number,
    progress: number,
    time: number,
    opacity: number
  ): void {
    if (opacity <= 0.01) return;
    const reach = 26 + progress * 86;
    const rise = 24 + progress * 92;

    ctx.save();
    // Soft translucent curling smoke ribbon
    for (let layer = 0; layer < 3; layer++) {
      const w = (5 + layer * 4.5) * (0.65 + progress * 0.7);
      const sway = Math.sin(time * 2.1 + layer * 1.3) * (10 + layer * 5);
      const grad = ctx.createLinearGradient(
        originX,
        originY,
        originX + reach,
        originY - rise
      );
      grad.addColorStop(0, `rgba(232, 232, 245, ${opacity * (0.72 - layer * 0.18)})`);
      grad.addColorStop(0.55, `rgba(226, 204, 236, ${opacity * (0.48 - layer * 0.12)})`);
      grad.addColorStop(1, 'rgba(195, 198, 226, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.bezierCurveTo(
        originX + reach * 0.38,
        originY - rise * 0.18 + sway * 0.4,
        originX + reach * 0.68 + sway,
        originY - rise * 0.68,
        originX + reach + sway * 0.5,
        originY - rise
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTitleRain(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    elapsed: number,
    intensity: number,
    neonPower: number
  ): void {
    const dropCount = this.isMobilePerfMode ? 78 : 135;
    ctx.save();
    ctx.lineCap = 'round';

    for (let i = 0; i < dropCount; i++) {
      // Deterministic hash per drop so zero per-frame array allocations
      const h1 = ((i * 73856093) ^ (i * 19349663)) >>> 0;
      const h2 = ((i * 83492791) ^ 0x9e3779b9) >>> 0;
      const isForeground = i % 3 === 0;
      const speedY = isForeground ? 920 + (h1 % 220) : 640 + (h1 % 180);
      const speedX = -speedY * 0.16;
      const len = isForeground ? 26 + (h2 % 14) : 16 + (h2 % 10);

      const startX = (h1 % (W + 220)) - 40;
      const startY = h2 % (H + 140);
      const x = ((startX + elapsed * speedX) % (W + 220) + (W + 220)) % (W + 220) - 40;
      const y = ((startY + elapsed * speedY) % (H + 140) + (H + 140)) % (H + 140) - 60;

      // Rain passing in front of the neon pink Confessions sign catches pink light
      const nearSign = x > 30 && x < 510 && y > 20 && y < 380 && neonPower > 0.08;
      const dropAlpha = (isForeground ? 0.34 : 0.18) * intensity;

      ctx.strokeStyle = nearSign
        ? `rgba(255, 165, 232, ${Math.min(0.62, dropAlpha * (1.25 + neonPower * 0.7))})`
        : `rgba(176, 204, 242, ${dropAlpha})`;
      ctx.lineWidth = isForeground ? 1.35 : 0.9;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.16, y + len);
      ctx.stroke();

      // Subtle wet pavement splash rings in foreground
      if (isForeground && y > 625 && y < 712) {
        const splashPhase = ((y - 625) % 24) / 24;
        const splashR = 2 + splashPhase * 7;
        ctx.strokeStyle =
          x < 520
            ? `rgba(255, 132, 224, ${(1 - splashPhase) * 0.28 * intensity * Math.max(0.25, neonPower)})`
            : `rgba(155, 190, 236, ${(1 - splashPhase) * 0.22 * intensity})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(x, y, splashR, splashR * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawStageGuidesOverlay(
    ctx: CanvasRenderingContext2D,
    frame: RenderFrameContext,
    W: number,
    H: number
  ): void {
    ctx.save();

    // Active combat hitboxes
    for (let i = 0; i < frame.activeHitboxes.length; i++) {
      const hb = frame.activeHitboxes[i].box;
      const topLeft = frame.camera.worldToScreen(hb.x, hb.y + hb.height, hb.z);
      ctx.strokeStyle = GAME_CONFIG.PALETTE.crimson;
      ctx.fillStyle = 'rgba(200, 58, 50, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(topLeft.x, topLeft.y, hb.width, hb.height);
      ctx.strokeRect(topLeft.x, topLeft.y, hb.width, hb.height);
    }

    // Camera deadzone center guide
    const dzHalf = GAME_CONFIG.CAMERA_DEADZONE_X;
    ctx.strokeStyle = 'rgba(201, 162, 91, 0.16)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.strokeRect(W * 0.5 - dzHalf, 88, dzHalf * 2, H - 176);
    ctx.setLineDash([]);

    // Camera lock indicator frame if locked
    const lockBounds = frame.camera.getLockBounds();
    if (lockBounds) {
      ctx.strokeStyle = 'rgba(200, 58, 50, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, W - 20, H - 20);
    }

    ctx.restore();
  }

  private drawVignette(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    if (!this.vignetteCanvas && typeof document !== 'undefined') {
      const vw = 320;
      const vh = 180;
      const c = document.createElement('canvas');
      c.width = vw;
      c.height = vh;
      const vctx = c.getContext('2d');
      if (vctx) {
        const vig = vctx.createRadialGradient(
          vw * 0.5,
          vh * 0.5,
          vw * 0.34,
          vw * 0.5,
          vh * 0.5,
          vw * 0.72
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(6, 5, 8, 0.52)');
        vctx.fillStyle = vig;
        vctx.fillRect(0, 0, vw, vh);
        this.vignetteCanvas = c;
      }
    }
    if (this.vignetteCanvas) {
      ctx.drawImage(this.vignetteCanvas, 0, 0, W, H);
    }
  }
}
