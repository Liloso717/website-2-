import type { Dispatch, SetStateAction } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  CalendarDays,
  Search,
  X,
} from 'lucide-react';
import { ModalStaggerGroup, ModalStaggerItem } from '../ModalStagger';
import { playIpodSound } from '../../utils/ipodSounds';
import type { BookingSubView, BookMeGroupId } from './types';
import { formatShortDateKey } from './bookingDates';
import { BOOK_ME_GROUPS, BOOK_ME_PRESETS } from './bookingPresets';
import { SilverPaperclipSvg, ChromeBinderClipSvg } from './PaperDecor';

export interface MenuViewProps {
  activeGroupFilter: BookMeGroupId | "all";
  folderOpened: boolean;
  navigateSubView: (next: BookingSubView) => void;
  onOpenCalendar: ((dateKey?: string | undefined) => void) | undefined;
  serviceQuery: string;
  serviceSort: "featured" | "az";
  setActiveGroupFilter: Dispatch<SetStateAction<BookMeGroupId | "all">>;
  setCustomShowRef: Dispatch<SetStateAction<string | null>>;
  setFolderOpened: Dispatch<SetStateAction<boolean>>;
  setServiceQuery: Dispatch<SetStateAction<string>>;
  setServiceSort: Dispatch<SetStateAction<"featured" | "az">>;
  setTourBookingForm: Dispatch<SetStateAction<{ city: string; venue: string; date: string; time: string; type: string; notes: string; }>>;
  upcomingOpenDates: string[];
}

export function MenuView({
  activeGroupFilter,
  folderOpened,
  navigateSubView,
  onOpenCalendar,
  serviceQuery,
  serviceSort,
  setActiveGroupFilter,
  setCustomShowRef,
  setFolderOpened,
  setServiceQuery,
  setServiceSort,
  setTourBookingForm,
  upcomingOpenDates,
}: MenuViewProps) {
  return (
    <div
      className="relative rounded-2xl overflow-hidden px-3 py-4 sm:px-6 sm:py-5 animate-fadeIn"
      style={{
        background:
          'radial-gradient(circle at 50% 35%, #1E1E21 0%, #111113 68%, #09090B 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
      }}
    >
      {/* Subtle vertical studio table grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 28px)',
        }}
      />

      {/* Centered Physical Folder Stack */}
      <div className="relative mx-auto max-w-[680px]">
        {/* Splayed Loose Printed Sheet 1 peeking behind left/top */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-y-2 left-1 right-3 sm:left-2 sm:right-5 rounded-[4px] bg-[#ECEAE4] border border-black/10 shadow-[0_14px_30px_rgba(0,0,0,0.45)]"
          style={{ transform: 'rotate(-2deg) translate(-5px, -3px)' }}
        />

        {/* Splayed Loose Printed Sheet 2 peeking behind right/bottom */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-y-1.5 left-3 right-0 sm:left-6 sm:right-1 rounded-[4px] bg-[#F1EFE9] border border-black/10 shadow-[0_16px_34px_rgba(0,0,0,0.5)]"
          style={{ transform: 'rotate(1.8deg) translate(6px, 3px)' }}
        />

        {/* MAIN HEAVY COTTON-STOCK FOLDER COVER / OPEN INDEX */}
        <div
          className="relative rounded-l-[4px] rounded-r-[16px] text-[#1A1816] transition-all duration-300"
          style={{
            background:
              'linear-gradient(155deg, #F7F5F0 0%, #F1EFE9 55%, #EBE8E0 100%)',
            boxShadow:
              '0 22px 46px rgba(0, 0, 0, 0.58), 0 4px 12px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.9), inset -2px 0 6px rgba(0, 0, 0, 0.04)',
          }}
        >
          {/* Subtle cotton paper fiber speckles */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-l-[4px] rounded-r-[16px] opacity-[0.28]"
            style={{
              backgroundImage:
                'radial-gradient(rgba(90,82,70,0.12) 0.75px, transparent 0.75px), radial-gradient(rgba(90,82,70,0.08) 0.6px, transparent 0.6px)',
              backgroundSize: '18px 18px, 27px 27px',
              backgroundPosition: '0 0, 9px 11px',
            }}
          />

          {/* Left spine crease shadow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 inset-y-0 w-3 rounded-l-[4px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(0,0,0,0.08) 0%, rgba(255,255,255,0.4) 38%, rgba(0,0,0,0.02) 100%)',
            }}
          />

          {/* Top-Left Brushed Silver Paperclip */}
          <SilverPaperclipSvg className="absolute -top-3.5 left-6 sm:left-9 w-7 sm:w-8 h-auto z-20 -rotate-[14deg]" />

          {/* Right-Edge Brushed Chrome Binder Clip (click toggles cover vs index) */}
          <button
            type="button"
            onClick={() => {
              playIpodSound('click');
              setFolderOpened((prev) => !prev);
            }}
            aria-label={folderOpened ? 'Close booking folder cover' : 'Open booking folder'}
            title={folderOpened ? 'Click clip to close folder cover' : 'Click clip to open folder'}
            className="absolute top-[46%] -right-6 sm:-right-8 -translate-y-1/2 z-30 w-14 sm:w-18 h-12 sm:h-14 flex items-center justify-center cursor-pointer bg-transparent border-0 p-0 hover:scale-105 active:scale-95 transition-transform"
          >
            <ChromeBinderClipSvg className="w-full h-full" />
          </button>

          {!folderOpened ? (
            /* ---- CLOSED TACTILE FOLDER COVER ---- */
            <button
              type="button"
              onClick={() => {
                playIpodSound('select');
                setFolderOpened(true);
              }}
              className="relative z-10 w-full min-h-[290px] sm:min-h-[330px] px-7 py-8 sm:px-10 sm:py-10 flex flex-col justify-between text-left cursor-pointer bg-transparent border-0 group focus-visible:outline-2 focus-visible:outline-[#1A1816] rounded-r-[16px]"
            >
              <div className="pt-4 pl-1 space-y-1.5">
                <div className="text-[10.5px] font-mono uppercase tracking-[0.22em] text-[#3C3730]">
                  Official Booking Dossier
                </div>
                <h2
                  className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1C1A17] leading-[1.1]"
                  style={{ fontFamily: 'var(--font-heading)', textWrap: 'balance' }}
                >
                  Book Me
                </h2>
                <p className="text-xs sm:text-sm text-[#575148] max-w-[40ch] leading-relaxed">
                  Ad slots (hourly, daily &amp; weekly radio + billboards), sponsorships, partnerships, brand collabs, and personal bookings — all in one sheet.
                </p>
              </div>

              <div className="my-4 inline-flex items-center gap-2 self-start px-4 py-2 rounded-lg bg-[#1A1816] text-[#F7F5F0] text-xs font-semibold tracking-wide shadow-md group-hover:bg-[#C84B1C] transition-colors">
                <span>Open Folder</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>

              <div className="pt-3 border-t border-[#DCD6CB]/70 flex items-end justify-between gap-4">
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#847C71]">
                  Direct Inquiries
                </span>
                <span
                  className="text-lg sm:text-xl font-bold tracking-[0.14em] uppercase select-none"
                  style={{
                    color: '#E6E2D9',
                    textShadow:
                      '0 1px 0 rgba(255,255,255,0.9), 0 -1px 1px rgba(120,112,100,0.34)',
                  }}
                >
                  THEWCLUBBIGGS.
                </span>
              </div>
            </button>
          ) : (
            /* ---- UNIFIED ALL-AT-ONCE FOLDER INDEX (5 Clearly Separated Groups on One Page) ---- */
            <div className="relative z-10 px-4 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 pr-7 sm:pr-10 space-y-4">
              {/* Compact Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D3C7] pb-2.5">
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <h2
                      className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1816]"
                      style={{ fontFamily: 'var(--font-heading)' }}
                    >
                      Book Me
                    </h2>
                    <span className="text-[11px] text-[#3C3730] tabular-nums">
                      {BOOK_ME_GROUPS.length} Categories · {BOOK_ME_PRESETS.length} Options
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#2C2823] mt-0.5">
                    View Ad Slots, Sponsorships, Partnerships, Collabs, and Book Me all at once — choose what you want below.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('menu');
                    setFolderOpened(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#FAF8F4] hover:bg-white border border-[#D4CEC2] text-[10.5px] font-semibold text-[#3C3730] hover:text-[#1A1816] cursor-pointer whitespace-nowrap transition-colors"
                >
                  <span>Cover</span>
                </button>
              </div>

              {/* Live Open Dates Quick-Pick Strip (Opens Unified Live Calendar) */}
              <div className="rounded-lg bg-[#EAE6DC] border border-[#D4CEC2] p-2.5 sm:p-3 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1A1816]">
                    <CalendarDays className="w-3.5 h-3.5 text-[#C84B1C] shrink-0" />
                    <span>Live Open Booking Dates</span>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#3C3730]">
                      · Live Calendar
                    </span>
                  </div>
                  {onOpenCalendar && (
                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('select');
                        onOpenCalendar();
                      }}
                      className="text-[11px] font-semibold text-[#C84B1C] hover:text-[#1A1816] inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer transition-colors"
                    >
                      <span>Open Live Calendar</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {upcomingOpenDates.map((dateKey) => (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        if (onOpenCalendar) {
                          onOpenCalendar(dateKey);
                        } else {
                          setTourBookingForm((prev) => ({ ...prev, date: dateKey }));
                          navigateSubView('book-me');
                        }
                      }}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#FAF9F5] hover:bg-white border border-[#CFC8B9] hover:border-[#1A1816] text-[11px] font-semibold text-[#1A1816] tabular-nums cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>{formatShortDateKey(dateKey)}</span>
                      <span className="text-[9.5px] font-mono uppercase text-emerald-700">
                        Open
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Filter Bar (Defaults to All so all 4 separated groups show at once) + Search */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all' as const, label: 'All (View All 5)' },
                      { id: 'ads' as const, label: 'Ad Slots' },
                      { id: 'sponsorships' as const, label: 'Sponsorships' },
                      { id: 'partnerships' as const, label: 'Partnerships' },
                      { id: 'collabs' as const, label: 'Collabs' },
                      { id: 'book-me' as const, label: 'Book Me' },
                    ]
                  ).map((tab) => {
                    const isSelected = activeGroupFilter === tab.id && !serviceQuery.trim();
                    const count =
                      tab.id === 'all'
                        ? BOOK_ME_PRESETS.length
                        : BOOK_ME_PRESETS.filter((p) => p.group === tab.id).length;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setServiceQuery('');
                          setActiveGroupFilter(tab.id);
                        }}
                        className={`px-2.5 py-1 min-h-[32px] rounded-md text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap border inline-flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#1A1816] border-[#1A1816] text-[#F7F5F0]'
                            : 'bg-[#FAF8F4] border-[#D7D1C5] text-[#4C463E] hover:border-[#1A1816] hover:text-[#1A1816]'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`text-[10px] font-mono tabular-nums ${
                            isSelected ? 'text-[#F3D98B]' : 'text-[#7E766B]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Inline Search + Sort Control */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#7A7267] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={serviceQuery}
                      onChange={(e) => setServiceQuery(e.target.value)}
                      placeholder="Search radio ads, sponsors, partnerships, collabs, tour..."
                      aria-label="Filter Book Me services"
                      className="w-full h-[34px] pl-8 pr-7 rounded-md bg-[#FAF9F5] border border-[#D4CEC2] focus:border-[#1A1816] text-xs text-[#1A1816] placeholder:text-[#7E766B] focus:outline-none transition-colors"
                    />
                    {serviceQuery && (
                      <button
                        type="button"
                        onClick={() => setServiceQuery('')}
                        aria-label="Clear filter"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#3C3730] hover:text-[#1A1816] bg-transparent border-0 p-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setServiceSort((prev) => (prev === 'featured' ? 'az' : 'featured'));
                    }}
                    title="Toggle sort order: Featured or A-Z"
                    className="h-[34px] px-2.5 rounded-md bg-[#FAF9F5] hover:bg-white border border-[#D4CEC2] hover:border-[#1A1816] text-[11px] font-semibold text-[#3C3730] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors shrink-0"
                  >
                    <ArrowUpDown className="w-3 h-3 text-[#C84B1C]" />
                    <span>{serviceSort === 'featured' ? 'Featured' : 'A–Z'}</span>
                  </button>
                </div>
              </div>

              {/* All 4 Clearly Separated Groups Displayed Together on One Page */}
              {(() => {
                const q = serviceQuery.trim().toLowerCase();
                const visibleGroups =
                  q || activeGroupFilter === 'all'
                    ? BOOK_ME_GROUPS
                    : BOOK_ME_GROUPS.filter((g) => g.id === activeGroupFilter);

                const renderedGroups = visibleGroups
                  .map((group) => {
                    const groupItems = BOOK_ME_PRESETS.filter((p) => {
                      if (p.group !== group.id) return false;
                      if (!q) return true;
                      return (
                        p.label.toLowerCase().includes(q) ||
                        p.detail.toLowerCase().includes(q) ||
                        group.label.toLowerCase().includes(q)
                      );
                    });
                    const sortedItems =
                      serviceSort === 'az'
                        ? [...groupItems].sort((a, b) => a.label.localeCompare(b.label))
                        : groupItems;
                    return { group, items: sortedItems };
                  })
                  .filter((entry) => entry.items.length > 0);

                if (renderedGroups.length === 0) {
                  return (
                    <div className="py-6 text-center text-xs text-[#3C3730]">
                      No booking options matching &ldquo;{serviceQuery}&rdquo;.
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {renderedGroups.map(({ group, items }, gIdx) => (
                      <section
                        key={group.id}
                        aria-label={group.label}
                        className={gIdx > 0 ? 'pt-3.5 border-t border-[#D9D3C7]' : ''}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                          <h3 className="text-xs sm:text-[13px] font-bold text-[#1A1816] tracking-tight">
                            {group.code}. {group.label}
                          </h3>
                          <span className="text-[10.5px] text-[#3C3730]">
                            {group.subtitle}
                          </span>
                        </div>

                        <ModalStaggerGroup
                          key={`${group.id}-${serviceSort}-${q}`}
                          delayChildren={0.01}
                          staggerChildren={0.01}
                          className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
                        >
                          {items.map((preset) => (
                            <ModalStaggerItem key={preset.value}>
                              <button
                                type="button"
                                onClick={() => {
                                  playIpodSound('select');
                                  if (preset.value === '__OPEN_LIVE_CALENDAR__') {
                                    onOpenCalendar?.();
                                    return;
                                  }
                                  if (preset.routeTo) {
                                    navigateSubView(preset.routeTo);
                                    return;
                                  }
                                  setTourBookingForm((prev) => ({
                                    ...prev,
                                    type: preset.value,
                                  }));
                                  setCustomShowRef(null);
                                  navigateSubView('book-me');
                                }}
                                className={`group w-full px-3 py-2.5 rounded-md text-left transition-all cursor-pointer flex items-center justify-between gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:shadow-[0_3px_10px_rgba(0,0,0,0.07)] border ${
                                  preset.routeTo === 'radio-ads'
                                    ? 'bg-[#FFF7F2] hover:bg-white border-[#E5A382] hover:border-[#C84B1C]'
                                    : 'bg-[#FAF9F5] hover:bg-white border-[#DED8CD] hover:border-[#1A1816]'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="text-[12.5px] font-bold text-[#141210] leading-snug">
                                    {preset.label}
                                  </div>
                                  <div className="text-[11.5px] text-[#35302A] leading-snug mt-0.5">
                                    {preset.detail}
                                  </div>
                                </div>
                                <ArrowRight className="w-3.5 h-3.5 text-[#C84B1C] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                              </button>
                            </ModalStaggerItem>
                          ))}
                        </ModalStaggerGroup>
                      </section>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
