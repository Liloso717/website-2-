import * as THREE from 'three';
import { useRichGraphics } from './graphicsDetail';
import { drawPcFeed, type BiggsPost } from './socialScreens';
import { extractCanvasRgbaAndRelease, releaseCanvas } from '../dressup/utils/mobilePerf';

export interface VillaTextures {
  cobblestone: THREE.Texture;
  cobblestoneBump: THREE.Texture;
  gravel: THREE.Texture;
  gravelBump: THREE.Texture;
  lawn: THREE.Texture;
  lawnBump: THREE.Texture;
  concrete: THREE.Texture;
  concreteBump: THREE.Texture;
  oakWood: THREE.Texture;
  oakBump: THREE.Texture;
  walnutWood: THREE.Texture;
  walnutBump: THREE.Texture;
  biggsMonogramWall: THREE.Texture;
  biggsMonogramBump: THREE.Texture;
  biggsNeonSign: THREE.Texture;
  monitorScreen: THREE.CanvasTexture;
  /** Puts his real posts, and the names of his newest videos, on the studio PC */
  paintMonitor: (posts: BiggsPost[], videos: string[]) => void;
  tealZebraFabric: THREE.Texture;
  ribbedTankFabric: THREE.Texture;
  washedDenimFabric: THREE.Texture;
  biggs717Fabric: THREE.Texture;
  sleepZzzSprite: THREE.Texture;
  disposeAll: () => void;
}

function makeCanvas(w: number, h: number, scale = 1): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(64, Math.round(w * scale));
  canvas.height = Math.max(64, Math.round(h * scale));
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }
  return [canvas, ctx];
}

function toStaticTexture(canvas: HTMLCanvasElement, isMobile: boolean, srgb = true, anisotropy = 8): THREE.Texture {
  let tex: THREE.Texture;
  if (isMobile) {
    const baked = extractCanvasRgbaAndRelease(canvas);
    if (baked) {
      const dt = new THREE.DataTexture(baked.data, baked.width, baked.height, THREE.RGBAFormat, THREE.UnsignedByteType);
      dt.flipY = true;
      dt.generateMipmaps = true;
      dt.minFilter = THREE.LinearMipmapLinearFilter;
      dt.magFilter = THREE.LinearFilter;
      tex = dt;
    } else {
      tex = new THREE.CanvasTexture(canvas);
    }
  } else {
    tex = new THREE.CanvasTexture(canvas);
  }
  tex.anisotropy = anisotropy;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function configureRepeat(
  tex: THREE.Texture,
  rx: number,
  ry: number,
  srgb = true,
  anisotropy = 4
): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = anisotropy;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createVillaTextures(isMobile = false): VillaTextures {
  const created: THREE.Texture[] = [];
  // Scale architectural canvases slightly on phones (384px vs 512px -> ~44% less RAM) and halve secondary bump maps
  const archScale = isMobile ? 0.75 : 1;
  const bumpScale = isMobile ? 0.5 : 1;
  const hiResScale = isMobile ? 0.6 : 1;
  const aniso = isMobile ? 4 : 8;
  const bumpAniso = isMobile ? 2 : 8;
  const track = <T extends THREE.Texture>(t: T): T => {
    created.push(t);
    return t;
  };

  // 1. Cobblestone paver driveway (color + bump) matching IMG_4312
  const [cobCanvas, cobCtx] = makeCanvas(512, 512, archScale);
  const [cobBumpCanvas, cobBumpCtx] = makeCanvas(512, 512, bumpScale);
  // Rich detail: cleaner, lighter stone and joints, so the paving reads as stone rather than mud
  const richGround = useRichGraphics();
  cobCtx.fillStyle = richGround ? '#8d857a' : '#554e46';
  cobCtx.fillRect(0, 0, 512, 512);
  cobBumpCtx.fillStyle = '#181818';
  cobBumpCtx.fillRect(0, 0, 512, 512);

  const randCob = seededRand(4312);
  const rows = 16;
  const cols = 8;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const tones = richGround
    ? ['#b9ad9c', '#ab9f8f', '#a2978a', '#c3b7a6', '#978d80', '#b3a695', '#ada08f']
    : ['#a89b8b', '#988c7d', '#8e8374', '#b2a695', '#827769', '#a29584', '#9c8f7f'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 2.5;
      const y = r * rowH + 2.5;
      const w = colW - 5;
      const h = rowH - 5;
      const baseColor = tones[Math.floor(randCob() * tones.length)];
      cobCtx.fillStyle = baseColor;
      cobCtx.beginPath();
      cobCtx.roundRect(x, y, w, h, 3);
      cobCtx.fill();

      // Top chamfer highlight & bottom recessed shadow per stone
      cobCtx.fillStyle = `rgba(255,250,242,${0.1 + randCob() * 0.08})`;
      cobCtx.fillRect(x + 2, y + 1, w - 4, 2.5);
      cobCtx.fillStyle = `rgba(38,32,26,${0.12 + randCob() * 0.06})`;
      cobCtx.fillRect(x + 2, y + h - 3, w - 4, 2.5);

      // Mineral grain speckles
      const speckleCount = isMobile ? 4 : 7;
      for (let s = 0; s < speckleCount; s++) {
        cobCtx.fillStyle = randCob() > 0.5 ? 'rgba(40,35,30,0.13)' : 'rgba(255,250,240,0.11)';
        cobCtx.fillRect(x + randCob() * w, y + randCob() * h, 2, 2);
      }

      const bumpShade = 168 + Math.floor(randCob() * 68);
      cobBumpCtx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
      cobBumpCtx.beginPath();
      cobBumpCtx.roundRect(x, y, w, h, 3);
      cobBumpCtx.fill();
    }
  }
  const cobblestone = track(configureRepeat(toStaticTexture(cobCanvas, isMobile, true, aniso), 4.5, 4.5, true, aniso));
  const cobblestoneBump = track(configureRepeat(toStaticTexture(cobBumpCanvas, isMobile, false, bumpAniso), 4.5, 4.5, false, bumpAniso));

  // 2. Crushed beige/white limestone gravel (color + 3D pebble relief bump)
  const [gravCanvas, gravCtx] = makeCanvas(512, 512, archScale);
  const [gravBumpCanvas, gravBumpCtx] = makeCanvas(512, 512, bumpScale);
  gravCtx.fillStyle = '#bfb6aa';
  gravCtx.fillRect(0, 0, 512, 512);
  gravBumpCtx.fillStyle = '#525252';
  gravBumpCtx.fillRect(0, 0, 512, 512);
  const randGrav = seededRand(7170);
  const pebbleColors = ['#e7e2da', '#d4cdc2', '#bab1a4', '#9e9487', '#f0ece5', '#cac2b6'];
  const pebbleCount = isMobile ? 2200 : 4200;
  const pebbleBoost = isMobile ? 1.15 : 1;
  for (let i = 0; i < pebbleCount; i++) {
    const px = randGrav() * 512;
    const py = randGrav() * 512;
    const rx = (2 + randGrav() * 4.5) * pebbleBoost;
    const ry = (1.5 + randGrav() * 3.5) * pebbleBoost;
    const rot = randGrav() * Math.PI;
    gravCtx.save();
    gravCtx.translate(px, py);
    gravCtx.rotate(rot);
    gravCtx.fillStyle = pebbleColors[Math.floor(randGrav() * pebbleColors.length)];
    gravCtx.beginPath();
    gravCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    gravCtx.fill();
    gravCtx.restore();

    const pb = 145 + Math.floor(randGrav() * 95);
    gravBumpCtx.save();
    gravBumpCtx.translate(px, py);
    gravBumpCtx.rotate(rot);
    gravBumpCtx.fillStyle = `rgb(${pb},${pb},${pb})`;
    gravBumpCtx.beginPath();
    gravBumpCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    gravBumpCtx.fill();
    gravBumpCtx.restore();
  }
  const gravel = track(configureRepeat(toStaticTexture(gravCanvas, isMobile, true, aniso), 3.2, 1.4, true, aniso));
  const gravelBump = track(configureRepeat(toStaticTexture(gravBumpCanvas, isMobile, false, bumpAniso), 3.2, 1.4, false, bumpAniso));

  // 2b. Manicured architectural villa lawn (mower-stripe variation + grass blade stipple & bump)
  const [lawnCanvas, lawnCtx] = makeCanvas(512, 512, bumpScale);
  const [lawnBumpCanvas, lawnBumpCtx] = makeCanvas(512, 512, bumpScale);
  const richLawn = useRichGraphics();
  lawnCtx.fillStyle = richLawn ? '#4a7238' : '#4e6f3d';
  lawnCtx.fillRect(0, 0, 512, 512);
  // Soft alternating estate mower bands
  for (let b = 0; b < 4; b++) {
    lawnCtx.fillStyle = b % 2 === 0 ? (richLawn ? 'rgba(126, 168, 82, 0.36)' : 'rgba(114, 152, 78, 0.22)') : (richLawn ? 'rgba(34, 60, 26, 0.26)' : 'rgba(42, 66, 32, 0.14)');
    lawnCtx.fillRect(0, b * 128, 512, 128);
  }
  lawnBumpCtx.fillStyle = '#808080';
  lawnBumpCtx.fillRect(0, 0, 512, 512);
  const randLawn = seededRand(8821);
  const bladeCount = (isMobile ? 2200 : 4800) * (richLawn ? 2 : 1);
  const grassPalette = ['#5e8247', '#4b6c39', '#6b9150', '#3f5d31', '#779957'];
  for (let i = 0; i < bladeCount; i++) {
    const gx = randLawn() * 512;
    const gy = randLawn() * 512;
    const len = 3 + randLawn() * 6;
    lawnCtx.strokeStyle = grassPalette[Math.floor(randLawn() * grassPalette.length)];
    lawnCtx.lineWidth = 1.2;
    lawnCtx.beginPath();
    lawnCtx.moveTo(gx, gy);
    lawnCtx.lineTo(gx + (randLawn() - 0.5) * 3, gy - len);
    lawnCtx.stroke();

    const gb = 96 + Math.floor(randLawn() * 120);
    lawnBumpCtx.fillStyle = `rgb(${gb},${gb},${gb})`;
    lawnBumpCtx.fillRect(gx, gy, 2, 3);
  }
  const lawn = track(configureRepeat(toStaticTexture(lawnCanvas, isMobile, true, aniso), 2.4, 3.2, true, aniso));
  const lawnBump = track(configureRepeat(toStaticTexture(lawnBumpCanvas, isMobile, false, bumpAniso), 2.4, 3.2, false, bumpAniso));

  // 3. Architectural cast-in-place smooth stucco / panel concrete (albedo + formwork seam bump)
  const [concCanvas, concCtx] = makeCanvas(512, 512, archScale);
  const [concBumpCanvas, concBumpCtx] = makeCanvas(512, 512, bumpScale);
  concCtx.fillStyle = '#dad6ce';
  concCtx.fillRect(0, 0, 512, 512);
  concBumpCtx.fillStyle = '#b8b8b8';
  concBumpCtx.fillRect(0, 0, 512, 512);
  const randConc = seededRand(901);
  // Subtle architectural clouding/mottling across concrete panels
  for (let m = 0; m < 45; m++) {
    const mx = randConc() * 512;
    const my = randConc() * 512;
    const mr = 28 + randConc() * 64;
    const mg = concCtx.createRadialGradient(mx, my, 2, mx, my, mr);
    const bright = randConc() > 0.5;
    mg.addColorStop(0, bright ? 'rgba(255,252,246,0.06)' : 'rgba(92,86,78,0.055)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    concCtx.fillStyle = mg;
    concCtx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  }
  // Fine mineral aggregate texture
  const concSpecks = isMobile ? 2200 : 4200;
  for (let i = 0; i < concSpecks; i++) {
    const x = randConc() * 512;
    const y = randConc() * 512;
    const a = 0.022 + randConc() * 0.042;
    concCtx.fillStyle = randConc() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(74,69,62,${a})`;
    concCtx.fillRect(x, y, 2 + randConc() * 3, 2 + randConc() * 3);
    const cb = 165 + Math.floor((randConc() - 0.5) * 44);
    concBumpCtx.fillStyle = `rgb(${cb},${cb},${cb})`;
    concBumpCtx.fillRect(x, y, 2.5, 2.5);
  }
  // Architectural cast concrete formwork panel seams & subtle tie-rod dimples
  concCtx.strokeStyle = 'rgba(72,68,62,0.13)';
  concCtx.lineWidth = 1.5;
  concBumpCtx.strokeStyle = '#525252';
  concBumpCtx.lineWidth = 2;
  [256].forEach((pos) => {
    concCtx.beginPath();
    concCtx.moveTo(0, pos);
    concCtx.lineTo(512, pos);
    concCtx.moveTo(pos, 0);
    concCtx.lineTo(pos, 512);
    concCtx.stroke();
    concBumpCtx.beginPath();
    concBumpCtx.moveTo(0, pos);
    concBumpCtx.lineTo(512, pos);
    concBumpCtx.moveTo(pos, 0);
    concBumpCtx.lineTo(pos, 512);
    concBumpCtx.stroke();
  });
  [
    [64, 64], [192, 64], [320, 64], [448, 64],
    [64, 192], [192, 192], [320, 192], [448, 192],
    [64, 320], [192, 320], [320, 320], [448, 320],
    [64, 448], [192, 448], [320, 448], [448, 448],
  ].forEach(([tx, ty]) => {
    concCtx.fillStyle = 'rgba(68,64,58,0.16)';
    concCtx.beginPath();
    concCtx.arc(tx, ty, 3, 0, Math.PI * 2);
    concCtx.fill();
    concBumpCtx.fillStyle = '#3c3c3c';
    concBumpCtx.beginPath();
    concBumpCtx.arc(tx, ty, 3.2, 0, Math.PI * 2);
    concBumpCtx.fill();
  });
  const concrete = track(configureRepeat(toStaticTexture(concCanvas, isMobile, true, aniso), 2, 2, true, aniso));
  const concreteBump = track(configureRepeat(toStaticTexture(concBumpCanvas, isMobile, false, bumpAniso), 2, 2, false, bumpAniso));

  // 4. Warm natural oak hardwood floor (color + subtle plank-seam & grain bump)
  const [oakCanvas, oakCtx] = makeCanvas(512, 512, archScale);
  const [oakBumpCanvas, oakBumpCtx] = makeCanvas(512, 512, bumpScale);
  oakCtx.fillStyle = '#bc9266';
  oakCtx.fillRect(0, 0, 512, 512);
  oakBumpCtx.fillStyle = '#cfcfcf';
  oakBumpCtx.fillRect(0, 0, 512, 512);
  const randOak = seededRand(2026);
  const plankCount = 12;
  const plankH = 512 / plankCount;
  const oakTones = ['#c79e71', '#b88e62', '#cfa77b', '#af8458', '#c0976a', '#c39a6d'];
  for (let p = 0; p < plankCount; p++) {
    const y = p * plankH;
    oakCtx.fillStyle = oakTones[Math.floor(randOak() * oakTones.length)];
    oakCtx.fillRect(0, y, 512, plankH - 1.5);
    const bumpBase = 185 + Math.floor(randOak() * 30);
    oakBumpCtx.fillStyle = `rgb(${bumpBase},${bumpBase},${bumpBase})`;
    oakBumpCtx.fillRect(0, y, 512, plankH - 2);
    // Warm top bevel highlight per plank
    oakCtx.fillStyle = 'rgba(255,240,215,0.1)';
    oakCtx.fillRect(0, y + 1, 512, 2);
    // Natural cathedral wood grain fibers
    for (let g = 0; g < 18; g++) {
      oakCtx.strokeStyle = randOak() > 0.45 ? 'rgba(92,58,30,0.13)' : 'rgba(255,232,200,0.11)';
      oakCtx.lineWidth = 0.9 + randOak() * 0.7;
      oakCtx.beginPath();
      const gy = y + 3 + randOak() * (plankH - 6);
      oakCtx.moveTo(0, gy);
      oakCtx.bezierCurveTo(170, gy + (randOak() - 0.5) * 5, 340, gy + (randOak() - 0.5) * 5, 512, gy);
      oakCtx.stroke();
      if (g % 3 === 0) {
        oakBumpCtx.strokeStyle = 'rgba(110,110,110,0.22)';
        oakBumpCtx.lineWidth = 1;
        oakBumpCtx.beginPath();
        oakBumpCtx.moveTo(0, gy);
        oakBumpCtx.lineTo(512, gy);
        oakBumpCtx.stroke();
      }
    }
    // Plank seam line
    oakCtx.fillStyle = 'rgba(66,40,20,0.34)';
    oakCtx.fillRect(0, y + plankH - 1.5, 512, 1.5);
    oakBumpCtx.fillStyle = '#363636';
    oakBumpCtx.fillRect(0, y + plankH - 2, 512, 2);
    const jointX = Math.floor(randOak() * 400) + 40;
    oakCtx.fillRect(jointX, y, 1.5, plankH);
    oakBumpCtx.fillRect(jointX, y, 2, plankH);
  }
  const oakWood = track(configureRepeat(toStaticTexture(oakCanvas, isMobile, true, aniso), 2.5, 2.5, true, aniso));
  const oakBump = track(configureRepeat(toStaticTexture(oakBumpCanvas, isMobile, false, bumpAniso), 2.5, 2.5, false, bumpAniso));

  // 4b. Rich satin American walnut millwork (for desk, credenza, magazine shelves, stairs & bed)
  const [walCanvas, walCtx] = makeCanvas(512, 512, bumpScale);
  const [walBumpCanvas, walBumpCtx] = makeCanvas(512, 512, bumpScale);
  const walGrad = walCtx.createLinearGradient(0, 0, 0, 512);
  walGrad.addColorStop(0, '#5a3a22');
  walGrad.addColorStop(0.5, '#644228');
  walGrad.addColorStop(1, '#54351f');
  walCtx.fillStyle = walGrad;
  walCtx.fillRect(0, 0, 512, 512);
  walBumpCtx.fillStyle = '#b4b4b4';
  walBumpCtx.fillRect(0, 0, 512, 512);
  const randWal = seededRand(3341);
  for (let i = 0; i < 90; i++) {
    const wy = randWal() * 512;
    const amp = 6 + randWal() * 14;
    const dark = randWal() > 0.35;
    walCtx.strokeStyle = dark ? `rgba(34,18,9,${0.16 + randWal() * 0.2})` : `rgba(148,100,60,${0.12 + randWal() * 0.14})`;
    walCtx.lineWidth = 1.2 + randWal() * 3.2;
    walCtx.beginPath();
    walCtx.moveTo(0, wy);
    walCtx.bezierCurveTo(170, wy + (randWal() - 0.5) * amp, 340, wy + (randWal() - 0.5) * amp, 512, wy + (randWal() - 0.5) * 4);
    walCtx.stroke();

    if (i % 2 === 0) {
      walBumpCtx.strokeStyle = dark ? 'rgba(72,72,72,0.3)' : 'rgba(220,220,220,0.22)';
      walBumpCtx.lineWidth = 1.5;
      walBumpCtx.beginPath();
      walBumpCtx.moveTo(0, wy);
      walBumpCtx.lineTo(512, wy);
      walBumpCtx.stroke();
    }
  }
  const walnutWood = track(configureRepeat(toStaticTexture(walCanvas, isMobile, true, aniso), 1.6, 1.6, true, aniso));
  const walnutBump = track(configureRepeat(toStaticTexture(walBumpCanvas, isMobile, false, bumpAniso), 1.6, 1.6, false, bumpAniso));

  // 6. Biggs Navy Monogram Showroom Feature Wall (silk-jacquard sheen + embossed bump map!)
  const [monoCanvas, monoCtx] = makeCanvas(512, 512, archScale);
  const [monoBumpCanvas, monoBumpCtx] = makeCanvas(512, 512, bumpScale);
  const monoGrad = monoCtx.createLinearGradient(0, 0, 0, 512);
  monoGrad.addColorStop(0, '#161e30');
  monoGrad.addColorStop(0.5, '#1d273d');
  monoGrad.addColorStop(1, '#121928');
  monoCtx.fillStyle = monoGrad;
  monoCtx.fillRect(0, 0, 512, 512);
  monoBumpCtx.fillStyle = '#585858';
  monoBumpCtx.fillRect(0, 0, 512, 512);

  // Subtle woven silk-jacquard diagonal sheen lines
  monoCtx.strokeStyle = 'rgba(255,255,255,0.025)';
  monoCtx.lineWidth = 1;
  for (let d = -512; d < 1024; d += 8) {
    monoCtx.beginPath();
    monoCtx.moveTo(d, 0);
    monoCtx.lineTo(d + 512, 512);
    monoCtx.stroke();
  }

  monoCtx.textAlign = 'center';
  monoCtx.textBaseline = 'middle';
  monoBumpCtx.textAlign = 'center';
  monoBumpCtx.textBaseline = 'middle';
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const cx = col * 92 + (row % 2) * 46 + 22;
      const cy = row * 68 + 32;
      monoCtx.fillStyle = 'rgba(226, 232, 244, 0.30)';
      monoCtx.font = 'italic 700 20px Georgia, serif';
      monoCtx.fillText('Biggs', cx, cy);
      // Warm champagne-gold diamond emblem between logos
      monoCtx.fillStyle = 'rgba(218, 184, 110, 0.34)';
      monoCtx.font = '12px sans-serif';
      monoCtx.fillText('✦', cx + 44, cy + 2);

      // Embossed bump relief matching the monogram
      monoBumpCtx.fillStyle = '#e0e0e0';
      monoBumpCtx.font = 'italic 700 20px Georgia, serif';
      monoBumpCtx.fillText('Biggs', cx, cy);
      monoBumpCtx.fillStyle = '#f0f0f0';
      monoBumpCtx.font = '12px sans-serif';
      monoBumpCtx.fillText('✦', cx + 44, cy + 2);
    }
  }
  const biggsMonogramWall = track(configureRepeat(toStaticTexture(monoCanvas, isMobile, true, aniso), 1.6, 1.1, true, aniso));
  const biggsMonogramBump = track(configureRepeat(toStaticTexture(monoBumpCanvas, isMobile, false, bumpAniso), 1.6, 1.1, false, bumpAniso));

  // 7. Glowing "Biggs" Showroom Illuminated Sign
  const [signCanvas, signCtx] = makeCanvas(512, 160, archScale);
  signCtx.clearRect(0, 0, 512, 160);
  signCtx.shadowColor = '#fff4db';
  signCtx.shadowBlur = 26;
  signCtx.fillStyle = '#ffffff';
  signCtx.textAlign = 'center';
  signCtx.textBaseline = 'middle';
  signCtx.font = 'italic 900 108px Georgia, serif';
  signCtx.fillText('B', 142, 82);
  signCtx.font = 'italic 700 66px Georgia, serif';
  signCtx.fillText('iggs', 274, 92);
  const biggsNeonSign = track(toStaticTexture(signCanvas, isMobile, true, aniso));

  // 9. Studio PC Monitor Screen Texture — High-Res Live WClubBiggs VIP Social Desktop App
  const [monCanvas, monCtx] = makeCanvas(1024, 576, hiResScale);
  monCtx.scale(2, 2); // Crisp drawing in 512x288 logical coordinates (1x on mobile, 2x on desktop)
  drawPcFeed(monCtx, [], []);

  const monitorScreen = track(new THREE.CanvasTexture(monCanvas));
  monitorScreen.colorSpace = THREE.SRGBColorSpace;
  monitorScreen.anisotropy = aniso;
  monitorScreen.needsUpdate = true;

  // 10. Outfit 1 (IMG_4644): Teal Zebra-Striped Shorts Texture
  const [tzCanvas, tzCtx] = makeCanvas(256, 256);
  tzCtx.fillStyle = '#1ea99f';
  tzCtx.fillRect(0, 0, 256, 256);
  tzCtx.strokeStyle = '#0c5957';
  tzCtx.lineWidth = 13;
  tzCtx.lineCap = 'round';
  for (let i = -2; i < 12; i++) {
    const baseY = i * 26;
    tzCtx.beginPath();
    tzCtx.moveTo(-20, baseY);
    tzCtx.bezierCurveTo(64, baseY + 18, 140, baseY - 16, 276, baseY + 10);
    tzCtx.stroke();
  }
  const tealZebraFabric = track(configureRepeat(toStaticTexture(tzCanvas, isMobile, true, aniso), 1.5, 1.5, true, aniso));

  // 11. Outfit 1 (IMG_4644): White Ribbed Tank Top Texture
  const [ribCanvas, ribCtx] = makeCanvas(128, 128);
  ribCtx.fillStyle = '#f5f6f7';
  ribCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 6) {
    ribCtx.fillStyle = 'rgba(180, 186, 194, 0.35)';
    ribCtx.fillRect(x, 0, 2, 128);
  }
  const ribbedTankFabric = track(configureRepeat(toStaticTexture(ribCanvas, isMobile, true, aniso), 2, 2, true, aniso));

  // 12. Outfit 2 (IMG_4685): Washed Blue Baggy Denim Texture
  const [denCanvas, denCtx] = makeCanvas(256, 256);
  const denGrad = denCtx.createLinearGradient(0, 0, 256, 0);
  denGrad.addColorStop(0, '#496e94');
  denGrad.addColorStop(0.5, '#688eb4');
  denGrad.addColorStop(1, '#44668a');
  denCtx.fillStyle = denGrad;
  denCtx.fillRect(0, 0, 256, 256);
  const randDen = seededRand(4685);
  for (let i = 0; i < 1800; i++) {
    denCtx.fillStyle = randDen() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,35,60,0.09)';
    denCtx.fillRect(randDen() * 256, randDen() * 256, 3, 1.5);
  }
  const washedDenimFabric = track(configureRepeat(toStaticTexture(denCanvas, isMobile, true, aniso), 1.5, 1.5, true, aniso));

  // 13. Outfit 3 (IMG_4312): Black/Red/White "Biggs 717" Streetwear Set Texture
  const [b7Canvas, b7Ctx] = makeCanvas(256, 256);
  b7Ctx.fillStyle = '#18181c';
  b7Ctx.fillRect(0, 0, 256, 256);
  // Crimson flames & graphic waves
  b7Ctx.fillStyle = '#c81e2b';
  for (let i = 0; i < 6; i++) {
    b7Ctx.beginPath();
    b7Ctx.moveTo(i * 46, 256);
    b7Ctx.quadraticCurveTo(i * 46 + 18, 160, i * 46 + 24, 110);
    b7Ctx.quadraticCurveTo(i * 46 + 34, 175, i * 46 + 46, 256);
    b7Ctx.fill();
  }
  b7Ctx.strokeStyle = '#f8f9fa';
  b7Ctx.lineWidth = 4;
  b7Ctx.strokeRect(10, 10, 236, 236);
  b7Ctx.fillStyle = '#ffffff';
  b7Ctx.font = 'italic 900 44px Georgia, serif';
  b7Ctx.textAlign = 'center';
  b7Ctx.fillText('Biggs', 128, 92);
  b7Ctx.fillStyle = '#f43f5e';
  b7Ctx.font = '900 46px sans-serif';
  b7Ctx.fillText('717', 128, 160);
  const biggs717Fabric = track(configureRepeat(toStaticTexture(b7Canvas, isMobile, true, aniso), 1, 1, true, aniso));

  // 14. Sleep "Zzz" Floating Sprite Texture
  const [zCanvas, zCtx] = makeCanvas(128, 128);
  zCtx.clearRect(0, 0, 128, 128);
  zCtx.fillStyle = '#e0f2fe';
  zCtx.shadowColor = '#38bdf8';
  zCtx.shadowBlur = 14;
  zCtx.font = 'italic 900 52px sans-serif';
  zCtx.fillText('Z', 24, 96);
  zCtx.font = 'italic 800 36px sans-serif';
  zCtx.fillText('z', 64, 62);
  zCtx.font = 'italic 700 24px sans-serif';
  zCtx.fillText('z', 92, 36);
  const sleepZzzSprite = track(toStaticTexture(zCanvas, isMobile, true, aniso));

  return {
    cobblestone,
    cobblestoneBump,
    gravel,
    gravelBump,
    lawn,
    lawnBump,
    concrete,
    concreteBump,
    oakWood,
    oakBump,
    walnutWood,
    walnutBump,
    biggsMonogramWall,
    biggsMonogramBump,
    biggsNeonSign,
    monitorScreen,
    paintMonitor: (posts, videos) => {
      if (monCanvas.width === 0) return;
      drawPcFeed(monCtx, posts, videos);
      monitorScreen.needsUpdate = true;
    },
    tealZebraFabric,
    ribbedTankFabric,
    washedDenimFabric,
    biggs717Fabric,
    sleepZzzSprite,
    disposeAll: () => {
      for (const tex of created) {
        const img = tex.image as HTMLCanvasElement | undefined;
        tex.dispose();
        if (img && typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
          releaseCanvas(img);
        }
      }
      created.length = 0;
    },
  };
}
