import { AssetRegistry } from '../../core/AssetRegistry';
import { GAME_CONFIG } from '../../core/constants';
import { GameEntity } from '../../core/Entity';
import { EntityKind, PlayableCharacterId } from '../../core/types';
import { EVELYN_ASSET_IDS } from '../../characters/evelyn';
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
  ArcadeCabinetDefinition,
  ArcadeRoomRenderView,
} from '../events/ArcadeRoomSystem';
import { BarberEventRenderView } from '../events/BarberEventSystem';
import {
  SUBWAY_TRAIN_LAYOUT,
  SubwayTrainCarSpec,
  SubwayTrainRenderView,
} from '../events/SubwayTrainSystem';
import {
  BlowingTrashView,
  StreetAmbientEventsRenderView,
  StreetRatView,
} from '../events/StreetAmbientEventsSystem';
import { EvelynSubwayRenderView } from '../events/EvelynSubwayEventSystem';
import { FirstEncounterIntroRenderView } from '../events/FirstEncounterIntroSystem';
import { GridlockSniperRenderView } from '../events/GridlockSniperSystem';
import {
  BackgroundPanelDefinition,
  LevelDefinition,
  ParallaxLayerDefinition,
  StagePortalDefinition,
} from '../levels/LevelTypes';
import { ENEMY_ASSET_IDS } from '../../characters/enemies';
import { STAGE_ASSET_IDS } from '../../characters/stageAssets';
import { Camera25D } from './Camera25D';
import { KnifeGlintPool } from './KnifeGlintPool';
import { ParticlePool } from './ParticlePool';

export interface SmokeEmberRenderView {
  active: boolean;
  x: number;
  y: number;
  z: number;
  intensity: number;
  isLighting: boolean;
  pulse?: number;
}

export interface OpeningTitleRenderView {
  active: boolean;
  elapsed: number;
  neonPower: number;
  bgReveal: number;
  rainIntensity: number;
  cameraPanT?: number;
  signMoveT?: number;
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
  selectedCharacter?: PlayableCharacterId;
  characterSwitchBlend?: number;
}

export interface RenderFrameContext {
  level: LevelDefinition;
  camera: Camera25D;
  entities: GameEntity[];
  activeHitboxes: readonly ActiveHitboxView[];
  particles: ParticlePool;
  knifeGlints: KnifeGlintPool;
  raccoon: RaccoonRenderView;
  basketball: BasketballRenderView;
  velvetRoom: VelvetRoomRenderView;
  showroom: ShowroomRenderView;
  arcadeRoom: ArcadeRoomRenderView;
  barberEvent: BarberEventRenderView;
  subwayTrain: SubwayTrainRenderView;
  streetEvents: StreetAmbientEventsRenderView;
  evelynSubway: EvelynSubwayRenderView;
  firstEncounterIntro: FirstEncounterIntroRenderView;
  gridlockSniper: GridlockSniperRenderView;
  getGroundHeightAt: (x: number, z: number) => number;
  smokeEmber: SmokeEmberRenderView;
  wallLean: WallLeanRenderView;
  openingTitle: OpeningTitleRenderView;
  visualClock: number;
  introCrossfadeAlpha: number;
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
  private confessionsNeonCanvas: HTMLCanvasElement | null = null;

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

    // LAYER 0: Back wall / velvet curtains / illustrated sequential stage panels
    const hasIllustratedStage = this.drawBackgroundPanels(
      ctx,
      frame.level.backgroundPanels ?? [],
      frame.camera,
      W,
      H
    );

    // 1b. Subway Tunnel Stop fallback sketch ONLY if user's custom subway entrance panel hasn't loaded yet
    if (
      !frame.isTitleBackdrop &&
      frame.level.id === 'confessions_alley' &&
      frame.camera.getX() + W > 7670 &&
      !this.assets.getImage(STAGE_ASSET_IDS.subwayEntranceStage)
    ) {
      this.drawSubwayStreetStop(
        ctx,
        frame.camera,
        frame.visualClock,
        W,
        H,
        frame.allEncountersCleared
      );
    }

    // 2. Custom procedural interiors (Midnight Arcade, Moving Subway Metro Train) or fallback backdrop
    if (frame.arcadeRoom.active) {
      this.drawMidnightArcadeBackdrop(ctx, frame.arcadeRoom, frame.camera, W, H);
    } else if (frame.subwayTrain.active) {
      this.drawSubwayMetroTrain(ctx, frame.subwayTrain, frame.camera, W, H);
    } else if (!hasIllustratedStage) {
      this.drawBackdrop(ctx, W, H);
    }

    // 2a. Unified Neo-Noir nocturnal color-grading pass (harmonizes all plates into deep midnight dark-noir)
    if (!frame.isTitleBackdrop && !frame.subwayTrain.active) {
      this.drawNeoNoirStageGrading(ctx, frame, W, H);
    }

    // 2b. Live three-layer neon sign lighting & realistic electrical buzz flicker across ALL street & court blocks
    if (!frame.isTitleBackdrop && frame.level.id === 'confessions_alley') {
      this.drawStageNeonLighting(ctx, frame.camera, frame.visualClock, W);
      this.drawArcadeStreetEntrance(ctx, frame.camera, frame.visualClock, frame.camera.isLocked());
      if (frame.barberEvent.active) {
        this.drawBarberShopInteriorAndDoor(ctx, frame.barberEvent, frame.camera);
      }
    } else if (!frame.isTitleBackdrop && frame.level.id === 'velvet_lounge_street') {
      this.drawVelvetStreetLighting(ctx, frame.camera, frame.visualClock, W);
    } else if (!frame.isTitleBackdrop && frame.level.id === 'subway_exit_platform') {
      this.drawSubwayExitPlatformLighting(ctx, frame.camera, frame.visualClock, W);
    } else if (!frame.isTitleBackdrop && frame.level.id === 'alley_basketball_court') {
      this.drawCourtNeonFloodlights(ctx, frame.camera, frame.visualClock, W);
    }

    // 2c. Gridlock Busy Street: background rooftop Sniper & Evelyn Cross silhouette takedown layer
    if (!frame.isTitleBackdrop && frame.gridlockSniper.active) {
      this.drawGridlockRooftopSniper(ctx, frame.gridlockSniper, frame.camera);
    }

    // 2c-ii. Gridlock Hunters Stage: Bradley & Manning's 4x4 camo pickup truck with dead deer parked on the street
    if (!frame.isTitleBackdrop && frame.level.id === 'gridlock_hunters_truck') {
      this.drawHuntersPickupTruck(ctx, frame.camera, frame.visualClock);
    }

    // 2d. Velvet Room Grand Entrance (Screen 1): open archway next-layered-screen slot & interactive decor
    if (!frame.isTitleBackdrop && frame.velvetRoom.active) {
      this.drawVelvetArchwayLayer(ctx, frame);
      this.drawVelvetRoomInteractiveOverlays(ctx, frame.velvetRoom, frame.camera);
    }

    // LAYER 1 (Velvet Room Screen 2 — The Stages):
    // Stage floor accents, animated left & right dancers, spotlights, and recessed shadowed cigar/smoking tables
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

    // 4. 2.5D floor plane (only draw drafting floor surface when no illustrated panels or custom interior are active)
    if (!hasIllustratedStage && !frame.arcadeRoom.active && !frame.subwayTrain.active) {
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

      // Street-plane asphalt craters & crimson/cyan sniper targeting reticle on Gridlock Sniper Street
      if (frame.gridlockSniper.active) {
        this.drawGridlockSniperStreetLayer(ctx, frame.gridlockSniper, frame.camera);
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
        const depthScale = this.computeDepthPerspectiveScale(ent.position.z, frame.level);
        this.drawEntityShadow(ctx, ent, frame.camera, groundY, depthScale, frame.level.id);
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

      const barberStreetVisible =
        frame.barberEvent.active &&
        (frame.barberEvent.phase === 'running_outside' ||
          frame.barberEvent.phase === 'stance_hold' ||
          frame.barberEvent.phase === 'splash_showing');
      let barberStreetDrawn = !barberStreetVisible;
      let evelynDrawn = !frame.evelynSubway.active;

      // Build Z-sorted list of active street ambient events (scurrying rats + blowing trash)
      const sortedStreetEvents: Array<
        | { kind: 'rat'; z: number; rat: StreetRatView }
        | { kind: 'trash'; z: number; trash: BlowingTrashView }
      > = [];
      if (frame.streetEvents.active) {
        for (let i = 0; i < frame.streetEvents.rats.length; i++) {
          const rat = frame.streetEvents.rats[i];
          if (rat.active) {
            sortedStreetEvents.push({ kind: 'rat', z: rat.z, rat });
          }
        }
        for (let i = 0; i < frame.streetEvents.trashItems.length; i++) {
          const trash = frame.streetEvents.trashItems[i];
          if (trash.active) {
            sortedStreetEvents.push({ kind: 'trash', z: trash.z, trash });
          }
        }
        if (sortedStreetEvents.length > 1) {
          sortedStreetEvents.sort((a, b) => a.z - b.z);
        }
      }
      let nextStreetEventIdx = 0;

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
        while (
          nextStreetEventIdx < sortedStreetEvents.length &&
          sortedStreetEvents[nextStreetEventIdx].z <= entity.position.z
        ) {
          const evt = sortedStreetEvents[nextStreetEventIdx++];
          if (evt.kind === 'rat') {
            this.drawStreetRat(ctx, evt.rat, frame.camera, frame.level);
          } else {
            this.drawBlowingTrash(ctx, evt.trash, frame.camera, frame.level);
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
        if (!barberStreetDrawn && frame.barberEvent.actorZ <= entity.position.z) {
          this.drawBarberIntroStreetActor(ctx, frame.barberEvent, frame.camera);
          barberStreetDrawn = true;
        }
        if (!evelynDrawn && frame.evelynSubway.z <= entity.position.z) {
          this.drawEvelynSubwayNpc(ctx, frame.evelynSubway, frame.camera, frame.level);
          evelynDrawn = true;
        }
        if (entity.kind === EntityKind.Player && frame.evelynSubway.active && frame.evelynSubway.hidePlayer) {
          // Combined Richard + Evelyn lighting sprite sheet draws both characters together seamlessly
        } else if (entity.kind === EntityKind.Player && frame.wallLean.active) {
          this.drawWallLeaningRichard(ctx, frame.wallLean, frame.camera, 1);
        } else {
          const playerDoorAlpha =
            entity.kind === EntityKind.Player && frame.subwayTrain.active
              ? frame.subwayTrain.playerDoorAlpha
              : 1;
          if (playerDoorAlpha > 0.015) {
            const depthScale = this.computeDepthPerspectiveScale(entity.position.z, frame.level);
            if (playerDoorAlpha < 0.995) {
              ctx.save();
              ctx.globalAlpha = playerDoorAlpha;
              this.drawEntity(ctx, entity, frame.camera, frame.showStageGuides, depthScale);
              ctx.restore();
            } else {
              this.drawEntity(ctx, entity, frame.camera, frame.showStageGuides, depthScale);
            }
          }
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
      while (nextStreetEventIdx < sortedStreetEvents.length) {
        const evt = sortedStreetEvents[nextStreetEventIdx++];
        if (evt.kind === 'rat') {
          this.drawStreetRat(ctx, evt.rat, frame.camera, frame.level);
        } else {
          this.drawBlowingTrash(ctx, evt.trash, frame.camera, frame.level);
        }
      }
      if (!raccoonDrawn) {
        this.drawRaccoon(ctx, frame.raccoon, frame.camera);
      }
      if (!ballDrawn) {
        this.drawBasketball(ctx, frame.basketball, frame.camera);
      }
      if (!barberStreetDrawn) {
        this.drawBarberIntroStreetActor(ctx, frame.barberEvent, frame.camera);
      }
      if (!evelynDrawn) {
        this.drawEvelynSubwayNpc(ctx, frame.evelynSubway, frame.camera, frame.level);
      }
      if (frame.evelynSubway.active && frame.evelynSubway.bubbleAlpha > 0.01) {
        this.drawEvelynDialogueBubble(ctx, frame.evelynSubway, frame.camera, frame.level);
      }
      if (
        frame.firstEncounterIntro.active &&
        frame.firstEncounterIntro.bubbleAlpha > 0.01
      ) {
        this.drawFirstEncounterDialogueBubble(
          ctx,
          frame.firstEncounterIntro,
          frame.camera,
          frame.level
        );
      }
      if (frame.subwayTrain.active) {
        this.drawSubwayCarDoorOverlay(ctx, frame.subwayTrain, frame.camera);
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

      // 6. Pooled particles, smoke trails, 3-stage knife glints, cigarette ember & comic callouts
      if (frame.smokeEmber.active) {
        this.drawSmokeEmberGlow(ctx, frame.smokeEmber, frame.camera);
      }
      this.drawParticles(ctx, frame.particles, frame.camera);
      this.drawKnifeGlints(ctx, frame.knifeGlints, frame.entities, frame.camera);

      // Sniper tracer beam & Evelyn Overwatch phase-flip cyan pulse over combat
      if (frame.gridlockSniper.active) {
        this.drawGridlockSniperShotOverlay(ctx, frame.gridlockSniper, frame.camera, W, H);
      }

      // LAYER 3 (Velvet Room Screen 1): Foreground crimson velvet ropes & polished brass stanchions
      if (frame.level.foregroundVelvetRopes) {
        this.drawForegroundVelvetRopes(ctx, frame.camera, frame.velvetRoom.elapsed);
      }

      // LAYER 3 (Velvet Room Screen 2 — The Stages): Foreground architectural pillars & shadowed money-waving crowd overlay
      if (frame.level.foregroundShowroomTables) {
        this.drawForegroundShowroomTables(ctx, frame.camera, frame.showroom.elapsed);
      }

      this.drawFloatingCallouts(ctx, frame.basketball, frame.camera);

      // Continuous subtle Neo-Noir ambient weather & atmosphere (pooled neon-lit drizzle, curb mist, showroom haze)
      this.drawNeoNoirAmbientWeather(ctx, frame, W, H);

      // Smooth alpha crossfade of the heavier title storm into live drizzle after pressing Start
      if (frame.introCrossfadeAlpha > 0.01 && frame.level.id === 'confessions_alley') {
        this.drawTitleRain(ctx, frame.particles, frame.introCrossfadeAlpha * 0.75, 0.95);
      }

      // 7. Active combat hitboxes & camera bounds guides (when stage guides enabled)
      if (frame.showStageGuides) {
        this.drawStageGuidesOverlay(ctx, frame, W, H);
      }
    }

    // 8. Deep Neo-Noir obsidian vignette framing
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

    // Exact inner double-door frame on panel_master_5 (worldX: 7680..8960, worldY: -260..720)
    const doorLeft = 8180 - offset.x;
    const doorRight = 8418 - offset.x;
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
      // Subway exit platform portals stay completely silent/clean without arrows or neon rings
      if (
        portal.id === 'portal_platform_to_train' ||
        portal.id === 'portal_platform_to_velvet_street'
      ) {
        continue;
      }

      const centerX = (portal.minX + portal.maxX) * 0.5 - offset.x;
      const leftX = portal.minX - offset.x;
      const rightX = portal.maxX - offset.x;
      if (rightX < -40 || leftX > W + 40) continue;

      const topZ = portal.minZ - offset.y;
      const botZ = portal.maxZ - offset.y;
      const midZ = (topZ + botZ) * 0.5;

      // Neo-noir neon threshold glow on the wet pavement at the entrance/exit
      const isPinkPortal =
        portal.id.includes('arcade') || portal.id.includes('velvet') || portal.hintDirection === 'up';
      const glowRgb = isPinkPortal ? '255, 46, 168' : '0, 229, 255';
      const textHex = isPinkPortal ? '#ff9ee0' : '#7ef9ff';
      const glow = ctx.createRadialGradient(
        centerX,
        midZ,
        6,
        centerX,
        midZ,
        Math.max(54, (portal.maxX - portal.minX) * 0.56)
      );
      glow.addColorStop(0, `rgba(${glowRgb}, ${0.32 + pulse * 0.16})`);
      glow.addColorStop(0.55, `rgba(${glowRgb}, ${0.12 + pulse * 0.06})`);
      glow.addColorStop(1, `rgba(${glowRgb}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(
        centerX,
        midZ,
        Math.max(48, (portal.maxX - portal.minX) * 0.5),
        24,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Diegetic neon sign marker floating cleanly above the threshold (skip if portal label is intentionally blank)
      if (portal.label.trim().length === 0) continue;
      const bob = Math.sin(performance.now() * 0.0065) * 4;
      const markerX =
        portal.hintDirection === 'left'
          ? Math.max(76, centerX)
          : portal.hintDirection === 'right'
            ? Math.min(W - 76, centerX)
            : centerX;
      const markerY = portal.requireMoveUp
        ? topZ - 242 + bob
        : portal.hintDirection === 'up'
          ? topZ - 34 + bob
          : portal.hintDirection === 'right'
            ? midZ - 58 + bob
            : midZ - 64 + bob;

      ctx.textAlign = 'center';
      ctx.font = '700 15px "Oswald", "Plus Jakarta Sans", sans-serif';
      const arrow =
        portal.hintDirection === 'up' ? '▲' : portal.hintDirection === 'left' ? '◄' : '►';
      const caption =
        portal.hintDirection === 'left'
          ? `${arrow} ${portal.label.toUpperCase()}`
          : `${portal.label.toUpperCase()} ${arrow}`;

      ctx.shadowColor = isPinkPortal ? '#ff2ea8' : '#00e5ff';
      ctx.shadowBlur = 12 + pulse * 8;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(5, 5, 10, 0.96)';
      ctx.strokeText(caption, markerX, markerY);
      ctx.fillStyle = textHex;
      ctx.fillText(caption, markerX, markerY);
      ctx.shadowBlur = 0;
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

  private computeDepthPerspectiveScale(z: number, level: LevelDefinition): number {
    const p = level.depthPerspective;
    if (!p) return 1;
    const span = Math.max(1, level.floorZMax - level.floorZMin);
    const t = Math.max(0, Math.min(1, (z - level.floorZMin) / span));
    return p.minScale + (p.maxScale - p.minScale) * t;
  }

  private drawEntityShadow(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    camera: Camera25D,
    groundY = 0,
    depthScale = 1,
    levelId = 'confessions_alley'
  ): void {
    const fadeAlpha = this.computeEntityAlpha(entity);
    if (fadeAlpha <= 0.01) return;

    const groundPos = camera.worldToScreen(entity.position.x, groundY, entity.position.z);
    const heightAboveGround = Math.max(0, entity.position.y - groundY);
    const heightScale = Math.max(0.42, 1 - heightAboveGround / 320);
    const lyingFlat = entity.combat.isDead && entity.animation.frameIndex >= 3;
    const radiusX = entity.dimensions.width * (lyingFlat ? 0.95 : 0.56) * heightScale * depthScale;
    const radiusY = entity.dimensions.depth * 0.44 * heightScale * depthScale;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;

    // Subtle Neo-Noir wet-floor neon bounce halo around boots matching nearest environmental light
    if (!entity.combat.isDead) {
      const neonRgb = this.sampleLocalNeonRgb(entity.position.x, levelId);
      if (neonRgb) {
        const bounceR = radiusX * 1.65;
        const bounce = ctx.createRadialGradient(
          groundPos.x,
          groundPos.y,
          radiusX * 0.2,
          groundPos.x,
          groundPos.y,
          bounceR
        );
        bounce.addColorStop(0, `rgba(${neonRgb}, 0.22)`);
        bounce.addColorStop(0.6, `rgba(${neonRgb}, 0.08)`);
        bounce.addColorStop(1, `rgba(${neonRgb}, 0)`);
        ctx.fillStyle = bounce;
        ctx.beginPath();
        ctx.ellipse(groundPos.x, groundPos.y, bounceR, radiusY * 1.7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = GAME_CONFIG.PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(groundPos.x, groundPos.y, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private sampleLocalNeonRgb(worldX: number, levelId: string): string | null {
    if (levelId === 'midnight_arcade') return '255, 46, 168';
    if (levelId === 'subway_metro_train') return '0, 229, 255';
    if (levelId === 'velvet_lounge_street') {
      return worldX >= 640 ? '186, 92, 255' : '0, 214, 255';
    }
    if (levelId === 'alley_basketball_court' || levelId === 'basketball_court_minigame') {
      return '0, 229, 255';
    }
    if (levelId === 'velvet_sapphire_lounge') {
      return '138, 92, 255';
    }
    if (levelId === 'velvet_backstage') {
      return '235, 224, 184';
    }
    if (levelId === 'industrial_butcher_room' || levelId === 'industrial_freezer_hall') {
      return '138, 226, 245';
    }
    if (levelId === 'industrial_chem_lab') {
      return worldX >= 640 ? '110, 224, 240' : '245, 178, 72';
    }
    if (levelId === 'industrial_sector_4') {
      return '196, 224, 210';
    }
    if (levelId === 'industrial_vat_catwalk') {
      return worldX < 580 ? '118, 242, 114' : '245, 188, 76';
    }
    if (levelId === 'parking_garage') {
      return '178, 224, 240';
    }
    if (levelId === 'gridlock_sniper_street' || levelId === 'gridlock_hunters_truck') {
      return worldX >= 640 ? '0, 229, 255' : '255, 68, 108';
    }
    if (levelId === 'sloan_tower_blockade') {
      return worldX < 640 ? '255, 42, 92' : '0, 214, 255';
    }
    if (
      levelId === 'velvet_grand_entrance' ||
      levelId === 'velvet_grand_showroom' ||
      levelId === 'velvet_vip_corridor' ||
      levelId === 'velvet_room_entrance' ||
      levelId === 'velvet_room_showroom'
    ) {
      return '255, 30, 86';
    }
    if (levelId !== 'confessions_alley') return null;
    if (worldX < 680) return '255, 46, 168'; // Confessions pink
    if (worldX < 2560) return '0, 229, 255'; // Alley lamp & Loading Dock cyan
    if (worldX < 4300) return '255, 46, 168'; // Overpass & Cross-Street magenta
    if (worldX < 5200) return '245, 184, 65'; // Fenced Court warm sodium
    if (worldX < 6060) return '255, 46, 168'; // Arcade neon pink
    if (worldX < 6450) return '245, 184, 65'; // Bar amber
    if (worldX < 7680) return worldX < 7120 ? '0, 200, 255' : '255, 30, 86'; // Barber pole neon
    return '0, 229, 255'; // Subway Tunnel Stop emerald-cyan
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
    showStageGuides: boolean,
    depthScale = 1
  ): void {
    const screenPos = camera.worldToScreen(entity.position.x, entity.position.y, entity.position.z);
    const clip = this.animation.getCurrentClip(entity);
    const frame = this.animation.getCurrentFrame(entity);
    const assetId = clip?.assetId ?? entity.render.artworkAssetId;
    const asset = this.assets.getImage(assetId);

    const fadeAlpha = this.computeEntityAlpha(entity);
    if (fadeAlpha <= 0.01) return;

    const anim = entity.animation;
    const clipId = anim.clipId;
    const isAliveGrounded = !entity.combat.isDead && !entity.combat.isKnockedDown && entity.grounded;

    // Continuous 60fps procedural in-between micro-motion: stride lift + organic idle breathing
    let proceduralBobY = 0;
    let breathScaleX = 1;
    let breathScaleY = 1;
    if (isAliveGrounded) {
      if (clipId === 'walk' || clipId === 'run' || clipId === 'retreat') {
        const amp = clipId === 'run' ? 4.2 : 2.4;
        proceduralBobY = -Math.abs(Math.sin(anim.locomotionPhase)) * amp * depthScale;
      } else if (
        clipId === 'idle' ||
        clipId === 'idle_desperate' ||
        clipId === 'defend_guard' ||
        clipId === 'recover' ||
        clipId === 'taunt'
      ) {
        const breath = Math.sin(anim.locomotionPhase);
        breathScaleY = 1 + breath * 0.012;
        breathScaleX = 1 - breath * 0.006;
      }
    }

    const baseAlpha = entity.render.hitFlashTimer > 0 ? fadeAlpha * 0.62 : fadeAlpha;

    ctx.save();
    ctx.globalAlpha = baseAlpha;
    ctx.translate(Math.round(screenPos.x), Math.round(screenPos.y + proceduralBobY));
    ctx.scale(
      entity.facing * entity.render.scale.x * entity.render.squashStretch.x * breathScaleX * depthScale,
      entity.render.scale.y * entity.render.squashStretch.y * breathScaleY * depthScale
    );
    if (isAliveGrounded && Math.abs(anim.leanAngle) > 0.001) {
      ctx.rotate(anim.leanAngle);
    }

    if (asset) {
      // Helper to render any pose from any asset sheet aligned to the shared entity foot pivot
      const drawPoseFromAsset = (
        poseAsset: NonNullable<typeof asset>,
        frameIndex: number,
        explicitRect: { x: number; y: number; width: number; height: number } | null | undefined,
        offX: number,
        offY: number,
        alpha: number,
        nudgeX: number
      ): number => {
        const pImg = poseAsset.image;
        const pPivotX = poseAsset.meta.pivotX ?? 0.5;
        const pPivotY = poseAsset.meta.pivotY ?? 1.0;
        const pScale = poseAsset.renderScale || 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        if (nudgeX !== 0) {
          ctx.translate(nudgeX, 0);
        }
        if (pScale !== 1) {
          ctx.scale(pScale, pScale);
        }

        const rect =
          explicitRect ??
          (poseAsset.frames.length > 0
            ? poseAsset.frames[Math.max(0, Math.min(frameIndex, poseAsset.frames.length - 1))]
            : null);

        let poseH = (poseAsset.frameHeight || entity.dimensions.height) * pScale * depthScale;
        if (rect) {
          const dx = -rect.width * pPivotX + offX;
          const dy = -rect.height * pPivotY + offY;
          poseH = rect.height * entity.render.scale.y * pScale * depthScale;
          ctx.drawImage(pImg, rect.x, rect.y, rect.width, rect.height, dx, dy, rect.width, rect.height);
        } else {
          const w = poseAsset.frameWidth || ('naturalWidth' in pImg ? pImg.naturalWidth : pImg.width);
          const h = poseAsset.frameHeight || ('naturalHeight' in pImg ? pImg.naturalHeight : pImg.height);
          poseH = h * entity.render.scale.y * pScale * depthScale;
          ctx.drawImage(pImg, -w * pPivotX + offX, -h * pPivotY + offY, w, h);
        }
        ctx.restore();
        return poseH;
      };

      const curFrameIdx = frame?.frameIndex ?? 0;
      const offsetX = frame?.offset?.x ?? 0;
      const offsetY = frame?.offset?.y ?? 0;

      // Real-time 60fps optical in-between blend from outgoing pose A -> incoming pose B
      let renderedHeight: number;
      const hasTransition =
        anim.transitionTimer > 0 &&
        anim.transitionDuration > 0 &&
        anim.prevAssetId !== null;
      const prevAsset = hasTransition ? this.assets.getImage(anim.prevAssetId) : null;

      if (hasTransition && prevAsset) {
        const rawT = 1 - Math.max(0, Math.min(1, anim.transitionTimer / anim.transitionDuration));
        const easeT = rawT * rawT * (3 - 2 * rawT);
        // Anti-dimming dual-layer alpha keeps overlapping body silhouette ~95% solid while limbs glide
        const outAlpha = baseAlpha * Math.min(1, (1 - easeT) * 1.48);
        const inAlpha = baseAlpha * Math.min(1, 0.28 + easeT * 0.92);
        const strikeNudge = anim.transitionIsStrike ? 3.5 * (1 - easeT) : 1.4 * (1 - easeT);

        if (outAlpha > 0.02) {
          drawPoseFromAsset(
            prevAsset,
            anim.prevFrameIndex,
            anim.prevSourceRect,
            anim.prevOffsetX,
            anim.prevOffsetY,
            outAlpha,
            -strikeNudge
          );
        }
        renderedHeight = drawPoseFromAsset(
          asset,
          curFrameIdx,
          frame?.sourceRect,
          offsetX,
          offsetY,
          inAlpha,
          anim.transitionIsStrike ? strikeNudge * 0.45 : 0
        );
      } else {
        renderedHeight = drawPoseFromAsset(
          asset,
          curFrameIdx,
          frame?.sourceRect,
          offsetX,
          offsetY,
          baseAlpha,
          0
        );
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

      // Mini-Boss Barber combat cues: crimson straight-razor slash, electric scissor flash, hot-towel steam
      if (
        entity.kind === EntityKind.Enemy &&
        entity.ai?.archetypeId === 'the_barber' &&
        !entity.combat.isDead &&
        !entity.combat.isKnockedDown
      ) {
        this.drawBarberCombatCues(ctx, entity, screenPos.x, screenPos.y, renderedHeight, fadeAlpha);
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
    const isSlashing =
      entity.combat.activeMoveId === 'knife_punk_slash' ||
      entity.animation.clipId === 'knife_punk_attack';
    const moveTimer = entity.combat.moveElapsed;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;

    // Bright curved metallic slash trail during active knife swing (blade glint handled by 3-stage KnifeGlintPool)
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

  private drawBarberCombatCues(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    screenX: number,
    screenY: number,
    renderedHeight: number,
    fadeAlpha: number
  ): void {
    const moveId = entity.combat.activeMoveId;
    const isWindup = entity.ai?.behaviorState === 'windup';
    const facing = entity.facing;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;

    // Straight-razor dash crimson-neon crescent & speed lines
    if (moveId === 'barber_razor_dash' || (isWindup && entity.ai?.queuedMoveId === 'barber_razor_dash')) {
      const t = isWindup ? 0 : Math.max(0, Math.min(1, entity.combat.moveElapsed / 0.42));
      const alpha = isWindup ? 0.78 : Math.max(0, 1 - t * 0.85);
      ctx.translate(Math.round(screenX), Math.round(screenY - renderedHeight * 0.52));
      ctx.scale(facing, 1);

      ctx.shadowColor = '#ff1e56';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = `rgba(255, 30, 86, ${0.9 * alpha})`;
      ctx.lineWidth = isWindup ? 3 : 7 * alpha + 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(24, 4, 78, -1.15, 0.72);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 240, 246, ${0.92 * alpha})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(28, 4, 78, -0.95, 0.56);
      ctx.stroke();
    } else if (moveId === 'barber_scissor_slash' && entity.combat.moveElapsed >= 0.08 && entity.combat.moveElapsed <= 0.28) {
      const t = (entity.combat.moveElapsed - 0.08) / 0.2;
      const alpha = Math.max(0, 1 - t);
      const gx = screenX + facing * 66;
      const gy = screenY - renderedHeight * 0.58;
      ctx.translate(gx, gy);
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = `rgba(180, 248, 255, ${0.95 * alpha})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-22, -16);
      ctx.lineTo(22, 16);
      ctx.moveTo(22, -16);
      ctx.lineTo(-22, 16);
      ctx.stroke();
    } else if (moveId === 'barber_towel_blast' && entity.combat.moveElapsed >= 0.12 && entity.combat.moveElapsed <= 0.34) {
      const t = (entity.combat.moveElapsed - 0.12) / 0.22;
      const alpha = Math.max(0, 1 - t);
      const sx = screenX + facing * (64 + t * 56);
      const sy = screenY - renderedHeight * 0.56;
      const steam = ctx.createRadialGradient(sx, sy, 4, sx, sy, 42 + t * 24);
      steam.addColorStop(0, `rgba(224, 242, 254, ${0.62 * alpha})`);
      steam.addColorStop(0.55, `rgba(0, 229, 255, ${0.24 * alpha})`);
      steam.addColorStop(1, 'rgba(0, 229, 255, 0)');
      ctx.fillStyle = steam;
      ctx.beginPath();
      ctx.arc(sx, sy, 42 + t * 24, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawEnemyOverheadBar(
    ctx: CanvasRenderingContext2D,
    entity: GameEntity,
    centerX: number,
    barBottomY: number
  ): void {
    const isBoss = entity.ai?.archetypeId === 'the_barber';
    const barW = isBoss ? 96 : 68;
    const barH = isBoss ? 6 : 5;
    const leftX = Math.round(centerX - barW * 0.5);
    const topY = Math.round(barBottomY - barH);
    const hpRatio = Math.max(0, Math.min(1, entity.combat.hp / Math.max(1, entity.combat.maxHp)));
    const isWindup = entity.ai?.behaviorState === 'windup';

    ctx.save();
    // Deep obsidian backing with neon-tinted hairline frame
    ctx.fillStyle = 'rgba(5, 6, 13, 0.9)';
    ctx.fillRect(leftX - 2, topY - 2, barW + 4, barH + 4);
    ctx.strokeStyle = isWindup
      ? 'rgba(245, 184, 65, 0.85)'
      : isBoss
        ? 'rgba(0, 229, 255, 0.55)'
        : 'rgba(255, 46, 168, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(leftX - 1.5, topY - 1.5, barW + 3, barH + 3);

    // Neon crimson-to-magenta health fill (gold-crimson when winding up)
    const fillW = Math.round(barW * hpRatio);
    if (fillW > 0) {
      const grad = ctx.createLinearGradient(leftX, topY, leftX + barW, topY);
      if (isWindup) {
        grad.addColorStop(0, '#f5b841');
        grad.addColorStop(1, '#ff5733');
      } else if (isBoss) {
        grad.addColorStop(0, '#ff1e56');
        grad.addColorStop(0.55, '#ff2ea8');
        grad.addColorStop(1, '#00e5ff');
      } else {
        grad.addColorStop(0, '#ff1e56');
        grad.addColorStop(1, '#ff4fd8');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(leftX, topY, fillW, barH);
    }

    // Crisp enemy name label
    ctx.font = isBoss
      ? '700 11px "Oswald", "Plus Jakarta Sans", sans-serif'
      : '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(5, 6, 13, 0.94)';
    ctx.strokeText(entity.label, centerX, topY - 6);
    ctx.fillStyle = isBoss ? '#a5f3fc' : 'rgba(238, 242, 248, 0.88)';
    ctx.fillText(entity.label, centerX, topY - 6);

    // Luminous neon telegraph diamond above head during attack windup
    if (isWindup) {
      const cy = topY - 24;
      ctx.shadowColor = '#f5b841';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ff1e56';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(centerX, cy - 7);
      ctx.lineTo(centerX + 5.5, cy);
      ctx.lineTo(centerX, cy + 7);
      ctx.lineTo(centerX - 5.5, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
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

    const safe = GAME_CONFIG.SAFE_ZONE_MARGIN_PX;
    const minX = safe + 76;
    const maxX = GAME_CONFIG.LOGICAL_WIDTH - safe - 76;
    const minY = safe + 28;
    const maxY = GAME_CONFIG.LOGICAL_HEIGHT - safe - 28;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 20px "Oswald", "Plus Jakarta Sans", sans-serif';

    for (let i = 0; i < ball.callouts.length; i++) {
      const c = ball.callouts[i];
      const sp = camera.worldToScreen(c.x, c.y, c.z);
      const drawX = Math.max(minX, Math.min(maxX, sp.x));
      const drawY = Math.max(minY, Math.min(maxY, sp.y));
      const alpha = Math.min(1, c.life / Math.max(0.01, c.maxLife * 0.55));
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(5, 6, 13, 0.96)';
      ctx.strokeText(c.text, drawX, drawY);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, drawX, drawY);
    }

    ctx.restore();
  }

  private drawSmokeTrails(
    ctx: CanvasRenderingContext2D,
    pool: ParticlePool,
    camera: Camera25D
  ): void {
    const smokes = pool.getSmokeTrails();
    ctx.save();
    for (let i = 0; i < smokes.length; i++) {
      const s = smokes[i];
      if (!s.active) continue;
      const pos = camera.worldToScreen(s.x, s.y, s.z);
      const t = 1 - Math.max(0, s.life / Math.max(0.001, s.maxLife));
      const radius = s.startSize + (s.endSize - s.startSize) * t;
      const fadeIn = Math.min(1, t / 0.16);
      const fadeOut = Math.max(0, 1 - Math.pow(t, 1.45));
      const a = s.alpha * fadeIn * fadeOut;
      if (a <= 0.008) continue;

      const grad = ctx.createRadialGradient(pos.x, pos.y, radius * 0.12, pos.x, pos.y, radius);
      grad.addColorStop(0, `rgba(${s.tint}, ${a})`);
      grad.addColorStop(0.55, `rgba(${s.tint}, ${a * 0.45})`);
      grad.addColorStop(1, `rgba(${s.tint}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    pool: ParticlePool,
    camera: Camera25D
  ): void {
    // 1. Pooled rising smoke trails (cigarette curls, exhales, Barber hot-towel steam)
    this.drawSmokeTrails(ctx, pool, camera);

    // 2. Pooled combat hit particles (Google Play-compliant B&W graphic sparks, stylized neon kinetic slashes & embers)
    const particles = pool.getParticles();
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      const pos = camera.worldToScreen(p.x, p.y, p.z);
      const alpha = Math.max(0, p.life / Math.max(0.001, p.maxLife));

      if (p.kind === 'bw_flash') {
        // Bold Neo-Noir black-and-white graphic comic impact starburst
        const progress = 1 - alpha;
        const scale = progress < 0.28 ? 0.55 + (progress / 0.28) * 0.72 : 1.27 - (progress - 0.28) * 0.75;
        const outerR = Math.max(6, p.size * scale);
        const innerR = outerR * 0.36;
        const spikes = 10;

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.min(1, alpha * 1.45);
        ctx.beginPath();
        for (let s = 0; s < spikes * 2; s++) {
          const r = s % 2 === 0 ? outerR * (s % 4 === 0 ? 1.18 : 0.88) : innerR;
          const ang = (s * Math.PI) / spikes;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = p.secondaryColor;
        ctx.lineWidth = Math.max(2, 3.6 * alpha);
        ctx.lineJoin = 'miter';
        ctx.stroke();

        // Stark inner ink center flash
        ctx.fillStyle = '#05050a';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, outerR * 0.14), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'bw_spark') {
        // Bold alternating white/black graphic comic shard with contrasting ink rim
        const len = Math.max(8, p.size * 2.1 * (0.45 + alpha * 0.75));
        const halfW = Math.max(1.8, p.size * 0.34 * (0.5 + alpha * 0.5));
        const angle = Math.atan2(-p.vy, p.vx);

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(angle);
        ctx.globalAlpha = Math.min(1, alpha * 1.25);
        ctx.beginPath();
        ctx.moveTo(len * 0.65, 0);
        ctx.lineTo(0, halfW);
        ctx.lineTo(-len, 0);
        ctx.lineTo(0, -halfW);
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = p.secondaryColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'noir_slash') {
        // Stylized Neo-Noir comic kinetic slash ribbon (non-gore, bold ink contour + electric neon core)
        const speed = Math.hypot(p.vx, p.vy);
        const tailLen = Math.max(12, Math.min(40, speed * 0.082));
        const halfW = Math.max(1.8, p.size * 0.54 * (0.45 + alpha * 0.55));
        const angle = Math.atan2(-p.vy, p.vx);

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(angle);
        ctx.globalAlpha = Math.min(1, alpha * 1.25);

        ctx.beginPath();
        ctx.moveTo(tailLen * 0.35, 0);
        ctx.lineTo(-tailLen * 0.18, halfW);
        ctx.lineTo(-tailLen, 0);
        ctx.lineTo(-tailLen * 0.18, -halfW);
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = p.secondaryColor;
        ctx.lineWidth = 1.7;
        ctx.stroke();

        // Crisp white comic highlight core
        ctx.beginPath();
        ctx.moveTo(tailLen * 0.24, 0);
        ctx.lineTo(-tailLen * 0.58, 0);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.0, halfW * 0.42);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'noir_ember') {
        // Crisp 4-point graphic diamond impact spark (stylized, non-gore)
        const r = Math.max(2.2, p.size * (0.55 + alpha * 0.5));
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.min(1, alpha * 1.15);
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.25);
        ctx.lineTo(r * 0.82, 0);
        ctx.lineTo(0, r * 1.25);
        ctx.lineTo(-r * 0.82, 0);
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = p.secondaryColor;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'ring') {
        const progress = 1 - alpha;
        const radius = 8 + p.size * (1 - Math.pow(1 - progress, 2));
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 4.5 * alpha);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.6;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.8, 1.8 * alpha);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius * 0.9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'spark') {
        const len = Math.max(6, Math.hypot(p.vx, p.vy) * 0.055);
        const angle = Math.atan2(-p.vy, p.vx);
        const ex = pos.x - Math.cos(angle) * len;
        const ey = pos.y - Math.sin(angle) * len;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.4, p.size * 0.72);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.8, p.size * 0.32);
        ctx.beginPath();
        ctx.moveTo(pos.x - Math.cos(angle) * len * 0.45, pos.y - Math.sin(angle) * len * 0.45);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Renders the pooled 3-stage Knife Glint Effect:
   * 1. The Sweep (0.00s - 0.12s): Thin angled white gradient streak sliding base -> tip in Additive blend mode.
   * 2. The Pop (0.12s - 0.22s): Sharp 4-point star flare at the blade tip scaling 0 -> 1.3 over 3 frames (0.05s),
   *    rotating 20 degrees, and snapping cleanly back to 0.
   * (Stage 3, the 0.12s metallic ting audio cue, fires synchronously in KnifeGlintPool.update.)
   */
  private drawKnifeGlints(
    ctx: CanvasRenderingContext2D,
    glintPool: KnifeGlintPool,
    entities: readonly GameEntity[],
    camera: Camera25D
  ): void {
    const slots = glintPool.getSlots();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot.active) continue;

      let anchorX = slot.worldX;
      let anchorY = slot.worldY;
      let anchorZ = slot.worldZ;
      let facing = slot.facing;

      if (slot.entityId) {
        let found: GameEntity | null = null;
        for (let e = 0; e < entities.length; e++) {
          if (entities[e].id === slot.entityId) {
            found = entities[e];
            break;
          }
        }
        if (!found || found.combat.isDead) continue;
        anchorX = found.position.x;
        anchorY = found.position.y;
        anchorZ = found.position.z;
        facing = found.facing;
      }

      const baseScr = camera.worldToScreen(
        anchorX + facing * slot.baseOffsetX,
        anchorY + slot.baseOffsetY,
        anchorZ + 4
      );
      const tipScr = camera.worldToScreen(
        anchorX + facing * slot.tipOffsetX,
        anchorY + slot.tipOffsetY,
        anchorZ + 4
      );

      const dx = tipScr.x - baseScr.x;
      const dy = tipScr.y - baseScr.y;
      const bladeLen = Math.max(18, Math.hypot(dx, dy));
      const bladeAngle = Math.atan2(dy, dx);
      const s = slot.scale;

      // Stage 1: The Sweep (0.00s - 0.12s) — thin angled white gradient streak sliding base -> tip
      if (slot.elapsed <= KnifeGlintPool.SWEEP_DURATION) {
        const sweepT = Math.max(0, Math.min(1, slot.elapsed / KnifeGlintPool.SWEEP_DURATION));
        const cx = baseScr.x + dx * sweepT;
        const cy = baseScr.y + dy * sweepT;
        const streakLen = Math.min(bladeLen * 0.56, 28 * s);
        const streakThickness = 4.6 * s;

        ctx.save();
        ctx.translate(cx, cy);
        // Angled specular shear across the blade spine
        ctx.rotate(bladeAngle - 0.44 * facing);

        const grad = ctx.createLinearGradient(-streakLen, 0, streakLen, 0);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(0.32, 'rgba(220, 245, 255, 0.72)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
        grad.addColorStop(0.68, 'rgba(220, 245, 255, 0.72)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-streakLen, 0);
        ctx.lineTo(0, -streakThickness);
        ctx.lineTo(streakLen, 0);
        ctx.lineTo(0, streakThickness);
        ctx.closePath();
        ctx.fill();

        // Crisp razor highlight core line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 1.4 * s;
        ctx.beginPath();
        ctx.moveTo(-streakLen * 0.72, 0);
        ctx.lineTo(streakLen * 0.72, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Stage 2: The Pop (0.12s - 0.22s) — sharp 4-point star flare at the blade tip
      if (slot.elapsed >= KnifeGlintPool.SWEEP_DURATION) {
        const popElapsed = slot.elapsed - KnifeGlintPool.SWEEP_DURATION;
        const popDuration = KnifeGlintPool.TOTAL_DURATION - KnifeGlintPool.SWEEP_DURATION; // 0.10s
        const popT = Math.max(0, Math.min(1, popElapsed / popDuration));

        // Scale 0 -> 1.3 over first 3 frames (0.05s), then snap cleanly back to 0 by 0.22s
        let starScale = 0;
        if (popElapsed <= KnifeGlintPool.POP_PEAK_DURATION) {
          const riseT = popElapsed / KnifeGlintPool.POP_PEAK_DURATION;
          starScale = KnifeGlintPool.POP_MAX_SCALE * riseT;
        } else {
          const fallT =
            (popElapsed - KnifeGlintPool.POP_PEAK_DURATION) /
            Math.max(0.001, popDuration - KnifeGlintPool.POP_PEAK_DURATION);
          starScale = KnifeGlintPool.POP_MAX_SCALE * Math.max(0, 1 - fallT * fallT);
        }

        if (starScale > 0.01) {
          const rot = KnifeGlintPool.POP_ROTATE_RAD * popT * facing;
          const rayLong = 28 * s * starScale;
          const waist = 2.6 * s * starScale;
          const haloR = 19 * s * starScale;

          ctx.save();
          ctx.translate(tipScr.x, tipScr.y);

          // Additive luminous flash halo at the blade tip
          const halo = ctx.createRadialGradient(0, 0, 0.5, 0, 0, haloR);
          halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
          halo.addColorStop(0.35, 'rgba(210, 242, 255, 0.55)');
          halo.addColorStop(1, 'rgba(180, 225, 255, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, haloR, 0, Math.PI * 2);
          ctx.fill();

          // Sharp 4-point star flare rotating 20 degrees
          ctx.rotate(rot);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(0, -rayLong);
          ctx.lineTo(waist, -waist);
          ctx.lineTo(rayLong, 0);
          ctx.lineTo(waist, waist);
          ctx.lineTo(0, rayLong);
          ctx.lineTo(-waist, waist);
          ctx.lineTo(-rayLong, 0);
          ctx.lineTo(-waist, -waist);
          ctx.closePath();
          ctx.fill();

          // Pinpoint pure-white ignition core
          ctx.beginPath();
          ctx.arc(0, 0, 3.0 * s * starScale, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }

  private drawSmokeEmberGlow(
    ctx: CanvasRenderingContext2D,
    ember: SmokeEmberRenderView,
    camera: Camera25D
  ): void {
    const pos = camera.worldToScreen(ember.x, ember.y, ember.z);
    const pulse = ember.pulse ?? 0.5;
    const radius = ember.isLighting
      ? 26 + pulse * 8
      : (14 + ember.intensity * 6) * (0.86 + pulse * 0.28);

    ctx.save();
    const grad = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, radius);
    if (ember.isLighting) {
      grad.addColorStop(0, `rgba(255, 244, 186, ${0.88 + pulse * 0.1})`);
      grad.addColorStop(0.35, `rgba(255, 158, 52, ${0.48 + pulse * 0.14})`);
      grad.addColorStop(1, 'rgba(255, 86, 22, 0)');
    } else {
      grad.addColorStop(0, `rgba(255, 214, 134, ${0.88 * ember.intensity})`);
      grad.addColorStop(0.34, `rgba(255, 68, 32, ${0.62 * ember.intensity})`);
      grad.addColorStop(1, 'rgba(217, 30, 54, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp hot cherry core pinpoint synced with 0.8s radial pulse
    ctx.fillStyle = ember.isLighting ? '#fff6d4' : '#ff6430';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, ember.isLighting ? 2.6 + pulse * 0.7 : 2.0 + pulse * 0.65, 0, Math.PI * 2);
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
      const hx = 562 - offset.x;
      const hy = 278 - offset.y + bob;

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
    // (Leaves a clean gap around x=755..1230 where the enlarged foreground velvet settee sits)
    const leftPosts = [
      { x: 42 - offset.x, baseY: 718 - offset.y, height: 102 },
      { x: 268 - offset.x, baseY: 720 - offset.y, height: 100 },
      { x: 494 - offset.x, baseY: 720 - offset.y, height: 100 },
      { x: 720 - offset.x, baseY: 719 - offset.y, height: 100 },
    ];
    const rightPosts = [
      { x: 1236 - offset.x, baseY: 719 - offset.y, height: 102 },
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
   * Renders Section 2 of The Velvet Room ("The Stages"):
   * - Animates the left crimson stage pole dancer & right cyan/purple stage pole dancer
   *   from their 12-frame sprite sheets aligned directly onto each stage pole.
   * - Animates club spotlights, drifting floor mist, chandelier shimmer, and ambush highlights.
   * - Places animated crowds holding glowing green dollar bills standing right in front of
   *   both stages, waving money & tossing shimmering bills toward the dancers.
   */
  private drawShowroomStageBackdrop(
    ctx: CanvasRenderingContext2D,
    showroom: ShowroomRenderView,
    camera: Camera25D
  ): void {
    const offset = camera.getRenderOffset();
    const t = showroom.elapsed;

    ctx.save();

    const drawHdStageDancer = (
      assetId: string,
      poleX: number,
      poleBaseY: number,
      destH: number,
      fps: number,
      phaseOffset: number,
      shadowColor: string
    ) => {
      const dancer = this.assets.getImage(assetId);
      if (!dancer || dancer.frames.length === 0) return;

      const count = dancer.frames.length;
      const continuous = ((t + phaseOffset) * fps) % count;
      const idxA = Math.floor(continuous) % count;
      const idxB = (idxA + 1) % count;
      const frac = continuous - Math.floor(continuous);
      // Smooth cubic in-between cross-fade during the final 35% of each pose beat
      const rawBlend = frac > 0.65 ? (frac - 0.65) / 0.35 : 0;
      const blend = rawBlend * rawBlend * (3 - 2 * rawBlend);
      const swayX = Math.sin((t + phaseOffset) * 2.15) * 3.5;

      const frA = dancer.frames[idxA];
      const frB = dancer.frames[idxB];
      const destW = destH * (frA.width / Math.max(1, frA.height));
      const drawX = Math.round(poleX + swayX - destW * 0.5);
      const drawY = Math.round(poleBaseY - destH * 0.96);

      // Soft floor contact shadow beneath dancer boots
      ctx.fillStyle = shadowColor;
      ctx.beginPath();
      ctx.ellipse(poleX + swayX, poleBaseY + 2, 44, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (blend <= 0.01) {
        ctx.drawImage(
          dancer.image,
          frA.x,
          frA.y,
          frA.width,
          frA.height,
          drawX,
          drawY,
          Math.round(destW),
          Math.round(destH)
        );
      } else {
        ctx.globalAlpha = 1 - blend * 0.62;
        ctx.drawImage(
          dancer.image,
          frA.x,
          frA.y,
          frA.width,
          frA.height,
          drawX,
          drawY,
          Math.round(destW),
          Math.round(destH)
        );
        ctx.globalAlpha = blend;
        ctx.drawImage(
          dancer.image,
          frB.x,
          frB.y,
          frB.width,
          frB.height,
          drawX,
          drawY,
          Math.round(destW),
          Math.round(destH)
        );
      }
      ctx.restore();
    };

    // 1. Left Crimson Stage HD Animated Dancer (8-frame 4x2 HD sheet anchored to left stage)
    drawHdStageDancer(
      STAGE_ASSET_IDS.velvetShowroomDancerLeft,
      260 - offset.x,
      468 - offset.y,
      286,
      2.6,
      0,
      'rgba(22, 4, 12, 0.36)'
    );

    // 2. Right Blue/Purple Stage HD Animated Dancer (8-frame 4x2 HD sheet anchored to right stage)
    drawHdStageDancer(
      STAGE_ASSET_IDS.velvetShowroomDancerRight,
      1103 - offset.x,
      486 - offset.y,
      292,
      2.45,
      1.6,
      'rgba(10, 6, 26, 0.38)'
    );

    // 3. Subtle pulsing crimson/magenta & cyan/purple stage spotlight washes over both dancers
    const leftPulse = 0.14 + (Math.sin(t * 2.4) + 1) * 0.06;
    const leftSpot = ctx.createLinearGradient(185 - offset.x, 140 - offset.y, 265 - offset.x, 470 - offset.y);
    leftSpot.addColorStop(0, `rgba(255, 62, 118, ${leftPulse})`);
    leftSpot.addColorStop(0.65, `rgba(220, 48, 168, ${leftPulse * 0.55})`);
    leftSpot.addColorStop(1, 'rgba(220, 48, 168, 0)');
    ctx.fillStyle = leftSpot;
    ctx.beginPath();
    ctx.moveTo(155 - offset.x, 146 - offset.y);
    ctx.lineTo(315 - offset.x, 146 - offset.y);
    ctx.lineTo(385 + Math.sin(t * 1.1) * 18 - offset.x, 472 - offset.y);
    ctx.lineTo(105 + Math.sin(t * 1.1) * 18 - offset.x, 472 - offset.y);
    ctx.closePath();
    ctx.fill();

    const rightPulse = 0.14 + (Math.cos(t * 2.15) + 1) * 0.06;
    const rightSpot = ctx.createLinearGradient(1040 - offset.x, 148 - offset.y, 1110 - offset.x, 495 - offset.y);
    rightSpot.addColorStop(0, `rgba(72, 206, 255, ${rightPulse})`);
    rightSpot.addColorStop(0.65, `rgba(168, 72, 255, ${rightPulse * 0.55})`);
    rightSpot.addColorStop(1, 'rgba(168, 72, 255, 0)');
    ctx.fillStyle = rightSpot;
    ctx.beginPath();
    ctx.moveTo(980 - offset.x, 152 - offset.y);
    ctx.lineTo(1185 - offset.x, 152 - offset.y);
    ctx.lineTo(1265 + Math.cos(t * 1.05) * 18 - offset.x, 496 - offset.y);
    ctx.lineTo(960 + Math.cos(t * 1.05) * 18 - offset.x, 496 - offset.y);
    ctx.closePath();
    ctx.fill();

    // 4. Cheering money-waving crowds moved UP directly in front of both twin stages
    //    (behind Layer 2 playable floor so Richard & enemies fight cleanly in front)
    this.drawStageMoneyCrowd(ctx, 214 - offset.x, 578 - offset.y, 336, 118, false, t, 0);
    this.drawStageMoneyCrowd(ctx, 1072 - offset.x, 592 - offset.y, 336, 118, true, t, 2.1);

    // 5. Curtain & Booth emergence ambush highlight pulses + furniture slam floor ripples
    if (showroom.curtainWaveFlash > 0.02) {
      const a = Math.min(1, showroom.curtainWaveFlash) * 0.3;
      const cg = ctx.createRadialGradient(1080 - offset.x, 480 - offset.y, 18, 1080 - offset.x, 480 - offset.y, 175);
      cg.addColorStop(0, `rgba(110, 198, 255, ${a})`);
      cg.addColorStop(1, 'rgba(110, 198, 255, 0)');
      ctx.fillStyle = cg;
      ctx.fillRect(880 - offset.x, 300 - offset.y, 400, 340);
    }
    if (showroom.boothWaveFlash > 0.02) {
      const a = Math.min(1, showroom.boothWaveFlash) * 0.3;
      const bg = ctx.createRadialGradient(440 - offset.x, 470 - offset.y, 14, 440 - offset.x, 470 - offset.y, 165);
      bg.addColorStop(0, `rgba(255, 76, 124, ${a})`);
      bg.addColorStop(1, 'rgba(255, 76, 124, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(240 - offset.x, 310 - offset.y, 400, 320);
    }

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
   * LAYER 3 (Velvet Room Screen 2): Renders BOTH animated cigar-smoking guys tables
   * up front on the foreground-left apron with clean transparent backgrounds, pulsing
   * cigar embers, and rising smoke plumes.
   */
  private drawShowroomStageSmokingTables(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    elapsed: number
  ): void {
    const offset = camera.getRenderOffset();
    const smokeSheet = this.assets.getImage(STAGE_ASSET_IDS.velvetShowroomSmokingTables);
    if (!smokeSheet || smokeSheet.frames.length === 0) return;

    const frameCount = smokeSheet.frames.length;
    const placements = [
      { x: 152 - offset.x, bottomY: 734 - offset.y, drawW: 244, drawH: 230, mirror: false, phase: 0 },
      { x: 386 - offset.x, bottomY: 740 - offset.y, drawW: 244, drawH: 230, mirror: true, phase: 3.4 },
    ];

    ctx.save();
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const frameIdx = Math.floor(elapsed * 4.2 + p.phase) % frameCount;
      const fr = smokeSheet.frames[frameIdx];

      // Deep shadowed floor footprint beneath foreground cigar table
      ctx.fillStyle = 'rgba(6, 3, 12, 0.52)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.bottomY - 12, p.drawW * 0.46, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(p.x, p.bottomY);
      if (p.mirror) {
        ctx.scale(-1, 1);
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(
        smokeSheet.image,
        fr.x,
        fr.y,
        fr.width,
        fr.height,
        Math.round(-p.drawW * 0.5),
        Math.round(-p.drawH),
        Math.round(p.drawW),
        Math.round(p.drawH)
      );

      // Pulsing warm cigar embers + silky animated rising smoke plumes
      const emberOffsets = [
        { ex: -44, ey: -124, seed: 0.4 },
        { ex: -5, ey: -122, seed: 1.9 },
        { ex: 36, ey: -116, seed: 3.3 },
      ];
      for (let e = 0; e < emberOffsets.length; e++) {
        const em = emberOffsets[e];
        const glowPulse = 0.45 + (Math.sin(elapsed * 5.2 + p.phase + em.seed) + 1) * 0.28;
        const emberGrad = ctx.createRadialGradient(em.ex, em.ey, 1, em.ex, em.ey, 10);
        emberGrad.addColorStop(0, `rgba(255, 134, 52, ${glowPulse})`);
        emberGrad.addColorStop(1, 'rgba(255, 68, 28, 0)');
        ctx.fillStyle = emberGrad;
        ctx.beginPath();
        ctx.arc(em.ex, em.ey, 10, 0, Math.PI * 2);
        ctx.fill();

        for (let w = 0; w < 2; w++) {
          const life = (elapsed * 0.34 + p.phase * 0.25 + em.seed * 0.3 + w * 0.5) % 1;
          const riseY = em.ey - 14 - life * 112;
          const driftX = em.ex + Math.sin(life * Math.PI * 2.4 + em.seed) * (10 + life * 16) + life * 14;
          const radius = 9 + life * 22;
          const alpha = Math.sin(life * Math.PI) * 0.22;
          if (alpha <= 0.01) continue;

          const puffGrad = ctx.createRadialGradient(driftX, riseY, 2, driftX, riseY, radius);
          puffGrad.addColorStop(0, `rgba(222, 228, 244, ${alpha})`);
          puffGrad.addColorStop(0.6, `rgba(182, 188, 212, ${alpha * 0.5})`);
          puffGrad.addColorStop(1, 'rgba(182, 188, 212, 0)');
          ctx.fillStyle = puffGrad;
          ctx.beginPath();
          ctx.arc(driftX, riseY, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Renders a cheering club crowd standing in front of a stage, animated in overlapping
   * beat-synced sections with upper-body sway so their raised hands physically wave glowing
   * green dollar bills and toss occasional shimmering cash toward the dancer.
   */
  private drawStageMoneyCrowd(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    baseY: number,
    drawW: number,
    drawH: number,
    mirror: boolean,
    elapsed: number,
    phaseSeed: number
  ): void {
    const crowdAsset = this.assets.getImage(STAGE_ASSET_IDS.velvetShowroomMoneyCrowd);
    if (!crowdAsset) return;

    const img = crowdAsset.image;
    const fx = crowdAsset.frames.length > 0 ? crowdAsset.frames[0].x : 0;
    const fy = crowdAsset.frames.length > 0 ? crowdAsset.frames[0].y : 0;
    const fw =
      crowdAsset.frames.length > 0
        ? crowdAsset.frames[0].width
        : 'naturalWidth' in img
          ? img.naturalWidth
          : img.width;
    const fh =
      crowdAsset.frames.length > 0
        ? crowdAsset.frames[0].height
        : 'naturalHeight' in img
          ? img.naturalHeight
          : img.height;
    if (fw <= 0 || fh <= 0) return;

    ctx.save();
    ctx.translate(centerX, baseY);
    if (mirror) {
      ctx.scale(-1, 1);
    }

    // Soft grounded crowd shadow along the stage apron carpet
    ctx.fillStyle = 'rgba(6, 4, 12, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 2, drawW * 0.48, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Render 4 overlapping beat-synced crowd slices anchored at feet so arms & bills wave dynamically
    const slices = 4;
    const srcSliceW = fw / slices;
    const dstSliceW = drawW / slices;
    const leftEdge = -drawW * 0.5;

    for (let s = 0; s < slices; s++) {
      const phase = phaseSeed + s * 1.45;
      const bounceY = -Math.abs(Math.sin(elapsed * 4.4 + phase)) * 3.6;
      const waveSkew = Math.sin(elapsed * 5.6 + phase) * 0.05;
      const sliceCenterX = leftEdge + (s + 0.5) * dstSliceW;

      ctx.save();
      ctx.translate(sliceCenterX, bounceY);
      // Shear anchored at feet (y = 0) so heads & raised money hands sway side-to-side
      ctx.transform(1, 0, waveSkew, 1, 0, 0);

      const padSrc = s === 0 || s === slices - 1 ? 0 : 4;
      const padDst = padSrc * (dstSliceW / srcSliceW);
      ctx.drawImage(
        img,
        fx + s * srcSliceW - padSrc,
        fy,
        srcSliceW + padSrc * 2,
        fh,
        -dstSliceW * 0.5 - padDst,
        -drawH,
        dstSliceW + padDst * 2,
        drawH
      );
      ctx.restore();
    }

    // Animated waving glowing green bills + tossed fluttering cash accents above raised hands
    const billAnchors = [
      { rx: -0.43, ry: -0.84, p: 0.2 },
      { rx: -0.26, ry: -0.88, p: 1.5 },
      { rx: -0.05, ry: -0.9, p: 2.7 },
      { rx: 0.14, ry: -0.86, p: 3.9 },
      { rx: 0.34, ry: -0.88, p: 5.1 },
    ];

    for (let i = 0; i < billAnchors.length; i++) {
      const b = billAnchors[i];
      const p = phaseSeed + b.p;
      const bx = b.rx * drawW + Math.sin(elapsed * 5.8 + p) * 6;
      const by = b.ry * drawH - Math.abs(Math.sin(elapsed * 4.6 + p)) * 5;
      const tilt = Math.sin(elapsed * 7.2 + p) * 0.34;
      const glowAlpha = 0.24 + (Math.sin(elapsed * 6.5 + p) + 1) * 0.14;

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tilt);

      // Soft neon-green bill aura matching the sprite art
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      glow.addColorStop(0, `rgba(92, 255, 148, ${glowAlpha})`);
      glow.addColorStop(1, 'rgba(92, 255, 148, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();

      // Tiny waving crisp dollar bill sparkle
      ctx.fillStyle = `rgba(176, 255, 198, ${0.42 + glowAlpha * 0.6})`;
      ctx.fillRect(-7, -3.5, 14, 7);
      ctx.restore();
    }

    // 3 fluttering green dollar bills tossed gently up toward the stage dancer
    for (let k = 0; k < 3; k++) {
      const cycle = (elapsed * 0.42 + phaseSeed * 0.3 + k * 0.33) % 1;
      const fx = (-0.28 + k * 0.28) * drawW + Math.sin(cycle * Math.PI * 3 + k) * 18;
      const fy = -drawH * 0.78 - cycle * 95;
      const alpha = Math.sin(cycle * Math.PI) * 0.78;
      if (alpha <= 0.03) continue;

      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(Math.sin(cycle * Math.PI * 5 + k) * 0.65);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#52f588';
      ctx.strokeStyle = '#0c2e18';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-7, -3.5, 14, 7);
      ctx.strokeRect(-7, -3.5, 14, 7);
      ctx.fillStyle = '#d4ffe2';
      ctx.fillRect(-2.5, -1.5, 5, 3);
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Renders a depth-sorted interactive midground round cocktail table (upright or overturned)
   * modeled directly after the pleated burgundy-plum velvet tables in the smoking-patron artwork.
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

    // Deep velvet-noir contact shadow beneath the cocktail table
    ctx.fillStyle = 'rgba(7, 4, 12, 0.6)';
    ctx.beginPath();
    ctx.ellipse(
      sx + (table.overturned ? table.tiltDirection * 26 : 0),
      sy + 2,
      table.overturned ? 64 : 50,
      15,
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
      ctx.translate(table.tiltDirection * ease * 20, -ease * 14);
      ctx.rotate(table.tiltDirection * ease * 1.44);
    }

    // Dark mahogany round pedestal base & stout turned column
    ctx.fillStyle = '#240c16';
    ctx.strokeStyle = '#0b050b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -3, 25, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2f121e';
    ctx.fillRect(-6.5, -62, 13, 58);
    ctx.strokeRect(-6.5, -62, 13, 58);

    // Pleated & scalloped deep burgundy-plum velvet round tablecloth drape
    const clothGrad = ctx.createLinearGradient(-48, -64, 48, -14);
    clothGrad.addColorStop(0, '#370e1e');
    clothGrad.addColorStop(0.28, '#5c1e34');
    clothGrad.addColorStop(0.55, '#471427');
    clothGrad.addColorStop(0.82, '#5e2036');
    clothGrad.addColorStop(1, '#260814');
    ctx.fillStyle = clothGrad;
    ctx.strokeStyle = '#0b050b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-47, -62);
    ctx.lineTo(47, -62);
    ctx.lineTo(43, -15);
    // Scalloped wavy velvet hem matching the smoking-patron lounge tables
    ctx.quadraticCurveTo(32, -8, 22, -14);
    ctx.quadraticCurveTo(11, -7, 0, -13);
    ctx.quadraticCurveTo(-11, -7, -22, -14);
    ctx.quadraticCurveTo(-32, -8, -43, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Comic-ink vertical velvet drape fold lines for lush graphic depth
    ctx.strokeStyle = 'rgba(14, 4, 12, 0.72)';
    ctx.lineWidth = 1.8;
    const foldXs = [-31, -17, -2, 14, 29];
    for (let f = 0; f < foldXs.length; f++) {
      const fx = foldXs[f];
      ctx.beginPath();
      ctx.moveTo(fx, -54);
      ctx.quadraticCurveTo(fx * 0.92, -34, fx * 0.96, -15);
      ctx.stroke();
    }
    // Soft burgundy sheen catch-lights on drape ridges
    ctx.strokeStyle = 'rgba(150, 62, 92, 0.34)';
    ctx.lineWidth = 2;
    for (let f = 0; f < foldXs.length - 1; f++) {
      const rx = (foldXs[f] + foldXs[f + 1]) * 0.5;
      ctx.beginPath();
      ctx.moveTo(rx, -52);
      ctx.lineTo(rx * 0.95, -20);
      ctx.stroke();
    }

    // Round burgundy-plum velvet tabletop with subtle overhead club magenta/blue sheen
    const topGrad = ctx.createRadialGradient(-12, -67, 5, 0, -62, 50);
    topGrad.addColorStop(0, '#722a44');
    topGrad.addColorStop(0.58, '#4d182b');
    topGrad.addColorStop(1, '#2b0a17');
    ctx.fillStyle = topGrad;
    ctx.strokeStyle = '#0b050b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -62, 48, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle inner rim catch-light along tabletop edge
    ctx.strokeStyle = 'rgba(196, 108, 140, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -62, 44, 14, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Tabletop props when upright (moody amber votive candle glass & dark bottle)
    if (!table.overturned) {
      if (table.hasLamp) {
        // Warm amber votive glass candle matching the smoking lounge tables
        ctx.fillStyle = '#3a1b16';
        ctx.strokeStyle = '#0d060b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-6.5, -78, 13, 15, 2.5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffb84d';
        ctx.beginPath();
        ctx.roundRect(-4.5, -75, 9, 9, 1.5);
        ctx.fill();

        ctx.fillStyle = '#fff1b8';
        ctx.beginPath();
        ctx.ellipse(0, -76, 2.4, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Soft warm amber candlelight glow halo on the burgundy velvet
        const glow = ctx.createRadialGradient(0, -74, 2, 0, -74, 34);
        glow.addColorStop(0, `rgba(255, 198, 108, ${0.34 + Math.sin(elapsed * 5.2 + table.x) * 0.06})`);
        glow.addColorStop(1, 'rgba(255, 140, 56, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -74, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      if (table.hasBottle) {
        // Dark emerald champagne bottle with gold foil neck sitting beside the candle
        const bx = table.hasLamp ? 20 : 2;
        ctx.fillStyle = '#183e2a';
        ctx.strokeStyle = '#0b050b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(bx - 5.5, -82, 11, 20, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d4a33b';
        ctx.fillRect(bx - 2.6, -92, 5.2, 11);
        ctx.strokeRect(bx - 2.6, -92, 5.2, 11);
      }
    }

    ctx.restore();
  }

  /**
   * Renders pickupable, held, or spinning thrown Champagne Bottles & oversized Velvet Lounge
   * Club Chairs (~98px tall × ~68px wide, modeled directly after the smoking-patron artwork).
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

    // Ground shadow + subtle golden interactive glint when resting on the carpet
    if (weapon.state === 'ground') {
      const groundPos = camera.worldToScreen(weapon.position.x, 0, weapon.position.z);
      ctx.fillStyle = 'rgba(8, 5, 12, 0.56)';
      ctx.beginPath();
      ctx.ellipse(
        groundPos.x,
        groundPos.y + 2,
        weapon.kind === 'chair' ? 38 : 16,
        weapon.kind === 'chair' ? 10 : 6,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      const glint = 0.2 + (Math.sin(elapsed * 5.2 + weapon.position.x * 0.05) + 1) * 0.14;
      const auraY = weapon.kind === 'chair' ? sy - 38 : sy - 14;
      const auraR = weapon.kind === 'chair' ? 42 : 26;
      const aura = ctx.createRadialGradient(sx, auraY, 3, sx, auraY, auraR);
      aura.addColorStop(0, `rgba(255, 222, 128, ${glint})`);
      aura.addColorStop(1, 'rgba(255, 222, 128, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(sx, auraY, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    const groundLift = weapon.state === 'ground' ? (weapon.kind === 'chair' ? 42 : 12) : 0;
    ctx.translate(sx, sy - groundLift);
    if (weapon.state === 'thrown' || weapon.state === 'ground') {
      ctx.rotate(weapon.spinAngle);
    } else if (weapon.state === 'held') {
      ctx.scale(weapon.facing, 1);
      ctx.rotate(weapon.kind === 'chair' ? -0.28 : -0.35);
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
      // Oversized Graphic-Novel Velvet Lounge Club Chair (~98px tall × ~68px wide)
      // Modeled after the tall dark-mahogany & deep burgundy-plum chairs in the smoking-table art.
      // Local origin (0, 0) sits near seat center; feet touch y = +42, crest rises to y = -56.
      ctx.strokeStyle = '#0c050c';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';

      // Back pair of slightly recessed dark mahogany legs
      ctx.fillStyle = '#240b15';
      ctx.beginPath();
      ctx.moveTo(-24, 6);
      ctx.lineTo(-17, 6);
      ctx.lineTo(-20, 41);
      ctx.lineTo(-26, 41);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(15, 6);
      ctx.lineTo(22, 6);
      ctx.lineTo(24, 39);
      ctx.lineTo(18, 39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Horizontal dark mahogany stretcher bar between legs
      ctx.fillStyle = '#33111e';
      ctx.fillRect(-23, 24, 46, 5.5);
      ctx.strokeRect(-23, 24, 46, 5.5);

      // Tall arched dark mahogany backrest frame
      const backFrameGrad = ctx.createLinearGradient(-32, -56, 30, 8);
      backFrameGrad.addColorStop(0, '#3a1422');
      backFrameGrad.addColorStop(0.55, '#2a0d18');
      backFrameGrad.addColorStop(1, '#18060e');
      ctx.fillStyle = backFrameGrad;
      ctx.beginPath();
      ctx.moveTo(-31, 4);
      ctx.lineTo(-33, -40);
      ctx.quadraticCurveTo(-32, -56, -8, -56);
      ctx.lineTo(10, -56);
      ctx.quadraticCurveTo(28, -55, 29, -38);
      ctx.lineTo(25, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Plush upholstered deep burgundy-plum backrest cushion
      const backVelvetGrad = ctx.createLinearGradient(-26, -50, 22, -2);
      backVelvetGrad.addColorStop(0, '#6e263f');
      backVelvetGrad.addColorStop(0.5, '#4c1629');
      backVelvetGrad.addColorStop(1, '#2f0b18');
      ctx.fillStyle = backVelvetGrad;
      ctx.beginPath();
      ctx.moveTo(-25, 0);
      ctx.lineTo(-27, -37);
      ctx.quadraticCurveTo(-25, -49, -6, -49);
      ctx.lineTo(8, -49);
      ctx.quadraticCurveTo(22, -48, 22, -35);
      ctx.lineTo(19, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle tufted crease & rim highlight on velvet backrest
      ctx.strokeStyle = 'rgba(176, 86, 118, 0.32)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-21, -40);
      ctx.quadraticCurveTo(-4, -46, 15, -42);
      ctx.stroke();

      // Front pair of stout tapered mahogany legs
      ctx.strokeStyle = '#0c050c';
      ctx.lineWidth = 2.6;
      ctx.fillStyle = '#3c1625';
      ctx.beginPath();
      ctx.moveTo(-30, 8);
      ctx.lineTo(-22, 8);
      ctx.lineTo(-25, 42);
      ctx.lineTo(-32, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(22, 8);
      ctx.lineTo(30, 8);
      ctx.lineTo(32, 42);
      ctx.lineTo(25, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Thick plush contoured burgundy-plum velvet seat cushion (68px wide × 15px thick)
      const seatGrad = ctx.createLinearGradient(-34, -6, 34, 11);
      seatGrad.addColorStop(0, '#782b46');
      seatGrad.addColorStop(0.55, '#54192e');
      seatGrad.addColorStop(1, '#310b19');
      ctx.fillStyle = seatGrad;
      ctx.beginPath();
      ctx.roundRect(-34, -5, 68, 16, 6);
      ctx.fill();
      ctx.stroke();

      // Dark wood apron rail directly under seat cushion + subtle curved side armrest contour
      ctx.fillStyle = '#290d18';
      ctx.fillRect(-30, 9, 60, 5);
      ctx.strokeRect(-30, 9, 60, 5);

      ctx.strokeStyle = 'rgba(186, 94, 128, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-28, -2);
      ctx.lineTo(28, -2);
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
   * LAYER 3 (Velvet Room Screen 2 — The Stages):
   * Drawn strictly AFTER all Layer 2 playable-floor entities, tables, and particles:
   * 1. Both animated cigar-smoking guys tables positioned UP FRONT TO THE LEFT with
   *    clean transparent silhouettes and rising cigar smoke.
   * 2. Deep noir foreground architectural pillars framing the extreme left & right edges.
   */
  private drawForegroundShowroomTables(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    elapsed: number
  ): void {
    const offset = camera.getRenderOffset();
    const W = GAME_CONFIG.LOGICAL_WIDTH;
    const H = GAME_CONFIG.LOGICAL_HEIGHT;

    ctx.save();

    // 1. Both animated cigar-smoking guys tables up front on the foreground-left apron
    this.drawShowroomStageSmokingTables(ctx, camera, elapsed);

    // Subtle shadowed foreground bottom vignette so foreground tables blend naturally into noir depth
    const apronShade = ctx.createLinearGradient(0, H - 96, 0, H);
    apronShade.addColorStop(0, 'rgba(6, 4, 10, 0)');
    apronShade.addColorStop(1, 'rgba(6, 4, 10, 0.42)');
    ctx.fillStyle = apronShade;
    ctx.fillRect(0, H - 96, W, 96);

    // 2. Theatrical foreground architectural pillars framing the left & right edges
    const drawForegroundPillar = (x: number, width: number, isRight: boolean) => {
      ctx.save();
      const grad = ctx.createLinearGradient(x, 0, x + width, 0);
      if (!isRight) {
        grad.addColorStop(0, '#07050a');
        grad.addColorStop(0.55, '#190a14');
        grad.addColorStop(0.84, '#2d1220');
        grad.addColorStop(1, '#09060d');
      } else {
        grad.addColorStop(0, '#09060d');
        grad.addColorStop(0.16, '#1f1232');
        grad.addColorStop(0.45, '#120a20');
        grad.addColorStop(1, '#07050a');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, width, H);

      // Subtle gilded noir pinstripe & crimson/cyan rim catch-light along the inner edge
      const innerX = isRight ? x + 3 : x + width - 4;
      ctx.fillStyle = isRight ? 'rgba(116, 198, 255, 0.24)' : 'rgba(217, 30, 54, 0.28)';
      ctx.fillRect(innerX, 0, 2.5, H);

      // Ornate gold-trimmed column capital & plinth band
      ctx.fillStyle = 'rgba(218, 174, 86, 0.34)';
      ctx.fillRect(x, 66, width, 4);
      ctx.fillRect(x, H - 84, width, 4);
      ctx.restore();
    };

    drawForegroundPillar(-6 - offset.x * 0.15, 42, false);
    drawForegroundPillar(W - 36 - offset.x * 0.15, 42, true);

    ctx.restore();
  }

  /**
   * Computes a realistic electrical buzz flicker multiplier:
   * steady glow ~90% of the time with occasional rapid 2-frame (~33ms) micro-flickers.
   */
  private computeNeonElectricalFlicker(elapsed: number, seed = 0): number {
    const cycle = (elapsed + seed) % 4.4;
    const microA = cycle >= 1.92 && cycle < 1.955; // 2-frame micro-dip
    const microB = cycle >= 2.02 && cycle < 2.055; // rapid double-tap buzz
    const microC = cycle >= 3.96 && cycle < 3.995; // occasional single micro-flicker
    if (microA || microC) return 0.32;
    if (microB) return 0.48;
    return 0.97 + Math.sin(elapsed * 15 + seed) * 0.018;
  }

  /**
   * Three-layer neon sign bloom using layered radial gradients + canvas shadowBlur:
   * 1. Wide ambient light spill onto surrounding brick facade & shimmering wet pavement reflection
   * 2. Saturated neon mid-glow (#D91E36 crimson or #00F3FF cyan)
   * 3. Bright white-hot core highlight along the neon tubing
   */
  private drawThreeLayerNeonBloom(
    ctx: CanvasRenderingContext2D,
    cfg: {
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      tiltRad: number;
      power: number;
      midHex: string;
      midRgb: string;
      spillRgb: string;
      pavementY: number;
      pavementRx: number;
      pavementPower?: number;
      tubeLines?: Array<{ x1: number; y1: number; x2: number; y2: number }>;
    }
  ): void {
    const p = Math.max(0, Math.min(1, cfg.power));
    if (p <= 0.02) return;
    const pp = cfg.pavementPower !== undefined ? Math.max(0, Math.min(1, cfg.pavementPower)) : p;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // LAYER 1A: Wide ambient light spill illuminating the surrounding wall & night mist
    const wallSpillR = Math.max(cfg.rx, cfg.ry) * 2.15;
    const wallSpill = ctx.createRadialGradient(
      cfg.cx,
      cfg.cy + 16,
      Math.min(cfg.rx, cfg.ry) * 0.25,
      cfg.cx,
      cfg.cy + 32,
      wallSpillR
    );
    wallSpill.addColorStop(0, `rgba(${cfg.spillRgb}, ${0.34 * p})`);
    wallSpill.addColorStop(0.45, `rgba(${cfg.spillRgb}, ${0.15 * p})`);
    wallSpill.addColorStop(1, `rgba(${cfg.spillRgb}, 0)`);
    ctx.fillStyle = wallSpill;
    ctx.beginPath();
    ctx.arc(cfg.cx, cfg.cy + 24, wallSpillR, 0, Math.PI * 2);
    ctx.fill();

    // LAYER 1B: Wet pavement puddle reflection directly beneath the neon sign
    if (pp > 0.015) {
      ctx.save();
      ctx.translate(cfg.cx, cfg.pavementY);
      ctx.scale(1, 0.22);
      const puddleGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, cfg.pavementRx);
      puddleGrad.addColorStop(0, `rgba(255, 232, 244, ${0.32 * pp})`);
      puddleGrad.addColorStop(0.32, `rgba(${cfg.midRgb}, ${0.34 * pp})`);
      puddleGrad.addColorStop(0.75, `rgba(${cfg.spillRgb}, ${0.14 * pp})`);
      puddleGrad.addColorStop(1, `rgba(${cfg.spillRgb}, 0)`);
      ctx.fillStyle = puddleGrad;
      ctx.beginPath();
      ctx.arc(0, 0, cfg.pavementRx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // LAYER 2: Saturated neon mid-glow (#D91E36 crimson / #00F3FF cyan) with canvas shadowBlur
    ctx.save();
    ctx.translate(cfg.cx, cfg.cy);
    ctx.rotate(cfg.tiltRad);
    ctx.shadowColor = cfg.midHex;
    ctx.shadowBlur = 34 * p;
    const midGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, cfg.rx * 1.15);
    midGrad.addColorStop(0, `rgba(${cfg.midRgb}, ${0.42 * p})`);
    midGrad.addColorStop(0.55, `rgba(${cfg.midRgb}, ${0.22 * p})`);
    midGrad.addColorStop(1, `rgba(${cfg.midRgb}, 0)`);
    ctx.fillStyle = midGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, cfg.rx * 1.05, cfg.ry * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // LAYER 3: Bright white-hot core highlight along the neon tubing
    ctx.save();
    ctx.shadowColor = cfg.midHex;
    ctx.shadowBlur = 16 * p;
    ctx.lineCap = 'round';
    if (cfg.tubeLines && cfg.tubeLines.length > 0) {
      for (let i = 0; i < cfg.tubeLines.length; i++) {
        const seg = cfg.tubeLines[i];
        // Saturated inner halo stroke
        ctx.strokeStyle = `rgba(${cfg.midRgb}, ${0.58 * p})`;
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // White-hot neon core filament
        ctx.strokeStyle = `rgba(255, 248, 252, ${0.72 * p})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
    } else {
      const coreGrad = ctx.createRadialGradient(cfg.cx, cfg.cy, 2, cfg.cx, cfg.cy, cfg.rx * 0.65);
      coreGrad.addColorStop(0, `rgba(255, 248, 252, ${0.44 * p})`);
      coreGrad.addColorStop(0.5, `rgba(${cfg.midRgb}, ${0.24 * p})`);
      coreGrad.addColorStop(1, `rgba(${cfg.midRgb}, 0)`);
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.ellipse(cfg.cx, cfg.cy, cfg.rx * 0.72, cfg.ry * 0.56, cfg.tiltRad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  /**
   * Unifies all stage plates into one cohesive 2:00 AM Neo-Noir Dark & Neon look:
   * deepens shadows with cool midnight-indigo multiply contrast & subtle upper sky haze
   * without washing out comic ink linework or foreground character silhouettes.
   */
  private drawNeoNoirStageGrading(
    ctx: CanvasRenderingContext2D,
    frame: RenderFrameContext,
    W: number,
    H: number
  ): void {
    ctx.save();
    const isVelvet =
      frame.level.id === 'velvet_grand_entrance' ||
      frame.level.id === 'velvet_grand_showroom' ||
      frame.level.id === 'velvet_sapphire_lounge' ||
      frame.level.id === 'velvet_vip_corridor' ||
      frame.level.id === 'velvet_backstage' ||
      frame.level.id === 'velvet_room_entrance' ||
      frame.level.id === 'velvet_room_showroom';
    const isVelvetStreet =
      frame.level.id === 'velvet_lounge_street' ||
      frame.level.id === 'subway_exit_platform';
    const isIndustrial =
      frame.level.id === 'industrial_butcher_room' ||
      frame.level.id === 'industrial_freezer_hall' ||
      frame.level.id === 'industrial_chem_lab' ||
      frame.level.id === 'industrial_sector_4' ||
      frame.level.id === 'industrial_vat_catwalk' ||
      frame.level.id === 'parking_garage' ||
      frame.level.id === 'gridlock_sniper_street' ||
      frame.level.id === 'gridlock_hunters_truck' ||
      frame.level.id === 'sloan_tower_blockade';
    const isArcade = frame.level.id === 'midnight_arcade';

    // Subtle cool obsidian-indigo nocturnal multiply tint to unify warm/flat areas into deep noir
    ctx.globalCompositeOperation = 'multiply';
    const grade = ctx.createLinearGradient(0, 0, 0, H);
    if (isVelvetStreet) {
      // Keep the attached Velvet Lounge street photography vivid while matching midnight contrast
      grade.addColorStop(0, 'rgba(222, 224, 246, 0.95)');
      grade.addColorStop(0.6, 'rgba(234, 232, 248, 0.96)');
      grade.addColorStop(1, 'rgba(208, 212, 238, 0.94)');
    } else if (isIndustrial) {
      // Preserve crisp industrial comic linework, frosted ice blues, and glowing vat colors
      grade.addColorStop(0, 'rgba(224, 232, 238, 0.96)');
      grade.addColorStop(0.6, 'rgba(236, 238, 242, 0.97)');
      grade.addColorStop(1, 'rgba(208, 216, 226, 0.95)');
    } else if (isVelvet) {
      grade.addColorStop(0, 'rgba(198, 174, 212, 0.88)');
      grade.addColorStop(0.6, 'rgba(218, 198, 214, 0.92)');
      grade.addColorStop(1, 'rgba(170, 152, 192, 0.86)');
    } else if (isArcade) {
      grade.addColorStop(0, 'rgba(195, 192, 232, 0.92)');
      grade.addColorStop(1, 'rgba(180, 178, 224, 0.92)');
    } else {
      grade.addColorStop(0, 'rgba(176, 186, 226, 0.86)');
      grade.addColorStop(0.55, 'rgba(202, 206, 232, 0.91)');
      grade.addColorStop(1, 'rgba(164, 172, 216, 0.85)');
    }
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /**
   * Renders live Neo-Noir ambient weather & atmosphere over gameplay:
   * - Outdoor Streets, Velvet Street Arrival, Gridlock & Basketball Court: diagonal neon-catching midnight drizzle + low curb mist
   * - Velvet Room Interiors: drifting smoky crimson/gold haze & floating dust motes
   * - Midnight Arcade: subtle neon floor reflection shimmer
   */
  private drawNeoNoirAmbientWeather(
    ctx: CanvasRenderingContext2D,
    frame: RenderFrameContext,
    W: number,
    H: number
  ): void {
    const levelId = frame.level.id;
    const t = frame.visualClock;
    const camX = frame.camera.getX();

    if (
      levelId === 'confessions_alley' ||
      levelId === 'basketball_court_minigame' ||
      levelId === 'velvet_lounge_street' ||
      levelId === 'gridlock_sniper_street' ||
      levelId === 'gridlock_hunters_truck' ||
      levelId === 'sloan_tower_blockade'
    ) {
      // 1. Subtle low-lying neon curb mist drifting slowly along the wet asphalt
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const localRgb = this.sampleLocalNeonRgb(camX + W * 0.5, levelId) ?? '0, 229, 255';
      const mistShift = (t * 22) % 360;
      const mistGrad = ctx.createLinearGradient(0, H - 155, 0, H);
      mistGrad.addColorStop(0, `rgba(${localRgb}, 0)`);
      mistGrad.addColorStop(0.65, `rgba(${localRgb}, 0.065)`);
      mistGrad.addColorStop(1, `rgba(${localRgb}, 0.13)`);
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, H - 155, W, 155);

      // Soft drifting mist banks
      for (let m = 0; m < 3; m++) {
        const mx = ((m * 480 + mistShift * (m % 2 === 0 ? 1 : -0.7)) % (W + 420)) - 210;
        const my = H - 72 + (m % 2) * 18;
        const puff = ctx.createRadialGradient(mx, my, 18, mx, my, 240);
        puff.addColorStop(0, `rgba(${localRgb}, 0.08)`);
        puff.addColorStop(1, `rgba(${localRgb}, 0)`);
        ctx.fillStyle = puff;
        ctx.fillRect(mx - 240, my - 72, 480, 144);
      }
      ctx.restore();

      // 2. Zero-allocation object-pooled diagonal neon-reactive midnight drizzle & splashes
      const streaks = frame.particles.getRainStreaks();
      const splashes = frame.particles.getRainSplashes();
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < streaks.length; i++) {
        const d = streaks[i];
        if (!d.active) continue;
        const dropRgb =
          d.colorSlot === 0
            ? localRgb
            : d.colorSlot === 1
              ? '148, 226, 255'
              : '198, 214, 244';
        ctx.strokeStyle = `rgba(${dropRgb}, ${d.alpha * 0.78})`;
        ctx.lineWidth = d.lineWidth;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.length * 0.155, d.y + d.length);
        ctx.stroke();
      }

      for (let i = 0; i < splashes.length; i++) {
        const sp = splashes[i];
        if (!sp.active) continue;
        const phase = 1 - Math.max(0, sp.life / Math.max(0.001, sp.maxLife));
        const sr = 2 + phase * sp.maxRadius;
        ctx.strokeStyle = `rgba(${localRgb}, ${(1 - phase) * 0.24})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sr, sr * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (levelId === 'velvet_room_entrance' || levelId === 'velvet_room_showroom') {
      // Floating smoky crimson/gold motes & subtle atmospheric spotlight haze
      const moteCount = this.isMobilePerfMode ? 16 : 32;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < moteCount; i++) {
        const h1 = ((i * 2654435761) >>> 0);
        const h2 = ((i * 2246822519) >>> 0);
        const mx = ((h1 % W) + Math.sin(t * 0.45 + i) * 34 + W) % W;
        const my = ((h2 % (H - 80)) - t * (8 + (i % 6) * 2) + H * 20) % (H - 60);
        const flicker = 0.4 + 0.6 * Math.sin(t * 1.9 + i * 1.7);
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(255, 62, 136, ${0.22 * flicker})`
            : i % 3 === 1
              ? `rgba(0, 229, 255, ${0.16 * flicker})`
              : `rgba(255, 214, 138, ${0.22 * flicker})`;
        ctx.beginPath();
        ctx.arc(mx, my, 1.4 + (i % 3) * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawCourtNeonFloodlights(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    visualClock: number,
    W: number
  ): void {
    const offset = camera.getRenderOffset();
    const pulse = 0.86 + 0.14 * Math.sin(visualClock * 2.1);

    // Left magenta-violet stadium light beam
    const leftX = 330 - offset.x;
    if (leftX > -420 && leftX < W + 420) {
      this.drawThreeLayerNeonBloom(ctx, {
        cx: leftX,
        cy: 92 - offset.y,
        rx: 130,
        ry: 64,
        tiltRad: 0.22,
        power: 0.72 * pulse,
        midHex: '#ff2ea8',
        midRgb: '255, 68, 198',
        spillRgb: '188, 42, 226',
        pavementY: 575 - offset.y,
        pavementRx: 210,
      });
    }

    // Right electric cyan stadium floodlight
    const rightX = 985 - offset.x;
    if (rightX > -420 && rightX < W + 420) {
      this.drawThreeLayerNeonBloom(ctx, {
        cx: rightX,
        cy: 112 - offset.y,
        rx: 126,
        ry: 62,
        tiltRad: -0.18,
        power: 0.8 * pulse,
        midHex: '#00e5ff',
        midRgb: '0, 229, 255',
        spillRgb: '0, 180, 240',
        pavementY: 565 - offset.y,
        pavementRx: 215,
      });
    }
  }

  /**
   * Renders live three-layer neon blooms & realistic electrical micro-flicker across ALL
   * 7 blocks of Confessions Alley:
   * - Block 0: Confessions pink/magenta marquee + cyan alley lamp
   * - Block 1: Loading Dock electric cyan wall-cage lamp
   * - Block 2: Overpass hot-magenta tunnel spill + warm amber security door bulb
   * - Block 3: Cross-Street flickering pink neon arrow + warm sodium fenced-court hoop glow
   * - Block 4: Lower Street neon pink arrow + ARCADE magenta/cyan marquee + BAR warm amber neon
   * - Block 4b: Joe's Barber Shop alley pink arrow + spinning crimson/blue barber pole + warm window
   * - Block 5: The Velvet Lounge crimson neon marquee + twin warm sconces
   */
  private drawStageNeonLighting(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    visualClock: number,
    W: number
  ): void {
    const offset = camera.getRenderOffset();

    // Block 0: Confessions Neon Sign (world x~264, y~148) + right cyan alley lamp (world x~1056, y~206)
    const confessionsX = 264 - offset.x;
    if (confessionsX > -420 && confessionsX < W + 420) {
      const flicker = this.computeNeonElectricalFlicker(visualClock, 0.4);
      this.drawThreeLayerNeonBloom(ctx, {
        cx: confessionsX,
        cy: 148 - offset.y,
        rx: 186,
        ry: 82,
        tiltRad: 0.14,
        power: flicker,
        midHex: '#ff2ea8',
        midRgb: '255, 46, 168',
        spillRgb: '226, 26, 134',
        pavementY: 678 - offset.y,
        pavementRx: 245,
        tubeLines: [
          {
            x1: 96 - offset.x,
            y1: 192 - offset.y,
            x2: 438 - offset.x,
            y2: 204 - offset.y,
          },
        ],
      });

      const lampX = 1056 - offset.x;
      if (lampX > -260 && lampX < W + 260) {
        const cyanFlicker = this.computeNeonElectricalFlicker(visualClock, 2.3);
        this.drawThreeLayerNeonBloom(ctx, {
          cx: lampX,
          cy: 206 - offset.y,
          rx: 88,
          ry: 50,
          tiltRad: 0,
          power: cyanFlicker * 0.78,
          midHex: '#00e5ff',
          midRgb: '0, 229, 255',
          spillRgb: '0, 184, 238',
          pavementY: 678 - offset.y,
          pavementRx: 155,
        });
      }
    }

    // Block 1: Loading Dock Electric Cyan Cage Lamp (world x = 1280 + 712 = 1992, y~242)
    const dockLampX = 1992 - offset.x;
    if (dockLampX > -340 && dockLampX < W + 340) {
      const dockFlicker = this.computeNeonElectricalFlicker(visualClock, 3.1);
      this.drawThreeLayerNeonBloom(ctx, {
        cx: dockLampX,
        cy: 242 - offset.y,
        rx: 112,
        ry: 74,
        tiltRad: 0,
        power: dockFlicker * 0.85,
        midHex: '#00e5ff',
        midRgb: '0, 229, 255',
        spillRgb: '24, 152, 255',
        pavementY: 642 - offset.y,
        pavementRx: 185,
      });
    }

    // Block 2: Overpass Hot-Magenta Underpass Alley (world x = 2560 + 498 = 3058, y~406) + Door Bulb (x=3668, y=354)
    const overpassX = 3058 - offset.x;
    if (overpassX > -380 && overpassX < W + 380) {
      const ovFlicker = this.computeNeonElectricalFlicker(visualClock, 4.2);
      this.drawThreeLayerNeonBloom(ctx, {
        cx: overpassX,
        cy: 406 - offset.y,
        rx: 108,
        ry: 118,
        tiltRad: 0,
        power: ovFlicker * 0.82,
        midHex: '#ff2ea8',
        midRgb: '255, 34, 158',
        spillRgb: '210, 20, 128',
        pavementY: 642 - offset.y,
        pavementRx: 195,
      });

      const doorBulbX = 3668 - offset.x;
      if (doorBulbX > -220 && doorBulbX < W + 220) {
        this.drawThreeLayerNeonBloom(ctx, {
          cx: doorBulbX,
          cy: 354 - offset.y,
          rx: 56,
          ry: 34,
          tiltRad: 0,
          power: 0.65,
          midHex: '#f5b841',
          midRgb: '255, 204, 96',
          spillRgb: '235, 148, 48',
          pavementY: 610 - offset.y,
          pavementRx: 92,
        });
      }
    }

    // Block 3: Cross-Street Pink Neon Arrow (x=3962, y=264) & Fenced Court Amber Flood (x=4840, y=220)
    const arrow3X = 3962 - offset.x;
    if (arrow3X > -340 && arrow3X < W + 340) {
      const f3 = this.computeNeonElectricalFlicker(visualClock, 5.4);
      this.drawThreeLayerNeonBloom(ctx, {
        cx: arrow3X,
        cy: 264 - offset.y,
        rx: 96,
        ry: 44,
        tiltRad: 0,
        power: f3 * 0.88,
        midHex: '#ff2ea8',
        midRgb: '255, 46, 198',
        spillRgb: '220, 24, 165',
        pavementY: 590 - offset.y,
        pavementRx: 150,
      });
    }
    const hoop3X = 4840 - offset.x;
    if (hoop3X > -360 && hoop3X < W + 360) {
      this.drawThreeLayerNeonBloom(ctx, {
        cx: hoop3X,
        cy: 224 - offset.y,
        rx: 136,
        ry: 96,
        tiltRad: 0,
        power: 0.62,
        midHex: '#f5b841',
        midRgb: '255, 178, 86',
        spillRgb: '235, 126, 48',
        pavementY: 605 - offset.y,
        pavementRx: 185,
      });
    }

    // Block 4: Lower Street — Pink Arrow (x=5612), ARCADE Magenta/Cyan (x=5902), BAR Amber (x=6124)
    const arcadeSignX = 5902 - offset.x;
    if (arcadeSignX > -460 && arcadeSignX < W + 460) {
      const fArc = this.computeNeonElectricalFlicker(visualClock, 6.2);
      this.drawThreeLayerNeonBloom(ctx, {
        cx: 5612 - offset.x,
        cy: 332 - offset.y,
        rx: 82,
        ry: 38,
        tiltRad: 0,
        power: fArc * 0.84,
        midHex: '#ff2ea8',
        midRgb: '255, 46, 198',
        spillRgb: '226, 26, 168',
        pavementY: 632 - offset.y,
        pavementRx: 135,
      });
      this.drawThreeLayerNeonBloom(ctx, {
        cx: arcadeSignX,
        cy: 304 - offset.y,
        rx: 134,
        ry: 52,
        tiltRad: 0,
        power: fArc * 0.94,
        midHex: '#ff2ea8',
        midRgb: '255, 62, 188',
        spillRgb: '0, 212, 255',
        pavementY: 638 - offset.y,
        pavementRx: 185,
      });
      this.drawThreeLayerNeonBloom(ctx, {
        cx: 6124 - offset.x,
        cy: 318 - offset.y,
        rx: 94,
        ry: 42,
        tiltRad: 0,
        power: 0.82,
        midHex: '#f5b841',
        midRgb: '255, 178, 66',
        spillRgb: '245, 134, 38',
        pavementY: 638 - offset.y,
        pavementRx: 145,
      });
    }

    // Block 4b: Joe's Barber Shop — Spinning Crimson/Cyan Pole (x=7086), Gold Window Spill (x=7318)
    const barberPanelX = 7086 - offset.x;
    if (barberPanelX > -520 && barberPanelX < W + 520) {
      const poleSwap = 0.5 + 0.5 * Math.sin(visualClock * 3.8);
      // Spinning Red/Blue Neo-Noir Barber Pole Bloom + Wet Asphalt Reflection
      this.drawThreeLayerNeonBloom(ctx, {
        cx: barberPanelX,
        cy: 344 - offset.y,
        rx: 66,
        ry: 78,
        tiltRad: 0,
        power: 0.82,
        midHex: poleSwap > 0.5 ? '#ff1e56' : '#00e5ff',
        midRgb: poleSwap > 0.5 ? '255, 36, 92' : '0, 214, 255',
        spillRgb: poleSwap > 0.5 ? '220, 24, 72' : '0, 156, 255',
        pavementY: 638 - offset.y,
        pavementRx: 142,
      });
      // Warm golden window sheen across wet sidewalk
      this.drawThreeLayerNeonBloom(ctx, {
        cx: 7318 - offset.x,
        cy: 374 - offset.y,
        rx: 174,
        ry: 92,
        tiltRad: 0,
        power: 0.44,
        midHex: '#f5b841',
        midRgb: '255, 198, 102',
        spillRgb: '240, 154, 58',
        pavementY: 642 - offset.y,
        pavementRx: 210,
      });
    }

    // Block 5: Custom Subway Entrance Stage (worldX: 7680..8960) — Twin white globe lamps, HOTEL/MOTEL neon & violet stairwell
    const subwayBlockX = 8420 - offset.x;
    if (subwayBlockX > -620 && subwayBlockX < W + 620) {
      const fSub = this.computeNeonElectricalFlicker(visualClock, 8.3);
      const stairPulse = 0.78 + 0.22 * Math.sin(visualClock * 2.8);
      // Blue HOTEL & Pink MOTEL vertical neon blooms on left facade
      this.drawThreeLayerNeonBloom(ctx, {
        cx: 7680 + 344 - offset.x,
        cy: 146 - offset.y,
        rx: 56,
        ry: 86,
        tiltRad: 0,
        power: fSub * 0.62,
        midHex: '#00e5ff',
        midRgb: '0, 214, 255',
        spillRgb: '14, 165, 233',
        pavementY: 576 - offset.y,
        pavementRx: 140,
      });
      this.drawThreeLayerNeonBloom(ctx, {
        cx: 7680 + 408 - offset.x,
        cy: 152 - offset.y,
        rx: 42,
        ry: 72,
        tiltRad: 0,
        power: 0.56,
        midHex: '#ff2ea8',
        midRgb: '255, 46, 168',
        spillRgb: '216, 26, 150',
        pavementY: 576 - offset.y,
        pavementRx: 110,
      });
      // Twin frosted-white subway globe lamp soft halos
      for (const globe of [
        { x: 7680 + 658, y: 100 },
        { x: 7680 + 1052, y: 76 },
      ]) {
        const gx = globe.x - offset.x;
        const gy = globe.y - offset.y;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const halo = ctx.createRadialGradient(gx, gy, 12, gx, gy, 118);
        halo.addColorStop(0, `rgba(232, 248, 255, ${0.34 * stairPulse})`);
        halo.addColorStop(0.5, `rgba(148, 224, 255, ${0.12 * stairPulse})`);
        halo.addColorStop(1, 'rgba(148, 224, 255, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(gx, gy, 118, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Underground violet/cyan stairwell radiance rising from the subway steps
      this.drawThreeLayerNeonBloom(ctx, {
        cx: 7680 + 952 - offset.x,
        cy: 454 - offset.y,
        rx: 138,
        ry: 78,
        tiltRad: 0,
        power: 0.68 * stairPulse,
        midHex: '#c084fc',
        midRgb: '168, 85, 247',
        spillRgb: '0, 229, 255',
        pavementY: 598 - offset.y,
        pavementRx: 180,
      });
    }
  }

  private static readonly CONFESSIONS_NEON_CROP = {
    sx: 62,
    sy: 44,
    sw: 414,
    sh: 176,
    origCx: 62 + 414 * 0.5, // 269
    origCy: 44 + 176 * 0.5, // 132
  } as const;

  /**
   * Extracts ONLY the glowing pink "Confessions" hand-lettered neon tubes & underline swash
   * from stage_tile_0.jpg onto a cached transparent canvas so the sign can flicker on BIG
   * and centered over pure black with zero brick wall or box edges, then land 1:1 on the facade.
   */
  private getIsolatedConfessionsNeon(
    sourceImg: HTMLImageElement | HTMLCanvasElement
  ): HTMLCanvasElement | null {
    if (this.confessionsNeonCanvas) return this.confessionsNeonCanvas;
    if (typeof document === 'undefined') return null;

    const { sx, sy, sw, sh } = RenderPipeline.CONFESSIONS_NEON_CROP;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const octx = c.getContext('2d', { willReadFrequently: true });
    if (!octx) return null;

    const srcW = sourceImg instanceof HTMLImageElement ? sourceImg.naturalWidth : sourceImg.width;
    const srcH = sourceImg instanceof HTMLImageElement ? sourceImg.naturalHeight : sourceImg.height;
    if (srcW === 0 || srcH === 0) return null;

    // Draw scaled crop matching 1280x720 stage coordinates
    const scaleX = srcW / GAME_CONFIG.LOGICAL_WIDTH;
    const scaleY = srcH / GAME_CONFIG.LOGICAL_HEIGHT;
    octx.drawImage(
      sourceImg,
      sx * scaleX,
      sy * scaleY,
      sw * scaleX,
      sh * scaleY,
      0,
      0,
      sw,
      sh
    );

    const imgData = octx.getImageData(0, 0, sw, sh);
    const data = imgData.data;

    // Polygon in 1280x720 coordinates isolating "Confessions" & excluding the upstairs window & awning lamp
    const poly: ReadonlyArray<[number, number]> = [
      [66, 52],
      [188, 52],
      [208, 78],
      [308, 76],
      [468, 122],
      [472, 208],
      [66, 214],
    ];
    const pointInPoly = (px: number, py: number): boolean => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0];
        const yi = poly[i][1];
        const xj = poly[j][0];
        const yj = poly[j][1];
        const intersect =
          yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    };

    for (let y = 0; y < sh; y++) {
      const gy = sy + y;
      const row = y * sw;
      for (let x = 0; x < sw; x++) {
        const gx = sx + x;
        const p = (row + x) << 2;
        if (!pointInPoly(gx, gy)) {
          data[p] = 0;
          data[p + 1] = 0;
          data[p + 2] = 0;
          data[p + 3] = 0;
          continue;
        }
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        // Isolate glowing neon tube core (high green + pink) & immediate intense pink aura,
        // completely zeroing out dark lit brick & signboard border lines
        const core = Math.max(0, Math.min(1, (g - 38) / 106));
        const glow = Math.max(0, Math.min(1, ((r + b) * 0.5 - 172) / 72));
        let alpha = Math.max(core, glow * glow * 0.9);
        const edgeDist = Math.min(x, sw - 1 - x, y, sh - 1 - y);
        if (edgeDist < 10) alpha *= edgeDist / 10;

        if (alpha < 0.025) {
          data[p] = 0;
          data[p + 1] = 0;
          data[p + 2] = 0;
          data[p + 3] = 0;
        } else {
          data[p] = Math.min(255, Math.round(r * 1.05));
          data[p + 1] = Math.min(255, Math.round(g * 1.03));
          data[p + 2] = Math.min(255, Math.round(b * 1.05));
          data[p + 3] = Math.min(255, Math.round(alpha * 255));
        }
      }
    }

    octx.putImageData(imgData, 0, 0);
    this.confessionsNeonCanvas = c;
    return c;
  }

  /**
   * Opening Title Sequence (Slow Cinematic Black -> Centered Big Neon -> Shrink & Glide):
   * 1. Pure pitch-black screen (#040408)
   * 2. Isolated pink neon "Confessions" sign slowly flickers to life BIG & centered on screen
   * 3. Sign slowly shrinks and glides with cubic ease-in-out to its exact original building position
   * 4. Rainy alley, wet pavement reflections, cyan lamp & Richard leaning by LIVE MUSIC poster fade in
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

    // 1. Pure pitch-black opening canvas
    ctx.fillStyle = '#040408';
    ctx.fillRect(0, 0, W, H);

    // 2. Alley exterior slowly fades in from pure black as the neon sign glides into place
    if (firstAsset && title.bgReveal > 0.004) {
      ctx.save();
      ctx.globalAlpha = title.bgReveal;
      ctx.drawImage(firstAsset.image, 0, 0, W, H);
      ctx.restore();
    }

    // 3. Richard leaning against the brick wall beside the LIVE MUSIC poster smoking
    if (frame.wallLean.active && title.bgReveal > 0.02) {
      this.drawWallLeaningRichard(ctx, frame.wallLean, frame.camera, title.bgReveal);
    }

    // 4. Animated "Confessions" neon sign: starts BIG & centered on black, then slowly shrinks & glides home
    const crop = RenderPipeline.CONFESSIONS_NEON_CROP;
    const moveT = title.signMoveT ?? 1;
    const startCx = W * 0.5;
    const startCy = H * 0.46;
    const signCx = startCx + (crop.origCx - startCx) * moveT;
    const signCy = startCy + (crop.origCy - startCy) * moveT;
    const signScale = 2.12 + (1.0 - 2.12) * moveT;

    if (firstAsset && title.neonPower > 0.015) {
      const neonCanvas = this.getIsolatedConfessionsNeon(firstAsset.image);

      // Three-layer neon bloom scaling & traveling smoothly with the sign
      // Wet pavement reflection fades in only as the alley street emerges beneath the settling sign
      this.drawThreeLayerNeonBloom(ctx, {
        cx: signCx,
        cy: signCy + 10 * signScale,
        rx: 192 * signScale,
        ry: 84 * signScale,
        tiltRad: 0.14,
        power: title.neonPower,
        pavementPower: title.neonPower * title.bgReveal * moveT,
        midHex: '#D91E36',
        midRgb: '238, 44, 152',
        spillRgb: '217, 30, 118',
        pavementY: 678,
        pavementRx: 245,
      });

      if (neonCanvas) {
        const drawW = crop.sw * signScale;
        const drawH = crop.sh * signScale;
        const drawX = signCx - drawW * 0.5;
        const drawY = signCy - drawH * 0.5;

        // Soft glowing neon tube pass (screen-blended aura that smoothly marries into the painted sign on landing)
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = Math.min(1, title.neonPower * (0.85 - title.bgReveal * 0.35));
        ctx.shadowColor = '#ff2ea8';
        ctx.shadowBlur = (26 + 10 * title.neonPower) * signScale;
        ctx.drawImage(neonCanvas, drawX, drawY, drawW, drawH);
        ctx.restore();

        // Crisp illuminated neon script tubes (full opacity while floating over black, seamlessly crossfading into painted tile)
        const scriptAlpha = title.neonPower * (1 - title.bgReveal * moveT * 0.42);
        if (scriptAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, scriptAlpha));
          ctx.shadowColor = '#ff54c4';
          ctx.shadowBlur = 12 * signScale * title.neonPower;
          ctx.drawImage(neonCanvas, drawX, drawY, drawW, drawH);
          ctx.restore();
        }
      }

      // Secondary cyan (#00F3FF) alley lamp glow fading in smoothly with the alley
      if (title.bgReveal > 0.15) {
        const cyanFlicker = this.computeNeonElectricalFlicker(title.elapsed, 2.3);
        this.drawThreeLayerNeonBloom(ctx, {
          cx: 1056,
          cy: 206,
          rx: 84,
          ry: 48,
          tiltRad: 0,
          power: cyanFlicker * title.bgReveal * 0.68,
          midHex: '#00F3FF',
          midRgb: '0, 243, 255',
          spillRgb: '0, 196, 238',
          pavementY: 678,
          pavementRx: 140,
        });
      }
    }

    // 4b. Pooled cigarette smoke trails rising from wall-leaning Richard
    if (title.bgReveal > 0.05) {
      this.drawSmokeTrails(ctx, frame.particles, frame.camera);
    }

    // 5. Zero-allocation pooled midnight rain emerging smoothly across the alley & neon glow
    if (title.rainIntensity > 0.01) {
      this.drawTitleRain(ctx, frame.particles, title.rainIntensity, title.neonPower);
    }
  }

  /**
   * Pixel-verified per-frame cigarette tip coordinates for Richard's 10-frame cleaned
   * wall-lean smoking & flick sheet (`richard_lean_smoke_clean.png`, frames 0..9), expressed
   * as exact fractions of normalized cell height (`charH`) relative to his planted-boot
   * `feet_center` ground anchor `(pos.x, pos.y)`.
   */
  private static readonly WALL_LEAN_CIG_ANCHORS: ReadonlyArray<{
    dxFrac: number;
    dyFrac: number;
    lit: number;
  }> = [
    { dxFrac: 0.0313, dyFrac: -0.5184, lit: 1 }, // Frame 0: right hand at waist holding cigarette
    { dxFrac: -0.0092, dyFrac: -0.7463, lit: 1 }, // Frame 1: hand raised near chin/cheek
    { dxFrac: -0.0294, dyFrac: -0.7794, lit: 1 }, // Frame 2: cigarette held directly to lips (inhale)
    { dxFrac: -0.0092, dyFrac: -0.7721, lit: 1 }, // Frame 3: hand lowered slightly away from lips
    { dxFrac: -0.0699, dyFrac: -0.7831, lit: 0 }, // Frame 4: arm relaxed, exhaling smoke plume from lips
    { dxFrac: 0.1232, dyFrac: -0.5221, lit: 1 }, // Frame 5: arm extended forward-down holding cigarette
    { dxFrac: 0.1066, dyFrac: -0.625, lit: 1 }, // Frame 6: arm raised mid-chest preparing to flick
    { dxFrac: 0.1544, dyFrac: -0.7022, lit: 1 }, // Frame 7: flick release at fingertips
    { dxFrac: 0.2684, dyFrac: -0.6875, lit: 1 }, // Frame 8: flicked cigarette butt sailing right
    { dxFrac: -0.0551, dyFrac: -0.5368, lit: 0 }, // Frame 9: arm down stepping off the wall
  ];

  /**
   * Renders Richard leaning back against the brick wall (one foot braced on the wall,
   * one hand in pocket) with smooth cubic-eased frame crossfading, dynamically anchored
   * per-frame cigarette cherry glow (including frame 0) with 0.8s radial pulse, and smoke ribbons.
   */
  private drawWallLeaningRichard(
    ctx: CanvasRenderingContext2D,
    lean: WallLeanRenderView,
    camera: Camera25D,
    alpha: number
  ): void {
    const pos = camera.worldToScreen(lean.position.x, lean.position.y, lean.position.z);
    const evelynBlend = Math.max(0, Math.min(1, lean.characterSwitchBlend ?? 0));
    const richardAlpha = alpha * (1 - evelynBlend);
    const evelynAlpha = alpha * evelynBlend;

    // Grounded contact shadow at the character's planted boots & wall base
    ctx.save();
    ctx.globalAlpha = alpha * 0.62;
    ctx.fillStyle = '#05040a';
    ctx.beginPath();
    ctx.ellipse(pos.x - 4, pos.y + 1, 56, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw Evelyn standing ready by the brick wall when switched via Up Arrow / Swipe Up
    if (evelynAlpha > 0.01) {
      const evelynAsset = this.assets.getImage(EVELYN_ASSET_IDS.combatSheet);
      if (evelynAsset && evelynAsset.frames.length > 0) {
        const rect = evelynAsset.frames[0];
        const pivotX = evelynAsset.meta.pivotX ?? 0.5;
        const pivotY = evelynAsset.meta.pivotY ?? 1.0;
        const breathY = 1 + Math.sin(lean.loopTime * 2.4) * 0.007;
        const totalScale = lean.scale * (evelynAsset.renderScale || 1);
        ctx.save();
        ctx.globalAlpha = evelynAlpha;
        ctx.translate(Math.round(pos.x + 6), Math.round(pos.y + 2));
        ctx.scale(totalScale, totalScale * breathY);
        ctx.drawImage(
          evelynAsset.image,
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
    }

    if (richardAlpha <= 0.01) {
      return;
    }

    const asset = this.assets.getImage(lean.assetId);
    let charH = 250;
    if (asset && asset.frames.length > 0) {
      const img = asset.image;
      const pivotX = asset.meta.pivotX ?? 0.5;
      const pivotY = asset.meta.pivotY ?? 1.0;
      const totalScale = lean.scale * (asset.renderScale || 1);
      const refRect = asset.frames[Math.max(0, Math.min(lean.frameA, asset.frames.length - 1))];
      charH = Math.max(180, refRect.height * totalScale);

      const drawFrame = (frameIdx: number, frameAlpha: number) => {
        if (frameAlpha <= 0.005) return;
        const rect = asset.frames[Math.max(0, Math.min(frameIdx, asset.frames.length - 1))];
        ctx.save();
        ctx.globalAlpha = richardAlpha * frameAlpha;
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
        drawFrame(lean.frameA, 1 - lean.blend);
        drawFrame(lean.frameB, lean.blend);
      }
    }

    // Dynamically anchor cigarette tip coordinates to the exact active frame(s), including Frame 0
    const anchors = RenderPipeline.WALL_LEAN_CIG_ANCHORS;
    const idxA = Math.max(0, Math.min(lean.frameA, anchors.length - 1));
    const idxB = Math.max(0, Math.min(lean.frameB, anchors.length - 1));
    const a = anchors[idxA];
    const b = anchors[idxB];
    const t = lean.blend;

    // When transitioning out of or into unlit frame 4/9, lock position to the lit frame so ember never slides off-tip
    let tipDxFrac = a.dxFrac + (b.dxFrac - a.dxFrac) * t;
    let tipDyFrac = a.dyFrac + (b.dyFrac - a.dyFrac) * t;
    if (a.lit === 0 && b.lit > 0) {
      tipDxFrac = b.dxFrac;
      tipDyFrac = b.dyFrac;
    } else if (a.lit > 0 && b.lit === 0) {
      tipDxFrac = a.dxFrac;
      tipDyFrac = a.dyFrac;
    }

    const tipX = pos.x + tipDxFrac * charH;
    const tipY = pos.y + tipDyFrac * charH;
    const litWeight = a.lit + (b.lit - a.lit) * t;

    // Crisp 0.8-second radial pulse on the glowing red cigarette cherry
    const emberPulse08 = 0.5 + 0.5 * Math.sin((lean.loopTime * Math.PI * 2) / 0.8);
    const effectiveIntensity = lean.emberIntensity * litWeight;

    ctx.save();
    ctx.globalAlpha = richardAlpha;

    if (effectiveIntensity > 0.04) {
      const baseR = lean.emberAtMouth ? 22 : 11.5 + effectiveIntensity * 4.5;
      const emberR = baseR * (0.86 + emberPulse08 * 0.28);

      const emberGrad = ctx.createRadialGradient(tipX, tipY, 0.8, tipX, tipY, emberR);
      emberGrad.addColorStop(0, `rgba(255, 224, 152, ${0.92 * effectiveIntensity})`);
      emberGrad.addColorStop(0.32, `rgba(255, 76, 32, ${0.62 * effectiveIntensity})`);
      emberGrad.addColorStop(0.68, `rgba(217, 30, 54, ${0.26 * effectiveIntensity})`);
      emberGrad.addColorStop(1, 'rgba(217, 30, 54, 0)');
      ctx.fillStyle = emberGrad;
      ctx.beginPath();
      ctx.arc(tipX, tipY, emberR, 0, Math.PI * 2);
      ctx.fill();

      // Hot glowing cherry pinpoint
      ctx.fillStyle = '#ff6834';
      ctx.beginPath();
      ctx.arc(tipX, tipY, (lean.emberAtMouth ? 2.4 : 1.8) + emberPulse08 * 0.55, 0, Math.PI * 2);
      ctx.fill();

      // Smoke ribbon dynamically anchored to the exact active cigarette tip (including Frame 0)
      if (lean.mode === 'smoke_loop' || lean.frameA <= 6) {
        this.drawSmoothSmokeCurl(
          ctx,
          tipX,
          tipY - 2.5,
          lean.loopTime,
          0.34 * alpha * litWeight,
          lean.mode === 'flick_standup' ? 0.82 : 1.0
        );
      }
    }

    // Rich billowing smooth smoke ribbon curling forward & up from Richard's lips during exhale (frame 4)
    if (lean.mode === 'smoke_loop' && lean.exhaleProgress > 0.01) {
      const exhaleFade =
        lean.exhaleProgress < 0.2
          ? lean.exhaleProgress / 0.2
          : Math.max(0, 1 - (lean.exhaleProgress - 0.55) / 0.45);
      const mouthAnchor = anchors[4];
      const exOriginX = pos.x + mouthAnchor.dxFrac * charH;
      const exOriginY = pos.y + mouthAnchor.dyFrac * charH;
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
    pool: ParticlePool,
    intensity: number,
    neonPower: number
  ): void {
    const streaks = pool.getRainStreaks();
    const splashes = pool.getRainSplashes();
    ctx.save();
    ctx.lineCap = 'round';

    for (let i = 0; i < streaks.length; i++) {
      const d = streaks[i];
      if (!d.active) continue;

      // Rain passing in front of the neon pink Confessions sign catches pink light
      const nearSign = d.x > 30 && d.x < 510 && d.y > 20 && d.y < 380 && neonPower > 0.08;
      const dropAlpha = (d.foreground ? 0.34 : 0.18) * intensity;

      ctx.strokeStyle = nearSign
        ? `rgba(255, 165, 232, ${Math.min(0.62, dropAlpha * (1.25 + neonPower * 0.7))})`
        : `rgba(176, 204, 242, ${dropAlpha})`;
      ctx.lineWidth = d.foreground ? 1.35 : 0.9;

      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.length * 0.155, d.y + d.length);
      ctx.stroke();
    }

    for (let i = 0; i < splashes.length; i++) {
      const sp = splashes[i];
      if (!sp.active) continue;
      const splashPhase = 1 - Math.max(0, sp.life / Math.max(0.001, sp.maxLife));
      const splashR = 2 + splashPhase * sp.maxRadius;
      ctx.strokeStyle =
        sp.x < 520
          ? `rgba(255, 132, 224, ${(1 - splashPhase) * 0.28 * intensity * Math.max(0.25, neonPower)})`
          : `rgba(155, 190, 236, ${(1 - splashPhase) * 0.22 * intensity})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, splashR, splashR * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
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

    // 40 virtual-pixel Safe Zone frame guide
    const safe = GAME_CONFIG.SAFE_ZONE_MARGIN_PX;
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.25;
    ctx.strokeRect(safe, safe, W - safe * 2, H - safe * 2);
    ctx.setLineDash([]);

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

    // Invisible encounter combat boundary lock frame if locked
    const lockBounds = frame.camera.getLockBounds();
    if (lockBounds) {
      ctx.strokeStyle = 'rgba(255, 42, 77, 0.62)';
      ctx.lineWidth = 2;
      ctx.strokeRect(safe, safe, W - safe * 2, H - safe * 2);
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
          vh * 0.48,
          vw * 0.31,
          vw * 0.5,
          vh * 0.5,
          vw * 0.72
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(0.72, 'rgba(6, 5, 16, 0.24)');
        vig.addColorStop(1, 'rgba(3, 3, 10, 0.68)');
        vctx.fillStyle = vig;
        vctx.fillRect(0, 0, vw, vh);
        this.vignetteCanvas = c;
      }
    }
    if (this.vignetteCanvas) {
      ctx.drawImage(this.vignetteCanvas, 0, 0, W, H);
    }
  }

  /**
   * Renders the glowing raised shutter doorway at the Lower Street ARCADE storefront
   * (worldX 5824..5980 on masterTile4) so players immediately spot the open playable arcade.
   */
  private drawArcadeStreetEntrance(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    elapsed: number,
    cameraLocked: boolean
  ): void {
    const offset = camera.getRenderOffset();
    const doorLeft = 5826 - offset.x;
    const doorWidth = 152;
    const doorTop = 360 - offset.y;
    const doorHeight = 160;
    if (doorLeft + doorWidth < -40 || doorLeft > GAME_CONFIG.LOGICAL_WIDTH + 40) return;

    ctx.save();
    // Open interior bay behind the raised metal shutter showing glowing arcade cabinets inside
    const openHeight = cameraLocked ? 28 : 132;
    const shutterBottom = doorTop + doorHeight - openHeight;

    // Deep neon-lit arcade interior preview
    const bgGrad = ctx.createLinearGradient(doorLeft, shutterBottom, doorLeft, doorTop + doorHeight);
    bgGrad.addColorStop(0, '#140b24');
    bgGrad.addColorStop(0.55, '#25103d');
    bgGrad.addColorStop(1, '#12081c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(doorLeft + 4, shutterBottom, doorWidth - 8, openHeight);

    // Tiny glowing cabinet silhouettes inside the doorway
    if (!cameraLocked) {
      const pulse = 0.72 + Math.sin(elapsed * 4.5) * 0.18;
      const miniColors = ['#ffd43b', '#ff4d7d', '#38bdf8'];
      for (let i = 0; i < 3; i++) {
        const cx = doorLeft + 18 + i * 42;
        const cy = shutterBottom + 30;
        ctx.fillStyle = '#0d0916';
        ctx.fillRect(cx, cy, 32, 92);
        ctx.fillStyle = miniColors[i];
        ctx.globalAlpha = pulse;
        ctx.fillRect(cx + 4, cy + 5, 24, 9);
        ctx.globalAlpha = pulse * 0.7;
        ctx.fillRect(cx + 5, cy + 22, 22, 20);
        ctx.globalAlpha = 1;
      }
    }

    // Raised corrugated roll-up shutter header
    ctx.fillStyle = '#2d2838';
    ctx.strokeStyle = '#0f0c16';
    ctx.lineWidth = 2;
    ctx.fillRect(doorLeft + 2, doorTop, doorWidth - 4, shutterBottom - doorTop);
    ctx.strokeRect(doorLeft + 2, doorTop, doorWidth - 4, shutterBottom - doorTop);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let y = doorTop + 7; y < shutterBottom - 3; y += 7) {
      ctx.beginPath();
      ctx.moveTo(doorLeft + 4, y);
      ctx.lineTo(doorLeft + doorWidth - 4, y);
      ctx.stroke();
    }

    // Warm magenta/cyan light spill onto the wet sidewalk right outside the open arcade
    if (!cameraLocked) {
      const spill = ctx.createRadialGradient(
        doorLeft + doorWidth * 0.5,
        doorTop + doorHeight + 18,
        10,
        doorLeft + doorWidth * 0.5,
        doorTop + doorHeight + 28,
        130
      );
      spill.addColorStop(0, 'rgba(255, 72, 188, 0.34)');
      spill.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
      spill.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = spill;
      ctx.fillRect(doorLeft - 70, doorTop + doorHeight - 10, doorWidth + 140, 120);
    }

    ctx.restore();
  }

  /**
   * Renders the full dark-noir Midnight Arcade interior: moody brick & paneled walls,
   * glowing neon signage, retro patterned arcade carpet, and 5 illustrated upright
   * cabinets with live animated attract-mode CRT screens and selection floor rings.
   */
  private drawMidnightArcadeBackdrop(
    ctx: CanvasRenderingContext2D,
    arcadeRoom: ArcadeRoomRenderView,
    camera: Camera25D,
    W: number,
    H: number
  ): void {
    const offset = camera.getRenderOffset();
    const t = arcadeRoom.elapsed;
    const floorTop = 502 - offset.y;

    ctx.save();

    // 1. Deep nocturnal Neo-Noir ceiling & brick/wainscot back wall
    const wallGrad = ctx.createLinearGradient(0, 0, 0, floorTop);
    wallGrad.addColorStop(0, '#05050c');
    wallGrad.addColorStop(0.45, '#0b0a1b');
    wallGrad.addColorStop(1, '#130e24');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, floorTop);

    // Subtle graphic-novel brick courses on upper back wall
    ctx.strokeStyle = 'rgba(220, 234, 255, 0.032)';
    ctx.lineWidth = 1;
    const brickH = 26;
    const brickW = 64;
    for (let row = 0; row * brickH < floorTop - 60; row++) {
      const y = row * brickH - offset.y * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      const shift = (row % 2) * (brickW * 0.5);
      for (let x = shift - (offset.x % brickW); x < W; x += brickW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + brickH);
        ctx.stroke();
      }
    }

    // Horizontal neon accent trim strips along upper wall & wainscot dado rail
    const stripFlicker = this.computeNeonElectricalFlicker(t, 1.4);
    ctx.save();
    ctx.shadowColor = '#ff2ea8';
    ctx.shadowBlur = 12 * stripFlicker;
    ctx.fillStyle = `rgba(255, 46, 168, ${0.58 * stripFlicker})`;
    ctx.fillRect(0, 145 - offset.y, W, 3);
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 10 * stripFlicker;
    ctx.fillStyle = `rgba(0, 229, 255, ${0.46 * stripFlicker})`;
    ctx.fillRect(0, 152 - offset.y, W, 2);
    ctx.restore();

    // Overhead glowing neon "MIDNIGHT ARCADE" hero sign centered above the cabinet row
    const signCx = 640 - offset.x;
    const signCy = 78 - offset.y;
    const signGlow = ctx.createRadialGradient(signCx, signCy, 16, signCx, signCy, 360);
    signGlow.addColorStop(0, `rgba(255, 46, 168, ${0.38 * stripFlicker})`);
    signGlow.addColorStop(0.55, `rgba(0, 229, 255, ${0.16 * stripFlicker})`);
    signGlow.addColorStop(1, 'rgba(5, 5, 12, 0)');
    ctx.fillStyle = signGlow;
    ctx.fillRect(signCx - 360, signCy - 95, 720, 190);

    // Mounted neon frame box
    ctx.fillStyle = '#070812';
    ctx.strokeStyle = `rgba(255, 46, 168, ${0.9 * stripFlicker})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(signCx - 220, signCy - 34, 440, 68, 4);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 36px "Oswald", "Plus Jakarta Sans", sans-serif';
    ctx.shadowColor = '#ff2ea8';
    ctx.shadowBlur = 22 * stripFlicker;
    ctx.fillStyle = `rgba(255, 232, 248, ${0.96 * stripFlicker})`;
    ctx.fillText('MIDNIGHT ARCADE', signCx, signCy + 2);
    ctx.restore();

    // Left-wall neon EXIT sign above the street doorway
    const exitX = 56 - offset.x;
    const exitY = 250 - offset.y;
    ctx.fillStyle = '#070812';
    ctx.strokeStyle = '#ff1e56';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(exitX - 38, exitY - 16, 76, 32, 3);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = '#ff1e56';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff7294';
    ctx.font = '700 15px "Oswald", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STREET', exitX, exitY + 1);
    ctx.restore();

    // 2. Glossy dark-noir arcade floor with perspective neon grid
    const floorGrad = ctx.createLinearGradient(0, floorTop, 0, H);
    floorGrad.addColorStop(0, '#100b21');
    floorGrad.addColorStop(0.5, '#0b0818');
    floorGrad.addColorStop(1, '#05050b');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorTop, W, H - floorTop);

    // Perspective neon floor lines receding toward room center
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.14)';
    ctx.lineWidth = 1.15;
    for (let i = 0; i <= 14; i++) {
      const topX = i * 100 - 60 - offset.x;
      const botX = 640 + (topX - 640) * 1.48;
      ctx.beginPath();
      ctx.moveTo(topX, floorTop);
      ctx.lineTo(botX, H);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 46, 168, 0.13)';
    for (let r = 0; r < 6; r++) {
      const py = floorTop + Math.pow(r / 5, 1.35) * (H - floorTop);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(W, py);
      ctx.stroke();
    }

    // 3. Baseboard trim rail separating wall and floor
    ctx.fillStyle = '#05050b';
    ctx.fillRect(0, floorTop - 6, W, 8);
    ctx.fillStyle = `rgba(0, 229, 255, ${0.24 * stripFlicker})`;
    ctx.fillRect(0, floorTop - 1, W, 1.5);

    // 4. Draw all 5 upright illuminated arcade cabinets along the back wall
    for (let i = 0; i < arcadeRoom.cabinets.length; i++) {
      const cab = arcadeRoom.cabinets[i];
      const isNearby = arcadeRoom.nearbyCabinetId === cab.id;
      this.drawArcadeCabinetProp(ctx, cab, offset.x, offset.y, t, isNearby);
    }

    // 5. Overhead moody industrial pendant lamp pools
    const lampXs = [245, 645, 1045];
    for (let i = 0; i < lampXs.length; i++) {
      const lx = lampXs[i] - offset.x;
      const pool = ctx.createRadialGradient(lx, 120, 12, lx, 340, 220);
      pool.addColorStop(0, 'rgba(148, 120, 255, 0.08)');
      pool.addColorStop(1, 'rgba(148, 120, 255, 0)');
      ctx.fillStyle = pool;
      ctx.fillRect(lx - 220, 100, 440, 420);
    }

    ctx.restore();
  }

  /**
   * Renders a single comic-noir upright arcade cabinet with illuminated marquee,
   * live animated CRT attract-mode preview, joystick deck, coin door, and floor highlight.
   */
  private drawArcadeCabinetProp(
    ctx: CanvasRenderingContext2D,
    cab: ArcadeCabinetDefinition,
    camX: number,
    camY: number,
    t: number,
    isNearby: boolean
  ): void {
    const cx = cab.x - camX;
    const baseY = cab.z - camY;
    const cabW = 148;
    const cabH = 294;
    const left = Math.round(cx - cabW * 0.5);
    const top = Math.round(baseY - cabH);

    ctx.save();

    // Glowing floor reflection pool spilled from the CRT screen onto the carpet
    const floorGlow = ctx.createRadialGradient(cx, baseY + 18, 8, cx, baseY + 26, isNearby ? 115 : 88);
    floorGlow.addColorStop(0, isNearby ? `${cab.marqueeAccent}55` : `${cab.marqueeAccent}2b`);
    floorGlow.addColorStop(0.6, `${cab.secondaryAccent}18`);
    floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 24, isNearby ? 105 : 84, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing floor interaction ring directly in front of the cabinet when Richard walks up
    if (isNearby) {
      const pulse = 0.65 + Math.sin(t * 6.2) * 0.3;
      ctx.strokeStyle = cab.marqueeAccent;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 34, 58, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Ground contact shadow beneath cabinet
    ctx.fillStyle = 'rgba(4, 2, 10, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 3, cabW * 0.54, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main upright cabinet silhouette (comic-ink dark obsidian body + colored T-molding side trim)
    ctx.fillStyle = '#120e1c';
    ctx.strokeStyle = '#06040a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(left, top, cabW, cabH, [8, 8, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Colored T-molding side rails
    ctx.fillStyle = cab.marqueeAccent;
    ctx.globalAlpha = isNearby ? 0.95 : 0.62;
    ctx.fillRect(left + 2, top + 6, 4, cabH - 10);
    ctx.fillRect(left + cabW - 6, top + 6, 4, cabH - 10);
    ctx.globalAlpha = 1;

    // 1. Illuminated top Marquee header box
    const mqX = left + 10;
    const mqY = top + 10;
    const mqW = cabW - 20;
    const mqH = 38;
    const mqGrad = ctx.createLinearGradient(mqX, mqY, mqX + mqW, mqY + mqH);
    mqGrad.addColorStop(0, cab.marqueeAccent);
    mqGrad.addColorStop(1, cab.secondaryAccent);
    ctx.fillStyle = mqGrad;
    ctx.fillRect(mqX, mqY, mqW, mqH);
    ctx.strokeStyle = '#09060e';
    ctx.lineWidth = 2;
    ctx.strokeRect(mqX, mqY, mqW, mqH);

    // Marquee title text
    ctx.fillStyle = '#0a0712';
    ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cab.title, cx, mqY + mqH * 0.52);

    // 2. Recessed CRT monitor bezel & live animated attract-mode screen
    const scrX = left + 14;
    const scrY = top + 58;
    const scrW = cabW - 28;
    const scrH = 98;
    ctx.fillStyle = '#07060d';
    ctx.fillRect(scrX - 4, scrY - 4, scrW + 8, scrH + 8);
    ctx.strokeStyle = '#241c34';
    ctx.lineWidth = 2;
    ctx.strokeRect(scrX - 4, scrY - 4, scrW + 8, scrH + 8);

    // Live tiny attract-mode animation unique to each game
    ctx.save();
    ctx.beginPath();
    ctx.rect(scrX, scrY, scrW, scrH);
    ctx.clip();
    ctx.fillStyle = '#050814';
    ctx.fillRect(scrX, scrY, scrW, scrH);

    if (cab.id === 'pac_noir') {
      // Tiny glowing blue maze + chomping yellow Pac + ghost
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.strokeRect(scrX + 8, scrY + 10, scrW - 16, scrH - 20);
      ctx.strokeRect(scrX + 26, scrY + 26, scrW - 52, 16);
      ctx.strokeRect(scrX + 26, scrY + 56, scrW - 52, 16);
      const px = scrX + 16 + ((t * 36) % (scrW - 32));
      const py = scrY + 48;
      // Pellets
      ctx.fillStyle = '#fde68a';
      for (let d = 16; d < scrW - 16; d += 12) {
        if (scrX + d > px + 6) ctx.fillRect(scrX + d, py - 1, 3, 3);
      }
      const mouth = 0.25 + Math.abs(Math.sin(t * 12)) * 0.45;
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, 7, mouth, Math.PI * 2 - mouth);
      ctx.closePath();
      ctx.fill();
      // Chasing cyan ghost
      const gx = scrX + 16 + ((t * 36 + scrW - 54) % (scrW - 32));
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(gx, py - 1, 6, Math.PI, 0);
      ctx.lineTo(gx + 6, py + 6);
      ctx.lineTo(gx - 6, py + 6);
      ctx.closePath();
      ctx.fill();
    } else if (cab.id === 'gala_strike') {
      // Starfield + alien bug rows + player fighter firing upward
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let s = 0; s < 14; s++) {
        const sy = scrY + ((s * 23 + t * 30) % scrH);
        const sx = scrX + ((s * 37) % scrW);
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
      const sway = Math.sin(t * 3) * 10;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.fillStyle = r === 0 ? '#ff4d7d' : '#a855f7';
          ctx.fillRect(scrX + 20 + c * 18 + sway, scrY + 16 + r * 14, 9, 7);
        }
      }
      const shipX = scrX + scrW * 0.5 + Math.sin(t * 2.4) * 32;
      ctx.fillStyle = '#38f6ff';
      ctx.beginPath();
      ctx.moveTo(shipX, scrY + scrH - 20);
      ctx.lineTo(shipX - 7, scrY + scrH - 8);
      ctx.lineTo(shipX + 7, scrY + scrH - 8);
      ctx.closePath();
      ctx.fill();
      const laserY = scrY + scrH - 22 - ((t * 140) % 72);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(shipX - 1, laserY, 2, 10);
    } else if (cab.id === 'brick_breaker') {
      const rowCols = ['#f43f5e', '#f59e0b', '#a855f7', '#38bdf8'];
      for (let r = 0; r < 4; r++) {
        ctx.fillStyle = rowCols[r];
        for (let c = 0; c < 5; c++) {
          ctx.fillRect(scrX + 8 + c * 21, scrY + 10 + r * 10, 18, 7);
        }
      }
      const ballX = scrX + 12 + Math.abs(((t * 62) % ((scrW - 24) * 2)) - (scrW - 24));
      const ballY = scrY + 52 + Math.abs(((t * 78) % 64) - 32);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ballX, ballY, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ballX - 16, scrY + scrH - 12, 32, 5);
    } else if (cab.id === 'snake_neon') {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = scrX; gx < scrX + scrW; gx += 12) {
        ctx.beginPath(); ctx.moveTo(gx, scrY); ctx.lineTo(gx, scrY + scrH); ctx.stroke();
      }
      ctx.fillStyle = '#34d399';
      for (let s = 0; s < 6; s++) {
        const segX = scrX + 12 + (((t * 36 - s * 8) % (scrW - 24) + (scrW - 24)) % (scrW - 24));
        const segY = scrY + 46 + Math.sin((t * 36 - s * 8) * 0.06) * 22;
        ctx.fillRect(segX, segY, 7, 7);
      }
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(scrX + scrW - 24, scrY + 26, 4 + Math.sin(t * 8), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Star Drift / Asteroids vector neon preview
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.6;
      const rocks = [
        { x: scrX + 28, y: scrY + 26, r: 12 },
        { x: scrX + 92, y: scrY + 34, r: 10 },
        { x: scrX + 82, y: scrY + 76, r: 11 },
      ];
      for (const rk of rocks) {
        ctx.beginPath();
        for (let v = 0; v < 7; v++) {
          const ang = (v / 7) * Math.PI * 2 + t * 0.8;
          const rad = rk.r * (v % 2 === 0 ? 1 : 0.72);
          const vx = rk.x + Math.cos(ang) * rad;
          const vy = rk.y + Math.sin(ang) * rad;
          if (v === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(scrX + scrW * 0.45, scrY + scrH * 0.58);
      ctx.rotate(t * 1.4);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-7, -6);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 6);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Subtle CRT horizontal scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let sy = scrY; sy < scrY + scrH; sy += 3) {
      ctx.fillRect(scrX, sy, scrW, 1);
    }
    ctx.restore();

    // 3. Angled Joystick & Arcade Button Control Deck
    ctx.fillStyle = '#1f182e';
    ctx.strokeStyle = '#07050c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 8, top + 166);
    ctx.lineTo(left + cabW - 8, top + 166);
    ctx.lineTo(left + cabW - 2, top + 190);
    ctx.lineTo(left + 2, top + 190);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ball-top joystick + 3 glowing buttons
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(left + 38, top + 180);
    ctx.lineTo(left + 38, top + 166);
    ctx.stroke();
    ctx.fillStyle = cab.marqueeAccent;
    ctx.beginPath();
    ctx.arc(left + 38, top + 164, 5.5, 0, Math.PI * 2);
    ctx.fill();

    const btnColors = [cab.marqueeAccent, cab.secondaryAccent, '#f8fafc'];
    for (let b = 0; b < 3; b++) {
      ctx.fillStyle = btnColors[b];
      ctx.beginPath();
      ctx.ellipse(left + 82 + b * 17, top + 178 - (b % 2) * 3, 5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Lower Coin Door panel with glowing red "25¢" coin return slots
    const cdX = cx - 26;
    const cdY = top + 210;
    ctx.fillStyle = '#181424';
    ctx.strokeStyle = '#08060d';
    ctx.lineWidth = 2;
    ctx.fillRect(cdX, cdY, 52, 62);
    ctx.strokeRect(cdX, cdY, 52, 62);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cdX + 10, cdY + 12, 11, 14);
    ctx.fillRect(cdX + 31, cdY + 12, 11, 14);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(cdX + 13, cdY + 15, 5, 7);
    ctx.fillRect(cdX + 34, cdY + 15, 5, 7);

    // Subtle floating arrow above the active cabinet when Richard is standing in front of it
    if (isNearby) {
      const bob = Math.sin(t * 7) * 4;
      ctx.textAlign = 'center';
      ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8, 6, 14, 0.94)';
      ctx.strokeText(`▼ ${cab.title} ▼`, cx, top - 16 + bob);
      ctx.fillStyle = cab.marqueeAccent;
      ctx.fillText(`▼ ${cab.title} ▼`, cx, top - 16 + bob);
    }

    ctx.restore();
  }

  /**
   * Renders Joe's Barber Shop interactive layer on panel_barber_shop (worldX 6400..7680):
   * - Glowing spinning barber pole neon pulse
   * - Live animated Barber cutting hair inside the warmly-lit glass window before he spots Richard
   * - Wooden shop door swinging open with golden interior light spill as he bursts out
   */
  private drawBarberShopInteriorAndDoor(
    ctx: CanvasRenderingContext2D,
    barber: BarberEventRenderView,
    camera: Camera25D
  ): void {
    const offset = camera.getRenderOffset();
    const W = GAME_CONFIG.LOGICAL_WIDTH;
    const panelLeft = 6400 - offset.x;
    if (panelLeft > W + 160 || panelLeft + 1280 < -160) return;

    ctx.save();

    // 1. Subtle animated neon shimmer around the spinning barber pole (worldX ~7086, y ~344)
    const poleX = 7086 - offset.x;
    const poleY = 344 - offset.y;
    const polePulse = 0.5 + 0.5 * Math.sin(barber.poleSpinClock * 4.5);
    const poleGlow = ctx.createRadialGradient(poleX, poleY, 6, poleX, poleY, 54);
    poleGlow.addColorStop(0, `rgba(191, 219, 254, ${0.22 + polePulse * 0.1})`);
    poleGlow.addColorStop(0.55, `rgba(220, 38, 38, ${0.14 + (1 - polePulse) * 0.08})`);
    poleGlow.addColorStop(1, 'rgba(30, 58, 138, 0)');
    ctx.fillStyle = poleGlow;
    ctx.beginPath();
    ctx.arc(poleX, poleY, 54, 0, Math.PI * 2);
    ctx.fill();

    // 2. Live animated Barber standing inside the warmly lit glass display window
    if (barber.insideWindow) {
      const winX = 7134 - offset.x;
      const winY = 266 - offset.y;
      const winW = 368;
      const winH = 212;
      ctx.save();
      ctx.beginPath();
      ctx.rect(winX, winY, winW, winH);
      ctx.clip();

      const asset = this.assets.getImage(ENEMY_ASSET_IDS.barberLocomotion);
      if (asset && asset.frames && asset.frames.length > 0) {
        const frame = asset.frames[Math.min(barber.frameIndex, asset.frames.length - 1)];
        const scale = asset.renderScale * barber.actorScale;
        const drawW = frame.width * scale;
        const drawH = frame.height * scale;
        const sx = barber.actorX - offset.x;
        const sy = 472 - offset.y; // Interior floor baseline visible inside window

        ctx.save();
        ctx.translate(sx, sy);
        if (barber.actorFacing < 0) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(
          asset.image,
          frame.x,
          frame.y,
          frame.width,
          frame.height,
          -drawW * 0.5,
          -drawH,
          drawW,
          drawH
        );
        ctx.restore();

        // Warm golden shop interior wash + crisp scissor glint while cutting hair
        if (barber.phase === 'cutting_inside') {
          const glint = Math.max(0, Math.sin(barber.snipClock * 6.5));
          if (glint > 0.65) {
            const gx = sx + 22;
            const gy = sy - drawH * 0.64;
            ctx.strokeStyle = `rgba(255, 250, 235, ${(glint - 0.65) * 2.4})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(gx - 8, gy);
            ctx.lineTo(gx + 8, gy);
            ctx.moveTo(gx, gy - 8);
            ctx.lineTo(gx, gy + 8);
            ctx.stroke();
          }
        }

        // Bold graphic-novel "!" alert badge when Barber spots Richard through the glass
        if (barber.showAlertMark) {
          ctx.textAlign = 'center';
          ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#090a10';
          ctx.strokeText('!', sx, sy - drawH - 8);
          ctx.fillStyle = '#facc15';
          ctx.fillText('!', sx, sy - drawH - 8);
        }
      }

      // Subtle warm glass tint + diagonal plate-glass sheen over the interior Barber
      ctx.fillStyle = 'rgba(245, 190, 110, 0.14)';
      ctx.fillRect(winX, winY, winW, winH);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(winX + 44, winY);
      ctx.lineTo(winX + 104, winY);
      ctx.lineTo(winX + 26, winY + winH);
      ctx.lineTo(winX - 24, winY + winH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Swinging wooden shop door (worldX 6930..7036, y 300..515) with warm interior light spill
    if (barber.doorOpenProgress > 0.02) {
      const doorX = 6930 - offset.x;
      const doorY = 300 - offset.y;
      const doorW = 106;
      const doorH = 215;
      const t = barber.doorOpenProgress;

      ctx.save();
      // Warm interior doorway cavity revealed as door swings open
      const cavityGrad = ctx.createLinearGradient(doorX, doorY, doorX, doorY + doorH);
      cavityGrad.addColorStop(0, '#f3cf8e');
      cavityGrad.addColorStop(0.55, '#c98845');
      cavityGrad.addColorStop(1, '#3b2416');
      ctx.fillStyle = cavityGrad;
      ctx.fillRect(doorX, doorY, doorW, doorH);

      // Perspective swinging wooden door leaf hinged on the left jamb
      const leafW = Math.max(16, doorW * Math.cos(t * 1.25));
      ctx.fillStyle = '#4c3222';
      ctx.strokeStyle = '#18100c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(doorX, doorY);
      ctx.lineTo(doorX + leafW, doorY + t * 12);
      ctx.lineTo(doorX + leafW, doorY + doorH - t * 8);
      ctx.lineTo(doorX, doorY + doorH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden light spill across the dark sidewalk
      const spill = ctx.createLinearGradient(doorX, doorY + doorH, doorX + 60, doorY + doorH + 92);
      spill.addColorStop(0, `rgba(255, 210, 128, ${0.34 * t})`);
      spill.addColorStop(1, 'rgba(255, 190, 96, 0)');
      ctx.fillStyle = spill;
      ctx.beginPath();
      ctx.moveTo(doorX, doorY + doorH);
      ctx.lineTo(doorX + doorW, doorY + doorH);
      ctx.lineTo(doorX + doorW + 46, doorY + doorH + 92);
      ctx.lineTo(doorX - 24, doorY + doorH + 92);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Renders the scripted Barber actor as he bursts out the shop door onto the street
   * and holds his iconic comb-and-scissors pose right before the Mini-Boss Splash Page.
   */
  private drawBarberIntroStreetActor(
    ctx: CanvasRenderingContext2D,
    barber: BarberEventRenderView,
    camera: Camera25D
  ): void {
    const asset = this.assets.getImage(ENEMY_ASSET_IDS.barberLocomotion);
    if (!asset || !asset.frames || asset.frames.length === 0) return;
    const frame = asset.frames[Math.min(barber.frameIndex, asset.frames.length - 1)];
    const offset = camera.getRenderOffset();
    const sx = barber.actorX - offset.x;
    const sy = barber.actorZ - offset.y;
    const scale = asset.renderScale * barber.actorScale;
    const drawW = frame.width * scale;
    const drawH = frame.height * scale;

    ctx.save();
    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, 46 * barber.actorScale, 12 * barber.actorScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sprite
    ctx.translate(sx, sy);
    if (barber.actorFacing < 0) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      asset.image,
      frame.x,
      frame.y,
      frame.width,
      frame.height,
      -drawW * 0.5,
      -drawH,
      drawW,
      drawH
    );
    ctx.restore();
  }

  /**
   * Architectural Neo-Noir sketch for the Subway Tunnel Stop block at the end of the Streets
   * (`confessions_alley`, worldX: 7680..8960), seamlessly bridging Joe's Barber Shop to
   * stairs descending underground into the moving Subway Metro Train.
   */
  private drawSubwayStreetStop(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    visualClock: number,
    W: number,
    H: number,
    unlocked: boolean
  ): void {
    const offset = camera.getRenderOffset();
    const blockLeft = 7680 - offset.x;
    const blockW = 1280;
    const blockRight = blockLeft + blockW;
    if (blockRight < -40 || blockLeft > W + 40) return;

    const pulse = 0.5 + 0.5 * Math.sin(visualClock * 3.1);
    const flicker =
      Math.sin(visualClock * 17.3) > 0.94 && Math.sin(visualClock * 4.1) > 0.35 ? 0.58 : 1;

    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.max(0, blockLeft), 0, Math.min(W, blockRight) - Math.max(0, blockLeft), H);
    ctx.clip();

    // 1. Rainy midnight city sky behind the transit plaza
    const sky = ctx.createLinearGradient(0, 0, 0, 565);
    sky.addColorStop(0, '#070914');
    sky.addColorStop(0.55, '#10172b');
    sky.addColorStop(1, '#1a2338');
    ctx.fillStyle = sky;
    ctx.fillRect(blockLeft, 0, blockW, 565);

    // Distant midnight Neo-Noir skyline silhouettes with glowing windows
    const towers = [
      { x: 40, w: 120, h: 310 },
      { x: 185, w: 155, h: 385 },
      { x: 370, w: 130, h: 280 },
      { x: 540, w: 190, h: 420 },
      { x: 760, w: 145, h: 340 },
      { x: 940, w: 165, h: 395 },
      { x: 1125, w: 150, h: 325 },
    ];
    for (let i = 0; i < towers.length; i++) {
      const tw = towers[i];
      const tx = blockLeft + tw.x;
      const ty = 460 - tw.h;
      ctx.fillStyle = i % 2 === 0 ? '#0b1020' : '#0e1528';
      ctx.fillRect(tx, ty, tw.w, tw.h);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx, ty, tw.w, tw.h);

      // Lit midnight office windows
      for (let wy = ty + 22; wy < 365; wy += 24) {
        for (let wx = tx + 14; wx < tx + tw.w - 18; wx += 22) {
          const lit = ((wx * 13 + wy * 7 + i * 19) % 11) > 6;
          if (!lit) continue;
          ctx.fillStyle =
            (wx + wy) % 3 === 0 ? 'rgba(0, 229, 255, 0.24)' : 'rgba(245, 200, 120, 0.22)';
          ctx.fillRect(wx, wy, 10, 12);
        }
      }
    }

    // 2. Brick retaining wall & transit parapet framing the subway entrance plaza
    const wallTop = 295;
    const wallBottom = 562;
    const wallGrad = ctx.createLinearGradient(0, wallTop, 0, wallBottom);
    wallGrad.addColorStop(0, '#1e2130');
    wallGrad.addColorStop(1, '#12141f');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(blockLeft, wallTop, blockW, wallBottom - wallTop);

    // Subtle graphic brick horizontal courses & mortar ink
    ctx.strokeStyle = 'rgba(6, 7, 13, 0.55)';
    ctx.lineWidth = 1.2;
    for (let y = wallTop + 18; y < wallBottom; y += 22) {
      ctx.beginPath();
      ctx.moveTo(blockLeft, y);
      ctx.lineTo(blockRight, y);
      ctx.stroke();
    }
    // Concrete cornice cap along the top of the retaining wall
    ctx.fillStyle = '#2d3245';
    ctx.fillRect(blockLeft, wallTop - 10, blockW, 14);
    ctx.strokeStyle = '#07080e';
    ctx.lineWidth = 2;
    ctx.strokeRect(blockLeft, wallTop - 10, blockW, 14);

    // Left brick corner pilaster blending smoothly with Joe's Barber Shop edge
    ctx.fillStyle = '#181a27';
    ctx.fillRect(blockLeft, 0, 104, 565);
    ctx.strokeStyle = '#07080e';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(blockLeft, 0, 104, 565);

    // Metro line map kiosk poster on the wall left of the subway stairs
    const mapX = blockLeft + 185;
    const mapY = 354;
    ctx.fillStyle = '#0c111e';
    ctx.fillRect(mapX, mapY, 150, 136);
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(mapX, mapY, 150, 136);
    // Metro line schematic sketch inside kiosk
    ctx.strokeStyle = '#ff2ea8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mapX + 20, mapY + 95);
    ctx.lineTo(mapX + 68, mapY + 62);
    ctx.lineTo(mapX + 128, mapY + 42);
    ctx.stroke();
    ctx.strokeStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(mapX + 22, mapY + 46);
    ctx.lineTo(mapX + 76, mapY + 88);
    ctx.lineTo(mapX + 130, mapY + 94);
    ctx.stroke();
    ctx.fillStyle = '#e8f6ff';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('METRO LINE 3', mapX + 12, mapY + 22);
    ctx.fillStyle = '#9ac8e2';
    ctx.fillText('DIST 3 · VELVET', mapX + 12, mapY + 122);

    // 3. Rain-slicked sidewalk & asphalt street surface matching Barber Shop floor plane
    const sidewalkTop = 556;
    const curbY = 612;
    const sideGrad = ctx.createLinearGradient(0, sidewalkTop, 0, curbY);
    sideGrad.addColorStop(0, '#272c3c');
    sideGrad.addColorStop(1, '#1d2130');
    ctx.fillStyle = sideGrad;
    ctx.fillRect(blockLeft, sidewalkTop, blockW, curbY - sidewalkTop);

    // Sidewalk slab joints
    ctx.strokeStyle = 'rgba(7, 9, 15, 0.72)';
    ctx.lineWidth = 1.6;
    for (let sx = blockLeft + 80; sx < blockRight; sx += 120) {
      ctx.beginPath();
      ctx.moveTo(sx, sidewalkTop);
      ctx.lineTo(sx - 24, curbY);
      ctx.stroke();
    }
    // Curb lip
    ctx.fillStyle = '#33394d';
    ctx.fillRect(blockLeft, curbY - 5, blockW, 9);
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(blockLeft, curbY + 4);
    ctx.lineTo(blockRight, curbY + 4);
    ctx.stroke();

    // Midnight wet asphalt road
    const roadGrad = ctx.createLinearGradient(0, curbY + 4, 0, H);
    roadGrad.addColorStop(0, '#141723');
    roadGrad.addColorStop(0.55, '#191d2c');
    roadGrad.addColorStop(1, '#0e1019');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(blockLeft, curbY + 4, blockW, H - curbY);

    // Dashed street lane markings
    ctx.fillStyle = 'rgba(212, 220, 236, 0.24)';
    for (let dx = blockLeft + 65; dx < blockRight - 80; dx += 150) {
      ctx.fillRect(dx, 668, 72, 6);
    }

    // Sidewalk subway vent grate (worldX: 8050..8125)
    const grateX = blockLeft + 370;
    ctx.fillStyle = '#090e16';
    ctx.fillRect(grateX, 566, 74, 24);
    ctx.strokeStyle = '#3b4a5e';
    ctx.lineWidth = 1.5;
    for (let gx = grateX + 6; gx < grateX + 72; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, 566);
      ctx.lineTo(gx - 4, 590);
      ctx.stroke();
    }

    // 4. SUBWAY TUNNEL ENTRANCE & DESCENDING STAIRS (worldX: 8145..8505 -> local 465..825)
    const entLeft = blockLeft + 465;
    const entW = 360;
    const entMid = entLeft + entW * 0.5;
    const entTop = 342;
    const entBottom = 564;

    // Underground glowing stairwell cavity
    const stairCavity = ctx.createLinearGradient(entMid, entTop, entMid, entBottom);
    stairCavity.addColorStop(0, '#040914');
    stairCavity.addColorStop(0.45, '#0b2236');
    stairCavity.addColorStop(1, `rgba(0, 214, 240, ${0.26 * flicker})`);
    ctx.fillStyle = stairCavity;
    ctx.fillRect(entLeft + 24, entTop + 26, entW - 48, entBottom - entTop - 26);

    // Subway tiled side walls receding downward into the tunnel
    ctx.fillStyle = '#183044';
    ctx.beginPath();
    ctx.moveTo(entLeft + 24, entTop + 26);
    ctx.lineTo(entLeft + 74, entTop + 86);
    ctx.lineTo(entLeft + 74, entBottom);
    ctx.lineTo(entLeft + 24, entBottom);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(entLeft + entW - 24, entTop + 26);
    ctx.lineTo(entLeft + entW - 74, entTop + 86);
    ctx.lineTo(entLeft + entW - 74, entBottom);
    ctx.lineTo(entLeft + entW - 24, entBottom);
    ctx.closePath();
    ctx.fill();

    // Underground fluorescent cyan/amber light beckoning from bottom of stairs
    const undergroundGlow = ctx.createRadialGradient(
      entMid,
      entBottom - 44,
      14,
      entMid,
      entBottom - 36,
      155
    );
    undergroundGlow.addColorStop(0, `rgba(120, 248, 255, ${(0.56 + pulse * 0.14) * flicker})`);
    undergroundGlow.addColorStop(0.5, `rgba(0, 196, 232, ${0.24 * flicker})`);
    undergroundGlow.addColorStop(1, 'rgba(0, 196, 232, 0)');
    ctx.fillStyle = undergroundGlow;
    ctx.fillRect(entLeft + 24, entTop + 26, entW - 48, entBottom - entTop - 26);

    // Descending tiled subway steps leading down into the station
    const stepCount = 8;
    for (let s = 0; s < stepCount; s++) {
      const t = s / stepCount;
      const sy = entBottom - 10 - t * 145;
      const inset = 34 + t * 44;
      const stepW = entW - inset * 2;
      const stepH = Math.max(8, 17 - t * 7);
      // Step tread
      ctx.fillStyle = s % 2 === 0 ? '#243a4d' : '#1d3042';
      ctx.fillRect(entLeft + inset, sy - stepH, stepW, stepH * 0.55);
      // Step riser with bright safety lip
      ctx.fillStyle = '#0d1a26';
      ctx.fillRect(entLeft + inset, sy - stepH * 0.45, stepW, stepH * 0.45);
      ctx.fillStyle = `rgba(245, 196, 82, ${0.52 - t * 0.25})`;
      ctx.fillRect(entLeft + inset, sy - stepH, stepW, 2.2);
      ctx.strokeStyle = '#060a10';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(entLeft + inset, sy - stepH, stepW, stepH);
    }

    // Center brushed-steel handrail diving down the stairs
    ctx.strokeStyle = '#92b6c8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(entMid, entBottom - 4);
    ctx.lineTo(entMid, entTop + 108);
    ctx.stroke();

    // Classic cast-iron emerald-teal subway entrance arch & railings
    ctx.fillStyle = '#12383d';
    ctx.strokeStyle = '#060a0f';
    ctx.lineWidth = 2.6;
    // Left & right iron columns
    ctx.fillRect(entLeft, entTop - 42, 24, entBottom - entTop + 42);
    ctx.strokeRect(entLeft, entTop - 42, 24, entBottom - entTop + 42);
    ctx.fillRect(entLeft + entW - 24, entTop - 42, 24, entBottom - entTop + 42);
    ctx.strokeRect(entLeft + entW - 24, entTop - 42, 24, entBottom - entTop + 42);

    // Cast-iron side balustrades with vertical bars
    const railY = 472;
    ctx.fillStyle = '#14444a';
    ctx.fillRect(entLeft - 36, railY, 36, 92);
    ctx.strokeRect(entLeft - 36, railY, 36, 92);
    ctx.fillRect(entLeft + entW, railY, 36, 92);
    ctx.strokeRect(entLeft + entW, railY, 36, 92);
    ctx.strokeStyle = '#297a82';
    ctx.lineWidth = 2;
    for (let rx = 8; rx < 32; rx += 9) {
      ctx.beginPath();
      ctx.moveTo(entLeft - rx, railY + 6);
      ctx.lineTo(entLeft - rx, railY + 86);
      ctx.moveTo(entLeft + entW + rx, railY + 6);
      ctx.lineTo(entLeft + entW + rx, railY + 86);
      ctx.stroke();
    }

    // Twin iconic glowing subway globe lamps perched on top of the iron columns
    for (const gx of [entLeft + 12, entLeft + entW - 12]) {
      const gy = entTop - 56;
      const globeHalo = ctx.createRadialGradient(gx, gy, 4, gx, gy, 54);
      globeHalo.addColorStop(0, `rgba(96, 255, 224, ${0.65 * flicker})`);
      globeHalo.addColorStop(0.5, `rgba(0, 214, 245, ${0.22 * flicker})`);
      globeHalo.addColorStop(1, 'rgba(0, 214, 245, 0)');
      ctx.fillStyle = globeHalo;
      ctx.beginPath();
      ctx.arc(gx, gy, 54, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#c8fff4';
      ctx.strokeStyle = '#092428';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Backlit overhead Subway Marquee Header ("SUBWAY · LINE 3 / TO VELVET ACCESS")
    const signX = entLeft - 8;
    const signY = entTop - 44;
    const signW = entW + 16;
    const signH = 74;
    ctx.fillStyle = '#091521';
    ctx.fillRect(signX, signY, signW, signH);
    ctx.strokeStyle = unlocked ? '#00e5ff' : '#4a6b7c';
    ctx.lineWidth = 2.8;
    ctx.strokeRect(signX, signY, signW, signH);

    // Emerald transit header bar
    ctx.fillStyle = '#0d565e';
    ctx.fillRect(signX + 4, signY + 4, signW - 8, 22);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8fffb';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText('METRO TRANSIT · LINE 3 · EXPRESS', entMid, signY + 19);

    ctx.save();
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = (10 + pulse * 6) * flicker;
    ctx.fillStyle = '#e6fbff';
    ctx.font = '700 28px "Oswald", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SUBWAY · VELVET ACCESS', entMid, signY + 58);
    ctx.restore();

    // Wet neon reflection spill from the subway entrance across the sidewalk and asphalt
    const spill = ctx.createLinearGradient(entMid, entBottom, entMid, H);
    spill.addColorStop(0, `rgba(0, 229, 255, ${(0.28 + pulse * 0.08) * flicker})`);
    spill.addColorStop(0.55, `rgba(0, 185, 225, ${0.11 * flicker})`);
    spill.addColorStop(1, 'rgba(0, 185, 225, 0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.moveTo(entLeft + 18, entBottom);
    ctx.lineTo(entLeft + entW - 18, entBottom);
    ctx.lineTo(entLeft + entW + 76, H);
    ctx.lineTo(entLeft - 76, H);
    ctx.closePath();
    ctx.fill();

    // 5. Streetlamp & Right Street Construction Barricade ("BRIDGE OUT · TAKE METRO") at x: 8740..8960
    const lampX = blockLeft + 940;
    ctx.fillStyle = '#181e2c';
    ctx.fillRect(lampX - 5, 148, 10, 412);
    ctx.fillRect(lampX - 46, 148, 52, 8);
    const lampBloom = ctx.createRadialGradient(lampX - 42, 160, 4, lampX - 42, 230, 150);
    lampBloom.addColorStop(0, 'rgba(255, 212, 134, 0.52)');
    lampBloom.addColorStop(0.5, 'rgba(245, 184, 65, 0.14)');
    lampBloom.addColorStop(1, 'rgba(245, 184, 65, 0)');
    ctx.fillStyle = lampBloom;
    ctx.beginPath();
    ctx.arc(lampX - 42, 210, 150, 0, Math.PI * 2);
    ctx.fill();

    // Street barricade blocking the far right edge so players take the Subway stairs
    const barX = blockLeft + 1068;
    const barY = 532;
    const barW = 190;
    // Sawhorse legs
    ctx.strokeStyle = '#141720';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(barX + 18, barY + 18);
    ctx.lineTo(barX + 6, barY + 128);
    ctx.moveTo(barX + barW - 18, barY + 18);
    ctx.lineTo(barX + barW - 6, barY + 128);
    ctx.stroke();

    // Hazard plank with black/amber diagonal stripes
    ctx.save();
    ctx.beginPath();
    ctx.rect(barX, barY + 16, barW, 34);
    ctx.clip();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(barX, barY + 16, barW, 34);
    ctx.fillStyle = '#101218';
    for (let sx = barX - 30; sx < barX + barW + 30; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, barY + 50);
      ctx.lineTo(sx + 14, barY + 50);
      ctx.lineTo(sx + 28, barY + 16);
      ctx.lineTo(sx + 14, barY + 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#07080d';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(barX, barY + 16, barW, 34);

    // Blinking amber hazard beacon atop barricade
    const beaconBlink = Math.sin(visualClock * 6.4) > 0 ? 1 : 0.22;
    const bx = barX + 36;
    const by = barY + 8;
    const beaconGlow = ctx.createRadialGradient(bx, by, 2, bx, by, 34);
    beaconGlow.addColorStop(0, `rgba(255, 192, 48, ${0.85 * beaconBlink})`);
    beaconGlow.addColorStop(1, 'rgba(255, 140, 20, 0)');
    ctx.fillStyle = beaconGlow;
    ctx.beginPath();
    ctx.arc(bx, by, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = beaconBlink > 0.5 ? '#ffe078' : '#7a5218';
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fill();

    // Detour sign ("BRIDGE OUT / USE SUBWAY")
    ctx.fillStyle = '#181c28';
    ctx.fillRect(barX + 18, barY - 62, 152, 54);
    ctx.strokeStyle = '#f5b841';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX + 18, barY - 62, 152, 54);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5b841';
    ctx.font = '700 14px "Oswald", sans-serif';
    ctx.fillText('BRIDGE OUT AHEAD', barX + 94, barY - 39);
    ctx.fillStyle = '#d7e6f5';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText('◄ TAKE SUBWAY', barX + 94, barY - 20);

    ctx.restore();
  }

  /**
   * Renders the 5-Car Moving Subway Metro Train stage (`subway_metro_train`, worldWidth: 5432):
   * - Full-screen fast-scrolling neon-lit subway tunnel background (`subwayTunnelBg`) rushing
   *   above the train roof, beneath the bogie wheels along the tracks, ahead/behind the train,
   *   and live through every passenger & door window!
   * - 5 seamlessly stitched cutaway train cars (`Rear #194`, `Amber Mid #195`, `Blackout Mid #196`,
   *   `Velvet Express Mid #197`, `Front Lead #198`) with distinct Neo-Noir lighting, props, posters,
   *   graffiti, flickering lights, spinning bogie wheels, brake sparks, and sliding front exit doors.
   */
  private drawSubwayMetroTrain(
    ctx: CanvasRenderingContext2D,
    train: SubwayTrainRenderView,
    camera: Camera25D,
    W: number,
    H: number
  ): void {
    const offset = camera.getRenderOffset();
    const camX = offset.x;
    const bounceY = Math.round(train.railBounceY);
    const t = train.elapsed;

    const tunnelAsset = this.assets.getImage(STAGE_ASSET_IDS.subwayTunnelBg);
    const rearAsset = this.assets.getImage(STAGE_ASSET_IDS.subwayCarRear);
    const midAsset = this.assets.getImage(STAGE_ASSET_IDS.subwayCarMid);
    const frontAsset = this.assets.getImage(STAGE_ASSET_IDS.subwayCarFront);

    ctx.save();

    // 1. FULL-SCREEN SCROLLING MOVING TUNNEL BACKGROUND (visible above roof, below wheels, ends & windows)
    const tunnelOffset = ((train.tunnelScrollX % W) + W) % W;
    if (tunnelAsset) {
      const tunnelImg = tunnelAsset.image;
      ctx.drawImage(tunnelImg, Math.floor(-tunnelOffset), 0, W + 2, H);
      ctx.drawImage(tunnelImg, Math.floor(W - tunnelOffset), 0, W + 2, H);
    } else {
      ctx.fillStyle = '#070912';
      ctx.fillRect(0, 0, W, H);
    }

    // High-speed Neo-Noir motion streaks rushing across the tunnel ceiling & tracks while moving
    if (train.normalizedSpeed > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const streakAlpha = 0.22 * train.normalizedSpeed;
      for (let i = 0; i < 16; i++) {
        const isLowerTrack = i >= 10;
        const sy = isLowerTrack
          ? 640 + ((i - 10) * 13)
          : 22 + ((i * 19) % 162);
        const speedMul = 1.25 + (i % 3) * 0.3;
        const sx =
          W -
          ((((train.tunnelScrollX * speedMul + i * 241) % (W + 360)) + W + 360) % (W + 360)) +
          180;
        const len = 85 + train.normalizedSpeed * 185;
        ctx.strokeStyle =
          i % 3 === 0
            ? `rgba(255, 86, 206, ${streakAlpha})`
            : i % 3 === 1
              ? `rgba(116, 178, 255, ${streakAlpha})`
              : `rgba(220, 240, 255, ${streakAlpha * 0.75})`;
        ctx.lineWidth = isLowerTrack ? 2.1 : 1.7;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + len, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. FRONT HEADLIGHT BEAM CONE cutting forward into the rushing tunnel ahead of Car 1's nose
    const frontNoseScreenX = 5334 - camX;
    if (frontNoseScreenX < W + 60 && frontNoseScreenX > -420) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const beamGrad = ctx.createLinearGradient(
        frontNoseScreenX,
        455 + bounceY,
        frontNoseScreenX + 360,
        455 + bounceY
      );
      beamGrad.addColorStop(0, 'rgba(255, 244, 212, 0.42)');
      beamGrad.addColorStop(0.45, 'rgba(130, 224, 255, 0.16)');
      beamGrad.addColorStop(1, 'rgba(130, 224, 255, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(frontNoseScreenX - 6, 405 + bounceY);
      ctx.lineTo(frontNoseScreenX + 360, 260 + bounceY);
      ctx.lineTo(frontNoseScreenX + 360, 625 + bounceY);
      ctx.lineTo(frontNoseScreenX - 6, 520 + bounceY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. CLIPPED 5-CAR STITCHED CUTAWAY TRAIN BODY (roof y=194 down to wheel bottoms y=631)
    const trainLeftScreenX = 146 - camX;
    const trainRightScreenX = 5340 - camX;
    const trainTopY = 194 + bounceY;
    const trainBottomY = 631 + bounceY;
    const trainSpanW = Math.max(0, trainRightScreenX - trainLeftScreenX);

    if (trainRightScreenX > -40 && trainLeftScreenX < W + 40 && trainSpanW > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(
        trainLeftScreenX,
        trainTopY,
        trainSpanW,
        trainBottomY - trainTopY,
        [34, 34, 14, 14]
      );
      ctx.clip();

      // Draw each visible stitched car
      for (let i = 0; i < SUBWAY_TRAIN_LAYOUT.cars.length; i++) {
        const car = SUBWAY_TRAIN_LAYOUT.cars[i];
        const carScreenX = car.worldX - camX;
        if (carScreenX + car.width < -24 || carScreenX > W + 24) continue;

        const carAsset =
          car.variant === 'rear'
            ? rearAsset
            : car.variant === 'front'
              ? frontAsset
              : midAsset;
        if (!carAsset) continue;

        const img = carAsset.image;
        const scaleX = img.width / 1280;

        // Slight +1px right bleed eliminates hairline gaps at accordion bellows joins
        ctx.drawImage(
          img,
          car.srcX * scaleX,
          0,
          car.width * scaleX,
          img.height,
          Math.floor(carScreenX),
          bounceY,
          Math.ceil(car.width) + 1,
          H
        );

        // Local 1280x720 coordinate origin for this car's interior elements
        const localOriginX = carScreenX - car.srcX;

        // 3a. Live scrolling neon tunnel visible INSIDE every interior window & door glass pane
        if (tunnelAsset) {
          this.drawSubwayCarMovingWindows(
            ctx,
            tunnelAsset.image,
            tunnelOffset,
            localOriginX,
            bounceY,
            train,
            W,
            H
          );
        }

        // 3b. Per-car distinct visual variation (lighting tint, graffiti, posters, props, flicker, doors)
        this.drawSubwayCarVariation(ctx, car, localOriginX, bounceY, train, t);

        // 3c. Spinning steel bogie wheel highlights (4 wheels per car)
        this.drawSubwayCarSpinningWheels(ctx, car, localOriginX, bounceY, train);
      }

      // Subtle dark rubber seam shading right along each accordion vestibule join
      for (let i = 1; i < SUBWAY_TRAIN_LAYOUT.cars.length; i++) {
        const seamX = SUBWAY_TRAIN_LAYOUT.cars[i].worldX - camX;
        if (seamX < -24 || seamX > W + 24) continue;
        const seamGrad = ctx.createLinearGradient(seamX - 10, 0, seamX + 10, 0);
        seamGrad.addColorStop(0, 'rgba(6, 7, 12, 0)');
        seamGrad.addColorStop(0.5, 'rgba(6, 7, 12, 0.42)');
        seamGrad.addColorStop(1, 'rgba(6, 7, 12, 0)');
        ctx.fillStyle = seamGrad;
        ctx.fillRect(seamX - 10, trainTopY, 20, trainBottomY - trainTopY);
      }

      ctx.restore(); // end train silhouette clip

      // Crisp dark ink outline around roof & lower sill edge so the train pops cleanly against the tunnel
      ctx.strokeStyle = 'rgba(8, 10, 18, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(
        trainLeftScreenX,
        trainTopY,
        trainSpanW,
        trainBottomY - trainTopY,
        [34, 34, 14, 14]
      );
      ctx.stroke();
    }

    // 4. WHEEL-RAIL BRAKING SPARKS (when the train screeches to a halt at District 3!)
    if (train.phase === 'braking' && train.normalizedSpeed > 0.06) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < SUBWAY_TRAIN_LAYOUT.cars.length; i++) {
        const car = SUBWAY_TRAIN_LAYOUT.cars[i];
        const localOriginX = car.worldX - car.srcX - camX;
        for (const wx of [318, 444, 868, 992]) {
          const sx = localOriginX + wx;
          if (sx < -40 || sx > W + 40) continue;
          const sy = 630 + bounceY;
          for (let s = 0; s < 3; s++) {
            const phase = (t * 24 + i * 3.1 + wx * 0.07 + s * 1.9) % 1;
            const sparkX = sx - phase * (44 + train.normalizedSpeed * 75);
            const sparkY = sy - Math.sin(phase * Math.PI) * (8 + s * 6) + phase * 5;
            const alpha = (1 - phase) * 0.9 * train.normalizedSpeed;
            ctx.strokeStyle = s === 0 ? `rgba(255, 245, 200, ${alpha})` : `rgba(255, 168, 48, ${alpha})`;
            ctx.lineWidth = s === 0 ? 2.2 : 1.5;
            ctx.beginPath();
            ctx.moveTo(sparkX, sparkY);
            ctx.lineTo(sparkX + 14, sparkY + 2);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Renders pulsing Neo-Noir section-end exit arrows at each unlocked subway car doorway
   * (`NEXT CAR ►`) plus a sleek doorway dissolve shimmer whenever the player fades through
   * the bulkhead door into the adjacent train car.
   */
  private drawSubwayCarDoorOverlay(
    ctx: CanvasRenderingContext2D,
    train: SubwayTrainRenderView,
    camera: Camera25D
  ): void {
    const offset = camera.getRenderOffset();
    const W = GAME_CONFIG.LOGICAL_WIDTH;
    const pulse = (Math.sin(train.elapsed * 5.8) + 1) * 0.5;
    const bounceY = Math.round(train.railBounceY);

    ctx.save();

    // 1. Pulsing neon arrows at each unlocked car-end doorway (Cars 5..2 -> Next Car)
    if (train.showSectionArrows) {
      for (let i = 0; i < SUBWAY_TRAIN_LAYOUT.carDoors.length; i++) {
        const door = SUBWAY_TRAIN_LAYOUT.carDoors[i];
        const doorScreenX = door.leftDoorX - offset.x;
        if (doorScreenX < -80 || doorScreenX > W + 80) continue;

        const isCurrentCarDoor = i === train.activeCarIndex;
        const nudge = Math.sin(train.elapsed * 7.2 + i) * 5.5;
        const arrowX = Math.round(doorScreenX - 18 + nudge);
        const arrowY = 342 + bounceY;
        const arrowAlpha = isCurrentCarDoor ? 0.84 + pulse * 0.16 : 0.44 + pulse * 0.18;

        // Subtle cyan doorway threshold glow on the interior car floor
        const floorGlow = ctx.createRadialGradient(
          doorScreenX,
          494 + bounceY,
          6,
          doorScreenX,
          494 + bounceY,
          56
        );
        floorGlow.addColorStop(0, `rgba(0, 229, 255, ${(0.28 + pulse * 0.16) * (isCurrentCarDoor ? 1 : 0.55)})`);
        floorGlow.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.fillStyle = floorGlow;
        ctx.beginPath();
        ctx.ellipse(doorScreenX, 494 + bounceY, 54, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp neon arrow + NEXT CAR label floating right in front of the car-end exit door
        ctx.save();
        ctx.globalAlpha = arrowAlpha;
        ctx.textAlign = 'center';
        ctx.font = '700 14px "Oswald", "Plus Jakarta Sans", sans-serif';
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 12 + pulse * 8;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(5, 6, 14, 0.96)';
        const label = 'NEXT CAR ►';
        ctx.strokeText(label, arrowX - 12, arrowY - 18);
        ctx.fillStyle = '#8ffaff';
        ctx.fillText(label, arrowX - 12, arrowY - 18);

        // Bold double chevron arrow pointing straight into the car doorway
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = '#00e5ff';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let c = 0; c < 2; c++) {
          const cx = arrowX - 8 + c * 13;
          ctx.beginPath();
          ctx.moveTo(cx - 7, arrowY - 7);
          ctx.lineTo(cx + 3, arrowY + 2);
          ctx.lineTo(cx - 7, arrowY + 11);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 2. Doorway dissolve shadow/shimmer right at the sliding door as the character enters/exits
    if (train.doorDissolve.active && train.doorDissolve.intensity > 0.02) {
      const pos = camera.worldToScreen(train.doorDissolve.x, 0, train.doorDissolve.z);
      const k = train.doorDissolve.intensity;

      // Dark recessed vestibule shadow silhouette engulfing the character cleanly
      const shadowGrad = ctx.createRadialGradient(
        pos.x,
        pos.y - 110,
        12,
        pos.x,
        pos.y - 110,
        118
      );
      shadowGrad.addColorStop(0, `rgba(5, 6, 14, ${0.78 * k})`);
      shadowGrad.addColorStop(0.6, `rgba(7, 10, 22, ${0.42 * k})`);
      shadowGrad.addColorStop(1, 'rgba(5, 6, 14, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 110, 62, 128, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle vertical neon-cyan doorway light seam
      ctx.globalCompositeOperation = 'screen';
      const seamGrad = ctx.createLinearGradient(pos.x, pos.y - 220, pos.x, pos.y);
      seamGrad.addColorStop(0, 'rgba(0, 229, 255, 0)');
      seamGrad.addColorStop(0.5, `rgba(0, 229, 255, ${0.42 * k})`);
      seamGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
      ctx.fillStyle = seamGrad;
      ctx.fillRect(pos.x - 2, pos.y - 220, 4, 220);
    }

    ctx.restore();
  }

  /**
   * Composites the fast-scrolling subway tunnel right through each car's interior glass windows
   * while preserving the rubber frames, hanging hand-strap silhouettes, and shattered door cracks.
   */
  private drawSubwayCarMovingWindows(
    ctx: CanvasRenderingContext2D,
    tunnelImg: HTMLImageElement | HTMLCanvasElement,
    tunnelOffset: number,
    localOriginX: number,
    bounceY: number,
    train: SubwayTrainRenderView,
    W: number,
    H: number
  ): void {
    const windowPanes: ReadonlyArray<{
      x: number;
      y: number;
      w: number;
      h: number;
      r: number;
      cracked?: boolean;
      strapX?: number;
    }> = [
      { x: 304, y: 292, w: 26, h: 74, r: 4 },
      { x: 356, y: 292, w: 26, h: 74, r: 4 },
      { x: 478, y: 294, w: 99, h: 71, r: 9, strapX: 498 },
      { x: 616, y: 294, w: 97, h: 71, r: 9, strapX: 688 },
      { x: 810, y: 292, w: 25, h: 74, r: 4, cracked: true },
      { x: 866, y: 292, w: 28, h: 74, r: 4 },
    ];

    for (let wi = 0; wi < windowPanes.length; wi++) {
      const wp = windowPanes[wi];
      const wx = localOriginX + wp.x;
      const wy = wp.y + bounceY;
      if (wx + wp.w < -10 || wx > W + 10) continue;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wx, wy, wp.w, wp.h, wp.r);
      ctx.clip();

      // Scrolling exterior tunnel visible through the glass
      ctx.globalAlpha = 0.86;
      ctx.drawImage(tunnelImg, Math.floor(-tunnelOffset), bounceY, W + 2, H);
      ctx.drawImage(tunnelImg, Math.floor(W - tunnelOffset), bounceY, W + 2, H);

      // Subtle purple/midnight tinted window glass filter
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(22, 12, 42, 0.34)';
      ctx.fillRect(wx, wy, wp.w, wp.h);

      // Fast horizontal neon motion streak reflections across the pane while cruising
      if (train.normalizedSpeed > 0.08) {
        const streakX =
          wx +
          wp.w -
          ((((train.tunnelScrollX * 1.4 + wi * 137) % (wp.w + 90)) + wp.w + 90) % (wp.w + 90));
        ctx.fillStyle = `rgba(210, 120, 255, ${0.32 * train.normalizedSpeed})`;
        ctx.fillRect(streakX, wy + wp.h * 0.36, 46, 3);
        ctx.fillStyle = `rgba(100, 232, 255, ${0.24 * train.normalizedSpeed})`;
        ctx.fillRect(streakX + 18, wy + wp.h * 0.62, 34, 2);
      }

      // Diagonal glass specular reflection
      ctx.fillStyle = 'rgba(220, 238, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(wx + 12, wy);
      ctx.lineTo(wx + 32, wy);
      ctx.lineTo(wx + 10, wy + wp.h);
      ctx.lineTo(wx - 8, wy + wp.h);
      ctx.closePath();
      ctx.fill();

      // Re-ink subtle swaying hanging hand-strap silhouette inside main panoramic windows
      if (wp.strapX !== undefined) {
        const sx = localOriginX + wp.strapX;
        const sway =
          Math.sin(train.elapsed * 5.2 + wp.strapX * 0.04) * 0.14 * train.normalizedSpeed +
          train.brakeTilt * 0.36;
        ctx.save();
        ctx.translate(sx, wy - 8);
        ctx.rotate(sway);
        ctx.strokeStyle = '#151824';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 26);
        ctx.stroke();
        ctx.strokeStyle = '#9ea8be';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-6, 22, 12, 16, 4);
        ctx.stroke();
        ctx.restore();
      }

      // Preserve signature spiderweb glass crack on the right door pane
      if (wp.cracked) {
        const cx = wx + wp.w * 0.52;
        const cy = wy + wp.h * 0.36;
        ctx.fillStyle = '#07060d';
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(235, 225, 255, 0.72)';
        ctx.lineWidth = 1.1;
        for (let a = 0; a < 7; a++) {
          const ang = (a / 7) * Math.PI * 2 + 0.3;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 18);
          ctx.stroke();
        }
      }

      ctx.restore();

      // Crisp inked rubber gasket outline around the window glass
      ctx.strokeStyle = '#0e1018';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(wx, wy, wp.w, wp.h, wp.r);
      ctx.stroke();
    }
  }

  /**
   * Adds distinct, graphic-novel Neo-Noir variations across all 5 subway cars so each car
   * has its own atmosphere, lighting grade, interior props, signage, and interactive doors.
   */
  private drawSubwayCarVariation(
    ctx: CanvasRenderingContext2D,
    car: SubwayTrainCarSpec,
    localOriginX: number,
    bounceY: number,
    train: SubwayTrainRenderView,
    t: number
  ): void {
    const floorTop = 456 + bounceY;

    // 1. Exterior stainless-steel car number badge (visible near right or left end of each car)
    const badgeX =
      car.variant === 'rear'
        ? localOriginX + 216
        : car.variant === 'front'
          ? localOriginX + 1094
          : localOriginX + 190;
    const badgeY = 236 + bounceY;
    ctx.save();
    ctx.fillStyle = '#11141e';
    ctx.fillRect(badgeX - 18, badgeY - 10, 36, 15);
    ctx.strokeStyle = 'rgba(210, 222, 240, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(badgeX - 18, badgeY - 10, 36, 15);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(car.carNumber), badgeX, badgeY + 1);
    ctx.restore();

    // 2. Per-car color grading, lighting, posters & floor prop variations
    if (car.variant === 'rear') {
      // Car 5 (#194): Pulsing ruby tail lights on rear nose + cool violet ceiling bloom
      const tailPulse = 0.8 + 0.2 * Math.sin(t * 5.2);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const tailGlow = ctx.createRadialGradient(
        localOriginX + 206,
        438 + bounceY,
        4,
        localOriginX + 206,
        438 + bounceY,
        44
      );
      tailGlow.addColorStop(0, `rgba(255, 58, 86, ${0.62 * tailPulse})`);
      tailGlow.addColorStop(1, 'rgba(255, 58, 86, 0)');
      ctx.fillStyle = tailGlow;
      ctx.beginPath();
      ctx.arc(localOriginX + 206, 438 + bounceY, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (car.variant === 'mid_amber') {
      // Car 4 (#195): Warm Amber-Gold & Electric Cyan neon shift + graffiti + littered cans/flyers
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(localOriginX + 275, 222 + bounceY, 760, 304, 18);
      ctx.clip();

      // Warm amber ceiling light wash & cyan floor reflection grade
      ctx.globalCompositeOperation = 'color';
      const gradeGrad = ctx.createLinearGradient(
        localOriginX + 280,
        226 + bounceY,
        localOriginX + 1020,
        520 + bounceY
      );
      gradeGrad.addColorStop(0, 'rgba(0, 212, 255, 0.55)');
      gradeGrad.addColorStop(0.55, 'rgba(255, 184, 52, 0.62)');
      gradeGrad.addColorStop(1, 'rgba(255, 138, 42, 0.52)');
      ctx.fillStyle = gradeGrad;
      ctx.fillRect(localOriginX + 275, 222 + bounceY, 760, 304);

      ctx.globalCompositeOperation = 'screen';
      const amberTube = ctx.createRadialGradient(
        localOriginX + 660,
        242 + bounceY,
        20,
        localOriginX + 660,
        365 + bounceY,
        290
      );
      amberTube.addColorStop(0, 'rgba(255, 206, 98, 0.24)');
      amberTube.addColorStop(0.6, 'rgba(0, 224, 255, 0.10)');
      amberTube.addColorStop(1, 'rgba(0, 224, 255, 0)');
      ctx.fillStyle = amberTube;
      ctx.fillRect(localOriginX + 275, 222 + bounceY, 760, 304);

      // Graphic-novel graffiti tag on the right bulkhead beside the subway map
      ctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.translate(localOriginX + 946, 366 + bounceY);
      ctx.rotate(-0.14);
      ctx.font = '900 18px "Oswald", sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#090b12';
      ctx.strokeText('LINE 3', 0, 0);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('LINE 3', 0, 0);
      ctx.restore();

      // Floor props: spilled soda can & crumpled midnight flyer along back floor edge
      const propX = localOriginX + 432;
      const propY = floorTop + 34;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(propX + 4, propY + 7, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(propX, propY + 2);
      ctx.rotate(-0.35);
      ctx.fillStyle = '#e11d48';
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-7, -4, 14, 8);
      ctx.strokeRect(-7, -4, 14, 8);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-3, -4, 5, 8);
      ctx.restore();

      // Scattered paper flyer on the right floor
      ctx.save();
      ctx.translate(localOriginX + 748, floorTop + 44);
      ctx.rotate(0.24);
      ctx.fillStyle = '#d8d0be';
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-14, -8, 28, 16);
      ctx.strokeRect(-14, -8, 28, 16);
      ctx.fillStyle = '#475569';
      ctx.fillRect(-10, -4, 18, 2.5);
      ctx.fillRect(-10, 1, 14, 2);
      ctx.restore();

      ctx.restore();
      return;
    }

    if (car.variant === 'mid_flicker') {
      // Car 3 (#196): Blackout / Sputtering Electric-Cyan Car + Caution Tape + Strapped Suitcase
      const flickerWave = Math.sin(t * 27) * Math.sin(t * 11.3);
      const isDimmed = flickerWave > 0.48;
      const isArcing = flickerWave > 0.72;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(localOriginX + 275, 222 + bounceY, 760, 304, 18);
      ctx.clip();

      // Cool midnight-blue/teal noir color shift
      ctx.globalCompositeOperation = 'color';
      ctx.fillStyle = 'rgba(20, 184, 214, 0.56)';
      ctx.fillRect(localOriginX + 275, 222 + bounceY, 760, 304);

      // Flickering blackout shadow over the right half when the dead fluorescent sputters
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = isDimmed ? 'rgba(4, 7, 18, 0.54)' : 'rgba(6, 12, 26, 0.22)';
      ctx.fillRect(localOriginX + 610, 222 + bounceY, 425, 304);

      // Sputtering electrical spark pop on the broken ceiling tube
      if (isArcing) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const sx = localOriginX + 798;
        const sy = 238 + bounceY;
        const arcGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 52);
        arcGrad.addColorStop(0, 'rgba(220, 252, 255, 0.95)');
        arcGrad.addColorStop(0.4, 'rgba(0, 229, 255, 0.55)');
        arcGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.fillStyle = arcGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Bold inked yellow/black caution tape taped across the shattered right door!
      ctx.save();
      ctx.translate(localOriginX + 824, 336 + bounceY);
      ctx.rotate(-0.22);
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#090a10';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-34, -5, 68, 10);
      ctx.strokeRect(-34, -5, 68, 10);
      ctx.fillStyle = '#090a10';
      for (let tx = -28; tx <= 24; tx += 12) {
        ctx.fillRect(tx, -4, 5, 8);
      }
      ctx.restore();

      // Strapped vintage leather suitcase sitting beside the right bench
      const sx = localOriginX + 748;
      const sy = floorTop + 10;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 16, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c3a28';
      ctx.strokeStyle = '#090a10';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 22, sy - 14, 44, 28, 4);
      ctx.fill();
      ctx.stroke();
      // Suitcase handle & brass straps
      ctx.strokeStyle = '#090a10';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sx, sy - 14, 7, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#c89b4b';
      ctx.fillRect(sx - 13, sy - 13, 4, 26);
      ctx.fillRect(sx + 9, sy - 13, 4, 26);

      ctx.restore();
      return;
    }

    if (car.variant === 'mid_velvet') {
      // Car 2 (#197): Velvet Express Car — Deep Crimson & Hot Magenta neon wash + Velvet Lounge VIP Poster
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(localOriginX + 275, 222 + bounceY, 760, 304, 18);
      ctx.clip();

      ctx.globalCompositeOperation = 'color';
      const velvetGrad = ctx.createLinearGradient(
        localOriginX + 280,
        226 + bounceY,
        localOriginX + 1020,
        520 + bounceY
      );
      velvetGrad.addColorStop(0, 'rgba(225, 29, 72, 0.58)');
      velvetGrad.addColorStop(0.5, 'rgba(219, 39, 119, 0.55)');
      velvetGrad.addColorStop(1, 'rgba(147, 51, 234, 0.55)');
      ctx.fillStyle = velvetGrad;
      ctx.fillRect(localOriginX + 275, 222 + bounceY, 760, 304);

      ctx.globalCompositeOperation = 'screen';
      const velvetPulse = 0.86 + 0.14 * Math.sin(t * 3.8);
      const crimsonWash = ctx.createRadialGradient(
        localOriginX + 610,
        246 + bounceY,
        16,
        localOriginX + 610,
        420 + bounceY,
        320
      );
      crimsonWash.addColorStop(0, `rgba(255, 62, 134, ${0.24 * velvetPulse})`);
      crimsonWash.addColorStop(1, 'rgba(255, 62, 134, 0)');
      ctx.fillStyle = crimsonWash;
      ctx.fillRect(localOriginX + 275, 222 + bounceY, 760, 304);

      // Custom inked "THE VELVET LOUNGE · VIP" ad poster cleanly framed over the left interior poster
      ctx.globalCompositeOperation = 'source-over';
      const px = localOriginX + 412;
      const py = 288 + bounceY;
      const pw = 48;
      const ph = 74;
      ctx.fillStyle = '#190612';
      ctx.strokeStyle = '#09080e';
      ctx.lineWidth = 2;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeRect(px, py, pw, ph);
      ctx.strokeStyle = '#f5b841';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px + 3, py + 3, pw - 6, ph - 6);
      ctx.fillStyle = '#ff4eb8';
      ctx.font = '700 8px "Oswald", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('VELVET', px + pw * 0.5, py + 24);
      ctx.fillStyle = '#fde68a';
      ctx.fillText('LOUNGE', px + pw * 0.5, py + 35);
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(px + pw * 0.5, py + 52, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5f7';
      ctx.font = '700 6.5px "JetBrains Mono", monospace';
      ctx.fillText('D-3', px + pw * 0.5, py + 54.5);

      // Floor prop: tipped coffee cup + rolled magenta poster
      const cupX = localOriginX + 516;
      const cupY = floorTop + 42;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(cupX + 2, cupY + 5, 13, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f1f5f9';
      ctx.strokeStyle = '#090a10';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cupX - 8, cupY - 4);
      ctx.lineTo(cupX + 8, cupY - 2);
      ctx.lineTo(cupX + 7, cupY + 5);
      ctx.lineTo(cupX - 8, cupY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      return;
    }

    // Car 1 (#198): Front Lead Car — LED Destination Sign, Cab Signal Lights & Sliding Exit Doors!
    const isReady = train.phase === 'stopped' && train.exitDoorsOpenProgress >= 0.45;
    const isBraking = train.phase === 'braking';

    // Overhead digital LED destination sign above center windows
    const ledX = localOriginX + 514;
    const ledY = 250 + bounceY;
    ctx.save();
    ctx.fillStyle = '#070912';
    ctx.fillRect(ledX, ledY, 174, 19);
    ctx.strokeStyle = isReady ? '#d946ef' : isBraking ? '#fbbf24' : '#00e5ff';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(ledX, ledY, 174, 19);
    ctx.fillStyle = isReady ? '#f5d0fe' : isBraking ? '#fde68a' : '#7ef9ff';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      isReady
        ? 'DISTRICT 3 · DOORS OPEN ▲'
        : isBraking
          ? 'BRAKING · DISTRICT 3'
          : 'NEXT: DISTRICT 3 EXPRESS',
      ledX + 87,
      ledY + 13
    );
    ctx.restore();

    // Sliding front exit doors overlay (right passenger double doors at localX = 795..915)
    if (train.exitDoorsOpenProgress > 0.02) {
      const doorLeft = localOriginX + 796;
      const doorW = 116;
      const doorTop = 272 + bounceY;
      const doorH = 178;
      const openPx = Math.round(train.exitDoorsOpenProgress * (doorW * 0.42));
      const p = train.exitDoorsOpenProgress;

      ctx.save();
      ctx.beginPath();
      ctx.rect(doorLeft, doorTop, doorW, doorH);
      ctx.clip();

      // Warm violet-magenta District 3 Station Platform light pouring inside the open doorway
      const stationGlow = ctx.createLinearGradient(
        doorLeft + doorW * 0.5,
        doorTop,
        doorLeft + doorW * 0.5,
        doorTop + doorH
      );
      stationGlow.addColorStop(0, '#3b1254');
      stationGlow.addColorStop(0.45, '#86198f');
      stationGlow.addColorStop(0.85, '#c084fc');
      stationGlow.addColorStop(1, '#f5d0fe');
      ctx.fillStyle = stationGlow;
      ctx.fillRect(doorLeft, doorTop, doorW, doorH);

      // Subtle receding station tile glimpse inside the open doorway
      const platAsset = this.assets.getImage(STAGE_ASSET_IDS.subwayExitPlatform);
      if (platAsset) {
        ctx.save();
        ctx.globalAlpha = 0.72 * p;
        const pImg = platAsset.image;
        ctx.drawImage(
          pImg,
          pImg.width * 0.48,
          pImg.height * 0.18,
          pImg.width * 0.36,
          pImg.height * 0.55,
          doorLeft,
          doorTop,
          doorW,
          doorH
        );
        ctx.restore();
      }

      // Sliding metallic door leaves parting outward
      const leafW = doorW * 0.5;
      ctx.fillStyle = '#474c5c';
      ctx.strokeStyle = '#090a10';
      ctx.lineWidth = 2;
      ctx.fillRect(doorLeft - openPx, doorTop, leafW, doorH);
      ctx.strokeRect(doorLeft - openPx, doorTop, leafW, doorH);
      ctx.fillRect(doorLeft + leafW + openPx, doorTop, leafW, doorH);
      ctx.strokeRect(doorLeft + leafW + openPx, doorTop, leafW, doorH);
      ctx.restore();

      // Glowing magenta-violet floor light cone spilling outward onto Car 1's glossy floor
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const spillGrad = ctx.createLinearGradient(
        doorLeft + doorW * 0.5,
        doorTop + doorH,
        doorLeft + doorW * 0.5,
        526 + bounceY
      );
      spillGrad.addColorStop(0, `rgba(232, 121, 249, ${0.56 * p})`);
      spillGrad.addColorStop(0.65, `rgba(168, 85, 247, ${0.24 * p})`);
      spillGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = spillGrad;
      ctx.beginPath();
      ctx.moveTo(doorLeft + 10, doorTop + doorH);
      ctx.lineTo(doorLeft + doorW - 10, doorTop + doorH);
      ctx.lineTo(doorLeft + doorW + 46, 526 + bounceY);
      ctx.lineTo(doorLeft - 46, 526 + bounceY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Renders subtle rotating brushed-steel spoke highlights on each car's 4 bogie wheels
   * synchronized directly to `train.tunnelScrollX` so the wheels spin smoothly and halt on braking.
   */
  private drawSubwayCarSpinningWheels(
    ctx: CanvasRenderingContext2D,
    car: SubwayTrainCarSpec,
    localOriginX: number,
    bounceY: number,
    train: SubwayTrainRenderView
  ): void {
    const wheelRadius = 29;
    const wheelY = 592 + bounceY;
    const rotAngle = (train.tunnelScrollX / 34) + car.index * 0.7;
    const wheelLocalXs =
      car.variant === 'front' ? [290, 418, 868, 992] : [316, 444, 868, 992];

    ctx.save();
    for (let i = 0; i < wheelLocalXs.length; i++) {
      const cx = localOriginX + wheelLocalXs[i];
      ctx.save();
      ctx.translate(cx, wheelY);
      ctx.rotate(rotAngle);
      ctx.strokeStyle =
        train.normalizedSpeed > 0.1
          ? `rgba(214, 228, 246, ${0.22 + train.normalizedSpeed * 0.16})`
          : 'rgba(190, 204, 224, 0.18)';
      ctx.lineWidth = 2.2;
      for (let s = 0; s < 3; s++) {
        const a = (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -wheelRadius * 0.78, Math.sin(a) * -wheelRadius * 0.78);
        ctx.lineTo(Math.cos(a) * wheelRadius * 0.78, Math.sin(a) * wheelRadius * 0.78);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Subtle animated Neo-Noir fluorescent shimmer & street-exit stairwell radiance overlaid onto
   * the District 3 Station Platform arrival artwork (`subway_exit_platform`).
   */
  private drawSubwayExitPlatformLighting(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    visualClock: number,
    W: number
  ): void {
    const offset = camera.getRenderOffset();
    const pulse = 0.86 + 0.14 * Math.sin(visualClock * 2.6);
    const tubeFlicker = Math.sin(visualClock * 19) > 0.92 ? 0.55 : 0.95;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // 1. Magenta-violet ceiling fluorescent lamps along the station ceiling
    const ceilingLamps = [
      { x: 276, y: 146, rx: 148, ry: 44, alpha: 0.22 * pulse },
      { x: 642, y: 146, rx: 158, ry: 46, alpha: 0.24 * tubeFlicker },
      { x: 1068, y: 146, rx: 148, ry: 44, alpha: 0.22 * pulse },
    ];
    for (let i = 0; i < ceilingLamps.length; i++) {
      const l = ceilingLamps[i];
      const lx = l.x - offset.x;
      const ly = l.y - offset.y;
      if (lx < -200 || lx > W + 200) continue;
      const grad = ctx.createRadialGradient(lx, ly, 8, lx, ly, l.rx);
      grad.addColorStop(0, `rgba(232, 121, 249, ${l.alpha})`);
      grad.addColorStop(0.55, `rgba(168, 85, 247, ${l.alpha * 0.42})`);
      grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(lx, ly, l.rx, l.ry * 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Warm inviting street-level glow spilling down the "EXIT · UP TO STREET" stairs on the right
    const stairX = 1018 - offset.x;
    const stairY = 238 - offset.y;
    const stairGlow = ctx.createRadialGradient(stairX, stairY, 18, stairX, stairY + 70, 210);
    stairGlow.addColorStop(0, `rgba(255, 232, 186, ${0.26 * pulse})`);
    stairGlow.addColorStop(0.5, `rgba(244, 114, 182, ${0.12 * pulse})`);
    stairGlow.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = stairGlow;
    ctx.beginPath();
    ctx.arc(stairX, stairY + 40, 210, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft open train-door floor reflection on the left platform
    const doorX = 285 - offset.x;
    const doorY = 486 - offset.y;
    const doorGlow = ctx.createRadialGradient(doorX, doorY, 10, doorX, doorY, 130);
    doorGlow.addColorStop(0, `rgba(216, 118, 255, ${0.22 * pulse})`);
    doorGlow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = doorGlow;
    ctx.beginPath();
    ctx.ellipse(doorX, doorY, 130, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Subtle animated Neo-Noir neon shimmer & idling taxi headlight bloom overlaid onto
   * the Velvet Lounge Street arrival photograph (`velvet_lounge_street`).
   */
  private drawVelvetStreetLighting(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    visualClock: number,
    W: number
  ): void {
    const offset = camera.getRenderOffset();
    const pulse = 0.85 + 0.15 * Math.sin(visualClock * 2.4);
    const taxiFlicker = 0.92 + 0.08 * Math.sin(visualClock * 11.5);

    // 1. Electric violet/gold marquee glow above "The Velvet Lounge" canopy on the right
    const marqueeX = 995 - offset.x;
    if (marqueeX > -380 && marqueeX < W + 380) {
      this.drawThreeLayerNeonBloom(ctx, {
        cx: marqueeX,
        cy: 175 - offset.y,
        rx: 250,
        ry: 86,
        tiltRad: -0.08,
        power: 0.72 * pulse,
        midHex: '#c084fc',
        midRgb: '186, 92, 255',
        spillRgb: '147, 51, 234',
        pavementY: 622 - offset.y,
        pavementRx: 290,
      });
    }

    // 2. Warm amber idling TAXI headlight & roof beacon shimmer on the left
    const taxiX = 286 - offset.x;
    if (taxiX > -240 && taxiX < W + 240) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const roofGlow = ctx.createRadialGradient(taxiX, 464 - offset.y, 4, taxiX, 464 - offset.y, 48);
      roofGlow.addColorStop(0, `rgba(255, 224, 118, ${0.42 * taxiFlicker})`);
      roofGlow.addColorStop(1, 'rgba(245, 184, 65, 0)');
      ctx.fillStyle = roofGlow;
      ctx.beginPath();
      ctx.arc(taxiX, 464 - offset.y, 48, 0, Math.PI * 2);
      ctx.fill();

      const headGlow = ctx.createRadialGradient(
        118 - offset.x,
        542 - offset.y,
        6,
        96 - offset.x,
        552 - offset.y,
        110
      );
      headGlow.addColorStop(0, `rgba(255, 236, 178, ${0.38 * taxiFlicker})`);
      headGlow.addColorStop(0.5, `rgba(245, 198, 108, ${0.14 * taxiFlicker})`);
      headGlow.addColorStop(1, 'rgba(245, 198, 108, 0)');
      ctx.fillStyle = headGlow;
      ctx.beginPath();
      ctx.arc(96 - offset.x, 552 - offset.y, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Renders a scurrying street rat sprite from the attached 8-frame horizontal transparent strip.
   * Slices cleanly inside the center vertical band so faint outer margin specks never appear.
   */
  private drawStreetRat(
    ctx: CanvasRenderingContext2D,
    rat: StreetRatView,
    camera: Camera25D,
    level: LevelDefinition
  ): void {
    if (!rat.active || rat.alpha <= 0.01) return;
    const asset = this.assets.getImage(STAGE_ASSET_IDS.streetRatSheet);
    if (!asset) return;

    const img = asset.image;
    const imgW = ('naturalWidth' in img ? img.naturalWidth : img.width) || 3061;
    const imgH = ('naturalHeight' in img ? img.naturalHeight : img.height) || 1312;
    const frameCount = 8;
    const cellW = imgW / frameCount;
    const sx = Math.floor(rat.frameIndex * cellW);
    const sw = Math.floor(cellW);
    // Clean center vertical crop band around the rat row (excludes outer margin alpha dust)
    const sy = Math.round(imgH * 0.39);
    const sh = Math.round(imgH * 0.25);

    const depthScale = this.computeDepthPerspectiveScale(rat.z, level);
    const groundPos = camera.worldToScreen(rat.x, 0, rat.z);
    const drawPos = camera.worldToScreen(rat.x, rat.y, rat.z);
    const destW = Math.round(74 * rat.scale * depthScale);
    const destH = Math.round(destW * (sh / Math.max(1, sw)));

    ctx.save();
    ctx.globalAlpha = rat.alpha;
    // Soft ground contact shadow under the scurrying rat
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(
      groundPos.x,
      groundPos.y + 1,
      destW * 0.34,
      Math.max(3, destH * 0.1),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.translate(Math.round(drawPos.x), Math.round(drawPos.y));
    if (rat.facing < 0) {
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      sx,
      sy,
      sw,
      sh,
      -destW * 0.5,
      -destH * 0.78,
      destW,
      destH
    );
    ctx.restore();
  }

  /**
   * Renders wind-swept street trash (plastic bag, newspapers & soda can) from the attached
   * 10-frame horizontal transparent strip tumbling naturally across the wet midnight street.
   */
  private drawBlowingTrash(
    ctx: CanvasRenderingContext2D,
    trash: BlowingTrashView,
    camera: Camera25D,
    level: LevelDefinition
  ): void {
    if (!trash.active || trash.alpha <= 0.01) return;
    const asset = this.assets.getImage(STAGE_ASSET_IDS.blowingTrashSheet);
    if (!asset) return;

    const img = asset.image;
    const imgW = ('naturalWidth' in img ? img.naturalWidth : img.width) || 3061;
    const imgH = ('naturalHeight' in img ? img.naturalHeight : img.height) || 1312;
    const frameCount = 10;
    const cellW = imgW / frameCount;
    const sx = Math.floor(trash.frameIndex * cellW);
    const sw = Math.floor(cellW);
    // Clean center vertical crop band around the blowing trash row
    const sy = Math.round(imgH * 0.34);
    const sh = Math.round(imgH * 0.34);

    const depthScale = this.computeDepthPerspectiveScale(trash.z, level);
    const groundPos = camera.worldToScreen(trash.x, 0, trash.z);
    const drawPos = camera.worldToScreen(trash.x, trash.y, trash.z);
    const destW = Math.round(108 * trash.scale * depthScale);
    const destH = Math.round(destW * (sh / Math.max(1, sw)));
    const heightScale = Math.max(0.42, 1 - trash.y / 140);

    ctx.save();
    ctx.globalAlpha = trash.alpha;
    // Soft diffuse ground shadow that fades/shrinks as the gust lifts the trash
    ctx.fillStyle = `rgba(0, 0, 0, ${0.26 * heightScale})`;
    ctx.beginPath();
    ctx.ellipse(
      groundPos.x,
      groundPos.y + 2,
      destW * 0.36 * heightScale,
      Math.max(3, destH * 0.08 * heightScale),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.translate(Math.round(drawPos.x), Math.round(drawPos.y));
    ctx.rotate(trash.rotationRad);
    if (trash.facing < 0) {
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      sx,
      sy,
      sw,
      sh,
      -destW * 0.5,
      -destH * 0.66,
      destW,
      destH
    );
    ctx.restore();
  }

  /**
   * Renders Evelyn leaning motionless against the steel girder at the end of the subway line
   * (`subway_exit_platform`), transitioning into her cigarette-wait animation, then playing
   * the combined 8-frame Richard+Evelyn lighting & step-back sequence, and finally holding
   * her relaxed lit-cigarette pose with curling smoke.
   */
  private drawEvelynSubwayNpc(
    ctx: CanvasRenderingContext2D,
    evelyn: EvelynSubwayRenderView,
    camera: Camera25D,
    level: LevelDefinition
  ): void {
    const asset = this.assets.getImage(evelyn.assetId);
    if (!asset) return;

    const img = asset.image;
    const imgW = img.width;
    const imgH = img.height;
    if (imgW <= 0 || imgH <= 0) return;

    const frameW = imgW / evelyn.frameCount;
    const depthScale = this.computeDepthPerspectiveScale(evelyn.z, level);
    const drawPos = camera.worldToScreen(evelyn.x, 0, evelyn.z);

    // Combined Richard + Evelyn lighting sequence (`evelynLightSheet`, 3061x1312, 8 cells)
    if (evelyn.phase === 'lighting') {
      const sx = evelyn.frameIndex * frameW;
      // Clean vertical character band (0.29..0.785) excludes outer margin dust specks
      const sy = Math.floor(imgH * 0.29);
      const sh = Math.ceil(imgH * 0.495);

      const destH = Math.round(274 * depthScale);
      const destW = Math.round(destH * (frameW / sh));
      // Evelyn's body center sits at ~0.74 of each dual-character cell so anchoring there keeps her planted
      const anchorOffsetX = Math.round(-destW * 0.74);

      ctx.save();
      // Ground contact shadows beneath both Richard (left) and Evelyn (right)
      ctx.fillStyle = 'rgba(6, 5, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(
        drawPos.x,
        drawPos.y + 3,
        destW * 0.19,
        10,
        0,
        0,
        Math.PI * 2
      );
      ctx.ellipse(
        drawPos.x - destW * 0.48,
        drawPos.y + 3,
        destW * 0.2,
        10,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.translate(Math.round(drawPos.x), Math.round(drawPos.y + 4));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        img,
        sx,
        sy,
        frameW,
        sh,
        anchorOffsetX,
        -destH,
        destW,
        destH
      );

      // Warm flickering Bic lighter glow illuminating Richard & Evelyn's faces on frames 2..4
      if (evelyn.flameIntensity > 0.01) {
        const flicker = 0.88 + 0.12 * Math.sin(evelyn.elapsed * 38);
        const flameX = Math.round(anchorOffsetX + destW * 0.51);
        const flameY = Math.round(-destH * 0.67);
        const glowRadius = Math.round(68 * depthScale * flicker);
        ctx.globalCompositeOperation = 'screen';
        const glow = ctx.createRadialGradient(flameX, flameY, 3, flameX, flameY, glowRadius);
        glow.addColorStop(0, `rgba(255, 240, 178, ${0.58 * evelyn.flameIntensity * flicker})`);
        glow.addColorStop(0.45, `rgba(255, 148, 42, ${0.32 * evelyn.flameIntensity * flicker})`);
        glow.addColorStop(1, 'rgba(255, 110, 24, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(flameX, flameY, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      return;
    }

    // Post-lighting relaxed Evelyn standing with lit cigarette & curling smoke (right half of frame 7)
    if (evelyn.phase === 'dialogue' || evelyn.phase === 'lit') {
      const cellX = evelyn.frameIndex * frameW;
      const sx = cellX + frameW * 0.465;
      const sw = frameW * 0.535;
      const sy = Math.floor(imgH * 0.29);
      const sh = Math.ceil(imgH * 0.495);

      const breathScaleY = 1 + Math.sin(evelyn.elapsed * 2.1) * 0.005;
      const destH = Math.round(274 * depthScale * breathScaleY);
      const destW = Math.round(destH * (sw / sh));

      ctx.save();
      ctx.fillStyle = 'rgba(6, 5, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(drawPos.x, drawPos.y + 3, destW * 0.34, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(Math.round(drawPos.x), Math.round(drawPos.y + 4));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        img,
        sx,
        sy,
        sw,
        sh,
        Math.round(-destW * 0.533),
        -destH,
        destW,
        destH
      );
      ctx.restore();
      return;
    }

    // Leaning (static frame 0) and cigarette-pull/waiting (`evelynLeanSheet` / `evelynCigSheet`)
    const sx = evelyn.frameIndex * frameW;
    // Slice clean central vertical band (0.184..0.858) to exclude faint top/bottom margin specks
    const sy = Math.floor(imgH * 0.184);
    const sh = Math.ceil(imgH * 0.674);

    const breathScaleY =
      evelyn.phase === 'waiting' ? 1 + Math.sin(evelyn.elapsed * 2.3) * 0.006 : 1;
    const destH = Math.round(248 * depthScale * breathScaleY);
    const destW = Math.round(destH * (frameW / sh));

    // In `evelynLeanSheet`, her back & propped boot are on the left — flip horizontally so her
    // back presses flush against the left face of the steel girder (x=804) while looking left.
    // In `evelynCigSheet`, she naturally faces left (-1).
    const shouldFlipX = evelyn.phase === 'leaning';

    ctx.save();

    // Soft grounded floor contact shadow matching the wet platform tiles
    ctx.fillStyle = 'rgba(6, 5, 14, 0.5)';
    ctx.beginPath();
    ctx.ellipse(
      drawPos.x + (evelyn.phase === 'leaning' ? 4 : 0),
      drawPos.y + 3,
      destW * 0.34,
      10,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.translate(Math.round(drawPos.x), Math.round(drawPos.y + 4));
    if (shouldFlipX) {
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      sx,
      sy,
      frameW,
      sh,
      -destW * 0.5,
      -destH,
      destW,
      destH
    );

    ctx.restore();
  }

  /**
   * Renders crisp Neo-Noir graphic-novel speech balloons for Evelyn ("Got a light?" and
   * post-lighting turns) and Richard (alternating conversation turns) with word wrapping,
   * speaker-specific tail direction, and a subtle tap/press advance cue during dialogue.
   */
  private drawEvelynDialogueBubble(
    ctx: CanvasRenderingContext2D,
    evelyn: EvelynSubwayRenderView,
    camera: Camera25D,
    level: LevelDefinition
  ): void {
    const isRichard = evelyn.dialogueSpeaker === 'richard';
    const anchorX = evelyn.dialogueAnchorX;
    const anchorZ = evelyn.dialogueAnchorZ;
    const depthScale = this.computeDepthPerspectiveScale(anchorZ, level);
    const destH = Math.round((isRichard ? 246 : 248) * depthScale);
    const anchor = camera.worldToScreen(anchorX, 0, anchorZ);

    const bob = Math.sin(evelyn.elapsed * 3.0) * 1.8;
    const popScale = 0.88 + 0.12 * evelyn.bubbleAlpha;

    ctx.save();
    ctx.font = 'italic 800 17px "Oswald", "Plus Jakarta Sans", sans-serif';

    // Word-wrap dialogue cleanly into lines up to maxTextW px wide
    const maxTextW = evelyn.canAdvanceDialogue ? 286 : 160;
    const words = evelyn.dialogueText.split(' ');
    const lines: string[] = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const candidate = current ? `${current} ${words[i]}` : words[i];
      if (current && ctx.measureText(candidate).width > maxTextW) {
        lines.push(current);
        current = words[i];
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);

    let widestLine = 0;
    for (let i = 0; i < lines.length; i++) {
      widestLine = Math.max(widestLine, ctx.measureText(lines[i]).width);
    }

    const lineHeight = 22;
    const bubbleW = Math.max(evelyn.canAdvanceDialogue ? 210 : 162, Math.ceil(widestLine + 38));
    const extraPromptH = evelyn.canAdvanceDialogue ? 14 : 0;
    const bubbleH = Math.max(50, lines.length * lineHeight + 24 + extraPromptH);

    // Keep speech balloon cleanly inside the 1280x720 viewport while hovering over the speaker
    const rawBx = anchor.x + (isRichard ? -24 : 18);
    const bx = Math.round(
      Math.max(bubbleW * 0.5 + 24, Math.min(1280 - bubbleW * 0.5 - 24, rawBx))
    );
    const by = Math.round(Math.max(bubbleH * 0.5 + 32, anchor.y - destH - bubbleH * 0.5 - 18 + bob));

    ctx.globalAlpha = Math.min(1, evelyn.bubbleAlpha);
    ctx.translate(bx, by);
    ctx.scale(popScale, popScale);

    // Speaker-keyed Neo-Noir outer glow (magenta for Evelyn, neon cyan for Richard)
    ctx.shadowColor = isRichard ? 'rgba(0, 229, 255, 0.42)' : 'rgba(217, 70, 239, 0.45)';
    ctx.shadowBlur = 16;

    // Cream graphic-novel speech balloon
    ctx.fillStyle = '#f8f2e4';
    ctx.strokeStyle = '#090910';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-bubbleW * 0.5, -bubbleH * 0.5, bubbleW, bubbleH, 10);
    ctx.fill();
    ctx.stroke();

    // Comic tail pointing down toward the active speaker's head
    ctx.shadowBlur = 0;
    const tailTargetX = Math.max(
      -bubbleW * 0.34,
      Math.min(bubbleW * 0.34, anchor.x - bx + (isRichard ? 8 : -8))
    );
    const tailBaseLeft = Math.max(-bubbleW * 0.36, tailTargetX - (isRichard ? 12 : 4));
    const tailBaseRight = Math.min(bubbleW * 0.36, tailBaseLeft + 16);
    ctx.beginPath();
    ctx.moveTo(tailBaseLeft, bubbleH * 0.5 - 2);
    ctx.lineTo(tailTargetX, bubbleH * 0.5 + 15);
    ctx.lineTo(tailBaseRight, bubbleH * 0.5 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Seam cover inside bubble over tail base
    ctx.fillRect(tailBaseLeft + 1, bubbleH * 0.5 - 5, tailBaseRight - tailBaseLeft - 2, 5);

    // Crisp speaker name tag tucked on the top edge ("EVELYN" or "RICHARD")
    const speakerTag = isRichard ? 'RICHARD' : 'EVELYN';
    const tagW = isRichard ? 66 : 56;
    ctx.fillStyle = '#140c1e';
    ctx.strokeStyle = isRichard ? '#00e5ff' : '#d946ef';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-bubbleW * 0.5 + 10, -bubbleH * 0.5 - 10, tagW, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isRichard ? '#cffafe' : '#f5d0fe';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(speakerTag, -bubbleW * 0.5 + 10 + tagW * 0.5, -bubbleH * 0.5 + 1);

    // Wrapped graphic-novel italic dialogue lines
    ctx.fillStyle = '#0d0c14';
    ctx.font = 'italic 800 17px "Oswald", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const textBlockH = lines.length * lineHeight;
    const firstLineY = -textBlockH * 0.5 + lineHeight * 0.72 - extraPromptH * 0.35;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], 0, firstLineY + i * lineHeight);
    }

    // Subtle pulsing advance prompt at the bottom-right corner during interactive dialogue
    if (evelyn.canAdvanceDialogue) {
      const pulse = 0.65 + 0.35 * Math.sin(evelyn.elapsed * 5.2);
      ctx.globalAlpha = Math.min(1, evelyn.bubbleAlpha) * pulse;
      ctx.fillStyle = isRichard ? '#0369a1' : '#86198f';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('TAP / PRESS ▸', bubbleW * 0.5 - 11, bubbleH * 0.5 - 7);
    }

    ctx.restore();
  }

  /**
   * Renders the Neo-Noir graphic-novel speech balloons for Richard's first alley encounter
   * (Girl: "That's the guy?" -> Punk: "That's him alright. I recognize the pale skin. That money is ours!").
   */
  private drawFirstEncounterDialogueBubble(
    ctx: CanvasRenderingContext2D,
    intro: FirstEncounterIntroRenderView,
    camera: Camera25D,
    level: LevelDefinition
  ): void {
    const isGirl = intro.speaker === 'girl';
    const depthScale = this.computeDepthPerspectiveScale(intro.anchorZ, level);
    const destH = Math.round((isGirl ? 242 : 254) * depthScale);
    const anchor = camera.worldToScreen(intro.anchorX, 0, intro.anchorZ);

    const bob = Math.sin(intro.elapsed * 3.0) * 1.8;
    const popScale = 0.88 + 0.12 * intro.bubbleAlpha;

    ctx.save();
    ctx.font = 'italic 800 17px "Oswald", "Plus Jakarta Sans", sans-serif';

    const maxTextW = 296;
    const words = intro.dialogueText.split(' ');
    const lines: string[] = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const candidate = current ? `${current} ${words[i]}` : words[i];
      if (current && ctx.measureText(candidate).width > maxTextW) {
        lines.push(current);
        current = words[i];
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);

    let widestLine = 0;
    for (let i = 0; i < lines.length; i++) {
      widestLine = Math.max(widestLine, ctx.measureText(lines[i]).width);
    }

    const lineHeight = 22;
    const bubbleW = Math.max(198, Math.ceil(widestLine + 40));
    const extraPromptH = 14;
    const bubbleH = Math.max(58, lines.length * lineHeight + 24 + extraPromptH);

    const rawBx = anchor.x - 16;
    const bx = Math.round(
      Math.max(bubbleW * 0.5 + 24, Math.min(1280 - bubbleW * 0.5 - 24, rawBx))
    );
    const by = Math.round(
      Math.max(bubbleH * 0.5 + 32, anchor.y - destH - bubbleH * 0.5 - 16 + bob)
    );

    ctx.globalAlpha = Math.min(1, intro.bubbleAlpha);
    ctx.translate(bx, by);
    ctx.scale(popScale, popScale);

    ctx.shadowColor = isGirl ? 'rgba(244, 63, 94, 0.44)' : 'rgba(251, 146, 60, 0.44)';
    ctx.shadowBlur = 16;

    ctx.fillStyle = '#f8f2e4';
    ctx.strokeStyle = '#090910';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-bubbleW * 0.5, -bubbleH * 0.5, bubbleW, bubbleH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    const tailTargetX = Math.max(
      -bubbleW * 0.34,
      Math.min(bubbleW * 0.34, anchor.x - bx - 4)
    );
    const tailBaseLeft = Math.max(-bubbleW * 0.36, tailTargetX - 6);
    const tailBaseRight = Math.min(bubbleW * 0.36, tailBaseLeft + 16);
    ctx.beginPath();
    ctx.moveTo(tailBaseLeft, bubbleH * 0.5 - 2);
    ctx.lineTo(tailTargetX, bubbleH * 0.5 + 15);
    ctx.lineTo(tailBaseRight, bubbleH * 0.5 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillRect(tailBaseLeft + 1, bubbleH * 0.5 - 5, tailBaseRight - tailBaseLeft - 2, 5);

    const tagW = 50;
    ctx.fillStyle = '#140c1e';
    ctx.strokeStyle = isGirl ? '#fb7185' : '#fb923c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-bubbleW * 0.5 + 10, -bubbleH * 0.5 - 10, tagW, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isGirl ? '#ffe4e6' : '#ffedd5';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(intro.speakerTag, -bubbleW * 0.5 + 10 + tagW * 0.5, -bubbleH * 0.5 + 1);

    ctx.fillStyle = '#0d0c14';
    ctx.font = 'italic 800 17px "Oswald", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const textBlockH = lines.length * lineHeight;
    const firstLineY = -textBlockH * 0.5 + lineHeight * 0.72 - extraPromptH * 0.35;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], 0, firstLineY + i * lineHeight);
    }

    const pulse = 0.65 + 0.35 * Math.sin(intro.elapsed * 5.2);
    ctx.globalAlpha = Math.min(1, intro.bubbleAlpha) * pulse;
    ctx.fillStyle = isGirl ? '#be123c' : '#c2410c';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('TAP / PRESS ▸', bubbleW * 0.5 - 11, bubbleH * 0.5 - 7);

    ctx.restore();
  }

  /**
   * Renders the background rooftop Sniper & Evelyn Cross silhouette takedown perched
   * directly on the center building parapet in Gridlock · Busy Street, plus the
   * bright white-hot or neon cyan (#00F0FF) sniper scope glint on shot telegraph/fire.
   */
  private drawGridlockRooftopSniper(
    ctx: CanvasRenderingContext2D,
    sniper: GridlockSniperRenderView,
    camera: Camera25D
  ): void {
    const asset = this.assets.getImage(STAGE_ASSET_IDS.rooftopSniperEvelyn);
    if (!asset) return;

    const offset = camera.getRenderOffset();
    const rx = sniper.rooftopX - offset.x;
    const ry = sniper.rooftopY - offset.y;
    const drawW = 194;
    const drawH = 145;
    const drawX = Math.round(rx - drawW * 0.5);
    const drawY = Math.round(ry - drawH * 0.72);

    ctx.save();

    // Subtle moonlit skyline backlight behind the rooftop parapet so the high-contrast silhouette pops
    const isBrawl = sniper.phase === 'rooftop_brawl';
    const isOverwatch = sniper.phase === 'evelyn_overwatch' || sniper.phase === 'cleared';
    const backGlow = ctx.createRadialGradient(rx, ry - 26, 12, rx, ry - 20, isBrawl ? 148 : 112);
    if (isBrawl) {
      backGlow.addColorStop(0, 'rgba(0, 240, 255, 0.34)');
      backGlow.addColorStop(0.55, 'rgba(130, 178, 238, 0.18)');
      backGlow.addColorStop(1, 'rgba(10, 14, 24, 0)');
    } else if (isOverwatch) {
      backGlow.addColorStop(0, 'rgba(0, 240, 255, 0.24)');
      backGlow.addColorStop(1, 'rgba(0, 240, 255, 0)');
    } else {
      backGlow.addColorStop(0, 'rgba(255, 36, 86, 0.22)');
      backGlow.addColorStop(1, 'rgba(255, 36, 86, 0)');
    }
    ctx.fillStyle = backGlow;
    ctx.beginPath();
    ctx.arc(rx, ry - 24, isBrawl ? 148 : 112, 0, Math.PI * 2);
    ctx.fill();

    // Draw the active rooftop animation frame (0 = sniper, 1..9 = Evelyn brawl, 10..11 = Evelyn overwatch)
    const frameIndex = Math.max(0, Math.min(11, Math.floor(sniper.rooftopFrame)));
    const rect = asset.frames && asset.frames[frameIndex] ? asset.frames[frameIndex] : null;
    if (rect) {
      ctx.drawImage(
        asset.image,
        rect.x,
        rect.y,
        rect.width,
        rect.height,
        drawX,
        drawY,
        drawW,
        drawH
      );
    }

    // Bright white-hot (Phase 1) or Neon Cyan (Phase 2) sniper scope/muzzle glint star
    if (sniper.glintAlpha > 0.01) {
      const gx = rx + 26;
      const gy = ry - 14;
      const gAlpha = sniper.glintAlpha;
      const coreHex = sniper.glintColor === 'cyan' ? '#00F0FF' : '#ffffff';
      const glowRgba =
        sniper.glintColor === 'cyan'
          ? `rgba(0, 240, 255, ${0.85 * gAlpha})`
          : `rgba(255, 244, 214, ${0.9 * gAlpha})`;

      ctx.globalCompositeOperation = 'screen';
      const starHalo = ctx.createRadialGradient(gx, gy, 2, gx, gy, 44 * gAlpha + 12);
      starHalo.addColorStop(0, `rgba(255, 255, 255, ${0.95 * gAlpha})`);
      starHalo.addColorStop(0.35, glowRgba);
      starHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = starHalo;
      ctx.beginPath();
      ctx.arc(gx, gy, 44 * gAlpha + 12, 0, Math.PI * 2);
      ctx.fill();

      // 4-point comic-book lens flare star spikes
      ctx.strokeStyle = coreHex;
      ctx.globalAlpha = gAlpha;
      ctx.lineWidth = 2.4;
      const spikeH = 38 * gAlpha + 10;
      const spikeV = 22 * gAlpha + 6;
      ctx.beginPath();
      ctx.moveTo(gx - spikeH, gy);
      ctx.lineTo(gx + spikeH, gy);
      ctx.moveTo(gx, gy - spikeV);
      ctx.lineTo(gx, gy + spikeV);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Renders asphalt bullet scorch craters, subtle delivery-van cover feedback, and the
   * roaming/shrinking crimson (Phase 1) or neon cyan #00F0FF (Phase 2) sniper reticle.
   */
  private drawGridlockSniperStreetLayer(
    ctx: CanvasRenderingContext2D,
    sniper: GridlockSniperRenderView,
    camera: Camera25D
  ): void {
    const offset = camera.getRenderOffset();
    ctx.save();

    // 1. Persistent asphalt impact ricochet craters
    for (let i = 0; i < sniper.scorchMarks.length; i++) {
      const m = sniper.scorchMarks[i];
      const mx = m.x - offset.x;
      const mz = m.z - offset.y;
      const fade = Math.max(0, 1 - m.age / 9.0);
      ctx.save();
      ctx.globalAlpha = fade * 0.72;
      ctx.fillStyle = '#09090e';
      ctx.beginPath();
      ctx.ellipse(mx, mz, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = m.color === 'cyan' ? 'rgba(0, 240, 255, 0.55)' : 'rgba(255, 118, 86, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(mx, mz, 11, 4.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Subtle cover line-of-sight indicator beneath the two tall delivery vans in Phase 1
    if (sniper.phase === 'enemy_sniper' && sniper.inCover) {
      const pulse = 0.65 + 0.35 * Math.sin(sniper.clock * 8);
      ctx.save();
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(0, 240, 255, ${0.78 * pulse})`;
      ctx.fillText('● COVER ACTIVE', 308 - offset.x, 542 - offset.y);
      ctx.fillText('● COVER ACTIVE', 1025 - offset.x, 542 - offset.y);
      ctx.restore();
    }

    // 3. Roaming / Locking Sniper Targeting Reticle on the street plane
    const r = sniper.reticle;
    if (r.visible) {
      const rx = r.x - offset.x;
      const rz = r.z - offset.y;
      const isCyan = r.colorMode === 'cyan';
      const primary = isCyan ? '#00F0FF' : '#ff1e56';
      const rgb = isCyan ? '0, 240, 255' : '255, 30, 86';
      const pulse = 0.7 + 0.3 * Math.sin(sniper.clock * (r.locked ? 18 : 6));
      const radX = Math.max(16, r.radius);
      const radY = radX * 0.44;

      // Ground projection glow ellipse
      const glow = ctx.createRadialGradient(rx, rz, 4, rx, rz, radX * 1.35);
      glow.addColorStop(0, `rgba(${rgb}, ${r.locked ? 0.36 : 0.18})`);
      glow.addColorStop(0.65, `rgba(${rgb}, ${r.locked ? 0.16 : 0.06})`);
      glow.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(rx, rz, radX * 1.35, radY * 1.35, 0, 0, Math.PI * 2);
      ctx.fill();

      // Outer pulsing ring
      ctx.strokeStyle = primary;
      ctx.lineWidth = r.locked ? 2.8 : 2.0;
      ctx.shadowColor = primary;
      ctx.shadowBlur = r.locked ? 14 : 8;
      ctx.beginPath();
      ctx.ellipse(rx, rz, radX, radY, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner shrinking lock-on core ring
      const innerScale = r.locked ? Math.max(0.24, 1 - r.lockProgress * 0.72) : 0.55;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.ellipse(rx, rz, radX * innerScale, radY * innerScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crisp 4-axis tactical crosshair ticks
      ctx.lineWidth = 2.2;
      const tickOut = radX + 10;
      const tickIn = Math.max(6, radX * 0.42);
      ctx.beginPath();
      ctx.moveTo(rx - tickOut, rz);
      ctx.lineTo(rx - tickIn, rz);
      ctx.moveTo(rx + tickIn, rz);
      ctx.lineTo(rx + tickOut, rz);
      ctx.moveTo(rx, rz - radY - 7);
      ctx.lineTo(rx, rz - radY * 0.35);
      ctx.moveTo(rx, rz + radY * 0.35);
      ctx.lineTo(rx, rz + radY + 7);
      ctx.stroke();

      // Center laser dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(rx, rz, r.locked ? 3.5 : 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Micro tactical tag right under reticle when locked
      if (r.locked) {
        ctx.shadowBlur = 8;
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(${rgb}, ${pulse})`;
        ctx.fillText(isCyan ? 'OVERWATCH LOCK' : 'SNIPER LOCK', rx, rz + radY + 18);
      }
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  /**
   * Renders the fast sniper bullet tracer from the rooftop rifle down to the street impact
   * and the brief neon cyan pulse when Evelyn seizes the rooftop rifle on Wave 3.
   */
  private drawGridlockSniperShotOverlay(
    ctx: CanvasRenderingContext2D,
    sniper: GridlockSniperRenderView,
    camera: Camera25D,
    W: number,
    H: number
  ): void {
    const offset = camera.getRenderOffset();
    ctx.save();

    if (sniper.shotBeam.active && sniper.shotBeam.alpha > 0.01) {
      const b = sniper.shotBeam;
      const fx = b.fromX - offset.x;
      const fy = b.fromY - offset.y;
      const tx = b.toX - offset.x;
      const ty = b.toY - offset.y;
      const isCyan = b.color === 'cyan';

      ctx.globalCompositeOperation = 'screen';
      ctx.lineCap = 'round';
      ctx.strokeStyle = isCyan
        ? `rgba(0, 240, 255, ${0.72 * b.alpha})`
        : `rgba(255, 68, 92, ${0.72 * b.alpha})`;
      ctx.lineWidth = 6 * b.alpha + 1.5;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * b.alpha})`;
      ctx.lineWidth = 2.1 * b.alpha + 0.6;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    if (sniper.transitionFlashAlpha > 0.01) {
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = `rgba(0, 240, 255, ${sniper.transitionFlashAlpha * 0.22})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  /**
   * Renders Bradley & Manning's 4x4 camo hunting pickup truck with the dead deer strapped
   * in the cargo bed parked prominently in the Gridlock street right behind the fight!
   */
  private drawHuntersPickupTruck(
    ctx: CanvasRenderingContext2D,
    camera: Camera25D,
    clock: number
  ): void {
    const asset = this.assets.getImage(STAGE_ASSET_IDS.huntersPickupTruck);
    if (!asset) return;

    const offset = camera.getRenderOffset();
    const truckCenterX = 812 - offset.x;
    const truckGroundY = 574 - offset.y;
    const drawW = 468;
    const drawH = Math.round((drawW * 377) / 598);
    // Subtle diesel engine idle rumble
    const idleBob = Math.sin(clock * 26) * 0.6;
    const drawX = Math.round(truckCenterX - drawW * 0.5);
    const drawY = Math.round(truckGroundY - drawH + 18 + idleBob);

    ctx.save();

    // Ground contact shadow beneath the lifted mud-terrain tires
    const shadowGrad = ctx.createRadialGradient(
      truckCenterX,
      truckGroundY - 6,
      40,
      truckCenterX,
      truckGroundY - 6,
      drawW * 0.52
    );
    shadowGrad.addColorStop(0, 'rgba(4, 4, 10, 0.78)');
    shadowGrad.addColorStop(0.65, 'rgba(4, 4, 10, 0.42)');
    shadowGrad.addColorStop(1, 'rgba(4, 4, 10, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(truckCenterX, truckGroundY - 6, drawW * 0.52, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draw the clean transparent 4x4 camo pickup truck with the dead buck in the bed
    ctx.drawImage(asset.image, drawX, drawY, drawW, drawH);

    // Warm pulsing off-road amber spotlight halos along the roll bar + headlight cones
    const pulse = 0.85 + 0.15 * Math.sin(clock * 5.2);
    ctx.globalCompositeOperation = 'screen';
    const roofLightX = drawX + drawW * 0.53;
    const roofLightY = drawY + drawH * 0.18;
    const roofGlow = ctx.createRadialGradient(roofLightX, roofLightY, 4, roofLightX, roofLightY, 86);
    roofGlow.addColorStop(0, `rgba(255, 224, 130, ${0.42 * pulse})`);
    roofGlow.addColorStop(0.5, `rgba(255, 168, 52, ${0.16 * pulse})`);
    roofGlow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = roofGlow;
    ctx.beginPath();
    ctx.arc(roofLightX, roofLightY, 86, 0, Math.PI * 2);
    ctx.fill();

    // Soft forward headlight beam spilling onto the wet gridlock asphalt toward Richard
    const headX = drawX + drawW * 0.14;
    const headY = drawY + drawH * 0.62;
    const beam = ctx.createLinearGradient(headX, headY, headX - 180, headY + 75);
    beam.addColorStop(0, `rgba(255, 232, 166, ${0.32 * pulse})`);
    beam.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(headX, headY - 12);
    ctx.lineTo(headX + 26, headY + 18);
    ctx.lineTo(headX - 180, headY + 86);
    ctx.lineTo(headX - 210, headY + 14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
