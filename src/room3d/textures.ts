import * as THREE from 'three';
import { releaseCanvas } from '../dressup/utils/mobilePerf';

export interface VillaTextures {
  cobblestone: THREE.CanvasTexture;
  cobblestoneBump: THREE.CanvasTexture;
  gravel: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  oakWood: THREE.CanvasTexture;
  oakBump: THREE.CanvasTexture;
  showroomFloor: THREE.CanvasTexture;
  showroomFloorBump: THREE.CanvasTexture;
  biggsMonogramWall: THREE.CanvasTexture;
  biggsNeonSign: THREE.CanvasTexture;
  monitorScreen: THREE.CanvasTexture;
  tealZebraFabric: THREE.CanvasTexture;
  ribbedTankFabric: THREE.CanvasTexture;
  washedDenimFabric: THREE.CanvasTexture;
  biggs717Fabric: THREE.CanvasTexture;
  sleepZzzSprite: THREE.CanvasTexture;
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

function configureRepeat(
  tex: THREE.CanvasTexture,
  rx: number,
  ry: number,
  srgb = true,
  anisotropy = 8
): THREE.CanvasTexture {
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
  // Keep 512px architectural maps full-res (~1 MB each) for crisp floors & walls; scale only 1024px+ UI textures slightly on mobile
  const archScale = 1;
  const hiResScale = isMobile ? 0.75 : 1;
  const aniso = isMobile ? 4 : 8;
  const track = <T extends THREE.Texture>(t: T): T => {
    created.push(t);
    return t;
  };

  // 1. Cobblestone paver driveway (color + bump) matching IMG_4312
  const [cobCanvas, cobCtx] = makeCanvas(512, 512, archScale);
  const [cobBumpCanvas, cobBumpCtx] = makeCanvas(512, 512, archScale);
  cobCtx.fillStyle = '#5c554c';
  cobCtx.fillRect(0, 0, 512, 512);
  cobBumpCtx.fillStyle = '#202020';
  cobBumpCtx.fillRect(0, 0, 512, 512);

  const randCob = seededRand(4312);
  const rows = 16;
  const cols = 8;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const tones = ['#a49888', '#968a7b', '#8d8274', '#afa393', '#7f7568', '#a09383'];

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

      // Subtle bevel highlight
      cobCtx.fillStyle = `rgba(255,250,242,${0.08 + randCob() * 0.08})`;
      cobCtx.fillRect(x + 2, y + 1, w - 4, 3);

      // Subtle speckles
      const speckleCount = isMobile ? 3 : 5;
      for (let s = 0; s < speckleCount; s++) {
        cobCtx.fillStyle = randCob() > 0.5 ? 'rgba(40,35,30,0.12)' : 'rgba(255,250,240,0.1)';
        cobCtx.fillRect(x + randCob() * w, y + randCob() * h, 2, 2);
      }

      const bumpShade = 160 + Math.floor(randCob() * 65);
      cobBumpCtx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
      cobBumpCtx.beginPath();
      cobBumpCtx.roundRect(x, y, w, h, 3);
      cobBumpCtx.fill();
    }
  }
  const cobblestone = track(configureRepeat(new THREE.CanvasTexture(cobCanvas), 4.5, 4.5, true, aniso));
  const cobblestoneBump = track(configureRepeat(new THREE.CanvasTexture(cobBumpCanvas), 4.5, 4.5, false, aniso));

  // 2. Crushed beige/white limestone gravel
  const [gravCanvas, gravCtx] = makeCanvas(512, 512, archScale);
  gravCtx.fillStyle = '#c5bdb2';
  gravCtx.fillRect(0, 0, 512, 512);
  const randGrav = seededRand(7170);
  const pebbleColors = ['#e4dfd7', '#d2cbc0', '#b8afa2', '#9c9285', '#ede9e2', '#c7bfb3'];
  const pebbleCount = isMobile ? 2200 : 4200;
  const pebbleBoost = isMobile ? 1.15 : 1;
  for (let i = 0; i < pebbleCount; i++) {
    const px = randGrav() * 512;
    const py = randGrav() * 512;
    const rx = (2 + randGrav() * 4.5) * pebbleBoost;
    const ry = (1.5 + randGrav() * 3.5) * pebbleBoost;
    gravCtx.save();
    gravCtx.translate(px, py);
    gravCtx.rotate(randGrav() * Math.PI);
    gravCtx.fillStyle = pebbleColors[Math.floor(randGrav() * pebbleColors.length)];
    gravCtx.beginPath();
    gravCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    gravCtx.fill();
    gravCtx.restore();
  }
  const gravel = track(configureRepeat(new THREE.CanvasTexture(gravCanvas), 3.2, 1.4, true, aniso));

  // 3. Architectural smooth stucco / light warm concrete
  const [concCanvas, concCtx] = makeCanvas(256, 256, 1);
  concCtx.fillStyle = '#d7d3cb';
  concCtx.fillRect(0, 0, 256, 256);
  const randConc = seededRand(901);
  const concSpecks = isMobile ? 1400 : 2400;
  for (let i = 0; i < concSpecks; i++) {
    const x = randConc() * 256;
    const y = randConc() * 256;
    const a = 0.02 + randConc() * 0.04;
    concCtx.fillStyle = randConc() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(80,75,68,${a})`;
    concCtx.fillRect(x, y, 2 + randConc() * 3, 2 + randConc() * 3);
  }
  const concrete = track(configureRepeat(new THREE.CanvasTexture(concCanvas), 2, 2, true, aniso));

  // 4. Warm natural oak hardwood floor (color + subtle plank-seam & grain bump)
  const [oakCanvas, oakCtx] = makeCanvas(512, 512, archScale);
  const [oakBumpCanvas, oakBumpCtx] = makeCanvas(512, 512, isMobile ? 0.5 : 1);
  oakCtx.fillStyle = '#b98f63';
  oakCtx.fillRect(0, 0, 512, 512);
  oakBumpCtx.fillStyle = '#cfcfcf';
  oakBumpCtx.fillRect(0, 0, 512, 512);
  const randOak = seededRand(2026);
  const plankCount = 12;
  const plankH = 512 / plankCount;
  const oakTones = ['#c49b6e', '#b68c60', '#cca478', '#ad8256', '#be9568'];
  for (let p = 0; p < plankCount; p++) {
    const y = p * plankH;
    oakCtx.fillStyle = oakTones[Math.floor(randOak() * oakTones.length)];
    oakCtx.fillRect(0, y, 512, plankH - 1.5);
    const bumpBase = 185 + Math.floor(randOak() * 30);
    oakBumpCtx.fillStyle = `rgb(${bumpBase},${bumpBase},${bumpBase})`;
    oakBumpCtx.fillRect(0, y, 512, plankH - 2);
    // Subtle wood grain lines
    for (let g = 0; g < 16; g++) {
      oakCtx.strokeStyle = randOak() > 0.5 ? 'rgba(92,58,30,0.12)' : 'rgba(255,232,200,0.1)';
      oakCtx.lineWidth = 1;
      oakCtx.beginPath();
      const gy = y + 3 + randOak() * (plankH - 6);
      oakCtx.moveTo(0, gy);
      oakCtx.bezierCurveTo(170, gy + (randOak() - 0.5) * 4, 340, gy + (randOak() - 0.5) * 4, 512, gy);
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
    // Seam line
    oakCtx.fillStyle = 'rgba(72,46,24,0.32)';
    oakCtx.fillRect(0, y + plankH - 1.5, 512, 1.5);
    oakBumpCtx.fillStyle = '#383838';
    oakBumpCtx.fillRect(0, y + plankH - 2, 512, 2);
    const jointX = Math.floor(randOak() * 400) + 40;
    oakCtx.fillRect(jointX, y, 1.5, plankH);
    oakBumpCtx.fillRect(jointX, y, 2, plankH);
  }
  const oakWood = track(configureRepeat(new THREE.CanvasTexture(oakCanvas), 2.5, 2.5, true, aniso));
  const oakBump = track(configureRepeat(new THREE.CanvasTexture(oakBumpCanvas), 2.5, 2.5, false, aniso));

  // 5. Polished warm architectural stone tile for ground showroom floor (color + recessed grout bump)
  const [sfCanvas, sfCtx] = makeCanvas(512, 512, archScale);
  const [sfBumpCanvas, sfBumpCtx] = makeCanvas(512, 512, isMobile ? 0.5 : 1);
  sfCtx.fillStyle = '#c8c1b5';
  sfCtx.fillRect(0, 0, 512, 512);
  sfBumpCtx.fillStyle = '#404040';
  sfBumpCtx.fillRect(0, 0, 512, 512);
  const tileN = 4;
  const tileS = 512 / tileN;
  const randSf = seededRand(515);
  for (let r = 0; r < tileN; r++) {
    for (let c = 0; c < tileN; c++) {
      const shade = 208 + Math.floor((randSf() - 0.5) * 10);
      const tx = c * tileS + 2;
      const ty = r * tileS + 2;
      const ts = tileS - 4;
      sfCtx.fillStyle = `rgb(${shade + 5},${shade},${shade - 7})`;
      sfCtx.fillRect(tx, ty, ts, ts);
      // Soft limestone vein highlight inside each tile
      sfCtx.strokeStyle = 'rgba(255,252,245,0.22)';
      sfCtx.lineWidth = 2;
      sfCtx.beginPath();
      sfCtx.moveTo(tx + randSf() * ts * 0.4, ty + randSf() * ts);
      sfCtx.quadraticCurveTo(tx + ts * 0.5, ty + ts * 0.5, tx + ts * (0.6 + randSf() * 0.35), ty + randSf() * ts);
      sfCtx.stroke();
      sfBumpCtx.fillStyle = '#e8e8e8';
      sfBumpCtx.fillRect(tx, ty, ts, ts);
    }
  }
  const showroomFloor = track(configureRepeat(new THREE.CanvasTexture(sfCanvas), 2.2, 2.2, true, aniso));
  const showroomFloorBump = track(configureRepeat(new THREE.CanvasTexture(sfBumpCanvas), 2.2, 2.2, false, aniso));

  // 6. Biggs Navy Monogram Showroom Feature Wall (matching IMG_4312!)
  const [monoCanvas, monoCtx] = makeCanvas(512, 512, archScale);
  const monoGrad = monoCtx.createLinearGradient(0, 0, 0, 512);
  monoGrad.addColorStop(0, '#182032');
  monoGrad.addColorStop(0.5, '#1e273c');
  monoGrad.addColorStop(1, '#141b2a');
  monoCtx.fillStyle = monoGrad;
  monoCtx.fillRect(0, 0, 512, 512);

  monoCtx.textAlign = 'center';
  monoCtx.textBaseline = 'middle';
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const cx = col * 92 + (row % 2) * 46 + 22;
      const cy = row * 68 + 32;
      monoCtx.fillStyle = 'rgba(218, 226, 240, 0.28)';
      monoCtx.font = 'italic 700 20px Georgia, serif';
      monoCtx.fillText('Biggs', cx, cy);
      // Tiny diamond star emblem between logos
      monoCtx.fillStyle = 'rgba(180, 210, 230, 0.22)';
      monoCtx.font = '12px sans-serif';
      monoCtx.fillText('✦', cx + 44, cy + 2);
    }
  }
  const biggsMonogramWall = track(configureRepeat(new THREE.CanvasTexture(monoCanvas), 1.6, 1.1, true, aniso));

  // 7. Glowing "Biggs" Showroom Illuminated Sign
  const [signCanvas, signCtx] = makeCanvas(512, 160, archScale);
  signCtx.clearRect(0, 0, 512, 160);
  signCtx.shadowColor = '#ffffff';
  signCtx.shadowBlur = 24;
  signCtx.fillStyle = '#ffffff';
  signCtx.textAlign = 'center';
  signCtx.textBaseline = 'middle';
  signCtx.font = 'italic 900 108px Georgia, serif';
  signCtx.fillText('B', 142, 82);
  signCtx.font = 'italic 700 66px Georgia, serif';
  signCtx.fillText('iggs', 274, 92);
  const biggsNeonSign = track(new THREE.CanvasTexture(signCanvas));
  biggsNeonSign.colorSpace = THREE.SRGBColorSpace;
  biggsNeonSign.anisotropy = aniso;
  biggsNeonSign.needsUpdate = true;

  // 9. Studio PC Monitor Screen Texture — High-Res Live WClubBiggs VIP Social Desktop App
  const [monCanvas, monCtx] = makeCanvas(1024, 576, hiResScale);
  monCtx.scale(2, 2); // Crisp 2x retina drawing in 512x288 logical coordinates (1.5x on mobile)
  // Desktop warm cream app canvas
  monCtx.fillStyle = '#faf3e1';
  monCtx.fillRect(0, 0, 512, 288);

  // Top WClub OS browser chrome bar
  monCtx.fillStyle = '#071b1e';
  monCtx.fillRect(0, 0, 512, 24);
  ['#ef4444', '#f59e0b', '#22c55e'].forEach((dotColor, idx) => {
    monCtx.fillStyle = dotColor;
    monCtx.beginPath();
    monCtx.arc(14 + idx * 13, 12, 4, 0, Math.PI * 2);
    monCtx.fill();
  });
  monCtx.fillStyle = '#0f3035';
  monCtx.beginPath();
  monCtx.roundRect(124, 4, 264, 16, 8);
  monCtx.fill();
  monCtx.fillStyle = '#d8e7e8';
  monCtx.font = 'bold 10px sans-serif';
  monCtx.textAlign = 'center';
  monCtx.fillText('thewclubbiggs.com/vip', 256, 15);
  monCtx.textAlign = 'right';
  monCtx.fillStyle = '#f4d482';
  monCtx.fillText('VIP LIVE', 498, 15);
  monCtx.textAlign = 'left';

  // Teal WClubBiggs VIP Header
  monCtx.fillStyle = '#17757a';
  monCtx.fillRect(0, 24, 512, 36);
  monCtx.fillStyle = '#d8b15a';
  monCtx.beginPath();
  monCtx.roundRect(12, 31, 22, 22, 6);
  monCtx.fill();
  monCtx.fillStyle = '#0c3a3d';
  monCtx.font = '900 14px sans-serif';
  monCtx.textAlign = 'center';
  monCtx.fillText('W', 23, 47);
  monCtx.textAlign = 'left';
  monCtx.fillStyle = '#ffffff';
  monCtx.font = '800 16px sans-serif';
  monCtx.fillText('WCLUBBIGGS VIP SOCIAL', 42, 47);
  monCtx.fillStyle = '#ffd23f';
  monCtx.beginPath();
  monCtx.roundRect(418, 33, 82, 18, 9);
  monCtx.fill();
  monCtx.fillStyle = '#1b1815';
  monCtx.font = '800 10px sans-serif';
  monCtx.textAlign = 'center';
  monCtx.fillText('STUDIO PC', 459, 45);
  monCtx.textAlign = 'left';

  // Left VIP Navigation Sidebar
  monCtx.fillStyle = '#0c3a3d';
  monCtx.fillRect(0, 60, 96, 204);
  const navLabels = ['VIP Feed', 'Fit Checks', 'VIP Chat', 'Drops', 'Locker'];
  navLabels.forEach((lbl, idx) => {
    const ny = 68 + idx * 34;
    monCtx.fillStyle = idx === 0 ? '#d8b15a' : '#145156';
    monCtx.beginPath();
    monCtx.roundRect(8, ny, 80, 26, 7);
    monCtx.fill();
    monCtx.fillStyle = idx === 0 ? '#0c3a3d' : '#f4eee0';
    monCtx.font = '700 11px sans-serif';
    monCtx.fillText(lbl, 16, ny + 17);
  });

  // Center VIP Social Feed Cards
  const drawPostCard = (y: number, author: string, tag: string, accent: string) => {
    monCtx.fillStyle = '#ffffff';
    monCtx.beginPath();
    monCtx.roundRect(106, y, 232, 88, 10);
    monCtx.fill();
    monCtx.strokeStyle = 'rgba(12,58,61,0.18)';
    monCtx.lineWidth = 2;
    monCtx.stroke();
    monCtx.fillStyle = accent;
    monCtx.beginPath();
    monCtx.arc(122, y + 18, 8.5, 0, Math.PI * 2);
    monCtx.fill();
    monCtx.fillStyle = '#0c3a3d';
    monCtx.font = '800 10px sans-serif';
    monCtx.fillText(author, 136, y + 17);
    monCtx.fillStyle = '#17757a';
    monCtx.font = '700 8.5px sans-serif';
    monCtx.fillText(tag, 136, y + 27);
    monCtx.fillStyle = '#e8dfd0';
    monCtx.beginPath();
    monCtx.roundRect(116, y + 34, 212, 34, 6);
    monCtx.fill();
    monCtx.fillStyle = accent;
    monCtx.beginPath();
    monCtx.roundRect(124, y + 41, 76, 20, 5);
    monCtx.fill();
    monCtx.fillStyle = '#d8b15a';
    monCtx.beginPath();
    monCtx.roundRect(206, y + 41, 62, 20, 5);
    monCtx.fill();
    monCtx.fillStyle = '#0c3a3d';
    monCtx.font = '700 8.5px sans-serif';
    monCtx.fillText('♥ 717   ·   VIP FIT CHECK', 118, y + 80);
  };
  drawPostCard(68, '@biggs717', '2F Studio · Just now', '#17757a');
  drawPostCard(164, '@thewclubbiggs', 'VIP Drop · Live', '#d8b15a');

  // Right VIP Lounge Chat Panel
  monCtx.fillStyle = '#f2e8d4';
  monCtx.beginPath();
  monCtx.roundRect(346, 68, 156, 184, 10);
  monCtx.fill();
  monCtx.fillStyle = '#0c3a3d';
  monCtx.font = '800 11px sans-serif';
  monCtx.fillText('VIP LOUNGE CHAT', 356, 86);
  const drawChat = (x: number, y: number, w: number, bg: string, msg: string) => {
    monCtx.fillStyle = bg;
    monCtx.beginPath();
    monCtx.roundRect(x, y, w, 28, 9);
    monCtx.fill();
    monCtx.fillStyle = bg === '#ffffff' ? '#0c3a3d' : '#ffffff';
    monCtx.font = '700 9px sans-serif';
    monCtx.fillText(msg, x + 9, y + 17);
  };
  drawChat(354, 96, 122, '#ffffff', 'New jersey drop?');
  drawChat(374, 132, 120, '#248f60', 'Live in 1F Locker!');
  drawChat(354, 168, 114, '#ffffff', 'Fit is crazy fire');
  drawChat(368, 204, 126, '#17757a', 'Tap PC to join VIP');

  // Bottom Desktop Taskbar
  monCtx.fillStyle = '#071b1e';
  monCtx.fillRect(0, 264, 512, 24);
  monCtx.fillStyle = '#d8b15a';
  monCtx.beginPath();
  monCtx.roundRect(12, 268, 16, 16, 4);
  monCtx.fill();
  monCtx.fillStyle = '#17757a';
  monCtx.beginPath();
  monCtx.roundRect(38, 268, 146, 16, 4);
  monCtx.fill();
  monCtx.fillStyle = '#ffffff';
  monCtx.font = '700 10px sans-serif';
  monCtx.fillText('WClubBiggs VIP', 46, 279);
  monCtx.fillStyle = '#f4d482';
  monCtx.textAlign = 'right';
  monCtx.fillText('BIGGS STUDIO OS', 498, 279);
  monCtx.textAlign = 'left';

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
  const tealZebraFabric = track(configureRepeat(new THREE.CanvasTexture(tzCanvas), 1.5, 1.5, true));

  // 11. Outfit 1 (IMG_4644): White Ribbed Tank Top Texture
  const [ribCanvas, ribCtx] = makeCanvas(128, 128);
  ribCtx.fillStyle = '#f5f6f7';
  ribCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 6) {
    ribCtx.fillStyle = 'rgba(180, 186, 194, 0.35)';
    ribCtx.fillRect(x, 0, 2, 128);
  }
  const ribbedTankFabric = track(configureRepeat(new THREE.CanvasTexture(ribCanvas), 2, 2, true));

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
  const washedDenimFabric = track(configureRepeat(new THREE.CanvasTexture(denCanvas), 1.5, 1.5, true));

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
  const biggs717Fabric = track(configureRepeat(new THREE.CanvasTexture(b7Canvas), 1, 1, true));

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
  const sleepZzzSprite = track(new THREE.CanvasTexture(zCanvas));
  sleepZzzSprite.colorSpace = THREE.SRGBColorSpace;
  sleepZzzSprite.needsUpdate = true;

  return {
    cobblestone,
    cobblestoneBump,
    gravel,
    concrete,
    oakWood,
    oakBump,
    showroomFloor,
    showroomFloorBump,
    biggsMonogramWall,
    biggsNeonSign,
    monitorScreen,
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
