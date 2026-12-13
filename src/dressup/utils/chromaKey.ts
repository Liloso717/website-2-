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

/**
 * Detects whether an image sits on a dark studio gradient backdrop (by sampling
 * inset corners) so dark-backdrop studio portraits key cleanly alongside white ones.
 */
function isDarkStudioBackdrop(imageData: ImageData): boolean {
  const { width, height, data } = imageData;
  if (width < 12 || height < 12) return false;
  const pts: [number, number][] = [
    [4, 4],
    [width - 5, 4],
    [4, Math.floor(height * 0.5)],
    [width - 5, Math.floor(height * 0.5)],
    [4, height - 5],
    [width - 5, height - 5],
  ];
  let sumLuma = 0;
  let maxLuma = 0;
  for (const [x, y] of pts) {
    const o = (y * width + x) * 4;
    const luma = (data[o] * 77 + data[o + 1] * 150 + data[o + 2] * 29) >> 8;
    sumLuma += luma;
    if (luma > maxLuma) maxLuma = luma;
  }
  const avgLuma = sumLuma / pts.length;
  return avgLuma < 68 && maxLuma < 92;
}

/**
 * Gradient-following edge-aware keyer for smooth dark studio backdrops
 * (charcoal / slate / subtle radial studio glow) that preserves dark locs,
 * navy headwear, warm brown skin tones, and dark plaid fabrics.
 */
export function keyOutDarkStudioGradient(
  imageData: ImageData,
  buffers: KeyerBuffers,
  fullBody = true
): void {
  const { width: w, height: h, visited, queue, isBg } = buffers;
  const data = imageData.data;
  const total = w * h;

  visited.fill(0);
  isBg.fill(0);

  const leftR = new Float32Array(h);
  const leftG = new Float32Array(h);
  const leftB = new Float32Array(h);
  const rightR = new Float32Array(h);
  const rightG = new Float32Array(h);
  const rightB = new Float32Array(h);
  const sampleStart = Math.min(4, Math.max(0, w - 1));
  const sampleEnd = Math.min(sampleStart + 6, w);
  const sampleCount = Math.max(1, sampleEnd - sampleStart);

  for (let y = 0; y < h; y++) {
    let lr = 0;
    let lg = 0;
    let lb = 0;
    let rr = 0;
    let rg = 0;
    let rb = 0;
    for (let dx = sampleStart; dx < sampleEnd; dx++) {
      const lo = (y * w + dx) * 4;
      lr += data[lo];
      lg += data[lo + 1];
      lb += data[lo + 2];
      const ro = (y * w + (w - 1 - dx)) * 4;
      rr += data[ro];
      rg += data[ro + 1];
      rb += data[ro + 2];
    }
    leftR[y] = lr / sampleCount;
    leftG[y] = lg / sampleCount;
    leftB[y] = lb / sampleCount;
    rightR[y] = rr / sampleCount;
    rightG[y] = rg / sampleCount;
    rightB[y] = rb / sampleCount;
  }

  const topR = new Float32Array(w);
  const topG = new Float32Array(w);
  const topB = new Float32Array(w);
  const topStart = Math.min(3, Math.max(0, h - 1));
  const topEnd = Math.min(topStart + 4, h);
  const topCount = Math.max(1, topEnd - topStart);
  for (let x = 0; x < w; x++) {
    let tr = 0;
    let tg = 0;
    let tb = 0;
    for (let dy = topStart; dy < topEnd; dy++) {
      const to = (dy * w + x) * 4;
      tr += data[to];
      tg += data[to + 1];
      tb += data[to + 2];
    }
    topR[x] = tr / topCount;
    topG[x] = tg / topCount;
    topB[x] = tb / topCount;
  }

  const getBgRef = (x: number, y: number): [number, number, number] => {
    const tx = x / Math.max(1, w - 1);
    let r = leftR[y] * (1 - tx) + rightR[y] * tx;
    let g = leftG[y] * (1 - tx) + rightG[y] * tx;
    let b = leftB[y] * (1 - tx) + rightB[y] * tx;
    const topBlendSpan = fullBody ? h * 0.35 : h * 0.55;
    if (y < topBlendSpan) {
      const ty = 1 - y / Math.max(1, topBlendSpan);
      const wTop = ty * 0.55;
      r = r * (1 - wTop) + topR[x] * wTop;
      g = g * (1 - wTop) + topG[x] * wTop;
      b = b * (1 - wTop) + topB[x] * wTop;
    }
    return [r, g, b];
  };

  const isDarkBgPixel = (idx: number, x: number, y: number, parentIdx: number): boolean => {
    const o = idx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const luma = (r * 77 + g * 150 + b * 29) >> 8;
    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const sat = max - min;

    // Cleanly seed the outer 2px border (avoid force-seeding bottom edge on cropped portraits)
    if (x <= 1 || x >= w - 2 || y <= 1 || (fullBody && y >= h - 2)) {
      return luma <= 90;
    }

    if (luma > 88) return false;
    if (sat > 32) return false;

    const [rr, rg, rb] = getBgRef(x, y);
    const refDist = Math.abs(r - rr) + Math.abs(g - rg) + Math.abs(b - rb);
    const warmExcess = (r - b) - Math.max(0, rr - rb);

    if (fullBody) {
      if (y > h * 0.35 && warmExcess > 13 && r > g + 2) return false;
      if (y <= h * 0.36 && r > b + 3 && luma < 40) return false;
      // Soft neutral oval floor shadow right under sneakers
      if (y > h * 0.91 && luma <= 34 && sat <= 12 && warmExcess <= 6) return true;
      if (y > h * 0.95 && luma <= 42 && sat <= 14 && warmExcess <= 6) return true;
    } else {
      if (r > b + 3 && luma < 44) return false;
      if (warmExcess > 12 && r > g + 2) return false;
    }

    const maxRefDist = fullBody && y > h * 0.45 && y < h * 0.92 ? 32 : 42;
    if (refDist > maxRefDist) return false;

    if (parentIdx >= 0) {
      const po = parentIdx * 4;
      const step =
        Math.abs(r - data[po]) +
        Math.abs(g - data[po + 1]) +
        Math.abs(b - data[po + 2]);
      const maxStep =
        !fullBody || y < h * 0.30 || (y > h * 0.48 && y < h * 0.92) ? 11 : 16;
      if (step > maxStep) return false;
      const bExcess = (b - r) - (rb - rr);
      if ((!fullBody || y < h * 0.22) && bExcess > 8) return false;
      const gExcess = (g - r) - (rg - rr);
      if (fullBody && y > h * 0.46 && y < h * 0.74 && gExcess > 5) return false;
    }

    return true;
  };

  let qHead = 0;
  let qTail = 0;

  const trySeed = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    if (isDarkBgPixel(idx, x, y, -1)) {
      visited[idx] = 1;
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    if (fullBody) trySeed(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  // Seed enclosed cool-slate backdrop pockets between arms & torso on full-body renders
  if (fullBody) {
    const y0 = Math.floor(h * 0.36);
    const y1 = Math.floor(h * 0.50);
    const x0 = Math.floor(w * 0.28);
    const x1 = Math.floor(w * 0.72);
    const mid0 = w * 0.39;
    const mid1 = w * 0.61;
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        if (x > mid0 && x < mid1) continue;
        const idx = y * w + x;
        if (visited[idx]) continue;
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const [rr, rg, rb] = getBgRef(x, y);
        const dist = Math.abs(r - rr) + Math.abs(g - rg) + Math.abs(b - rb);
        if (dist <= 16 && b >= r + 4 && r < 45 && g < 45 && b < 60) {
          visited[idx] = 1;
          isBg[idx] = 1;
          queue[qTail++] = idx;
        }
      }
    }
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % w;
    const y = (idx - x) / w;

    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && isDarkBgPixel(n, x - 1, y, idx)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (x < w - 1) {
      const n = idx + 1;
      if (!visited[n] && isDarkBgPixel(n, x + 1, y, idx)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (y > 0) {
      const n = idx - w;
      if (!visited[n] && isDarkBgPixel(n, x, y - 1, idx)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (y < h - 1) {
      const n = idx + w;
      if (!visited[n] && isDarkBgPixel(n, x, y + 1, idx)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // 1px anti-aliased edge feathering + dark-halo color decontamination
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (isBg[idx]) continue;

      let bgN = 0;
      if (isBg[idx - 1]) bgN++;
      if (isBg[idx + 1]) bgN++;
      if (isBg[idx - w]) bgN++;
      if (isBg[idx + w]) bgN++;
      if (isBg[idx - w - 1]) bgN++;
      if (isBg[idx - w + 1]) bgN++;
      if (isBg[idx + w - 1]) bgN++;
      if (isBg[idx + w + 1]) bgN++;
      if (bgN === 0) continue;

      const o = idx * 4;
      const [rr, rg, rb] = getBgRef(x, y);
      const dist =
        Math.abs(data[o] - rr) +
        Math.abs(data[o + 1] - rg) +
        Math.abs(data[o + 2] - rb);
      if (dist < 58) {
        const alpha = Math.max(
          0.14,
          Math.min(1, (dist - 10) / 48) * (1 - 0.16 * Math.min(1, bgN / 4))
        );
        const invA = 1 / alpha;
        data[o] = Math.max(0, Math.min(255, Math.round((data[o] - (1 - alpha) * rr) * invA)));
        data[o + 1] = Math.max(0, Math.min(255, Math.round((data[o + 1] - (1 - alpha) * rg) * invA)));
        data[o + 2] = Math.max(0, Math.min(255, Math.round((data[o + 2] - (1 - alpha) * rb) * invA)));
        data[o + 3] = Math.round(alpha * 255);
      } else if (bgN >= 3) {
        data[o + 3] = 222;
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

export function scaleSourceFrame(
  from: HTMLCanvasElement,
  to: HTMLCanvasElement,
  scale: number
): void {
  const f = sourceFrames.get(from);
  if (f && Number.isFinite(scale) && scale > 0) {
    sourceFrames.set(to, {
      fullW: f.fullW * scale,
      fullH: f.fullH * scale,
      tx: f.tx * scale,
      ty: f.ty * scale,
    });
  }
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
  if (isDarkStudioBackdrop(imageData)) {
    keyOutDarkStudioGradient(imageData, buffers, autoTrim);
  } else {
    keyOutStudioWhite(imageData, buffers, preserveLightGarments);
  }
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
