import { BackdropOption } from '../types/wardrobe';

export type StudioLightId = 'key' | 'rim';

export interface StudioLightNode {
  id: StudioLightId;
  label: string;
  enabled: boolean;
  /** Horizontal position across stage in percent [4..96] */
  x: number;
  /** Vertical position across stage in percent [4..96] */
  y: number;
  /** Hex studio gel color */
  color: string;
  /** Brightness 0..100 */
  intensity: number;
  /** Beam spread 28..95 */
  spread: number;
}

export interface StudioLightingState {
  enabled: boolean;
  presetId: StudioLightPresetId;
  selectedLightId: StudioLightId;
  showHandles: boolean;
  lights: [StudioLightNode, StudioLightNode];
}

export type StudioLightPresetId =
  | 'off'
  | 'editorial'
  | 'runway'
  | 'golden'
  | 'neon'
  | 'custom';

export interface StudioGelOption {
  id: string;
  label: string;
  hex: string;
}

export const STUDIO_GEL_COLORS: StudioGelOption[] = [
  { id: 'white', label: 'Daylight', hex: '#FFFFFF' },
  { id: 'tungsten', label: 'Warm Key', hex: '#FFC37A' },
  { id: 'coral', label: 'Sunset', hex: '#FF6B57' },
  { id: 'cyan', label: 'Ice Cyan', hex: '#38BDF8' },
  { id: 'emerald', label: 'Jade', hex: '#34D399' },
  { id: 'violet', label: 'Ultraviolet', hex: '#C084FC' },
];

export interface StudioLightPreset {
  id: Exclude<StudioLightPresetId, 'custom'>;
  label: string;
  enabled: boolean;
  lights: [StudioLightNode, StudioLightNode];
}

export const STUDIO_LIGHT_PRESETS: StudioLightPreset[] = [
  {
    id: 'editorial',
    label: 'Editorial',
    enabled: true,
    lights: [
      {
        id: 'key',
        label: 'Key',
        enabled: true,
        x: 24,
        y: 22,
        color: '#FFC37A',
        intensity: 76,
        spread: 62,
      },
      {
        id: 'rim',
        label: 'Rim',
        enabled: true,
        x: 80,
        y: 34,
        color: '#38BDF8',
        intensity: 52,
        spread: 54,
      },
    ],
  },
  {
    id: 'runway',
    label: 'Runway',
    enabled: true,
    lights: [
      {
        id: 'key',
        label: 'Key',
        enabled: true,
        x: 50,
        y: 12,
        color: '#FFFFFF',
        intensity: 84,
        spread: 66,
      },
      {
        id: 'rim',
        label: 'Rim',
        enabled: true,
        x: 84,
        y: 52,
        color: '#38BDF8',
        intensity: 44,
        spread: 48,
      },
    ],
  },
  {
    id: 'golden',
    label: 'Golden',
    enabled: true,
    lights: [
      {
        id: 'key',
        label: 'Key',
        enabled: true,
        x: 18,
        y: 28,
        color: '#FF6B57',
        intensity: 82,
        spread: 68,
      },
      {
        id: 'rim',
        label: 'Rim',
        enabled: true,
        x: 82,
        y: 20,
        color: '#FFC37A',
        intensity: 64,
        spread: 58,
      },
    ],
  },
  {
    id: 'neon',
    label: 'Neon',
    enabled: true,
    lights: [
      {
        id: 'key',
        label: 'Key',
        enabled: true,
        x: 20,
        y: 30,
        color: '#34D399',
        intensity: 78,
        spread: 60,
      },
      {
        id: 'rim',
        label: 'Rim',
        enabled: true,
        x: 82,
        y: 32,
        color: '#C084FC',
        intensity: 78,
        spread: 60,
      },
    ],
  },
  {
    id: 'off',
    label: 'Off',
    enabled: false,
    lights: [
      {
        id: 'key',
        label: 'Key',
        enabled: true,
        x: 24,
        y: 22,
        color: '#FFC37A',
        intensity: 72,
        spread: 62,
      },
      {
        id: 'rim',
        label: 'Rim',
        enabled: true,
        x: 80,
        y: 34,
        color: '#38BDF8',
        intensity: 48,
        spread: 54,
      },
    ],
  },
];

export function createInitialStudioLighting(): StudioLightingState {
  const offPreset =
    STUDIO_LIGHT_PRESETS.find((p) => p.id === 'off') ?? STUDIO_LIGHT_PRESETS[0];
  return {
    enabled: false,
    presetId: 'off',
    selectedLightId: 'key',
    showHandles: true,
    lights: [
      { ...offPreset.lights[0] },
      { ...offPreset.lights[1] },
    ],
  };
}

export function applyStudioLightPreset(
  presetId: Exclude<StudioLightPresetId, 'custom'>,
  prev?: StudioLightingState
): StudioLightingState {
  const preset =
    STUDIO_LIGHT_PRESETS.find((p) => p.id === presetId) ?? STUDIO_LIGHT_PRESETS[0];
  return {
    enabled: preset.enabled,
    presetId: preset.id,
    selectedLightId: prev?.selectedLightId ?? 'key',
    showHandles: prev?.showHandles ?? true,
    lights: [
      { ...preset.lights[0] },
      { ...preset.lights[1] },
    ],
  };
}

export type PhotoAspectId = '3:4' | '1:1' | '9:16' | 'free';
export type PhotoGradeId =
  | 'clean'
  | 'editorial'
  | 'warm35'
  | 'noir'
  | 'chrome'
  | 'vivid';

export interface PhotoGradeOption {
  id: PhotoGradeId;
  label: string;
  cssFilter: string;
}

export const PHOTO_GRADE_OPTIONS: PhotoGradeOption[] = [
  { id: 'clean', label: 'Clean', cssFilter: 'none' },
  {
    id: 'editorial',
    label: 'Editorial',
    cssFilter: 'contrast(1.08) saturate(0.92) brightness(1.02)',
  },
  {
    id: 'warm35',
    label: '35mm Warm',
    cssFilter: 'contrast(1.07) saturate(1.12) sepia(0.16) brightness(1.01)',
  },
  {
    id: 'noir',
    label: 'B&W Noir',
    cssFilter: 'grayscale(1) contrast(1.24) brightness(1.02)',
  },
  {
    id: 'chrome',
    label: 'Chrome',
    cssFilter: 'contrast(1.16) saturate(0.84) hue-rotate(-8deg) brightness(1.04)',
  },
  {
    id: 'vivid',
    label: 'Vivid',
    cssFilter: 'contrast(1.1) saturate(1.28) brightness(1.03)',
  },
];

export interface PhotoModeSettings {
  aspect: PhotoAspectId;
  grade: PhotoGradeId;
  zoom: number; // 0.85 .. 1.85
  panY: number; // -30 .. 30 (% shift)
  showGrid: boolean;
  showStamp: boolean;
}

export const DEFAULT_PHOTO_MODE_SETTINGS: PhotoModeSettings = {
  aspect: '3:4',
  grade: 'clean',
  zoom: 1,
  panY: 0,
  showGrid: true,
  showStamp: true,
};

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function getBackdropGradientStops(backdropId: string): [string, string, string] {
  switch (backdropId) {
    case 'runway':
      return ['#1E1B4B', '#312E81', '#0F172A'];
    case 'penthouse':
      return ['#0F172A', '#1E293B', '#334155'];
    case 'sunset':
      return ['#F97316', '#EC4899', '#4C1D95'];
    case 'emerald-vault':
      return ['#064E3B', '#065F46', '#022C22'];
    case 'marble':
      return ['#F8FAFC', '#E2E8F0', '#CBD5E1'];
    case 'car-maybach':
      return ['#E7E5E4', '#F5F5F4', '#D6D3D1'];
    case 'car-classic':
      return ['#E2E8F0', '#F8FAFC', '#CBD5E1'];
    default:
      return ['#FFFDF7', '#F6EEDB', '#E9DEC4'];
  }
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export interface CaptureStudioPhotoParams {
  modelViewMode: 'avatar' | 'irl';
  avatarCanvas: HTMLCanvasElement | null;
  /** Optional live Three.js WebGL stage canvas (includes 3D cyclorama, podium, emerald, lighting & 3D bling) */
  webglStageCanvas?: HTMLCanvasElement | null;
  irlPhotoSrc?: string | null;
  isIrlProductShowcase?: boolean;
  backdrop: BackdropOption;
  lighting: StudioLightingState;
  photoSettings: PhotoModeSettings;
  lookTitle: string;
}

/**
 * Composites a high-resolution studio photograph baking the active backdrop
 * (including car collection backgrounds), draggable studio lighting beams &
 * directional highlights, model figure (or live Three.js 3D WebGL stage),
 * camera zoom/pan, and film color grade.
 */
export async function captureStudioPhotoDataUrl({
  modelViewMode,
  avatarCanvas,
  webglStageCanvas = null,
  irlPhotoSrc,
  isIrlProductShowcase = false,
  backdrop,
  lighting,
  photoSettings,
  lookTitle,
}: CaptureStudioPhotoParams): Promise<string | null> {
  const aspectDims: Record<PhotoAspectId, { w: number; h: number }> = {
    '3:4': { w: 1080, h: 1440 },
    '1:1': { w: 1200, h: 1200 },
    '9:16': { w: 1080, h: 1920 },
    free: { w: 1080, h: 1440 },
  };
  const { w, h } = aspectDims[photoSettings.aspect];

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return null;

  const gradeOption =
    PHOTO_GRADE_OPTIONS.find((g) => g.id === photoSettings.grade) ??
    PHOTO_GRADE_OPTIONS[0];

  // Draw the entire scene onto an intermediate canvas so the film grade filter applies cleanly once
  const scene = document.createElement('canvas');
  scene.width = w;
  scene.height = h;
  const sctx = scene.getContext('2d');
  if (!sctx) return null;

  const useLiveWebGLCapture =
    modelViewMode === 'avatar' &&
    Boolean(webglStageCanvas && webglStageCanvas.width > 0 && webglStageCanvas.height > 0);

  // 1. Stage Backdrop Fill
  const [c0, c1, c2] = getBackdropGradientStops(backdrop.id);
  const bgGrad = sctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, c0);
  bgGrad.addColorStop(0.55, c1);
  bgGrad.addColorStop(1, c2);
  sctx.fillStyle = bgGrad;
  sctx.fillRect(0, 0, w, h);

  // Car Collection Background Image (if active in Avatar mode)
  if (modelViewMode === 'avatar' && backdrop.isCar && backdrop.imageSrc) {
    const carImg = await loadImageSafe(backdrop.imageSrc);
    if (carImg && carImg.naturalWidth > 0) {
      const carRatio = carImg.naturalWidth / carImg.naturalHeight;
      const drawW = w * 0.94;
      const drawH = drawW / carRatio;
      const dx = (w - drawW) * 0.5;
      const dy = h * 0.62 - drawH * 0.5;
      sctx.save();
      sctx.drawImage(carImg, dx, dy, drawW, drawH);
      sctx.restore();
    }
  }

  // 2. Studio Lighting Backdrop Wash (Behind Subject — skipped when capturing lit 3D WebGL stage)
  const keyLight = lighting.lights[0];
  if (lighting.enabled && !useLiveWebGLCapture) {
    // Subtle studio vignette so studio lights pop dramatically
    const vig = sctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      w * 0.16,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    vig.addColorStop(0, 'rgba(10, 12, 18, 0)');
    vig.addColorStop(1, 'rgba(8, 10, 16, 0.42)');
    sctx.fillStyle = vig;
    sctx.fillRect(0, 0, w, h);

    for (const light of lighting.lights) {
      if (!light.enabled || light.intensity <= 0) continue;
      const lx = (light.x / 100) * w;
      const ly = (light.y / 100) * h;
      const radius = (light.spread / 100) * Math.max(w, h) * 0.95;
      const alpha = (light.intensity / 100) * 0.58;
      const grad = sctx.createRadialGradient(lx, ly, 8, lx, ly, radius);
      grad.addColorStop(0, hexToRgba(light.color, alpha));
      grad.addColorStop(0.42, hexToRgba(light.color, alpha * 0.44));
      grad.addColorStop(1, hexToRgba(light.color, 0));
      sctx.save();
      sctx.globalCompositeOperation = 'screen';
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, w, h);
      sctx.restore();
    }

    // Dynamic floor cast shadow shifting opposite Key Light X
    if (keyLight.enabled) {
      const shadowShiftX = ((50 - keyLight.x) / 50) * w * 0.14;
      sctx.save();
      const floorGrad = sctx.createRadialGradient(
        w * 0.5 + shadowShiftX,
        h * 0.92,
        w * 0.04,
        w * 0.5 + shadowShiftX,
        h * 0.92,
        w * 0.28
      );
      floorGrad.addColorStop(0, 'rgba(8, 12, 20, 0.34)');
      floorGrad.addColorStop(1, 'rgba(8, 12, 20, 0)');
      sctx.fillStyle = floorGrad;
      sctx.beginPath();
      sctx.ellipse(
        w * 0.5 + shadowShiftX,
        h * 0.92,
        w * 0.28,
        h * 0.038,
        0,
        0,
        Math.PI * 2
      );
      sctx.fill();
      sctx.restore();
    }
  }

  // 3. Model Subject (zoom + vertical pan applied cleanly)
  const zoom = photoSettings.zoom;
  const panOffsetY = (photoSettings.panY / 100) * h * 0.45;

  if (modelViewMode === 'irl' && irlPhotoSrc) {
    const irlImg = await loadImageSafe(irlPhotoSrc);
    if (irlImg && irlImg.naturalWidth > 0) {
      const imgRatio = irlImg.naturalWidth / irlImg.naturalHeight;
      const stageRatio = w / h;
      let drawW = w;
      let drawH = h;
      if (isIrlProductShowcase) {
        sctx.fillStyle = '#FAF7F2';
        sctx.fillRect(0, 0, w, h);
        const fitScale = Math.min((w * 0.84) / irlImg.naturalWidth, (h * 0.84) / irlImg.naturalHeight) * zoom;
        drawW = irlImg.naturalWidth * fitScale;
        drawH = irlImg.naturalHeight * fitScale;
      } else {
        if (imgRatio > stageRatio) {
          drawH = h * zoom;
          drawW = drawH * imgRatio;
        } else {
          drawW = w * zoom;
          drawH = drawW / imgRatio;
        }
      }
      const dx = (w - drawW) * 0.5;
      const dy = (h - drawH) * 0.5 + panOffsetY;
      sctx.drawImage(irlImg, dx, dy, drawW, drawH);
    }
  } else if (useLiveWebGLCapture && webglStageCanvas) {
    // Cover-fit live Three.js 3D studio render (cyclorama, turntable, emerald, PBR avatar & 3D bling)
    const srcRatio = webglStageCanvas.width / webglStageCanvas.height;
    const dstRatio = w / h;
    let drawW = w;
    let drawH = h;
    if (srcRatio > dstRatio) {
      drawH = h * zoom;
      drawW = drawH * srcRatio;
    } else {
      drawW = w * zoom;
      drawH = drawW / srcRatio;
    }
    const dx = (w - drawW) * 0.5;
    const dy = (h - drawH) * 0.5 + panOffsetY;
    sctx.drawImage(webglStageCanvas, dx, dy, drawW, drawH);
  } else if (avatarCanvas && avatarCanvas.width > 0 && avatarCanvas.height > 0) {
    const baseFit = Math.min(
      (w * 0.86) / avatarCanvas.width,
      (h * 0.86) / avatarCanvas.height
    );
    const scale = baseFit * zoom;
    const drawW = avatarCanvas.width * scale;
    const drawH = avatarCanvas.height * scale;
    const dx = (w - drawW) * 0.5;
    const baseBottomY = h * 0.94;
    const dy = baseBottomY - drawH + panOffsetY;

    sctx.save();
    sctx.drawImage(avatarCanvas, dx, dy, drawW, drawH);
    sctx.restore();
  }

  // 4. Studio Lighting Directional Specular Rim Wash Over Subject (2D fallback & IRL only)
  if (lighting.enabled && !useLiveWebGLCapture) {
    for (const light of lighting.lights) {
      if (!light.enabled || light.intensity <= 0) continue;
      const lx = (light.x / 100) * w;
      const ly = (light.y / 100) * h;
      const radius = (light.spread / 100) * Math.max(w, h) * 0.72;
      const alpha = (light.intensity / 100) * 0.28;
      const grad = sctx.createRadialGradient(lx, ly, 4, lx, ly, radius);
      grad.addColorStop(0, hexToRgba(light.color, alpha));
      grad.addColorStop(0.55, hexToRgba(light.color, alpha * 0.3));
      grad.addColorStop(1, hexToRgba(light.color, 0));
      sctx.save();
      sctx.globalCompositeOperation = 'soft-light';
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, w, h);
      sctx.restore();
    }
  }

  // 5. Apply Film Color Grade to Output Canvas
  ctx.save();
  ctx.filter = gradeOption.cssFilter;
  ctx.drawImage(scene, 0, 0);
  ctx.restore();

  // 6. Optional Minimal Editorial Stamp
  if (photoSettings.showStamp) {
    ctx.save();
    ctx.fillStyle = 'rgba(17, 17, 17, 0.74)';
    const badgeH = 44;
    const badgePad = 24;
    const labelText = `WCLUB STUDIO · ${lookTitle.toUpperCase().slice(0, 26)}`;
    ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = ctx.measureText(labelText).width;
    const boxW = Math.min(w - 64, textW + badgePad * 2);
    const bx = 32;
    const by = h - badgeH - 32;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, badgeH, 999);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, bx + badgePad, by + badgeH / 2, boxW - badgePad * 2);
    ctx.restore();
  }

  scene.width = 0;
  scene.height = 0;

  try {
    return out.toDataURL('image/png', 0.96);
  } catch {
    return null;
  } finally {
    out.width = 0;
    out.height = 0;
  }
}
