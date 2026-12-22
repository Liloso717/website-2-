/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Crown,
  Heart,
  Link2,
  Plus,
  RotateCw,
  Shirt,
  ShoppingBag,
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
import { CrayonTileButton } from '../dressup/components/CrayonTileButton';
import {
  buildEquippedItemsForSocialFit,
  consumePendingSocialFit,
  loadLocalDressUpFits,
  SocialFitMeta,
} from '../utils/socialFitBridge';
import { encodeFitToUrl } from '../dressup/utils/fitShareLink';
import {
  CLOSET_LOOKS_STORAGE_KEY,
  CLOSET_LOOKS_UPDATED_EVENT,
  loadSavedClosetLooks,
  requestOpenClosetDrawer,
  SavedCustomLook,
  toggleSocialLookInCloset,
} from '../dressup/data/lookbook';
import { PiecePopularityRanking } from './PiecePopularityRanking';
import {
  buildCartLink,
  isShoppableLook,
  loadShopLaterLooks,
  sendPiecesToCart,
  SHOP_LATER_UPDATED_EVENT,
  ShopLaterLook,
  toggleShopLaterLook,
} from '../utils/shopLater';

interface WClubSocialLooksGridProps {
  listenerProfile: ListenerProfile | null;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onRecordCommunityAction?: (taskId: 'post_chat' | 'leave_note' | 'forum_topic') => Promise<void>;
}

type TypeFilter = 'all' | 'character_3d' | 'outfit_look' | 'piece_rankings' | 'shop_later';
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
  const [shopLater, setShopLater] = useState<ShopLaterLook[]>(() => loadShopLaterLooks());
  const shopLaterIds = useMemo(() => new Set(shopLater.map((s) => s.lookId)), [shopLater]);
  const [shopLaterToast, setShopLaterToast] = useState<string | null>(null);
  const [closetLooks, setClosetLooks] = useState<SavedCustomLook[]>(() => loadSavedClosetLooks());
  const closetSavedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const look of closetLooks) {
      if (look.sourceSocialLookId) ids.add(look.sourceSocialLookId);
      if (look.id.startsWith('social-')) ids.add(look.id.slice('social-'.length));
    }
    return ids;
  }, [closetLooks]);
  const [closetToast, setClosetToast] = useState<'saved' | 'removed' | null>(null);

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

  // Keep the Shop Later list in sync across tabs and other parts of the app
  useEffect(() => {
    const sync = () => setShopLater(loadShopLaterLooks());
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === 'wcb_shop_later_looks_v1') sync();
    };
    window.addEventListener(SHOP_LATER_UPDATED_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SHOP_LATER_UPDATED_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Keep Saved Closet state in sync across the app and browser tabs
  useEffect(() => {
    const syncCloset = () => setClosetLooks(loadSavedClosetLooks());
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === CLOSET_LOOKS_STORAGE_KEY) syncCloset();
    };
    window.addEventListener(CLOSET_LOOKS_UPDATED_EVENT, syncCloset);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CLOSET_LOOKS_UPDATED_EVENT, syncCloset);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!shopLaterToast) return;
    const t = window.setTimeout(() => setShopLaterToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [shopLaterToast]);

  useEffect(() => {
    if (!closetToast) return;
    const t = window.setTimeout(() => setClosetToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [closetToast]);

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
    if (typeFilter === 'piece_rankings') return [];
    const base = combinedLooks.filter((look) => {
      if (typeFilter === 'shop_later') {
        if (!shopLaterIds.has(look.lookId)) return false;
      } else if (typeFilter !== 'all' && look.lookType !== typeFilter) {
        return false;
      }
      if (baseFilter !== 'all' && getBaseGroup(look.modelBaseId) !== baseFilter) return false;
      return true;
    });
    if (typeFilter === 'shop_later') {
      // Most recently saved first
      const order = new Map<string, number>(shopLater.map((s, i) => [s.lookId, i] as const));
      return [...base].sort((a, b) => (order.get(a.lookId) ?? 0) - (order.get(b.lookId) ?? 0));
    }
    if (sortMode === 'liked') {
      return [...base].sort((a, b) => b.likes - a.likes);
    }
    return [...base].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [combinedLooks, typeFilter, baseFilter, sortMode, shopLaterIds, shopLater]);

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

  const handleToggleShopLater = (look: SocialLookEntry, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isShoppableLook(look)) return;
    const wasSaved = shopLaterIds.has(look.lookId);
    onTriggerHaptic(wasSaved ? 6 : [8, 30, 8]);
    setShopLater(toggleShopLaterLook(look));
    setShopLaterToast(wasSaved ? 'Removed from Shop Later' : 'Saved to Shop Later');
  };

  const handleToggleSaveToCloset = (look: SocialLookEntry) => {
    const { saved, looks } = toggleSocialLookInCloset({
      lookId: look.lookId,
      title: look.title,
      authorHandle: look.authorHandle,
      colorwayId: look.colorwayId,
      backdropId: look.backdropId,
      modelBaseId: look.modelBaseId,
      itemIds: look.itemIds,
    });
    onTriggerHaptic(saved ? [8, 30, 8] : 6);
    setClosetLooks(looks);
    setShopLaterToast(null);
    setClosetToast(saved ? 'saved' : 'removed');
  };

  const handleShopThisFit = (look: SocialLookEntry, e?: React.MouseEvent) => {
    // Plain clicks stay in the app; long-press / new-tab still get the real cart link
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return;
    e?.preventDefault();
    e?.stopPropagation();
    onTriggerHaptic(10);
    setActiveLook(null);
    sendPiecesToCart(look.itemIds, look.title);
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
    <section aria-label="WClub Social Fits" className="bg-transparent">
      {/* EDITORIAL GALLERY HEADER */}
      <div className="px-4 sm:px-6 pt-5 pb-4 bg-[#FAF3E1]/85 border-b-2 border-[#1E1B18]/15">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1B1815] leading-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Fits
            </h2>
            <p className="text-xs sm:text-[13px] text-[#5C5346] mt-1 tabular-nums">
              {filteredLooks.length} fits · {liveLooks.length} player-submitted · Tap any fit for 360° view
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CrayonTileButton
              tileColor="yellow"
              compact
              onClick={() => {
                onTriggerHaptic(6);
                onNavigateModal('shop');
              }}
            >
              <Shirt className="w-3.5 h-3.5" />
              <span>Dress-Up Studio</span>
            </CrayonTileButton>
            <CrayonTileButton
              tileColor="mint"
              compact
              onClick={() => {
                onTriggerHaptic(8);
                setSubmitError(null);
                setComposerOpen(true);
              }}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Post Fit</span>
            </CrayonTileButton>
          </div>
        </div>

        {/* FILTER & SORT BAR — DRESS-UP YELLOW / BLUE / GREEN CONTROLS */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Fits', activeBg: 'bg-[#FFD23F] text-[#1B1815]' },
                { id: 'character_3d', label: '3D Fits', activeBg: 'bg-[#5EA2FF] text-[#14171F]' },
                { id: 'outfit_look', label: 'Styled Fits', activeBg: 'bg-[#34C786] text-[#151916]' },
                { id: 'piece_rankings', label: 'Rank Pieces', activeBg: 'bg-[#FFD23F] text-[#1B1815]' },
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
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    active
                      ? `${tab.activeBg} border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]`
                      : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
                  }`}
                >
                  {tab.id === 'piece_rankings' && <Crown className="w-3.5 h-3.5 shrink-0" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {typeFilter !== 'piece_rankings' && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
            <div
              role="group"
              aria-label="Filter by 3D base model"
              className="inline-flex flex-wrap items-center gap-1"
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
                    className={`min-h-[34px] min-w-[34px] px-2.5 rounded-lg font-extrabold whitespace-nowrap cursor-pointer transition-all ${
                      active
                        ? 'bg-[#5EA2FF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                        : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>

            <span className="hidden sm:inline text-[#1E1B18]/25" aria-hidden="true">
              |
            </span>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setSortMode((prev) => (prev === 'newest' ? 'liked' : 'newest'));
              }}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border border-[#1E1B18]/25 hover:border-[#1E1B18] font-extrabold text-[#1B1815] whitespace-nowrap cursor-pointer transition-colors"
            >
              {sortMode === 'newest' ? 'Sort: Newest' : 'Sort: Most Liked'}
            </button>
          </div>
          )}
        </div>
      </div>

      {/* COMMUNITY PIECE POPULARITY RANKING PODIUM OR EDITORIAL LOOKS GRID */}
      {typeFilter === 'piece_rankings' ? (
        <PiecePopularityRanking
          variant="social"
          onTriggerHaptic={(ms) => onTriggerHaptic(ms ?? 6)}
          onTryPiece={(item) => {
            onTriggerHaptic(8);
            const pieceUrl = encodeFitToUrl({
              colorwayId: 'chocolate',
              backdropId: 'studio',
              modelBaseId: 'base-5',
              itemIds: [item.id],
              name: item.name,
            });
            try {
              const parsed = new URL(pieceUrl, window.location.origin);
              window.history.replaceState({}, '', `${parsed.pathname}${parsed.search}`);
            } catch {
              // Ignore history errors
            }
            onNavigateModal('shop');
          }}
        />
      ) : (
      <div className="px-3 sm:px-6 py-4 sm:py-5 pb-16">
        {loadingLive && combinedLooks.length === 0 ? (
          <div className="grid grid-cols-2 @xl:grid-cols-3 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-7">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="space-y-2.5 animate-pulse">
                <div className="aspect-[3/4] rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/15" />
                <div className="h-4 w-2/3 rounded bg-[#FAF3E1]" />
                <div className="h-3 w-1/2 rounded bg-[#FAF3E1]" />
              </div>
            ))}
          </div>
        ) : filteredLooks.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <p className="text-sm font-extrabold text-[#1B1815]">
              No fits match that filter yet.
            </p>
            <p className="text-xs text-[#5C5346] max-w-xs mx-auto">
              Be the first player to drop a 3D build or styled fit in this lane.
            </p>
            <CrayonTileButton
              tileColor="yellow"
              compact
              onClick={() => {
                setTypeFilter('all');
                setBaseFilter('all');
              }}
            >
              Show All Fits
            </CrayonTileButton>
          </div>
        ) : (
          <div className="grid grid-cols-2 @xl:grid-cols-3 gap-x-3 gap-y-5 sm:gap-x-5 sm:gap-y-8">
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
                    className="relative w-full aspect-[3/4] rounded-xl overflow-hidden border-2 border-[#1E1B18]/20 hover:border-[#1E1B18] shadow-[2px_3px_0_rgba(30,27,24,0.12)] hover:shadow-[3px_4px_0_#1E1B18] bg-[#FFFDF7] cursor-pointer text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1B18]"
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
                      <h3 className="text-[13px] sm:text-[14px] font-extrabold text-[#1B1815] leading-snug truncate">
                        {look.title}
                      </h3>
                      <p className="text-[12px] text-[#5C5346] leading-snug truncate mt-0.5 tabular-nums">
                        {look.authorHandle} · {MODEL_BASE_LABELS[look.modelBaseId]} · {pieceSummary} ·{' '}
                        {formatShortTimeAgo(look.createdAt)}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-start gap-2.5">
                    {isShoppableLook(look) && (
                      <button
                        type="button"
                        onClick={(e) => handleToggleShopLater(look, e)}
                        aria-label={
                          shopLaterIds.has(look.lookId)
                            ? `Remove ${look.title} from Shop Later`
                            : `Save ${look.title} to shop later`
                        }
                        aria-pressed={shopLaterIds.has(look.lookId)}
                        className={`shrink-0 pt-0.5 cursor-pointer transition-colors ${
                          shopLaterIds.has(look.lookId)
                            ? 'text-[#111111]'
                            : 'text-neutral-500 hover:text-[#111111]'
                        }`}
                      >
                        <Bookmark
                          className="w-3.5 h-3.5"
                          fill={shopLaterIds.has(look.lookId) ? 'currentColor' : 'none'}
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleToggleLike(look, e)}
                      aria-label={`Like ${look.title}`}
                      aria-pressed={isLiked}
                      className={`shrink-0 inline-flex items-center gap-1 pt-0.5 text-xs font-extrabold tabular-nums cursor-pointer transition-colors ${
                        isLiked
                          ? 'text-[#E11D48]'
                          : 'text-[#5C5346] hover:text-[#1B1815]'
                      }`}
                    >
                      <Heart
                        className="w-3.5 h-3.5"
                        fill={isLiked ? 'currentColor' : 'none'}
                      />
                      <span>{look.likes}</span>
                    </button>
                    </div>
                  </div>

                  {shopLaterIds.has(look.lookId) && isShoppableLook(look) && (
                    <a
                      href={buildCartLink(look.itemIds, look.title)}
                      onClick={(e) => handleShopThisFit(look, e)}
                      className="mt-2 min-h-[34px] px-3 rounded-full bg-[#111111] hover:bg-black text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 self-start cursor-pointer transition-colors"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Shop this fit</span>
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
      )}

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
            className="w-full max-w-4xl max-h-[92dvh] bg-[#FAF3E1] rounded-2xl overflow-y-auto md:overflow-hidden shadow-[6px_6px_0_#1E1B18] border-2 border-[#1E1B18] grid grid-cols-1 md:grid-cols-[1.08fr_0.92fr]"
          >
            {/* LEFT: 360° INTERACTIVE STAGE */}
            <div className="relative min-h-[250px] sm:min-h-[380px] md:min-h-[540px] flex flex-col overflow-hidden border-b-2 md:border-b-0 md:border-r-2 border-[#1E1B18]/15">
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
                  className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF3E1]/95 border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18]"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#1B1815] ml-1.5 mr-0.5 shrink-0" />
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
                        className={`h-7 px-2.5 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#5EA2FF] text-[#14171F] border border-[#1E1B18]'
                            : 'text-[#5C5346] hover:text-[#1B1815] hover:bg-[#FFFDF7]'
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
            <div className="flex flex-col min-h-0 md:max-h-[92dvh] bg-[#FFFDF7]">
              <div className="px-5 pt-4 pb-3 border-b-2 border-[#1E1B18]/15 bg-[#FAF3E1] flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#5C5346]">
                    {activeLookResolved.lookType === 'character_3d'
                      ? '3D Character Look'
                      : 'Outfit Look'}{' '}
                    · {MODEL_BASE_LABELS[activeLookResolved.modelBaseId]}
                  </div>
                  <h3
                    className="text-lg sm:text-xl font-extrabold text-[#1B1815] leading-snug mt-0.5"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {activeLookResolved.title}
                  </h3>
                  <p className="text-xs text-[#5C5346] mt-0.5">
                    {activeLookResolved.authorName} · {activeLookResolved.authorHandle} ·{' '}
                    {formatShortTimeAgo(activeLookResolved.createdAt)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveLook(null)}
                  aria-label="Close look detail"
                  className="w-8 h-8 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] flex items-center justify-center text-[#1B1815] cursor-pointer shrink-0 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {activeLookResolved.caption && (
                  <p className="text-sm font-medium text-[#1B1815] leading-relaxed">
                    {activeLookResolved.caption}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] px-3 py-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#5C5346]">
                      Model Base
                    </div>
                    <div className="font-extrabold text-[#1B1815] mt-0.5">
                      {MODEL_BASE_LABELS[activeLookResolved.modelBaseId]}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] px-3 py-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#5C5346]">
                      Backdrop
                    </div>
                    <div className="font-extrabold text-[#1B1815] mt-0.5">
                      {getBackdropById(activeLookResolved.backdropId).name}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3">
                  <div className="text-[11px] font-black uppercase tracking-[0.12em] text-[#5C5346] mb-2">
                    Equipped Pieces ({activeLookResolved.itemIds.length})
                  </div>
                  {activeLookResolved.itemIds.length === 0 ? (
                    <p className="text-xs font-semibold text-[#5C5346]">
                      Wearing the built-in {MODEL_BASE_LABELS[activeLookResolved.modelBaseId]}{' '}
                      signature outfit.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#1E1B18]/15">
                      {activeLookResolved.itemIds.map((id, idx) => {
                        const meta = getItemById(id);
                        if (!meta) return null;
                        const tagTone =
                          idx % 3 === 0
                            ? 'bg-[#FFD23F] text-[#1B1815]'
                            : idx % 3 === 1
                            ? 'bg-[#5EA2FF] text-[#14171F]'
                            : 'bg-[#34C786] text-[#151916]';
                        return (
                          <li
                            key={id}
                            className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-extrabold text-[#1B1815] truncate">
                              {meta.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md border border-[#1E1B18] text-[11px] font-black capitalize shrink-0 ${tagTone}`}
                            >
                              {meta.category}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {/* ACTION BAR — GREEN / YELLOW / BLUE DRESS-UP BUTTONS */}
              <div className="px-5 py-3.5 border-t-2 border-[#1E1B18]/15 bg-[#FAF3E1] space-y-2.5">
                <div className="flex items-stretch gap-2">
                  <CrayonTileButton
                    tileColor="mint"
                    onClick={() => handleTryInStudio(activeLookResolved)}
                    className="flex-1"
                  >
                    <Sparkles className="w-4 h-4 text-[#151916]" />
                    <span>Try This Fit in Studio</span>
                  </CrayonTileButton>

                  <button
                    type="button"
                    onClick={() => handleToggleSaveToCloset(activeLookResolved)}
                    aria-pressed={closetSavedIds.has(activeLookResolved.lookId)}
                    aria-label={
                      closetSavedIds.has(activeLookResolved.lookId)
                        ? `Remove ${activeLookResolved.title} from Closet`
                        : `Save ${activeLookResolved.title} to Closet`
                    }
                    title={
                      closetSavedIds.has(activeLookResolved.lookId)
                        ? 'Saved in your Closet (click to remove)'
                        : 'Save fit to your Closet'
                    }
                    className={`shrink-0 min-h-[42px] px-3.5 rounded-xl border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] active:translate-y-[1px] active:shadow-[1px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
                      closetSavedIds.has(activeLookResolved.lookId)
                        ? 'bg-[#FFD23F] text-[#1B1815]'
                        : 'bg-[#FFFDF7] hover:bg-[#FFD23F] text-[#1B1815]'
                    }`}
                  >
                    <Bookmark
                      className="w-4 h-4 shrink-0"
                      fill={closetSavedIds.has(activeLookResolved.lookId) ? 'currentColor' : 'none'}
                    />
                    <span>
                      {closetSavedIds.has(activeLookResolved.lookId) ? 'Saved' : 'Save Fit'}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(activeLookResolved)}
                    aria-pressed={likedIds.includes(activeLookResolved.lookId)}
                    className={`flex-1 min-h-[38px] rounded-lg border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 tabular-nums cursor-pointer transition-colors ${
                      likedIds.includes(activeLookResolved.lookId)
                        ? 'bg-[#FFD23F] text-[#1B1815]'
                        : 'bg-[#FFFDF7] hover:bg-[#FFD23F] text-[#1B1815]'
                    }`}
                  >
                    <Heart
                      className="w-3.5 h-3.5"
                      fill={
                        likedIds.includes(activeLookResolved.lookId)
                          ? '#E11D48'
                          : 'none'
                      }
                    />
                    <span>{activeLookResolved.likes} Likes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(activeLookResolved)}
                    className="flex-1 min-h-[38px] rounded-lg border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] bg-[#5EA2FF] hover:bg-[#428FFF] text-xs font-extrabold text-[#14171F] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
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
                        className="w-9 h-9 rounded-lg border-2 border-[#1E1B18] bg-[#FFFDF7] hover:bg-[#FFE4E6] hover:text-red-700 text-[#1B1815] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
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
            className="w-full max-w-4xl max-h-[92dvh] bg-[#FAF3E1] rounded-2xl overflow-y-auto md:overflow-hidden shadow-[6px_6px_0_#1E1B18] border-2 border-[#1E1B18] grid grid-cols-1 md:grid-cols-[0.95fr_1.05fr]"
          >
            {/* LIVE 3D CHARACTER PREVIEW */}
            <div className="relative min-h-[230px] sm:min-h-[320px] md:min-h-[540px] flex flex-col overflow-hidden border-b-2 md:border-b-0 md:border-r-2 border-[#1E1B18]/15">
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
              <div className="relative z-20 px-4 pb-3 text-center text-xs font-bold text-[#1B1815]">
                {MODEL_BASE_LABELS[draftModelBase]} · {getBackdropById(draftBackdrop).name}
                {draftItemIds.length > 0 ? ` · ${draftItemIds.length} pieces` : ''}
              </div>
            </div>

            {/* SUBMISSION FORM */}
            <form
              onSubmit={handlePublishLook}
              className="flex flex-col min-h-0 md:max-h-[92dvh] bg-[#FFFDF7]"
            >
              <div className="px-5 pt-4 pb-3 border-b-2 border-[#1E1B18]/15 bg-[#FAF3E1] flex items-center justify-between gap-3">
                <div>
                  <h3
                    className="text-base sm:text-lg font-extrabold text-[#1B1815]"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    Post to WClub Fits
                  </h3>
                  <p className="text-xs text-[#5C5346]">
                    Share a 3D character build or styled outfit fit with everyone.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  aria-label="Close composer"
                  className="w-8 h-8 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] flex items-center justify-center text-[#1B1815] cursor-pointer shrink-0 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {/* FIT CATEGORY */}
                <div>
                  <div className="text-xs font-extrabold text-[#1B1815] mb-1.5">Fit Type</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'character_3d', label: '3D Fit', activeClass: 'bg-[#5EA2FF] text-[#14171F]' },
                        { id: 'outfit_look', label: 'Styled Fit', activeClass: 'bg-[#34C786] text-[#151916]' },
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
                        className={`h-9 rounded-lg border-2 text-xs font-extrabold cursor-pointer transition-all ${
                          draftType === opt.id
                            ? `${opt.activeClass} border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]`
                            : 'bg-[#FFFDF7] text-[#5C5346] border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* QUICK LOAD SAVED STUDIO FITS OR PRESETS */}
                <div>
                  <div className="text-xs font-extrabold text-[#1B1815] mb-1.5">
                    Load Saved Studio Fit or Preset
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(4);
                        setDraftItemIds([]);
                        setDraftType('character_3d');
                      }}
                      className={`h-8 px-3 rounded-lg border text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                        draftItemIds.length === 0
                          ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                          : 'bg-[#FFFDF7] text-[#5C5346] border-[#1E1B18]/20 hover:border-[#1E1B18]'
                      }`}
                    >
                      Base Signature Only
                    </button>
                    {savedStudioFits.map((fit) => (
                      <button
                        key={fit.id}
                        type="button"
                        onClick={() => handleApplyPreset(fit)}
                        className="h-8 px-3 rounded-lg border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:bg-[#34C786]/25 bg-[#FFFDF7] text-xs font-bold text-[#1B1815] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                        className="h-8 px-3 rounded-lg border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:bg-[#5EA2FF]/25 bg-[#FFFDF7] text-xs font-bold text-[#1B1815] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3D MODEL BASE PICKER */}
                <div>
                  <div className="text-xs font-extrabold text-[#1B1815] mb-1.5">3D Model Base</div>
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
                          className={`h-8 px-3 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                            active
                              ? 'bg-[#5EA2FF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                              : 'bg-[#FFFDF7] text-[#5C5346] border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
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
                  <div className="text-xs font-extrabold text-[#1B1815] mb-1.5">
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
                          className={`h-8 px-3 rounded-lg border text-xs font-extrabold cursor-pointer transition-all ${
                            active
                              ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                              : 'bg-[#FFFDF7] text-[#5C5346] border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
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
                      className="block text-xs font-extrabold text-[#1B1815] mb-1"
                    >
                      Fit Title
                    </label>
                    <input
                      id="social-look-title"
                      type="text"
                      maxLength={60}
                      required
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="e.g. Midnight Crimson & Maybach"
                      className="w-full h-10 rounded-xl border-2 border-[#1E1B18]/20 bg-[#FFFDF7] px-3 text-sm text-[#1B1815] focus:outline-none focus:border-[#1E1B18]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="social-look-caption"
                      className="block text-xs font-extrabold text-[#1B1815] mb-1"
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
                      className="w-full rounded-xl border-2 border-[#1E1B18]/20 bg-[#FFFDF7] px-3 py-2 text-sm text-[#1B1815] focus:outline-none focus:border-[#1E1B18] resize-none"
                    />
                  </div>

                  {!listenerProfile && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="social-look-author"
                          className="block text-xs font-extrabold text-[#1B1815] mb-1"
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
                          className="w-full h-9 rounded-xl border-2 border-[#1E1B18]/20 bg-[#FFFDF7] px-3 text-xs text-[#1B1815] focus:outline-none focus:border-[#1E1B18]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="social-look-handle"
                          className="block text-xs font-extrabold text-[#1B1815] mb-1"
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
                          className="w-full h-9 rounded-xl border-2 border-[#1E1B18]/20 bg-[#FFFDF7] px-3 text-xs text-[#1B1815] focus:outline-none focus:border-[#1E1B18]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {submitError && (
                  <p className="text-xs font-semibold text-red-600">{submitError}</p>
                )}
              </div>

              <div className="px-5 py-3.5 border-t-2 border-[#1E1B18]/15 bg-[#FAF3E1] flex items-center justify-end gap-2">
                <CrayonTileButton
                  tileColor="cream"
                  compact
                  onClick={() => setComposerOpen(false)}
                >
                  Cancel
                </CrayonTileButton>
                <CrayonTileButton
                  type="submit"
                  tileColor="mint"
                  compact
                  disabled={submitting}
                >
                  {submitting ? 'Publishing...' : 'Publish to Fits'}
                </CrayonTileButton>
              </div>
            </form>
          </div>
        </div>
      )}
      {shopLaterToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[60] px-4 h-10 rounded-full bg-[#111111] text-white text-xs font-bold inline-flex items-center gap-2 shadow-lg animate-fadeIn"
        >
          <Bookmark className="w-3.5 h-3.5" fill="currentColor" />
          <span>{shopLaterToast}</span>
          {shopLaterToast.startsWith('Saved') && (
            <button
              type="button"
              onClick={() => {
                setActiveLook(null);
                setTypeFilter('shop_later');
                setShopLaterToast(null);
              }}
              className="ml-1 underline underline-offset-2 cursor-pointer"
            >
              View
            </button>
          )}
        </div>
      )}
      {closetToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[60] px-4 h-10 rounded-full bg-[#1B1815] border-2 border-[#FFD23F] text-white text-xs font-bold inline-flex items-center gap-2 shadow-lg animate-fadeIn"
        >
          <Bookmark
            className="w-3.5 h-3.5 text-[#FFD23F]"
            fill={closetToast === 'saved' ? 'currentColor' : 'none'}
          />
          <span>{closetToast === 'saved' ? 'Saved to Closet' : 'Removed from Closet'}</span>
          {closetToast === 'saved' && (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                setClosetToast(null);
                setActiveLook(null);
                requestOpenClosetDrawer();
                onNavigateModal('shop');
              }}
              className="ml-1 text-[#FFD23F] underline underline-offset-2 cursor-pointer"
            >
              Open Closet
            </button>
          )}
        </div>
      )}
    </section>
  );
};
