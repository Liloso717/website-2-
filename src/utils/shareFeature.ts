/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ShareableFeatureKey =
  | 'quick-facts'
  | 'book-me'
  | 'campaign-bundle'
  | 'collab-bundle'
  | 'shoutout'
  | 'creator-subscription'
  | 'featured-listing'
  | 'sponsored-outfit'
  | 'event-ticket'
  | 'ugc-booking'
  | 'marketplace'
  | 'profile';

export interface ShareFeaturePayload {
  feature: ShareableFeatureKey;
  id?: string;
  title: string;
  text: string;
  extraParams?: Record<string, string | undefined>;
}

export type ShareFeatureResult = 'shared' | 'copied' | 'failed';

export function buildFeatureShareUrl(payload: ShareFeaturePayload): string {
  if (typeof window === 'undefined') {
    return 'https://thewclubbiggs.com';
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('share', payload.feature);
    if (payload.id) {
      url.searchParams.set('id', payload.id);
    } else {
      url.searchParams.delete('id');
    }
    if (payload.extraParams) {
      for (const [k, v] of Object.entries(payload.extraParams)) {
        if (v && v.trim()) {
          url.searchParams.set(k, v.trim());
        } else {
          url.searchParams.delete(k);
        }
      }
    }
    return url.toString();
  } catch {
    return window.location.href;
  }
}

export async function shareFeatureLink(
  payload: ShareFeaturePayload
): Promise<{ status: ShareFeatureResult; url: string }> {
  const url = buildFeatureShareUrl(payload);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url,
      });
      return { status: 'shared', url };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'failed', url };
      }
      // Fall through to clipboard copy
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return { status: 'copied', url };
    } catch {
      // Fall through to textarea fallback
    }
  }

  try {
    const el = document.createElement('textarea');
    el.value = url;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return { status: 'copied', url };
  } catch {
    return { status: 'failed', url };
  }
}
