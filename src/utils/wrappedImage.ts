/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ListenerProfile } from '../types';

export interface WrappedTrackTile {
  title: string;
  artist: string;
  artwork?: string;
}

export interface WrappedCardCanvasParams {
  profile: ListenerProfile | null;
  liveListenSeconds: number;
  savedTrackCount: number;
  score: number;
  points: number;
  wins: number;
  streakDays: number;
  playlistsMade: number;
  topMixtapeTitle: string;
  topMixtapeArtist?: string;
  topMixtapeArtwork?: string;
  topTracks?: WrappedTrackTile[];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImageWithTimeout(src: string, timeoutMs = 2600): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);
    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = src;
  });
}

function truncateText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1)}…`;
}

export async function generateWrappedCardPng(
  params: WrappedCardCanvasParams
): Promise<string> {
  const width = 1400;
  const height = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const listenSec = Math.max(params.profile?.totalListenSeconds || 0, params.liveListenSeconds);
  const minutesListened =
    listenSec > 0 && listenSec < 60 ? '<1' : String(Math.round(listenSec / 60));
  const displayName = (params.profile?.displayName || 'Guest Listener').slice(0, 22);
  const handle = params.profile?.handle || '@listener';

  const fallbackTracks: WrappedTrackTile[] = [
    { title: 'Wtfbennie N OSO', artist: 'mrbiggs717o' },
    { title: 'Sandwich Prod . Wtfbennie', artist: 'mrbiggs717o' },
    { title: 'wtfbennie x oso pt2', artist: 'mrbiggs717o' },
    { title: 'Timezones', artist: 'mrbiggs717o' },
  ];
  const gridTracks = (
    params.topTracks && params.topTracks.length > 0 ? params.topTracks : fallbackTracks
  ).slice(0, 4);
  while (gridTracks.length < 4) {
    gridTracks.push(fallbackTracks[gridTracks.length % fallbackTracks.length]);
  }

  const [avatarImg, mixtapeImg, ...loadedCovers] = await Promise.all([
    params.profile?.avatarDataUrl
      ? loadImageWithTimeout(params.profile.avatarDataUrl)
      : Promise.resolve(null),
    params.topMixtapeArtwork
      ? loadImageWithTimeout(params.topMixtapeArtwork)
      : Promise.resolve(null),
    ...gridTracks.map((t) => (t.artwork ? loadImageWithTimeout(t.artwork) : Promise.resolve(null))),
  ]);

  // 1. Stark editorial obsidian backdrop
  ctx.fillStyle = '#070709';
  ctx.fillRect(0, 0, width, height);

  const vignette = ctx.createRadialGradient(width * 0.5, height * 0.5, 220, width * 0.5, height * 0.5, 860);
  vignette.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // 2. Kraft Manila Folder Body + Right Die-Cut Tab
  const fX = 110;
  const fY = 132;
  const fW = 1110;
  const fH = 766;
  const tabW = 68;
  const tabY = fY + 18;
  const tabH = 328;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 22;

  ctx.beginPath();
  ctx.moveTo(fX + 18, fY);
  ctx.lineTo(fX + fW - 14, fY);
  ctx.quadraticCurveTo(fX + fW, fY, fX + fW, fY + 14);
  ctx.lineTo(fX + fW, tabY);
  ctx.lineTo(fX + fW + tabW - 18, tabY + 10);
  ctx.quadraticCurveTo(fX + fW + tabW, tabY + 14, fX + fW + tabW, tabY + 32);
  ctx.lineTo(fX + fW + tabW, tabY + tabH - 32);
  ctx.quadraticCurveTo(fX + fW + tabW, tabY + tabH - 12, fX + fW + tabW - 18, tabY + tabH - 6);
  ctx.lineTo(fX + fW, tabY + tabH + 22);
  ctx.lineTo(fX + fW, fY + fH - 18);
  ctx.quadraticCurveTo(fX + fW, fY + fH, fX + fW - 18, fY + fH);
  ctx.lineTo(fX + 18, fY + fH);
  ctx.quadraticCurveTo(fX, fY + fH, fX, fY + fH - 18);
  ctx.lineTo(fX, fY + 18);
  ctx.quadraticCurveTo(fX, fY, fX + 18, fY);
  ctx.closePath();

  const kraftGrad = ctx.createLinearGradient(fX, fY, fX + fW, fY + fH);
  kraftGrad.addColorStop(0, '#CAA072');
  kraftGrad.addColorStop(0.55, '#BD9162');
  kraftGrad.addColorStop(1, '#AE8254');
  ctx.fillStyle = kraftGrad;
  ctx.fill();
  ctx.restore();

  // Organic recycled kraft paper fibers
  ctx.save();
  for (let i = 0; i < 650; i += 1) {
    const sx = fX + ((i * 197) % fW);
    const sy = fY + ((i * 313) % fH);
    const dark = i % 3 === 0;
    ctx.fillStyle = dark ? 'rgba(68, 42, 18, 0.08)' : 'rgba(255, 240, 215, 0.09)';
    ctx.fillRect(sx, sy, (i % 2) + 1.2, (i % 3) + 1);
  }
  ctx.restore();

  // Subtle vertical folder center crease
  const foldGrad = ctx.createLinearGradient(fX + 515, 0, fX + 545, 0);
  foldGrad.addColorStop(0, 'rgba(65, 38, 12, 0)');
  foldGrad.addColorStop(0.5, 'rgba(65, 38, 12, 0.14)');
  foldGrad.addColorStop(1, 'rgba(255, 245, 225, 0.06)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(fX + 515, fY, 30, fH);

  // Right folder tab white label strip
  ctx.save();
  drawRoundedRect(ctx, fX + fW + 10, tabY + 30, 44, 260, 8);
  ctx.fillStyle = '#F7F4EE';
  ctx.fill();
  ctx.translate(fX + fW + 32, tabY + 160);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#191816';
  ctx.font = '600 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tabText = (handle.replace(/^@/, '') || 'THEWCLUBBIGGS').toUpperCase().slice(0, 14);
  ctx.fillText(tabText.split('').join(' '), 0, 0);
  ctx.restore();

  // 3. Tilted Pastel-Pink Vintage Library Card (Left Side)
  ctx.save();
  ctx.translate(fX + 266, fY + 372);
  ctx.rotate(-0.04);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.30)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;

  const lcW = 368;
  const lcH = 616;
  const lcX = -lcW / 2;
  const lcY = -lcH / 2;
  ctx.fillStyle = '#EBBEC2';
  ctx.fillRect(lcX, lcY, lcW, lcH);
  ctx.restore();

  ctx.save();
  ctx.translate(fX + 266, fY + 372);
  ctx.rotate(-0.04);
  ctx.strokeStyle = '#2B2123';
  ctx.fillStyle = '#1E1618';
  ctx.lineWidth = 1.5;

  // Library Card Header
  ctx.font = 'bold 17px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LISTENER WRAPPED', 0, lcY + 34);

  ctx.beginPath();
  ctx.moveTo(lcX + 18, lcY + 48);
  ctx.lineTo(lcX + lcW - 18, lcY + 48);
  ctx.stroke();

  // Profile Pic + Name/Handle block
  const avSize = 76;
  const avX = lcX + 22;
  const avY = lcY + 64;

  ctx.save();
  drawRoundedRect(ctx, avX, avY, avSize, avSize, 12);
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(avatarImg, avX, avY, avSize, avSize);
  } else {
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(avX, avY, avSize, avSize);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const initials = displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'W';
    ctx.fillText(initials, avX + avSize / 2, avY + avSize / 2);
  }
  ctx.restore();

  ctx.strokeStyle = '#2B2123';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, avX, avY, avSize, avSize, 12);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#140F10';
  ctx.font = 'italic 28px Georgia, serif';
  ctx.fillText(truncateText(displayName, 15), avX + avSize + 16, avY + 36);
  ctx.fillStyle = '#3C2B2F';
  ctx.font = '600 16px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(truncateText(handle, 19), avX + avSize + 16, avY + 62);

  // Divider below profile block
  ctx.strokeStyle = '#2B2123';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(lcX + 18, lcY + 158);
  ctx.lineTo(lcX + lcW - 18, lcY + 158);
  ctx.stroke();

  // Exact 7 Requested Stat Rows
  const statRows: Array<[string, string]> = [
    ['Score', `${Math.min(100, Math.max(0, Math.round(params.score)))}/100`],
    ['Points', params.points.toLocaleString()],
    ['Wins', params.wins.toLocaleString()],
    ['Minutes', `${minutesListened} min`],
    ['Streak', `${params.streakDays}d`],
    ['Songs Saved', String(params.savedTrackCount)],
    ['Playlists Made', String(params.playlistsMade)],
  ];

  // Vertical rule between label & value
  ctx.beginPath();
  ctx.moveTo(lcX + 162, lcY + 158);
  ctx.lineTo(lcX + 162, lcY + lcH - 22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(43, 33, 35, 0.42)';
  ctx.lineWidth = 1;
  statRows.forEach(([label, val], idx) => {
    const ry = lcY + 216 + idx * 60;
    ctx.beginPath();
    ctx.moveTo(lcX + 18, ry);
    ctx.lineTo(lcX + lcW - 18, ry);
    ctx.stroke();

    ctx.fillStyle = '#3A282C';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(label.toUpperCase(), lcX + 24, ry - 18);

    ctx.fillStyle = '#140F10';
    ctx.font = 'italic bold 26px Georgia, serif';
    ctx.fillText(val, lcX + 178, ry - 14);
  });
  ctx.restore();

  // 4. Realistic Silver Bulldog Binder Clip at Top-Left
  ctx.save();
  const clipX = fX + 258;
  const clipY = fY - 12;
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;

  const handleGrad = ctx.createLinearGradient(clipX - 30, clipY - 70, clipX + 30, clipY - 10);
  handleGrad.addColorStop(0, '#E5E7EB');
  handleGrad.addColorStop(0.45, '#FFFFFF');
  handleGrad.addColorStop(0.75, '#9CA3AF');
  handleGrad.addColorStop(1, '#D1D5DB');
  drawRoundedRect(ctx, clipX - 28, clipY - 68, 56, 72, 16);
  ctx.fillStyle = handleGrad;
  ctx.fill();
  ctx.strokeStyle = '#6B7280';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(clipX, clipY - 40, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#070709';
  ctx.fill();
  ctx.strokeStyle = '#9CA3AF';
  ctx.lineWidth = 2;
  ctx.stroke();

  const jawGrad = ctx.createLinearGradient(clipX - 66, clipY - 6, clipX + 66, clipY + 46);
  jawGrad.addColorStop(0, '#9CA3AF');
  jawGrad.addColorStop(0.3, '#F3F4F6');
  jawGrad.addColorStop(0.65, '#9CA3AF');
  jawGrad.addColorStop(1, '#E5E7EB');
  drawRoundedRect(ctx, clipX - 68, clipY - 4, 136, 46, 8);
  ctx.fillStyle = jawGrad;
  ctx.fill();
  ctx.strokeStyle = '#4B5563';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(clipX - 62, clipY + 26);
  ctx.lineTo(clipX + 62, clipY + 26);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // 5. Right-Side Bottom Slip: TOP MIXTAPE
  const sheetX = fX + 544;
  const sheetY = fY + 24;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(sheetX + 10, fY + 596, 488, 144);
  ctx.restore();

  // Mixtape thumbnail + title
  const mtX = sheetX + 28;
  const mtY = fY + 616;
  const mtSize = 104;
  if (mixtapeImg) {
    ctx.save();
    ctx.filter = 'grayscale(100%) contrast(116%)';
    ctx.drawImage(mixtapeImg, mtX, mtY, mtSize, mtSize);
    ctx.restore();
  } else {
    ctx.fillStyle = '#18181B';
    ctx.fillRect(mtX, mtY, mtSize, mtSize);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mtX + mtSize / 2, mtY + mtSize / 2, 32, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#6B6660';
  ctx.font = 'bold 13px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('TOP MIXTAPE', mtX + mtSize + 20, mtY + 34);

  ctx.fillStyle = '#141413';
  ctx.font = 'bold italic 28px Georgia, serif';
  ctx.fillText(truncateText(params.topMixtapeTitle, 21), mtX + mtSize + 20, mtY + 70);

  if (params.topMixtapeArtist) {
    ctx.fillStyle = '#57534E';
    ctx.font = '16px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(truncateText(params.topMixtapeArtist, 28), mtX + mtSize + 20, mtY + 98);
  }

  // 6. Paper-Clipped White 2x2 Contact Sheet: TOP SONGS
  const contactW = 486;
  const contactH = 556;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#F9F8F5';
  ctx.fillRect(sheetX, sheetY, contactW, contactH);
  ctx.restore();

  // Vertical margin labels ("2026" & "Top Songs")
  ctx.save();
  ctx.translate(sheetX + 26, sheetY + 56);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#22211F';
  ctx.font = '600 18px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('2026', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(sheetX + 26, sheetY + contactH - 90);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#1A1918';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Top Songs', 0, 0);
  ctx.restore();

  // 2x2 High-Contrast Monochrome Square Frames
  const tileSize = 196;
  const tileGap = 16;
  const gridStartX = sheetX + 56;
  const gridStartY = sheetY + 24;

  gridTracks.forEach((track, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = gridStartX + col * (tileSize + tileGap);
    const ty = gridStartY + row * (tileSize + 50);

    ctx.fillStyle = '#18181B';
    ctx.fillRect(tx, ty, tileSize, tileSize + 34);

    const img = loadedCovers[idx];
    if (img) {
      ctx.save();
      ctx.filter = 'grayscale(100%) contrast(116%)';
      ctx.drawImage(img, tx + 6, ty + 6, tileSize - 12, tileSize - 12);
      ctx.restore();
    } else {
      const tileGrad = ctx.createLinearGradient(tx, ty, tx + tileSize, ty + tileSize);
      tileGrad.addColorStop(0, idx % 2 === 0 ? '#2D2D30' : '#3F3F46');
      tileGrad.addColorStop(1, '#141417');
      ctx.fillStyle = tileGrad;
      ctx.fillRect(tx + 6, ty + 6, tileSize - 12, tileSize - 12);

      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx + tileSize / 2, ty + tileSize / 2, 52, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 18px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`#0${idx + 1}`, tx + tileSize / 2, ty + tileSize / 2 + 6);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = '#F4F4F5';
    ctx.font = '600 13px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(truncateText(track.title.toUpperCase(), 21), tx + 8, ty + tileSize + 20);
  });

  // Silver wire paperclip at top of contact sheet
  ctx.save();
  ctx.translate(sheetX + 110, sheetY + 14);
  ctx.rotate(-0.18);
  ctx.strokeStyle = '#D4D4D8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-10, -24, 20, 62, 10);
  ctx.stroke();
  ctx.strokeStyle = '#71717A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-6, -12, 12, 42, 6);
  ctx.stroke();
  ctx.restore();

  // Subtle bottom-right mark
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = 'italic 600 22px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('Thewclubbiggs® · Wrapped', width - 56, height - 38);

  return canvas.toDataURL('image/png');
}
