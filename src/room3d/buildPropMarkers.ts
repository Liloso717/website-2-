/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/** Small icons floating over the things you can use, always the same size on screen. */
export type PropIcon = 'shirt' | 'book' | 'music' | 'tag' | 'magazine' | 'pc' | 'person' | 'photos' | 'calendar' | 'globe' | 'telescope' | 'camera' | 'waves' | 'balls' | 'dumbbell' | 'sofa' | 'gem' | 'mail' | 'bitcoin' | 'gamepad' | 'swords' | 'door' | 'cup' | 'star' | 'slide';

export interface PropMarker {
  sprite: THREE.Sprite;
  /** The thing it belongs to */
  target: THREE.Object3D;
  /** What Biggs does there, for the prompt */
  label: string;
  /** Where he stands to use it */
  stand: THREE.Vector3;
}

const ICONS: Record<PropIcon, string[]> = {
  gamepad: [
    'M6 11h4',
    'M8 9v4',
    'M15 12h.01',
    'M18 10h.01',
    'M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258A4 4 0 0 0 17.32 5z',
  ],
  swords: [
    'M14.5 17.5 3 6V3h3l11.5 11.5',
    'M13 19l6-6',
    'M16 16l4 4',
    'M19 21l2-2',
    'M14.5 6.5 18 3h3v3l-3.5 3.5',
    'M5 14l4 4',
    'M7 17l-3 3',
    'M3 19l2 2',
  ],
  slide: [
    'M5 3v13a2 2 0 0 0 2 2h13',
    'M5 7h4',
    'M5 11h4',
    'M9 3v13',
    'm14 14 3 3 3-3',
  ],
  star: ['M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'],
  cup: ['m6 8 1.75 12.28a2 2 0 0 0 2 1.72h4.54a2 2 0 0 0 2-1.72L18 8', 'M5 8h14', 'M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0', 'm12 8 1-6h2'],
  door: ['M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14', 'M2 20h20', 'M14 12v.01'],
  gem: ['M6 3h12l4 6-10 13L2 9Z', 'M11 3 8 9l4 13 4-13-3-6', 'M2 9h20'],
  camera: [
    'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z',
    'M9 13a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  ],
  waves: [
    'M2 7c1.5 1.4 3.5 1.4 5 0s3.500-1.400 5 0s3.500 1.400 5 0s3.500-1.400 5 0',
    'M2 13c1.500 1.400 3.500 1.400 5 0s3.500-1.400 5 0s3.500 1.400 5 0s3.500-1.400 5 0',
    'M2 19c1.500 1.400 3.500 1.400 5 0s3.500-1.400 5 0s3.500 1.400 5 0s3.500-1.400 5 0',
  ],
  balls: ['M3 16a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M13 16a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0'],
  dumbbell: ['M8 12h8', 'M6 6v12', 'M18 6v12', 'M3 9v6', 'M21 9v6'],
  sofa: ['M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3', 'M3 11a2 2 0 0 1 2 2v2h14v-2a2 2 0 1 1 4 0v4a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z'],
  calendar: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M3 10h18'],
  telescope: [
    'm10.065 12.493-6.18 1.318a.934.934 0 0 1-1.108-.702l-.537-2.15a1.07 1.07 0 0 1 .691-1.265l13.504-4.44',
    'm13.56 11.747 4.332-.924',
    'm16 21-3.105-6.21',
    'M16.485 5.94a2 2 0 0 1 1.455-2.425l1.09-.272a1 1 0 0 1 1.212.727l1.515 6.06a1 1 0 0 1-.727 1.213l-1.09.272a2 2 0 0 1-2.425-1.455z',
    'm6.158 8.633 1.114 4.456',
    'm8 21 3.105-6.21',
    'M10 13a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  ],
  globe: ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0', 'M12 2a14.5 14.5 0 0 0 0 20a14.5 14.5 0 0 0 0-20', 'M2 12h20'],
  shirt: [
    'M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z',
  ],
  book: [
    'M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z',
  ],
  bitcoin: ['M6 4h8a4 4 0 0 1 0 8H8', 'M8 12h7a4 4 0 0 1 0 8H6', 'M8 4v16', 'M10 2v2', 'M14 2v2', 'M10 20v2', 'M14 20v2'],
  mail: [
    'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7',
  ],
  music: ['M9 18V5l12-2v13', 'M3 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'M15 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0'],
  tag: [
    'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z',
  ],
  photos: [
    'M18 22H4a2 2 0 0 1-2-2V6',
    'M22 13l-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18',
    'M10 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    'M8 2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z',
  ],
  person: ['M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0'],
  magazine: [
    'M12 7v14',
    'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
  ],
  pc: [
    'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    'M8 21h8',
    'M12 17v4',
  ],
};

/** The picture is bigger than the badge, which leaves an invisible edge that's easy to tap. */
const PICTURE = 128;
const BADGE = 38;
export const MARKER_PX = 50;

export function buildPropMarker(icon: PropIcon, spec: Omit<PropMarker, 'sprite'>, at: THREE.Vector3): PropMarker {
  const c = document.createElement('canvas');
  c.width = c.height = PICTURE;
  const ctx = c.getContext('2d');
  if (ctx) {
    const mid = PICTURE / 2;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#0c3a3d';
    ctx.beginPath();
    ctx.arc(mid, mid, BADGE, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f4d482';
    ctx.stroke();
    ctx.translate(mid, mid);
    ctx.scale(1.75, 1.75);
    ctx.translate(-12, -12);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ICONS[icon].forEach((d) => ctx.stroke(new Path2D(d)));
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    opacity: 0,
  });
  mat.addEventListener('dispose', () => map.dispose());
  const sprite = new THREE.Sprite(mat);
  sprite.position.copy(at);
  sprite.renderOrder = 50;
  return { ...spec, sprite };
}
