import { SOUNDCLOUD_ALL_109_TRACKS, SoundCloudTrackItem } from '../data/soundcloudPlaylist';

export function getSoundCloudTrackApiUrl(track: SoundCloudTrackItem): string {
  const target =
    track.audioPreviewUrl || track.source === 'apple_music'
      ? SOUNDCLOUD_ALL_109_TRACKS.find((t) => !t.audioPreviewUrl) || SOUNDCLOUD_ALL_109_TRACKS[0]
      : track;
  return target.scId ? `https://api.soundcloud.com/tracks/${target.scId}` : target.streamUrl;
}

export function getSoundCloudEmbedPlayerUrl(track: SoundCloudTrackItem, autoPlay = false): string {
  const apiUrl = getSoundCloudTrackApiUrl(track);
  return `https://w.soundcloud.com/player/?url=${encodeURIComponent(
    apiUrl
  )}&color=%23ff5500&auto_play=${autoPlay ? 'true' : 'false'}&hide_related=true&show_comments=false&show_user=false&show_reposts=false&show_teaser=false&visual=false`;
}

export let scApiLoadPromise: Promise<boolean> | null = null;

export function ensureSoundCloudWidgetApi(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as any).SC?.Widget) return Promise.resolve(true);
  if (scApiLoadPromise) return scApiLoadPromise;

  scApiLoadPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="w.soundcloud.com/player/api.js"]'
    );
    if (existing) {
      if ((window as any).SC?.Widget) {
        resolve(true);
        return;
      }
      const onDone = () => resolve(Boolean((window as any).SC?.Widget));
      existing.addEventListener('load', onDone, { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      window.setTimeout(() => resolve(Boolean((window as any).SC?.Widget)), 3500);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://w.soundcloud.com/player/api.js';
    script.async = true;
    script.onload = () => resolve(Boolean((window as any).SC?.Widget));
    script.onerror = () => {
      scApiLoadPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return scApiLoadPromise;
}

export function getInitialTrackIndexFromUrl(): { index: number; fromShareLink: boolean } {
  if (typeof window === 'undefined') {
    const fallbackIdx = Math.floor(Math.random() * SOUNDCLOUD_ALL_109_TRACKS.length);
    return { index: fallbackIdx, fromShareLink: false };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const trackParam = params.get('track') || params.get('song');
    if (trackParam) {
      const cleaned = trackParam.trim().replace(/^#/, '');
      const byId = SOUNDCLOUD_ALL_109_TRACKS.findIndex(
        (t) =>
          t.id.toLowerCase() === cleaned.toLowerCase() ||
          t.title.toLowerCase() === cleaned.toLowerCase()
      );
      if (byId !== -1) return { index: byId, fromShareLink: true };
      const num = parseInt(cleaned, 10);
      if (!isNaN(num) && num >= 1 && num <= SOUNDCLOUD_ALL_109_TRACKS.length) {
        return { index: num - 1, fromShareLink: true };
      }
    }
  } catch {}
  const randomIdx = Math.floor(Math.random() * SOUNDCLOUD_ALL_109_TRACKS.length);
  return { index: randomIdx, fromShareLink: false };
}
