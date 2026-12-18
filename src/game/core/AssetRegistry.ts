import { Rect } from './types';

export interface SpriteSheetProcessingConfig {
  /** Number of equal frames in the sprite strip */
  frameCount: number;
  /**
   * Orientation of the source strip:
   * - 'horizontal': frames arranged left-to-right
   * - 'vertical': frames arranged top-to-bottom
   * - 'auto': inferred from image dimensions (width >= height -> horizontal, else vertical)
   */
  stripAxis?: 'horizontal' | 'vertical' | 'auto';
  /**
   * Removes contiguous exterior white background matte via border flood-fill
   * without modifying any interior artwork pixels.
   */
  removeExteriorWhiteBackground?: boolean;
  /**
   * Removes contiguous exterior matte matching the sampled corner background color
   * (supports warm gray or tinted matte sheets in addition to pure white).
   */
  removeExteriorBorderColor?: boolean;
  /**
   * Strips flat un-inked light-gray studio drop-shadow ovals beneath character boots
   * so dynamic 2.5D floor shadows render cleanly.
   */
  stripGrayGroundShadow?: boolean;
  /**
   * Protects pale monochrome/comic interior highlights (such as faces, cheeks, hands,
   * and cigarettes) from interior pocket deletion and aggressive halo erosion.
   */
  preserveInteriorHighlights?: boolean;
  /**
   * Aligns every frame's lowest opaque pixel to a shared ground baseline and
   * consistent horizontal center, outputting a clean equally sized horizontal strip.
   */
  normalizeGroundAnchor?: boolean;
  /**
   * How frames are located along the strip axis:
   * - 'equal': evenly divide strip length by frameCount with minor blank-gap snapping
   * - 'content_gaps': locate separated sprite islands via empty columns/rows so wide
   *   extended poses (like punches) are never clipped at uniform grid lines
   * - 'islands_2d': extract 2D connected opaque sprite islands with exact pixel masking
   *   (supports overhanging limbs and vertically stacked poses like death falls)
   * - 'grid': slice an explicit gridCols x gridRows sprite sheet in row-major order
   *   while preserving detached props/particles inside each cell (e.g. flicked cigarette)
   */
  frameDetection?: 'equal' | 'content_gaps' | 'islands_2d' | 'grid';
  /** Number of columns when frameDetection === 'grid' */
  gridCols?: number;
  /** Number of rows when frameDetection === 'grid' */
  gridRows?: number;
  /**
   * Horizontal registration anchor when normalizeGroundAnchor is enabled:
   * - 'slice_center': preserves artist alignment relative to each slice's center
   * - 'feet_center': aligns the midpoint of the bottom foot band onto the ground anchor
   *   so attacks extend forward without sliding the planted stance backward
   * - 'bounds_center': aligns horizontal bounding box center (ideal for fallen/death poses)
   */
  horizontalAnchor?: 'slice_center' | 'feet_center' | 'bounds_center';
  /**
   * Reading order when frameDetection === 'islands_2d':
   * - 'column_first': left-to-right, top-to-bottom for stacked columns (default)
   * - 'row_first': row-major reading order for multi-row grids (e.g. 2x3 sheets)
   */
  islandSortOrder?: 'column_first' | 'row_first';
  /**
   * Optional explicit horizontal row count for multi-row sheets (e.g., 3 rows for
   * 6+8+6 or 6+6+5 sheets, 2 rows for 5+6 knockdown/get-up sheets) so airborne and
   * lying-flat frames always sort deterministically into their exact row order.
   */
  rowBandCount?: number;
  /**
   * Removes a baked neutral-grey transparency checkerboard matte (such as dark or light
   * studio checkerboards in JPG sprite sheets) without touching colored/dark artwork.
   */
  checkerboardKey?: {
    minLuma: number;
    maxLuma: number;
    maxChroma: number;
    /** Optional top header crop ratio per cell (e.g. to strip frame numbers 1..8) */
    cropTopRatioPerCell?: number;
    /** Also clear trapped 3x3 interior checkerboard cores between limbs/chairs */
    clearInteriorCores?: boolean;
  };
  /**
   * Extracts moving character sprites from a static-backdrop grid sheet (e.g. stage dancers
   * photographed on the same stage across 12 frames) using per-group pixel median subtraction.
   */
  medianBgExtraction?: {
    /** Groups of frame indices that share the same static stage backdrop */
    groups: number[][];
    /** Inset in source pixels from each grid cell edge to strip divider lines */
    insetPx?: number;
    /** Normalized active region of interest inside each cell */
    roi?: { minX: number; maxX: number; minY: number; maxY: number };
    /** RGB L1 threshold for core foreground pixels (default 44) */
    diffThreshold?: number;
  };
  /**
   * Extracts explicitly boxed character poses from a dark navy-blue blueprint grid sheet
   * (such as playable Evelyn's 5-pose reference sheet), with optional corner exclusion zones
   * to keep overlapping limbs/weapons cleanly separated.
   */
  navyGridPoses?: {
    regions: Array<{
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      excludeRects?: Array<{ minX: number; maxX: number; minY: number; maxY: number }>;
    }>;
  };
}

export interface IllustratedAssetMetadata {
  id: string;
  src: string;
  category: 'character' | 'environment' | 'prop' | 'vfx';
  /** Optional native frame dimensions for sprite sheets */
  frameWidth?: number;
  frameHeight?: number;
  /** Optional uniform scale multiplier to match native artwork resolution to character scale */
  renderScale?: number;
  /** Optional pivot normalized 0..1 (default bottom-center: 0.5, 1.0) */
  pivotX?: number;
  pivotY?: number;
  /** Optional bottom crop ratio (0..0.5) to trim caption bars on environment plates */
  sourceCropBottomRatio?: number;
  /** Optional sprite sheet slicing & ground-anchor normalization config */
  spriteSheet?: SpriteSheetProcessingConfig;
}

export interface LoadedImageEntry {
  meta: IllustratedAssetMetadata;
  image: HTMLImageElement | HTMLCanvasElement;
  sourceImage: HTMLImageElement;
  frameWidth: number;
  frameHeight: number;
  renderScale: number;
  frames: Rect[];
  loaded: boolean;
  failed: boolean;
}

/**
 * Central asset registry for illustrated 2D character sprite sheets,
 * hand-drawn environment plates, and VFX textures.
 *
 * Systems query assets by ID so illustrated artwork can be registered and
 * swapped at any time without modifying rendering, animation, or level code.
 */
export class AssetRegistry {
  private entries = new Map<string, LoadedImageEntry>();
  private processingQueue: Array<() => void> = [];
  private isDrainingQueue = false;

  private enqueueHeavyWork(task: () => void, highPriority = false): void {
    if (highPriority) {
      this.processingQueue.unshift(task);
    } else {
      this.processingQueue.push(task);
    }
    if (!this.isDrainingQueue) {
      this.isDrainingQueue = true;
      this.drainQueue();
    }
  }

  private drainQueue(): void {
    const next = this.processingQueue.shift();
    if (!next) {
      this.isDrainingQueue = false;
      return;
    }
    next();
    if (this.processingQueue.length > 0) {
      setTimeout(() => this.drainQueue(), 0);
    } else {
      this.isDrainingQueue = false;
    }
  }

  registerImage(meta: IllustratedAssetMetadata): Promise<LoadedImageEntry | null> {
    const existing = this.entries.get(meta.id);
    if (existing && existing.loaded) {
      return Promise.resolve(existing);
    }

    return new Promise((resolve) => {
      const image = new Image();
      image.decoding = 'async';
      const entry: LoadedImageEntry = {
        meta,
        image,
        sourceImage: image,
        frameWidth: meta.frameWidth ?? 0,
        frameHeight: meta.frameHeight ?? 0,
        renderScale: meta.renderScale ?? 1,
        frames: [],
        loaded: false,
        failed: false,
      };
      this.entries.set(meta.id, entry);

      image.onload = () => {
        if (meta.spriteSheet) {
          const isPlayerOrOpening = meta.id.includes('richard') || meta.id.includes('raccoon');
          this.enqueueHeavyWork(() => {
            this.processSpriteSheet(entry, image, meta.spriteSheet!);
            entry.loaded = true;
            resolve(entry);
          }, isPlayerOrOpening);
        } else {
          // Pre-scale oversized wide environment plates (or crop caption bars) once to 1280px width
          // so drawImage is a fast 1:1 blit with zero letterboxing or caption bars
          const cropBottomRatio = Math.max(0, Math.min(0.4, meta.sourceCropBottomRatio ?? 0));
          if (
            meta.category === 'environment' &&
            typeof document !== 'undefined' &&
            (image.naturalWidth > 1280 || cropBottomRatio > 0)
          ) {
            const srcCropH = Math.max(1, Math.round(image.naturalHeight * (1 - cropBottomRatio)));
            const targetW = Math.min(1280, image.naturalWidth);
            const targetH = Math.max(1, Math.round(srcCropH * (targetW / image.naturalWidth)));
            const plateCanvas = document.createElement('canvas');
            plateCanvas.width = targetW;
            plateCanvas.height = targetH;
            const plateCtx = plateCanvas.getContext('2d');
            if (plateCtx) {
              plateCtx.imageSmoothingEnabled = true;
              plateCtx.imageSmoothingQuality = 'medium';
              plateCtx.drawImage(
                image,
                0,
                0,
                image.naturalWidth,
                srcCropH,
                0,
                0,
                targetW,
                targetH
              );
              entry.image = plateCanvas;
              entry.frameWidth = targetW;
              entry.frameHeight = targetH;
              entry.frames = [{ x: 0, y: 0, width: targetW, height: targetH }];
              entry.loaded = true;
              resolve(entry);
              return;
            }
          }

          entry.frameWidth = meta.frameWidth ?? image.naturalWidth;
          entry.frameHeight = meta.frameHeight ?? image.naturalHeight;
          entry.frames = [
            { x: 0, y: 0, width: entry.frameWidth, height: entry.frameHeight },
          ];
          entry.loaded = true;
          resolve(entry);
        }
      };
      image.onerror = () => {
        entry.failed = true;
        resolve(null);
      };
      image.src = meta.src;
    });
  }

  registerBatch(items: IllustratedAssetMetadata[]): Promise<(LoadedImageEntry | null)[]> {
    return Promise.all(items.map((item) => this.registerImage(item)));
  }

  getImage(id: string | null | undefined): LoadedImageEntry | null {
    if (!id) return null;
    const entry = this.entries.get(id);
    if (!entry || !entry.loaded || entry.failed) return null;
    return entry;
  }

  hasAsset(id: string): boolean {
    const entry = this.entries.get(id);
    return Boolean(entry && entry.loaded && !entry.failed);
  }

  listRegisteredIds(): string[] {
    return Array.from(this.entries.keys());
  }

  /**
   * Divides a sprite sheet into `frameCount` equally sized horizontal frames,
   * optionally keying out exterior white matte via border flood-fill and
   * aligning every frame to a consistent ground anchor without redrawing art.
   */
  private processSpriteSheet(
    entry: LoadedImageEntry,
    sourceImg: HTMLImageElement,
    config: SpriteSheetProcessingConfig
  ): void {
    const count = Math.max(1, Math.floor(config.frameCount));
    const srcW = sourceImg.naturalWidth;
    const srcH = sourceImg.naturalHeight;

    if (typeof document === 'undefined' || srcW === 0 || srcH === 0) {
      const fw = srcW / count;
      entry.frameWidth = fw;
      entry.frameHeight = srcH;
      entry.frames = Array.from({ length: count }, (_, i) => ({
        x: i * fw,
        y: 0,
        width: fw,
        height: srcH,
      }));
      return;
    }

    const axis =
      config.stripAxis && config.stripAxis !== 'auto'
        ? config.stripAxis
        : srcW >= srcH
          ? 'horizontal'
          : 'vertical';

    // Pre-downsample oversized sheets (e.g. 1376x768 drawn at ~0.37x) before pixel flood-fill
    // for 4x faster mobile processing & 4x lower memory with zero visible quality loss
    const rawRenderScale = entry.meta.renderScale ?? 1;
    const preScale =
      (rawRenderScale > 0 && rawRenderScale <= 0.55 && Math.max(srcW, srcH) > 900) ||
      Math.max(srcW, srcH) > 2000
        ? 0.5
        : 1;
    const workW = Math.max(1, Math.round(srcW * preScale));
    const workH = Math.max(1, Math.round(srcH * preScale));
    if (preScale !== 1) {
      entry.renderScale = rawRenderScale / preScale;
    }

    // Copy artwork onto an offscreen work canvas
    const workCanvas = document.createElement('canvas');
    workCanvas.width = workW;
    workCanvas.height = workH;
    const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!workCtx) return;

    // Avoid bilinearly blurring exterior matte into dark ink outlines before matte removal
    const removesMatte = Boolean(
      config.removeExteriorWhiteBackground ||
        config.removeExteriorBorderColor ||
        config.checkerboardKey ||
        config.navyGridPoses
    );
    workCtx.imageSmoothingEnabled = preScale !== 1 && !removesMatte;
    workCtx.imageSmoothingQuality = 'medium';
    workCtx.drawImage(sourceImg, 0, 0, workW, workH);

    // Specialized path 1: multi-frame median-background extraction for static-backdrop grid sheets (e.g. stage dancers)
    if (config.medianBgExtraction && config.gridCols && config.gridRows) {
      this.processMedianBgGridSheet(entry, workCanvas, workCtx, workW, workH, count, config);
      workCanvas.width = 1;
      workCanvas.height = 1;
      return;
    }

    // Specialized path 2: per-cell baked neutral-grey checkerboard matte removal (e.g. smoking tables, money crowd)
    if (config.checkerboardKey) {
      this.processCheckerboardGridSheet(entry, workCanvas, workCtx, workW, workH, count, config);
      workCanvas.width = 1;
      workCanvas.height = 1;
      return;
    }

    // Specialized path 3: explicit pose-box extraction from dark navy-blue grid reference sheets (e.g. playable Evelyn)
    if (config.navyGridPoses && config.navyGridPoses.regions.length > 0) {
      this.processNavyGridPosesSheet(entry, workCanvas, workCtx, workW, workH, config);
      workCanvas.width = 1;
      workCanvas.height = 1;
      return;
    }

    const imgData = workCtx.getImageData(0, 0, workW, workH);

    if (config.removeExteriorBorderColor) {
      this.removeExteriorMatteByCornerColor(imgData, Boolean(config.preserveInteriorHighlights));
      workCtx.putImageData(imgData, 0, 0);
    } else if (config.removeExteriorWhiteBackground) {
      this.removeExteriorWhiteMatte(
        imgData,
        Boolean(config.stripGrayGroundShadow),
        Boolean(config.preserveInteriorHighlights)
      );
      workCtx.putImageData(imgData, 0, 0);
    }

    if (config.frameDetection === 'islands_2d') {
      const baseMinPixels = config.rowBandCount && config.rowBandCount >= 2 ? 550 : 1500;
      const minIslandPixels = Math.max(120, Math.round(baseMinPixels * preScale * preScale));
      if (this.process2DIslandSheet(entry, imgData, workW, workH, count, config, minIslandPixels)) {
        workCanvas.width = 1;
        workCanvas.height = 1;
        return;
      }
    }

    // Locate frame slices along the strip axis or explicit 2D grid
    const rawSlices =
      config.frameDetection === 'grid' && config.gridCols && config.gridRows
        ? this.computeGridSlices(workW, workH, config.gridCols, config.gridRows, count)
        : config.frameDetection === 'content_gaps'
          ? this.detectContentGapSlices(imgData, workW, workH, count, axis)
          : this.computeFrameSlices(imgData, workW, workH, count, axis);

    // Measure opaque ink bounds and optional foot-stance horizontal anchor per frame
    const boundsList = rawSlices.map((slice) =>
      this.measureOpaqueBounds(imgData, workW, slice)
    );

    const anchorMode = config.horizontalAnchor ?? 'slice_center';
    const anchorXList = rawSlices.map((slice, idx) => {
      const b = boundsList[idx];
      if (!b) return slice.x + slice.width * 0.5;
      if (anchorMode === 'feet_center') {
        return this.measureFeetCenterX(imgData, workW, b);
      }
      if (anchorMode === 'bounds_center') {
        return (b.minX + b.maxX) * 0.5;
      }
      return slice.x + slice.width * 0.5;
    });

    const maxHalfSpanX = Math.max(
      ...boundsList.map((b, idx) => {
        const slice = rawSlices[idx];
        if (!b) return slice.width * 0.5;
        const anchorX = anchorXList[idx];
        return Math.max(anchorX - b.minX, b.maxX - anchorX + 1);
      })
    );
    const maxContentH = Math.max(
      ...boundsList.map((b, idx) => (b ? b.maxY - b.minY + 1 : rawSlices[idx].height))
    );

    const padX = 10;
    const padTop = 8;
    const padBottom = 2;
    const cellW = Math.ceil((maxHalfSpanX + padX) * 2);
    const cellH = Math.ceil(maxContentH + padTop + padBottom);

    // Compose the normalized equally sized horizontal frames side-by-side
    const outCanvas = document.createElement('canvas');
    outCanvas.width = cellW * count;
    outCanvas.height = cellH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return;

    outCtx.imageSmoothingEnabled = false;

    const outputFrames: Rect[] = [];
    for (let i = 0; i < count; i++) {
      const slice = rawSlices[i];
      const b = boundsList[i];
      const cellOriginX = i * cellW;

      if (config.normalizeGroundAnchor && b) {
        const contentW = b.maxX - b.minX + 1;
        const contentH = b.maxY - b.minY + 1;
        const anchorX = anchorXList[i];
        // Lock chosen horizontal anchor to cell center and lowest foot pixel to ground baseline
        const destX = Math.round(cellOriginX + cellW * 0.5 + (b.minX - anchorX));
        const destY = Math.round(cellH - padBottom - contentH);
        outCtx.drawImage(
          workCanvas,
          b.minX,
          b.minY,
          contentW,
          contentH,
          destX,
          destY,
          contentW,
          contentH
        );
      } else {
        const destX = Math.round(cellOriginX + (cellW - slice.width) * 0.5);
        const destY = Math.round(cellH - slice.height);
        outCtx.drawImage(
          workCanvas,
          slice.x,
          slice.y,
          slice.width,
          slice.height,
          destX,
          destY,
          slice.width,
          slice.height
        );
      }

      outputFrames.push({
        x: cellOriginX,
        y: 0,
        width: cellW,
        height: cellH,
      });
    }

    workCanvas.width = 1;
    workCanvas.height = 1;

    entry.image = outCanvas;
    entry.frameWidth = cellW;
    entry.frameHeight = cellH;
    entry.frames = outputFrames;
    this.bakeDownscaledStrip(entry);
  }

  /**
   * Bakes large high-res sprite sheets down close to their rendered size once at load
   * time so mobile GPUs sample compact 1:1 textures instead of multi-megabyte canvases.
   */
  private bakeDownscaledStrip(entry: LoadedImageEntry): void {
    if (
      typeof document === 'undefined' ||
      !(entry.image instanceof HTMLCanvasElement) ||
      entry.renderScale <= 0 ||
      entry.renderScale >= 0.85 ||
      entry.frames.length === 0
    ) {
      return;
    }

    const srcCanvas = entry.image;
    const bakeScale = Math.min(1, entry.renderScale * 1.15);
    const newCellW = Math.max(8, Math.round(entry.frameWidth * bakeScale));
    const newCellH = Math.max(8, Math.round(entry.frameHeight * bakeScale));
    const count = entry.frames.length;

    const scaledCanvas = document.createElement('canvas');
    scaledCanvas.width = newCellW * count;
    scaledCanvas.height = newCellH;
    const scaledCtx = scaledCanvas.getContext('2d');
    if (!scaledCtx) return;

    scaledCtx.imageSmoothingEnabled = true;
    scaledCtx.imageSmoothingQuality = 'medium';

    const newFrames: Rect[] = [];
    for (let i = 0; i < count; i++) {
      const f = entry.frames[i];
      const destX = i * newCellW;
      scaledCtx.drawImage(
        srcCanvas,
        f.x,
        f.y,
        f.width,
        f.height,
        destX,
        0,
        newCellW,
        newCellH
      );
      newFrames.push({ x: destX, y: 0, width: newCellW, height: newCellH });
    }

    // Release the large temporary canvas backing store immediately
    srcCanvas.width = 1;
    srcCanvas.height = 1;

    entry.image = scaledCanvas;
    entry.frameWidth = newCellW;
    entry.frameHeight = newCellH;
    entry.frames = newFrames;
    entry.renderScale = entry.renderScale / bakeScale;
  }

  /**
   * Edge-connected BFS flood-fill removing ONLY contiguous exterior white pixels
   * while preserving every interior highlight (such as pale skin and coat sheen).
   */
  private removeExteriorWhiteMatte(
    imgData: ImageData,
    stripGrayGroundShadow = false,
    preserveInteriorHighlights = false
  ): void {
    const { width, height, data } = imgData;
    const total = width * height;
    const visited = new Uint8Array(total);
    const removed = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isExteriorWhite = (idx: number): boolean => {
      const p = idx << 2;
      if (data[p + 3] < 24) return true;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      if (r >= 214 && g >= 214 && b >= 214 && maxC - minC <= 30) {
        return true;
      }
      if (stripGrayGroundShadow) {
        const y = (idx - (idx % width)) / width;
        if (y >= height * 0.84) {
          const lum = (r + g + b) / 3;
          if (lum >= 122 && maxC - minC <= 18) {
            return true;
          }
        }
      }
      return false;
    };

    const clearPixel = (idx: number) => {
      removed[idx] = 1;
      const p = idx << 2;
      data[p] = 0;
      data[p + 1] = 0;
      data[p + 2] = 0;
      data[p + 3] = 0;
    };

    const enqueue = (x: number, y: number) => {
      const idx = y * width + x;
      if (visited[idx]) return;
      visited[idx] = 1;
      if (isExteriorWhite(idx)) {
        queue[tail++] = idx;
      }
    };

    // Seed flood-fill from all four outer borders
    for (let x = 0; x < width; x++) {
      enqueue(x, 0);
      enqueue(x, height - 1);
    }
    for (let y = 1; y < height - 1; y++) {
      enqueue(0, y);
      enqueue(width - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      clearPixel(idx);

      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0) enqueue(x - 1, y);
      if (x + 1 < width) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y + 1 < height) enqueue(x, y + 1);
    }

    // Also zero RGB on any pre-existing transparent PNG pixels so GPU bilinear filtering
    // never bleeds white RGB from alpha=0 texels onto sprite silhouettes.
    for (let i = 0; i < total; i++) {
      const p = i << 2;
      if (data[p + 3] < 24) {
        clearPixel(i);
      }
    }

    // Detect enclosed interior pure-white background pockets (e.g. gaps trapped
    // between legs, arms, or coat edges) without touching soft interior shading/highlights.
    const seenInterior = new Uint8Array(total);
    const componentPixels: number[] = [];

    for (let i = 0; i < total; i++) {
      if (removed[i] || seenInterior[i] || !isExteriorWhite(i)) continue;

      componentPixels.length = 0;
      let pureWhiteCount = 0;
      let compHead = 0;
      let compTail = 0;

      seenInterior[i] = 1;
      queue[compTail++] = i;

      while (compHead < compTail) {
        const cur = queue[compHead++];
        componentPixels.push(cur);

        const p = cur << 2;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        if (minC >= 244 && maxC - minC <= 14) {
          pureWhiteCount += 1;
        }

        const x = cur % width;
        const y = (cur - x) / width;

        if (x > 0) {
          const ni = cur - 1;
          if (!removed[ni] && !seenInterior[ni] && isExteriorWhite(ni)) {
            seenInterior[ni] = 1;
            queue[compTail++] = ni;
          }
        }
        if (x + 1 < width) {
          const ni = cur + 1;
          if (!removed[ni] && !seenInterior[ni] && isExteriorWhite(ni)) {
            seenInterior[ni] = 1;
            queue[compTail++] = ni;
          }
        }
        if (y > 0) {
          const ni = cur - width;
          if (!removed[ni] && !seenInterior[ni] && isExteriorWhite(ni)) {
            seenInterior[ni] = 1;
            queue[compTail++] = ni;
          }
        }
        if (y + 1 < height) {
          const ni = cur + width;
          if (!removed[ni] && !seenInterior[ni] && isExteriorWhite(ni)) {
            seenInterior[ni] = 1;
            queue[compTail++] = ni;
          }
        }
      }

      let shouldClearPocket = pureWhiteCount >= (preserveInteriorHighlights ? 24 : 5);
      if (shouldClearPocket && preserveInteriorHighlights) {
        // Only clear enclosed pockets bordered predominantly by dark ink/clothing
        // so pale comic face/skin highlights and cigarettes stay 100% solid.
        let borderTotal = 0;
        let darkBorderCount = 0;
        for (let k = 0; k < componentPixels.length; k++) {
          const cur = componentPixels[k];
          const x = cur % width;
          const y = (cur - x) / width;
          const neighbors = [
            x > 0 ? cur - 1 : -1,
            x + 1 < width ? cur + 1 : -1,
            y > 0 ? cur - width : -1,
            y + 1 < height ? cur + width : -1,
          ];
          for (let n = 0; n < 4; n++) {
            const ni = neighbors[n];
            if (ni < 0 || removed[ni] || seenInterior[ni]) continue;
            const np = ni << 2;
            if (data[np + 3] < 24) continue;
            borderTotal += 1;
            const nLum = (data[np] + data[np + 1] + data[np + 2]) / 3;
            if (nLum < 92) darkBorderCount += 1;
          }
        }
        shouldClearPocket = borderTotal > 0 && darkBorderCount / borderTotal >= 0.7;
      }

      if (shouldClearPocket) {
        for (let k = 0; k < componentPixels.length; k++) {
          clearPixel(componentPixels[k]);
        }
      }
    }

    // Three-pass 8-connected white-halo erosion + color decontamination:
    // Removes bright anti-aliased / JPEG-ring fringe pixels touching transparency and
    // replaces remaining white-contaminated boundary RGB with adjacent interior ink RGB.
    const toErase: number[] = [];
    const maxPasses = preserveInteriorHighlights ? 2 : 3;
    for (let pass = 0; pass < maxPasses; pass++) {
      toErase.length = 0;
      const eraseLumCutoff = preserveInteriorHighlights
        ? pass === 0
          ? 216
          : 228
        : pass === 0
          ? 148
          : pass === 1
            ? 162
            : 178;
      const decontamLumCutoff = preserveInteriorHighlights
        ? pass === 0
          ? 176
          : 194
        : pass === 0
          ? 84
          : pass === 1
            ? 102
            : 122;

      for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        for (let x = 1; x < width - 1; x++) {
          const idx = row + x;
          if (removed[idx]) continue;

          const touchesBg =
            removed[idx - 1] ||
            removed[idx + 1] ||
            removed[idx - width] ||
            removed[idx + width] ||
            removed[idx - width - 1] ||
            removed[idx - width + 1] ||
            removed[idx + width - 1] ||
            removed[idx + width + 1];
          if (!touchesBg) continue;

          const p = idx << 2;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const a = data[p + 3];
          const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
          const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
          const chroma = maxC - minC;
          const lum = (r + g + b) / 3;

          // Strip bright neutral white/gray halo or faint semi-transparent bright fringe
          if ((chroma <= 46 && lum >= eraseLumCutoff) || (a < 220 && lum >= 115)) {
            toErase.push(idx);
            continue;
          }

          // Decontaminate remaining boundary pixels blended with white matte by pulling RGB
          // toward the darkest opaque interior neighbor (typically the dark comic ink outline).
          if ((chroma <= 52 && lum >= decontamLumCutoff) || a < 248) {
            let bestLum = 999;
            let bestR = r;
            let bestG = g;
            let bestB = b;

            for (let oy = -1; oy <= 1; oy++) {
              const nrow = (y + oy) * width;
              for (let ox = -1; ox <= 1; ox++) {
                if (ox === 0 && oy === 0) continue;
                const nIdx = nrow + (x + ox);
                if (removed[nIdx]) continue;
                const np = nIdx << 2;
                if (data[np + 3] < 230) continue;
                const nLum = (data[np] + data[np + 1] + data[np + 2]) / 3;
                if (nLum < bestLum) {
                  bestLum = nLum;
                  bestR = data[np];
                  bestG = data[np + 1];
                  bestB = data[np + 2];
                }
              }
            }

            if (bestLum < lum - 18) {
              data[p] = bestR;
              data[p + 1] = bestG;
              data[p + 2] = bestB;
              if (lum > 135) {
                const factor = Math.max(0.25, Math.min(1, (220 - lum) / 95));
                data[p + 3] = Math.round(a * factor);
              }
            }
          }
        }
      }

      for (let k = 0; k < toErase.length; k++) {
        clearPixel(toErase[k]);
      }
    }
  }

  /**
   * Removes contiguous exterior matte matching the sampled corner background color
   * (e.g. warm gray studio backdrops), clears enclosed background pockets, and runs
   * 3-pass 8-connected edge decontamination so dark comic ink sits cleanly on night scenes.
   */
  private removeExteriorMatteByCornerColor(
    imgData: ImageData,
    preserveInteriorHighlights = false
  ): void {
    const { width, height, data } = imgData;
    const total = width * height;
    const visited = new Uint8Array(total);
    const removed = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    // Sample average RGB across the 4 outer corners
    const cornerOffsets = [
      0,
      (width - 1) << 2,
      ((height - 1) * width) << 2,
      ((height - 1) * width + (width - 1)) << 2,
    ];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (let i = 0; i < cornerOffsets.length; i++) {
      const p = cornerOffsets[i];
      bgR += data[p];
      bgG += data[p + 1];
      bgB += data[p + 2];
    }
    bgR /= cornerOffsets.length;
    bgG /= cornerOffsets.length;
    bgB /= cornerOffsets.length;
    const bgLum = (bgR + bgG + bgB) / 3;
    const isDarkMatte = bgLum < 140;
    const exteriorTol = isDarkMatte ? 16 : preserveInteriorHighlights ? 18 : 24;
    const interiorTol = isDarkMatte ? 8 : preserveInteriorHighlights ? 11 : 18;
    const interiorCoreTol = isDarkMatte ? 5 : preserveInteriorHighlights ? 7 : 10;
    const interiorMinCore = isDarkMatte ? 42 : preserveInteriorHighlights ? 48 : 14;

    const isExteriorMatte = (idx: number, tol = exteriorTol): boolean => {
      const p = idx << 2;
      if (data[p + 3] < 24) return true;
      const dr = Math.abs(data[p] - bgR);
      if (dr > tol) return false;
      const dg = Math.abs(data[p + 1] - bgG);
      if (dg > tol) return false;
      const db = Math.abs(data[p + 2] - bgB);
      return db <= tol;
    };

    const clearPixel = (idx: number) => {
      removed[idx] = 1;
      const p = idx << 2;
      data[p] = 0;
      data[p + 1] = 0;
      data[p + 2] = 0;
      data[p + 3] = 0;
    };

    const enqueue = (x: number, y: number) => {
      const idx = y * width + x;
      if (visited[idx]) return;
      visited[idx] = 1;
      if (isExteriorMatte(idx, exteriorTol)) {
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < width; x++) {
      enqueue(x, 0);
      enqueue(x, height - 1);
    }
    for (let y = 1; y < height - 1; y++) {
      enqueue(0, y);
      enqueue(width - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      clearPixel(idx);

      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0) enqueue(x - 1, y);
      if (x + 1 < width) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y + 1 < height) enqueue(x, y + 1);
    }

    // Clear enclosed interior pockets that closely match the studio background matte
    // (e.g. triangle trapped between legs/coat or bent arm and torso).
    const seenInterior = new Uint8Array(total);
    const componentPixels: number[] = [];

    for (let i = 0; i < total; i++) {
      if (removed[i] || seenInterior[i] || !isExteriorMatte(i, interiorTol)) continue;

      componentPixels.length = 0;
      let coreMatchCount = 0;
      let compHead = 0;
      let compTail = 0;

      seenInterior[i] = 1;
      queue[compTail++] = i;

      while (compHead < compTail) {
        const cur = queue[compHead++];
        componentPixels.push(cur);

        if (isExteriorMatte(cur, interiorCoreTol)) {
          coreMatchCount += 1;
        }

        const x = cur % width;
        const y = (cur - x) / width;

        if (x > 0) {
          const ni = cur - 1;
          if (!removed[ni] && !seenInterior[ni] && isExteriorMatte(ni, interiorTol)) {
            seenInterior[ni] = 1;
            queue[compTail++] = ni;
          }
        }
        if (x + 1 < width) {
          const ni = cur + 1;
          if (!removed[ni] && !seenInterior[ni] && isExteriorMatte(ni, interiorTol)) {
            seenInterior[ni] = 1;
            queue[compTail++] = ni;
          }
        }
        if (y > 0) {
          const ni = cur - width;
          if (!removed[ni] && !seenInterior[ni] && isExteriorMatte(ni, interiorTol)) {
            seenInterior[ni] = 1;
            queue[compTail++] = ni;
          }
        }
        if (y + 1 < height) {
          const ni = cur + width;
          if (!removed[ni] && !seenInterior[ni] && isExteriorMatte(ni, interiorTol)) {
            seenInterior[ni] = 1;
            queue[compTail++] = ni;
          }
        }
      }

      let shouldClearPocket = coreMatchCount >= interiorMinCore;
      if (shouldClearPocket && preserveInteriorHighlights) {
        // Protect monochrome face/cheek/hand highlights: only punch out enclosed studio-gray
        // pockets that are surrounded predominantly by dark ink/coat/pants (lum < 88).
        let borderTotal = 0;
        let darkBorderCount = 0;
        for (let k = 0; k < componentPixels.length; k++) {
          const cur = componentPixels[k];
          const x = cur % width;
          const y = (cur - x) / width;
          const neighbors = [
            x > 0 ? cur - 1 : -1,
            x + 1 < width ? cur + 1 : -1,
            y > 0 ? cur - width : -1,
            y + 1 < height ? cur + width : -1,
          ];
          for (let n = 0; n < 4; n++) {
            const ni = neighbors[n];
            if (ni < 0 || removed[ni] || seenInterior[ni]) continue;
            const np = ni << 2;
            if (data[np + 3] < 24) continue;
            borderTotal += 1;
            const nLum = (data[np] + data[np + 1] + data[np + 2]) / 3;
            if (nLum < 88) darkBorderCount += 1;
          }
        }
        shouldClearPocket = borderTotal > 0 && darkBorderCount / borderTotal >= 0.72;
      }

      if (shouldClearPocket) {
        for (let k = 0; k < componentPixels.length; k++) {
          clearPixel(componentPixels[k]);
        }
      }
    }

    // Matte-halo erosion & dark-ink RGB decontamination
    const toErase: number[] = [];
    const maxPasses = preserveInteriorHighlights ? 2 : 3;
    for (let pass = 0; pass < maxPasses; pass++) {
      toErase.length = 0;
      const matteDistErase = isDarkMatte
        ? pass === 0
          ? 20
          : pass === 1
            ? 14
            : 10
        : preserveInteriorHighlights
          ? pass === 0
            ? 18
            : 11
          : pass === 0
            ? 52
            : pass === 1
              ? 38
              : 26;
      const decontamLumCutoff = isDarkMatte
        ? 46
        : preserveInteriorHighlights
          ? bgLum - 28
          : pass === 0
            ? bgLum - 108
            : pass === 1
              ? bgLum - 88
              : bgLum - 68;
      const maxEraseChroma = preserveInteriorHighlights ? 18 : 26;
      const maxDecontamChroma = preserveInteriorHighlights ? 24 : 42;

      for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        for (let x = 1; x < width - 1; x++) {
          const idx = row + x;
          if (removed[idx]) continue;

          const touchesBg =
            removed[idx - 1] ||
            removed[idx + 1] ||
            removed[idx - width] ||
            removed[idx + width] ||
            removed[idx - width - 1] ||
            removed[idx - width + 1] ||
            removed[idx + width - 1] ||
            removed[idx + width + 1];
          if (!touchesBg) continue;

          const p = idx << 2;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const a = data[p + 3];
          const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
          const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
          const chroma = maxC - minC;
          const lum = (r + g + b) / 3;
          const distToBg = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));

          // Never erode dark comic ink outlines or pale interior skin highlights
          if (distToBg <= matteDistErase && chroma <= maxEraseChroma && (!isDarkMatte || lum >= 46)) {
            toErase.push(idx);
            continue;
          }

          if (chroma <= maxDecontamChroma && lum >= decontamLumCutoff && (!isDarkMatte || distToBg <= 34)) {
            let bestLum = 999;
            let bestR = r;
            let bestG = g;
            let bestB = b;

            for (let oy = -1; oy <= 1; oy++) {
              const nrow = (y + oy) * width;
              for (let ox = -1; ox <= 1; ox++) {
                if (ox === 0 && oy === 0) continue;
                const nIdx = nrow + (x + ox);
                if (removed[nIdx]) continue;
                const np = nIdx << 2;
                if (data[np + 3] < 230) continue;
                const nLum = (data[np] + data[np + 1] + data[np + 2]) / 3;
                if (nLum < bestLum) {
                  bestLum = nLum;
                  bestR = data[np];
                  bestG = data[np + 1];
                  bestB = data[np + 2];
                }
              }
            }

            if (bestLum < lum - 16) {
              data[p] = bestR;
              data[p + 1] = bestG;
              data[p + 2] = bestB;
              if (!isDarkMatte && lum > bgLum - 70) {
                const factor = Math.max(0.28, Math.min(1, (bgLum - lum) / 72));
                data[p + 3] = Math.round(a * factor);
              }
            }
          }
        }
      }

      for (let k = 0; k < toErase.length; k++) {
        clearPixel(toErase[k]);
      }
    }
  }

  private computeGridSlices(
    width: number,
    height: number,
    cols: number,
    rows: number,
    count: number
  ): Rect[] {
    const slices: Rect[] = [];
    for (let r = 0; r < rows; r++) {
      const y0 = Math.round((r * height) / rows);
      const y1 = Math.round(((r + 1) * height) / rows);
      for (let c = 0; c < cols; c++) {
        if (slices.length >= count) break;
        const x0 = Math.round((c * width) / cols);
        const x1 = Math.round(((c + 1) * width) / cols);
        slices.push({
          x: x0,
          y: y0,
          width: Math.max(1, x1 - x0),
          height: Math.max(1, y1 - y0),
        });
      }
    }
    return slices;
  }

  private computeFrameSlices(
    imgData: ImageData,
    width: number,
    height: number,
    count: number,
    axis: 'horizontal' | 'vertical'
  ): Rect[] {
    const totalLen = axis === 'horizontal' ? width : height;
    const boundaries: number[] = [0];

    for (let i = 1; i < count; i++) {
      const nominal = Math.round((totalLen * i) / count);
      let best = nominal;
      let bestInkCount = this.countLineOpaquePixels(imgData, width, height, axis, nominal);

      if (bestInkCount > 0) {
        const searchRadius = Math.min(8, Math.floor(totalLen / (count * 6)));
        for (let delta = 1; delta <= searchRadius; delta++) {
          for (const candidate of [nominal + delta, nominal - delta]) {
            if (candidate <= boundaries[i - 1] + 4 || candidate >= totalLen - 4) continue;
            const ink = this.countLineOpaquePixels(imgData, width, height, axis, candidate);
            if (ink < bestInkCount) {
              bestInkCount = ink;
              best = candidate;
              if (ink === 0) break;
            }
          }
          if (bestInkCount === 0) break;
        }
      }

      boundaries.push(best);
    }
    boundaries.push(totalLen);

    const slices: Rect[] = [];
    for (let i = 0; i < count; i++) {
      const start = boundaries[i];
      const len = Math.max(1, boundaries[i + 1] - start);
      if (axis === 'horizontal') {
        slices.push({ x: start, y: 0, width: len, height });
      } else {
        slices.push({ x: 0, y: start, width, height: len });
      }
    }
    return slices;
  }

  private countLineOpaquePixels(
    imgData: ImageData,
    width: number,
    height: number,
    axis: 'horizontal' | 'vertical',
    pos: number
  ): number {
    const { data } = imgData;
    let count = 0;
    if (axis === 'horizontal') {
      for (let y = 0; y < height; y++) {
        if (data[(y * width + pos) * 4 + 3] > 24) count += 1;
      }
    } else {
      const rowOffset = pos * width;
      for (let x = 0; x < width; x++) {
        if (data[(rowOffset + x) * 4 + 3] > 24) count += 1;
      }
    }
    return count;
  }

  private measureOpaqueBounds(
    imgData: ImageData,
    fullWidth: number,
    slice: Rect
  ): { minX: number; maxX: number; minY: number; maxY: number } | null {
    const { data } = imgData;
    let minX = slice.x + slice.width;
    let maxX = slice.x - 1;
    let minY = slice.y + slice.height;
    let maxY = slice.y - 1;

    const endX = slice.x + slice.width;
    const endY = slice.y + slice.height;

    for (let y = slice.y; y < endY; y++) {
      const rowOffset = y * fullWidth;
      for (let x = slice.x; x < endX; x++) {
        const alpha = data[(rowOffset + x) * 4 + 3];
        if (alpha > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) return null;
    return { minX, maxX, minY, maxY };
  }

  /**
   * Detects separated sprite poses along the strip axis by scanning for completely
   * empty separator lines. Falls back to uniform division if the detected island
   * count does not match `expectedCount`.
   */
  private detectContentGapSlices(
    imgData: ImageData,
    width: number,
    height: number,
    expectedCount: number,
    axis: 'horizontal' | 'vertical'
  ): Rect[] {
    const totalLen = axis === 'horizontal' ? width : height;
    const islands: Array<[number, number]> = [];
    let inInk = false;
    let start = 0;

    for (let pos = 0; pos < totalLen; pos++) {
      const ink = this.countLineOpaquePixels(imgData, width, height, axis, pos) > 0;
      if (ink && !inInk) {
        start = pos;
        inInk = true;
      } else if (!ink && inInk) {
        islands.push([start, pos - 1]);
        inInk = false;
      }
    }
    if (inInk) {
      islands.push([start, totalLen - 1]);
    }

    // Merge tiny stray speckles if more islands than expected
    const filtered = islands.filter(([a, b]) => b - a + 1 >= 8);
    if (filtered.length !== expectedCount) {
      return this.computeFrameSlices(imgData, width, height, expectedCount, axis);
    }

    const slices: Rect[] = [];
    for (let i = 0; i < filtered.length; i++) {
      const leftBound =
        i === 0 ? 0 : Math.floor((filtered[i - 1][1] + filtered[i][0]) * 0.5);
      const rightBound =
        i === filtered.length - 1
          ? totalLen
          : Math.floor((filtered[i][1] + filtered[i + 1][0]) * 0.5);
      const len = Math.max(1, rightBound - leftBound);
      if (axis === 'horizontal') {
        slices.push({ x: leftBound, y: 0, width: len, height });
      } else {
        slices.push({ x: 0, y: leftBound, width, height: len });
      }
    }
    return slices;
  }

  /**
   * Computes the horizontal midpoint of the bottom foot-contact band (lowest 12% of
   * the pose's height) so attacks extend forward from a planted stance.
   */
  private measureFeetCenterX(
    imgData: ImageData,
    fullWidth: number,
    bounds: { minX: number; maxX: number; minY: number; maxY: number }
  ): number {
    const { data } = imgData;
    const contentH = bounds.maxY - bounds.minY + 1;
    const footTopY = Math.max(bounds.minY, bounds.maxY - Math.max(6, Math.round(contentH * 0.12)));

    let footMinX = bounds.maxX;
    let footMaxX = bounds.minX;
    let found = false;

    for (let y = footTopY; y <= bounds.maxY; y++) {
      const rowOffset = y * fullWidth;
      for (let x = bounds.minX; x <= bounds.maxX; x++) {
        if (data[(rowOffset + x) * 4 + 3] > 24) {
          if (x < footMinX) footMinX = x;
          if (x > footMaxX) footMaxX = x;
          found = true;
        }
      }
    }

    if (!found) {
      return (bounds.minX + bounds.maxX) * 0.5;
    }
    return (footMinX + footMaxX) * 0.5;
  }

  /**
   * Extracts `expectedCount` 2D connected opaque sprite islands using exact
   * per-pixel component masking so overhanging arms/legs and vertically stacked
   * poses (e.g. mid-air fall above ground death pose) never bleed into adjacent frames.
   */
  private process2DIslandSheet(
    entry: LoadedImageEntry,
    imgData: ImageData,
    width: number,
    height: number,
    expectedCount: number,
    config: SpriteSheetProcessingConfig,
    minIslandPixels = 1500
  ): boolean {
    const { data } = imgData;
    const total = width * height;
    const labels = new Int32Array(total);
    const queue = new Int32Array(total);

    interface IslandInfo {
      id: number;
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      pixelCount: number;
    }

    const islands: IslandInfo[] = [];
    let currentId = 0;

    for (let i = 0; i < total; i++) {
      if (labels[i] !== 0 || data[i * 4 + 3] <= 24) continue;

      currentId += 1;
      let head = 0;
      let tail = 0;
      labels[i] = currentId;
      queue[tail++] = i;

      let minX = width;
      let maxX = 0;
      let minY = height;
      let maxY = 0;
      let pixelCount = 0;

      while (head < tail) {
        const cur = queue[head++];
        pixelCount += 1;
        const x = cur % width;
        const y = (cur - x) / width;

        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        if (x > 0) {
          const ni = cur - 1;
          if (labels[ni] === 0 && data[ni * 4 + 3] > 24) {
            labels[ni] = currentId;
            queue[tail++] = ni;
          }
        }
        if (x + 1 < width) {
          const ni = cur + 1;
          if (labels[ni] === 0 && data[ni * 4 + 3] > 24) {
            labels[ni] = currentId;
            queue[tail++] = ni;
          }
        }
        if (y > 0) {
          const ni = cur - width;
          if (labels[ni] === 0 && data[ni * 4 + 3] > 24) {
            labels[ni] = currentId;
            queue[tail++] = ni;
          }
        }
        if (y + 1 < height) {
          const ni = cur + width;
          if (labels[ni] === 0 && data[ni * 4 + 3] > 24) {
            labels[ni] = currentId;
            queue[tail++] = ni;
          }
        }
      }

      if (pixelCount >= minIslandPixels) {
        islands.push({ id: currentId, minX, maxX, minY, maxY, pixelCount });
      }
    }

    if (islands.length < expectedCount) {
      return false;
    }

    // Keep the `expectedCount` largest sprite poses and sort in requested reading order
    islands.sort((a, b) => b.pixelCount - a.pixelCount);
    const chosen = islands.slice(0, expectedCount);
    const sortOrder = config.islandSortOrder ?? 'column_first';

    if (sortOrder === 'row_first') {
      if (config.rowBandCount && config.rowBandCount > 1) {
        const bands = config.rowBandCount;
        chosen.sort((a, b) => {
          const rowA = Math.min(
            bands - 1,
            Math.max(0, Math.floor((((a.minY + a.maxY) * 0.5) / height) * bands))
          );
          const rowB = Math.min(
            bands - 1,
            Math.max(0, Math.floor((((b.minY + b.maxY) * 0.5) / height) * bands))
          );
          if (rowA !== rowB) return rowA - rowB;
          return a.minX - b.minX;
        });
      } else {
        chosen.sort((a, b) => {
          const overlapY = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
          const minH = Math.min(a.maxY - a.minY + 1, b.maxY - b.minY + 1);
          if (overlapY > minH * 0.25) {
            return a.minX - b.minX;
          }
          return (a.minY + a.maxY) * 0.5 - (b.minY + b.maxY) * 0.5;
        });
      }
    } else {
      chosen.sort((a, b) => {
        const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        const minW = Math.min(a.maxX - a.minX + 1, b.maxX - b.minX + 1);
        if (overlapX > minW * 0.4) {
          return a.minY - b.minY;
        }
        const centerA = (a.minX + a.maxX) * 0.5;
        const centerB = (b.minX + b.maxX) * 0.5;
        return centerA - centerB;
      });
    }

    const anchorMode = config.horizontalAnchor ?? 'bounds_center';
    const anchorXList = chosen.map((island) => {
      if (anchorMode === 'feet_center') {
        return this.measureIslandFeetCenterX(labels, width, island);
      }
      return (island.minX + island.maxX) * 0.5;
    });

    const maxHalfSpanX = Math.max(
      ...chosen.map((island, idx) =>
        Math.max(anchorXList[idx] - island.minX, island.maxX - anchorXList[idx] + 1)
      )
    );
    const maxContentH = Math.max(...chosen.map((island) => island.maxY - island.minY + 1));

    const padX = 12;
    const padTop = 10;
    const padBottom = 4;
    const cellW = Math.ceil((maxHalfSpanX + padX) * 2);
    const cellH = Math.ceil(maxContentH + padTop + padBottom);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cellW * expectedCount;
    outCanvas.height = cellH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return false;

    const outImageData = outCtx.createImageData(outCanvas.width, cellH);
    const outPixels = outImageData.data;
    const outWidth = outCanvas.width;
    const outputFrames: Rect[] = [];

    for (let i = 0; i < chosen.length; i++) {
      const island = chosen[i];
      const cellOriginX = i * cellW;
      const contentH = island.maxY - island.minY + 1;
      const anchorX = anchorXList[i];
      const destOffsetX = Math.round(cellOriginX + cellW * 0.5 - anchorX);
      const destOffsetY = Math.round(cellH - padBottom - contentH - island.minY);

      for (let y = island.minY; y <= island.maxY; y++) {
        const destY = y + destOffsetY;
        if (destY < 0 || destY >= cellH) continue;
        const srcRow = y * width;
        const dstRow = destY * outWidth;

        for (let x = island.minX; x <= island.maxX; x++) {
          const srcIdx = srcRow + x;
          if (labels[srcIdx] !== island.id) continue;
          const destX = x + destOffsetX;
          if (destX < cellOriginX || destX >= cellOriginX + cellW) continue;

          const sp = srcIdx * 4;
          const dp = (dstRow + destX) * 4;
          outPixels[dp] = data[sp];
          outPixels[dp + 1] = data[sp + 1];
          outPixels[dp + 2] = data[sp + 2];
          outPixels[dp + 3] = data[sp + 3];
        }
      }

      outputFrames.push({
        x: cellOriginX,
        y: 0,
        width: cellW,
        height: cellH,
      });
    }

    outCtx.putImageData(outImageData, 0, 0);
    entry.image = outCanvas;
    entry.frameWidth = cellW;
    entry.frameHeight = cellH;
    entry.frames = outputFrames;
    this.bakeDownscaledStrip(entry);
    return true;
  }

  private measureIslandFeetCenterX(
    labels: Int32Array,
    fullWidth: number,
    island: { id: number; minX: number; maxX: number; minY: number; maxY: number }
  ): number {
    const contentH = island.maxY - island.minY + 1;
    const footTopY = Math.max(
      island.minY,
      island.maxY - Math.max(8, Math.round(contentH * 0.12))
    );

    let footMinX = island.maxX;
    let footMaxX = island.minX;
    let found = false;

    for (let y = footTopY; y <= island.maxY; y++) {
      const rowOffset = y * fullWidth;
      for (let x = island.minX; x <= island.maxX; x++) {
        if (labels[rowOffset + x] === island.id) {
          if (x < footMinX) footMinX = x;
          if (x > footMaxX) footMaxX = x;
          found = true;
        }
      }
    }

    if (!found) {
      return (island.minX + island.maxX) * 0.5;
    }
    return (footMinX + footMaxX) * 0.5;
  }

  /**
   * Slices a grid (or single-frame) JPG sheet with a baked neutral-grey checkerboard
   * background, strips optional top cell headers (e.g. frame numbers 1..8), and keys
   * out the checkerboard via border + interior 3x3 neutral-core flood-fill.
   */
  private processCheckerboardGridSheet(
    entry: LoadedImageEntry,
    workCanvas: HTMLCanvasElement,
    _workCtx: CanvasRenderingContext2D,
    workW: number,
    workH: number,
    count: number,
    config: SpriteSheetProcessingConfig
  ): void {
    const key = config.checkerboardKey!;
    const cols = config.gridCols ?? 1;
    const rows = config.gridRows ?? 1;
    const rawCellW = Math.floor(workW / cols);
    const rawCellH = Math.floor(workH / rows);
    const cropTopPx = Math.max(0, Math.round(rawCellH * (key.cropTopRatioPerCell ?? 0)));
    const cellW = Math.max(1, rawCellW);
    const cellH = Math.max(1, rawCellH - cropTopPx);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cellW * count;
    outCanvas.height = cellH;
    const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
    if (!outCtx) return;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = cellW;
    tempCanvas.height = cellH;
    const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
    if (!tempCtx) return;

    const total = cellW * cellH;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    const outputFrames: Rect[] = [];

    const isNeutralChecker = (
      data: Uint8ClampedArray,
      idx: number,
      maxChroma: number,
      minLuma: number,
      maxLuma: number
    ): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      if (maxC - minC > maxChroma) return false;
      const luma = (r * 77 + g * 150 + b * 29) >> 8;
      return luma >= minLuma && luma <= maxLuma;
    };

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = col * rawCellW;
      const sy = row * rawCellH + cropTopPx;

      tempCtx.clearRect(0, 0, cellW, cellH);
      tempCtx.drawImage(workCanvas, sx, sy, cellW, cellH, 0, 0, cellW, cellH);
      const cellImg = tempCtx.getImageData(0, 0, cellW, cellH);
      const { data } = cellImg;

      visited.fill(0);
      let head = 0;
      let tail = 0;

      const trySeed = (x: number, y: number) => {
        const idx = y * cellW + x;
        if (visited[idx]) return;
        if (isNeutralChecker(data, idx, key.maxChroma, key.minLuma, key.maxLuma)) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      // Seed from top, left, right, and bottom borders of this cell
      for (let x = 0; x < cellW; x++) {
        trySeed(x, 0);
        trySeed(x, cellH - 1);
      }
      for (let y = 0; y < cellH; y++) {
        trySeed(0, y);
        trySeed(cellW - 1, y);
      }

      // Optionally seed interior trapped checkerboard squares (strict 3x3 neutral-grey cores)
      if (key.clearInteriorCores) {
        const coreChroma = Math.max(4, Math.min(8, key.maxChroma - 4));
        const coreMinLuma = key.minLuma + 4;
        const coreMaxLuma = key.maxLuma - 4;
        for (let y = 2; y < cellH - 2; y += 2) {
          for (let x = 2; x < cellW - 2; x += 2) {
            const center = y * cellW + x;
            if (visited[center]) continue;
            let allNeutral = true;
            for (let dy = -1; dy <= 1 && allNeutral; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (
                  !isNeutralChecker(
                    data,
                    (y + dy) * cellW + (x + dx),
                    coreChroma,
                    coreMinLuma,
                    coreMaxLuma
                  )
                ) {
                  allNeutral = false;
                  break;
                }
              }
            }
            if (allNeutral) {
              visited[center] = 1;
              queue[tail++] = center;
            }
          }
        }
      }

      // 4-connected flood-fill through neutral checkerboard matte
      while (head < tail) {
        const cur = queue[head++];
        data[cur * 4 + 3] = 0;
        const cx = cur % cellW;
        const cy = (cur - cx) / cellW;

        if (cx > 0) trySeed(cx - 1, cy);
        if (cx + 1 < cellW) trySeed(cx + 1, cy);
        if (cy > 0) trySeed(cx, cy - 1);
        if (cy + 1 < cellH) trySeed(cx, cy + 1);
      }

      // Soft 1px fringe cleanup on neutral semi-matte boundary pixels next to keyed background
      for (let y = 1; y < cellH - 1; y++) {
        for (let x = 1; x < cellW - 1; x++) {
          const idx = y * cellW + x;
          if (visited[idx]) continue;
          const touchesBg =
            visited[idx - 1] || visited[idx + 1] || visited[idx - cellW] || visited[idx + cellW];
          if (!touchesBg) continue;
          if (isNeutralChecker(data, idx, key.maxChroma + 6, key.minLuma - 6, key.maxLuma + 10)) {
            data[idx * 4 + 3] = 64;
          }
        }
      }

      tempCtx.putImageData(cellImg, 0, 0);
      outCtx.drawImage(tempCanvas, i * cellW, 0);
      outputFrames.push({
        x: i * cellW,
        y: 0,
        width: cellW,
        height: cellH,
      });
    }

    tempCanvas.width = 1;
    tempCanvas.height = 1;

    entry.image = outCanvas;
    entry.frameWidth = cellW;
    entry.frameHeight = cellH;
    entry.frames = outputFrames;
  }

  /**
   * Extracts moving stage dancers from a static-backdrop grid sheet by computing
   * per-group median RGB backgrounds, subtracting the static stage, sealing tiny
   * interior outline gaps via morphological close, and filtering stray speckles.
   */
  private processMedianBgGridSheet(
    entry: LoadedImageEntry,
    workCanvas: HTMLCanvasElement,
    _workCtx: CanvasRenderingContext2D,
    workW: number,
    workH: number,
    count: number,
    config: SpriteSheetProcessingConfig
  ): void {
    const ext = config.medianBgExtraction!;
    const cols = config.gridCols ?? 4;
    const rows = config.gridRows ?? 3;
    const rawCellW = Math.floor(workW / cols);
    const rawCellH = Math.floor(workH / rows);
    const inset = Math.max(0, Math.round(ext.insetPx ?? 4));
    const cellW = Math.max(1, rawCellW - inset * 2);
    const cellH = Math.max(1, rawCellH - inset * 2);
    const total = cellW * cellH;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = cellW;
    tempCanvas.height = cellH;
    const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
    if (!tempCtx) return;

    // Grab pixel buffers for all frames in the grid
    const frameImages: ImageData[] = [];
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = col * rawCellW + inset;
      const sy = row * rawCellH + inset;
      tempCtx.clearRect(0, 0, cellW, cellH);
      tempCtx.drawImage(workCanvas, sx, sy, cellW, cellH, 0, 0, cellW, cellH);
      frameImages.push(tempCtx.getImageData(0, 0, cellW, cellH));
    }

    const roi = ext.roi ?? { minX: 0.14, maxX: 0.86, minY: 0.05, maxY: 0.95 };
    const roiMinX = Math.max(0, Math.floor(cellW * roi.minX));
    const roiMaxX = Math.min(cellW - 1, Math.ceil(cellW * roi.maxX));
    const roiMinY = Math.max(0, Math.floor(cellH * roi.minY));
    const roiMaxY = Math.min(cellH - 1, Math.ceil(cellH * roi.maxY));
    const diffThresh = ext.diffThreshold ?? 44;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cellW * count;
    outCanvas.height = cellH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return;

    const mask = new Uint8Array(total);
    const dilated = new Uint8Array(total);
    const closed = new Uint8Array(total);
    const labels = new Int32Array(total);
    const queue = new Int32Array(total);
    const rBuf = new Uint8Array(16);
    const gBuf = new Uint8Array(16);
    const bBuf = new Uint8Array(16);

    const sortSmall = (arr: Uint8Array, len: number) => {
      for (let i = 1; i < len; i++) {
        const v = arr[i];
        let j = i - 1;
        while (j >= 0 && arr[j] > v) {
          arr[j + 1] = arr[j];
          j -= 1;
        }
        arr[j + 1] = v;
      }
    };

    for (let g = 0; g < ext.groups.length; g++) {
      const group = ext.groups[g].filter((idx) => idx >= 0 && idx < count);
      const n = group.length;
      if (n < 2) continue;

      // 1. Compute per-pixel median RGB backdrop across this frame group
      const medR = new Uint8Array(total);
      const medG = new Uint8Array(total);
      const medB = new Uint8Array(total);
      const mid = n >> 1;

      for (let y = roiMinY; y <= roiMaxY; y++) {
        const rowOff = y * cellW;
        for (let x = roiMinX; x <= roiMaxX; x++) {
          const idx = rowOff + x;
          const p = idx * 4;
          for (let k = 0; k < n; k++) {
            const fd = frameImages[group[k]].data;
            rBuf[k] = fd[p];
            gBuf[k] = fd[p + 1];
            bBuf[k] = fd[p + 2];
          }
          sortSmall(rBuf, n);
          sortSmall(gBuf, n);
          sortSmall(bBuf, n);
          medR[idx] = rBuf[mid];
          medG[idx] = gBuf[mid];
          medB[idx] = bBuf[mid];
        }
      }

      // 2. Subtract median backdrop for every frame in the group
      for (let k = 0; k < n; k++) {
        const frameIdx = group[k];
        const img = frameImages[frameIdx];
        const { data } = img;
        mask.fill(0);

        for (let y = roiMinY; y <= roiMaxY; y++) {
          const rowOff = y * cellW;
          for (let x = roiMinX; x <= roiMaxX; x++) {
            const idx = rowOff + x;
            const p = idx * 4;
            const dist =
              Math.abs(data[p] - medR[idx]) +
              Math.abs(data[p + 1] - medG[idx]) +
              Math.abs(data[p + 2] - medB[idx]);
            if (dist >= diffThresh) {
              mask[idx] = 1;
            }
          }
        }

        // Morphological close (dilate 2px, erode 1px) to seal dark outlines/stockings over dark curtains
        dilated.fill(0);
        for (let y = roiMinY + 2; y <= roiMaxY - 2; y++) {
          const rowOff = y * cellW;
          for (let x = roiMinX + 2; x <= roiMaxX - 2; x++) {
            const idx = rowOff + x;
            if (!mask[idx]) continue;
            for (let dy = -2; dy <= 2; dy++) {
              const dr = (y + dy) * cellW;
              for (let dx = -2; dx <= 2; dx++) {
                dilated[dr + x + dx] = 1;
              }
            }
          }
        }

        closed.fill(0);
        for (let y = roiMinY + 1; y <= roiMaxY - 1; y++) {
          const rowOff = y * cellW;
          for (let x = roiMinX + 1; x <= roiMaxX - 1; x++) {
            const idx = rowOff + x;
            if (
              dilated[idx] &&
              dilated[idx - 1] &&
              dilated[idx + 1] &&
              dilated[idx - cellW] &&
              dilated[idx + cellW]
            ) {
              closed[idx] = 1;
            }
          }
        }

        // Connected-component filter: keep main dancer body + nearby limb/hair islands
        labels.fill(0);
        interface CompInfo {
          id: number;
          area: number;
          minX: number;
          maxX: number;
          minY: number;
          maxY: number;
        }
        const comps: CompInfo[] = [];
        let nextId = 0;

        for (let y = roiMinY; y <= roiMaxY; y++) {
          const rowOff = y * cellW;
          for (let x = roiMinX; x <= roiMaxX; x++) {
            const start = rowOff + x;
            if (!closed[start] || labels[start] !== 0) continue;
            nextId += 1;
            let head = 0;
            let tail = 0;
            labels[start] = nextId;
            queue[tail++] = start;
            let area = 0;
            let minX = cellW;
            let maxX = 0;
            let minY = cellH;
            let maxY = 0;

            while (head < tail) {
              const cur = queue[head++];
              area += 1;
              const cx = cur % cellW;
              const cy = (cur - cx) / cellW;
              if (cx < minX) minX = cx;
              if (cx > maxX) maxX = cx;
              if (cy < minY) minY = cy;
              if (cy > maxY) maxY = cy;

              if (cx > roiMinX && closed[cur - 1] && labels[cur - 1] === 0) {
                labels[cur - 1] = nextId;
                queue[tail++] = cur - 1;
              }
              if (cx < roiMaxX && closed[cur + 1] && labels[cur + 1] === 0) {
                labels[cur + 1] = nextId;
                queue[tail++] = cur + 1;
              }
              if (cy > roiMinY && closed[cur - cellW] && labels[cur - cellW] === 0) {
                labels[cur - cellW] = nextId;
                queue[tail++] = cur - cellW;
              }
              if (cy < roiMaxY && closed[cur + cellW] && labels[cur + cellW] === 0) {
                labels[cur + cellW] = nextId;
                queue[tail++] = cur + cellW;
              }
            }
            comps.push({ id: nextId, area, minX, maxX, minY, maxY });
          }
        }

        const keepIds = new Set<number>();
        if (comps.length > 0) {
          comps.sort((a, b) => b.area - a.area);
          const primary = comps[0];
          keepIds.add(primary.id);
          const margin = 24;
          for (let c = 1; c < comps.length; c++) {
            const comp = comps[c];
            if (
              comp.area >= 26 &&
              comp.maxX >= primary.minX - margin &&
              comp.minX <= primary.maxX + margin &&
              comp.maxY >= primary.minY - margin &&
              comp.minY <= primary.maxY + margin
            ) {
              keepIds.add(comp.id);
            }
          }
        }

        // Write final clean alpha channel (soft 1px edge feathering on outer boundary)
        for (let idx = 0; idx < total; idx++) {
          const p = idx * 4;
          if (!keepIds.has(labels[idx])) {
            data[p + 3] = 0;
            continue;
          }
          const dist =
            Math.abs(data[p] - medR[idx]) +
            Math.abs(data[p + 1] - medG[idx]) +
            Math.abs(data[p + 2] - medB[idx]);
          if (mask[idx]) {
            data[p + 3] = 255;
          } else {
            // Soft outer contour pixel filled by close
            data[p + 3] = Math.max(150, Math.min(255, Math.round((dist / diffThresh) * 255)));
          }
        }

        tempCtx.putImageData(img, 0, 0);
        outCtx.drawImage(tempCanvas, frameIdx * cellW, 0);
      }
    }

    tempCanvas.width = 1;
    tempCanvas.height = 1;

    const outputFrames: Rect[] = [];
    for (let i = 0; i < count; i++) {
      outputFrames.push({
        x: i * cellW,
        y: 0,
        width: cellW,
        height: cellH,
      });
    }

    entry.image = outCanvas;
    entry.frameWidth = cellW;
    entry.frameHeight = cellH;
    entry.frames = outputFrames;
  }

  /**
   * Extracts explicitly boxed character poses from a dark navy-blue blueprint grid sheet
   * (such as playable Evelyn's 5-pose sheet), removing exterior & interior navy-grid pixels
   * while preserving black comic outlines, charcoal tactical gear, and warm skin tones.
   */
  private processNavyGridPosesSheet(
    entry: LoadedImageEntry,
    workCanvas: HTMLCanvasElement,
    _workCtx: CanvasRenderingContext2D,
    workW: number,
    workH: number,
    config: SpriteSheetProcessingConfig
  ): void {
    const regions = config.navyGridPoses?.regions;
    if (!regions || regions.length === 0) return;

    const extracted: Array<{
      canvas: HTMLCanvasElement;
      bounds: { minX: number; maxX: number; minY: number; maxY: number };
      anchorX: number;
    }> = [];

    const isNavyBg = (r: number, g: number, b: number): boolean => {
      if (b - r >= 26 && g - r >= 6 && r < 72 && b < 145) return true;
      if (b - r >= 22 && g - r >= 7 && r < 14 && g < 26 && b >= 28) return true;
      return false;
    };

    const isStrongNavyPocket = (r: number, g: number, b: number): boolean =>
      b - r >= 34 && g - r >= 14 && r < 55 && b < 130;

    for (let i = 0; i < regions.length; i++) {
      const reg = regions[i];
      const rx0 = Math.max(0, Math.floor(reg.minX * workW));
      const ry0 = Math.max(0, Math.floor(reg.minY * workH));
      const rx1 = Math.min(workW, Math.ceil(reg.maxX * workW));
      const ry1 = Math.min(workH, Math.ceil(reg.maxY * workH));
      const rw = Math.max(1, rx1 - rx0);
      const rh = Math.max(1, ry1 - ry0);

      const cellCanvas = document.createElement('canvas');
      cellCanvas.width = rw;
      cellCanvas.height = rh;
      const cellCtx = cellCanvas.getContext('2d', { willReadFrequently: true });
      if (!cellCtx) continue;
      cellCtx.drawImage(workCanvas, rx0, ry0, rw, rh, 0, 0, rw, rh);

      const img = cellCtx.getImageData(0, 0, rw, rh);
      const data = img.data;
      const total = rw * rh;

      // 1. Pre-clear any overlapping neighboring limb/weapon exclusion boxes
      if (reg.excludeRects && reg.excludeRects.length > 0) {
        for (let e = 0; e < reg.excludeRects.length; e++) {
          const ex = reg.excludeRects[e];
          const ex0 = Math.max(0, Math.floor(ex.minX * workW) - rx0);
          const ey0 = Math.max(0, Math.floor(ex.minY * workH) - ry0);
          const ex1 = Math.min(rw, Math.ceil(ex.maxX * workW) - rx0);
          const ey1 = Math.min(rh, Math.ceil(ex.maxY * workH) - ry0);
          for (let y = ey0; y < ey1; y++) {
            for (let x = ex0; x < ex1; x++) {
              data[(y * rw + x) * 4 + 3] = 0;
            }
          }
        }
      }

      // 2. Exterior 4-connected BFS flood fill removing dark navy gradient + blueprint grid lines
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const trySeed = (x: number, y: number) => {
        if (x < 0 || x >= rw || y < 0 || y >= rh) return;
        const idx = y * rw + x;
        if (visited[idx]) return;
        const p = idx * 4;
        if (data[p + 3] === 0 || isNavyBg(data[p], data[p + 1], data[p + 2])) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < rw; x++) {
        trySeed(x, 0);
        trySeed(x, rh - 1);
      }
      for (let y = 0; y < rh; y++) {
        trySeed(0, y);
        trySeed(rw - 1, y);
      }
      // Also seed from pixels adjacent to pre-cleared exclusion rects
      for (let y = 0; y < rh; y++) {
        for (let x = 0; x < rw; x++) {
          const idx = y * rw + x;
          if (data[idx * 4 + 3] === 0 && !visited[idx]) {
            visited[idx] = 1;
            queue[tail++] = idx;
          }
        }
      }

      while (head < tail) {
        const idx = queue[head++];
        data[idx * 4 + 3] = 0;
        const x = idx % rw;
        const y = (idx - x) / rw;
        if (x > 0) trySeed(x - 1, y);
        if (x + 1 < rw) trySeed(x + 1, y);
        if (y > 0) trySeed(x, y - 1);
        if (y + 1 < rh) trySeed(x, y + 1);
      }

      // 3. Clear trapped interior navy-blue pockets between legs/arms (size >= 36px protects eyes)
      const pocketVisited = new Uint8Array(total);
      const pocketQueue = new Int32Array(total);
      for (let idx = 0; idx < total; idx++) {
        if (pocketVisited[idx] || data[idx * 4 + 3] === 0) continue;
        const p = idx * 4;
        if (!isStrongNavyPocket(data[p], data[p + 1], data[p + 2])) continue;
        let ph = 0;
        let pt = 0;
        pocketVisited[idx] = 1;
        pocketQueue[pt++] = idx;
        while (ph < pt) {
          const cur = pocketQueue[ph++];
          const cx = cur % rw;
          const cy = (cur - cx) / rw;
          const check = (nx: number, ny: number) => {
            if (nx < 0 || nx >= rw || ny < 0 || ny >= rh) return;
            const nIdx = ny * rw + nx;
            if (pocketVisited[nIdx] || data[nIdx * 4 + 3] === 0) return;
            const np = nIdx * 4;
            if (isNavyBg(data[np], data[np + 1], data[np + 2])) {
              pocketVisited[nIdx] = 1;
              pocketQueue[pt++] = nIdx;
            }
          };
          check(cx - 1, cy);
          check(cx + 1, cy);
          check(cx, cy - 1);
          check(cx, cy + 1);
        }
        if (pt >= 36) {
          for (let k = 0; k < pt; k++) {
            data[pocketQueue[k] * 4 + 3] = 0;
          }
        }
      }

      // 4. Soft single-pixel blue JPEG fringe feather along transparency edge
      const fringeAlpha = new Uint8Array(total);
      for (let y = 1; y < rh - 1; y++) {
        for (let x = 1; x < rw - 1; x++) {
          const idx = y * rw + x;
          const p = idx * 4;
          if (data[p + 3] === 0) continue;
          const touchesTransparent =
            data[(idx - 1) * 4 + 3] === 0 ||
            data[(idx + 1) * 4 + 3] === 0 ||
            data[(idx - rw) * 4 + 3] === 0 ||
            data[(idx + rw) * 4 + 3] === 0;
          if (touchesTransparent && data[p + 2] >= data[p] + 7 && data[p] < 64 && data[p + 1] < 96) {
            fringeAlpha[idx] = 1;
          }
        }
      }
      for (let idx = 0; idx < total; idx++) {
        if (fringeAlpha[idx]) {
          data[idx * 4 + 3] = 0;
        }
      }

      // 5. Remove stray tiny dust islands (< 45px) while keeping character + dodge motion streaks
      const compVisited = new Uint8Array(total);
      const compQueue = new Int32Array(total);
      for (let idx = 0; idx < total; idx++) {
        if (compVisited[idx] || data[idx * 4 + 3] === 0) continue;
        let ch = 0;
        let ct = 0;
        compVisited[idx] = 1;
        compQueue[ct++] = idx;
        while (ch < ct) {
          const cur = compQueue[ch++];
          const cx = cur % rw;
          const cy = (cur - cx) / rw;
          const push = (nx: number, ny: number) => {
            if (nx < 0 || nx >= rw || ny < 0 || ny >= rh) return;
            const nIdx = ny * rw + nx;
            if (compVisited[nIdx] || data[nIdx * 4 + 3] === 0) return;
            compVisited[nIdx] = 1;
            compQueue[ct++] = nIdx;
          };
          push(cx - 1, cy);
          push(cx + 1, cy);
          push(cx, cy - 1);
          push(cx, cy + 1);
        }
        if (ct < 45) {
          for (let k = 0; k < ct; k++) {
            data[compQueue[k] * 4 + 3] = 0;
          }
        }
      }

      cellCtx.putImageData(img, 0, 0);

      const bounds = this.measureOpaqueBounds(img, rw, { x: 0, y: 0, width: rw, height: rh });
      if (!bounds) {
        cellCanvas.width = 1;
        cellCanvas.height = 1;
        continue;
      }
      const anchorX =
        config.horizontalAnchor === 'feet_center'
          ? this.measureFeetCenterX(img, rw, bounds)
          : (bounds.minX + bounds.maxX) * 0.5;

      extracted.push({ canvas: cellCanvas, bounds, anchorX });
    }

    if (extracted.length === 0) return;

    const maxHalfSpanX = Math.max(
      ...extracted.map((item) =>
        Math.max(item.anchorX - item.bounds.minX, item.bounds.maxX - item.anchorX + 1)
      )
    );
    const maxContentH = Math.max(
      ...extracted.map((item) => item.bounds.maxY - item.bounds.minY + 1)
    );

    const padX = 12;
    const padTop = 10;
    const padBottom = 2;
    const cellW = Math.ceil((maxHalfSpanX + padX) * 2);
    const cellH = Math.ceil(maxContentH + padTop + padBottom);
    const count = extracted.length;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cellW * count;
    outCanvas.height = cellH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return;

    const outputFrames: Rect[] = [];
    for (let i = 0; i < count; i++) {
      const item = extracted[i];
      const b = item.bounds;
      const bw = b.maxX - b.minX + 1;
      const bh = b.maxY - b.minY + 1;
      const destCenterX = i * cellW + cellW * 0.5;
      const destX = Math.round(destCenterX - (item.anchorX - b.minX));
      const destY = Math.round(cellH - padBottom - bh);

      outCtx.drawImage(item.canvas, b.minX, b.minY, bw, bh, destX, destY, bw, bh);
      item.canvas.width = 1;
      item.canvas.height = 1;

      outputFrames.push({
        x: i * cellW,
        y: 0,
        width: cellW,
        height: cellH,
      });
    }

    entry.image = outCanvas;
    entry.frameWidth = cellW;
    entry.frameHeight = cellH;
    entry.frames = outputFrames;
  }
}
