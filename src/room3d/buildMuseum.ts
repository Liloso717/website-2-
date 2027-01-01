/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { WallVideo } from '../services/villaMedia';
import { IRL_WALL_PICTURE, MUSEUM_PHOTOS } from './museumCatalog';
import { DEEPER, DIVE, LANDING_DOORWAY, LANDING_WAY } from './houseSize';
import { standIn } from './detailedRooms';
import { GALLERY_LAMPS, lightForGallery } from './galleryLight';
import { gridCrop, quads, type Quad } from './quads';
import { softBox } from './softBox';
import { COVER_COUNT, type VideoCoversHandle } from './videoCovers';
import type { VideoReelHandle } from './videoReel';
import { BODY, drawnSurface, HEADING, siteFonts } from './wallPictures';
import {
  extractCanvasRgbaAndRelease,
  isMobileOrLowMemDevice,
  releaseCanvas,
} from '../dressup/utils/mobilePerf';
import { createEpoxyTigerFloor, createEpoxyTigerWall, createSolidTigerEpoxyFloor } from './marble';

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
  /** Benches, rope posts, the chain, Art Book stand, and the plant, to walk around */
  obstacles: THREE.Object3D[];
  /** Tappable museum lectern holding the Biggs Art Photo Book (cartoon & 3D character art) */
  artBookStand: THREE.Group;
  /** Loads the photos. Kept back so the rest of the house appears first. */
  hangPhotos: () => void;
  setVideos: (videos: WallVideo[]) => void;
}

const FLOOR_Y = 3.6;
const BACK_Z = -3.61;
const RIGHT_X = -0.85;
const FACING_LEFT = -Math.PI / 2;
/** The hero framed IRL photos on the back wall, and the 12-photo IRL gallery wall beside them */
const PHOTOS = MUSEUM_PHOTOS.filter((photo) => !photo.crop);
const IRL_WALL = MUSEUM_PHOTOS.filter((photo) => photo.crop);

/** The first screen plays the reel; the rest show the newest videos, in order */
const SCREENS: { size: [number, number]; at: [number, number, number]; turn: number }[] = [
  { size: [0.94, 1.4], at: [-2.12, 5.12, BACK_Z], turn: 0 },
  { size: [0.6, 1.066], at: [-2.97, 5.05, BACK_Z], turn: 0 },
  { size: [0.6, 1.066], at: [-1.27, 5.05, BACK_Z], turn: 0 },
  // Moved off the fishtank wall so they don't
  // cover Biggs's tank glass; rehung on the clean south divider wall.
  { size: [0.6, 1.066], at: [RIGHT_X, 5.05, 5.55], turn: FACING_LEFT },
  { size: [0.6, 1.066], at: [RIGHT_X, 5.05, 6.27], turn: FACING_LEFT },
  { size: [0.6, 1.066], at: [RIGHT_X, 5.05, 6.99], turn: FACING_LEFT },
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
  const plaster = new THREE.MeshStandardMaterial({ color: 0xf3efe7, roughness: 0.94, emissive: 0xf3e6d2, emissiveIntensity: 0.16 });
  // The walls themselves: the floor's see-through epoxy pour, tiger print kept over it.
  // Shared house-wide; the gallery lighting below only darkens it inside this room.
  const wall = createEpoxyTigerWall();
  const seat = new THREE.MeshStandardMaterial({ color: 0x23201e, roughness: 0.5 });
  const rope = new THREE.MeshStandardMaterial({ color: 0x138a86, roughness: 0.7 });
  const leaves = new THREE.MeshStandardMaterial({ color: 0x3b633c, roughness: 0.78 });
  // Dark in here, so the pictures and screens stand out under their spotlights
  [plaster, wall, seat, rope, leaves, mats.black, mats.gold, mats.oak, mats.walnut].forEach((mat) => lightForGallery(mat));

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
  box(0.2, 3.05, 4.78, mats.concrete, -6.8, 5.08, -1.335, walls);
  box(3.36, 2.98, 0.04, wall, -5.12, 5.08, -3.63, walls);
  box(2.66, 2.98, 0.04, wall, -2.12, 5.08, -3.63, walls);
  box(0.03, 2.98, 4.6, wall, -6.685, 5.08, -1.35, walls);
  // East wall skin (museum side of the divider): clean see-through tiger
  // epoxy wall, with Mike's ONE big fishtank filling inside his red
  // line built into it — full span between the doorways (z -2.5..3.1),
  // floor to the red top line (y 3.6..6.4). Only headers stay skin;
  // both doorways open; no tank anywhere else. The lookbook pictures
  // that hung on this glass moved to the library back wall (see
  // museumCatalog) so nothing covers the tank or the gallery beyond.
  const skin = (y0: number, y1: number, z0: number, z1: number) =>
    box(0.05, y1 - y0, z1 - z0, wall, -0.825, (y0 + y1) / 2, (z0 + z1) / 2, walls);
  skin(5.745, 6.605, -3.76, LANDING_WAY.z1); // header over the back doorway
  skin(6.4, 6.605, LANDING_WAY.z1, LANDING_DOORWAY.z0); // header over the big tank
  skin(5.885, 6.605, LANDING_DOORWAY.z0, LANDING_DOORWAY.z1); // clean header, doorway open below
  skin(3.555, 6.605, LANDING_DOORWAY.z1, 7.66); // clean wall to the front corner (screens rehung here)
  box(0.1, 2.98, 0.75, wall, -3.45, 5.08, -3.3, walls);
  // See-through epoxy glass floor, Mike's teal swirl pour with the tiger
  // print over it in the strong floor print, so the stripes read at a slant:
  // the UGC studio below still shows through the tinted field between them.
  // One continuous seamless sheet — no square tiles or pane divisions, the
  // swirls and print flow uninterrupted; only a clean steel perimeter edge.
  // Same top height as the old oak (3.6), so walking height and nav are
  // unchanged. Tinted glass, not a mirror — no extra render pass. Like the
  // plain glass before it, the floor isn't gallery-darkened, so the print
  // stays readable in the dim room.
  const floor = createEpoxyTigerFloor();
  const glassFloor = (w: number, d: number, x: number, z: number) => {
    // A face each way at the old slab's top (3.6) and bottom (3.55), never
    // one transparent box: its far face blended through the near one
    const face = (y: number, down: boolean) => {
      const paneMesh = add(new THREE.PlaneGeometry(w, d), floor, x, y, z);
      paneMesh.rotation.x = down ? Math.PI / 2 : -Math.PI / 2;
      paneMesh.castShadow = false;
      paneMesh.receiveShadow = false;
      paneMesh.renderOrder = 2;
    };
    face(3.6, false);
    face(3.55, true);
    const beam = (bw: number, bd: number, bx: number, bz: number) => {
      const b = box(bw, 0.09, bd, mats.black, bx, 3.555, bz);
      b.castShadow = false;
    };
    // Perimeter frame, top flush with the glass
    beam(w, 0.09, x, z - d / 2 + 0.045);
    beam(w, 0.09, x, z + d / 2 - 0.045);
    beam(0.09, d, x - w / 2 + 0.045, z);
    beam(0.09, d, x + w / 2 - 0.045, z);
  };
  glassFloor(3.3, 4.65, -5.12, -1.35);
  glassFloor(2.75, 3.35 + DEEPER, -2.14, -2.0 + DEEPER / 2);
  const thresholdFloor = createSolidTigerEpoxyFloor();
  // Clean solid thresholds in both doorways (the big tank fills the
  // wall between them, never under or across either doorway)
  box(0.51, 0.05, LANDING_DOORWAY.z1 - LANDING_DOORWAY.z0, thresholdFloor, -0.625, 3.575, (LANDING_DOORWAY.z0 + LANDING_DOORWAY.z1) / 2);
  box(0.42, 0.05, 3.76 + LANDING_WAY.z1, thresholdFloor, -0.58, 3.575, (LANDING_WAY.z1 - 3.76) / 2);
  // The museum ceiling matches the walls: see-through teal epoxy with the
  // tiger print. Same slab, same place, still in the walls group so the
  // cutaway hides it with the shell; exhibits and floor untouched
  // A face each way at the old slab's bottom (6.545) and top (6.595)
  const ceiling = add(new THREE.PlaneGeometry(6.1, 4.7 + DEEPER), wall, -3.8, 6.545, -1.35 + DEEPER / 2, walls);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.name = 'museum ceiling, see-through epoxy tiger';
  ceiling.castShadow = false;
  ceiling.renderOrder = 1;
  const ceilingTop = add(new THREE.PlaneGeometry(6.1, 4.7 + DEEPER), wall, -3.8, 6.595, -1.35 + DEEPER / 2, walls);
  ceilingTop.rotation.x = -Math.PI / 2;
  ceilingTop.castShadow = false;
  ceilingTop.renderOrder = 1;

  // Front glass, in step with the loft's — with an open gold-framed museum doorway aligned to the diveboard walkway
  const pane = (w: number, x: number, z: number, turn = 0, h = 2.92, y = 5.08) => {
    const mesh = add(new THREE.PlaneGeometry(w, h), mats.glass, x, y, z, walls);
    mesh.rotation.y = turn;
  };
  const diveDoorX0 = DIVE.x - 0.54;
  const diveDoorX1 = DIVE.x + 0.54;
  const diveDoorTop = FLOOR_Y + 2.38;
  // Left & right glass panes flanking the museum dive doorway, plus transom pane above it
  pane(diveDoorX0 - -6.62, (-6.62 + diveDoorX0) / 2, 1.0);
  pane(-3.5 - diveDoorX1, (diveDoorX1 + -3.5) / 2, 1.0);
  pane(diveDoorX1 - diveDoorX0, DIVE.x, 1.0, 0, 6.54 - diveDoorTop, (diveDoorTop + 6.54) / 2);
  // Brushed-gold doorway portal framing & threshold strip (always visible as the entrance to the dive walkway)
  box(0.08, 2.96, 0.11, mats.gold, diveDoorX0, 5.08, 1.0);
  box(0.08, 2.96, 0.11, mats.gold, diveDoorX1, 5.08, 1.0);
  box(diveDoorX1 - diveDoorX0 + 0.12, 0.08, 0.11, mats.gold, DIVE.x, diveDoorTop, 1.0);
  box(diveDoorX1 - diveDoorX0 + 0.04, 0.025, 0.16, mats.gold, DIVE.x, FLOOR_Y + 0.008, 1.0);
  // Open frameless glass door leaf hinged on the left jamb, swung clear of the running lane
  const doorLeaf = new THREE.Group();
  doorLeaf.position.set(diveDoorX0 + 0.04, FLOOR_Y, 1.03);
  doorLeaf.rotation.y = 1.18;
  const leafGlass = add(new THREE.PlaneGeometry(0.92, 2.3), mats.glass, 0.46, 1.16, 0, doorLeaf);
  leafGlass.material = mats.glass;
  box(0.035, 2.32, 0.035, mats.gold, 0.02, 1.16, 0, doorLeaf);
  box(0.025, 0.36, 0.045, mats.gold, 0.84, 1.08, 0, doorLeaf);
  walls.add(doorLeaf);
  // The fun slide bursts through this pane on its way to the cereal bowl: a framed opening for it
  pane(4.85, -3.5, 3.525, Math.PI / 2);
  pane(0.35, -3.5, 7.125, Math.PI / 2);
  box(0.1, 3.04, 0.09, mats.gold, -3.5, 5.08, 5.95);
  box(0.1, 3.04, 0.09, mats.gold, -3.5, 5.08, 6.95);
  pane(2.75, -2.1, -0.3 + DEEPER);
  [-6.62, -4.33, -3.5].forEach((x) => box(0.09, 3.04, 0.1, mats.black, x, 5.08, 1.0, walls));
  [2.55, 4.1, 5.65, 7.2].forEach((z) => box(0.1, 3.04, 0.09, mats.black, -3.5, 5.08, z, walls));
  [-3.44, -2.1, -0.86].forEach((x) => box(0.085, 3.04, 0.09, mats.black, x, 5.08, -0.3 + DEEPER, walls));
  // Keep bottom sill segmented around the museum dive doorway so nothing crosses the running lane
  box(diveDoorX0 - -6.62, 0.09, 0.1, mats.black, (-6.62 + diveDoorX0) / 2, 3.6, 1.0, walls);
  box(-3.5 - diveDoorX1, 0.09, 0.1, mats.black, (diveDoorX1 + -3.5) / 2, 3.6, 1.0, walls);
  box(3.4, 0.09, 0.1, mats.black, -5.2, 6.56, 1.0, walls);
  [3.6, 6.56].forEach((y) => {
    box(0.1, 0.09, DEEPER + 0.2, mats.black, -3.5, y, 1.1 + DEEPER / 2, walls);
    box(2.65, 0.09, 0.09, mats.black, -2.15, y, -0.3 + DEEPER, walls);
  });

  const exhibits: MuseumHandle['exhibits'] = [];
  const mounts: Quad[] = [];
  const photoCards: Quad[] = [];
  const hanging: { url: string; material: THREE.MeshBasicMaterial; isAtlas?: boolean }[] = [];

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
    // The model file has the first three's frames. The rest keep these
    if (i < 3) standIn('museum', edge, lip, arm, lamp);

    mounts.push({ width: w + border * 2, height: h + border * 2, at: onWall(at, turn, 0, 0, 0.064) });
    photoCards.push({
      width: CARD_W,
      height: CARD_H,
      at: onWall(at, turn, w / 2 + border - CARD_W / 2, -h / 2 - border - 0.19, 0.016),
      crop: gridCrop(i, 2, Math.ceil(PHOTOS.length / 2)),
    });
    exhibits.push({ object: frame, label: title, item, kind: 'photo' });
  });

  // The Biggs IRL Photos wall: slim gold & black frames on the left wall, one batched texture & draw call.
  const irlWallPicture = new THREE.MeshBasicMaterial({ color: 0xd9d3c6, toneMapped: false });
  hanging.push({ url: IRL_WALL_PICTURE, material: irlWallPicture, isAtlas: true });
  group.add(
    quads(
      irlWallPicture,
      IRL_WALL.map(({ size: [width, height], at, turn, crop }) => ({ width, height, at: onWall(at, turn, 0, 0, 0.034), crop }))
    )
  );
  IRL_WALL.forEach(({ item, title, size: [w, h], at, turn }) => {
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
  group.add(quads(new THREE.MeshBasicMaterial({ color: 0xd8cfbe }), mounts));

  // The screens' own glow on the wall behind them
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
  lightPool(halos, 0x6fe0d6, 0.26);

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
  const photoCard = drawnSurface(CARD_PX * 2, Math.round((CARD_PX * CARD_H) / CARD_W) * Math.ceil(PHOTOS.length / 2));
  const paintPhotoCards = () =>
    photoCard.paint((ctx) =>
      PHOTOS.forEach(({ title, note }, i) => card(ctx, i, CARD_H / CARD_W, title, note, ['#ffffff', '#1a1c22', '#5b5e68']))
    );
  photoCard.material.color.set(0xbdb29d); // white paper in a dim room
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
      // Keeps the gold readable when the walls are down and it's against the sky
      ctx.shadowColor = 'rgba(6, 22, 20, 0.7)';
      ctx.shadowBlur = 12;
      ctx.font = `800 150px ${HEADING}`;
      ctx.fillStyle = '#f4d482';
      ctx.fillText('Photos', 12, 96, 1000);
      ctx.fillText('Videos', 12, 288, 1000);
      ctx.font = `800 104px ${HEADING}`;
      ctx.textAlign = 'center';
      ctx.fillText('Biggs IRL Photos', 512, 480, 1000);
    });
  group.add(
    quads(sign.material, [
      { width: 1.7, height: 0.319, at: onWall([-5.65, 6.15, BACK_Z], 0, 0, 0, 0.004), crop: [0, 0, 1, 1 / 3] },
      { width: 1.7, height: 0.319, at: onWall([-2.47, 6.15, BACK_Z], 0, 0, 0, 0.004), crop: [0, 1 / 3, 1, 2 / 3] },
      { width: 1.6, height: 0.3, at: onWall([-6.665, 6.37, -1.42], Math.PI / 2, 0, 0, 0.004), crop: [0, 2 / 3, 1, 1] },
    ])
  );

  // Hardcover Biggs Art Photo Book resting on a walnut & gold museum reading lectern.
  // Keeps all cartoon / 3D character art in a tactile photo book, separate from the IRL artist walls.
  const artBookStand = new THREE.Group();
  artBookStand.position.set(-5.08, FLOOR_Y, -0.25);
  artBookStand.rotation.y = 0.2;
  group.add(artBookStand);
  // Plinth base + gold collar + fluted column + upper collar
  box(0.46, 0.05, 0.38, mats.black, 0, 0.025, 0, artBookStand);
  box(0.36, 0.028, 0.3, mats.gold, 0, 0.064, 0, artBookStand);
  box(0.14, 0.88, 0.14, mats.walnut, 0, 0.515, 0, artBookStand);
  box(0.22, 0.032, 0.2, mats.gold, 0, 0.965, 0, artBookStand);
  // Angled lectern top & book cradle
  const lectern = new THREE.Group();
  lectern.position.set(0, 1.02, 0);
  lectern.rotation.x = 0.42;
  artBookStand.add(lectern);
  box(0.54, 0.034, 0.4, mats.walnut, 0, 0, 0, lectern);
  box(0.54, 0.03, 0.024, mats.gold, 0, 0.028, 0.188, lectern);
  // Hardcover Biggs Art Photo Book (black cloth cover, cream gilded page block, gold spine & cover foil)
  box(0.33, 0.044, 0.27, mats.black, 0, 0.04, -0.005, lectern);
  const pageBlockMat = new THREE.MeshStandardMaterial({ color: 0xebe2ce, roughness: 0.78 });
  lightForGallery(pageBlockMat);
  box(0.305, 0.032, 0.252, pageBlockMat, 0.006, 0.04, -0.005, lectern);
  box(0.026, 0.048, 0.274, mats.gold, -0.156, 0.04, -0.005, lectern);
  const bookCover = drawnSurface(512, 640);
  const paintBookCover = () =>
    bookCover.paint((ctx) => {
      ctx.fillStyle = '#091416';
      ctx.fillRect(0, 0, 512, 640);
      ctx.strokeStyle = '#d8b15a';
      ctx.lineWidth = 10;
      ctx.strokeRect(24, 24, 464, 592);
      ctx.lineWidth = 2;
      ctx.strokeRect(42, 42, 428, 556);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d8b15a';
      ctx.font = `700 28px ${BODY}`;
      ctx.fillText('THE W CLUB EDITION', 256, 118);
      ctx.fillStyle = '#f8e6b4';
      ctx.font = `800 84px ${HEADING}`;
      ctx.fillText('BIGGS', 256, 252);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 50px ${HEADING}`;
      ctx.fillText('ART PHOTO', 256, 344);
      ctx.fillText('BOOK', 256, 404);
      ctx.fillStyle = '#d8b15a';
      ctx.fillRect(156, 462, 200, 3);
      ctx.fillStyle = '#b7d6d8';
      ctx.font = `600 24px ${BODY}`;
      ctx.fillText('32 CHARACTER & 3D WORKS', 256, 516);
      ctx.fillStyle = '#d8b15a';
      ctx.font = `700 22px ${BODY}`;
      ctx.fillText('TAP TO FLIP THROUGH', 256, 560);
    });
  const coverMesh = add(new THREE.PlaneGeometry(0.285, 0.245), bookCover.material, 0.008, 0.064, -0.005, lectern);
  coverMesh.rotation.x = -Math.PI / 2;

  const paintWords = () => {
    paintPhotoCards();
    paintScreenCards();
    paintSign();
    paintBookCover();
  };
  paintWords();
  void siteFonts().then(paintWords);

  // No freestanding wall at the entrance — Mike had it removed, and its
  // five pictures rehung on the library back, side wall and front glass
  // (see museumCatalog). The entry sightline stays open.
  const obstacles: THREE.Object3D[] = [artBookStand];

  // Benches (also tappable so Biggs can sit and admire the photo or video gallery)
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
  // Track rails for the IRL left wall and south video wall
  box(0.04, 0.035, 3.1, mats.black, -5.28, 6.5, -1.42).castShadow = false;
  box(0.04, 0.035, 1.75, mats.black, -1.97, 6.5, -1.43).castShadow = false;
  box(0.04, 0.035, 2.3, mats.black, -1.95, 6.5, 6.0).castShadow = false;
  const down = new THREE.Vector3(0, -1, 0);
  const beams: Quad[] = [];
  GALLERY_LAMPS.forEach(({ from, to, spread, wall }) => {
    const at = new THREE.Vector3(...from);
    const aim = new THREE.Vector3(...to).sub(at).normalize();
    if (wall !== 'back') {
      const lamp = add(can, mats.black, at.x, at.y + 0.03, at.z);
      lamp.quaternion.setFromUnitVectors(down, aim);
      bulbs.push({
        width: 0.075,
        height: 0.075,
        at: new THREE.Matrix4()
          .makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), aim))
          .setPosition(lamp.position.clone().addScaledVector(aim, 0.085)),
      });
    }
    // A faint shaft of light from the lamp, flat to the back wall, which is mostly seen straight on
    if (wall !== 'back') return;
    const long = 1.25;
    const across = new THREE.Vector3(1, 0, 0);
    across.addScaledVector(aim, -across.dot(aim)).normalize();
    const up = aim.clone().negate();
    beams.push({
      width: Math.tan(spread) * long * 2,
      height: long,
      at: new THREE.Matrix4()
        .makeBasis(across, up, across.clone().cross(up))
        .setPosition(at.clone().addScaledVector(aim, 0.1 + long / 2)),
    });
  });
  group.add(quads(new THREE.MeshBasicMaterial({ color: 0xffe9c4 }), bulbs));

  const beam = drawnSurface(64, 128, true);
  beam.paint((ctx) => {
    const px = ctx.createImageData(64, 128);
    for (let y = 0; y < 128; y++) {
      const down = y / 127;
      const half = 0.06 + down * 0.94;
      for (let x = 0; x < 64; x++) {
        const side = Math.abs((x + 0.5) / 32 - 1) / half;
        const i = (y * 64 + x) * 4;
        px.data[i] = px.data[i + 1] = px.data[i + 2] = 255;
        px.data[i + 3] = 255 * Math.max(0, 1 - side * side) ** 1.5 * (1 - down) ** 1.4;
      }
    }
    ctx.putImageData(px, 0, 0);
  });
  beam.material.color.set(0xffdca6);
  beam.material.opacity = 0.34;
  beam.material.blending = THREE.AdditiveBlending;
  beam.material.side = THREE.DoubleSide;
  beam.material.depthWrite = false;
  const shafts = quads(beam.material, beams);
  shafts.renderOrder = 3;
  shafts.raycast = () => {};
  walls.add(shafts); // they go with the walls and ceiling

  let hung = false;
  return {
    group,
    walls,
    exhibits,
    benches,
    obstacles,
    artBookStand,
    hangPhotos: () => {
      if (hung) return;
      hung = true;
      const mobile = isMobileOrLowMemDevice();
      const loader = mobile ? null : new THREE.TextureLoader();
      const queue = hanging.slice();
      const maxConcurrent = mobile ? 1 : 4;
      let active = 0;

      const pump = () => {
        while (active < maxConcurrent && queue.length > 0) {
          const item = queue.shift()!;
          active += 1;
          let gone = false;
          item.material.addEventListener('dispose', () => {
            gone = true;
            item.material.map?.dispose();
          });
          const finish = () => {
            active -= 1;
            if (queue.length > 0) {
              if (mobile) window.setTimeout(pump, 60);
              else pump();
            }
          };

          if (mobile) {
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => {
              if (gone) {
                img.src = '';
                finish();
                return;
              }
              const maxDim = 4096; // full-res artwork (Mike: no graphics downgrades)
              const nw = img.naturalWidth || img.width || 1;
              const nh = img.naturalHeight || img.height || 1;
              const scale = Math.min(1, maxDim / Math.max(nw, nh));
              const w = Math.max(1, Math.round(nw * scale));
              const h = Math.max(1, Math.round(nh * scale));
              const c = document.createElement('canvas');
              c.width = w;
              c.height = h;
              const ctx = c.getContext('2d', { willReadFrequently: true }) || c.getContext('2d');
              if (!ctx) {
                img.src = '';
                releaseCanvas(c);
                finish();
                return;
              }
              ctx.drawImage(img, 0, 0, w, h);
              img.src = '';
              const baked = extractCanvasRgbaAndRelease(c);
              if (!baked || gone) {
                finish();
                return;
              }
              const tex = new THREE.DataTexture(
                baked.data,
                baked.width,
                baked.height,
                THREE.RGBAFormat,
                THREE.UnsignedByteType
              );
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.flipY = true;
              tex.generateMipmaps = true;
              tex.minFilter = THREE.LinearMipmapLinearFilter;
              tex.magFilter = THREE.LinearFilter;
              tex.anisotropy = 2;
              tex.needsUpdate = true;
              item.material.map = tex;
              item.material.color.set(0xffffff);
              item.material.needsUpdate = true;
              finish();
            };
            img.onerror = () => {
              img.src = '';
              finish();
            };
            img.src = item.url;
            continue;
          }

          loader!.load(
            item.url,
            (tex: THREE.Texture) => {
              if (gone) {
                tex.dispose();
                finish();
                return;
              }
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.anisotropy = 8;
              item.material.map = tex;
              item.material.color.set(0xffffff);
              item.material.needsUpdate = true;
              finish();
            },
            undefined,
            () => finish()
          );
        }
      };
      pump();
    },
    setVideos: (next) => {
      videos = next.slice(0, COVER_COUNT);
      covers.setVideos(videos);
      paintScreenCards();
      exhibits.slice(PHOTOS.length + IRL_WALL.length + 1).forEach((exhibit, i) => {
        const video = videos[i];
        exhibit.item = video?.id ?? '';
        exhibit.label = video?.title || 'Museum Video';
      });
    },
  };
}
