/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const BRAND_PROFILE_LABEL = 'TheWclubbiggs';
export const BRAND_PROFILE_DOMAIN = 'TheWclubbiggs.com';

/**
 * Normalizes a user's @handle or display name into a clean URL-safe handle slug (without leading @).
 */
export function normalizeProfileSlug(rawHandle?: string | null, fallbackName?: string | null): string {
  const source = (rawHandle || '').trim() || (fallbackName || '').trim() || 'member';
  const cleaned = source
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 30);
  return cleaned || 'member';
}

/**
 * Formats a handle with a guaranteed single leading "@".
 */
export function formatAtHandle(rawHandle?: string | null, fallbackName?: string | null): string {
  return `@${normalizeProfileSlug(rawHandle, fallbackName)}`;
}

/**
 * Human-readable TheWclubbiggs branded profile link (e.g. "TheWclubbiggs.com/@mrbiggs717o").
 */
export function buildBrandedProfileDisplay(
  rawHandle?: string | null,
  fallbackName?: string | null
): string {
  return `${BRAND_PROFILE_DOMAIN}/@${normalizeProfileSlug(rawHandle, fallbackName)}`;
}

/**
 * Builds the live, clickable/shareable URL on the current host that opens this user's
 * branded TheWclubbiggs profile card (works on both custom domains and preview hosts).
 */
export function buildShareableProfileUrl(
  rawHandle?: string | null,
  fallbackName?: string | null
): string {
  const slug = normalizeProfileSlug(rawHandle, fallbackName);
  if (typeof window === 'undefined') {
    return `https://${BRAND_PROFILE_DOMAIN.toLowerCase()}/@${slug}`;
  }
  const url = new URL(window.location.origin);
  url.searchParams.set('profile', slug);
  return url.toString();
}

/**
 * Parses a shared profile handle slug from either `?profile=handle`, `?u=handle`,
 * or a clean `/@handle` pathname.
 */
export function parseProfileSlugFromLocation(pathname: string, search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const paramRaw = (params.get('profile') || params.get('u') || '').trim();
    if (paramRaw) {
      const cleaned = paramRaw.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 30);
      if (cleaned) return cleaned;
    }
    const pathMatch = pathname.match(/^\/@([a-zA-Z0-9._-]{1,30})\/?$/);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }
  } catch {}
  return null;
}
