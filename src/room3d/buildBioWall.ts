/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import portraitUrl from '../assets/images/villa_bio_portrait_460.webp';
import sealUrl from '../assets/images/villa_seal_512.webp';
import { DEFAULT_SOCIAL_METRICS, shortCount, type BioSocialMetrics } from '../services/socialStats';
import { softBox } from './softBox';
import { BODY, drawCover, drawnSurface, HEADING, loadPicture, siteFonts } from './wallPictures';

/** The platforms' own icons, from Simple Icons, on a 24-unit grid */
const PLATFORMS: {
  name: string;
  href: string;
  colors: string[];
  icon: string;
  read: (m: BioSocialMetrics) => string | null;
  unit: string;
}[] = [
  {
    name: 'YouTube',
    href: 'https://www.youtube.com/@thewclubbiggs',
    colors: ['#ff0033'],
    icon: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
    read: (m) => m.youtubeViews,
    unit: 'views',
  },
  {
    name: 'X',
    href: 'https://x.com/biggs717o',
    colors: ['#0b0b0c'],
    icon: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z',
    read: (m) => m.twitterFollowers,
    unit: 'followers',
  },
  {
    name: 'TikTok',
    href: 'https://www.tiktok.com/@thewclubbiggs',
    colors: ['#0b0b0c'],
    icon: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
    read: (m) => m.tiktokFollowers,
    unit: 'followers',
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/biggs717og/',
    colors: ['#feb846', '#d62f7f', '#6a3bd0'],
    icon: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
    read: (m) => m.instagramFollowers,
    unit: 'followers',
  },
  {
    name: 'Twitch',
    href: 'https://www.twitch.tv/biggs717o',
    colors: ['#9146ff'],
    icon: 'M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z',
    read: (m) => m.twitchFollowers,
    unit: 'followers',
  },
];

const BIO =
  'Nashville-based founder, independent recording artist, YouTuber, livestreamer and model, building an independent music catalog of 109+ original releases, original digital series, radio placements and brand campaigns.';

// Metres, measured from the middle of the wall display
const WIDTH = 2.46;
const BIO_H = 1.12;
const BIO_Y = 0.555;
const PLAQUE_W = 0.462;
const PLAQUE_H = 0.93;
const PLAQUE_Y = -0.545;
const TILE = 0.29;
const TILE_Y = 0.275;
const SEAL_Y = -0.06;
const NUMBER_Y = -0.35;

export interface BioWallHandle {
  group: THREE.Group;
  /** The whole bio sign, for tapping */
  bioSign: THREE.Object3D;
  /** One per platform, for tapping, each with its web address */
  plaques: { object: THREE.Object3D; name: string; href: string }[];
  setStats: (metrics: BioSocialMetrics) => void;
}

const plaqueX = (i: number) => -WIDTH / 2 + PLAQUE_W / 2 + (i * (WIDTH - PLAQUE_W)) / (PLATFORMS.length - 1);

/** Rounded square, for the raised icon tiles */
function tileShape(size: number): THREE.Shape {
  const h = size / 2;
  const r = size * 0.22;
  const s = new THREE.Shape();
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

/** Biggs's bio, with a plaque under it for each of his socials. Flat against a wall facing +Z. */
export function buildBioWall(goldMat: THREE.Material): BioWallHandle {
  const group = new THREE.Group();
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd4dade, roughness: 0.22, metalness: 0.85 });
  const green = new THREE.MeshStandardMaterial({ color: 0x0c332d, roughness: 0.92 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x072420, roughness: 0.6 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent = group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // The bio sign
  const bioSign = new THREE.Group();
  group.add(bioSign);
  add(softBox(WIDTH + 0.07, BIO_H + 0.07, 0.05, 0.012, 2), goldMat, 0, BIO_Y, 0.025, bioSign).castShadow = true;
  const bio = drawnSurface(1640, 748);
  add(new THREE.PlaneGeometry(WIDTH, BIO_H), bio.material, 0, BIO_Y, 0.0515, bioSign);

  // The plaques. Everything printed on them is one picture laid over the raised shapes
  const shape = new THREE.ExtrudeGeometry(tileShape(TILE), { depth: 0.02, bevelEnabled: false, curveSegments: 8 });
  const disc = new THREE.CylinderGeometry(TILE / 2 + 0.008, TILE / 2 + 0.008, 0.02, 40);
  const plaques = PLATFORMS.map(({ name, href }, i) => {
    const object = new THREE.Group();
    object.position.set(plaqueX(i), PLAQUE_Y, 0);
    group.add(object);
    add(softBox(PLAQUE_W, PLAQUE_H, 0.04, 0.012, 2), chrome, 0, 0, 0.02, object).castShadow = true;
    add(softBox(PLAQUE_W - 0.028, PLAQUE_H - 0.028, 0.01, 0.004, 1), green, 0, 0, 0.041, object);
    add(shape, edge, 0, TILE_Y, 0.046, object);
    add(disc, edge, 0, SEAL_Y, 0.056, object).rotation.x = Math.PI / 2;
    return { object, name, href };
  });
  const front = drawnSurface(1640, Math.round((1640 * PLAQUE_H) / WIDTH), true);
  add(new THREE.PlaneGeometry(WIDTH, PLAQUE_H), front.material, 0, PLAQUE_Y, 0.0672);

  let portrait: HTMLImageElement | null = null;
  let seal: HTMLImageElement | null = null;
  let metrics = DEFAULT_SOCIAL_METRICS;

  const drawSeal = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    const s = r * 1.92;
    if (seal) ctx.drawImage(seal, x - s / 2, y - s / 2, s, s);
    ctx.restore();
  };

  const paintBio = () =>
    bio.paint((ctx, w, h) => {
      const split = 466;
      ctx.fillStyle = '#0c332d';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f3f2f0';
      ctx.fillRect(0, 0, split, h);
      if (portrait) drawCover(ctx, portrait, 0, 0, split, h, 0);
      ctx.fillStyle = '#d8b15a';
      ctx.fillRect(split, 0, 6, h);

      const x = 528;
      const right = w - 54;
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 104px ${HEADING}`;
      ctx.fillText('Mrbiggs717o', x, 146, right - x - 170);
      ctx.fillStyle = '#f4d482';
      ctx.font = `700 44px ${BODY}`;
      ctx.fillText('Michael Morris, Nashville, TN', x, 218);
      drawSeal(ctx, right - 66, 106, 70);

      ctx.fillStyle = '#e6efec';
      ctx.font = `500 41px ${BODY}`;
      let line = '';
      let y = 300;
      BIO.split(' ').forEach((word) => {
        if (ctx.measureText(line + word).width > right - x) {
          ctx.fillText(line, x, y);
          y += 57;
          line = '';
        }
        line += `${word} `;
      });
      ctx.fillText(line, x, y);

      ctx.fillStyle = '#f4d482';
      ctx.beginPath();
      ctx.roundRect(x, h - 128, 410, 78, 39);
      ctx.fill();
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0c3a3d';
      ctx.font = `700 37px ${BODY}`;
      ctx.fillText('Read my full bio', x + 205, h - 88);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#a9cfca';
      ctx.font = `600 35px ${BODY}`;
      ctx.fillText('Creating since 2014', x + 450, h - 88);
    });

  const paintPlaques = () =>
    front.paint((ctx, w) => {
      const px = w / WIDTH;
      const toY = (y: number) => (PLAQUE_H / 2 - y) * px;
      const size = TILE * px;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      PLATFORMS.forEach((p, i) => {
        const x = (plaqueX(i) + WIDTH / 2) * px;
        const top = toY(TILE_Y) - size / 2;
        const ink = ctx.createLinearGradient(x - size / 2, top + size, x + size / 2, top);
        p.colors.forEach((c, n) => ink.addColorStop(p.colors.length > 1 ? n / (p.colors.length - 1) : 0, c));
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.roundRect(x - size / 2, top, size, size, size * 0.22);
        ctx.fill();
        ctx.save();
        ctx.translate(x - size * 0.28, top + size * 0.22);
        ctx.scale((size * 0.56) / 24, (size * 0.56) / 24);
        ctx.fillStyle = '#ffffff';
        ctx.fill(new Path2D(p.icon), 'evenodd');
        ctx.restore();

        drawSeal(ctx, x, toY(SEAL_Y), size / 2);

        const count = p.read(metrics);
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${count ? 66 : 50}px ${BODY}`;
        ctx.fillText(count ? shortCount(count) : 'Follow', x, toY(NUMBER_Y + 0.028), 280);
        ctx.fillStyle = '#b9ccc7';
        ctx.font = `600 31px ${BODY}`;
        ctx.fillText(count ? p.unit : p.name, x, toY(NUMBER_Y - 0.055), 280);
      });
    });

  paintBio();
  paintPlaques();
  void Promise.all([loadPicture(portraitUrl), loadPicture(sealUrl), siteFonts()]).then(([a, b]) => {
    portrait = a;
    seal = b;
    paintBio();
    paintPlaques();
  });

  return {
    group,
    bioSign,
    plaques,
    setStats: (next) => {
      metrics = next;
      paintPlaques();
    },
  };
}
