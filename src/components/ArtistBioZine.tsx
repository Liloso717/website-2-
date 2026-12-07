/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { TwitterFeedEmbed } from './TwitterFeedEmbed';
import {
  Aperture,
  ArrowUpRight,
  Award,
  Briefcase,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Disc3,
  DollarSign,
  Expand,
  Mail,
  MapPin,
  Music,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { AGENTMDG007_APPLE_MUSIC_URL } from '../data/soundcloudPlaylist';
import { ModalType } from '../types';
import { playIpodSound } from '../utils/ipodSounds';

const LINKEDIN_PROFILE_URL =
  'https://www.linkedin.com/in/thewclubbiggs/?lipi=urn%3Ali%3Apage%3Ap_mwlite_feed%3BSOZv11IuTSe38zP02hvCtg%3D%3D';

interface BioSocialMetrics {
  youtubeSubs: string | null;
  youtubeViews: string | null;
  twitchSubs: string | null;
  twitchLive: boolean;
  twitterFollowers: string | null;
  tiktokFollowers: string | null;
  instagramFollowers: string | null;
}

type CareerTrackFilter = 'all' | 'work' | 'creative';

interface CareerRoleItem {
  id: string;
  role: string;
  organization: string;
  period: string;
  location: string;
  track: 'creative' | 'work';
  categoryLabel: string;
  summary: string;
}

const CAREER_EXPERIENCE: CareerRoleItem[] = [
  {
    id: 'wclub-founder',
    role: 'Founder, Creative Director & Independent Recording Artist',
    organization: 'The W Club Biggs LLC (thewclubbiggsllc)',
    period: '2014 – Present',
    location: 'Nashville, TN',
    track: 'creative',
    categoryLabel: 'Music & Creative Direction',
    summary:
      'Founded and manage an independent music, media, and visual imprint with 109+ original releases across SoundCloud and Apple Music, directing rollouts, lookbooks, merch capsules, and brand placements.',
  },
  {
    id: 'lyft-driver',
    role: 'Driver',
    organization: 'Lyft',
    period: 'June 2023 – October 2025',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Transportation & Driving',
    summary:
      'Safe passenger transport, city routing, time management, and five-star customer communication across Greater Nashville.',
  },
  {
    id: 'instacart-driver',
    role: 'Delivery Driver',
    organization: 'Instacart',
    period: 'March 2017 – September 2023',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Delivery & Logistics',
    summary:
      'Multi-year order picking, quality control, mobile application fulfillment, and timely residential delivery across Nashville.',
  },
  {
    id: 'vanderbilt-cleaner',
    role: 'Cleaner',
    organization: 'Vanderbilt University Medical Center',
    period: 'February 2022 – June 2023',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Healthcare Operations',
    summary:
      'Hospital room & facility sanitation adhering to strict clinical cleanliness and workspace maintenance standards.',
  },
  {
    id: 'creator-streamer',
    role: 'Content Creator, YouTuber & Livestream Host',
    organization: '@thewclubbiggs · Twitch (biggs717o)',
    period: '2014 – Present',
    location: 'Nashville, TN',
    track: 'creative',
    categoryLabel: 'Digital Media & Broadcasting',
    summary:
      'Produce studio vlogs, music videos, short-form visual series, and live interactive broadcasts across YouTube, Twitch, TikTok, Instagram, and X.',
  },
  {
    id: 'amazon-driver',
    role: 'Delivery Driver',
    organization: 'Amazon',
    period: 'August 2020 – September 2020',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Transportation & Logistics',
    summary: 'Transportation and high-volume parcel route delivery.',
  },
  {
    id: 'kroger-ecommerce',
    role: 'Ecommerce Clerk',
    organization: 'Kroger',
    period: 'April 2020 – May 2020',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Retail & Fulfillment',
    summary: 'Accurate order picking, inventory merchandising, and customer service.',
  },
  {
    id: 'what-chefs-want',
    role: 'Delivery Driver',
    organization: 'What Chefs Want',
    period: 'August 2018 – September 2018',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Commercial Driving',
    summary:
      'Box truck route food delivery, commercial loading/unloading, and materials handling.',
  },
  {
    id: 'american-red-cross',
    role: 'Distribution Technician',
    organization: 'American Red Cross',
    period: 'September 2014 – April 2015',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Distribution & Lab',
    summary:
      'Distribution center operations, laboratory handling support, quality control, and time-critical dispatch.',
  },
  {
    id: 'ups-handler',
    role: 'UPS Package Handler',
    organization: 'UPS',
    period: 'February 2013 – September 2014',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Distribution & Logistics',
    summary: 'High-pace sorting, loading & unloading, and materials handling.',
  },
  {
    id: 'ross-sales',
    role: 'Sales Associate',
    organization: 'Ross',
    period: 'February 2013 – June 2013',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Retail & Sales',
    summary: 'Customer service, merchandising, pricing, upselling, and point-of-sale support.',
  },
  {
    id: 'mcdonalds-crew',
    role: 'Crew Member',
    organization: "McDonald's",
    period: 'June 2011 – July 2013',
    location: 'Nashville, TN',
    track: 'work',
    categoryLabel: 'Hospitality & Service',
    summary:
      'Restaurant experience, front-counter customer communication, teamwork, and fast-paced order accuracy.',
  },
  {
    id: 'model-collabs',
    role: 'Editorial Model & Brand Collaborator',
    organization: 'Independent Lookbooks & Visual Campaigns',
    period: 'Ongoing',
    location: 'Nashville, TN',
    track: 'creative',
    categoryLabel: 'Visual Campaigns & Partnerships',
    summary:
      'Featured talent for downtown Nashville editorial photography, streetwear capsules, radio placements, sponsorships, and live appearances.',
  },
];

const CAREER_SKILL_GROUPS: { group: string; skills: string[] }[] = [
  {
    group: 'Music, Media & Creative Direction',
    skills: [
      'Independent Music Production',
      'Songwriting & Live Performance',
      'Creative Direction',
      'YouTube & Video Production',
      'Livestream Hosting',
      'Editorial Modeling',
    ],
  },
  {
    group: 'Brand, Partnerships & Press',
    skills: [
      'Brand Partnerships & Licensing',
      'Radio Ad Slot Placements',
      'Streetwear & Capsule Merchandising',
      'Community Building',
      'Live Event Appearances',
      'Visual Storytelling',
    ],
  },
  {
    group: 'Driving, Logistics & Operations',
    skills: [
      'Commercial & Box Truck Delivery',
      'Distribution Center Operations',
      'Materials Handling',
      'Order Picking & Quality Control',
      'Healthcare Facility Support',
      'Time Management',
    ],
  },
  {
    group: 'Retail, Sales & Customer Service',
    skills: [
      'Customer Service & Communication',
      'Sales & Upselling',
      'Merchandising & Pricing',
      'Negotiation',
      'Team Leadership',
      'Operations Troubleshooting',
    ],
  },
];

interface ArtistBioZineProps {
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onOpenTip?: () => void;
  /** Site & music analytics, shown under the socials cards and above the X feed. */
  analyticsSlot?: React.ReactNode;
}

interface BioPhotoItem {
  id: string;
  src: string;
  alt: string;
  caption: string;
  objectPos: string;
}

const BIO_PHOTOS: BioPhotoItem[] = [
  {
    id: 'broadway-portrait',
    src: '/assets/aistudio/CaptureOne1272_6faa460f.jpeg',
    alt: 'Michael Morris aka Mrbiggs717o on Broadway in Nashville',
    caption: 'Broadway Night Portrait · Nashville, TN',
    objectPos: 'object-[50%_18%]',
  },
  {
    id: 'roberts-broadway',
    src: '/assets/aistudio/Untitled-7_859a93b1.jpeg',
    alt: 'Mrbiggs717o in front of Robert’s Western World on Broadway, Nashville',
    caption: 'Downtown Broadway · Music City',
    objectPos: 'object-[46%_22%]',
  },
  {
    id: 'stage-walk',
    src: '/assets/aistudio/Untitled-8_3384b2df.jpeg',
    alt: 'Mrbiggs717o walking past The Stage on Broadway in Nashville',
    caption: 'Late Night Walk · The Stage on Broadway',
    objectPos: 'object-[36%_24%]',
  },
  {
    id: 'after-hours-shades',
    src: '/assets/aistudio/IMG_3311_658d3675.jpeg',
    alt: 'Mrbiggs717o close-up portrait in sunglasses and patterned headband under studio lights',
    caption: 'After Hours · Shades & Lights',
    objectPos: 'object-[50%_28%]',
  },
];

type CandyTone = 'orange' | 'teal' | 'gold' | 'cobalt' | 'copper' | 'lime';

interface ChromeCandyKeyProps {
  label: string;
  tone: CandyTone;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  compact?: boolean;
  isActive?: boolean;
  className?: string;
}

/**
 * Chunky 3D mechanical keycap inspired by IMG_3661.jpeg:
 * - Sculpted square-profile transparent liquid-chrome outer shell with angled bevel walls
 * - Translucent site-colored candy interior + clearly visible internal cross-stem & switch ring
 * - Crisp mechanical keycap legend centered over the concave inner top dish
 */
function ChromeCandyKey({
  label,
  tone,
  icon,
  trailingIcon,
  onClick,
  href,
  compact = false,
  isActive = false,
  className = '',
}: ChromeCandyKeyProps) {
  const sizeClass = compact
    ? 'h-[62px] sm:h-[68px] px-3 sm:px-3.5 text-[13px] sm:text-[13px]'
    : 'h-[66px] sm:h-[72px] px-3.5 sm:px-4 text-[13px] sm:text-[13px]';

  const baseClass = `chrome-candy-key candy-${tone} ${sizeClass} font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer select-none ${className}`;

  const innerContent = (
    <>
      {/* Translucent glowing hard-candy core */}
      <span className="chrome-candy-core" aria-hidden="true" />

      {/* Visible 3D molded internal keycap walls, concave dish & cross-stem switch housing */}
      <svg
        viewBox="0 0 120 80"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-[2]"
      >
        {/* 4 Diagonal beveled translucent keycap corner walls */}
        <g stroke="rgba(255,255,255,0.42)" strokeWidth="1.2">
          <line x1="6" y1="6" x2="21" y2="15" />
          <line x1="114" y1="6" x2="99" y2="15" />
          <line x1="6" y1="74" x2="21" y2="63" />
          <line x1="114" y1="74" x2="99" y2="63" />
        </g>

        {/* Internal 3D mechanical cross-stem ribs (+ shape) refracted inside candy core */}
        <path
          d="M 54 11 L 66 11 L 64 33 L 98 35 L 98 45 L 64 47 L 66 67 L 54 67 L 56 47 L 22 45 L 22 35 L 56 33 Z"
          fill="rgba(5, 10, 22, 0.34)"
          stroke="rgba(255, 255, 255, 0.32)"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />

        {/* Center circular mechanical switch post + cross socket */}
        <circle
          cx="60"
          cy="40"
          r="13.5"
          fill="rgba(8, 12, 24, 0.32)"
          stroke="rgba(255, 255, 255, 0.48)"
          strokeWidth="1.5"
        />
        <circle
          cx="60"
          cy="40"
          r="7.5"
          fill="none"
          stroke="rgba(0, 0, 0, 0.42)"
          strokeWidth="1.4"
        />

        {/* Sculpted inner rounded-square keycap top dish bezel */}
        <rect
          x="16"
          y="12"
          width="88"
          height="54"
          rx="14"
          fill="rgba(255, 255, 255, 0.06)"
          stroke="rgba(255, 255, 255, 0.62)"
          strokeWidth="1.6"
        />
        {/* Crisp top-left chrome specular corner glint */}
        <path
          d="M 10 22 Q 10 10 24 10"
          fill="none"
          stroke="rgba(255, 255, 255, 0.88)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>

      {/* High-Contrast Mechanical Keycap Legend */}
      <span
        className="relative z-10 inline-flex items-center justify-center gap-1.5 text-white drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.92)]"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        {icon && <span className="shrink-0 opacity-95">{icon}</span>}
        <span>{label}</span>
        {trailingIcon && <span className="shrink-0 opacity-90">{trailingIcon}</span>}
      </span>
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={() => playIpodSound('click')}
        className={baseClass}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <button
      type="button"
      data-pressed={isActive ? 'true' : undefined}
      onClick={() => {
        playIpodSound('click');
        onClick?.();
      }}
      className={baseClass}
    >
      {innerContent}
    </button>
  );
}

function ChromeWordmarkSvg() {
  return (
    <svg
      viewBox="0 0 184 42"
      aria-label="MRBIGGS"
      className="w-[132px] sm:w-[154px] h-auto select-none block"
    >
      <defs>
        <linearGradient id="mrbiggs-chrome-fill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="32%" stopColor="#D7E2F0" />
          <stop offset="52%" stopColor="#6D7A8E" />
          <stop offset="72%" stopColor="#F5F9FF" />
          <stop offset="100%" stopColor="#B8C7DC" />
        </linearGradient>
        <linearGradient id="mrbiggs-gold-extrude" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFE89E" />
          <stop offset="55%" stopColor="#E5C158" />
          <stop offset="100%" stopColor="#C86A36" />
        </linearGradient>
      </defs>
      {/* 3 subtle metallic sparkle stars perched above the letters */}
      <g fill="#FFFDF4" stroke="#18202C" strokeWidth="1.2" strokeLinejoin="round">
        <path d="M 88 5 L 90 9 L 94 9.5 L 91 12.2 L 91.8 16.2 L 88 14.2 L 84.2 16.2 L 85 12.2 L 82 9.5 L 86 9 Z" />
        <path d="M 101 2.5 L 102.6 5.8 L 106 6.2 L 103.4 8.5 L 104.1 11.8 L 101 10.1 L 97.9 11.8 L 98.6 8.5 L 96 6.2 L 99.4 5.8 Z" />
        <path d="M 113 6 L 114.5 9 L 117.8 9.4 L 115.4 11.6 L 116 14.8 L 113 13.2 L 110 14.8 L 110.6 11.6 L 108.2 9.4 L 111.5 9 Z" />
      </g>
      {/* Warm gold site-accent extrusion */}
      <text
        x="4.5"
        y="35"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="900"
        fontSize="24"
        letterSpacing="0.8"
        fill="url(#mrbiggs-gold-extrude)"
        stroke="#0A0E14"
        strokeWidth="3.8"
        paintOrder="stroke fill"
      >
        MRBIGGS
      </text>
      {/* Liquid chrome front face */}
      <text
        x="2.5"
        y="33"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="900"
        fontSize="24"
        letterSpacing="0.8"
        fill="url(#mrbiggs-chrome-fill)"
        stroke="#0E141E"
        strokeWidth="1.25"
        paintOrder="stroke fill"
      >
        MRBIGGS
      </text>
    </svg>
  );
}

/**
 * Subtle decorative liquid-chrome glass wave & droplet highlights framing the corners,
 * inspired by transparent liquid mercury glass without obstructing portrait visibility.
 */
function LiquidChromeAccentSvg() {
  return (
    <svg
      viewBox="0 0 800 520"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-10 opacity-75"
    >
      <defs>
        <linearGradient id="chrome-drip-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="35%" stopColor="#BFD9FF" stopOpacity="0.4" />
          <stop offset="70%" stopColor="#FFE1B8" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.72" />
        </linearGradient>
        <linearGradient id="chrome-sheen-band" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="48%" stopColor="#E6F2FF" stopOpacity="0.22" />
          <stop offset="56%" stopColor="#FFFFFF" stopOpacity="0.46" />
          <stop offset="68%" stopColor="#FFE6C2" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Sweeping diagonal transparent-chrome liquid wave across the background glass */}
      <path
        d="M -20 385 C 165 340, 290 250, 445 215 C 585 182, 705 130, 825 65 L 825 110 C 700 175, 580 228, 440 262 C 295 298, 175 385, -20 430 Z"
        fill="url(#chrome-sheen-band)"
      />

      {/* Top-right liquid chrome droplet clinging to the chrome bevel */}
      <path
        d="M 650 0 C 668 18, 675 34, 675 56 C 675 74, 667 86, 676 98 C 685 109, 696 96, 692 80 C 688 62, 687 30, 704 0 Z"
        fill="url(#chrome-drip-grad)"
        opacity="0.52"
      />

      {/* Lower-left liquid chrome droplet */}
      <path
        d="M 68 378 C 82 396, 86 416, 86 436 C 86 452, 74 468, 86 476 C 98 483, 106 465, 100 446 C 95 426, 98 402, 114 384 Z"
        fill="url(#chrome-drip-grad)"
        opacity="0.42"
      />
    </svg>
  );
}

interface FloatingRole {
  id: string;
  label: string;
  note: string;
  posClass: string;
}

const FLOATING_ROLES: FloatingRole[] = [
  {
    id: 'artist',
    label: 'Artist',
    note: 'Independent Rap & Pop catalog since 2014 · Founder of The W Club Biggs LLC',
    posClass: 'left-[16%] sm:left-[24%] top-[24%] sm:top-[22%]',
  },
  {
    id: 'creator',
    label: 'Creator',
    note: 'Original digital series, music visuals & cultural imprint campaigns',
    posClass: 'left-[5%] sm:left-[13%] top-[38%] sm:top-[37%]',
  },
  {
    id: 'youtuber',
    label: 'YouTuber',
    note: 'Studio vlogs, music videos, IRL sessions & behind-the-scenes drops',
    posClass: 'left-[7%] sm:left-[15%] top-[69%] sm:top-[68%]',
  },
  {
    id: 'model',
    label: 'Model',
    note: 'Editorial lookbooks, streetwear capsules & visual brand shoots',
    posClass: 'right-[6%] sm:right-[15%] top-[28%] sm:top-[27%]',
  },
  {
    id: 'streamer',
    label: 'Streamer',
    note: 'Live sessions, fan hangouts, music breakdowns & IRL stream moments',
    posClass: 'right-[6%] sm:right-[14%] top-[67%] sm:top-[66%]',
  },
];

export function ArtistBioZine({ onNavigateModal, onOpenTip, analyticsSlot }: ArtistBioZineProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [isSlideshowPlaying, setIsSlideshowPlaying] = useState<boolean>(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [copiedLinkedIn, setCopiedLinkedIn] = useState<boolean>(false);
  const [careerFilter, setCareerFilter] = useState<CareerTrackFilter>('all');
  const [socialMetrics, setSocialMetrics] = useState<BioSocialMetrics>({
    youtubeSubs: null,
    youtubeViews: null,
    twitchSubs: null,
    twitchLive: false,
    twitterFollowers: null,
    tiktokFollowers: '4.5K',
    instagramFollowers: '1,009',
  });
  const aboutSectionRef = useRef<HTMLDivElement | null>(null);
  const linkedInSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/social-stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setSocialMetrics({
          youtubeSubs: data?.youtube?.subscribers || null,
          youtubeViews: data?.youtube?.views || null,
          twitchSubs: data?.twitch?.followers || null,
          twitchLive: Boolean(data?.twitch?.isLive),
          twitterFollowers: data?.twitter?.followers || null,
          tiktokFollowers: data?.tiktok?.followers || '4.5K',
          instagramFollowers: data?.instagram?.followers || '1,009',
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isSlideshowPlaying || lightboxIndex !== null) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const slideTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setActivePhotoIndex((prev) => (prev + 1) % BIO_PHOTOS.length);
    }, 3800);
    return () => window.clearInterval(slideTimer);
  }, [isSlideshowPlaying, lightboxIndex]);

  const goToPrevPhoto = () => {
    playIpodSound('click');
    setActivePhotoIndex((prev) => (prev - 1 + BIO_PHOTOS.length) % BIO_PHOTOS.length);
  };

  const goToNextPhoto = () => {
    playIpodSound('click');
    setActivePhotoIndex((prev) => (prev + 1) % BIO_PHOTOS.length);
  };

  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const activePhoto = BIO_PHOTOS[activePhotoIndex] || BIO_PHOTOS[0];
  const lightboxPhoto = lightboxIndex !== null ? BIO_PHOTOS[lightboxIndex] ?? null : null;
  const activeRole = FLOATING_ROLES.find((r) => r.id === selectedRoleId) || null;

  const horizontalNavKeys: Array<{
    label: string;
    tone: CandyTone;
    action: () => void;
  }> = [
    {
      label: 'Music',
      tone: 'orange',
      action: () => onNavigateModal('music'),
    },
    {
      label: 'Visuals',
      tone: 'teal',
      action: () => onNavigateModal('Lookbook'),
    },
    {
      label: 'Book Me',
      tone: 'gold',
      action: () => onNavigateModal('tour'),
    },
    {
      label: 'LinkedIn',
      tone: 'cobalt',
      action: () => {
        linkedInSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    },
    {
      label: 'Contact',
      tone: 'copper',
      action: () => onNavigateModal('Get in touch'),
    },
  ];

  const bioFacts = [
    { label: 'Founder', value: 'The W Club Biggs LLC' },
    { label: 'From', value: 'Nashville, TN' },
    { label: 'Age', value: '31 Years Old' },
    { label: 'Creating Since', value: '2014' },
  ];

  const platformStatTiles = [
    {
      label: 'TikTok',
      value: `${socialMetrics.tiktokFollowers || '4.5K'} Followers`,
      sub: '@thewclubbiggs',
      href: 'https://www.tiktok.com/@thewclubbiggs',
      accentClass: 'from-[#35C8C2]/20 to-black/45 border-[#35C8C2]/45',
      labelClass: 'text-[#35C8C2]',
    },
    {
      label: 'YouTube',
      value:
        socialMetrics.youtubeViews || socialMetrics.youtubeSubs
          ? `${socialMetrics.youtubeViews || '—'} Views · ${socialMetrics.youtubeSubs || '—'} Subs`
          : 'Views & Subs Live',
      sub: '@thewclubbiggs',
      href: 'https://www.youtube.com/@thewclubbiggs',
      accentClass: 'from-red-500/20 to-black/45 border-red-400/45',
      labelClass: 'text-red-300',
    },
    {
      label: socialMetrics.twitchLive ? 'Twitch · LIVE' : 'Twitch Subs',
      value: socialMetrics.twitchSubs ? `${socialMetrics.twitchSubs} Subs` : 'twitch.tv/biggs717o',
      sub: 'biggs717o',
      href: 'https://www.twitch.tv/biggs717o',
      accentClass: 'from-purple-500/20 to-black/45 border-purple-400/45',
      labelClass: 'text-purple-300',
    },
    {
      label: 'Instagram',
      value: `${socialMetrics.instagramFollowers || '1,009'} Followers`,
      sub: '@biggs717og',
      href: 'https://www.instagram.com/biggs717og/',
      accentClass: 'from-pink-500/20 to-black/45 border-pink-400/45',
      labelClass: 'text-pink-300',
    },
    {
      label: 'Twitter (X)',
      value: socialMetrics.twitterFollowers
        ? `${socialMetrics.twitterFollowers} Followers`
        : '@biggs717o',
      sub: '@biggs717o',
      href: 'https://x.com/biggs717o',
      accentClass: 'from-sky-400/18 to-black/45 border-white/30',
      labelClass: 'text-slate-200',
    },
  ];

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* ==================================================================== */}
      {/* LIQUID CHROME HERO STAGE + HORIZONTAL TRANSPARENT CANDY KEYCAPS      */}
      {/* ==================================================================== */}
      <div className="chrome-liquid-shell">
        <div className="chrome-liquid-inner overflow-hidden select-none text-[#F4F7FC]">
          <LiquidChromeAccentSvg />

          {/* Top Bar: Chrome Wordmark + Live Clock | Horizontal Chrome-Candy Keycap Deck */}
          <div className="relative z-20 flex flex-col gap-3 px-3.5 pt-3.5 pb-2 sm:px-5 sm:pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ChromeWordmarkSvg />
              <div className="text-[12px] sm:text-[13px] leading-[1.35] font-mono text-slate-200/80 text-right tabular-nums">
                <div>{formattedDate}</div>
                <div className="text-[#F7DF94] font-semibold">{formattedTime}</div>
              </div>
            </div>

            {/* HORIZONTAL MECHANICAL CHROME-CANDY KEYCAP ROW */}
            <nav
              aria-label="Artist bio quick links"
              className="chrome-keybed-tray w-full rounded-2xl px-2.5 pt-2.5 pb-3.5"
            >
              <div className="flex items-center justify-start gap-2 overflow-x-auto no-scrollbar pb-1.5">
                {horizontalNavKeys.map((item) => (
                  <ChromeCandyKey
                    key={item.label}
                    label={item.label}
                    tone={item.tone}
                    compact
                    className="min-w-[86px] sm:flex-1"
                    onClick={item.action}
                  />
                ))}
              </div>
            </nav>
          </div>

          {/* Interactive Full-Color Portrait Stage inside the Liquid Chrome Frame */}
          <div className="relative w-full min-h-[370px] sm:min-h-[415px] mt-1">
            {/* Centerpiece Full-Color Portrait Slideshow (NO B&W) */}
            <div className="absolute inset-x-0 bottom-0 top-1 flex items-end justify-center z-10 px-4">
              <div className="group relative w-[58%] sm:w-[42%] max-w-[305px] h-[94%] rounded-t-[20px] p-[3px] bg-gradient-to-b from-white/85 via-slate-300/45 to-white/25 shadow-[0_-10px_36px_rgba(0,0,0,0.55),0_0_24px_rgba(229,193,88,0.18)]">
                <div className="relative w-full h-full rounded-t-[17px] overflow-hidden bg-neutral-950">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setLightboxIndex(activePhotoIndex);
                    }}
                    aria-label={`View full size: ${activePhoto.caption}`}
                    className="block w-full h-full cursor-zoom-in border-0 p-0 bg-transparent"
                  >
                    <img
                      key={activePhoto.id}
                      src={activePhoto.src}
                      alt={activePhoto.alt}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover ${activePhoto.objectPos} animate-fadeIn`}
                    />
                  </button>
                  {/* Subtle top specular glass glint on portrait edge */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white/20 to-transparent" />
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setLightboxIndex(activePhotoIndex);
                    }}
                    aria-label={`Expand ${activePhoto.caption}`}
                    className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 border border-white/35 text-white flex items-center justify-center cursor-pointer transition-opacity sm:opacity-80 sm:group-hover:opacity-100"
                  >
                    <Expand className="w-3.5 h-3.5" />
                  </button>

                  {/* Chrome Slideshow Controls Overlay (Bottom Bar) */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2.5 pt-5 pb-2 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={goToPrevPhoto}
                      aria-label="Previous photo"
                      className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/30 border border-white/35 text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setIsSlideshowPlaying((prev) => !prev);
                        }}
                        aria-label={isSlideshowPlaying ? 'Pause slideshow' : 'Play slideshow'}
                        title={isSlideshowPlaying ? 'Pause slideshow' : 'Play slideshow'}
                        className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/30 border border-white/30 text-[#F7DF94] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      >
                        {isSlideshowPlaying ? (
                          <Pause className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3 fill-current ml-0.5" />
                        )}
                      </button>

                      <div className="flex items-center gap-1" role="tablist" aria-label="Slideshow photos">
                        {BIO_PHOTOS.map((slide, idx) => (
                          <button
                            key={slide.id}
                            type="button"
                            role="tab"
                            aria-selected={idx === activePhotoIndex}
                            aria-label={`Show photo ${idx + 1} of ${BIO_PHOTOS.length}`}
                            onClick={() => {
                              playIpodSound('click');
                              setActivePhotoIndex(idx);
                            }}
                            className={`h-1.5 rounded-full transition-all cursor-pointer border-0 p-0 ${
                              idx === activePhotoIndex
                                ? 'w-4 bg-[#F7DF94]'
                                : 'w-1.5 bg-white/45 hover:bg-white/75'
                            }`}
                          />
                        ))}
                      </div>

                      <span className="text-[12px] font-mono text-white/85 tabular-nums ml-0.5">
                        {activePhotoIndex + 1}/{BIO_PHOTOS.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={goToNextPhoto}
                      aria-label="Next photo"
                      className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/30 border border-white/35 text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Left Handwritten Callout: "HI! I'M A..." */}
            <div
              className="pointer-events-none absolute left-2.5 sm:left-6 top-[49%] sm:top-[48%] z-20 -rotate-[3deg]"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              <span className="text-[22px] sm:text-[34px] font-semibold tracking-tight text-white leading-none px-2 py-0.5 rounded-lg bg-[#0D1118]/75 border border-white/25 shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
                HI! I&apos;M A...
              </span>
            </div>

            {/* Right Handwritten Callout: "LIVING AND WORKING IN NASHVILLE" */}
            <div
              className="pointer-events-none absolute right-2 sm:right-5 top-[44%] sm:top-[44%] z-20 text-center -rotate-[1.5deg]"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              <div className="text-[18px] sm:text-[26px] font-semibold tracking-tight text-white leading-[1.02] px-2.5 py-1 rounded-lg bg-[#0D1118]/75 border border-white/25 shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
                <div>LIVING AND WORKING</div>
                <div className="text-[#F7DF94]">IN NASHVILLE</div>
              </div>
            </div>

            {/* 5 Orbiting Interactive Role Markers */}
            {FLOATING_ROLES.map((role) => {
              const isSelected = selectedRoleId === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    playIpodSound('click');
                    setSelectedRoleId((prev) => (prev === role.id ? null : role.id));
                  }}
                  className={`absolute z-20 flex flex-col items-center cursor-pointer bg-transparent border-0 p-1 transition-transform duration-150 hover:scale-110 ${role.posClass}`}
                >
                  <span
                    className={`text-[13px] sm:text-[13px] font-semibold leading-tight tracking-tight px-2 py-0.5 rounded-md border transition-colors ${
                      isSelected
                        ? 'bg-[#E5C158] text-[#141008] border-[#FFF3C4] shadow-[0_0_16px_rgba(229,193,88,0.65)]'
                        : 'bg-[#10151F]/80 text-slate-100 border-white/30 hover:border-white/65'
                    }`}
                  >
                    {role.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`text-[12px] sm:text-[13px] leading-none mt-0.5 transition-transform ${
                      isSelected ? 'text-[#FFE28A] scale-125' : 'text-slate-200'
                    }`}
                  >
                    ★
                  </span>
                </button>
              );
            })}

            {/* Interactive Role Detail Ribbon */}
            {activeRole && (
              <div className="absolute left-3 bottom-3 right-3 z-30 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#0C1018]/92 border border-white/35 text-xs text-slate-100 shadow-[0_12px_28px_rgba(0,0,0,0.65)] animate-fadeIn">
                <span className="truncate">
                  <strong className="uppercase tracking-wider text-[12px] text-[#F7DF94] mr-1.5">
                    ★ {activeRole.label}:
                  </strong>
                  {activeRole.note}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedRoleId(null)}
                  className="text-[13px] font-semibold text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* FULL-COLOR 4-PHOTO SLIDESHOW STRIP (CHROME FRAMES)                   */}
      {/* ==================================================================== */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[13px] text-slate-300/85">
          <span className="font-mono tracking-wider text-[#F7DF94]">
            Photo Slideshow · Full Color ({BIO_PHOTOS.length})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playIpodSound('click');
                setIsSlideshowPlaying((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-mono text-slate-200 hover:text-[#F7DF94] cursor-pointer bg-transparent border-0 p-0 transition-colors"
            >
              {isSlideshowPlaying ? (
                <>
                  <Pause className="w-3 h-3" />
                  <span>Auto-Slide On</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  <span>Paused</span>
                </>
              )}
            </button>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">Tap any photo to jump or zoom</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {BIO_PHOTOS.map((photo, index) => {
            const isActive = index === activePhotoIndex;
            return (
              <div
                key={photo.id}
                className={`group relative rounded-2xl p-[2px] transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-br from-white via-[#F7DF94] to-[#EE6B20] shadow-[0_10px_28px_rgba(229,193,88,0.34)]'
                    : 'bg-gradient-to-br from-white/45 via-slate-400/25 to-white/15 hover:from-white/75 hover:to-slate-200/45'
                }`}
              >
                <div className="relative rounded-[14px] overflow-hidden bg-neutral-950">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setActivePhotoIndex(index);
                    }}
                    className="block w-full aspect-[3/4] overflow-hidden cursor-pointer bg-neutral-950 border-0 p-0 text-left"
                  >
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover ${photo.objectPos} transition-transform duration-300 group-hover:scale-105`}
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-2.5 py-2">
                      <div className="text-[12px] sm:text-[13px] font-medium text-white truncate">
                        {photo.caption}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playIpodSound('click');
                      setLightboxIndex(index);
                    }}
                    aria-label={`Zoom ${photo.caption}`}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 hover:bg-black/90 text-white flex items-center justify-center cursor-pointer border border-white/35 transition-colors"
                  >
                    <Expand className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* LIQUID CHROME BIO DOSSIER + HORIZONTAL CANDY-CHROME ACTION KEYS      */}
      {/* ==================================================================== */}
      <div ref={aboutSectionRef} className="chrome-glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="text-sm text-slate-200 leading-relaxed space-y-2.5">
          <p>
            <strong className="text-white">Michael Morris</strong>, known as{' '}
            <strong className="text-white">Mrbiggs717o</strong>, is a{' '}
            <strong className="text-white">31-year-old</strong> independent artist, content creator,
            YouTuber, livestreamer, and model from{' '}
            <strong className="text-white">Nashville, TN</strong>.
          </p>
          <p>
            As the founder of <strong className="text-white">The W Club Biggs LLC</strong> (
            <span className="text-[#F7DF94] font-medium">thewclubbiggsllc</span>), he has been
            creating since <strong className="text-white">2014</strong> — building an independent
            music catalog, original YouTube content, live streams, and visual modeling work on his
            own terms.
          </p>
        </div>

        {/* Core Bio Facts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {bioFacts.map((fact) => (
            <div
              key={fact.label}
              className="rounded-xl border border-white/20 bg-gradient-to-b from-white/[0.09] to-black/35 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
            >
              <div className="text-[12px] tracking-wider font-mono text-slate-300/70">
                {fact.label}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-white mt-0.5 leading-snug tabular-nums">
                {fact.value}
              </div>
            </div>
          ))}
        </div>

        {/* Compact Live Platform Stats Row (TikTok · YouTube · Twitch · Instagram · Twitter) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {platformStatTiles.map((stat) => (
            <a
              key={stat.label}
              href={stat.href}
              target="_blank"
              rel="noreferrer"
              onClick={() => playIpodSound('click')}
              className={`group rounded-xl border bg-gradient-to-b px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.24)] transition-transform hover:-translate-y-0.5 ${stat.accentClass}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[12px] tracking-wider font-mono font-bold ${stat.labelClass}`}>
                  {stat.label}
                </span>
                <ArrowUpRight className="w-3 h-3 text-white/55 group-hover:text-white transition-colors shrink-0" />
              </div>
              <div className="text-xs sm:text-[13px] font-bold text-white mt-1 leading-snug tabular-nums">
                {stat.value}
              </div>
              <div className="text-[12px] font-mono text-slate-400 mt-0.5 truncate">
                {stat.sub}
              </div>
            </a>
          ))}
        </div>

        {/* Tip Me Support Bar — Right Under Social Cards */}
        {onOpenTip && (
          <div className="rounded-2xl border border-[#F7DF94]/35 bg-gradient-to-r from-[#2A1F0B]/90 via-[#17130E]/95 to-[#121622]/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_10px_28px_rgba(0,0,0,0.4)]">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">
                Support Michael Morris · Tip Me Directly
              </div>
              <p className="text-xs text-slate-300/85 mt-0.5 leading-snug">
                Show love for independent Nashville music, live streams, and new studio drops.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playIpodSound('select');
                onOpenTip();
              }}
              className="h-10 px-5 rounded-full bg-gradient-to-b from-[#F7DF94] to-[#C89B2D] hover:from-[#FCE9AB] hover:to-[#D9AA38] text-[#1A1308] border border-[#FFF2BE]/75 shadow-[0_4px_16px_rgba(212,175,55,0.35)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-transform active:scale-95"
            >
              <DollarSign className="w-3.5 h-3.5 shrink-0" strokeWidth={2.7} />
              <span>Tip Me</span>
            </button>
          </div>
        )}

        {/* Site & Music Analytics — under the socials cards, above the X feed */}
        {analyticsSlot && (
          <section
            aria-label="Site and music analytics"
            className="rounded-3xl bg-[#111216] text-white p-3.5 sm:p-5 border border-white/10 shadow-lg"
          >
            {analyticsSlot}
          </section>
        )}

        {/* Live X (Twitter) feed — right before the resume / creative credits */}
        <TwitterFeedEmbed handle="biggs717o" />

        {/* ==================================================================== */}
        {/* OFFICIAL LINKEDIN & CREATIVE CREDITS (NO PERSONAL RESUME INFO)       */}
        {/* ==================================================================== */}
        <section
          ref={linkedInSectionRef}
          className="rounded-2xl border border-[#0A66C2]/50 bg-gradient-to-br from-[#0B1728] via-[#0E131D] to-[#11151E] overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
        >
          {/* LinkedIn Accent Cover Strip */}
          <div
            className="h-14 sm:h-16 relative px-4 sm:px-5 flex items-center justify-between"
            style={{
              background:
                'linear-gradient(125deg, #0A66C2 0%, #0E4F96 55%, #16315B 100%)',
            }}
          >
            <div className="inline-flex items-center gap-2 text-white">
              <span className="w-6 h-6 rounded-md bg-white text-[#0A66C2] font-black text-xs flex items-center justify-center tracking-tighter">
                in
              </span>
              <span className="text-xs font-mono font-bold tracking-wide text-white/95">
                LinkedIn Profile &amp; Creative Credits
              </span>
            </div>
            <span className="text-[13px] font-mono text-sky-100/90 hidden sm:inline">
              linkedin.com/in/thewclubbiggs
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-5">
            {/* Creative Identity Header Row */}
            <div className="-mt-10 sm:-mt-11 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex items-end gap-3.5 min-w-0">
                <img
                  src={BIO_PHOTOS[0].src}
                  alt="Michael Morris LinkedIn profile photo"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover object-[50%_18%] border-[3px] border-[#0E131D] ring-2 ring-[#0A66C2]/80 shadow-lg shrink-0"
                />
                <div className="min-w-0 pt-2">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h3
                      className="text-lg sm:text-xl font-bold text-white leading-tight truncate"
                      style={{ fontFamily: 'var(--font-heading)' }}
                    >
                      Michael Morris
                    </h3>
                    <span className="text-[13px] font-mono text-sky-300 font-semibold">
                      Mrbiggs717o
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-200/95 mt-0.5 leading-snug">
                    Founder &amp; Independent Artist at The W Club Biggs LLC · Creator, YouTuber,
                    Livestreamer &amp; Model
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[13px] text-slate-300/85">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-sky-400 shrink-0" />
                      Nashville, TN
                    </span>
                    <a
                      href="mailto:biggs717o@gmail.com"
                      className="inline-flex items-center gap-1 text-slate-200 hover:text-[#F7DF94] transition-colors"
                    >
                      <Mail className="w-3 h-3 text-[#F7DF94] shrink-0" />
                      <span>biggs717o@gmail.com</span>
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={LINKEDIN_PROFILE_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => playIpodSound('click')}
                  className="px-4 py-2 min-h-[38px] rounded-full bg-[#0A66C2] hover:bg-[#0958A8] text-white border border-sky-300/40 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                >
                  <span>View LinkedIn</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('click');
                    navigator.clipboard?.writeText(LINKEDIN_PROFILE_URL).catch(() => {});
                    setCopiedLinkedIn(true);
                    window.setTimeout(() => setCopiedLinkedIn(false), 2000);
                  }}
                  className="px-3 py-2 min-h-[38px] rounded-full bg-white/10 hover:bg-white/18 text-slate-100 border border-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {copiedLinkedIn ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-300" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Creative Profile Body */}
            <div className="rounded-xl border border-white/12 bg-black/35 p-4 sm:p-5 space-y-5">
              {/* Summary */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">About &amp; Creative Focus</h4>
                  <span className="text-[13px] font-mono text-sky-300">
                    The W Club Biggs LLC · Est. 2014
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
                  Nashville-based founder, independent recording artist, YouTuber, livestreamer, and
                  editorial model leading <strong className="text-white">The W Club Biggs LLC</strong>{' '}
                  — building an independent music catalog of 109+ original releases, original digital
                  series, radio placements, and brand campaigns.
                </p>
              </div>

              {/* Experience Section with Past Jobs + Creative Roles Filter */}
              <div className="space-y-3 pt-3 border-t border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h4 className="text-sm font-semibold text-white">
                      Experience &amp; Past Roles
                    </h4>
                    <p className="text-[13px] text-slate-400 mt-0.5 tabular-nums">
                      Creative career blended with Nashville work history (2011 – Present)
                    </p>
                  </div>

                  {/* Interactive Filter Segmented Control */}
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/[0.06] border border-white/10 self-start sm:self-auto">
                    {(
                      [
                        { id: 'all', label: `All (${CAREER_EXPERIENCE.length})` },
                        {
                          id: 'creative',
                          label: `Creative & Media (${CAREER_EXPERIENCE.filter((r) => r.track === 'creative').length})`,
                        },
                        {
                          id: 'work',
                          label: `Past Jobs (${CAREER_EXPERIENCE.filter((r) => r.track === 'work').length})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setCareerFilter(tab.id);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          careerFilter === tab.id
                            ? 'bg-[#0A66C2] text-white shadow-sm'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-white/10">
                  {CAREER_EXPERIENCE.filter(
                    (item) => careerFilter === 'all' || item.track === careerFilter
                  ).map((item) => (
                    <div key={item.id} className="py-3 first:pt-1 last:pb-0 space-y-1">
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4">
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-white leading-snug">
                            {item.role}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300 mt-0.5">
                            <span className="font-medium text-sky-300">{item.organization}</span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-slate-400">{item.location}</span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-slate-400">{item.categoryLabel}</span>
                          </div>
                        </div>
                        <div className="text-[13px] font-mono text-[#F7DF94] font-semibold tabular-nums shrink-0 sm:text-right">
                          {item.period}
                        </div>
                      </div>
                      <p className="text-xs text-slate-300/85 leading-relaxed">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Imprint Credential */}
              <div className="pt-3 border-t border-white/10 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F7DF94]">
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>Imprint &amp; Publishing</span>
                </div>
                <div className="text-xs text-slate-200 leading-relaxed">
                  <strong className="text-white">The W Club Biggs LLC</strong> — Managing Owner
                  (Est. 2014) · Nashville, TN · 109+ Original Releases across SoundCloud &amp; Apple
                  Music
                </div>
              </div>

              {/* Creative & Career Capabilities Matrix */}
              <div className="space-y-3 pt-3 border-t border-white/10">
                <h4 className="text-sm font-semibold text-white">Skills &amp; Capabilities</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {CAREER_SKILL_GROUPS.map((bucket) => (
                    <div
                      key={bucket.group}
                      className="rounded-xl border border-white/10 bg-white/[0.025] p-3 space-y-1.5"
                    >
                      <div className="text-xs font-semibold text-sky-300">{bucket.group}</div>
                      <p className="text-xs text-slate-200/90 leading-relaxed">
                        {bucket.skills.join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer CTA */}
              <div className="pt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10">
                <span className="text-xs text-slate-300/85">
                  Open to bookings, music features, modeling, radio ad slots &amp; sponsorships
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      onNavigateModal('tour');
                    }}
                    className="px-3.5 py-1.5 min-h-[36px] rounded-full bg-[#F7DF94] hover:bg-[#FCE9AB] text-[#141008] text-xs font-bold cursor-pointer transition-colors"
                  >
                    Book Me · Collabs
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      onNavigateModal('Get in touch');
                    }}
                    className="px-3.5 py-1.5 min-h-[36px] rounded-full bg-white/10 hover:bg-white/18 text-white border border-white/20 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Contact
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HORIZONTAL TRANSPARENT-CHROME CANDY ACTION KEYCAP ROW */}
        <div className="pt-3 border-t border-white/15">
          <div className="text-[13px] font-mono text-slate-300/80 mb-2.5">
            Direct Channels · Chrome Candy Keys
          </div>
          <div className="chrome-keybed-tray rounded-2xl px-2.5 pt-2.5 pb-4">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1.5">
              <ChromeCandyKey
                label="Photos"
                tone="copper"
                className="min-w-[92px] sm:flex-1"
                icon={<Aperture className="w-3.5 h-3.5" strokeWidth={2.4} />}
                onClick={() => onNavigateModal('Lookbook')}
              />
              <ChromeCandyKey
                label="Socials"
                tone="teal"
                className="min-w-[92px] sm:flex-1"
                icon={<Camera className="w-3.5 h-3.5" strokeWidth={2.4} />}
                onClick={() => onNavigateModal('media')}
              />
              <ChromeCandyKey
                label="Stream"
                tone="orange"
                className="min-w-[92px] sm:flex-1"
                icon={<Disc3 className="w-3.5 h-3.5" strokeWidth={2.4} />}
                onClick={() => onNavigateModal('music')}
              />
              <ChromeCandyKey
                label="LinkedIn"
                tone="cobalt"
                className="min-w-[100px] sm:flex-1"
                icon={<Briefcase className="w-3.5 h-3.5" strokeWidth={2.4} />}
                trailingIcon={<ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.4} />}
                href={LINKEDIN_PROFILE_URL}
              />
              <ChromeCandyKey
                label="Listen on Apple Music"
                tone="lime"
                className="min-w-[148px] sm:flex-1"
                icon={<Music className="w-3.5 h-3.5" strokeWidth={2.4} />}
                trailingIcon={<ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.4} />}
                href={AGENTMDG007_APPLE_MUSIC_URL}
              />
              <ChromeCandyKey
                label="YouTube"
                tone="gold"
                className="min-w-[98px] sm:flex-1"
                icon={<Play className="w-3.5 h-3.5 fill-current" strokeWidth={2.2} />}
                trailingIcon={<ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.4} />}
                href="https://www.youtube.com/@thewclubbiggs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Full-Color Photo Slideshow Lightbox Preview */}
      {lightboxPhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.caption}
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full max-h-[88vh] flex flex-col items-center"
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close photo preview"
              className="absolute -top-3 -right-3 z-20 w-10 h-10 rounded-full bg-white text-black flex items-center justify-center shadow-lg cursor-pointer hover:scale-105 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative flex items-center justify-center w-full">
              <button
                type="button"
                onClick={() => {
                  playIpodSound('click');
                  const nextIdx = (lightboxIndex - 1 + BIO_PHOTOS.length) % BIO_PHOTOS.length;
                  setLightboxIndex(nextIdx);
                  setActivePhotoIndex(nextIdx);
                }}
                aria-label="Previous photo"
                className="absolute left-2 sm:-left-12 z-20 w-10 h-10 rounded-full bg-black/75 hover:bg-white hover:text-black border border-white/40 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="chrome-liquid-shell p-1">
                <img
                  key={lightboxPhoto.id}
                  src={lightboxPhoto.src}
                  alt={lightboxPhoto.alt}
                  referrerPolicy="no-referrer"
                  className="max-h-[76vh] w-auto max-w-full rounded-[19px] object-contain animate-fadeIn"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  playIpodSound('click');
                  const nextIdx = (lightboxIndex + 1) % BIO_PHOTOS.length;
                  setLightboxIndex(nextIdx);
                  setActivePhotoIndex(nextIdx);
                }}
                aria-label="Next photo"
                className="absolute right-2 sm:-right-12 z-20 w-10 h-10 rounded-full bg-black/75 hover:bg-white hover:text-black border border-white/40 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2 text-xs text-slate-200 font-mono text-center tabular-nums">
              <span className="text-[#F7DF94]">
                {lightboxIndex + 1} / {BIO_PHOTOS.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{lightboxPhoto.caption}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
