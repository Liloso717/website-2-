import { recordProfileInsight } from '../services/profileInsights';
import { useCallback, useEffect, useState } from 'react';

const FOLLOW_STORAGE_KEY = 'biggs_followed_profiles_v1';
const FOLLOW_SYNC_EVENT = 'wcb-follows-updated';

export function loadFollowedProfileIds(): string[] {
  try {
    const raw = window.localStorage.getItem(FOLLOW_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function toggleFollowedProfileId(targetProfileId: string): string[] {
  const prev = loadFollowedProfileIds();
  const next = prev.includes(targetProfileId)
    ? prev.filter((id) => id !== targetProfileId)
    : [...prev, targetProfileId];
  try {
    window.localStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(FOLLOW_SYNC_EVENT, { detail: next }));
  return next;
}

export function useFollowedProfiles() {
  const [followedIds, setFollowedIds] = useState<string[]>(() => loadFollowedProfileIds());

  useEffect(() => {
    const handleSync = () => {
      setFollowedIds(loadFollowedProfileIds());
    };
    window.addEventListener(FOLLOW_SYNC_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(FOLLOW_SYNC_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const toggleFollow = useCallback((profileId: string) => {
    const updated = toggleFollowedProfileId(profileId);
    setFollowedIds(updated);
    const nowFollowing = updated.includes(profileId);
    void recordProfileInsight({
      targetProfileId: profileId,
      field: nowFollowing ? 'follows' : 'unfollows',
    });
    return nowFollowing;
  }, []);

  return { followedIds, toggleFollow };
}
