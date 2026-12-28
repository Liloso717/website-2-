/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { fitText, wrapText } from './wallPictures';

/** One of his real posts, for the screens in the house */
export interface BiggsPost {
  who: string;
  /** Where it's from and how it did: "YouTube, 113 views" */
  where: string;
  text: string;
}

type Ctx = CanvasRenderingContext2D;
const sans = (weight: number, px: number) => `${weight} ${px}px "Plus Jakarta Sans", -apple-system, Arial, sans-serif`;
const clock = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** What's on his iPhone when it's in his hand: the W Club feed, with his latest posts */
export function drawPhoneFeed(ctx: Ctx, w: number, h: number, posts: BiggsPost[]) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#faf3e1';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0e1318';
  ctx.fillRect(0, 0, w, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = sans(700, 13);
  ctx.fillText(clock(), 12, 19);
  ctx.fillStyle = '#17757a';
  ctx.fillRect(0, 28, w, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = sans(800, 20);
  ctx.fillText('W Club Social', 14, 56);

  let y = 80;
  const bottom = h - 48;
  posts.forEach((post, i) => {
    ctx.font = sans(600, 14);
    const lines = wrapText(ctx, post.text, w - 48, 3);
    const tall = 34 + lines.length * 18;
    if (y + tall > bottom) return;
    const dark = i % 2 === 1;
    ctx.fillStyle = dark ? '#17757a' : '#ffffff';
    ctx.beginPath();
    ctx.roundRect(10, y, w - 20, tall, 12);
    ctx.fill();
    ctx.fillStyle = dark ? '#ffe9b8' : '#17757a';
    ctx.font = sans(800, 12);
    ctx.fillText(fitText(ctx, post.who, 110), 22, y + 19);
    ctx.font = sans(500, 11);
    ctx.fillStyle = dark ? '#d3ecec' : '#6b6250';
    ctx.textAlign = 'right';
    ctx.fillText(fitText(ctx, post.where, w - 160), w - 22, y + 19);
    ctx.textAlign = 'left';
    ctx.fillStyle = dark ? '#ffffff' : '#1b1815';
    ctx.font = sans(600, 14);
    lines.forEach((line, k) => ctx.fillText(line, 22, y + 38 + k * 18));
    y += tall + 8;
  });

  ctx.fillStyle = '#0c3a3d';
  ctx.fillRect(0, h - 40, w, 40);
  ctx.fillStyle = '#f4d482';
  ctx.font = sans(800, 15);
  ctx.textAlign = 'center';
  ['For You', 'Fits', 'Profile'].forEach((name, i) => ctx.fillText(name, (w * (i + 0.5)) / 3, h - 15));
  ctx.textAlign = 'left';
}

/** What's on the studio PC, drawn 512 by 288: the same posts, bigger, with his newest videos beside them */
export function drawPcFeed(ctx: Ctx, posts: BiggsPost[], videos: string[]) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#faf3e1';
  ctx.fillRect(0, 0, 512, 288);
  ctx.fillStyle = '#071b1e';
  ctx.fillRect(0, 0, 512, 24);
  ['#ef4444', '#f59e0b', '#22c55e'].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(14 + i * 13, 12, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#0f3035';
  ctx.beginPath();
  ctx.roundRect(124, 4, 264, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#d8e7e8';
  ctx.font = sans(700, 10);
  ctx.textAlign = 'center';
  ctx.fillText('thewclubbiggs.ai.studio', 256, 15.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#17757a';
  ctx.fillRect(0, 24, 512, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = sans(800, 18);
  ctx.fillText('W Club Social', 14, 47);

  let y = 66;
  posts.forEach((post) => {
    ctx.font = sans(600, 12.5);
    const lines = wrapText(ctx, post.text, 268, 3);
    const tall = 31 + lines.length * 16;
    if (y + tall > 262) return;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(12, y, 296, tall, 9);
    ctx.fill();
    ctx.fillStyle = '#17757a';
    ctx.font = sans(800, 11);
    ctx.fillText(fitText(ctx, post.who, 130), 26, y + 17);
    ctx.fillStyle = '#6b6250';
    ctx.font = sans(500, 10);
    ctx.textAlign = 'right';
    ctx.fillText(fitText(ctx, post.where, 130), 294, y + 17);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1b1815';
    ctx.font = sans(600, 12.5);
    lines.forEach((line, k) => ctx.fillText(line, 26, y + 34 + k * 16));
    y += tall + 7;
  });

  ctx.fillStyle = '#0c3a3d';
  ctx.beginPath();
  ctx.roundRect(320, 66, 180, 196, 9);
  ctx.fill();
  ctx.fillStyle = '#f4d482';
  ctx.font = sans(800, 13);
  ctx.fillText('Newest videos', 334, 86);
  let vy = 106;
  videos.forEach((title) => {
    ctx.font = sans(600, 11.5);
    const lines = wrapText(ctx, title, 148, 2);
    if (vy + lines.length * 14 > 256) return;
    ctx.fillStyle = '#ffffff';
    lines.forEach((line, k) => ctx.fillText(line, 334, vy + k * 14));
    vy += lines.length * 14 + 11;
  });

  ctx.fillStyle = '#071b1e';
  ctx.fillRect(0, 268, 512, 20);
  ctx.fillStyle = '#f4d482';
  ctx.font = sans(700, 10);
  ctx.textAlign = 'right';
  ctx.fillText(clock(), 500, 281.5);
  ctx.textAlign = 'left';
}
