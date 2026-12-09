/**
 * Real-time studio-white background removal with edge-connected flood fill,
 * interior pocket cleanup (arm/leg gaps), VVS grillz / silver medallion protection,
 * and 2-pass anti-aliased edge defringing so the 3D hero floats seamlessly with
 * true alpha transparency over any layout background color.
 */

export interface KeyerBuffers {
  width: number;
  height: number;
  visited: Uint8Array;
  queue: Int32Array;
  isBg: Uint8Array;
}

export function createKeyerBuffers(width: number, height: number): KeyerBuffers {
  const size = width * height;
  return {
    width,
    height,
    visited: new Uint8Array(size),
    queue: new Int32Array(size),
    isBg: new Uint8Array(size),
  };
}

/**
 * Keys out uniform white / off-white studio backgrounds and soft neutral studio shadows
 * directly in-place on an ImageData pixel buffer.
 */
export function keyOutStudioWhite(
  imageData: ImageData,
  buffers: KeyerBuffers,
  preserveLightGarments = false
): void {
  const { width, height, visited, queue, isBg } = buffers;
  const data = imageData.data;
  const total = width * height;

  visited.fill(0);
  isBg.fill(0);

  let qHead = 0;
  let qTail = 0;

  const isBackgroundCandidate = (idx: number): boolean => {
    const o = idx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const sat = max - min;
    const luma = (r * 77 + g * 150 + b * 29) >> 8;

    if (preserveLightGarments) {
      // Studio white backdrop + faint floor shadow — preserves white sneakers, socks, and bright teeth/grillz
      if (luma >= 228 && sat <= 10) return true;
      return false;
    }

    // Bright studio white / near-white (handles MP4 & JPEG compression variance)
    if (luma >= 218 && sat <= 26) return true;
    // Soft neutral studio floor/wall drop shadow directly connected to background
    if (luma >= 194 && sat <= 14) return true;
    return false;
  };

  const trySeed = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    if (isBackgroundCandidate(idx)) {
      visited[idx] = 1;
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  // 1. Seed all 4 outer borders
  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  // 2. Seed pure studio-white enclosed pockets (e.g., between bent arm & jacket or between legs)
  // while strictly protecting the face/VVS grillz & silver medallion zones.
  // Skip when preserveLightGarments is active (studio T-pose and portrait renders flood cleanly from borders).
  if (!preserveLightGarments) {
    const protFaceX0 = Math.floor(width * 0.36);
    const protFaceX1 = Math.floor(width * 0.64);
    const protFaceY0 = Math.floor(height * 0.12);
    const protFaceY1 = Math.floor(height * 0.30);

    const protMedX0 = Math.floor(width * 0.32);
    const protMedX1 = Math.floor(width * 0.68);
    const protMedY0 = Math.floor(height * 0.30);
    const protMedY1 = Math.floor(height * 0.66);

    // Sample every 2 pixels for speed; BFS immediately floods the entire pocket
    for (let y = 2; y < height - 2; y += 2) {
      for (let x = 2; x < width - 2; x += 2) {
        if (x >= protFaceX0 && x <= protFaceX1 && y >= protFaceY0 && y <= protFaceY1) continue;
        if (x >= protMedX0 && x <= protMedX1 && y >= protMedY0 && y <= protMedY1) continue;

        const idx = y * width + x;
        if (visited[idx]) continue;
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        if (r >= 242 && g >= 242 && b >= 242) {
          const max = r > g ? (r > b ? r : b) : g > b ? g : b;
          const min = r < g ? (r < b ? r : b) : g < b ? g : b;
          if (max - min <= 8) {
            visited[idx] = 1;
            isBg[idx] = 1;
            queue[qTail++] = idx;
          }
        }
      }
    }
  }

  // 3. Fast 4-connected BFS flood fill
  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && isBackgroundCandidate(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (x < width - 1) {
      const n = idx + 1;
      if (!visited[n] && isBackgroundCandidate(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (y > 0) {
      const n = idx - width;
      if (!visited[n] && isBackgroundCandidate(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (y < height - 1) {
      const n = idx + width;
      if (!visited[n] && isBackgroundCandidate(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  // 4. Zero out alpha for all keyed background pixels
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // 5. Anti-aliased edge feathering + white halo color decontamination on 1px boundary ring
  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x;
      if (isBg[idx]) continue;

      // Count how many 8-neighbors are transparent background
      let bgNeighbors = 0;
      if (isBg[idx - 1]) bgNeighbors++;
      if (isBg[idx + 1]) bgNeighbors++;
      if (isBg[idx - width]) bgNeighbors++;
      if (isBg[idx + width]) bgNeighbors++;
      if (isBg[idx - width - 1]) bgNeighbors++;
      if (isBg[idx - width + 1]) bgNeighbors++;
      if (isBg[idx + width - 1]) bgNeighbors++;
      if (isBg[idx + width + 1]) bgNeighbors++;

      if (bgNeighbors === 0) continue;

      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const max = r > g ? (r > b ? r : b) : g > b ? g : b;
      const min = r < g ? (r < b ? r : b) : g < b ? g : b;
      const sat = max - min;
      const luma = (r * 77 + g * 150 + b * 29) >> 8;

      // Soften bright neutral anti-aliased fringe pixels & defringe white spill
      const fringeLumaThreshold = preserveLightGarments ? 218 : 160;
      const fringeSatThreshold = preserveLightGarments ? 16 : 48;
      if (luma > fringeLumaThreshold && sat < fringeSatThreshold) {
        const whiteness = preserveLightGarments
          ? Math.min(1, Math.max(0, (luma - 214) / 30))
          : Math.min(1, Math.max(0, (luma - 155) / 88));
        const neighborFactor = Math.min(1, bgNeighbors / 4);
        const alpha = Math.max(0.08, 1 - whiteness * (0.62 + 0.36 * neighborFactor));

        // Un-premultiply studio white (250) out of edge RGB so no white outline shows on blue
        const invA = 1 / alpha;
        const bgW = (1 - alpha) * 250;
        data[o] = Math.max(0, Math.min(255, Math.round((r - bgW) * invA)));
        data[o + 1] = Math.max(0, Math.min(255, Math.round((g - bgW) * invA)));
        data[o + 2] = Math.max(0, Math.min(255, Math.round((b - bgW) * invA)));
        data[o + 3] = Math.round(alpha * 255);
      } else if (bgNeighbors >= 3) {
        // Gentle sub-pixel softening on sharp silhouette corners
        data[o + 3] = 215;
      }
    }
  }
}

/** How a processed canvas maps back onto its original source image. */
export interface SourceFrame {
  /** Source image size scaled into canvas pixels */
  fullW: number;
  fullH: number;
  /** Trim offset: canvas (0,0) sits at (tx, ty) inside the scaled source */
  tx: number;
  ty: number;
}

const sourceFrames = new WeakMap<HTMLCanvasElement, SourceFrame>();

export function getSourceFrame(canvas: HTMLCanvasElement): SourceFrame | undefined {
  return sourceFrames.get(canvas);
}

export function copySourceFrame(from: HTMLCanvasElement, to: HTMLCanvasElement): void {
  const f = sourceFrames.get(from);
  if (f) sourceFrames.set(to, f);
}

/**
 * Processes a loaded HTMLImageElement once into a transparent offscreen canvas.
 * When autoTrim is true, trims excess transparent margin so wide studio shots
 * (like the T-pose Avatar model) fill the hero stage cleanly at full height.
 */
export function renderTransparentImageToCanvas(
  img: HTMLImageElement | HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  maxHeight = 960,
  autoTrim = false,
  preserveLightGarments = false
): void {
  const natW =
    img instanceof HTMLCanvasElement ? img.width || 600 : img.naturalWidth || 600;
  const natH =
    img instanceof HTMLCanvasElement
      ? img.height || 900
      : img.naturalHeight || 900;
  const scale = natH > maxHeight ? maxHeight / natH : 1;
  const w = Math.max(2, Math.round(natW * scale));
  const h = Math.max(2, Math.round(natH * scale));

  const workCanvas = autoTrim ? document.createElement('canvas') : targetCanvas;
  workCanvas.width = w;
  workCanvas.height = h;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const buffers = createKeyerBuffers(w, h);
  keyOutStudioWhite(imageData, buffers, preserveLightGarments);
  ctx.putImageData(imageData, 0, 0);

  if (!autoTrim) {
    sourceFrames.set(targetCanvas, { fullW: natW * scale, fullH: natH * scale, tx: 0, ty: 0 });
    return;
  }

  const d = imageData.data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (d[(row + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    targetCanvas.width = w;
    targetCanvas.height = h;
    const tCtx = targetCanvas.getContext('2d');
    tCtx?.drawImage(workCanvas, 0, 0);
    sourceFrames.set(targetCanvas, { fullW: natW * scale, fullH: natH * scale, tx: 0, ty: 0 });
    if (workCanvas !== targetCanvas) {
      workCanvas.width = 0;
      workCanvas.height = 0;
    }
    return;
  }

  const pad = Math.round(Math.max(w, h) * 0.005);
  const tx = Math.max(0, minX - pad);
  const ty = Math.max(0, minY - pad);
  const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
  const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);

  targetCanvas.width = tw;
  targetCanvas.height = th;
  sourceFrames.set(targetCanvas, { fullW: natW * scale, fullH: natH * scale, tx, ty });
  const tCtx = targetCanvas.getContext('2d');
  if (!tCtx) {
    if (workCanvas !== targetCanvas) {
      workCanvas.width = 0;
      workCanvas.height = 0;
    }
    return;
  }
  tCtx.clearRect(0, 0, tw, th);
  tCtx.drawImage(workCanvas, tx, ty, tw, th, 0, 0, tw, th);
  if (workCanvas !== targetCanvas) {
    workCanvas.width = 0;
    workCanvas.height = 0;
  }
}
