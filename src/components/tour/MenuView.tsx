import { useState, type Dispatch, type SetStateAction } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  CalendarDays,
  Folder,
  FolderOpen,
  List,
  Search,
  X,
} from 'lucide-react';
import { ModalStaggerGroup, ModalStaggerItem } from '../ModalStagger';
import { playIpodSound } from '../../utils/ipodSounds';
import type { BookingSubView, BookMeGroupId, BookMePresetItem } from './types';
import { formatShortDateKey } from './bookingDates';
import { BOOK_ME_GROUPS, BOOK_ME_PRESETS } from './bookingPresets';

interface ColoredFolderTheme {
  tabBg: string;
  bodyGradient: string;
  border: string;
  accentBg: string;
  badgeText: string;
  ringColor: string;
  dotColor: string;
}

const COLORED_FOLDER_THEMES: Record<BookMeGroupId, ColoredFolderTheme> = {
  ads: {
    tabBg: '#D95324',
    bodyGradient: 'linear-gradient(145deg, #C84418 0%, #A9340F 58%, #8B280A 100%)',
    border: 'rgba(255, 196, 166, 0.35)',
    accentBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#FFE4D6',
    ringColor: '#F97316',
    dotColor: '#FB923C',
  },
  sponsorships: {
    tabBg: '#CA8A04',
    bodyGradient: 'linear-gradient(145deg, #B57609 0%, #925B06 58%, #734604 100%)',
    border: 'rgba(254, 240, 138, 0.38)',
    accentBg: 'rgba(255, 255, 255, 0.17)',
    badgeText: '#FEF3C7',
    ringColor: '#EAB308',
    dotColor: '#FACC15',
  },
  partnerships: {
    tabBg: '#7C3AED',
    bodyGradient: 'linear-gradient(145deg, #6D28D9 0%, #581C87 60%, #43146B 100%)',
    border: 'rgba(221, 214, 254, 0.36)',
    accentBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#EDE9FE',
    ringColor: '#8B5CF6',
    dotColor: '#A78BFA',
  },
  collabs: {
    tabBg: '#2563EB',
    bodyGradient: 'linear-gradient(145deg, #1D4ED8 0%, #1E40AF 60%, #172E7C 100%)',
    border: 'rgba(191, 219, 254, 0.38)',
    accentBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#DBEAFE',
    ringColor: '#3B82F6',
    dotColor: '#60A5FA',
  },
  'book-me': {
    tabBg: '#16A34A',
    bodyGradient: 'linear-gradient(145deg, #15803D 0%, #116232 60%, #0C4B26 100%)',
    border: 'rgba(187, 247, 208, 0.36)',
    accentBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#DCFCE7',
    ringColor: '#22C55E',
    dotColor: '#4ADE80',
  },
};

export interface MenuViewProps {
  activeGroupFilter: BookMeGroupId | 'all';
  showFullList: boolean;
  setShowFullList: Dispatch<SetStateAction<boolean>>;
  navigateSubView: (next: BookingSubView) => void;
  onOpenCalendar: ((dateKey?: string | undefined) => void) | undefined;
  serviceQuery: string;
  serviceSort: 'featured' | 'az';
  setActiveGroupFilter: Dispatch<SetStateAction<BookMeGroupId | 'all'>>;
  setCustomShowRef: Dispatch<SetStateAction<string | null>>;
  setServiceQuery: Dispatch<SetStateAction<string>>;
  setServiceSort: Dispatch<SetStateAction<'featured' | 'az'>>;
  setTourBookingForm: Dispatch<
    SetStateAction<{
      city: string;
      venue: string;
      date: string;
      time: string;
      type: string;
      notes: string;
    }>
  >;
  upcomingOpenDates: string[];
}

export function MenuView({
  activeGroupFilter,
  showFullList,
  setShowFullList,
  navigateSubView,
  onOpenCalendar,
  serviceQuery,
  serviceSort,
  setActiveGroupFilter,
  setCustomShowRef,
  setServiceQuery,
  setServiceSort,
  setTourBookingForm,
  upcomingOpenDates,
}: MenuViewProps) {
  const [selectedFolderId, setSelectedFolderId] = useState<BookMeGroupId | null>(null);

  const selectedGroup = selectedFolderId
    ? BOOK_ME_GROUPS.find((g) => g.id === selectedFolderId) || null
    : null;

  const selectedTheme = selectedFolderId ? COLORED_FOLDER_THEMES[selectedFolderId] : null;

  const presetsInSelectedFolder = selectedFolderId
    ? BOOK_ME_PRESETS.filter((p) => p.group === selectedFolderId)
    : [];

  const handleLaunchPreset = (preset: BookMePresetItem) => {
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
  };

  const openFolder = (groupId: BookMeGroupId) => {
    playIpodSound('select');
    setSelectedFolderId(groupId);
    setShowFullList(false);
  };

  const closeFolder = () => {
    playIpodSound('click');
    setSelectedFolderId(null);
  };

  return (
    <div
      className="relative rounded-[26px] overflow-hidden p-4 sm:p-6 animate-fadeIn border border-white/10"
      style={{
        background:
          'radial-gradient(circle at 50% 15%, #1E2028 0%, #121318 65%, #0A0B0E 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 20px 50px rgba(0,0,0,0.45)',
      }}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 mb-4 border-b border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2
              className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-none"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Book Me
            </h2>
            <span className="text-[11px] font-mono text-white/55 tabular-nums">
              {showFullList
                ? `All ${BOOK_ME_PRESETS.length} Options`
                : selectedGroup
                  ? `Folder ${selectedGroup.code}`
                  : `${BOOK_ME_GROUPS.length} Colored Folders`}
            </span>
          </div>
          <p className="text-xs text-white/65 mt-1">
            {showFullList
              ? 'Browse every booking option across all 5 categories at once.'
              : selectedGroup
                ? selectedGroup.subtitle
                : 'Pick one of the 5 colored folders below to choose your booking.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selectedGroup && !showFullList && (
            <button
              type="button"
              onClick={closeFolder}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>5 Folders</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playIpodSound('click');
              setShowFullList((prev) => !prev);
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors border ${
              showFullList
                ? 'bg-white text-[#111216] border-white'
                : 'bg-white/10 hover:bg-white/18 text-white border-white/15'
            }`}
          >
            {showFullList ? (
              <>
                <Folder className="w-3.5 h-3.5" />
                <span>5 Folders</span>
              </>
            ) : (
              <>
                <List className="w-3.5 h-3.5" />
                <span>Full List ({BOOK_ME_PRESETS.length})</span>
              </>
            )}
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {showFullList ? (
          /* ================================================================ */
          /* FULL LIST VIEW — ALL 5 COLORED CATEGORIES AT ONCE                */
          /* ================================================================ */
          <motion.div
            key="bookme-full-list"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            {/* Open Dates Quick-Pick Strip */}
            <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <CalendarDays className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>Live Open Booking Dates</span>
                </div>
                {onOpenCalendar && (
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('select');
                      onOpenCalendar();
                    }}
                    className="text-[11px] font-semibold text-amber-300 hover:text-white inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer transition-colors"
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
                    className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-white/8 hover:bg-white/16 border border-white/12 text-[11px] font-semibold text-white tabular-nums cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{formatShortDateKey(dateKey)}</span>
                    <span className="text-[9.5px] font-mono uppercase text-emerald-300">Open</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter + Search */}
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all' as const, label: 'All 5 Folders' },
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
                  const dotColor =
                    tab.id === 'all' ? '#FFFFFF' : COLORED_FOLDER_THEMES[tab.id].dotColor;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setServiceQuery('');
                        setActiveGroupFilter(tab.id);
                      }}
                      className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap border inline-flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-white text-[#111216] border-white'
                          : 'bg-white/8 border-white/12 text-white/80 hover:bg-white/14 hover:text-white'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: isSelected ? '#111216' : dotColor }}
                      />
                      <span>{tab.label}</span>
                      <span className="text-[10px] font-mono tabular-nums opacity-70">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={serviceQuery}
                    onChange={(e) => setServiceQuery(e.target.value)}
                    placeholder="Search radio ads, sponsors, partnerships, collabs, reaction videos..."
                    aria-label="Filter Book Me services"
                    className="w-full h-[38px] pl-9 pr-8 rounded-xl bg-white/[0.07] border border-white/14 focus:border-white/45 text-xs text-white placeholder:text-white/40 focus:outline-none transition-colors"
                  />
                  {serviceQuery && (
                    <button
                      type="button"
                      onClick={() => setServiceQuery('')}
                      aria-label="Clear filter"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white bg-transparent border-0 p-0 cursor-pointer"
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
                  className="h-[38px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/14 border border-white/14 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors shrink-0"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-amber-300" />
                  <span>{serviceSort === 'featured' ? 'Featured' : 'A–Z'}</span>
                </button>
              </div>
            </div>

            {/* Grouped Full List */}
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
                  <div className="py-8 text-center text-xs text-white/55">
                    No booking options matching &ldquo;{serviceQuery}&rdquo;.
                  </div>
                );
              }

              return (
                <div className="space-y-5">
                  {renderedGroups.map(({ group, items }) => {
                    const theme = COLORED_FOLDER_THEMES[group.id];
                    return (
                      <section key={group.id} aria-label={group.label} className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold text-white tabular-nums"
                              style={{ backgroundColor: theme.tabBg }}
                            >
                              {group.code}
                            </span>
                            <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                              {group.label}
                            </h3>
                          </div>
                          <span className="text-[11px] text-white/50">{items.length} options</span>
                        </div>

                        <ModalStaggerGroup
                          key={`${group.id}-${serviceSort}-${q}`}
                          delayChildren={0.01}
                          staggerChildren={0.01}
                          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                        >
                          {items.map((preset) => (
                            <ModalStaggerItem key={preset.value}>
                              <button
                                type="button"
                                onClick={() => handleLaunchPreset(preset)}
                                className="group w-full px-3.5 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 hover:border-white/25 text-left transition-all cursor-pointer flex items-center justify-between gap-2.5"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs sm:text-[13px] font-bold text-white leading-snug">
                                    {preset.label}
                                  </div>
                                  <div className="text-[11px] text-white/60 leading-snug mt-0.5 line-clamp-2">
                                    {preset.detail}
                                  </div>
                                </div>
                                <ArrowRight
                                  className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform"
                                  style={{ color: theme.dotColor }}
                                />
                              </button>
                            </ModalStaggerItem>
                          ))}
                        </ModalStaggerGroup>
                      </section>
                    );
                  })}
                </div>
              );
            })()}
          </motion.div>
        ) : !selectedGroup ? (
          /* ================================================================ */
          /* 5 COLORED FOLDERS GRID — DIRECT ENTRY                            */
          /* ================================================================ */
          <motion.div
            key="bookme-five-folders"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              {BOOK_ME_GROUPS.map((group, idx) => {
                const theme = COLORED_FOLDER_THEMES[group.id];
                const count = BOOK_ME_PRESETS.filter((p) => p.group === group.id).length;
                const isLastFullSpan = idx === BOOK_ME_GROUPS.length - 1;
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => openFolder(group.id)}
                    className={`group relative pt-5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-2xl transition-transform duration-200 hover:-translate-y-1 active:scale-[0.985] ${
                      isLastFullSpan ? 'sm:col-span-2' : ''
                    }`}
                  >
                    {/* Physical Top-Left Colored Folder Tab */}
                    <div
                      className="absolute top-0 left-3 h-7 px-3.5 rounded-t-xl flex items-center gap-2 text-[11px] font-mono font-bold tracking-wider text-white shadow-sm"
                      style={{
                        backgroundColor: theme.tabBg,
                        borderTop: `1px solid ${theme.border}`,
                        borderLeft: `1px solid ${theme.border}`,
                        borderRight: `1px solid ${theme.border}`,
                      }}
                    >
                      <span className="tabular-nums">{group.code}</span>
                      <span className="opacity-70">·</span>
                      <span className="tabular-nums">{count} inside</span>
                    </div>

                    {/* Crisp Paper Sheet Peeking Out of the Colored Folder */}
                    <div
                      aria-hidden="true"
                      className="absolute top-2.5 right-4 left-24 h-4 rounded-t-lg bg-[#FAF8F2]/90 shadow-xs transition-transform duration-200 group-hover:-translate-y-1"
                    />

                    {/* Main Colored Folder Body */}
                    <div
                      className="relative rounded-2xl rounded-tl-md p-4 sm:p-5 text-white overflow-hidden shadow-[0_14px_30px_rgba(0,0,0,0.36)]"
                      style={{
                        background: theme.bodyGradient,
                        border: `1px solid ${theme.border}`,
                      }}
                    >
                      {/* Subtle Top Folder Lip Highlight */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/30"
                      />

                      <div className="relative z-10 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <Folder className="w-4 h-4 text-white/90 shrink-0" strokeWidth={2.2} />
                            <h3
                              className="text-base sm:text-lg font-bold tracking-tight text-white leading-snug"
                              style={{ fontFamily: 'var(--font-heading)' }}
                            >
                              {group.label}
                            </h3>
                          </div>
                          <p className="text-xs text-white/85 leading-relaxed line-clamp-2">
                            {group.subtitle}
                          </p>
                        </div>

                        <span
                          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                          style={{ backgroundColor: theme.accentBg }}
                        >
                          <ArrowRight className="w-4 h-4 text-white" strokeWidth={2.4} />
                        </span>
                      </div>

                      {/* Preview Strip of First Few Options Inside This Colored Folder */}
                      <div className="relative z-10 mt-3.5 pt-3 border-t border-white/15 flex flex-wrap items-center gap-1.5">
                        {BOOK_ME_PRESETS.filter((p) => p.group === group.id)
                          .slice(0, isLastFullSpan ? 4 : 3)
                          .map((item) => (
                            <span
                              key={item.value}
                              className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-black/20 text-white/92 truncate max-w-[175px]"
                            >
                              {item.label}
                            </span>
                          ))}
                        {count > (isLastFullSpan ? 4 : 3) && (
                          <span
                            className="text-[10.5px] font-mono font-bold tabular-nums px-1.5"
                            style={{ color: theme.badgeText }}
                          >
                            +{count - (isLastFullSpan ? 4 : 3)} more
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Compact Live Open Dates Strip Beneath the 5 Colored Folders */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white/85">
                <CalendarDays className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Next open dates:</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {upcomingOpenDates.slice(0, 4).map((dateKey) => (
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
                      className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/18 text-[11px] font-mono font-semibold text-white tabular-nums cursor-pointer transition-colors"
                    >
                      {formatShortDateKey(dateKey)}
                    </button>
                  ))}
                </div>
              </div>
              {onOpenCalendar && (
                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('select');
                    onOpenCalendar();
                  }}
                  className="text-xs font-semibold text-amber-300 hover:text-white inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                >
                  <span>Live Calendar</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          /* ================================================================ */
          /* OPENED COLORED FOLDER — DIRECT OPTIONS GRID                      */
          /* ================================================================ */
          <motion.div
            key={`opened-folder-${selectedGroup.id}`}
            initial={{ opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            {/* Quick Colored Folder Tab Switcher Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {BOOK_ME_GROUPS.map((g) => {
                const t = COLORED_FOLDER_THEMES[g.id];
                const active = g.id === selectedGroup.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => openFolder(g.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-all border ${
                      active ? 'text-white shadow-md' : 'bg-white/8 text-white/75 border-white/12 hover:bg-white/14 hover:text-white'
                    }`}
                    style={
                      active
                        ? { backgroundColor: t.tabBg, borderColor: t.border }
                        : undefined
                    }
                  >
                    <span className="font-mono text-[10.5px] opacity-85 tabular-nums">{g.code}</span>
                    <span>{g.label.split(' · ')[0]}</span>
                  </button>
                );
              })}
            </div>

            {/* Opened Colored Folder Shell */}
            <div
              className="rounded-2xl p-4 sm:p-5 text-white shadow-[0_18px_40px_rgba(0,0,0,0.38)] space-y-4"
              style={{
                background: selectedTheme?.bodyGradient,
                border: `1px solid ${selectedTheme?.border}`,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/20">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
                    <FolderOpen className="w-4 h-4 text-white" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-white/75">
                      Folder {selectedGroup.code} · {presetsInSelectedFolder.length} Options
                    </div>
                    <h3
                      className="text-base sm:text-lg font-bold text-white leading-tight truncate"
                      style={{ fontFamily: 'var(--font-heading)' }}
                    >
                      {selectedGroup.label}
                    </h3>
                  </div>
                </div>
              </div>

              {/* Options inside this Colored Folder */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {presetsInSelectedFolder.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => handleLaunchPreset(preset)}
                    className="group w-full px-3.5 py-3 min-h-[64px] rounded-xl bg-white/95 hover:bg-white text-[#141311] text-left shadow-sm transition-all cursor-pointer flex items-center justify-between gap-2.5 hover:-translate-y-0.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#141311] leading-snug">
                        {preset.label}
                      </div>
                      <div className="text-[11px] text-[#57534E] leading-snug mt-0.5 line-clamp-2">
                        {preset.detail}
                      </div>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform"
                      style={{ color: selectedTheme?.tabBg }}
                    />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
