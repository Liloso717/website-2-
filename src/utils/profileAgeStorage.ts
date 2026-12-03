/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ListenerProfile } from '../types';

const AGE_MAP_STORAGE_KEY = 'wcb_profile_age_map_v1';

function readAgeMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(AGE_MAP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function sanitizeAgeInput(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '').slice(0, 2);
  if (!digits) return '';
  const num = Number.parseInt(digits, 10);
  if (!Number.isFinite(num) || num < 13 || num > 99) return digits;
  return String(num);
}

export function getProfileAge(profileId?: string | null): string {
  if (!profileId) return '';
  const map = readAgeMap();
  return typeof map[profileId] === 'string' ? map[profileId] : '';
}

export function setProfileAge(profileId: string, age: string): string {
  if (!profileId || typeof window === 'undefined') return '';
  const cleaned = sanitizeAgeInput(age);
  const map = readAgeMap();
  if (cleaned) {
    map[profileId] = cleaned;
  } else {
    delete map[profileId];
  }
  try {
    window.localStorage.setItem(AGE_MAP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
  return cleaned;
}

export function resolveDisplayAge(profile?: ListenerProfile | null): string {
  if (!profile) return '';
  const stored = getProfileAge(profile.profileId);
  if (stored) return stored;
  if (profile.age !== undefined && profile.age !== null && String(profile.age).trim()) {
    return String(profile.age).trim();
  }
  return '';
}
