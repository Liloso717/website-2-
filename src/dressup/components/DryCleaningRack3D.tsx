import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getLogisticsStageMeta,
  LOGISTICS_PIPELINE,
  LogisticsStage,
  RackOrderCard,
} from '../data/rackOrders';
import {
  getCachedBrandMascotLogo,
  getCachedWardrobeItemImage,
  loadKeyedBrandMascotLogo,
  loadWardrobeItemImage,
  paintGarmentInteriorCanvas,
  paintPolySleeveBackCanvas,
  paintPolySleeveFrontCanvas,
} from '../utils/garmentSleeveCanvas';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';
import { createAfterDraw } from '../../utils/glFrameSync';

export type RackZoomFocus = 'sleeve' | 'tag';

interface DryCleaningRack3DProps {
  orders: RackOrderCard[];
  activeOrderId: string;
  onSelectOrder: (orderId: string) => void;
  isSpinning: boolean;
  spinDirection: 1 | -1;
  isZoomed: boolean;
  onZoomChange: (zoomed: boolean) => void;
  zoomFocus?: RackZoomFocus;
  onZoomFocusChange?: (focus: RackZoomFocus) => void;
  roarSignal: number;
  focusTargetId: string | null;
  onFocusSettled?: () => void;
}

interface CardRig {
  orderId: string;
  logisticsStage: LogisticsStage;
  ticketPaintKey: string;
  itemIdsKey: string;
  hangerGroup: THREE.Group;
  pendulumGroup: THREE.Group;
  sleeveGroup: THREE.Group;
  cardMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  tagHitProxy: THREE.Mesh;
  texture: THREE.CanvasTexture;
  material: THREE.MeshBasicMaterial;
  garmentTex: THREE.CanvasTexture;
  garmentMat: THREE.MeshBasicMaterial;
  swingAngle: number;
  swingVel: number;
  basePhase: number;
  sigImage: HTMLImageElement | null;
}

// Reusable module-scope scratch math objects (zero GC in render loop)
const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _targetScale = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _camPosTarget = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3(0, 1.72, 0);
const _camLookTarget = new THREE.Vector3(0, 1.72, 0);

let _cachedRackSoftwareGl: boolean | null = null;

function detectSoftwareWebGL(): boolean {
  if (_cachedRackSoftwareGl !== null) return _cachedRackSoftwareGl;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) {
      _cachedRackSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(
      gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    _cachedRackSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return _cachedRackSoftwareGl;
  } catch {
    _cachedRackSoftwareGl = true;
    return true;
  }
}

/**
 * Evaluates a point & tangent on the overhead oval dry-cleaning conveyor track
 * at normalized parameter u in [0, 1). u = 0 sits front-and-center (+Z).
 */
function sampleStadiumTrack(
  uRaw: number,
  halfStraight: number,
  radius: number,
  yHeight: number,
  outPos: THREE.Vector3,
  outTan: THREE.Vector3
) {
  const u = ((uRaw % 1) + 1) % 1;
  const straightLen = halfStraight * 2;
  const arcLen = Math.PI * radius;
  const totalLen = straightLen * 2 + arcLen * 2;
  const s = (u * totalLen + halfStraight) % totalLen;

  if (s < straightLen) {
    outPos.set(-halfStraight + s, yHeight, radius);
    outTan.set(1, 0, 0);
  } else if (s < straightLen + arcLen) {
    const a = Math.PI / 2 - ((s - straightLen) / arcLen) * Math.PI;
    outPos.set(
      halfStraight + Math.cos(a) * radius,
      yHeight,
      Math.sin(a) * radius
    );
    outTan.set(Math.sin(a), 0, -Math.cos(a));
  } else if (s < straightLen * 2 + arcLen) {
    const d = s - (straightLen + arcLen);
    outPos.set(halfStraight - d, yHeight, -radius);
    outTan.set(-1, 0, 0);
  } else {
    const d = s - (straightLen * 2 + arcLen);
    const a = -Math.PI / 2 - (d / arcLen) * Math.PI;
    outPos.set(
      -halfStraight + Math.cos(a) * radius,
      yHeight,
      Math.sin(a) * radius
    );
    outTan.set(Math.sin(a), 0, -Math.cos(a));
  }
}

function buildStadiumCurvePath(
  halfStraight: number,
  radius: number,
  yHeight: number
): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const samples = 96;
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  for (let i = 0; i < samples; i++) {
    sampleStadiumTrack(i / samples, halfStraight, radius, yHeight, p, t);
    pts.push(p.clone());
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.1);
}

/**
 * High-resolution 768x1024 pastel dry-cleaning order & shipping ticket painted
 * onto each 3D hanging card so order number, title, customer, items, total,
 * shipping destination, carrier, tracking code, ETA, and handwritten status
 * stamp ("completed" / "pending") are crystal-clear right on the 3D rack.
 */
function paintOrderCardCanvas(
  canvas: HTMLCanvasElement,
  order: RackOrderCard,
  sigImage?: HTMLImageElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Draw in crisp 768x1024 logical layout scaled onto power-of-two 1024x2048 buffer
  const w = 768;
  const h = 1024;
  ctx.save();
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Vibrant Site-UI Green cardstock gradient (clean luminous emerald-mint)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#78F5B3');
  bgGrad.addColorStop(0.55, '#4CE896');
  bgGrad.addColorStop(1, '#2EDB81');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle top stub header band
  ctx.fillStyle = '#33DF86';
  ctx.fillRect(0, 0, w, 148);

  // Crisp white-filled, royal-blue-rimmed grommet punch hole
  ctx.beginPath();
  ctx.arc(w / 2, 40, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#07226B';
  ctx.stroke();

  const safeDate = order.orderDate || 'Nov 27, 2026';
  const safeCustomer = order.customerName || 'Mrbiggs 717o';
  const safeSizeSpec = order.sizeSpec || 'Custom Fit';
  const safeEta = order.eta || 'Express 24h';
  const safeDest = order.shippingDestination || 'Atlanta, GA 30308';
  const safeCarrier = order.shippingCarrier || 'UPS Next Day Air';
  const safeTrack = order.trackingCode || `1Z-717-WCB-${order.ticketNo}`;
  const safeShipStatus = order.shippingStatus || 'Placed & processing';

  // Bold Deep Blue Ticket Number & Order Date on stub
  ctx.fillStyle = '#051A52';
  ctx.font = '700 46px "Space Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`№ ${order.ticketNo}`, 42, 102);

  ctx.textAlign = 'right';
  ctx.font = '700 28px "Space Mono", monospace';
  ctx.fillStyle = '#07226B';
  ctx.fillText(safeDate, w - 42, 102);

  // Crisp Royal Blue Perforated dashed tear-off line
  ctx.save();
  ctx.setLineDash([18, 12]);
  ctx.strokeStyle = '#07226B';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(22, 148);
  ctx.lineTo(w - 22, 148);
  ctx.stroke();
  ctx.restore();

  // Crisp Royal Blue outer printed ticket border
  ctx.strokeStyle = '#07226B';
  ctx.lineWidth = 7;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  const stageMeta = getLogisticsStageMeta(order.logisticsStage);

  // 3. Brand House Line & Stage Code (Bold Blue on Green)
  ctx.fillStyle = '#0D3396';
  ctx.font = '700 24px "Space Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('THEWCLUBBIGGS', 46, 188);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#051A52';
  ctx.fillText(`STAGE 0${stageMeta.stepIndex + 1} / 03`, w - 46, 188);

  ctx.strokeStyle = '#0D3396';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(46, 212);
  ctx.lineTo(w - 46, 212);
  ctx.stroke();

  // 4. Primary Order Title & Subtitle (Extra Bold for 3D Readability)
  ctx.fillStyle = '#051A52';
  ctx.font = '800 56px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(order.title.slice(0, 17), 46, 264);

  ctx.fillStyle = '#0D3396';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(order.subtitle.slice(0, 31), 46, 308);

  // 5. Key Order Details Table (Big Bold Blue Writing)
  const detailRows: [string, string][] = [
    ['CLIENT', safeCustomer],
    ['ORDER', `${safeSizeSpec} · ${Math.max(1, order.itemIds.length)} PCS`],
    ['TOTAL', `$${order.price.toLocaleString()}`],
  ];

  detailRows.forEach(([label, val], idx) => {
    const ry = 362 + idx * 50;
    ctx.strokeStyle = 'rgba(7, 34, 107, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(46, ry + 24);
    ctx.lineTo(w - 46, ry + 24);
    ctx.stroke();

    ctx.fillStyle = '#0E38A3';
    ctx.font = '700 24px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(label, 46, ry);

    ctx.fillStyle = '#051A52';
    ctx.font =
      idx === 2
        ? '700 38px "Space Mono", monospace'
        : '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(val.slice(0, 22), w - 46, ry);
  });

  // 6. Shipping & 3-Stage Logistics Box (Clean Mint Surface + Thick Royal Blue Frame)
  const shipBoxY = 492;
  const shipBoxH = 264;
  ctx.fillStyle = '#C9FCE1';
  ctx.fillRect(42, shipBoxY, w - 84, shipBoxH);
  ctx.strokeStyle = '#07226B';
  ctx.lineWidth = 4.5;
  ctx.strokeRect(42, shipBoxY, w - 84, shipBoxH);

  // Inverted Royal Blue Header Strip with Crisp Mint-Green & White Text
  ctx.fillStyle = '#07226B';
  ctx.fillRect(42, shipBoxY, w - 84, 44);
  ctx.fillStyle = '#7CF5B5';
  ctx.font = '700 21px "Space Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(stageMeta.label.toUpperCase(), 58, shipBoxY + 23);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(safeEta.toUpperCase(), w - 58, shipBoxY + 23);

  // 3-Stage Bold Royal Blue Logistics Progress Track
  const trackY = shipBoxY + 72;
  const trackLeft = 148;
  const trackRight = w - 148;
  const stepSpan = (trackRight - trackLeft) / (LOGISTICS_PIPELINE.length - 1);

  ctx.strokeStyle = 'rgba(7, 34, 107, 0.28)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(trackLeft, trackY);
  ctx.lineTo(trackRight, trackY);
  ctx.stroke();

  if (stageMeta.stepIndex > 0) {
    ctx.strokeStyle = '#07226B';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(trackLeft, trackY);
    ctx.lineTo(trackLeft + stepSpan * stageMeta.stepIndex, trackY);
    ctx.stroke();
  }

  const crispNodeLabels = ['1. PLACED', '2. TRANSIT', '3. DELIVERED'];
  LOGISTICS_PIPELINE.forEach((step, idx) => {
    const cx = trackLeft + idx * stepSpan;
    const isReached = idx <= stageMeta.stepIndex;
    const isCurrent = idx === stageMeta.stepIndex;

    ctx.beginPath();
    ctx.arc(cx, trackY, isCurrent ? 14 : 10, 0, Math.PI * 2);
    ctx.fillStyle = isReached ? '#07226B' : '#C9FCE1';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#07226B';
    ctx.stroke();

    if (isCurrent) {
      ctx.beginPath();
      ctx.arc(cx, trackY, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#7CF5B5';
      ctx.fill();
    }

    ctx.fillStyle = isCurrent ? '#051A52' : isReached ? '#07226B' : '#2553B8';
    ctx.font = isCurrent
      ? '700 19px "Space Mono", monospace'
      : '700 17px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(crispNodeLabels[idx] || step.shortLabel.toUpperCase(), cx, trackY + 29);
  });

  // Divider inside box
  ctx.strokeStyle = 'rgba(7, 34, 107, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(58, shipBoxY + 118);
  ctx.lineTo(w - 58, shipBoxY + 118);
  ctx.stroke();

  const shipRows: [string, string][] = [
    ['TO', safeDest],
    ['VIA', safeCarrier],
    ['TRK', safeTrack],
    ['NOW', safeShipStatus],
  ];

  shipRows.forEach(([k, v], i) => {
    const sy = shipBoxY + 144 + i * 33;
    ctx.fillStyle = '#0E38A3';
    ctx.font = '700 20px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(k, 58, sy);

    ctx.fillStyle = '#051A52';
    ctx.font =
      i === 2
        ? '700 20px "Space Mono", monospace'
        : '800 23px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v.slice(0, 26), w - 58, sy);
  });

  // 7. Handwritten Royal Blue Rubber-Stamp showing the 3-Stage Logistics Status
  ctx.save();
  ctx.translate(w / 2, 810);
  ctx.rotate(order.stampTilt);

  const bw = 504;
  const bh = 74;
  ctx.fillStyle = '#A8F9CD';
  ctx.fillRect(-bw / 2, -bh / 2, bw, bh);

  ctx.strokeStyle = '#07226B';
  ctx.lineWidth = 6.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-bw / 2 + 5, -bh / 2 + 3);
  ctx.lineTo(bw / 2 - 3, -bh / 2 - 3);
  ctx.lineTo(bw / 2 + 3, bh / 2 - 2);
  ctx.lineTo(-bw / 2 - 3, bh / 2 + 4);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#051A52';
  ctx.font =
    stageMeta.stampText.length > 16
      ? '700 56px "Caveat", cursive'
      : '700 64px "Caveat", cursive';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stageMeta.stampText, 0, -2);
  ctx.restore();

  // 8. Dedicated High-Contrast Buyer Signature Box (Unmistakable on 3D Rack & Zoom)
  const sigBoxY = 868;
  const sigBoxH = 118;
  ctx.fillStyle = '#E6FFF1';
  ctx.fillRect(42, sigBoxY, w - 84, sigBoxH);
  ctx.strokeStyle = '#07226B';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, sigBoxY, w - 84, sigBoxH);

  // Signature box header row
  ctx.fillStyle = '#0E38A3';
  ctx.font = '700 17px "Space Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BUYER SIGNATURE', 58, sigBoxY + 22);
  ctx.textAlign = 'right';
  ctx.fillText('AUTHORIZED', w - 58, sigBoxY + 22);

  // Signature baseline + bold Royal Blue X
  const sigLineY = sigBoxY + 94;
  ctx.fillStyle = '#07226B';
  ctx.font = '700 32px "Space Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('X', 58, sigLineY - 12);

  ctx.strokeStyle = '#07226B';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(96, sigLineY);
  ctx.lineTo(w - 58, sigLineY);
  ctx.stroke();

  if (sigImage && sigImage.complete && sigImage.naturalWidth > 0) {
    // Render real freehand checkout signature tinted deep royal-blue ink (#051A52)
    const maxDrawW = w - 178;
    const maxDrawH = 68;
    const scale = Math.min(
      maxDrawW / sigImage.naturalWidth,
      maxDrawH / sigImage.naturalHeight
    );
    const drawW = Math.max(80, Math.round(sigImage.naturalWidth * scale));
    const drawH = Math.max(28, Math.round(sigImage.naturalHeight * scale));

    const sigOff = document.createElement('canvas');
    sigOff.width = drawW;
    sigOff.height = drawH;
    const sCtx = sigOff.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(sigImage, 0, 0, drawW, drawH);
      sCtx.globalCompositeOperation = 'source-atop';
      sCtx.fillStyle = '#051A52';
      sCtx.fillRect(0, 0, drawW, drawH);
      const drawX = 96 + (w - 58 - 96 - drawW) / 2;
      const drawY = sigLineY - drawH + 4;
      ctx.drawImage(sigOff, drawX, drawY, drawW, drawH);
    }
  } else {
    // Crisp handwritten cursive signature for site orders
    const sigName = (order.signatureText || safeCustomer).slice(0, 26);
    ctx.save();
    ctx.translate(96 + (w - 58 - 96) / 2, sigLineY - 24);
    ctx.rotate(-0.025);
    ctx.fillStyle = '#051A52';
    ctx.font =
      sigName.length > 16
        ? '700 50px "Caveat", cursive'
        : '700 60px "Caveat", cursive';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sigName, 0, 0);

    // Subtle hand-drawn fountain pen flourish under the signature
    const textW = Math.min(w - 200, ctx.measureText(sigName).width);
    ctx.strokeStyle = 'rgba(5, 26, 82, 0.65)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-textW * 0.44, 20);
    ctx.quadraticCurveTo(0, 12, textW * 0.48, 18);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Interactive Three.js Rotating 3D Dry-Cleaning Conveyor Rack displaying
 * large, crystal-clear pastel project order & shipping tickets stamped with
 * handwritten "completed" / "pending" labels.
 */
export const DryCleaningRack3D: React.FC<DryCleaningRack3DProps> = ({
  orders,
  activeOrderId,
  onSelectOrder,
  isSpinning,
  spinDirection,
  isZoomed,
  onZoomChange,
  zoomFocus = 'sleeve',
  onZoomFocusChange,
  roarSignal,
  focusTargetId,
  onFocusSettled,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const ordersRef = useRef<RackOrderCard[]>(orders);
  const activeIdRef = useRef<string>(activeOrderId);
  const isSpinningRef = useRef<boolean>(isSpinning);
  const spinDirRef = useRef<1 | -1>(spinDirection);
  const isZoomedRef = useRef<boolean>(isZoomed);
  const zoomFocusRef = useRef<RackZoomFocus>(zoomFocus);
  const onSelectRef = useRef(onSelectOrder);
  const onZoomChangeRef = useRef(onZoomChange);
  const onZoomFocusChangeRef = useRef(onZoomFocusChange);
  const onFocusSettledRef = useRef(onFocusSettled);

  ordersRef.current = orders;
  activeIdRef.current = activeOrderId;
  isSpinningRef.current = isSpinning;
  spinDirRef.current = spinDirection;
  isZoomedRef.current = isZoomed;
  zoomFocusRef.current = zoomFocus;
  onSelectRef.current = onSelectOrder;
  onZoomChangeRef.current = onZoomChange;
  onZoomFocusChangeRef.current = onZoomFocusChange;
  onFocusSettledRef.current = onFocusSettled;

  const rackPhaseRef = useRef(0);
  const rackVelRef = useRef(0);
  const targetPhaseRef = useRef<number | null>(null);
  const roarBoostRef = useRef(0);
  const syncRigsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (roarSignal > 0) {
      roarBoostRef.current = 0.56;
    }
  }, [roarSignal]);

  useEffect(() => {
    if (!focusTargetId) return;
    const idx = ordersRef.current.findIndex((o) => o.id === focusTargetId);
    if (idx === -1 || ordersRef.current.length === 0) return;
    const cardBase = idx / ordersRef.current.length;
    targetPhaseRef.current = ((1 - cardBase) % 1 + 1) % 1;
  }, [focusTargetId, orders]);

  useEffect(() => {
    syncRigsRef.current?.();
  }, [orders]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let hydrationTimerId: number | null = null;
    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = isMobileOrLowMemDevice();
    const isLowPowerGl = isSoftwareGl || isMobile;
    const reducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isLowPowerGl,
        powerPreference: 'low-power',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.setPixelRatio(
      isLowPowerGl
        ? Math.min(window.devicePixelRatio || 1, 1.25)
        : Math.min(window.devicePixelRatio || 1, 1.75)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isLowPowerGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Pure neutral daylight lighting so ticket colors stay crisp & true (zero warm beige tint)
    const hemi = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(3.5, 7.5, 8.5);
    if (!isLowPowerGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.0);
    rimLight.position.set(-5.5, 4.5, -5.0);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 60);

    // =========================================================================
    // COMPOSITE MULTI-PART 3D MECHANICAL DRY-CLEANING CONVEYOR RACK (GARMENT SLEEVES)
    // =========================================================================
    const HALF_STRAIGHT = 2.78;
    const TRACK_RADIUS = 1.76;
    const RAIL_Y = 3.58;

    const rackStructure = new THREE.Group();
    scene.add(rackStructure);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xdce2ea,
      metalness: 0.9,
      roughness: 0.22,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x2c3239,
      metalness: 0.72,
      roughness: 0.4,
    });
    const enamelMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      metalness: 0.18,
      roughness: 0.34,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a838,
      metalness: 0.88,
      roughness: 0.24,
    });
    const redButtonMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      metalness: 0.15,
      roughness: 0.35,
    });
    const chromeWireMat = new THREE.MeshStandardMaterial({
      color: 0xeef3f8,
      metalness: 0.95,
      roughness: 0.14,
    });

    // 1. Primary brushed-steel oval conveyor tube rail
    const trackCurve = buildStadiumCurvePath(HALF_STRAIGHT, TRACK_RADIUS, RAIL_Y);
    const railTubeGeo = new THREE.TubeGeometry(trackCurve, 128, 0.075, 14, true);
    const railTube = new THREE.Mesh(railTubeGeo, steelMat);
    rackStructure.add(railTube);

    // 2. Upper dark steel chain guide flange rail
    const upperTrackCurve = buildStadiumCurvePath(
      HALF_STRAIGHT,
      TRACK_RADIUS,
      RAIL_Y + 0.16
    );
    const upperRailGeo = new THREE.TubeGeometry(
      upperTrackCurve,
      108,
      0.04,
      10,
      true
    );
    const upperRail = new THREE.Mesh(upperRailGeo, darkSteelMat);
    rackStructure.add(upperRail);

    // 3. Overhead cross-tie beams uniting the twin stanchions
    const topCrossGeo = new THREE.BoxGeometry(HALF_STRAIGHT * 2 + 0.36, 0.12, 0.16);
    const topCross = new THREE.Mesh(topCrossGeo, darkSteelMat);
    topCross.position.set(0, RAIL_Y + 0.2, 0);
    rackStructure.add(topCross);

    const sideStrutGeo = new THREE.CylinderGeometry(
      0.038,
      0.038,
      TRACK_RADIUS * 2,
      12
    );
    sideStrutGeo.rotateX(Math.PI / 2);
    const leftStrut = new THREE.Mesh(sideStrutGeo, steelMat);
    leftStrut.position.set(-HALF_STRAIGHT, RAIL_Y + 0.13, 0);
    const rightStrut = new THREE.Mesh(sideStrutGeo, steelMat);
    rightStrut.position.set(HALF_STRAIGHT, RAIL_Y + 0.13, 0);
    rackStructure.add(leftStrut, rightStrut);

    // 4. Twin grounded A-frame support stanchions & bolted cast-iron feet (flush at y = 0)
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.098, RAIL_Y + 0.24, 18);
    const footPlateGeo = new THREE.CylinderGeometry(0.42, 0.46, 0.09, 24);
    const collarGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.2, 16);
    const braceGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.25, 10);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const g = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
      g.addColorStop(0, 'rgba(38, 30, 20, 0.32)');
      g.addColorStop(0.6, 'rgba(38, 30, 20, 0.1)');
      g.addColorStop(1, 'rgba(38, 30, 20, 0)');
      sCtx.fillStyle = g;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const contactTex = new THREE.CanvasTexture(shadowCanvas);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
    });
    const contactGeo = new THREE.PlaneGeometry(1.8, 1.25);
    contactGeo.rotateX(-Math.PI / 2);

    [-HALF_STRAIGHT, HALF_STRAIGHT].forEach((xPos) => {
      const pole = new THREE.Mesh(poleGeo, darkSteelMat);
      pole.position.set(xPos, (RAIL_Y + 0.24) / 2, 0);
      rackStructure.add(pole);

      const foot = new THREE.Mesh(footPlateGeo, darkSteelMat);
      foot.position.set(xPos, 0.045, 0);
      rackStructure.add(foot);

      const topCollar = new THREE.Mesh(collarGeo, brassMat);
      topCollar.position.set(xPos, RAIL_Y + 0.13, 0);
      rackStructure.add(topCollar);

      const braceF = new THREE.Mesh(braceGeo, steelMat);
      braceF.position.set(xPos, RAIL_Y - 0.3, 0.48);
      braceF.rotation.x = 0.72;
      const braceB = new THREE.Mesh(braceGeo, steelMat);
      braceB.position.set(xPos, RAIL_Y - 0.3, -0.48);
      braceB.rotation.x = -0.72;
      rackStructure.add(braceF, braceB);

      const shadowDisc = new THREE.Mesh(contactGeo, contactMat);
      shadowDisc.position.set(xPos, 0.005, 0);
      rackStructure.add(shadowDisc);
    });

    const wideShadowGeo = new THREE.PlaneGeometry(10.0, 4.6);
    wideShadowGeo.rotateX(-Math.PI / 2);
    const wideShadowMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const wideShadow = new THREE.Mesh(wideShadowGeo, wideShadowMat);
    wideShadow.position.set(0, 0.002, 0);
    rackStructure.add(wideShadow);

    // 5. Industrial Motor Drive Box + Spinning Brass Sprocket on Right Crown
    const motorHousing = new THREE.Group();
    motorHousing.position.set(HALF_STRAIGHT, RAIL_Y + 0.48, 0);
    const motorBodyGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.62, 20);
    motorBodyGeo.rotateZ(Math.PI / 2);
    const motorBody = new THREE.Mesh(motorBodyGeo, enamelMat);
    motorHousing.add(motorBody);

    const stopCapGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.09, 14);
    const stopCap = new THREE.Mesh(stopCapGeo, redButtonMat);
    stopCap.position.set(0.16, 0.25, 0.09);
    motorHousing.add(stopCap);
    rackStructure.add(motorHousing);

    const sprocketGroup = new THREE.Group();
    sprocketGroup.position.set(HALF_STRAIGHT, RAIL_Y + 0.13, 0);
    const sprocketHubGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.09, 24);
    const sprocketHub = new THREE.Mesh(sprocketHubGeo, brassMat);
    sprocketGroup.add(sprocketHub);
    const toothGeo = new THREE.BoxGeometry(0.09, 0.08, 0.16);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, darkSteelMat);
      tooth.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
      tooth.rotation.y = -a;
      sprocketGroup.add(tooth);
    }
    rackStructure.add(sprocketGroup);

    // 6. Instanced Conveyor Trolley Chain Links
    const LINK_COUNT = 54;
    const linkGeo = new THREE.BoxGeometry(0.12, 0.1, 0.12);
    const linkInstanced = new THREE.InstancedMesh(linkGeo, steelMat, LINK_COUNT);
    linkInstanced.frustumCulled = false;
    rackStructure.add(linkInstanced);

    // =========================================================================
    // IRL CLEAR PLASTIC GARMENT SLEEVE + PURCHASED CLOTHING INSIDE + LOGO + TAG
    // =========================================================================
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.06, 0.05),
      new THREE.Vector3(0, 0.1, 0),
      new THREE.Vector3(0, 0.05, -0.06),
      new THREE.Vector3(0, -0.06, -0.02),
      new THREE.Vector3(0, -0.2, 0),
    ]);
    const hookTubeGeo = new THREE.TubeGeometry(hookCurve, 18, 0.015, 8, false);
    const hangerBarGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.24, 10);
    hangerBarGeo.rotateZ(Math.PI / 2);
    const hangerShoulderL = new THREE.CylinderGeometry(0.013, 0.013, 0.68, 8);
    const clipGeo = new THREE.BoxGeometry(0.068, 0.105, 0.054);
    const swivelGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.068, 12);

    // Clear poly garment sleeve front/back & interior clothing layers (1.46 x 1.94 world units)
    const sleevePlaneGeo = new THREE.PlaneGeometry(1.46, 1.94);
    const interiorPlaneGeo = new THREE.PlaneGeometry(1.44, 1.92);

    // Physical braided hang-cord running from hanger neck over shoulder to attached green tag
    const tagCordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, -0.02, 0.03),
      new THREE.Vector3(0.24, -0.10, 0.095),
      new THREE.Vector3(0.45, -0.20, 0.125),
      new THREE.Vector3(0.57, -0.34, 0.125),
    ]);
    const tagCordGeo = new THREE.TubeGeometry(tagCordCurve, 16, 0.0085, 6, false);
    const tagCordMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.75,
      metalness: 0.05,
    });
    const tagPinRingGeo = new THREE.TorusGeometry(0.032, 0.008, 8, 16);

    // Physically attached mint-green dry-cleaner order hang-tag (0.84 x 1.12 world units)
    const cardGeo = new THREE.BoxGeometry(0.84, 1.12, 0.024);
    const cardEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x16b864,
      roughness: 0.45,
      metalness: 0.08,
    });
    const hitProxyGeo = new THREE.BoxGeometry(1.52, 2.02, 0.18);
    const tagHitProxyGeo = new THREE.BoxGeometry(0.94, 1.24, 0.16);
    const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });

    const maxAniso = isMobile ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const cardTexW = isMobile ? 256 : 512;
    const cardTexH = isMobile ? 512 : 1024;
    const polyFrontW = isMobile ? 384 : 768;
    const polyFrontH = isMobile ? 768 : 1536;
    const polyBackW = isMobile ? 256 : 512;
    const polyBackH = isMobile ? 512 : 1024;

    // Shared Rear & Front Clear Polythene Garment Sleeve Textures (with user TheWclubbiggs mascot logo)
    const polyBackCanvas = document.createElement('canvas');
    polyBackCanvas.width = polyBackW;
    polyBackCanvas.height = polyBackH;
    paintPolySleeveBackCanvas(polyBackCanvas);
    const polyBackTex = new THREE.CanvasTexture(polyBackCanvas);
    polyBackTex.colorSpace = THREE.SRGBColorSpace;
    polyBackTex.generateMipmaps = !isMobile;
    polyBackTex.minFilter = isMobile ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    polyBackTex.needsUpdate = true;

    const polyBackMat = new THREE.MeshBasicMaterial({
      map: polyBackTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const polyFrontCanvas = document.createElement('canvas');
    polyFrontCanvas.width = polyFrontW;
    polyFrontCanvas.height = polyFrontH;
    paintPolySleeveFrontCanvas(polyFrontCanvas, getCachedBrandMascotLogo());
    const polyFrontTex = new THREE.CanvasTexture(polyFrontCanvas);
    polyFrontTex.colorSpace = THREE.SRGBColorSpace;
    polyFrontTex.minFilter = isMobile ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    polyFrontTex.magFilter = THREE.LinearFilter;
    polyFrontTex.generateMipmaps = !isMobile;
    polyFrontTex.anisotropy = maxAniso;
    polyFrontTex.needsUpdate = true;

    const polyFrontMat = new THREE.MeshPhysicalMaterial({
      map: polyFrontTex,
      transparent: true,
      opacity: 1.0,
      roughness: 0.14,
      metalness: 0.04,
      clearcoat: isMobile ? 0.35 : 1.0,
      clearcoatRoughness: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const cardsContainer = new THREE.Group();
    scene.add(cardsContainer);

    const cardRigs = new Map<string, CardRig>();
    const clickableProxies: THREE.Mesh[] = [];

    // Sequential hydration queue so mobile never decodes 11 multi-MB orders simultaneously
    const hydrationQueue: Array<{
      order: RackOrderCard;
      garmentCanvas: HTMLCanvasElement;
      garmentTex: THREE.CanvasTexture;
    }> = [];
    let isHydratingQueue = false;

    const drainHydrationQueue = () => {
      if (isHydratingQueue || disposed) return;
      const next = hydrationQueue.shift();
      if (!next) return;
      isHydratingQueue = true;

      const { order, garmentCanvas, garmentTex } = next;
      const runItems = async () => {
        const map = new Map<string, HTMLImageElement>();
        for (const id of order.itemIds) {
          if (disposed || garmentCanvas.width === 0) return;
          const img = await loadWardrobeItemImage(id);
          if (img) map.set(id, img);
        }
        if (disposed || garmentCanvas.width === 0) return;
        paintGarmentInteriorCanvas(garmentCanvas, order, map);
        garmentTex.needsUpdate = true;
      };

      runItems()
        .catch(() => {})
        .finally(() => {
          isHydratingQueue = false;
          if (!disposed && hydrationQueue.length > 0) {
            hydrationTimerId = window.setTimeout(
              drainHydrationQueue,
              isMobile ? 45 : 16
            );
          }
        });
    };

    const hydrateOrderGarmentImages = (
      order: RackOrderCard,
      garmentCanvas: HTMLCanvasElement,
      garmentTex: THREE.CanvasTexture
    ) => {
      const initialMap = new Map<string, HTMLImageElement>();
      order.itemIds.forEach((id) => {
        const cached = getCachedWardrobeItemImage(id);
        if (cached) initialMap.set(id, cached);
      });
      paintGarmentInteriorCanvas(garmentCanvas, order, initialMap);
      garmentTex.needsUpdate = true;

      if (order.itemIds.length === 0) return;
      hydrationQueue.push({ order, garmentCanvas, garmentTex });
      drainHydrationQueue();
    };

    const rebuildCardList = () => {
      const list = ordersRef.current;
      const liveIds = new Set(list.map((o) => o.id));

      for (const [id, rig] of cardRigs.entries()) {
        if (!liveIds.has(id)) {
          cardsContainer.remove(rig.hangerGroup);
          const tagCanvas = rig.texture.image as HTMLCanvasElement | undefined;
          const gCanvas = rig.garmentTex.image as HTMLCanvasElement | undefined;
          rig.texture.dispose();
          rig.material.dispose();
          rig.garmentTex.dispose();
          rig.garmentMat.dispose();
          releaseCanvas(tagCanvas);
          releaseCanvas(gCanvas);
          cardRigs.delete(id);
        }
      }

      clickableProxies.length = 0;

      list.forEach((order, index) => {
        const existing = cardRigs.get(order.id);
        const basePhase = index / Math.max(1, list.length);
        const itemIdsKey = `${order.colorwayId}:${order.itemIds.join(',')}`;
        const ticketPaintKey = `${order.logisticsStage}|${order.shippingStatus}|${order.eta}|${order.title}|${order.signatureDataUrl ? 'sig' : ''}`;

        if (existing) {
          existing.basePhase = basePhase;
          if (existing.ticketPaintKey !== ticketPaintKey) {
            const stageChanged = existing.logisticsStage !== order.logisticsStage;
            existing.logisticsStage = order.logisticsStage;
            existing.ticketPaintKey = ticketPaintKey;
            const canvas = existing.texture.image as HTMLCanvasElement;
            paintOrderCardCanvas(canvas, order, existing.sigImage);
            existing.texture.needsUpdate = true;
            if (stageChanged) existing.swingVel += 2.6;
          }
          if (existing.itemIdsKey !== itemIdsKey) {
            existing.itemIdsKey = itemIdsKey;
            const gCanvas = existing.garmentTex.image as HTMLCanvasElement;
            hydrateOrderGarmentImages(order, gCanvas, existing.garmentTex);
          }
          clickableProxies.push(existing.tagHitProxy, existing.hitProxy);
          return;
        }

        // 1. Mint-Green Order Hang-Tag Texture (adaptive resolution for mobile memory safety)
        const canvas = document.createElement('canvas');
        canvas.width = cardTexW;
        canvas.height = cardTexH;
        paintOrderCardCanvas(canvas, order);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = isMobile ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = !isMobile;
        texture.anisotropy = maxAniso;
        texture.needsUpdate = true;

        if (order.signatureDataUrl) {
          const sigImg = new Image();
          sigImg.onload = () => {
            if (disposed || canvas.width === 0) return;
            const rigRef = cardRigs.get(order.id);
            if (rigRef) rigRef.sigImage = sigImg;
            paintOrderCardCanvas(canvas, order, sigImg);
            texture.needsUpdate = true;
          };
          sigImg.src = order.signatureDataUrl;
        }

        const faceMat = new THREE.MeshBasicMaterial({
          map: texture,
          toneMapped: false,
        });

        // 2. Per-Order Purchased Clothing Interior Texture (adaptive resolution for mobile safety)
        const garmentCanvas = document.createElement('canvas');
        garmentCanvas.width = cardTexW;
        garmentCanvas.height = cardTexH;
        const garmentTex = new THREE.CanvasTexture(garmentCanvas);
        garmentTex.colorSpace = THREE.SRGBColorSpace;
        garmentTex.minFilter = isMobile ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
        garmentTex.magFilter = THREE.LinearFilter;
        garmentTex.generateMipmaps = !isMobile;
        garmentTex.anisotropy = maxAniso;
        hydrateOrderGarmentImages(order, garmentCanvas, garmentTex);

        const garmentMat = new THREE.MeshBasicMaterial({
          map: garmentTex,
          transparent: true,
          alphaTest: 0.04,
          side: THREE.DoubleSide,
          toneMapped: false,
        });

        const hangerGroup = new THREE.Group();

        const hookMesh = new THREE.Mesh(hookTubeGeo, chromeWireMat);
        hangerGroup.add(hookMesh);

        const swivelMesh = new THREE.Mesh(swivelGeo, brassMat);
        swivelMesh.position.y = -0.2;
        hangerGroup.add(swivelMesh);

        const pendulumGroup = new THREE.Group();
        pendulumGroup.position.y = -0.22;
        hangerGroup.add(pendulumGroup);

        // Wide IRL dry-cleaner wire hanger arms + trouser crossbar
        const bar = new THREE.Mesh(hangerBarGeo, chromeWireMat);
        bar.position.y = -0.25;
        pendulumGroup.add(bar);

        const leftArm = new THREE.Mesh(hangerShoulderL, chromeWireMat);
        leftArm.position.set(-0.31, -0.13, 0);
        leftArm.rotation.z = -1.2;
        const rightArm = new THREE.Mesh(hangerShoulderL, chromeWireMat);
        rightArm.position.set(0.31, -0.13, 0);
        rightArm.rotation.z = 1.2;
        pendulumGroup.add(leftArm, rightArm);

        const clipL = new THREE.Mesh(clipGeo, brassMat);
        clipL.position.set(-0.42, -0.28, 0);
        const clipR = new THREE.Mesh(clipGeo, brassMat);
        clipR.position.set(0.42, -0.28, 0);
        pendulumGroup.add(clipL, clipR);

        // Composite Garment Sleeve + Clothing Inside + Attached Mint-Green Order Tag
        const sleeveGroup = new THREE.Group();
        pendulumGroup.add(sleeveGroup);

        // Rear translucent poly bag sheet
        const backPolyMesh = new THREE.Mesh(sleevePlaneGeo, polyBackMat);
        backPolyMesh.position.set(0, -1.06, -0.044);
        backPolyMesh.renderOrder = 1;
        sleeveGroup.add(backPolyMesh);

        // Actual purchased clothing & accessories hanging INSIDE the clear sleeve
        const interiorMesh = new THREE.Mesh(interiorPlaneGeo, garmentMat);
        interiorMesh.position.set(0, -1.06, 0);
        interiorMesh.renderOrder = 2;
        if (!isLowPowerGl) {
          interiorMesh.castShadow = true;
        }
        sleeveGroup.add(interiorMesh);

        // Front clear plastic dry-cleaner sleeve with specular crinkles & TheWclubbiggs mascot logo
        const frontPolyMesh = new THREE.Mesh(sleevePlaneGeo, polyFrontMat);
        frontPolyMesh.position.set(0, -1.06, 0.048);
        frontPolyMesh.renderOrder = 3;
        sleeveGroup.add(frontPolyMesh);

        // 3D Braided cord + brass eyelet pin physically attaching the mint-green tag to the hanger/sleeve
        const cordMesh = new THREE.Mesh(tagCordGeo, tagCordMat);
        cordMesh.renderOrder = 4;
        sleeveGroup.add(cordMesh);

        const pinRingMesh = new THREE.Mesh(tagPinRingGeo, brassMat);
        pinRingMesh.position.set(0.57, -0.36, 0.125);
        pinRingMesh.rotation.y = -0.06;
        pinRingMesh.renderOrder = 4;
        sleeveGroup.add(pinRingMesh);

        // Physically attached mint-green order hang-tag dangling at the upper-right flank of the sleeve
        const cardMesh = new THREE.Mesh(cardGeo, [
          cardEdgeMat,
          cardEdgeMat,
          cardEdgeMat,
          cardEdgeMat,
          faceMat,
          faceMat,
        ]);
        cardMesh.position.set(0.58, -0.9, 0.122);
        cardMesh.rotation.set(0, -0.06, -0.045);
        cardMesh.renderOrder = 5;
        if (!isLowPowerGl) {
          cardMesh.castShadow = true;
          cardMesh.receiveShadow = true;
        }
        sleeveGroup.add(cardMesh);

        // Dedicated Layer-1 Raycast Hit Proxies (click tag for tag close-up, click sleeve for full sleeve)
        const tagHitProxy = new THREE.Mesh(tagHitProxyGeo, hitProxyMat);
        tagHitProxy.position.set(0.58, -0.9, 0.14);
        tagHitProxy.layers.set(1);
        tagHitProxy.userData.orderId = order.id;
        tagHitProxy.userData.hitPart = 'tag';
        sleeveGroup.add(tagHitProxy);

        const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
        hitProxy.position.set(0, -1.06, 0);
        hitProxy.layers.set(1);
        hitProxy.userData.orderId = order.id;
        hitProxy.userData.hitPart = 'sleeve';
        sleeveGroup.add(hitProxy);

        cardsContainer.add(hangerGroup);
        clickableProxies.push(tagHitProxy, hitProxy);

        cardRigs.set(order.id, {
          orderId: order.id,
          logisticsStage: order.logisticsStage,
          ticketPaintKey,
          itemIdsKey,
          hangerGroup,
          pendulumGroup,
          sleeveGroup,
          cardMesh,
          hitProxy,
          tagHitProxy,
          texture,
          material: faceMat,
          garmentTex,
          garmentMat,
          swingAngle: 0,
          swingVel: roarBoostRef.current > 0 ? 1.8 : 0,
          basePhase,
          sigImage: null,
        });
      });
    };

    syncRigsRef.current = rebuildCardList;
    rebuildCardList();

    // Load & white-key the uploaded TheWclubbiggs mascot logo onto the shared clear sleeve front texture
    loadKeyedBrandMascotLogo().then((logoCanvas) => {
      if (disposed || !logoCanvas) return;
      paintPolySleeveFrontCanvas(polyFrontCanvas, logoCanvas);
      polyFrontTex.needsUpdate = true;
    });

    // Repaint all tickets & garment sleeve branding once Caveat & Space Mono web fonts finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        paintPolySleeveFrontCanvas(polyFrontCanvas, getCachedBrandMascotLogo());
        polyFrontTex.needsUpdate = true;
        for (const order of ordersRef.current) {
          const rig = cardRigs.get(order.id);
          if (rig) {
            const canvas = rig.texture.image as HTMLCanvasElement;
            paintOrderCardCanvas(canvas, order, rig.sigImage);
            rig.texture.needsUpdate = true;

            const gCanvas = rig.garmentTex.image as HTMLCanvasElement;
            const imgMap = new Map<string, HTMLImageElement>();
            order.itemIds.forEach((id) => {
              const img = getCachedWardrobeItemImage(id);
              if (img) imgMap.set(id, img);
            });
            paintGarmentInteriorCanvas(gCanvas, order, imgMap);
            rig.garmentTex.needsUpdate = true;
          }
        }
      });
    }

    let isPortraitViewport = false;
    camera.position.set(0, 2.55, 8.9);
    _camLookCurrent.set(0, 1.72, 0);
    camera.lookAt(_camLookCurrent);

    // Responsive sizing (camera position smoothly animates between overview & ticket zoom in tick())
    const updateSize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      isPortraitViewport = camera.aspect < 1.05;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    // =========================================================================
    // POINTER DRAG-TO-SPIN + WHEEL + LAYER-1 RAYCAST CLICK TO FOCUS CARD
    // =========================================================================
    let isDragging = false;
    let dragAxisLocked: 'none' | 'horizontal' | 'vertical' = 'none';
    let dragMoved = false;
    let startClientX = 0;
    let startClientY = 0;
    let lastClientX = 0;
    let lastDragTime = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      isDragging = true;
      dragMoved = false;
      startClientX = e.clientX;
      startClientY = e.clientY;
      lastClientX = e.clientX;
      lastDragTime = performance.now();
      // Mouse locks immediately for snappy desktop spin; touch waits to see if user is scrolling vertically
      dragAxisLocked = e.pointerType === 'touch' ? 'none' : 'horizontal';
      if (dragAxisLocked === 'horizontal') {
        targetPhaseRef.current = null;
        rackVelRef.current = 0;
        renderer.domElement.setPointerCapture(e.pointerId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || dragAxisLocked === 'vertical') return;
      const totalDx = e.clientX - startClientX;
      const totalDy = e.clientY - startClientY;

      if (dragAxisLocked === 'none') {
        // Yield immediately to native vertical page scroll when vertical swipe dominates
        if (Math.abs(totalDy) > 6 && Math.abs(totalDy) >= Math.abs(totalDx)) {
          dragAxisLocked = 'vertical';
          isDragging = false;
          return;
        }
        if (Math.abs(totalDx) > 8 && Math.abs(totalDx) > Math.abs(totalDy) * 1.2) {
          dragAxisLocked = 'horizontal';
          targetPhaseRef.current = null;
          rackVelRef.current = 0;
          lastClientX = e.clientX;
          lastDragTime = performance.now();
          try {
            renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors on touch cancel
          }
        } else {
          return;
        }
      }

      const dx = e.clientX - lastClientX;
      if (Math.abs(totalDx) > 4) dragMoved = true;
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastDragTime) / 1000);
      const dPhase = dx / 880;
      rackPhaseRef.current = ((rackPhaseRef.current + dPhase) % 1 + 1) % 1;
      rackVelRef.current = rackVelRef.current * 0.45 + (dPhase / dt) * 0.55;
      lastClientX = e.clientX;
      lastDragTime = now;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) {
        dragAxisLocked = 'none';
        return;
      }
      const wasVertical = dragAxisLocked === 'vertical';
      isDragging = false;
      dragAxisLocked = 'none';
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }

      if (!dragMoved && !wasVertical) {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.layers.set(1);
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObjects(clickableProxies, false);
        if (hits.length > 0) {
          const hitOrderId = hits[0].object.userData.orderId as
            | string
            | undefined;
          const hitPart = (hits[0].object.userData.hitPart as RackZoomFocus) || 'sleeve';
          if (hitOrderId) {
            const alreadyFocusedSamePart =
              isZoomedRef.current &&
              hitOrderId === activeIdRef.current &&
              zoomFocusRef.current === hitPart;
            if (alreadyFocusedSamePart) {
              // Clicking the already-zoomed part pulls back to full rack view
              onZoomChangeRef.current(false);
            } else {
              onSelectRef.current(hitOrderId);
              onZoomFocusChangeRef.current?.(hitPart);
              onZoomChangeRef.current(true);
              const idx = ordersRef.current.findIndex((o) => o.id === hitOrderId);
              if (idx !== -1) {
                const cardBase = idx / Math.max(1, ordersRef.current.length);
                targetPhaseRef.current = ((1 - cardBase) % 1 + 1) % 1;
              }
            }
          }
        } else if (isZoomedRef.current) {
          // Clicking empty background space zooms back out to the full rack
          onZoomChangeRef.current(false);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      // Let vertical wheel/trackpad scrolling move the page up & down without fighting the 3D rack.
      // Only horizontal trackpad swipes (or Shift+wheel) spin the conveyor.
      const isHorizontalIntent =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 || e.shiftKey;
      if (!isHorizontalIntent) return;
      const delta = e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 1) return;
      targetPhaseRef.current = null;
      rackVelRef.current = Math.max(
        -0.45,
        Math.min(0.45, rackVelRef.current + delta * 0.00028)
      );
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    if (!isLowPowerGl) {
      renderer.compile(scene, camera);
    }

    let rafId = 0;
    let timerId: number | null = null;
    let lastTs = performance.now();
    let prevRackSpeed = 0;
    let lastReportedFrontId = activeIdRef.current;

    const afterDraw = createAfterDraw(
      renderer.getContext(),
      () => disposed,
      (id) => {
        timerId = id;
      }
    );

    let isInViewport = true;
    let lastRenderAt = 0;

    const tick = () => {
      rafId = 0;
      if (disposed || document.hidden || !isInViewport) {
        return;
      }

      const now = performance.now();
      const isCalmState =
        !isDragging &&
        targetPhaseRef.current === null &&
        Math.abs(rackVelRef.current) < 0.008 &&
        Math.abs(roarBoostRef.current) < 0.02;
      if (!isSoftwareGl && isCalmState && now - lastRenderAt < 32) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      lastRenderAt = now;
      const elapsed = now * 0.001;

      roarBoostRef.current = THREE.MathUtils.damp(
        roarBoostRef.current,
        0,
        2.8,
        dt
      );

      let frameSpeed = 0;

      if (!isDragging) {
        if (targetPhaseRef.current !== null && roarBoostRef.current < 0.08) {
          let diff = targetPhaseRef.current - rackPhaseRef.current;
          if (diff > 0.5) diff -= 1;
          if (diff < -0.5) diff += 1;
          if (Math.abs(diff) < 0.0015) {
            rackPhaseRef.current = targetPhaseRef.current;
            targetPhaseRef.current = null;
            onFocusSettledRef.current?.();
          } else {
            const step = diff * (1 - Math.exp(-6.2 * dt));
            rackPhaseRef.current =
              ((rackPhaseRef.current + step) % 1 + 1) % 1;
            frameSpeed = step / Math.max(0.001, dt);
          }
        } else {
          // Pause conveyor drift while zoomed in reading a ticket
          const baseMotorSpeed =
            isSpinningRef.current && !isZoomedRef.current && !reducedMotion
              ? 0.036 * spinDirRef.current
              : 0;
          const totalSpeed =
            baseMotorSpeed +
            rackVelRef.current +
            roarBoostRef.current * spinDirRef.current;

          rackPhaseRef.current =
            ((rackPhaseRef.current + totalSpeed * dt) % 1 + 1) % 1;
          rackVelRef.current = THREE.MathUtils.damp(rackVelRef.current, 0, 3.8, dt);
          frameSpeed = totalSpeed;
        }
      } else {
        frameSpeed = rackVelRef.current;
      }

      const rackAccel = (frameSpeed - prevRackSpeed) / Math.max(0.008, dt);
      prevRackSpeed = frameSpeed;

      sprocketGroup.rotation.y -= frameSpeed * dt * Math.PI * 12;

      for (let i = 0; i < LINK_COUNT; i++) {
        const u = (i / LINK_COUNT + rackPhaseRef.current) % 1;
        sampleStadiumTrack(u, HALF_STRAIGHT, TRACK_RADIUS, RAIL_Y, _pos, _tan);
        _dummy.position.copy(_pos);
        _dummy.position.y += 0.035;
        _dummy.rotation.set(0, Math.atan2(-_tan.z, _tan.x), 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        linkInstanced.setMatrixAt(i, _dummy.matrix);
      }
      linkInstanced.instanceMatrix.needsUpdate = true;

      let closestDistToFront = Infinity;
      let frontMostId = lastReportedFrontId;

      for (const rig of cardRigs.values()) {
        const u = ((rig.basePhase + rackPhaseRef.current) % 1 + 1) % 1;
        sampleStadiumTrack(u, HALF_STRAIGHT, TRACK_RADIUS, RAIL_Y, _pos, _tan);

        rig.hangerGroup.position.copy(_pos);

        // Face cleanly outward along normal (-tan.z, 0, tan.x) so front straight faces +Z viewer
        const outwardAngle = Math.atan2(-_tan.z, _tan.x);
        rig.hangerGroup.rotation.y = outwardAngle;

        const distFront = Math.hypot(_pos.x, _pos.z - TRACK_RADIUS);
        if (distFront < closestDistToFront) {
          closestDistToFront = distFront;
          frontMostId = rig.orderId;
        }

        const targetSway = THREE.MathUtils.clamp(-rackAccel * 0.075, -0.32, 0.32);
        const springForce = (targetSway - rig.swingAngle) * 18.0;
        rig.swingVel += springForce * dt;
        rig.swingVel *= Math.exp(-3.4 * dt);
        rig.swingAngle += rig.swingVel * dt;

        const breeze = reducedMotion
          ? 0
          : Math.sin(elapsed * 1.85 + rig.basePhase * Math.PI * 6) * 0.024;

        // Subtle spotlight pop for front-center active ticket; hold dead-flat when zoomed for pixel-crisp reading
        const isFront = rig.orderId === activeIdRef.current && distFront < 1.1;
        const holdFlat = isFront && isZoomedRef.current;

        if (holdFlat) {
          rig.pendulumGroup.rotation.z = THREE.MathUtils.damp(
            rig.pendulumGroup.rotation.z,
            0,
            14,
            dt
          );
          rig.pendulumGroup.rotation.x = THREE.MathUtils.damp(
            rig.pendulumGroup.rotation.x,
            0,
            14,
            dt
          );
        } else {
          rig.pendulumGroup.rotation.z = rig.swingAngle + breeze;
          rig.pendulumGroup.rotation.x =
            Math.abs(frameSpeed) * 0.12 +
            (reducedMotion
              ? 0
              : Math.cos(elapsed * 1.4 + rig.basePhase * Math.PI * 4) * 0.014);
        }

        const s = isFront ? (isZoomedRef.current ? 1.04 : 1.06) : 1.0;
        _targetScale.set(s, s, 1);
        rig.sleeveGroup.scale.lerp(_targetScale, 1 - Math.exp(-8 * dt));
        rig.sleeveGroup.position.z = THREE.MathUtils.damp(
          rig.sleeveGroup.position.z,
          isFront ? 0.16 : 0,
          8,
          dt
        );
      }

      if (
        !isZoomedRef.current &&
        frontMostId &&
        cardRigs.has(frontMostId) &&
        frontMostId !== lastReportedFrontId &&
        targetPhaseRef.current === null
      ) {
        lastReportedFrontId = frontMostId;
        onSelectRef.current(frontMostId);
      }

      // Smooth cinematic dolly between full-rack overview, garment sleeve inspection, and attached tag close-up
      if (isZoomedRef.current) {
        if (zoomFocusRef.current === 'tag') {
          const tagZoomZ = isPortraitViewport ? 5.1 : 4.25;
          _camPosTarget.set(0.6, 2.38, tagZoomZ);
          _camLookTarget.set(0.6, 2.36, TRACK_RADIUS + 0.28);
        } else {
          const sleeveZoomZ = isPortraitViewport ? 6.85 : 5.55;
          _camPosTarget.set(0.18, 2.26, sleeveZoomZ);
          _camLookTarget.set(0.18, 2.22, TRACK_RADIUS + 0.16);
        }
      } else {
        const overviewZ = isPortraitViewport ? 11.4 : 8.95;
        _camPosTarget.set(0, isPortraitViewport ? 2.68 : 2.52, overviewZ);
        _camLookTarget.set(0, isPortraitViewport ? 1.82 : 1.78, 0);
      }
      const camLambda = reducedMotion ? 20 : 6.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, camLambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, camLambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, camLambda, dt);
      _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, camLambda, dt);
      _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, camLambda, dt);
      _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, camLambda, dt);
      camera.lookAt(_camLookCurrent);

      renderer.render(scene, camera);

      if (document.hidden) {
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries[0]?.isIntersecting ?? true;
              isInViewport = visible;
              if (!visible) {
                cancelAnimationFrame(rafId);
                rafId = 0;
                if (timerId !== null) {
                  clearTimeout(timerId);
                  timerId = null;
                }
              } else if (!disposed && !document.hidden && rafId === 0) {
                lastTs = performance.now();
                rafId = requestAnimationFrame(tick);
              }
            },
            { threshold: 0.01 }
          )
        : null;
    io?.observe(container);

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
      } else if (isInViewport) {
        lastTs = performance.now();
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      io?.disconnect();
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      if (hydrationTimerId !== null) clearTimeout(hydrationTimerId);
      ro.disconnect();

      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );

      hydrationQueue.length = 0;
      syncRigsRef.current = null;

      for (const rig of cardRigs.values()) {
        const tagCanvas = rig.texture.image as HTMLCanvasElement | undefined;
        const gCanvas = rig.garmentTex.image as HTMLCanvasElement | undefined;
        rig.texture.dispose();
        rig.material.dispose();
        rig.garmentTex.dispose();
        rig.garmentMat.dispose();
        releaseCanvas(tagCanvas);
        releaseCanvas(gCanvas);
      }
      cardRigs.clear();

      railTubeGeo.dispose();
      upperRailGeo.dispose();
      topCrossGeo.dispose();
      sideStrutGeo.dispose();
      poleGeo.dispose();
      footPlateGeo.dispose();
      collarGeo.dispose();
      braceGeo.dispose();
      contactGeo.dispose();
      wideShadowGeo.dispose();
      motorBodyGeo.dispose();
      stopCapGeo.dispose();
      sprocketHubGeo.dispose();
      toothGeo.dispose();
      linkGeo.dispose();
      hookTubeGeo.dispose();
      hangerBarGeo.dispose();
      hangerShoulderL.dispose();
      clipGeo.dispose();
      swivelGeo.dispose();
      sleevePlaneGeo.dispose();
      interiorPlaneGeo.dispose();
      tagCordGeo.dispose();
      tagPinRingGeo.dispose();
      cardGeo.dispose();
      hitProxyGeo.dispose();
      tagHitProxyGeo.dispose();

      steelMat.dispose();
      darkSteelMat.dispose();
      enamelMat.dispose();
      brassMat.dispose();
      redButtonMat.dispose();
      chromeWireMat.dispose();
      tagCordMat.dispose();
      cardEdgeMat.dispose();
      polyBackMat.dispose();
      polyFrontMat.dispose();
      polyBackTex.dispose();
      polyFrontTex.dispose();
      releaseCanvas(polyBackCanvas);
      releaseCanvas(polyFrontCanvas);
      releaseCanvas(shadowCanvas);
      hitProxyMat.dispose();
      contactMat.dispose();
      wideShadowMat.dispose();
      contactTex.dispose();

      envTarget.dispose();
      const glCanvas = renderer.domElement;
      renderer.dispose();
      releaseCanvas(glCanvas);
      if (glCanvas.parentNode === container) {
        container.removeChild(glCanvas);
      }
    };
  }, []);

  if (contextLost) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6">
        <div className="bg-[#FAF3E1] border-2 border-[#1E1B18] rounded-xl p-6 text-center max-w-sm shadow-[4px_4px_0_#1E1B18]">
          <p className="font-display font-extrabold text-lg text-[#1B1815]">
            3D Dry-Cleaning Rack Paused
          </p>
          <p className="mt-1 text-xs text-[#544B3F]">
            WebGL context is temporarily unavailable in this browser.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-full min-h-[460px] cursor-grab active:cursor-grabbing select-none"
      aria-label="Interactive rotating 3D dry-cleaning conveyor rack ledger of completed orders — click any hanging ticket to zoom in"
    />
  );
};
