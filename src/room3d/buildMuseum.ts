/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { WallVideo } from '../services/villaMedia';
import { ART_WALL_PICTURE, MUSEUM_PHOTOS } from './museumCatalog';
import { standIn } from './detailedRooms';
import { gridCrop, quads, type Quad } from './quads';
import { softBox } from './softBox';
import { COVER_COUNT, type VideoCoversHandle } from './videoCovers';
import type { VideoReelHandle } from './videoReel';
import { BODY, drawnSurface, HEADING, siteFonts } from './wallPictures';
import { isMobileOrLowMemDevice } from '../dressup/utils/mobilePerf';

interface MuseumMaterials {
  concrete: THREE.Material;
  black: THREE.Material;
  gold: THREE.Material;
  oak: THREE.Material;
  walnut: THREE.Material;
  glass: THREE.Material;
}

export interface MuseumExhibitEntry {
  object: THREE.Object3D;
  label: string;
  item: string;
  kind: 'photo' | 'video';
  screenIndex?: number;
}

export interface MuseumBenchEntry {
  object: THREE.Object3D;
  zone: 'photos' | 'videos';
  label: string;
}

export interface MuseumHandle {
  group: THREE.Group;
  /** Exterior/interior shell walls, front glass, mullions, and ceiling — hidden in walls-down cutaway mode */
  walls: THREE.Group;
  /** Every photo and screen, for tapping, with which one it is on the Photo & Visuals page */
  exhibits: MuseumExhibitEntry[];
  /** Tappable benches so Biggs can walk over and sit to admire the gallery */
  benches: MuseumBenchEntry[];
  /** Benches, rope posts, the chain and the plant, to walk around */
  obstacles: THREE.Object3D[];
  light: THREE.PointLight;
  /** Loads the photos. Kept back so the rest of the house appears first. */
  hangPhotos: () => void;
  setVideos: (videos: WallVideo[]) => void;
}

const FLOOR_Y = 3.6;
const BACK_Z = -3.61;
const RIGHT_X = -0.85;
const FACING_LEFT = -Math.PI / 2;
/** The big framed ones on the back wall, and the wall of art beside them */
const PHOTOS = MUSEUM_PHOTOS.filter((photo) => !photo.crop);
const ART = MUSEUM_PHOTOS.filter((photo) => photo.crop);

/** The first screen plays the reel; the rest show the newest videos, in order */
const SCREENS: { size: [number, number]; at: [number, number, number]; turn: number }[] = [
  { size: [0.94, 1.4], at: [-2.12, 5.12, BACK_Z], turn: 0 },
  { size: [0.6, 1.066], at: [-2.97, 5.05, BACK_Z], turn: 0 },
  { size: [0.6, 1.066], at: [-1.27, 5.05, BACK_Z], turn: 0 },
  { size: [0.6, 1.066], at: [RIGHT_X, 5.05, -2.38], turn: FACING_LEFT },
  { size: [0.6, 1.066], at: [RIGHT_X, 5.05, -1.6], turn: FACING_LEFT },
  { size: [0.6, 1.066], at: [RIGHT_X, 5.05, -0.82], turn: FACING_LEFT },
];

const CARD_W = 0.46;
const CARD_H = 0.165;
const CARD_PX = 480;

/**
 * The museum over the garage: Biggs's photos in frames on the left, his videos on tall screens on the
 * right. Biggs walks in from the loft, through a doorway behind the stairs.
 */
export function buildMuseum(mats: MuseumMaterials, covers: VideoCoversHandle, reel: VideoReelHandle): MuseumHandle {
  const group = new THREE.Group();
  const walls = new THREE.Group();
  group.add(walls);
  // A little glow of their own, so the walls read as lit without a lamp for each picture
  const plaster = new THREE.MeshStandardMaterial({ color: 0xf3efe7, roughness: 0.94, emissive: 0xf3e6d2, emissiveIntensity: 0.16 });
  const green = new THREE.MeshStandardMaterial({ color: 0x0f3732, roughness: 0.92, emissive: 0x0f3732, emissiveIntensity: 0.25 });
  const seat = new THREE.MeshStandardMaterial({ color: 0x23201e, roughness: 0.5 });
  const rope = new THREE.MeshStandardMaterial({ color: 0x138a86, roughness: 0.7 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D) => {
    const mesh = add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  /** Turns a spot on a wall, plus an offset on that wall, into a place in the room */
  const onWall = (at: [number, number, number], turn: number, dx: number, dy: number, out: number) =>
    new THREE.Matrix4().makeRotationY(turn).setPosition(
      at[0] + Math.cos(turn) * dx + Math.sin(turn) * out,
      at[1] + dy,
      at[2] - Math.sin(turn) * dx + Math.cos(turn) * out
    );

  // Shell. The doorway to the loft is the gap at the back of the right-hand wall
  box(6.15, 3.05, 0.2, mats.concrete, -3.82, 5.08, -3.76, walls);
  box(0.2, 3.05, 4.75, mats.concrete, -6.8, 5.08, -1.35, walls);
  box(3.36, 2.98, 0.04, plaster, -5.12, 5.08, -3.63, walls);
  box(2.66, 2.98, 0.04, green, -2.12, 5.08, -3.63, walls);
  box(0.03, 2.98, 4.6, plaster, -6.685, 5.08, -1.35, walls);
  box(0.05, 2.98, 2.62, green, -0.825, 5.08, -1.59, walls);
  box(0.05, 0.84, 0.72, green, -0.825, 6.15, -3.26, walls);
  box(0.1, 2.98, 0.75, plaster, -3.45, 5.08, -3.3, walls);
  box(3.3, 0.05, 4.65, mats.oak, -5.12, 3.575, -1.35);
  box(2.75, 0.05, 3.35, mats.oak, -2.14, 3.575, -2.0);
  box(0.42, 0.05, 0.82, mats.oak, -0.58, 3.575, -3.35);
  add(new THREE.BoxGeometry(6.1, 0.05, 4.7), plaster, -3.8, 6.57, -1.35, walls);

  // Front glass, in step with the loft's
  const pane = (w: number, x: number, z: number, turn = 0) => {
    const mesh = add(new THREE.PlaneGeometry(w, 2.92), mats.glass, x, 5.08, z, walls);
    mesh.rotation.y = turn;
  };
  pane(3.3, -5.2, 1.0);
  pane(1.25, -3.52, 0.36, Math.PI / 2);
  pane(2.75, -2.1, -0.3);
  [-6.86, -5.85, -4.33, -3.52].forEach((x) => box(0.09, 3.04, 0.1, mats.black, x, 5.08, 1.0, walls));
  [-3.44, -2.1, -0.86].forEach((x) => box(0.085, 3.04, 0.09, mats.black, x, 5.08, -0.3, walls));
  [3.6, 6.56].forEach((y) => {
    box(3.4, 0.09, 0.1, mats.black, -5.2, y, 1.0, walls);
    box(0.1, 0.09, 1.3, mats.black, -3.52, y, 0.36, walls);
    box(2.65, 0.09, 0.09, mats.black, -2.15, y, -0.3, walls);
  });

  const exhibits: MuseumHandle['exhibits'] = [];
  const glows: Quad[] = [];
  const mounts: Quad[] = [];
  const photoCards: Quad[] = [];
  const hanging: { url: string; material: THREE.MeshBasicMaterial }[] = [];

  // Photos: black frame with a gold lip, white mount, brass picture light and a title card
  PHOTOS.forEach(({ item, url, title, size: [w, h], at, turn }, i) => {
    const frame = new THREE.Group();
    frame.position.set(...at);
    frame.rotation.y = turn;
    group.add(frame);
    const border = 0.09;
    const edge = box(w + border * 2 + 0.09, h + border * 2 + 0.09, 0.05, mats.black, 0, 0, 0.03, frame);
    const lip = add(new THREE.BoxGeometry(w + border * 2 + 0.02, h + border * 2 + 0.02, 0.012), mats.gold, 0, 0, 0.056, frame);
    const material = new THREE.MeshBasicMaterial({ color: 0xd9d3c6, toneMapped: false });
    add(new THREE.PlaneGeometry(w, h), material, 0, 0, 0.067, frame);
    hanging.push({ url, material });
    const top = h / 2 + border + 0.045;
    const arm = add(new THREE.CylinderGeometry(0.008, 0.008, 0.17, 6), mats.gold, 0, top + 0.05, 0.1, frame);
    arm.rotation.x = 1.1;
    const lamp = add(new THREE.CylinderGeometry(0.022, 0.022, w * 0.5, 10), mats.gold, 0, top + 0.08, 0.18, frame);
    lamp.rotation.z = Math.PI / 2;
    standIn('museum', edge, lip, arm, lamp);

    glows.push({ width: w + 1, height: h + 1, at: onWall(at, turn, 0, 0.12, 0.014) });
    mounts.push({ width: w + border * 2, height: h + border * 2, at: onWall(at, turn, 0, 0, 0.064) });
    photoCards.push({
      width: CARD_W,
      height: CARD_H,
      at: onWall(at, turn, w / 2 + border - CARD_W / 2, -h / 2 - border - 0.19, 0.016),
      crop: gridCrop(i, 2, 3),
    });
    exhibits.push({ object: frame, label: title, item, kind: 'photo' });
  });

  // The art wall: slim gold frames, hung close together. All the pictures are one thing to draw.
  const artPicture = new THREE.MeshBasicMaterial({ color: 0xd9d3c6, toneMapped: false });
  hanging.push({ url: ART_WALL_PICTURE, material: artPicture });
  group.add(
    quads(
      artPicture,
      ART.map(({ size: [width, height], at, turn, crop }) => ({ width, height, at: onWall(at, turn, 0, 0, 0.034), crop }))
    )
  );
  ART.forEach(({ item, title, size: [w, h], at, turn }) => {
    const frame = new THREE.Group();
    frame.position.set(...at);
    frame.rotation.y = turn;
    group.add(frame);
    box(w + 0.05, h + 0.05, 0.026, mats.black, 0, 0, 0.014, frame);
    add(new THREE.BoxGeometry(w + 0.022, h + 0.022, 0.03), mats.gold, 0, 0, 0.017, frame);
    exhibits.push({ object: frame, label: title, item, kind: 'photo' });
  });

  // Screens: tall, because his videos are
  const halos: Quad[] = [];
  const coverQuads: Quad[] = [];
  const screenCards: Quad[] = [];
  SCREENS.forEach(({ size: [w, h], at, turn }, i) => {
    const screen = new THREE.Group();
    screen.position.set(...at);
    screen.rotation.y = turn;
    group.add(screen);
    add(softBox(w + 0.05, h + 0.05, 0.05, 0.014, 2), mats.black, 0, 0, 0.03, screen).castShadow = true;
    if (i === 0) add(new THREE.PlaneGeometry(w, h), reel.material, 0, 0, 0.058, screen);
    else coverQuads.push({ width: w, height: h, at: onWall(at, turn, 0, 0, 0.058), crop: covers.crop(i - 1) });
    halos.push({ width: w + 0.7, height: h + 0.7, at: onWall(at, turn, 0, 0, 0.014) });
    screenCards.push({
      width: 0.5,
      height: 0.18,
      at: onWall(at, turn, 0, -h / 2 - 0.18, 0.016),
      crop: gridCrop(i, 2, 3),
    });
    exhibits.push({
      object: screen,
      label: i === 0 ? '360° Reveal Reel' : 'Museum Video',
      item: i === 0 ? 'reel' : '',
      kind: 'video',
      screenIndex: i,
    });
  });
  group.add(quads(covers.material, coverQuads));
  group.add(quads(new THREE.MeshBasicMaterial({ color: 0xf4f0e6 }), mounts));

  // Pools of light on the walls behind everything
  const pool = drawnSurface(128, 128, true);
  pool.paint((ctx) => {
    const g = ctx.createRadialGradient(64, 46, 2, 64, 63, 61);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const lightPool = (list: Quad[], color: number, opacity: number) => {
    const material = new THREE.MeshBasicMaterial({
      map: pool.material.map,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    material.addEventListener('dispose', () => pool.material.dispose());
    const mesh = quads(material, list);
    mesh.renderOrder = 1;
    group.add(mesh);
  };
  lightPool(glows, 0xffdc9c, 0.7);
  lightPool(halos, 0x6fe0d6, 0.32);

  // Title cards
  const card = (
    ctx: CanvasRenderingContext2D,
    i: number,
    ratio: number,
    title: string,
    note: string,
    [paper, ink, soft]: [string, string, string]
  ) => {
    const h = Math.round(CARD_PX * ratio);
    const x = (i % 2) * CARD_PX;
    const y = Math.floor(i / 2) * h;
    ctx.fillStyle = paper;
    ctx.fillRect(x, y, CARD_PX, h);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.font = `700 40px ${BODY}`;
    ctx.fillText(title, x + 26, y + h * 0.36, CARD_PX - 52);
    ctx.fillStyle = soft;
    ctx.font = `500 32px ${BODY}`;
    ctx.fillText(note, x + 26, y + h * 0.7, CARD_PX - 52);
  };
  const photoCard = drawnSurface(CARD_PX * 2, Math.round((CARD_PX * CARD_H) / CARD_W) * 3);
  const paintPhotoCards = () =>
    photoCard.paint((ctx) =>
      PHOTOS.forEach(({ title, note }, i) => card(ctx, i, CARD_H / CARD_W, title, note, ['#ffffff', '#1a1c22', '#5b5e68']))
    );
  group.add(quads(photoCard.material, photoCards));

  let videos: WallVideo[] = [];
  const screenCard = drawnSurface(CARD_PX * 2, Math.round(CARD_PX * 0.36) * 3);
  const paintScreenCards = () =>
    screenCard.paint((ctx) =>
      SCREENS.forEach((_, i) => {
        const video = videos[i - 1];
        const [title, note] = i === 0 ? ['Now playing', '360° reveal'] : video ? [video.title, video.note] : ['Videos', '@thewclubbiggs'];
        card(ctx, i, 0.36, title, note, ['#0b2a27', '#ffffff', '#a9cfca']);
      })
    );
  group.add(quads(screenCard.material, screenCards));

  // Names on the walls
  const sign = drawnSurface(1024, 576, true);
  const paintSign = () =>
    sign.paint((ctx) => {
      ctx.textBaseline = 'middle';
      ctx.font = `800 150px ${HEADING}`;
      ctx.fillStyle = '#17352f';
      ctx.fillText('Photos', 12, 96, 1000);
      ctx.fillStyle = '#f4d482';
      ctx.fillText('Videos', 12, 288, 1000);
      ctx.font = `800 104px ${HEADING}`;
      ctx.fillStyle = '#17352f';
      ctx.textAlign = 'center';
      ctx.fillText('Biggs Art Gallery', 512, 480, 1000);
    });
  group.add(
    quads(sign.material, [
      { width: 1.7, height: 0.319, at: onWall([-5.65, 6.15, BACK_Z], 0, 0, 0, 0.004), crop: [0, 0, 1, 1 / 3] },
      { width: 1.7, height: 0.319, at: onWall([-2.47, 6.15, BACK_Z], 0, 0, 0, 0.004), crop: [0, 1 / 3, 1, 2 / 3] },
      { width: 1.6, height: 0.3, at: onWall([-6.665, 6.37, -1.42], Math.PI / 2, 0, 0, 0.004), crop: [0, 2 / 3, 1, 1] },
    ])
  );
  const paintWords = () => {
    paintPhotoCards();
    paintScreenCards();
    paintSign();
  };
  paintWords();
  void siteFonts().then(paintWords);

  // Benches (also tappable so Biggs can sit and admire the photo or video gallery)
  const obstacles: THREE.Object3D[] = [];
  const benches: MuseumBenchEntry[] = [];
  (
    [
      [-5.08, -1.35, 1.35, 0.44, 'photos', 'Photo gallery bench'],
      [-2.12, -1.75, 1.05, 0.4, 'videos', 'Video gallery bench'],
    ] as const
  ).forEach(([x, z, w, d, zone, label]) => {
    const bench = new THREE.Group();
    group.add(bench);
    obstacles.push(bench);
    benches.push({ object: bench, zone, label });
    const top = add(softBox(w, 0.1, d, 0.028, 2), seat, x, FLOOR_Y + 0.4, z, bench);
    top.castShadow = true;
    box(w - 0.08, 0.05, d - 0.06, mats.walnut, x, FLOOR_Y + 0.33, z, bench);
    [-1, 1].forEach((side) => box(0.05, 0.31, d - 0.08, mats.gold, x + side * (w / 2 - 0.14), FLOOR_Y + 0.155, z, bench));
    standIn('museum', ...bench.children);
  });

  // Rope in front of the big photos
  const barrier = new THREE.Group();
  group.add(barrier);
  obstacles.push(barrier);
  const posts = [-6.35, -5.5, -4.66, -3.8];
  const ropeZ = -2.75;
  const base = new THREE.CylinderGeometry(0.1, 0.1, 0.025, 20);
  const post = new THREE.CylinderGeometry(0.018, 0.018, 0.72, 10);
  const knob = new THREE.SphereGeometry(0.036, 12, 10);
  posts.forEach((x, i) => {
    add(base, mats.gold, x, FLOOR_Y + 0.012, ropeZ, barrier);
    add(post, mats.gold, x, FLOOR_Y + 0.37, ropeZ, barrier);
    add(knob, mats.gold, x, FLOOR_Y + 0.75, ropeZ, barrier);
    const next = posts[i + 1];
    if (next === undefined) return;
    const sag = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, FLOOR_Y + 0.67, ropeZ),
      new THREE.Vector3((x * 3 + next) / 4, FLOOR_Y + 0.53, ropeZ),
      new THREE.Vector3((x + next) / 2, FLOOR_Y + 0.485, ropeZ),
      new THREE.Vector3((x + next * 3) / 4, FLOOR_Y + 0.53, ropeZ),
      new THREE.Vector3(next, FLOOR_Y + 0.67, ropeZ),
    ]);
    barrier.add(new THREE.Mesh(new THREE.TubeGeometry(sag, 16, 0.017, 6), rope));
  });

  standIn('museum', ...barrier.children);

  // A chain fit for a giant, and a plant in the corner of the glass
  const plinth = new THREE.Group();
  plinth.position.set(-4.02, FLOOR_Y, 0.5);
  box(0.42, 0.92, 0.42, mats.black, 0, 0.46, 0, plinth);
  [0, 1, 2].forEach((i) => {
    const link = add(new THREE.TorusGeometry(0.1, 0.032, 8, 20), mats.gold, 0, 1.075 + i * 0.19, 0, plinth);
    link.rotation.y = i === 1 ? 1.92 : 0.35;
    link.scale.y = 1.25;
  });
  const plant = new THREE.Group();
  plant.position.set(-6.34, FLOOR_Y, 0.6);
  add(new THREE.CylinderGeometry(0.185, 0.14, 0.31, 14), plaster, 0, 0.155, 0, plant);
  const leaves = new THREE.MeshStandardMaterial({ color: 0x3b633c, roughness: 0.78 });
  const plantCanopy = add(new THREE.IcosahedronGeometry(0.26, 1), leaves, 0, 1.15, 0, plant);
  plantCanopy.scale.y = 1.6;
  plantCanopy.userData.navPassable = true;
  [plinth, plant].forEach((piece) => {
    standIn('museum', ...piece.children);
    group.add(piece);
    obstacles.push(piece);
  });

  // Ceiling track lights
  const can = new THREE.CylinderGeometry(0.038, 0.05, 0.16, 12);
  const bulbs: Quad[] = [];
  (
    [
      [-5.1, 2.9],
      [-2.1, 2.2],
    ] as const
  ).forEach(([x, w]) => {
    standIn('museum', add(new THREE.BoxGeometry(w, 0.035, 0.04), mats.black, x, 6.5, -2.35));
    for (let i = 0; i < 4; i++) {
      const cx = x - w / 2 + (w * (i + 0.5)) / 4;
      standIn('museum', add(can, mats.black, cx, 6.39, -2.38)).rotation.x = 0.55;
      bulbs.push({
        width: 0.07,
        height: 0.07,
        at: new THREE.Matrix4().makeRotationX(Math.PI / 2 + 0.55).setPosition(cx, 6.315, -2.425),
      });
    }
  });
  group.add(quads(new THREE.MeshBasicMaterial({ color: 0xffe9c4 }), bulbs));

  const light = new THREE.PointLight(0xffe3bd, 4.2, 9, 1.5);
  light.position.set(-4.2, 6.0, -1.3);
  group.add(light);

  let hung = false;
  return {
    group,
    walls,
    exhibits,
    benches,
    obstacles,
    light,
    hangPhotos: () => {
      if (hung) return;
      hung = true;
      hanging.forEach(({ url, material }) => {
        let gone = false;
        material.addEventListener('dispose', () => {
          gone = true;
          material.map?.dispose();
        });
        new THREE.TextureLoader().load(url, (tex: THREE.Texture) => {
          if (gone) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = isMobileOrLowMemDevice() ? 4 : 8;
          material.map = tex;
          material.color.set(0xffffff);
          material.needsUpdate = true;
        });
      });
    },
    setVideos: (next) => {
      videos = next.slice(0, COVER_COUNT);
      covers.setVideos(videos);
      paintScreenCards();
      exhibits.slice(PHOTOS.length + ART.length + 1).forEach((exhibit, i) => {
        const video = videos[i];
        exhibit.item = video?.id ?? '';
        exhibit.label = video?.title || 'Museum Video';
      });
    },
  };
}
