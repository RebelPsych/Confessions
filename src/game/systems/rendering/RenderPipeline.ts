import { AssetRegistry } from '../../core/AssetRegistry';
import { GAME_CONFIG } from '../../core/constants';
import { GameEntity } from '../../core/Entity';
import { EntityKind } from '../../core/types';
import { AnimationSystem } from '../animation/AnimationSystem';
import { ActiveHitboxView } from '../combat/CombatTypes';
import { RaccoonRenderView } from '../events/RaccoonSequence';
import { BasketballRenderView } from '../events/BasketballSystem';
import {
  BackgroundPanelDefinition,
  LevelDefinition,
  ParallaxLayerDefinition,
  StagePortalDefinition,
} from '../levels/LevelTypes';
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
  smokeEmber: SmokeEmberRenderView;
  wallLean: WallLeanRenderView;
  openingTitle: OpeningTitleRenderView;
  perspective2DBlend: number;
  portalFadeAlpha: number;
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
      // Diegetic portal markers (e.g. torn chain-link fence break into Court, or exit back to Alley)
      const portals = frame.level.portals;
      if (portals && portals.length > 0) {
        this.drawPortals(ctx, portals, frame.camera, frame.camera.isLocked());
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
        this.drawEntityShadow(ctx, sortedEntities[i], frame.camera);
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

      for (let i = 0; i < sortedEntities.length; i++) {
        const entity = sortedEntities[i];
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
      }
      if (!raccoonDrawn) {
        this.drawRaccoon(ctx, frame.raccoon, frame.camera);
      }
      if (!ballDrawn) {
        this.drawBasketball(ctx, frame.basketball, frame.camera);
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

  private drawPortals(
    ctx: CanvasRenderingContext2D,
    portals: StagePortalDefinition[],
    camera: Camera25D,
    cameraLocked: boolean
  ): void {
    const offset = camera.getRenderOffset();
    const W = GAME_CONFIG.LOGICAL_WIDTH;
    const pulse = (Math.sin(performance.now() * 0.0055) + 1) * 0.5;

    ctx.save();
    for (let i = 0; i < portals.length; i++) {
      const portal = portals[i];
      if (portal.requireUnlocked && cameraLocked) continue;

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
      const markerY = portal.hintDirection === 'up' ? topZ - 34 + bob : midZ - 64 + bob;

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
    camera: Camera25D
  ): void {
    const fadeAlpha = this.computeEntityAlpha(entity);
    if (fadeAlpha <= 0.01) return;

    const groundPos = camera.worldToScreen(entity.position.x, 0, entity.position.z);
    const heightScale = Math.max(0.42, 1 - entity.position.y / 320);
    const lyingFlat = entity.combat.isDead && entity.animation.frameIndex >= 3;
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
    const fadeStart = 1.45;
    const fadeDuration = 0.7;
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

    // Cigarette cherry tip smoothly interpolates from lowered fingers up to lips during drag
    const handTipX = pos.x + 42;
    const handTipY = pos.y - 116;
    const mouthTipX = pos.x + 22;
    const mouthTipY = pos.y - 201;
    const tipX = handTipX + (mouthTipX - handTipX) * lean.emberProgress;
    const tipY = handTipY + (mouthTipY - handTipY) * lean.emberProgress;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Warm fiery ember glow (brightens dramatically on inhale to light his jaw/fedora brim)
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
    this.drawSmoothSmokeCurl(ctx, tipX, tipY - 3, lean.loopTime, 0.36 * alpha, 1.0);

    // Rich billowing smooth smoke ribbon curling up & right during his unhurried exhale
    if (lean.exhaleProgress > 0.01) {
      const exhaleFade =
        lean.exhaleProgress < 0.2
          ? lean.exhaleProgress / 0.2
          : Math.max(0, 1 - (lean.exhaleProgress - 0.55) / 0.45);
      const exOriginX = mouthTipX + 8;
      const exOriginY = mouthTipY - 4;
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
