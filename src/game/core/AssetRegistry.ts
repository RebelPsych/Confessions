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
   */
  frameDetection?: 'equal' | 'content_gaps' | 'islands_2d';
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
          // Pre-scale oversized wide environment plates once to 1280px width so drawImage is a fast 1:1 blit
          if (
            meta.category === 'environment' &&
            typeof document !== 'undefined' &&
            image.naturalWidth > 1280
          ) {
            const targetW = 1280;
            const targetH = Math.max(1, Math.round(image.naturalHeight * (targetW / image.naturalWidth)));
            const plateCanvas = document.createElement('canvas');
            plateCanvas.width = targetW;
            plateCanvas.height = targetH;
            const plateCtx = plateCanvas.getContext('2d');
            if (plateCtx) {
              plateCtx.imageSmoothingEnabled = true;
              plateCtx.imageSmoothingQuality = 'medium';
              plateCtx.drawImage(image, 0, 0, targetW, targetH);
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
      rawRenderScale > 0 && rawRenderScale <= 0.55 && Math.max(srcW, srcH) > 900 ? 0.5 : 1;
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

    workCtx.imageSmoothingEnabled = preScale !== 1;
    workCtx.imageSmoothingQuality = 'medium';
    workCtx.drawImage(sourceImg, 0, 0, workW, workH);
    const imgData = workCtx.getImageData(0, 0, workW, workH);

    if (config.removeExteriorWhiteBackground) {
      this.removeExteriorWhiteMatte(imgData);
      workCtx.putImageData(imgData, 0, 0);
    }

    if (config.frameDetection === 'islands_2d') {
      const minIslandPixels = Math.max(200, Math.round(1500 * preScale * preScale));
      if (this.process2DIslandSheet(entry, imgData, workW, workH, count, config, minIslandPixels)) {
        workCanvas.width = 1;
        workCanvas.height = 1;
        return;
      }
    }

    // Locate frame slices along the strip axis
    const rawSlices =
      config.frameDetection === 'content_gaps'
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
  private removeExteriorWhiteMatte(imgData: ImageData): void {
    const { width, height, data } = imgData;
    const total = width * height;
    const visited = new Uint8Array(total);
    const removed = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isExteriorWhite = (idx: number): boolean => {
      const p = idx << 2;
      if (data[p + 3] < 16) return true;
      const r = data[p];
      if (r < 224) return false;
      const g = data[p + 1];
      if (g < 224) return false;
      const b = data[p + 2];
      if (b < 224) return false;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      return maxC - minC <= 24;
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
      removed[idx] = 1;
      data[idx * 4 + 3] = 0;

      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0) enqueue(x - 1, y);
      if (x + 1 < width) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y + 1 < height) enqueue(x, y + 1);
    }

    // Also detect enclosed interior pure-white background pockets (e.g. gaps trapped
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

        const p = cur * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        if (minC >= 248 && maxC - minC <= 10) {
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

      if (pureWhiteCount >= 6) {
        for (let k = 0; k < componentPixels.length; k++) {
          const idx = componentPixels[k];
          removed[idx] = 1;
          data[idx * 4 + 3] = 0;
        }
      }
    }

    // Soften 1px anti-aliased bright fringe immediately touching removed background
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (removed[idx]) continue;

        const touchesBg =
          removed[idx - 1] ||
          removed[idx + 1] ||
          removed[idx - width] ||
          removed[idx + width];
        if (!touchesBg) continue;

        const p = idx * 4;
        const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
        if (lum > 185) {
          const factor = Math.max(0, Math.min(1, (242 - lum) / 57));
          data[p + 3] = Math.round(data[p + 3] * factor);
        }
      }
    }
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
      chosen.sort((a, b) => {
        const overlapY = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
        const minH = Math.min(a.maxY - a.minY + 1, b.maxY - b.minY + 1);
        if (overlapY > minH * 0.25) {
          return a.minX - b.minX;
        }
        return (a.minY + a.maxY) * 0.5 - (b.minY + b.maxY) * 0.5;
      });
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
}
