/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  X,
  Youtube,
} from 'lucide-react';
import { INSTAGRAM_PROFILE_URL, ModalType } from '../types';
import { GlassStarLoader } from './GlassStarLoader';

const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@thewclubbiggs';
const INSTAGRAM_EMBED_URL = 'https://www.instagram.com/biggs717og/embed';

type VisualCategory =
  | 'all'
  | 'photos'
  | 'irl_stream'
  | 'music_videos'
  | 'health_fitness'
  | 'fitcheck';

interface YouTubeVideoItem {
  id: string;
  title: string;
  url: string;
  embedUrl: string;
  thumbnail: string;
  publishedAt: string;
  publishedLabel?: string;
  views: number | null;
  isShort: boolean;
  sourceTab?: 'rss' | 'videos' | 'shorts';
  description: string;
}

const HEALTH_FITNESS_PATTERN =
  /\b(fitness|health|mental\s*health|gym|workout|work\s*out|training|smoothie|nutrition|cardio|recovery|lean\s*build|physique|muscles?|flexing|diet|wellness|athletic|conditioning|protein|squats?|weights|lifting)\b/i;

function isHealthFitnessYouTubeVideo(video: YouTubeVideoItem): boolean {
  return HEALTH_FITNESS_PATTERN.test(`${video.title} ${video.description || ''}`);
}

interface InstagramPhotoItem {
  id: string;
  shortcode: string;
  caption: string;
  imageUrl: string;
  permalink: string;
  timestamp: string;
  likes: number | null;
  comments: number | null;
}

interface MediaFeedResponse {
  fetchedAt: string;
  cached: boolean;
  youtube: {
    ok: boolean;
    handle: string;
    channelId: string;
    channelUrl: string;
    videos: YouTubeVideoItem[];
  };
  instagram: {
    ok: boolean;
    handle: string;
    profileUrl: string;
    embedUrl: string;
    source: 'graph_api' | 'public_api' | 'embed';
    photos: InstagramPhotoItem[];
  };
}

interface CarouselCardItem {
  id: string;
  kind: 'youtube' | 'photo' | 'external_clip';
  category: Exclude<VisualCategory, 'all'>;
  categoryLabel: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  url: string;
  youtubeId?: string;
  publishedAt?: string;
  publishedTs: number;
  viewsLabel?: string | null;
  likes?: number | null;
  comments?: number | null;
}

const STUDIO_EDITORIAL_PHOTOS: CarouselCardItem[] = [
  {
    id: 'studio-photo-1',
    kind: 'photo',
    category: 'photos',
    categoryLabel: 'Social Photo',
    title: 'Nashville Studio Session',
    subtitle: '@biggs717og · Official Lookbook',
    imageUrl: '/assets/aistudio/CaptureOne1272_6faa460f.jpeg',
    url: INSTAGRAM_PROFILE_URL,
    publishedTs: 6,
  },
  {
    id: 'studio-photo-2',
    kind: 'photo',
    category: 'photos',
    categoryLabel: 'Social Photo',
    title: 'Cultural Imprint Portrait',
    subtitle: '@biggs717og · Editorial Visual',
    imageUrl: '/assets/aistudio/Untitled-7_859a93b1.jpeg',
    url: INSTAGRAM_PROFILE_URL,
    publishedTs: 5,
  },
  {
    id: 'studio-photo-3',
    kind: 'photo',
    category: 'photos',
    categoryLabel: 'Social Photo',
    title: 'After-Hours Monochrome',
    subtitle: 'mrbiggs717o · Photo Frame',
    imageUrl: '/assets/aistudio/Untitled-8_3384b2df.jpeg',
    url: INSTAGRAM_PROFILE_URL,
    publishedTs: 4,
  },
  {
    id: 'studio-photo-4',
    kind: 'photo',
    category: 'photos',
    categoryLabel: 'Behind the Lens',
    title: 'On-Set Studio Capture',
    subtitle: 'Nashville · Visual Direction',
    imageUrl: '/assets/aistudio/IMG_3311_658d3675.jpeg',
    url: INSTAGRAM_PROFILE_URL,
    publishedTs: 3,
  },
  {
    id: 'studio-photo-5',
    kind: 'photo',
    category: 'photos',
    categoryLabel: 'Visual Artwork',
    title: 'Thewclubbiggs Signature Mark',
    subtitle: 'Official Visual Artwork',
    imageUrl: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg',
    url: INSTAGRAM_PROFILE_URL,
    publishedTs: 2,
  },
  {
    id: 'studio-photo-6',
    kind: 'photo',
    category: 'photos',
    categoryLabel: '3D Stage Frame',
    title: '360° Turntable Hero Still',
    subtitle: 'Interactive Visual Keyframe',
    imageUrl: '/assets/aistudio/hero_poster.jpg',
    url: INSTAGRAM_PROFILE_URL,
    publishedTs: 1,
  },
];

const HEALTH_FITNESS_CLIPS: CarouselCardItem[] = [
  {
    id: 'hf-1',
    kind: 'external_clip',
    category: 'health_fitness',
    categoryLabel: 'Health & Fitness',
    title: 'Daily Conditioning & Studio Stamina',
    subtitle: 'Strength & Breath Control',
    imageUrl: '/assets/aistudio/CaptureOne1272_6faa460f.jpeg',
    url: `${YOUTUBE_CHANNEL_URL}/shorts`,
    publishedTs: 3,
  },
  {
    id: 'hf-2',
    kind: 'external_clip',
    category: 'health_fitness',
    categoryLabel: 'Health & Fitness',
    title: 'Gym Lock-In · Push/Pull Split',
    subtitle: 'Morning Discipline Vlog',
    imageUrl: '/assets/aistudio/IMG_3311_658d3675.jpeg',
    url: `${YOUTUBE_CHANNEL_URL}/shorts`,
    publishedTs: 2,
  },
  {
    id: 'hf-3',
    kind: 'external_clip',
    category: 'health_fitness',
    categoryLabel: 'Health & Fitness',
    title: 'Tour-Ready Cardio & Recovery Fuel',
    subtitle: 'Performance Prep',
    imageUrl: '/assets/aistudio/Untitled-7_859a93b1.jpeg',
    url: `${YOUTUBE_CHANNEL_URL}/videos`,
    publishedTs: 1,
  },
];

interface LookbookModalProps {
  heroAngleDeg?: number;
  autoSpin360?: boolean;
  activeOutfitId: string;
  isPlayingMusic: boolean;
  currentTrackTitle: string;
  onSelectOutfit: (outfitId: string) => void;
  onPlayTrackIndex?: (trackIdx: number) => void;
  onCloseModal: () => void;
  onSetAngle?: (degrees: number) => void;
  onToggleAutoSpin?: () => void;
  onRotate?: (secondsDelta: number) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  isOfficialMember?: boolean;
  onOpenMemberSignUp?: () => void;
}

function formatPublishDate(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatViews(views: number | null): string | null {
  if (views === null || !Number.isFinite(views)) return null;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, '')}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${views.toLocaleString('en-US')} ${views === 1 ? 'view' : 'views'}`;
}

function normalizeAngleDeg(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a < -180) a += 360;
  return a;
}

export function LookbookModal({
  onNavigateModal,
  onTriggerHaptic,
}: LookbookModalProps) {
  const [activeTab, setActiveTab] = useState<VisualCategory>('all');
  const [feed, setFeed] = useState<MediaFeedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active inline video player or fullscreen photo/clip lightbox
  const [playingItem, setPlayingItem] = useState<CarouselCardItem | null>(null);
  const [lightboxItem, setLightboxItem] = useState<CarouselCardItem | null>(null);
  const [showLiveIgEmbed, setShowLiveIgEmbed] = useState(false);
  const [showAllVideos, setShowAllVideos] = useState(false);
  const theaterRef = useRef<HTMLDivElement | null>(null);

  // Smooth 60fps spring-damped 3D cylindrical ring physics state
  const [renderRotDeg, setRenderRotDeg] = useState(0);
  const [floatOffsetY, setFloatOffsetY] = useState(0);
  const [tiltXDeg, setTiltXDeg] = useState(-9);
  const [tiltZDeg, setTiltZDeg] = useState(-2.4);
  const [isDragging, setIsDragging] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [stageWidth, setStageWidth] = useState(860);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const currentRotRef = useRef(0);
  const targetRotRef = useRef(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isHoveringRef = useRef(false);
  const autoOrbitRef = useRef(true);
  const pausedByOverlayRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragLastXRef = useRef(0);
  const dragLastTimeRef = useRef(0);
  const dragStartRotRef = useRef(0);
  const dragMovedRef = useRef(false);
  const targetTiltRef = useRef({ x: -9, z: -2.4 });
  const currentTiltRef = useRef({ x: -9, z: -2.4 });

  useEffect(() => {
    autoOrbitRef.current = autoOrbit;
  }, [autoOrbit]);

  useEffect(() => {
    pausedByOverlayRef.current = Boolean(playingItem || lightboxItem);
  }, [playingItem, lightboxItem]);

  const loadFeed = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch(forceRefresh ? '/api/media-feed?refresh=1' : '/api/media-feed');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: MediaFeedResponse = await res.json();
      setFeed(data);
    } catch {
      setError('Could not refresh live social feed right now.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFeed(false);
  }, [loadFeed]);

  // Measure carousel stage width for generous responsive 3D cylinder sizing
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateWidth = () => setStageWidth(el.clientWidth || 860);
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Build recent social videos & photos sorted newest-first
  const allVideos = feed?.youtube.videos || [];
  const igPhotos = feed?.instagram.photos || [];

  const youtubeCards = useMemo<CarouselCardItem[]>(() => {
    return allVideos
      .map((v, idx) => {
        const ts = Date.parse(v.publishedAt) || 0;
        const isHealthFitness = isHealthFitnessYouTubeVideo(v);
        const category: Exclude<VisualCategory, 'all'> = isHealthFitness
          ? 'health_fitness'
          : v.isShort
          ? 'fitcheck'
          : 'irl_stream';
        const categoryLabel = isHealthFitness
          ? 'Health & Fitness'
          : v.isShort
          ? 'Fitcheck'
          : v.sourceTab === 'videos'
          ? 'YouTube Video'
          : 'IRL Stream';
        const dateLabel = formatPublishDate(v.publishedAt) || v.publishedLabel || '';
        return {
          id: `yt-${v.id}`,
          kind: 'youtube' as const,
          category,
          categoryLabel,
          title: v.title,
          subtitle:
            [dateLabel, formatViews(v.views)].filter(Boolean).join(' · ') || 'YouTube @thewclubbiggs',
          imageUrl: v.thumbnail,
          url: v.url,
          youtubeId: v.id,
          publishedAt: v.publishedAt,
          publishedTs: ts,
          viewsLabel: formatViews(v.views),
          _order: idx,
        };
      })
      .sort((a, b) => {
        if (a.publishedTs && b.publishedTs && a.publishedTs !== b.publishedTs) {
          return b.publishedTs - a.publishedTs;
        }
        if (a.publishedTs && !b.publishedTs) return -1;
        if (!a.publishedTs && b.publishedTs) return 1;
        return a._order - b._order;
      })
      .map(({ _order: _ignored, ...card }) => card);
  }, [allVideos]);

  const igPhotoCards = useMemo<CarouselCardItem[]>(() => {
    return igPhotos
      .map((p) => {
        const ts = Date.parse(p.timestamp) || 0;
        return {
          id: `ig-${p.id}`,
          kind: 'photo' as const,
          category: 'photos' as const,
          categoryLabel: 'Instagram Photo',
          title: p.caption ? p.caption.slice(0, 64) : '@biggs717og Photo',
          subtitle:
            [
              formatPublishDate(p.timestamp),
              p.likes !== null ? `${p.likes.toLocaleString()} likes` : '',
            ]
              .filter(Boolean)
              .join(' · ') || 'Instagram @biggs717og',
          imageUrl: p.imageUrl,
          url: p.permalink,
          publishedAt: p.timestamp,
          publishedTs: ts,
          likes: p.likes,
          comments: p.comments,
        };
      })
      .sort((a, b) => b.publishedTs - a.publishedTs);
  }, [igPhotos]);

  const irlStreamVideos = useMemo(
    () => youtubeCards.filter((v) => v.category === 'irl_stream'),
    [youtubeCards]
  );

  const healthFitnessVideos = useMemo(
    () => youtubeCards.filter((v) => v.category === 'health_fitness'),
    [youtubeCards]
  );

  const fitcheckVideos = useMemo(
    () => youtubeCards.filter((v) => v.category === 'fitcheck'),
    [youtubeCards]
  );

  const carouselItems = useMemo<CarouselCardItem[]>(() => {
    const recentPhotos =
      igPhotoCards.length >= 6
        ? igPhotoCards.slice(0, 10)
        : [...igPhotoCards, ...STUDIO_EDITORIAL_PHOTOS].slice(0, 10);

    if (activeTab === 'photos') {
      return recentPhotos;
    }
    if (activeTab === 'irl_stream') {
      const list = irlStreamVideos.length > 0 ? irlStreamVideos : youtubeCards;
      return list.length > 0 ? list.slice(0, 10) : STUDIO_EDITORIAL_PHOTOS.slice(0, 6);
    }
    if (activeTab === 'music_videos') {
      return [];
    }
    if (activeTab === 'health_fitness') {
      return healthFitnessVideos.length > 0 ? healthFitnessVideos.slice(0, 10) : HEALTH_FITNESS_CLIPS;
    }
    if (activeTab === 'fitcheck') {
      const list = fitcheckVideos.length > 0 ? fitcheckVideos : youtubeCards;
      return list.length > 0 ? list.slice(0, 10) : STUDIO_EDITORIAL_PHOTOS.slice(0, 6);
    }

    // Default "Recent YouTube": showcase newest live YouTube videos from @thewclubbiggs directly in the 3D stage
    if (youtubeCards.length > 0) {
      return youtubeCards.slice(0, 10);
    }
    return recentPhotos.slice(0, 8);
  }, [activeTab, youtubeCards, igPhotoCards, irlStreamVideos, healthFitnessVideos, fitcheckVideos]);

  const gridVideos = useMemo<CarouselCardItem[]>(() => {
    if (activeTab === 'all') return youtubeCards;
    if (activeTab === 'irl_stream') return irlStreamVideos;
    if (activeTab === 'health_fitness') return healthFitnessVideos;
    if (activeTab === 'fitcheck') return fitcheckVideos;
    return [];
  }, [activeTab, youtubeCards, irlStreamVideos, healthFitnessVideos, fitcheckVideos]);

  const count = Math.max(1, carouselItems.length);
  const stepDeg = 360 / count;

  // Smoothly reset rotation and expansion state when switching categories
  useEffect(() => {
    targetRotRef.current = 0;
    velocityRef.current = 0;
    setShowAllVideos(false);
  }, [activeTab]);

  // Bigger focal-point card dimensions & 3D cylinder radius
  const isMobile = stageWidth < 520;
  const isTablet = stageWidth >= 520 && stageWidth < 760;
  const cardWidth = isMobile ? 216 : isTablet ? 268 : 308;
  const cardHeight = isMobile ? 196 : isTablet ? 230 : 258;

  const ringRadius = useMemo(() => {
    const minRadius = isMobile ? 235 : isTablet ? 315 : 375;
    const maxRadius = isMobile ? 330 : isTablet ? 430 : 515;
    if (count <= 2) return minRadius;
    const gap = isMobile ? 24 : isTablet ? 34 : 44;
    const geometric = Math.round((cardWidth + gap) / (2 * Math.tan(Math.PI / count)));
    return Math.max(minRadius, Math.min(maxRadius, geometric));
  }, [cardWidth, count, isMobile, isTablet]);

  // Silky 60fps physics loop: smooth spring interpolation, drag inertia, gentle auto-orbit, and organic 3D float + parallax tilt
  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isDraggingRef.current) {
        if (Math.abs(velocityRef.current) > 0.4) {
          // Smooth inertia glide after flick/swipe
          targetRotRef.current += velocityRef.current * dt;
          velocityRef.current *= Math.pow(0.08, dt);
          if (Math.abs(velocityRef.current) <= 4.5 && count > 1) {
            // Magnetic snap onto nearest card once glide slows down
            const nearestSlot = Math.round(-targetRotRef.current / stepDeg);
            targetRotRef.current = -nearestSlot * stepDeg;
            velocityRef.current = 0;
          }
        } else if (
          autoOrbitRef.current &&
          !isHoveringRef.current &&
          !pausedByOverlayRef.current &&
          !reducedMotion &&
          count > 1
        ) {
          // Silky continuous 360° orbit
          targetRotRef.current -= dt * 10.5;
        }
      }

      // Spring-damped chase for buttery animation
      const lerpAlpha = isDraggingRef.current ? 1 - Math.exp(-26 * dt) : 1 - Math.exp(-8.5 * dt);
      const nextRot =
        currentRotRef.current + (targetRotRef.current - currentRotRef.current) * lerpAlpha;

      // Smooth 3D tilt parallax
      const tiltAlpha = 1 - Math.exp(-6.5 * dt);
      const nextTiltX =
        currentTiltRef.current.x + (targetTiltRef.current.x - currentTiltRef.current.x) * tiltAlpha;
      const nextTiltZ =
        currentTiltRef.current.z + (targetTiltRef.current.z - currentTiltRef.current.z) * tiltAlpha;

      // Subtle weightless levitation
      const elapsed = (now - startTime) / 1000;
      const nextFloat = reducedMotion || pausedByOverlayRef.current ? 0 : Math.sin(elapsed * 1.15) * 5.5;

      const rotChanged = Math.abs(nextRot - currentRotRef.current) > 0.004;
      const tiltChanged =
        Math.abs(nextTiltX - currentTiltRef.current.x) > 0.004 ||
        Math.abs(nextTiltZ - currentTiltRef.current.z) > 0.004;

      currentRotRef.current = nextRot;
      currentTiltRef.current = { x: nextTiltX, z: nextTiltZ };

      if (rotChanged || !reducedMotion) {
        setRenderRotDeg(nextRot);
      }
      if (tiltChanged) {
        setTiltXDeg(nextTiltX);
        setTiltZDeg(nextTiltZ);
      }
      if (!reducedMotion) {
        setFloatOffsetY(nextFloat);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [count, stepDeg]);

  // Determine which card is currently closest to front-center (0 deg)
  const activeIndex = useMemo(() => {
    if (count <= 1) return 0;
    const raw = Math.round(-renderRotDeg / stepDeg);
    return ((raw % count) + count) % count;
  }, [count, renderRotDeg, stepDeg]);

  const activeItem = carouselItems[activeIndex] || carouselItems[0] || null;

  const rotateToIndex = useCallback(
    (targetIdx: number) => {
      velocityRef.current = 0;
      const targetAngle = -targetIdx * stepDeg;
      const delta = normalizeAngleDeg(targetAngle - currentRotRef.current);
      targetRotRef.current = currentRotRef.current + delta;
    },
    [stepDeg]
  );

  const stepCarousel = useCallback(
    (direction: -1 | 1) => {
      onTriggerHaptic(6);
      setAutoOrbit(false);
      velocityRef.current = 0;
      const snappedIndex = Math.round(-targetRotRef.current / stepDeg);
      targetRotRef.current = -(snappedIndex + direction) * stepDeg;
    },
    [onTriggerHaptic, stepDeg]
  );

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxItem) setLightboxItem(null);
        else if (playingItem) setPlayingItem(null);
        return;
      }
      if (lightboxItem) return;
      if (e.key === 'ArrowLeft') stepCarousel(-1);
      if (e.key === 'ArrowRight') stepCarousel(1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem, playingItem, stepCarousel]);

  const openCarouselItem = useCallback(
    (item: CarouselCardItem) => {
      onTriggerHaptic(8);
      setAutoOrbit(false);
      if (item.kind === 'youtube' && item.youtubeId) {
        setPlayingItem(item);
        requestAnimationFrame(() => {
          theaterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      } else {
        setLightboxItem(item);
      }
    },
    [onTriggerHaptic]
  );

  // Pointer drag + inertia flick + smooth parallax tilt
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    setIsDragging(true);
    setAutoOrbit(false);
    velocityRef.current = 0;
    dragMovedRef.current = false;
    dragStartXRef.current = e.clientX;
    dragLastXRef.current = e.clientX;
    dragLastTimeRef.current = performance.now();
    dragStartRotRef.current = currentRotRef.current;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Update subtle 3D parallax camera tilt
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetTiltRef.current = {
        x: -9 + ny * 3.8,
        z: -2.4 - nx * 1.9,
      };
    }

    if (!isDraggingRef.current) return;
    const now = performance.now();
    const dxTotal = e.clientX - dragStartXRef.current;
    const dxStep = e.clientX - dragLastXRef.current;
    const dtStep = Math.max(0.008, (now - dragLastTimeRef.current) / 1000);

    if (Math.abs(dxTotal) > 6) {
      dragMovedRef.current = true;
    }

    const sensitivity = isMobile ? 0.34 : 0.24;
    targetRotRef.current = dragStartRotRef.current + dxTotal * sensitivity;
    // Clamp velocity for graceful momentum flick
    const rawVel = (dxStep * sensitivity) / dtStep;
    velocityRef.current = Math.max(-240, Math.min(240, rawVel));

    dragLastXRef.current = e.clientX;
    dragLastTimeRef.current = now;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    // If minimal flick velocity, snap smoothly to nearest slot right away
    if (dragMovedRef.current && Math.abs(velocityRef.current) < 18 && count > 1) {
      const nearest = Math.round(-targetRotRef.current / stepDeg);
      targetRotRef.current = -nearest * stepDeg;
      velocityRef.current = 0;
    }
  };

  // Horizontal trackpad/wheel smooth spin
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 4) {
      setAutoOrbit(false);
      targetRotRef.current -= e.deltaX * 0.14;
    }
  };

  return (
    <div className="space-y-4 text-[#181A2C] animate-fadeIn">
      {/* COMPACT TOP HEADER + INLINE FILTER BAR (KEEPS 3D RING AS THE UNDISPUTED FOCAL POINT) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
          <h2
            className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#16182B] leading-tight whitespace-nowrap"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Photo &amp; Visuals
          </h2>
          <span className="text-xs font-semibold text-[#4D4E70] truncate">
            Recent YouTube Videos &amp; Social Visuals · Drag or click to spin
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={YOUTUBE_CHANNEL_URL}
            target="_blank"
            rel="noreferrer"
            onClick={() => onTriggerHaptic(8)}
            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-white/85 hover:bg-white text-[#181A2C] border border-white/95 shadow-xs text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Youtube className="w-3.5 h-3.5 text-[#E11D48]" strokeWidth={2.3} />
            <span>YouTube</span>
          </a>

          <a
            href={INSTAGRAM_PROFILE_URL}
            target="_blank"
            rel="noreferrer"
            onClick={() => onTriggerHaptic(8)}
            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-white/85 hover:bg-white text-[#181A2C] border border-white/95 shadow-xs text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Camera className="w-3.5 h-3.5 text-[#7C3AED]" strokeWidth={2.3} />
            <span>Instagram</span>
          </a>

          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => {
              onTriggerHaptic(8);
              loadFeed(true);
            }}
            aria-label="Refresh recent social feed"
            className="w-9 h-9 min-h-[36px] rounded-xl bg-white/80 hover:bg-white text-[#181A2C] border border-white/95 shadow-xs inline-flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors"
          >
            {refreshing || loading ? (
              <GlassStarLoader size="xs" tone="light" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* CLEAN SEGMENTED CATEGORY BAR */}
      <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/45 backdrop-blur-md border border-white/65 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', label: 'Recent YouTube' },
            { id: 'photos', label: 'Photos' },
            { id: 'irl_stream', label: 'IRL Stream' },
            { id: 'music_videos', label: 'Music Videos' },
            { id: 'health_fitness', label: 'Health & Fitness' },
            { id: 'fitcheck', label: 'Fitcheck' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                setActiveTab(tab.id);
              }}
              className={`px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-white text-[#16182B] shadow-[0_6px_16px_rgba(32,30,78,0.12)]'
                  : 'text-[#424365] hover:text-[#16182B] hover:bg-white/45'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl bg-white/80 border border-amber-300/80 px-3.5 py-2 text-xs text-amber-900 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadFeed(true)}
            className="underline font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* INLINE YOUTUBE THEATER WHEN PLAYING A VIDEO */}
      {playingItem && playingItem.youtubeId && (
        <div
          ref={theaterRef}
          className="rounded-[26px] bg-white/94 backdrop-blur-md border border-white shadow-[0_20px_50px_rgba(29,27,72,0.2)] overflow-hidden animate-fadeIn"
        >
          <div className="aspect-video w-full bg-[#0F101A]">
            <iframe
              key={playingItem.youtubeId}
              src={`https://www.youtube.com/embed/${playingItem.youtubeId}?autoplay=1&rel=0`}
              title={playingItem.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold text-[#16182B] truncate">
                {playingItem.title}
              </div>
              <div className="text-xs text-[#5A5B7D] mt-0.5 tabular-nums">
                {playingItem.categoryLabel} · {playingItem.subtitle}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={playingItem.url}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-[#181A2C] hover:bg-[#2A2D4A] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <span>YouTube</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setPlayingItem(null)}
                aria-label="Close video player"
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#181A2C] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2.6} />
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================
          BIGGER FOCAL-POINT 3D CYLINDRICAL RING CAROUSEL STAGE
         ================================================================== */}
      <section className="relative rounded-[30px] overflow-hidden border border-white/75 bg-gradient-to-b from-[#D2D0EA]/90 via-[#C2BFDE]/85 to-[#B5B2D4]/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.9),0_24px_60px_rgba(32,30,78,0.18)]">
        {/* Soft Atmospheric Studio Halo Behind the Floating Ring */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 72% 54% at 50% 44%, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.12) 48%, transparent 78%)',
          }}
        />

        {/* Subtle Floating Elliptical Floor Shadow Below the Ring */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 bottom-[92px] -translate-x-1/2 w-[72%] max-w-[540px] h-10 rounded-full opacity-35 blur-2xl"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(35,33,78,0.55) 0%, transparent 72%)',
            transform: `translateX(-50%) scale(${1 - floatOffsetY * 0.008})`,
          }}
        />

        {/* EXPANDED 3D VIEWPORT — THE UNMISTAKABLE CENTERPIECE */}
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onWheel={handleWheel}
          onMouseEnter={() => {
            isHoveringRef.current = true;
          }}
          onMouseLeave={() => {
            isHoveringRef.current = false;
            targetTiltRef.current = { x: -9, z: -2.4 };
          }}
          className={`relative w-full h-[410px] sm:h-[490px] lg:h-[530px] flex items-center justify-center select-none touch-pan-y ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ perspective: isMobile ? '1020px' : '1420px' }}
        >
          {carouselItems.length === 0 ? (
            <div className="relative z-10 px-6 text-center max-w-sm">
              <h3
                className="text-lg sm:text-xl font-extrabold text-[#16182B] tracking-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Music Videos
              </h3>
              <p className="text-xs sm:text-sm text-[#494B6E] mt-1.5 leading-relaxed">
                Nothing posted here yet. Official music videos will appear in this tab as they drop.
              </p>
            </div>
          ) : (
            /* Floating 360° Cylinder Ring */
            <div
              className="relative will-change-transform"
              style={{
                width: `${cardWidth}px`,
                height: `${cardHeight}px`,
                transformStyle: 'preserve-3d',
                transform: `translate3d(0, ${floatOffsetY}px, ${-ringRadius * 0.42}px) rotateX(${tiltXDeg}deg) rotateZ(${tiltZDeg}deg) rotateY(${renderRotDeg}deg)`,
              }}
            >
            {carouselItems.map((item, idx) => {
              const cardAngle = idx * stepDeg;
              const relativeDeg = normalizeAngleDeg(cardAngle + renderRotDeg);
              const cosVal = Math.cos((relativeDeg * Math.PI) / 180);
              const isFront = idx === activeIndex && cosVal > 0.72;
              const isRear = cosVal < 0.04;

              // Smooth depth interpolation matching IMG_3679:
              // luminous opaque white front cards + translucent orbiting rear cards
              const opacity = isRear
                ? Math.max(0.24, 0.46 + cosVal * 0.2)
                : Math.min(1, 0.72 + cosVal * 0.3);

              const scale = isFront ? 1.055 : isRear ? 0.94 : 0.985 + Math.max(0, cosVal) * 0.04;

              return (
                <div
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (dragMovedRef.current) return;
                    if (isFront) {
                      openCarouselItem(item);
                    } else {
                      setAutoOrbit(false);
                      onTriggerHaptic(6);
                      rotateToIndex(idx);
                    }
                  }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: `rotateY(${cardAngle}deg) translateZ(${ringRadius}px) scale(${scale})`,
                    backfaceVisibility: 'visible',
                    opacity,
                    zIndex: Math.round((cosVal + 1) * 50),
                  }}
                  className={`group rounded-[26px] p-2.5 sm:p-3 flex flex-col justify-between cursor-pointer will-change-transform ${
                    isRear
                      ? 'bg-[#ECEAF7]/82 border border-white/55 shadow-md'
                      : isFront
                      ? 'bg-white border-2 border-white shadow-[0_26px_54px_rgba(28,26,72,0.28)]'
                      : 'bg-white/95 border border-white shadow-[0_18px_38px_rgba(32,30,78,0.18)]'
                  }`}
                >
                  {/* Edge-to-Edge Rounded Visual Frame */}
                  <div className="relative flex-1 w-full rounded-[18px] overflow-hidden bg-[#E3E1F2]">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="eager"
                      decoding="async"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover pointer-events-none transition-transform duration-500 ${
                        isFront ? 'group-hover:scale-105' : ''
                      }`}
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

                    {/* Play / Expand Affordance */}
                    {!isRear && (
                      <span
                        className={`absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center shadow-lg transition-transform duration-200 ${
                          item.kind === 'photo'
                            ? 'bg-white/92 text-[#181A2C]'
                            : 'bg-[#181A2C]/92 text-white'
                        } ${isFront ? 'group-hover:scale-110' : ''}`}
                      >
                        {item.kind === 'photo' ? (
                          <Maximize2 className="w-4 h-4" strokeWidth={2.4} />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </span>
                    )}
                  </div>

                  {/* Crisp Caption Strip (Unboxed Typography, Zero Pills) */}
                  <div className="pt-2.5 px-1 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs sm:text-[13px] font-extrabold text-[#16182B] truncate leading-tight">
                        {item.title}
                      </div>
                      <div className="text-[10.5px] font-semibold text-[#64658A] truncate mt-0.5">
                        {item.categoryLabel}
                        {item.viewsLabel ? ` · ${item.viewsLabel}` : ''}
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono font-bold text-[#7C7EA6] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>
                </div>
              );
            })}
            </div>
          )}
        </div>

        {/* FLOATING GLASS CONTROL & ACTIVE SPOTLIGHT DOCK AT BOTTOM OF STAGE */}
        {carouselItems.length > 0 && (
        <div className="relative z-20 mx-3 sm:mx-5 mb-3 sm:mb-4 rounded-[22px] bg-white/82 backdrop-blur-md border border-white/95 px-3.5 py-3 shadow-[0_12px_30px_rgba(32,30,78,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Active Front Item Summary */}
          {activeItem && (
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <img
                src={activeItem.imageUrl}
                alt={activeItem.title}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-cover border border-slate-200/80 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-[#16182B] truncate">
                  {activeItem.title}
                </div>
                <div className="text-[11px] font-semibold text-[#595B7E] truncate">
                  {activeItem.categoryLabel} · {activeItem.subtitle}
                </div>
              </div>
            </div>
          )}

          {/* Smooth 3D Ring Controls + Primary Action */}
          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepCarousel(-1)}
                aria-label="Previous visual"
                className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 text-[#181A2C] border border-slate-200/80 shadow-xs inline-flex items-center justify-center cursor-pointer transition-transform active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={2.5} />
              </button>

              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  setAutoOrbit((prev) => !prev);
                }}
                aria-label={autoOrbit ? 'Pause 3D orbit' : 'Start 3D orbit'}
                className="px-3 h-9 rounded-full bg-white hover:bg-slate-100 text-[#181A2C] border border-slate-200/80 shadow-xs text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                {autoOrbit ? (
                  <>
                    <Pause className="w-3 h-3" strokeWidth={2.5} />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>Spin</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => stepCarousel(1)}
                aria-label="Next visual"
                className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 text-[#181A2C] border border-slate-200/80 shadow-xs inline-flex items-center justify-center cursor-pointer transition-transform active:scale-95"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
              </button>
            </div>

            {activeItem && (
              <button
                type="button"
                onClick={() => openCarouselItem(activeItem)}
                className="px-4 h-9 rounded-full bg-[#181A2C] hover:bg-[#2B2E4E] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors"
              >
                {activeItem.kind === 'photo' ? (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                    <span>View Photo</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{activeItem.kind === 'youtube' ? 'Watch Video' : 'Open Clip'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
        )}
      </section>

      {/* SCRUBBER DOTS + INDEX */}
      {carouselItems.length > 0 && (
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          {carouselItems.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Focus ${item.title}`}
              onClick={() => {
                onTriggerHaptic(5);
                setAutoOrbit(false);
                rotateToIndex(idx);
              }}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                idx === activeIndex
                  ? 'w-7 bg-[#181A2C]'
                  : 'w-2 bg-white/80 hover:bg-white'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {activeTab === 'photos' && (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                setShowLiveIgEmbed((prev) => !prev);
              }}
              className="text-xs font-bold text-[#252748] hover:text-[#16182B] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {showLiveIgEmbed ? 'Hide Live IG Feed' : 'Open Live IG Feed'}
            </button>
          )}
          <span className="text-xs font-mono font-bold text-[#3C3E61] tabular-nums">
            {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </span>
        </div>
      </div>
      )}

      {/* RECENT YOUTUBE VIDEOS GRID FOR INSTANT BROWSE & INLINE PLAYBACK */}
      {gridVideos.length > 0 && (
        <section className="space-y-3 pt-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
              <h3
                className="text-base sm:text-lg font-extrabold tracking-tight text-[#16182B]"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {activeTab === 'health_fitness'
                  ? 'Health & Fitness Videos'
                  : activeTab === 'irl_stream'
                  ? 'IRL Stream Videos'
                  : activeTab === 'fitcheck'
                  ? 'Fitcheck Videos'
                  : 'Recent YouTube Videos'}
              </h3>
              <span className="text-xs font-semibold text-[#55577A] tabular-nums">
                @thewclubbiggs · {gridVideos.length}{' '}
                {gridVideos.length === 1 ? 'video' : 'videos'}
              </span>
            </div>

            <a
              href={YOUTUBE_CHANNEL_URL}
              target="_blank"
              rel="noreferrer"
              onClick={() => onTriggerHaptic(6)}
              className="text-xs font-bold text-[#252748] hover:text-[#16182B] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>All on YouTube</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(showAllVideos ? gridVideos : gridVideos.slice(0, 9)).map((vid) => {
              const isPlayingNow = playingItem?.youtubeId === vid.youtubeId;
              return (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => openCarouselItem(vid)}
                  className={`group rounded-[20px] overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 border ${
                    isPlayingNow
                      ? 'bg-white border-[#181A2C] shadow-[0_14px_30px_rgba(24,26,44,0.18)]'
                      : 'bg-white/85 hover:bg-white border-white/95 shadow-[0_10px_24px_rgba(32,30,78,0.08)]'
                  }`}
                >
                  <div className="relative aspect-video w-full bg-[#121320] overflow-hidden">
                    <img
                      src={vid.imageUrl}
                      alt={vid.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    <span
                      className={`absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-md transition-transform duration-200 group-hover:scale-110 ${
                        isPlayingNow
                          ? 'bg-[#E11D48] text-white'
                          : 'bg-[#181A2C]/90 text-white'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="p-3">
                    <div className="text-xs sm:text-[13px] font-extrabold text-[#16182B] line-clamp-2 leading-snug">
                      {vid.title}
                    </div>
                    <div className="text-[11px] font-semibold text-[#5E6084] mt-1 truncate tabular-nums">
                      {isPlayingNow ? 'Now Playing' : vid.categoryLabel} · {vid.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {gridVideos.length > 9 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  setShowAllVideos((prev) => !prev);
                }}
                className="px-4 py-2 min-h-[38px] rounded-full bg-white/80 hover:bg-white text-[#16182B] border border-white/95 shadow-xs text-xs font-bold cursor-pointer transition-colors"
              >
                {showAllVideos
                  ? 'Show Fewer Videos'
                  : `Show All ${gridVideos.length} Videos`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* OPTIONAL EXPANDABLE LIVE INSTAGRAM FEED IN PHOTOS TAB */}
      {activeTab === 'photos' && showLiveIgEmbed && (
        <div className="rounded-[24px] overflow-hidden border border-white bg-white shadow-lg animate-fadeIn">
          <iframe
            src={feed?.instagram.embedUrl || INSTAGRAM_EMBED_URL}
            title="Instagram @biggs717og Live Photo Feed"
            className="w-full h-[500px] sm:h-[580px] border-0 bg-white"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      )}

      {/* SUBTLE FOOTER JUMP TO SOCIAL WALL */}
      <div className="rounded-[20px] bg-white/60 backdrop-blur-md border border-white/80 px-4 py-3 flex items-center justify-between gap-3">
        <span className="text-xs font-bold text-[#35375A] truncate">
          Want community clips &amp; live chat? Explore the Social Wall.
        </span>
        <button
          type="button"
          onClick={() => {
            onNavigateModal('media');
            onTriggerHaptic(8);
          }}
          className="px-3.5 py-2 min-h-[36px] rounded-full bg-[#181A2C] hover:bg-[#2B2E4E] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>Social Wall</span>
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.4} />
        </button>
      </div>

      {/* FULLSCREEN PHOTO & CLIP LIGHTBOX */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-[70] bg-[#101122]/88 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[26px] bg-white text-[#16182B] border border-white overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#595B7E] truncate">
                  {lightboxItem.categoryLabel} · {lightboxItem.subtitle}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close preview"
                className="min-h-[36px] px-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#16182B] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={2.6} />
                <span>Close</span>
              </button>
            </div>

            <div className="bg-[#121320] max-h-[65vh] flex items-center justify-center overflow-hidden">
              <img
                src={lightboxItem.imageUrl}
                alt={lightboxItem.title}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>

            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-[#16182B]">{lightboxItem.title}</div>
                {lightboxItem.likes !== null && lightboxItem.likes !== undefined && (
                  <div className="text-xs text-[#595B7E] tabular-nums mt-0.5">
                    {lightboxItem.likes.toLocaleString()} likes
                    {lightboxItem.comments !== null && lightboxItem.comments !== undefined
                      ? ` · ${lightboxItem.comments.toLocaleString()} comments`
                      : ''}
                  </div>
                )}
              </div>
              <a
                href={lightboxItem.url}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 min-h-[40px] rounded-xl bg-[#181A2C] hover:bg-[#2B2E4E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>
                  {lightboxItem.kind === 'external_clip' ? 'Watch on YouTube' : 'Open Original'}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
