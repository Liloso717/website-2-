/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Heart,
  Link2,
  Plus,
  RotateCw,
  Shirt,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ListenerProfile, ModalType } from '../types';
import { auth, isOwnerAdminUser } from '../firebase';
import {
  deleteSocialLook,
  incrementSocialLookRemix,
  likeSocialLook,
  SocialLookEntry,
  SocialLookType,
  STARTER_SOCIAL_LOOKS,
  submitSocialLook,
  subscribeSocialLooks,
} from '../services/socialLooks';
import {
  BACKDROPS,
  getBackdropById,
  getItemById,
  PRESET_LOOKS,
} from '../dressup/data/wardrobe';
import type { BackdropId, ModelPoseId, SuitColorwayId } from '../dressup/types/wardrobe';
import type { AvatarModelBaseId, ModelAngle } from '../dressup/utils/modelBaseExtractor';
import { LookbookFigureThumb } from '../dressup/components/LookbookFigureThumb';
import { VirtualTryOnHeroCanvas } from '../dressup/components/VirtualTryOnHeroCanvas';
import {
  buildEquippedItemsForSocialFit,
  consumePendingSocialFit,
  loadLocalDressUpFits,
  SocialFitMeta,
} from '../utils/socialFitBridge';
import { encodeFitToUrl } from '../dressup/utils/fitShareLink';

interface WClubSocialLooksGridProps {
  listenerProfile: ListenerProfile | null;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onRecordCommunityAction?: (taskId: 'post_chat' | 'leave_note' | 'forum_topic') => Promise<void>;
}

type TypeFilter = 'all' | 'character_3d' | 'outfit_look';
type BaseGroupFilter = 'all' | 'base-1' | 'base-2' | 'base-3' | 'base-4' | 'base-5';
type SortMode = 'newest' | 'liked';

const LIKED_STORAGE_KEY = 'wcb_liked_social_looks_v1';

const MODEL_BASE_OPTIONS: {
  id: AvatarModelBaseId;
  shortLabel: string;
  fullLabel: string;
  swatch?: string;
}[] = [
  { id: 'base-1', shortLabel: '#1 Clean', fullLabel: 'Base #1' },
  { id: 'base-1-shades', shortLabel: '#1 Shades', fullLabel: 'Base #1 · Shades' },
  {
    id: 'base-2',
    shortLabel: '#2 Crimson',
    fullLabel: 'Base #2 · Crimson',
    swatch: 'bg-[#B91C1C]',
  },
  {
    id: 'base-2-amber',
    shortLabel: '#2 Orange',
    fullLabel: 'Base #2 · Orange',
    swatch: 'bg-gradient-to-tr from-[#5C3317] to-[#EA580C]',
  },
  { id: 'base-3', shortLabel: '#3 Cut', fullLabel: 'Base #3' },
  {
    id: 'base-4',
    shortLabel: '#4 615 Tiger',
    fullLabel: 'Base #4 · 615 Tiger',
    swatch: 'bg-gradient-to-tr from-[#163ECD] to-[#FFFFFF]',
  },
  {
    id: 'base-5',
    shortLabel: '#5 Navy Flame',
    fullLabel: 'Base #5 · Navy Flame',
    swatch: 'bg-[#1D2D50]',
  },
  {
    id: 'base-5-sky',
    shortLabel: '#5 Sky Flame',
    fullLabel: 'Base #5 · Sky Blue Flame',
    swatch: 'bg-[#4B9CD3]',
  },
];

const MODEL_BASE_LABELS: Record<AvatarModelBaseId, string> = {
  'base-1': 'Base #1',
  'base-1-shades': 'Base #1 · Shades',
  'base-2': 'Base #2 · Crimson',
  'base-2-amber': 'Base #2 · Orange',
  'base-3': 'Base #3',
  'base-4': 'Base #4 · 615 Tiger',
  'base-5': 'Base #5 · Navy Flame',
  'base-5-sky': 'Base #5 · Sky Blue Flame',
};

const ANGLE_OPTIONS: { id: ModelAngle; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'side-right', label: 'Right' },
  { id: 'back', label: 'Back' },
  { id: 'side-left', label: 'Left' },
];

function getBaseGroup(baseId: AvatarModelBaseId): 'base-1' | 'base-2' | 'base-3' | 'base-4' | 'base-5' {
  if (baseId === 'base-2' || baseId === 'base-2-amber') return 'base-2';
  if (baseId === 'base-3') return 'base-3';
  if (baseId === 'base-4') return 'base-4';
  if (baseId === 'base-5' || baseId === 'base-5-sky') return 'base-5';
  return 'base-1';
}

function formatShortTimeAgo(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function loadLikedLookIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LIKED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveLikedLookIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(ids.slice(-200)));
  } catch {
    // Ignore storage errors
  }
}

const StageBackdropLayer: React.FC<{ backdropId: BackdropId }> = ({ backdropId }) => {
  const backdrop = getBackdropById(backdropId);
  return (
    <>
      <div className={`absolute inset-0 ${backdrop.stageClass}`} aria-hidden="true" />
      {backdrop.isCar && backdrop.imageSrc && (
        <div
          className="absolute inset-x-0 bottom-0 top-[24%] flex items-end justify-center pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          <img
            src={backdrop.imageSrc}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-[125%] max-w-none h-[64%] object-contain object-bottom opacity-95 select-none"
            style={{
              filter: 'drop-shadow(0 8px 18px rgba(15, 23, 42, 0.14))',
            }}
          />
        </div>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-[54%] h-3 rounded-full bg-black/14 blur-md"
      />
    </>
  );
};

export const WClubSocialLooksGrid: React.FC<WClubSocialLooksGridProps> = ({
  listenerProfile,
  onNavigateModal,
  onTriggerHaptic,
  onRecordCommunityAction,
}) => {
  const [liveLooks, setLiveLooks] = useState<SocialLookEntry[]>([]);
  const [loadingLive, setLoadingLive] = useState(true);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [baseFilter, setBaseFilter] = useState<BaseGroupFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [likedIds, setLikedIds] = useState<string[]>(() => loadLikedLookIds());
  const [optimisticLikes, setOptimisticLikes] = useState<Record<string, number>>({});

  // Lightbox state
  const [activeLook, setActiveLook] = useState<SocialLookEntry | null>(null);
  const [lightboxAngle, setLightboxAngle] = useState<ModelAngle>('front');
  const [copiedLink, setCopiedLink] = useState(false);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftType, setDraftType] = useState<SocialLookType>('character_3d');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCaption, setDraftCaption] = useState('');
  const [draftModelBase, setDraftModelBase] = useState<AvatarModelBaseId>('base-2');
  const [draftColorway, setDraftColorway] = useState<SuitColorwayId>('chocolate');
  const [draftBackdrop, setDraftBackdrop] = useState<BackdropId>('car-maybach-s680');
  const [draftItemIds, setDraftItemIds] = useState<string[]>([]);
  const [draftAuthorName, setDraftAuthorName] = useState(
    listenerProfile?.displayName || ''
  );
  const [draftAuthorHandle, setDraftAuthorHandle] = useState(
    listenerProfile?.handle || ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const savedStudioFits = useMemo(() => loadLocalDressUpFits(), [composerOpen]);

  // Subscribe to live Firestore player submissions
  useEffect(() => {
    const unsub = subscribeSocialLooks(
      (docs) => {
        setLiveLooks(docs);
        setLoadingLive(false);
      },
      () => {
        setLoadingLive(false);
      }
    );
    return () => unsub();
  }, []);

  // Sync author fields when listenerProfile updates
  useEffect(() => {
    if (listenerProfile?.displayName) setDraftAuthorName(listenerProfile.displayName);
    if (listenerProfile?.handle) setDraftAuthorHandle(listenerProfile.handle);
  }, [listenerProfile?.displayName, listenerProfile?.handle]);

  // Auto-open composer if user clicked "Post Fit to WClub Social" in Dress-Up Studio
  useEffect(() => {
    const pending: SocialFitMeta | null = consumePendingSocialFit();
    if (!pending || pending.kind !== 'game') return;
    setDraftType(pending.itemIds && pending.itemIds.length > 0 ? 'outfit_look' : 'character_3d');
    setDraftTitle(pending.name || 'My Studio Fit');
    setDraftCaption(pending.caption || '');
    setDraftModelBase(pending.modelBaseId || 'base-1');
    setDraftColorway(pending.colorwayId || 'chocolate');
    setDraftBackdrop(pending.backdropId || 'studio');
    setDraftItemIds(pending.itemIds || []);
    setComposerOpen(true);
  }, []);

  // Close modals on Escape
  useEffect(() => {
    if (!activeLook && !composerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeLook) setActiveLook(null);
        else if (composerOpen) setComposerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeLook, composerOpen]);

  const combinedLooks = useMemo(() => {
    const seen = new Set(liveLooks.map((l) => l.lookId));
    const merged = [
      ...liveLooks,
      ...STARTER_SOCIAL_LOOKS.filter((s) => !seen.has(s.lookId)),
    ];
    return merged.map((look) => ({
      ...look,
      likes: look.likes + (optimisticLikes[look.lookId] || 0),
    }));
  }, [liveLooks, optimisticLikes]);

  const filteredLooks = useMemo(() => {
    const base = combinedLooks.filter((look) => {
      if (typeFilter !== 'all' && look.lookType !== typeFilter) return false;
      if (baseFilter !== 'all' && getBaseGroup(look.modelBaseId) !== baseFilter) return false;
      return true;
    });
    if (sortMode === 'liked') {
      return [...base].sort((a, b) => b.likes - a.likes);
    }
    return [...base].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [combinedLooks, typeFilter, baseFilter, sortMode]);

  const activeLookResolved = useMemo(() => {
    if (!activeLook) return null;
    return combinedLooks.find((l) => l.lookId === activeLook.lookId) || activeLook;
  }, [activeLook, combinedLooks]);

  const handleToggleLike = async (look: SocialLookEntry, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (likedIds.includes(look.lookId)) return;
    onTriggerHaptic(8);
    const nextLiked = [...likedIds, look.lookId];
    setLikedIds(nextLiked);
    saveLikedLookIds(nextLiked);
    setOptimisticLikes((prev) => ({
      ...prev,
      [look.lookId]: (prev[look.lookId] || 0) + 1,
    }));

    if (!look.isCuratedShowcase) {
      try {
        await likeSocialLook(look.lookId);
        setOptimisticLikes((prev) => {
          const copy = { ...prev };
          delete copy[look.lookId];
          return copy;
        });
      } catch {
        // Keep optimistic state if network is momentarily unavailable
      }
    }
  };

  const handleTryInStudio = (look: SocialLookEntry) => {
    onTriggerHaptic(10);
    if (!look.isCuratedShowcase) {
      incrementSocialLookRemix(look.lookId).catch(() => {});
    }
    const remixUrl = encodeFitToUrl({
      colorwayId: look.colorwayId,
      backdropId: look.backdropId,
      modelBaseId: look.modelBaseId,
      itemIds: look.itemIds,
      name: look.title,
    });
    try {
      const parsed = new URL(remixUrl, window.location.origin);
      window.history.replaceState({}, '', `${parsed.pathname}${parsed.search}`);
    } catch {
      // Ignore history errors
    }
    setActiveLook(null);
    onNavigateModal('shop');
  };

  const handleCopyShareLink = async (look: SocialLookEntry) => {
    const shareUrl = encodeFitToUrl({
      colorwayId: look.colorwayId,
      backdropId: look.backdropId,
      modelBaseId: look.modelBaseId,
      itemIds: look.itemIds,
      name: look.title,
    });
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onTriggerHaptic(6);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const handleDeleteLook = async (look: SocialLookEntry) => {
    if (look.isCuratedShowcase) return;
    onTriggerHaptic(10);
    try {
      await deleteSocialLook(look.lookId);
      setActiveLook(null);
    } catch {
      // Handled by service
    }
  };

  const handleApplyPreset = (preset: {
    name: string;
    colorwayId: SuitColorwayId;
    backdropId: BackdropId;
    modelBaseId?: AvatarModelBaseId;
    itemIds: string[];
  }) => {
    onTriggerHaptic(6);
    setDraftTitle(preset.name);
    setDraftColorway(preset.colorwayId);
    setDraftBackdrop(preset.backdropId);
    if (preset.modelBaseId) setDraftModelBase(preset.modelBaseId);
    setDraftItemIds(preset.itemIds);
    setDraftType(preset.itemIds.length > 0 ? 'outfit_look' : 'character_3d');
  };

  const handlePublishLook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanTitle = draftTitle.trim();
    if (!cleanTitle) {
      setSubmitError('Give your look a short title before publishing.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    onTriggerHaptic(10);

    try {
      const created = await submitSocialLook({
        lookType: draftType,
        title: cleanTitle,
        caption: draftCaption.trim() || undefined,
        authorName: draftAuthorName.trim() || listenerProfile?.displayName || 'WClub Player',
        authorHandle:
          draftAuthorHandle.trim() || listenerProfile?.handle || '@wclubplayer',
        profileId: listenerProfile?.profileId,
        modelBaseId: draftModelBase,
        colorwayId: draftColorway,
        backdropId: draftBackdrop,
        poseId: 'default' as ModelPoseId,
        itemIds: draftItemIds,
      });

      setLiveLooks((prev) =>
        prev.some((l) => l.lookId === created.lookId) ? prev : [created, ...prev]
      );
      void onRecordCommunityAction?.('leave_note');
      setComposerOpen(false);
      setDraftTitle('');
      setDraftCaption('');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not publish right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const draftEquippedItems = useMemo(
    () => buildEquippedItemsForSocialFit(draftItemIds),
    [draftItemIds]
  );

  const currentUid = auth.currentUser?.uid || null;
  const currentIsAdmin = isOwnerAdminUser(auth.currentUser);

  return (
    <section aria-label="WClub Social 3D Character and Outfit Looks" className="bg-white">
      {/* EDITORIAL GALLERY HEADER */}
      <div className="px-4 sm:px-6 pt-5 pb-4 border-b border-neutral-100">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111111] leading-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Player 3D &amp; Outfit Looks
            </h2>
            <p className="text-xs sm:text-[13px] text-neutral-500 mt-1 tabular-nums">
              {filteredLooks.length} looks · {liveLooks.length} player-submitted · Tap any look for 360° view
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                onNavigateModal('shop');
              }}
              className="h-9 px-3.5 rounded-full border border-neutral-200 hover:border-neutral-400 bg-white text-xs font-bold text-[#111111] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Shirt className="w-3.5 h-3.5" />
              <span>Dress-Up Studio</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                setSubmitError(null);
                setComposerOpen(true);
              }}
              className="h-9 px-4 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Submit Look</span>
            </button>
          </div>
        </div>

        {/* FILTER & SORT BAR — CLEAN ARCHITECTURAL CONTROLS */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'All Looks' },
                { id: 'character_3d', label: '3D Characters' },
                { id: 'outfit_look', label: 'Outfit Looks' },
              ] as const
            ).map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(5);
                    setTypeFilter(tab.id);
                  }}
                  aria-pressed={active}
                  className={`relative pb-2 text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active ? 'text-[#111111]' : 'text-neutral-500 hover:text-[#111111]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 inset-x-0 h-[2px] bg-[#111111]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div
              role="group"
              aria-label="Filter by 3D base model"
              className="inline-flex items-center gap-1"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'base-1', label: '#1' },
                  { id: 'base-2', label: '#2' },
                  { id: 'base-3', label: '#3' },
                  { id: 'base-4', label: '#4' },
                  { id: 'base-5', label: '#5' },
                ] as const
              ).map((b) => {
                const active = baseFilter === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(4);
                      setBaseFilter(b.id);
                    }}
                    aria-pressed={active}
                    className={`h-7 px-2.5 rounded-full font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'text-neutral-600 hover:bg-neutral-100'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>

            <span className="text-neutral-300" aria-hidden="true">
              |
            </span>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setSortMode((prev) => (prev === 'newest' ? 'liked' : 'newest'));
              }}
              className="h-7 px-2 font-bold text-neutral-600 hover:text-[#111111] whitespace-nowrap cursor-pointer transition-colors"
            >
              {sortMode === 'newest' ? 'Sort: Newest' : 'Sort: Most Liked'}
            </button>
          </div>
        </div>
      </div>

      {/* EDITORIAL LOOKS GRID */}
      <div className="px-4 sm:px-6 py-5 pb-16">
        {loadingLive && combinedLooks.length === 0 ? (
          <div className="grid grid-cols-2 @2xl:grid-cols-3 gap-x-4 gap-y-7">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="space-y-2.5 animate-pulse">
                <div className="aspect-[3/4] rounded-xl bg-neutral-100" />
                <div className="h-4 w-2/3 rounded bg-neutral-100" />
                <div className="h-3 w-1/2 rounded bg-neutral-100" />
              </div>
            ))}
          </div>
        ) : filteredLooks.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <p className="text-sm font-bold text-[#111111]">
              No looks match that filter yet.
            </p>
            <p className="text-xs text-neutral-500 max-w-xs mx-auto">
              Be the first player to drop a 3D character or styled outfit in this lane.
            </p>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setBaseFilter('all');
              }}
              className="h-9 px-4 rounded-full border border-neutral-300 text-xs font-bold text-[#111111] cursor-pointer"
            >
              Show All Looks
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 @2xl:grid-cols-3 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
            {filteredLooks.map((look) => {
              const equipped = buildEquippedItemsForSocialFit(look.itemIds);
              const isLiked = likedIds.includes(look.lookId);
              const pieceSummary =
                look.itemIds.length > 0
                  ? `${look.itemIds.length} pc${look.itemIds.length === 1 ? '' : 's'}`
                  : 'Signature set';

              return (
                <article key={look.lookId} className="group flex flex-col min-w-0">
                  {/* TALL 3:4 MEDIA-FIRST LOOK FRAME */}
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(6);
                      setLightboxAngle('front');
                      setCopiedLink(false);
                      setActiveLook(look);
                    }}
                    aria-label={`Inspect ${look.title} by ${look.authorHandle}`}
                    className="relative w-full aspect-[3/4] rounded-xl overflow-hidden border border-neutral-200/80 bg-[#F8F8F7] cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                  >
                    <StageBackdropLayer backdropId={look.backdropId} />

                    <div className="relative z-10 w-full h-full px-3 pt-4 pb-3 flex items-end justify-center transition-transform duration-300 ease-out group-hover:scale-[1.02]">
                      <LookbookFigureThumb
                        equippedItems={equipped}
                        colorwayId={look.colorwayId}
                        modelBaseId={look.modelBaseId}
                        poseId={look.poseId}
                        alt={`${look.title} — ${MODEL_BASE_LABELS[look.modelBaseId]}`}
                      />
                    </div>
                  </button>

                  {/* UNBOXED EDITORIAL CAPTION & METADATA */}
                  <div className="pt-2.5 flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <h3 className="text-[13px] sm:text-[14px] font-bold text-[#111111] leading-snug truncate">
                        {look.title}
                      </h3>
                      <p className="text-[12px] text-neutral-500 leading-snug truncate mt-0.5 tabular-nums">
                        {look.authorHandle} · {MODEL_BASE_LABELS[look.modelBaseId]} · {pieceSummary} ·{' '}
                        {formatShortTimeAgo(look.createdAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleToggleLike(look, e)}
                      aria-label={`Like ${look.title}`}
                      aria-pressed={isLiked}
                      className={`shrink-0 inline-flex items-center gap-1 pt-0.5 text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                        isLiked
                          ? 'text-[#E11D48]'
                          : 'text-neutral-500 hover:text-[#111111]'
                      }`}
                    >
                      <Heart
                        className="w-3.5 h-3.5"
                        fill={isLiked ? 'currentColor' : 'none'}
                      />
                      <span>{look.likes}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* LIGHTBOX DETAIL MODAL (360° INTERACTIVE VIEW + REMIX IN STUDIO) */}
      {activeLookResolved && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLookResolved.title}
          onClick={() => setActiveLook(null)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[92dvh] bg-white rounded-2xl overflow-hidden shadow-2xl border border-neutral-200 grid grid-cols-1 md:grid-cols-[1.08fr_0.92fr]"
          >
            {/* LEFT: 360° INTERACTIVE STAGE */}
            <div className="relative min-h-[340px] sm:min-h-[460px] md:min-h-[540px] flex flex-col overflow-hidden border-b md:border-b-0 md:border-r border-neutral-100">
              <StageBackdropLayer backdropId={activeLookResolved.backdropId} />

              <div className="relative z-10 flex-1 min-h-0 px-4 pt-5 pb-3 flex items-end justify-center">
                <VirtualTryOnHeroCanvas
                  equippedItems={buildEquippedItemsForSocialFit(activeLookResolved.itemIds)}
                  colorwayId={activeLookResolved.colorwayId}
                  modelBaseId={activeLookResolved.modelBaseId}
                  angle={lightboxAngle}
                  poseId={activeLookResolved.poseId}
                  alt={activeLookResolved.title}
                  className="w-full h-full"
                />
              </div>

              {/* 360° ANGLE SWITCHER */}
              <div className="relative z-20 px-4 pb-3 flex items-center justify-center">
                <div
                  role="group"
                  aria-label="Rotate 3D character angle"
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-white/92 border border-neutral-200/90 shadow-sm"
                >
                  <RotateCw className="w-3.5 h-3.5 text-neutral-500 ml-2 mr-1 shrink-0" />
                  {ANGLE_OPTIONS.map((opt) => {
                    const active = lightboxAngle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onTriggerHaptic(5);
                          setLightboxAngle(opt.id);
                        }}
                        aria-pressed={active}
                        className={`h-7 px-2.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#111111] text-white'
                            : 'text-neutral-600 hover:text-[#111111]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT: EDITORIAL SPECIFICATION SHEET */}
            <div className="flex flex-col min-h-0 max-h-[48dvh] md:max-h-[92dvh]">
              <div className="px-5 pt-4 pb-3 border-b border-neutral-100 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">
                    {activeLookResolved.lookType === 'character_3d'
                      ? '3D Character Look'
                      : 'Outfit Look'}{' '}
                    · {MODEL_BASE_LABELS[activeLookResolved.modelBaseId]}
                  </div>
                  <h3
                    className="text-lg sm:text-xl font-extrabold text-[#111111] leading-snug mt-0.5"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {activeLookResolved.title}
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {activeLookResolved.authorName} · {activeLookResolved.authorHandle} ·{' '}
                    {formatShortTimeAgo(activeLookResolved.createdAt)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveLook(null)}
                  aria-label="Close look detail"
                  className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-600 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {activeLookResolved.caption && (
                  <p className="text-sm text-neutral-700 leading-relaxed">
                    {activeLookResolved.caption}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-neutral-100 text-xs">
                  <div>
                    <div className="text-neutral-400 font-semibold">Model Base</div>
                    <div className="font-bold text-[#111111] mt-0.5">
                      {MODEL_BASE_LABELS[activeLookResolved.modelBaseId]}
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-400 font-semibold">Backdrop</div>
                    <div className="font-bold text-[#111111] mt-0.5">
                      {getBackdropById(activeLookResolved.backdropId).name}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-100">
                  <div className="text-xs font-bold uppercase tracking-[0.12em] text-neutral-400 mb-2">
                    Equipped Pieces ({activeLookResolved.itemIds.length})
                  </div>
                  {activeLookResolved.itemIds.length === 0 ? (
                    <p className="text-xs text-neutral-600">
                      Wearing the built-in {MODEL_BASE_LABELS[activeLookResolved.modelBaseId]}{' '}
                      signature outfit.
                    </p>
                  ) : (
                    <ul className="divide-y divide-neutral-100">
                      {activeLookResolved.itemIds.map((id) => {
                        const meta = getItemById(id);
                        if (!meta) return null;
                        return (
                          <li
                            key={id}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-semibold text-[#111111] truncate">
                              {meta.name}
                            </span>
                            <span className="text-neutral-400 capitalize shrink-0">
                              {meta.category}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {/* ACTION BAR */}
              <div className="px-5 py-3.5 border-t border-neutral-100 bg-[#FAFAFA] space-y-2">
                <button
                  type="button"
                  onClick={() => handleTryInStudio(activeLookResolved)}
                  className="w-full h-10 rounded-full bg-[#111111] hover:bg-black text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Try This Fit in Studio</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(activeLookResolved)}
                    aria-pressed={likedIds.includes(activeLookResolved.lookId)}
                    className={`flex-1 h-9 rounded-full border text-xs font-bold inline-flex items-center justify-center gap-1.5 tabular-nums cursor-pointer transition-colors ${
                      likedIds.includes(activeLookResolved.lookId)
                        ? 'border-[#E11D48]/30 bg-[#FFF1F2] text-[#E11D48]'
                        : 'border-neutral-200 bg-white text-[#111111] hover:border-neutral-400'
                    }`}
                  >
                    <Heart
                      className="w-3.5 h-3.5"
                      fill={
                        likedIds.includes(activeLookResolved.lookId)
                          ? 'currentColor'
                          : 'none'
                      }
                    />
                    <span>{activeLookResolved.likes} Likes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(activeLookResolved)}
                    className="flex-1 h-9 rounded-full border border-neutral-200 bg-white hover:border-neutral-400 text-xs font-bold text-[#111111] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied Link</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Copy Remix Link</span>
                      </>
                    )}
                  </button>

                  {!activeLookResolved.isCuratedShowcase &&
                    (currentIsAdmin ||
                      (currentUid && activeLookResolved.ownerUid === currentUid)) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteLook(activeLookResolved)}
                        aria-label="Delete your submitted look"
                        title="Delete Look"
                        className="w-9 h-9 rounded-full border border-neutral-200 bg-white hover:border-red-300 hover:text-red-600 text-neutral-500 inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBMIT YOUR 3D CHARACTER OR OUTFIT LOOK COMPOSER */}
      {composerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit a 3D character or outfit look"
          onClick={() => setComposerOpen(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[92dvh] bg-white rounded-2xl overflow-hidden shadow-2xl border border-neutral-200 grid grid-cols-1 md:grid-cols-[0.95fr_1.05fr]"
          >
            {/* LIVE 3D CHARACTER PREVIEW */}
            <div className="relative min-h-[260px] sm:min-h-[340px] md:min-h-[540px] flex flex-col overflow-hidden border-b md:border-b-0 md:border-r border-neutral-100">
              <StageBackdropLayer backdropId={draftBackdrop} />
              <div className="relative z-10 flex-1 min-h-0 px-4 pt-5 pb-4 flex items-end justify-center">
                <LookbookFigureThumb
                  equippedItems={draftEquippedItems}
                  colorwayId={draftColorway}
                  modelBaseId={draftModelBase}
                  poseId="default"
                  alt="Live preview of your submitted look"
                />
              </div>
              <div className="relative z-20 px-4 pb-3 text-center text-xs font-semibold text-neutral-600">
                {MODEL_BASE_LABELS[draftModelBase]} · {getBackdropById(draftBackdrop).name}
                {draftItemIds.length > 0 ? ` · ${draftItemIds.length} pieces` : ''}
              </div>
            </div>

            {/* SUBMISSION FORM */}
            <form
              onSubmit={handlePublishLook}
              className="flex flex-col min-h-0 max-h-[58dvh] md:max-h-[92dvh]"
            >
              <div className="px-5 pt-4 pb-3 border-b border-neutral-100 flex items-center justify-between gap-3">
                <div>
                  <h3
                    className="text-base sm:text-lg font-extrabold text-[#111111]"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    Submit to WClub Social Grid
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Share a 3D character build or styled outfit look with everyone.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  aria-label="Close composer"
                  className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-600 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {/* LOOK CATEGORY */}
                <div>
                  <div className="text-xs font-bold text-neutral-700 mb-1.5">Look Type</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'character_3d', label: '3D Character Look' },
                        { id: 'outfit_look', label: 'Outfit Look' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onTriggerHaptic(4);
                          setDraftType(opt.id);
                        }}
                        aria-pressed={draftType === opt.id}
                        className={`h-9 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          draftType === opt.id
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* QUICK LOAD SAVED STUDIO FITS OR PRESETS */}
                <div>
                  <div className="text-xs font-bold text-neutral-700 mb-1.5">
                    Load Saved Studio Fit or Preset
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(4);
                        setDraftItemIds([]);
                        setDraftType('character_3d');
                      }}
                      className={`h-8 px-3 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        draftItemIds.length === 0
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      Base Signature Only
                    </button>
                    {savedStudioFits.map((fit) => (
                      <button
                        key={fit.id}
                        type="button"
                        onClick={() => handleApplyPreset(fit)}
                        className="h-8 px-3 rounded-full border border-neutral-200 hover:border-neutral-400 bg-white text-xs font-bold text-neutral-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        {fit.name}
                      </button>
                    ))}
                    {PRESET_LOOKS.slice(0, 3).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          handleApplyPreset({
                            name: preset.name,
                            colorwayId: preset.colorway,
                            backdropId: preset.backdrop,
                            itemIds: preset.itemIds,
                          })
                        }
                        className="h-8 px-3 rounded-full border border-neutral-200 hover:border-neutral-400 bg-white text-xs font-bold text-neutral-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3D MODEL BASE PICKER */}
                <div>
                  <div className="text-xs font-bold text-neutral-700 mb-1.5">3D Model Base</div>
                  <div className="flex flex-wrap gap-1.5">
                    {MODEL_BASE_OPTIONS.map((opt) => {
                      const active = draftModelBase === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onTriggerHaptic(4);
                            setDraftModelBase(opt.id);
                          }}
                          aria-pressed={active}
                          className={`h-8 px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          {opt.swatch && (
                            <span
                              aria-hidden="true"
                              className={`w-2.5 h-2.5 rounded-full ${opt.swatch}`}
                            />
                          )}
                          <span>{opt.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* BACKDROP / CAR PICKER */}
                <div>
                  <div className="text-xs font-bold text-neutral-700 mb-1.5">
                    Backdrop &amp; Garage Cars
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {BACKDROPS.map((bd) => {
                      const active = draftBackdrop === bd.id;
                      return (
                        <button
                          key={bd.id}
                          type="button"
                          onClick={() => {
                            onTriggerHaptic(4);
                            setDraftBackdrop(bd.id);
                          }}
                          aria-pressed={active}
                          className={`h-8 px-3 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          {bd.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* TITLE & CAPTION */}
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="social-look-title"
                      className="block text-xs font-bold text-neutral-700 mb-1"
                    >
                      Look Title
                    </label>
                    <input
                      id="social-look-title"
                      type="text"
                      maxLength={60}
                      required
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="e.g. Midnight Crimson & Maybach"
                      className="w-full h-10 rounded-xl border border-neutral-200 px-3 text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="social-look-caption"
                      className="block text-xs font-bold text-neutral-700 mb-1"
                    >
                      Caption (optional)
                    </label>
                    <textarea
                      id="social-look-caption"
                      rows={2}
                      maxLength={240}
                      value={draftCaption}
                      onChange={(e) => setDraftCaption(e.target.value)}
                      placeholder="Notes on the fit, pieces, or car combo..."
                      className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-[#111111] focus:outline-none focus:border-[#111111] resize-none"
                    />
                  </div>

                  {!listenerProfile && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="social-look-author"
                          className="block text-xs font-bold text-neutral-700 mb-1"
                        >
                          Your Name
                        </label>
                        <input
                          id="social-look-author"
                          type="text"
                          maxLength={50}
                          value={draftAuthorName}
                          onChange={(e) => setDraftAuthorName(e.target.value)}
                          placeholder="Player Name"
                          className="w-full h-9 rounded-xl border border-neutral-200 px-3 text-xs text-[#111111] focus:outline-none focus:border-[#111111]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="social-look-handle"
                          className="block text-xs font-bold text-neutral-700 mb-1"
                        >
                          Handle
                        </label>
                        <input
                          id="social-look-handle"
                          type="text"
                          maxLength={32}
                          value={draftAuthorHandle}
                          onChange={(e) => setDraftAuthorHandle(e.target.value)}
                          placeholder="@handle"
                          className="w-full h-9 rounded-xl border border-neutral-200 px-3 text-xs text-[#111111] focus:outline-none focus:border-[#111111]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {submitError && (
                  <p className="text-xs font-semibold text-red-600">{submitError}</p>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-neutral-100 bg-[#FAFAFA] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="h-10 px-4 rounded-full border border-neutral-200 bg-white text-xs font-bold text-neutral-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Publishing...' : 'Publish to Looks Grid'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
