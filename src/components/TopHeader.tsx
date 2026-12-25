/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Aperture,
  Building2,
  Crown,
  Disc3,
  Calendar,
  CalendarDays,
  ChevronDown,
  Gamepad2,
  Gift,
  Inbox,
  Lock,
  User,
  UserCheck,
  Mail,
  Map as MapIcon,
  Menu,
  MessageSquarePlus,
  Trophy,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { ModalType } from '../types';
import { DEFAULT_SOUNDCLOUD_CATALOG_COUNT } from '../data/featuredTrackStub';
import { ToyIconPlate, ToyTone } from './ToyIconPlate';
import { PWAInstallButton } from './PWAInstallButton';
import {
  getUnifiedBagCount,
  STOREFRONT_BAG_UPDATED_EVENT,
} from '../dressup/utils/storefrontBag';
import { LOCKER_UPDATED_EVENT } from '../utils/shopLater';

interface TopHeaderProps {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  heroScrollOpacity: number;
  totalCatalogTracks?: number;
  profileAvatarUrl?: string;
  profileDisplayName?: string;
  isOfficialMember?: boolean;
  isOwnerAdmin?: boolean;
  unreadBookingsCount?: number;
  onNavigate: (modal: Exclude<ModalType, null>) => void;
  onOpenBag?: () => void;
  onOpenIndex?: () => void;
  onOpenFeedback?: () => void;
  onOpenOwnerInbox?: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

export const TopHeader = React.memo(function TopHeader({
  mobileMenuOpen,
  setMobileMenuOpen,
  heroScrollOpacity,
  totalCatalogTracks,
  profileAvatarUrl,
  profileDisplayName,
  isOfficialMember = false,
  isOwnerAdmin = false,
  unreadBookingsCount = 0,
  onNavigate,
  onOpenBag,
  onOpenIndex,
  onOpenFeedback,
  onOpenOwnerInbox,
  onTriggerHaptic,
}: TopHeaderProps) {
  const totalCatalogCount = totalCatalogTracks || DEFAULT_SOUNDCLOUD_CATALOG_COUNT;
  const [bagCount, setBagCount] = useState<number>(() => getUnifiedBagCount());

  useEffect(() => {
    const syncBagCount = () => setBagCount(getUnifiedBagCount());
    syncBagCount();
    window.addEventListener(STOREFRONT_BAG_UPDATED_EVENT, syncBagCount);
    window.addEventListener(LOCKER_UPDATED_EVENT, syncBagCount);
    window.addEventListener('storage', syncBagCount);
    return () => {
      window.removeEventListener(STOREFRONT_BAG_UPDATED_EVENT, syncBagCount);
      window.removeEventListener(LOCKER_UPDATED_EVENT, syncBagCount);
      window.removeEventListener('storage', syncBagCount);
    };
  }, []);

  // Close dropdown on Escape key
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  const closeMenu = () => {
    setMobileMenuOpen(false);
    onTriggerHaptic(8);
  };

  const navGroups: {
    heading: string;
    items: {
      id: Exclude<ModalType, null>;
      label: string;
      meta?: string;
      plateTone: ToyTone;
      Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    }[];
  }[] = [
    {
      heading: 'Explore',
      items: [
        {
          id: 'music',
          label: 'Stream Music',
          meta: `${totalCatalogCount}+ songs`,
          plateTone: 'orange',
          Icon: Disc3,
        },
        {
          id: 'Lookbook',
          label: 'Photo & Visuals',
          plateTone: 'brown',
          Icon: Aperture,
        },
        {
          id: 'club',
          label: 'WClub Social',
          meta: 'Fits · Feed · VIP',
          plateTone: 'navy',
          Icon: Trophy,
        },
        {
          id: 'room',
          label: 'Biggs 3D House',
          meta: '2F Studio · 1F Shop',
          plateTone: 'teal',
          Icon: Building2,
        },
        {
          id: 'games',
          label: 'Games & Quests',
          plateTone: 'copper',
          Icon: Gamepad2,
        },
        {
          id: 'rewards',
          label: 'Loyalty Rewards',
          meta: 'Tiers · Perks',
          plateTone: 'copper',
          Icon: Gift,
        },
        {
          id: 'profile',
          label: isOfficialMember ? 'Profile · Member' : 'Profile',
          plateTone: 'teal',
          Icon: User,
        },
      ],
    },
    {
      heading: 'More',
      items: [
        {
          id: 'calendar',
          label: 'Live Calendar',
          meta: 'Dates & 3D Map',
          plateTone: 'teal',
          Icon: CalendarDays,
        },
        {
          id: 'tour',
          label: 'Book Me',
          meta: 'Ads · Sponsors · Collabs',
          plateTone: 'copper',
          Icon: Calendar,
        },
        {
          id: 'shop',
          label: 'Merch',
          meta: 'Pieces · Vinyls · Support',
          plateTone: 'sand',
          Icon: ShoppingBag,
        },
        {
          id: 'showroom',
          label: 'Merch Showroom',
          meta: 'Step in & shop',
          plateTone: 'orange',
          Icon: Store,
        },
        {
          id: 'bio',
          label: 'Artist Bio',
          plateTone: 'tan',
          Icon: UserCheck,
        },
      ],
    },
  ];

  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 z-30 w-full flex justify-between items-center gap-1.5 sm:gap-3 px-2 sm:px-6 pt-[max(0.45rem,env(safe-area-inset-top))] pb-2 sm:py-2 bg-[#0F0C0A]/94 md:bg-[#0F0C0A]/86 md:backdrop-blur-xs border-b border-white/10 text-[#FAF7F0] transition-opacity duration-200"
        style={{
          opacity: mobileMenuOpen ? 1 : heroScrollOpacity,
          transform: `translate3d(0, ${mobileMenuOpen ? 0 : (1 - heroScrollOpacity) * -100}%, 0)`,
          pointerEvents: !mobileMenuOpen && heroScrollOpacity < 0.15 ? 'none' : 'auto',
        }}
      >
        {/* Zone 1: Compact Brand Wordmark + Stacked Tagline */}
        <button
          type="button"
          title="Thewclubbiggs® — Official Site"
          className="flex items-center gap-1.5 sm:gap-2 cursor-pointer group min-w-0 flex-1 overflow-hidden bg-transparent border-0 py-0.5 px-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C158] rounded-full"
          onClick={() => onNavigate('bio')}
        >
          <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full overflow-hidden border border-[#E5C158]/55 shrink-0 group-hover:scale-105 transition-transform">
            <img
              src="/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg"
              alt="Thewclubbiggs Logo"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </span>
          <span className="flex flex-col min-w-0 overflow-hidden leading-none">
            <span
              className="text-[12px] min-[390px]:text-[13.5px] sm:text-[15.5px] tracking-tight text-white font-semibold leading-tight truncate"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Thewclubbiggs®
            </span>
            <span className="text-[11px] sm:text-[11px] font-mono uppercase tracking-[0.12em] text-[#F7DF94]/90 leading-none mt-0.5 truncate">
              Official Site
            </span>
          </span>
        </button>

        {/* Zone 2: Owner Inbox (when signed in as Owner), Map, Bag, Profile & Menu */}
        <div className="flex items-center gap-1 sm:gap-1.5 z-20 shrink-0">
          {isOwnerAdmin && onOpenOwnerInbox && (
            <button
              type="button"
              onClick={() => {
                onOpenOwnerInbox();
                onTriggerHaptic(8);
              }}
              aria-label={
                unreadBookingsCount > 0
                  ? `Owner Bookings Inbox (${unreadBookingsCount} unread)`
                  : 'Owner Bookings Inbox'
              }
              title="Owner Bookings Inbox"
              className="relative h-8 px-2 sm:px-2.5 rounded-full bg-gradient-to-b from-[#F7DF94] to-[#C89B2D] hover:from-[#FCE9AB] hover:to-[#D9AA38] text-[#141008] border border-[#FFF2BE]/75 text-[13px] font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 shadow-[0_4px_14px_rgba(212,175,55,0.35)]"
            >
              <Inbox className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
              <span className="hidden min-[460px]:inline">Inbox</span>
              {unreadBookingsCount > 0 && (
                <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#D92D20] text-white text-[11px] font-mono font-bold inline-flex items-center justify-center leading-none tabular-nums">
                  {unreadBookingsCount > 99 ? '99+' : unreadBookingsCount}
                </span>
              )}
            </button>
          )}

          <div className="hidden md:flex items-center">
            <PWAInstallButton variant="header" />
          </div>

          {onOpenIndex && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenIndex();
                onTriggerHaptic(8);
              }}
              aria-label="Open Site Map"
              title="Site Map"
              className="h-8 px-2 sm:px-2.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 text-white text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#F3E4CD] shrink-0" strokeWidth={2.3} />
              <span className="hidden min-[480px]:inline">Map</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (onOpenBag) {
                onOpenBag();
              } else {
                onNavigate('shop');
              }
              onTriggerHaptic(8);
            }}
            aria-label={bagCount > 0 ? `Open Bag (${bagCount} item${bagCount === 1 ? '' : 's'})` : 'Open Bag'}
            title={bagCount > 0 ? `Bag (${bagCount})` : 'Bag'}
            className="toy-btn toy-brown h-8 px-2 sm:px-2.5 rounded-full text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#F3E4CD] shrink-0" strokeWidth={2.4} />
            <span>Bag</span>
            {bagCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#34C786] text-[#063B24] border border-[#063B24]/25 text-[11px] font-mono font-extrabold inline-flex items-center justify-center leading-none tabular-nums shadow-xs">
                {bagCount > 99 ? '99+' : bagCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label={
              profileDisplayName
                ? `Open ${profileDisplayName} Profile`
                : 'Open Profile & Optional Membership'
            }
            title={
              profileDisplayName
                ? `Profile · ${profileDisplayName}`
                : 'Profile & optional Paid Member Sign Up'
            }
            className="toy-btn toy-navy h-8 w-8 p-0 sm:w-auto sm:pl-1 sm:pr-2.5 rounded-full text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
          >
            {profileAvatarUrl ? (
              <img
                src={profileAvatarUrl}
                alt={profileDisplayName || 'Profile'}
                decoding="async"
                className="w-5 h-5 rounded-full object-cover border border-white/40 shrink-0"
              />
            ) : (
              <span className="w-5 h-5 rounded-full bg-[#EE6B20] flex items-center justify-center shrink-0">
                {isOfficialMember ? (
                  <Crown className="w-3 h-3 text-white" strokeWidth={2.4} />
                ) : (
                  <User className="w-3 h-3 text-white" strokeWidth={2.4} />
                )}
              </span>
            )}
            <span className="hidden sm:inline max-w-[92px] truncate">
              {profileDisplayName ? profileDisplayName : 'Profile'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
              onTriggerHaptic(8);
            }}
            aria-haspopup="menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="universal-navigation-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            title="Menu"
            className="toy-btn toy-orange h-8 px-2 sm:px-2.5 rounded-full text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
          >
            <Menu className="w-3.5 h-3.5 text-white shrink-0" strokeWidth={2.5} />
            <span className="hidden min-[390px]:inline">Menu</span>
            <ChevronDown
              className={`w-3 h-3 text-white/90 shrink-0 transition-transform duration-150 ${
                mobileMenuOpen ? 'rotate-180' : 'rotate-0'
              }`}
              strokeWidth={2.6}
            />
          </button>
        </div>
      </header>

      {/* Lightweight Click-Away Scrim & Dropdown — mounted strictly when open to keep landing DOM/GPU clean */}
      {mobileMenuOpen && (
        <>
          <div
            onClick={closeMenu}
            aria-hidden="true"
            className="fixed inset-0 bg-black/35"
            style={{ zIndex: 39 }}
          />

          <nav
            id="universal-navigation-drawer"
            role="menu"
            aria-label="Site navigation"
            className="fixed top-[48px] sm:top-[54px] right-2.5 sm:right-6 w-[min(90vw,288px)] max-h-[min(76dvh,540px)] origin-top-right rounded-2xl border border-white/15 bg-[#15110E]/96 text-[#FAF7F0] shadow-[0_16px_38px_rgba(0,0,0,0.62)] flex flex-col overflow-hidden"
            style={{ zIndex: 40 }}
          >
        {/* Scrollable Dropdown Menu Links */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar p-2 space-y-2">
          {onOpenIndex && (
            <div className="pb-1.5 border-b border-white/10">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenIndex();
                  onTriggerHaptic(8);
                }}
                className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-left cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-white text-[#111111] flex items-center justify-center shrink-0">
                    <MapIcon className="w-4 h-4" strokeWidth={2.3} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold text-white leading-tight truncate">
                      Site Map
                    </span>
                    <span className="block text-[12px] text-white/65 leading-tight truncate">
                      Quick guide to every feature on the site
                    </span>
                  </span>
                </span>
              </button>
            </div>
          )}
          {isOwnerAdmin && onOpenOwnerInbox && (
            <div className="pb-2 border-b border-white/10">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenOwnerInbox();
                }}
                className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl bg-[#F7DF94]/14 hover:bg-[#F7DF94]/22 border border-[#F7DF94]/35 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#F7DF94] text-[#141008] flex items-center justify-center shrink-0">
                    <Inbox className="w-3.5 h-3.5" strokeWidth={2.4} />
                  </span>
                  <span className="text-[13px] font-bold text-[#F7DF94] truncate">
                    Owner Bookings Inbox
                  </span>
                </div>
                {unreadBookingsCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#D92D20] text-white text-[12px] font-mono font-bold tabular-nums shrink-0">
                    {unreadBookingsCount} new
                  </span>
                ) : (
                  <span className="text-[12px] font-mono text-[#F7DF94]/75 shrink-0">Live</span>
                )}
              </button>
            </div>
          )}

          {navGroups.map((group, groupIndex) => (
            <div
              key={group.heading}
              className={groupIndex > 0 ? 'pt-2 border-t border-white/10' : ''}
            >
              <div className="px-2.5 pb-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#F3E4CD]/55">
                {group.heading}
              </div>
              <div className="flex flex-col gap-0.5">
                {group.items.map(({ id, label, meta, plateTone, Icon }) => {
                  const isLightPlate = plateTone === 'tan' || plateTone === 'sand';
                  return (
                    <button
                      key={id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigate(id);
                      }}
                      className="group w-full flex items-center justify-between gap-2.5 px-2 py-1.5 min-h-[40px] rounded-xl bg-transparent hover:bg-white/[0.08] active:bg-white/[0.12] border-0 text-left cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C158]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ToyIconPlate tone={plateTone} size="xs">
                          {id === 'club' ? (
                            <img
                              src="/assets/aistudio/thewclubbiggs_logo.webp"
                              alt=""
                              draggable={false}
                              className="w-5 h-5 object-contain select-none"
                            />
                          ) : (
                            <Icon
                              className={`w-3.5 h-3.5 ${isLightPlate ? 'text-[#1F1207]' : 'text-white'}`}
                              strokeWidth={2.3}
                            />
                          )}
                        </ToyIconPlate>
                        <span className="text-[13px] font-semibold text-white truncate">
                          {label}
                        </span>
                      </div>
                      {meta && (
                        <span className="text-[12px] font-medium text-white/45 group-hover:text-white/75 truncate shrink-0">
                          {meta}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="pt-2 border-t border-white/10">
            <PWAInstallButton variant="menu" />
          </div>
        </div>

        {/* Compact Dropdown Footer — Contact, Feedback & Owner Sign-In */}
        <div className="shrink-0 border-t border-white/10 bg-black/30 p-2 flex items-center gap-1.5">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate('Get in touch');
              onTriggerHaptic(8);
            }}
            className="flex-1 h-9 px-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-[#FAF7F0] text-[13px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors border-0"
          >
            <Mail className="w-3.5 h-3.5 text-[#F3E4CD] shrink-0" strokeWidth={2.2} />
            <span>Contact</span>
          </button>

          {onOpenFeedback && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenFeedback();
                onTriggerHaptic(8);
              }}
              className="flex-1 h-9 px-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-[#FAF7F0] text-[13px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors border-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[#5D8DE0] shrink-0" strokeWidth={2.2} />
              <span>Feedback</span>
            </button>
          )}

          {!isOwnerAdmin && onOpenOwnerInbox && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenOwnerInbox();
                onTriggerHaptic(8);
              }}
              aria-label="Owner Bookings Inbox Sign In"
              title="Owner Bookings Inbox"
              className="h-9 w-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] text-[#F3E4CD]/75 hover:text-[#F7DF94] cursor-pointer inline-flex items-center justify-center shrink-0 transition-colors border-0"
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </nav>
        </>
      )}
    </>
  );
});
