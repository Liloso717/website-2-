/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import {
  DEFAULT_SHOP_TV_STATE,
  formatChannelNumber,
  getCable99ProgramProgress,
  type ShopTvVisualState,
} from '../services/cable99';
import { PATIO_TV } from './buildPatio';
import { CAVE_SCREEN } from './houseSize';
import { quads } from './quads';
import { softBox } from './softBox';
import type { VideoCoversHandle } from './videoCovers';
import { BODY, drawCover, drawnSurface, HEADING, siteFonts } from './wallPictures';

/** Which room a TV is in */
export type TvRoom = 'shop' | 'yard' | 'cave' | 'museum' | 'loft';

export interface CornerTvScreenQuad {
  room: TvRoom;
  /** Top left, top right, bottom left, bottom right */
  corners: THREE.Vector3[];
  center: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface CornerTvHandle {
  group: THREE.Group;
  /** The big one by the river */
  outside: THREE.Group;
  /** The ones in the museum, in his room, and over the game on the man cave's screen */
  rooms: Record<'cave' | 'museum' | 'loft', THREE.Group>;
  screenQuads: CornerTvScreenQuad[];
  setNowPlaying: (label: string) => void;
  setTvState: (next: ShopTvVisualState) => void;
  /** The picture for the ad break */
  setAd: (picture: THREE.Material) => void;
  /** Advertise Here standby is on instead of the show (nobody has interacted with a TV yet) */
  adOn: () => boolean;
  /** Makes that screen a window onto the player behind the scene, and the rest of them pictures. -1 for none */
  setWindow: (at: number) => void;
  /** Keeps the Advertise Here standby up (it stays until someone interacts with a TV) */
  showAd: (seconds: number) => void;
  /** Kept for the scene loop: the standby no longer counts down */
  watch: (seconds: number) => void;
  setPaused: (paused: boolean) => void;
  setVisibleInView: (visible: boolean) => void;
  dispose: () => void;
}

interface TvPlacement {
  pos: [number, number, number];
  rotY: number;
  room: TvRoom;
  /** This many times the size of the ones in the shop, across and down */
  size?: [number, number];
  /** Tipped down towards the room, on a pole from a ceiling this high */
  hungFrom?: number;
  /** Bolted to a structural wall/mullion point [x, y, z] via an articulated steel arm */
  wallMount?: [number, number, number];
  /** Just the picture, for a screen that's there already */
  bare?: boolean;
}

/**
 * Every TV across the villa: Showroom corner TV, Biggs's Room (loft) TV, museum corner TV,
 * the big screen by the river, and the man cave's Iron Meridian TV.
 */
const TVS: TvPlacement[] = [
  { room: 'shop', pos: [4.92, 2.56, -2.62], rotY: -0.62, size: [0.82, 0.82], hungFrom: 3.553 },
  { room: 'loft', pos: [5.40, 5.22, -0.52], rotY: -1.85, size: [0.80, 0.80], wallMount: [5.74, 5.22, -0.46] },
  { room: 'museum', pos: [-1.34, 6.07, -3.16], rotY: -0.62, size: [0.74, 0.74], hungFrom: 6.55 },
  { room: 'yard', pos: [PATIO_TV.x, PATIO_TV.y, PATIO_TV.z], rotY: 0, size: [PATIO_TV.width / 1.343, PATIO_TV.width / 1.343] },
  { room: 'cave', pos: [CAVE_SCREEN.x + 0.0265, CAVE_SCREEN.y + 0.002, CAVE_SCREEN.z], rotY: -Math.PI / 2, size: [CAVE_SCREEN.width / 1.343, CAVE_SCREEN.height / 0.75], bare: true },
];

/**
 * Every TV in the house. They're on his own channel to begin with, which is his YouTube live while he's streaming, and
 * tune to House TV channels as well, with a toggleable W Club TV mode, remote power LED, live broadcast progress bar, and static-snow zap.
 */
export function buildCornerTv(
  mats: { black: THREE.Material; metal: THREE.Material },
  covers: VideoCoversHandle
): CornerTvHandle {
  const root = new THREE.Group();
  const outdoors = new THREE.Group();
  const rooms = { cave: new THREE.Group(), museum: new THREE.Group(), loft: new THREE.Group() };
  const homes: Record<TvRoom, THREE.Group> = { shop: root, yard: outdoors, ...rooms };

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd8b15a,
    roughness: 0.28,
    metalness: 0.82,
  });
  let tvState: ShopTvVisualState = { ...DEFAULT_SHOP_TV_STATE };
  let nowPlayingText = 'W Club TV · Remote Ready';
  let loadedThumbYt: string | null = null;
  let loadedThumbImg: HTMLImageElement | null = null;
  let staticZapFrames = 0;
  let zapTimer: number | null = null;
  let paused = false;
  let visibleInView = true;
  let disposed = false;

  // Shared 16:9 broadcast canvas for House TV / standby display on both Shop TVs
  const screenSurface = drawnSurface(640, 360);
  const bar = drawnSurface(1024, 56);
  // The man cave TV only gets Iron Meridian, and only when Mike taps to play:
  // running the game in the background crashed his phone, so this screen is
  // just a light static standby picture. Nothing loads or runs behind it.
  const caveSurface = drawnSurface(640, 360);
  const caveBar = drawnSurface(1024, 56);
  const paintCave = () => {
    caveSurface.paint((ctx, width, height) => {
      if (!tvState.powered) {
        ctx.fillStyle = '#070a0d';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = 'rgba(244,212,130,0.45)';
        ctx.font = `700 20px ${HEADING}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('STANDBY · IRON MERIDIAN', width / 2, height / 2);
        return;
      }
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#141B2E');
      grad.addColorStop(1, '#0A0B0C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#F4D482';
      ctx.font = `800 34px ${HEADING}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IRON MERIDIAN', width / 2, height / 2 - 18);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `600 19px ${BODY}`;
      ctx.fillText('Tap TV to play', width / 2, height / 2 + 22);
    });
    caveBar.paint((ctx, width, height) => {
      ctx.fillStyle = tvState.powered ? '#141B2E' : '#12171b';
      ctx.fillRect(0, 0, width, height);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = tvState.powered ? '#F4D482' : '#7f8c92';
      ctx.font = `800 30px ${HEADING}`;
      ctx.fillText('IRON MERIDIAN', 20, height / 2 + 1);
      ctx.textAlign = 'right';
      ctx.fillStyle = tvState.powered ? '#ffffff' : '#6c777d';
      ctx.font = `600 24px ${BODY}`;
      ctx.fillText(tvState.powered ? 'Tap TV to play' : 'TV Off · Tap to power on', width - 20, height / 2 + 1);
    });
  };
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x34d399, toneMapped: false });

  const paintScreen = () => {
    screenSurface.paint((ctx, width, height) => {
      if (!tvState.powered) {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#0d1216');
        grad.addColorStop(0.5, '#070a0d');
        grad.addColorStop(1, '#10171d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 10, width - 20, height - 20);
        ctx.fillStyle = 'rgba(244,212,130,0.45)';
        ctx.font = `700 20px ${HEADING}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('STANDBY · TAP FOR REMOTE', width / 2, height / 2);
        return;
      }

      if (!tvState.engaged) {
        // Advertise Here standby until someone interacts with a TV
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#0c3a3d');
        grad.addColorStop(1, '#07191c');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = 'rgba(244,212,130,0.75)';
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, width - 24, height - 24);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f4d482';
        ctx.font = `800 44px ${HEADING}`;
        ctx.fillText('ADVERTISE HERE', width / 2, height / 2 - 24);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = `600 20px ${BODY}`;
        ctx.fillText('Tap the TV to watch', width / 2, height / 2 + 24);
        return;
      }

      if (staticZapFrames > 0) {
        ctx.fillStyle = '#111619';
        ctx.fillRect(0, 0, width, height);
        for (let y = 0; y < height; y += 6) {
          for (let x = 0; x < width; x += 10) {
            const shade = 48 + Math.floor(Math.random() * 145);
            ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 8})`;
            ctx.fillRect(x, y, 10, 5);
          }
        }
      } else if (loadedThumbImg && loadedThumbYt === tvState.ytId) {
        drawCover(ctx, loadedThumbImg, 0, 0, width, height, 0.5);
        ctx.fillStyle = 'rgba(5, 14, 16, 0.22)';
        ctx.fillRect(0, 0, width, height);
      } else {
        const bars = ['#e9e4da', '#f2c96b', '#56c7be', '#66d98a', '#d86ea8', '#df5a4f', '#2e5eb8'];
        const bw = width / bars.length;
        bars.forEach((color, idx) => {
          ctx.fillStyle = color;
          ctx.fillRect(idx * bw, 0, bw + 1, height * 0.72);
        });
        ctx.fillStyle = '#0c1218';
        ctx.fillRect(0, height * 0.72, width, height * 0.28);
      }

      // Subtle CRT scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      for (let y = 0; y < height; y += 4) {
        ctx.fillRect(0, y, width, 1.5);
      }

      // Top-left House TV LIVE watermark
      ctx.fillStyle = 'rgba(7, 25, 28, 0.84)';
      ctx.fillRect(16, 14, 174, 34);
      ctx.strokeStyle = 'rgba(244, 212, 130, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(16, 14, 174, 34);
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(31, 31, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4d482';
      ctx.font = `800 17px ${HEADING}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (tvState.own) {
        ctx.fillText('BIGGS717O', 44, 32);
      } else {
        ctx.fillText('W CLUB', 44, 32);
        ctx.fillStyle = '#78ff9b';
        ctx.fillText('TV', 120, 32);
      }
      if (tvState.live) {
        ctx.fillStyle = '#e11d2e';
        ctx.fillRect(198, 14, 62, 34);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText('LIVE', 229, 32);
      }

      // Top-right retro phosphor-green OSD channel readout
      const chText = `CH ${formatChannelNumber(tvState.channelNumber)} · ${tvState.callSign || 'LIVE'}`;
      ctx.fillStyle = 'rgba(6, 18, 12, 0.84)';
      ctx.fillRect(width - 210, 14, 194, 34);
      ctx.fillStyle = '#78ff9b';
      ctx.font = `700 19px monospace`;
      ctx.textAlign = 'right';
      ctx.fillText(chText, width - 24, 32);

      // Bottom broadcast lower-third gradient & show title
      const scrim = ctx.createLinearGradient(0, height - 118, 0, height);
      scrim.addColorStop(0, 'rgba(4, 12, 14, 0)');
      scrim.addColorStop(1, 'rgba(4, 12, 14, 0.94)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, height - 118, width, 118);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 25px ${HEADING}`;
      ctx.fillText(tvState.title, 20, height - 52, width - 40);
      ctx.fillStyle = '#b7d6d8';
      ctx.font = `600 16px ${BODY}`;
      const subLine = `${tvState.own ? tvState.note : tvState.year ? `${tvState.year} Broadcast` : 'House TV Live'} · Tap TV to Watch & Use Remote${tvState.muted ? ' · MUTED' : ''}`;
      ctx.fillText(subLine, 20, height - 25, width - 40);

      // Live broadcast progress bar along bottom edge
      if (tvState.mix) return; // nobody knows how far through a shuffled one is
      const progress = getCable99ProgramProgress({
        ch: tvState.channelNumber || 1,
        dur: tvState.dur || 600,
        live: tvState.live,
      });
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(20, height - 10, width - 40, 4);
      ctx.fillStyle = '#78ff9b';
      ctx.fillRect(20, height - 10, Math.round((width - 40) * progress), 4);
    });
  };

  const paintBar = () => {
    bar.paint((ctx, width, height) => {
      if (adOn()) {
        ctx.fillStyle = '#0c3a3d';
        ctx.fillRect(0, 0, width, height);
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 28px ${BODY}`;
        ctx.textAlign = 'right';
        ctx.fillText('Tap TV to watch', width - 20, height / 2 + 1);
        return;
      }
      ctx.fillStyle = tvState.powered ? '#0c3a3d' : '#12171b';
      ctx.fillRect(0, 0, width, height);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = tvState.powered ? '#f4d482' : '#7f8c92';
      ctx.font = `800 30px ${HEADING}`;
      ctx.fillText(tvState.mode === 'wclub' ? 'W CLUB TV' : tvState.own ? 'BIGGS717O' : 'W CLUB TV', 20, height / 2 + 1);
      ctx.textAlign = 'right';
      ctx.fillStyle = tvState.powered ? '#ffffff' : '#6c777d';
      ctx.font = `600 24px ${BODY}`;
      const rightLabel = !tvState.powered
        ? 'TV Off · Tap to power on'
        : tvState.mode === 'wclub'
        ? nowPlayingText
        : tvState.own
        ? `CH ${formatChannelNumber(tvState.channelNumber)} · ${tvState.note}`
        : `CH ${formatChannelNumber(tvState.channelNumber)} ${tvState.callSign} · ${tvState.title}`;
      ctx.fillText(rightLabel, width - 20, height / 2 + 1, width - 310);
    });
  };

  // ---------- Advertise Here standby ----------
  // It stays on every TV until someone interacts with one (tap, remote, channel).
  // No countdown, and no player boots behind it.
  let adPicture: THREE.Material | null = null;
  const adOn = () => adPicture !== null && tvState.powered && !tvState.engaged;
  const startAd = (_seconds: number) => {
    refreshLayerVisibility();
    paintBar();
  };

  const cableScreenMeshes: THREE.Mesh[] = [];
  /** Leaves the page showing through where it's drawn, but still hides what's behind it in the room */
  const clear = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
  });
  let windowAt = -1;
  const wclubPanels: THREE.Group[] = [];
  const screenQuads: CornerTvScreenQuad[] = [];

  const refreshLayerVisibility = () => {
    const ad = adOn();
    const showWclub = Boolean(tvState.engaged) && tvState.powered && tvState.mode === 'wclub' && !ad;
    wclubPanels.forEach((panel) => {
      panel.visible = showWclub;
    });
    cableScreenMeshes.forEach((mesh, i) => {
      if (TVS[i].room === 'cave') {
        // Man cave TV: Iron Meridian standby picture, whatever channel the rest are on
        mesh.visible = true;
        mesh.material = caveSurface.material;
        return;
      }
      mesh.visible = !showWclub;
      mesh.material = ad ? adPicture! : i === windowAt ? clear : screenSurface.material;
    });
  };

  const triggerStaticZap = () => {
    if (zapTimer !== null) window.clearTimeout(zapTimer);
    staticZapFrames = 3;
    const step = () => {
      if (disposed) return;
      refreshLayerVisibility();
      paintScreen();
      staticZapFrames -= 1;
      if (staticZapFrames >= 0) {
        zapTimer = window.setTimeout(step, 70);
      } else {
        zapTimer = null;
        refreshLayerVisibility();
      }
    };
    step();
  };

  const loadChannelThumb = (ytId?: string) => {
    if (!ytId || ytId === loadedThumbYt) return;
    const targetId = ytId;
    const img = new Image();
    img.onload = () => {
      if (disposed || tvState.ytId !== targetId) return;
      loadedThumbYt = targetId;
      loadedThumbImg = img;
      if (staticZapFrames <= 0) paintScreen();
    };
    // Through our own server, because a 3D screen can't show a picture from another site
    img.src = `/api/youtube-cover/${encodeURIComponent(targetId)}`;
  };

  const w = 0.443;
  const h = 0.675;
  const place = (x: number) => new THREE.Matrix4().makeTranslation(x, 0.0375, 0.0295);
  const trim = ([l, , r]: [number, number, number, number]): [number, number, number, number] => {
    const keep = (304 * h) / w / 540;
    return [l, 0.3 * (1 - keep), r, 0.3 * (1 - keep) + keep];
  };

  TVS.forEach(({ pos, rotY, room, size, hungFrom, wallMount, bare }) => {
    const tv = new THREE.Group();
    tv.position.set(...pos);
    tv.rotation.order = 'YXZ';
    tv.rotation.set(hungFrom ? 0.16 : 0, rotY, 0);
    if (size) tv.scale.set(size[0], size[1], bare ? 1 : size[0]);
    const home = homes[room];
    home.add(tv);

    if (!bare) {
      // Sculpted aluminum-and-obsidian frame, recessed rear VESA plate, and slim brushed-gold chin accent
      add(softBox(1.4, 0.81, 0.055, 0.016, 2), mats.black, 0, 0, 0, tv).castShadow = true;
      add(new THREE.BoxGeometry(1.36, 0.012, 0.058), goldTrimMat, 0, -0.398, 0.002, tv);
      add(new THREE.BoxGeometry(0.3, 0.2, 0.05), mats.metal, 0, 0.05, -0.05, tv);
      // Slim soundbar strip tucked seamlessly below the lower bezel on showroom & loft TVs
      if (room === 'shop' || room === 'loft') {
        add(softBox(0.92, 0.05, 0.075, 0.012, 2), mats.black, 0, -0.445, 0.012, tv);
        add(new THREE.BoxGeometry(0.84, 0.008, 0.01), goldTrimMat, 0, -0.445, 0.052, tv);
      }
    }

    // W Club TV triple-panel video wall mode (shown when remote switches to W Club TV)
    const wclubGroup = new THREE.Group();
    wclubGroup.add(
      quads(covers.material, [
        { width: w, height: h, at: place(-0.45), crop: trim(covers.crop(0)) },
        { width: w, height: h, at: place(0), crop: trim(covers.crop(2)) },
        { width: w, height: h, at: place(0.45), crop: trim(covers.crop(1)) },
      ])
    );
    wclubGroup.visible = false;
    tv.add(wclubGroup);
    if (room !== 'cave') wclubPanels.push(wclubGroup);

    // Cable 99 / Standby full widescreen canvas display
    const cableMesh = add(new THREE.PlaneGeometry(1.343, 0.675), screenSurface.material, 0, 0.0375, 0.0305, tv);
    cableScreenMeshes.push(cableMesh);

    // Bottom info chyron bar + tiny power status LED
    add(new THREE.PlaneGeometry(1.343, 0.073), room === 'cave' ? caveBar.material : bar.material, 0, -0.3435, 0.0305, tv);
    if (!bare) add(new THREE.BoxGeometry(0.032, 0.014, 0.012), ledMat, 0.62, -0.39, 0.028, tv);

    // Mount hardware + precomputed world-space screen quad for synced 3D live TV video
    tv.updateMatrixWorld(true);
    const halfW = 1.343 * 0.5;
    const halfH = 0.675 * 0.5;
    const screenCy = 0.0375;
    const screenCz = 0.0315;
    screenQuads.push({
      room,
      corners: [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) =>
        new THREE.Vector3(x * halfW, screenCy + y * halfH, screenCz).applyMatrix4(tv.matrixWorld)
      ),
      center: new THREE.Vector3(0, screenCy, screenCz).applyMatrix4(tv.matrixWorld),
      normal: new THREE.Vector3(0, 0, 1).transformDirection(tv.matrixWorld).normalize(),
    });
    const mount = new THREE.Vector3(0, 0.05, -0.1).applyMatrix4(tv.matrixWorld);
    if (wallMount) {
      const anchor = new THREE.Vector3(...wallMount);
      const armVec = new THREE.Vector3().subVectors(mount, anchor);
      const armLen = Math.max(0.05, armVec.length());
      const arm = add(new THREE.BoxGeometry(0.055, 0.065, armLen), mats.metal, 0, 0, 0, home);
      arm.position.copy(anchor).addScaledVector(armVec, 0.5);
      arm.lookAt(mount);
      // Wall plate bolted to the structural mullion
      const plate = add(new THREE.BoxGeometry(0.09, 0.24, 0.14), mats.metal, anchor.x, anchor.y, anchor.z, home);
      plate.rotation.y = 0;
      // Swivel collar behind the TV VESA plate
      add(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 12), mats.black, mount.x, mount.y, mount.z, home);
      return;
    }
    if (!hungFrom) return;
    add(
      new THREE.CylinderGeometry(0.022, 0.022, hungFrom - mount.y, 12),
      mats.metal,
      mount.x,
      (hungFrom + mount.y) / 2,
      mount.z,
      home
    );
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 20), mats.metal, mount.x, hungFrom - 0.014, mount.z, home);
  });

  const syncVisuals = (withZap: boolean) => {
    ledMat.color.setHex(tvState.powered ? 0x34d399 : 0xef4444);
    paintBar();
    paintCave();
    if (tvState.engaged && tvState.powered && tvState.mode !== 'wclub' && withZap) {
      triggerStaticZap();
    } else {
      refreshLayerVisibility();
      paintScreen();
    }
    if (tvState.engaged && tvState.powered && tvState.mode !== 'wclub' && tvState.ytId) {
      loadChannelThumb(tvState.ytId);
    }
  };

  syncVisuals(false);
  void siteFonts().then(() => {
    if (!disposed) {
      paintScreen();
      paintBar();
      paintCave();
    }
  });

  // Gentle 15s progress tick to keep the live bar moving without GPU churn
  const progressInterval = window.setInterval(() => {
    if (
      !disposed &&
      !paused &&
      visibleInView &&
      !(typeof document !== 'undefined' && document.hidden) &&
      tvState.engaged &&
      tvState.powered &&
      tvState.mode !== 'wclub' &&
      staticZapFrames <= 0
    ) {
      paintScreen();
    }
  }, 15_000);

  return {
    group: root,
    outside: outdoors,
    rooms,
    screenQuads,
    setNowPlaying: (label: string) => {
      const cleaned = label.trim() || 'Now playing: 360° reveal';
      if (cleaned === nowPlayingText) return;
      nowPlayingText = cleaned;
      if (tvState.mode === 'wclub') paintBar();
    },
    setTvState: (next: ShopTvVisualState) => {
      if (
        next.powered === tvState.powered &&
        next.mode === tvState.mode &&
        next.channelNumber === tvState.channelNumber &&
        next.callSign === tvState.callSign &&
        next.title === tvState.title &&
        next.ytId === tvState.ytId &&
        next.live === tvState.live &&
        next.note === tvState.note &&
        next.fallbackUrl === tvState.fallbackUrl &&
        next.muted === tvState.muted &&
        Boolean(next.engaged) === Boolean(tvState.engaged)
      ) {
        return;
      }
      const channelChanged =
        next.channelNumber !== tvState.channelNumber ||
        next.mode !== tvState.mode ||
        (next.powered && !tvState.powered);
      tvState = { ...next };
      syncVisuals(channelChanged);
    },
    setAd: (picture) => {
      adPicture = picture;
      refreshLayerVisibility();
      paintBar();
    },
    adOn,
    setWindow: (at) => {
      windowAt = at;
      refreshLayerVisibility();
    },
    showAd: startAd,
    watch: () => {
      // Advertise Here stays until a TV interaction; nothing counts down.
    },
    setPaused: (nextPaused: boolean) => {
      paused = nextPaused;
    },
    setVisibleInView: (inView: boolean) => {
      visibleInView = inView;
    },
    dispose: () => {
      disposed = true;
      window.clearInterval(progressInterval);
      if (zapTimer !== null) window.clearTimeout(zapTimer);
      screenSurface.material.map?.dispose();
      screenSurface.material.dispose();
      bar.material.map?.dispose();
      bar.material.dispose();
      caveSurface.material.map?.dispose();
      caveSurface.material.dispose();
      caveBar.material.map?.dispose();
      caveBar.material.dispose();
      ledMat.dispose();
      goldTrimMat.dispose();
      clear.dispose();
    },
  };
}
