import { type Dispatch, type SetStateAction } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpDown,
  CalendarDays,
  FolderOpen,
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
  pageBg: string;
  pageHoverBg: string;
  pageBorder: string;
  pageTagColor: string;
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
    pageBg: '#FFF1E6',
    pageHoverBg: '#FFE4D1',
    pageBorder: '#FDBA8C',
    pageTagColor: '#B8390E',
  },
  sponsorships: {
    tabBg: '#CA8A04',
    bodyGradient: 'linear-gradient(145deg, #C48306 0%, #9E6504 58%, #7C4E03 100%)',
    border: 'rgba(254, 240, 138, 0.45)',
    accentBg: 'rgba(255, 255, 255, 0.17)',
    badgeText: '#FEF3C7',
    ringColor: '#EAB308',
    dotColor: '#FACC15',
    pageBg: '#FEF9C3',
    pageHoverBg: '#FEF08A',
    pageBorder: '#FACC15',
    pageTagColor: '#92400E',
  },
  partnerships: {
    tabBg: '#7C3AED',
    bodyGradient: 'linear-gradient(145deg, #6D28D9 0%, #581C87 60%, #43146B 100%)',
    border: 'rgba(221, 214, 254, 0.36)',
    accentBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#EDE9FE',
    ringColor: '#8B5CF6',
    dotColor: '#A78BFA',
    pageBg: '#F3EEFF',
    pageHoverBg: '#E9DFFE',
    pageBorder: '#C4B5FD',
    pageTagColor: '#5B21B6',
  },
  collabs: {
    tabBg: '#2563EB',
    bodyGradient: 'linear-gradient(145deg, #1D4ED8 0%, #1E40AF 60%, #172E7C 100%)',
    border: 'rgba(191, 219, 254, 0.38)',
    accentBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#DBEAFE',
    ringColor: '#3B82F6',
    dotColor: '#60A5FA',
    pageBg: '#EBF4FF',
    pageHoverBg: '#DBEAFE',
    pageBorder: '#93C5FD',
    pageTagColor: '#1D4ED8',
  },
  'book-me': {
    tabBg: '#16A34A',
    bodyGradient: 'linear-gradient(145deg, #15803D 0%, #116232 60%, #0C4B26 100%)',
    border: 'rgba(187, 247, 208, 0.36)',
    accentBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#DCFCE7',
    ringColor: '#22C55E',
    dotColor: '#4ADE80',
    pageBg: '#ECFEF2',
    pageHoverBg: '#DCFCE7',
    pageBorder: '#86EFAC',
    pageTagColor: '#15803D',
  },
};

const ORDERED_MENU_IDS: BookMeGroupId[] = [
  'sponsorships',
  'collabs',
  'ads',
  'partnerships',
  'book-me',
];

const SORTED_BOOK_ME_GROUPS = ORDERED_MENU_IDS.map(
  (id) => BOOK_ME_GROUPS.find((g) => g.id === id) || BOOK_ME_GROUPS[0]
);

export interface MenuViewProps {
  mode: 'folder' | 'full-list';
  activeFolderId: BookMeGroupId;
  onSelectFolder: (folderId: BookMeGroupId) => void;
  activeGroupFilter: BookMeGroupId | 'all';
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
  onQuickBookPreset: (preset: BookMePresetItem) => void;
  onQuickBookDate?: (dateKey: string) => void;
  upcomingOpenDates: string[];
}

export function MenuView({
  mode,
  activeFolderId,
  onSelectFolder,
  activeGroupFilter,
  navigateSubView,
  onOpenCalendar,
  serviceQuery,
  serviceSort,
  setActiveGroupFilter,
  setServiceQuery,
  setServiceSort,
  onQuickBookPreset,
  onQuickBookDate,
  upcomingOpenDates,
}: MenuViewProps) {
  const showFullList = mode === 'full-list';
  const selectedGroup = BOOK_ME_GROUPS.find((g) => g.id === activeFolderId) || BOOK_ME_GROUPS[0];
  const selectedTheme = COLORED_FOLDER_THEMES[selectedGroup.id];
  const presetsInSelectedFolder = BOOK_ME_PRESETS.filter((p) => p.group === selectedGroup.id);

  const handleLaunchPreset = (preset: BookMePresetItem) => {
    playIpodSound('select');
    if (preset.value === '__OPEN_LIVE_CALENDAR__') {
      onOpenCalendar?.();
      return;
    }
    if (preset.routeTo === 'tour-map') {
      navigateSubView('tour-map');
      return;
    }
    onQuickBookPreset(preset);
  };

  return (
    <div
      className="relative rounded-[28px] overflow-hidden p-4 sm:p-6 pb-20 sm:pb-6 animate-fadeIn border border-white/12"
      style={{
        background:
          'radial-gradient(circle at 50% 0%, #10162B 0%, #070A16 58%, #04050B 100%)',
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.12), 0 24px 56px rgba(0,0,0,0.58)',
      }}
    >
      {/* Subtle matching ambient volumetric orbs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-12 -right-12 w-56 h-56 rounded-full opacity-55 blur-[32px]"
          style={{
            background:
              'radial-gradient(circle at 40% 40%, #E89D24 0%, rgba(16, 22, 43, 0) 74%)',
          }}
        />
        <div
          className="absolute bottom-0 -left-14 w-56 h-56 rounded-full opacity-50 blur-[34px]"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, #3B5FD4 0%, rgba(7, 10, 22, 0) 75%)',
          }}
        />
      </div>

      {/* Clean Header Row */}
      <div className="relative z-10 pb-4 mb-4 border-b border-white/12">
        <div className="flex items-center gap-2">
          <h2
            className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-none"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {showFullList ? 'Full List' : selectedGroup.label}
          </h2>
          <span className="text-[13px] font-mono text-white/55 tabular-nums">
            {showFullList
              ? `${BOOK_ME_PRESETS.length} Services`
              : `Folder ${selectedGroup.code} · ${presetsInSelectedFolder.length} Options`}
          </span>
        </div>
        <p className="text-xs text-white/65 mt-1">
          {showFullList
            ? 'Pick any service below to enter your booking details and confirm.'
            : 'Choose an option below to enter your booking details and confirm.'}
        </p>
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
                    className="text-[13px] font-semibold text-amber-300 hover:text-white inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer transition-colors"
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
                        onQuickBookDate?.(dateKey);
                      }
                    }}
                    className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-white/8 hover:bg-white/16 border border-white/12 text-[13px] font-semibold text-white tabular-nums cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{formatShortDateKey(dateKey)}</span>
                    <span className="text-[11px] font-mono uppercase text-emerald-300">Open</span>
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
                    ...SORTED_BOOK_ME_GROUPS.map((g) => ({
                      id: g.id,
                      label: g.label.split(' · ')[0].replace(' & Advertisements', ''),
                    })),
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
                      className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-[13px] font-semibold cursor-pointer transition-colors whitespace-nowrap border inline-flex items-center gap-1.5 ${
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
                      <span className="text-[12px] font-mono tabular-nums opacity-70">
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
                  ? SORTED_BOOK_ME_GROUPS
                  : SORTED_BOOK_ME_GROUPS.filter((g) => g.id === activeGroupFilter);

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
                              className="px-2 py-0.5 rounded-md text-[12px] font-mono font-bold text-white tabular-nums"
                              style={{ backgroundColor: theme.tabBg }}
                            >
                              {group.code}
                            </span>
                            <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                              {group.label}
                            </h3>
                          </div>
                          <span className="text-[13px] text-white/50">{items.length} options</span>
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
                                  <div className="text-[13px] text-white/60 leading-snug mt-0.5 line-clamp-2">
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
            {/* Quick Colored Index Tab Switcher Bar (Sorted by Service Quantity) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {SORTED_BOOK_ME_GROUPS.map((g) => {
                const t = COLORED_FOLDER_THEMES[g.id];
                const active = g.id === selectedGroup.id;
                const count = BOOK_ME_PRESETS.filter((p) => p.group === g.id).length;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      playIpodSound('select');
                      onSelectFolder(g.id);
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-t-xl rounded-b-md text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-all border ${
                      active
                        ? 'text-white shadow-md'
                        : 'bg-white/8 text-white/75 border-white/12 hover:bg-white/14 hover:text-white'
                    }`}
                    style={
                      active
                        ? { backgroundColor: t.tabBg, borderColor: t.border }
                        : undefined
                    }
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: active ? '#FFFFFF' : t.dotColor }}
                    />
                    <span>{g.label.split(' · ')[0].replace(' & Advertisements', '')}</span>
                    <span className="font-mono text-[12px] px-1.5 py-[1px] rounded bg-black/20 tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Opened Liquid-Glass Colored Folder Shell */}
            <div
              className="relative z-10 overflow-hidden rounded-[24px] p-4 sm:p-5 text-white space-y-4"
              style={{
                background: selectedTheme?.bodyGradient,
                border: `1.5px solid ${selectedTheme?.border}`,
                boxShadow:
                  'inset 0 2px 4px rgba(255,255,255,0.52), inset 0 -8px 20px rgba(0,0,0,0.28), 0 20px 44px rgba(0,0,0,0.48)',
              }}
            >
              {/* Top liquid specular rim highlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 top-1 h-2.5 rounded-full opacity-55"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 100%)',
                }}
              />

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/25">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'rgba(255,255,255,0.2)',
                      border: '1px solid rgba(255,255,255,0.4)',
                      boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.5)',
                    }}
                  >
                    <FolderOpen className="w-4 h-4 text-white" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12px] font-mono uppercase tracking-[0.16em] text-white/85 tabular-nums">
                      Index Tab · {presetsInSelectedFolder.length} Liquid Glass{' '}
                      {presetsInSelectedFolder.length === 1 ? 'Page' : 'Pages'}
                    </div>
                    <h3
                      className="text-base sm:text-lg font-extrabold text-white leading-tight truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.24)]"
                      style={{ fontFamily: 'var(--font-heading)' }}
                    >
                      {selectedGroup.label}
                    </h3>
                  </div>
                </div>
              </div>

              {/* Frosted Pearlescent Service Pages inside this Index Tab */}
              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {presetsInSelectedFolder.map((preset, pageIdx) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => handleLaunchPreset(preset)}
                    style={{
                      background:
                        'linear-gradient(148deg, rgba(252, 250, 246, 0.96) 0%, rgba(242, 237, 226, 0.92) 100%)',
                      borderColor: 'rgba(255, 255, 255, 0.78)',
                      boxShadow:
                        'inset 0 1.5px 3px rgba(255,255,255,0.85), 0 8px 18px rgba(0,0,0,0.22)',
                    }}
                    className="group w-full px-4 py-3.5 min-h-[76px] rounded-[18px] border text-[#17130E] text-left transition-all cursor-pointer flex items-center justify-between gap-2.5 hover:-translate-y-0.5 hover:brightness-[1.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-[11px] font-mono font-extrabold uppercase tracking-[0.12em] tabular-nums mb-0.5"
                        style={{ color: selectedTheme?.pageTagColor }}
                      >
                        Page {String(pageIdx + 1).padStart(2, '0')} /{' '}
                        {String(presetsInSelectedFolder.length).padStart(2, '0')}
                      </div>
                      <div className="text-[14px] font-extrabold text-[#17130E] leading-snug">
                        {preset.label}
                      </div>
                      <div className="text-[12.5px] text-[#4A4238] leading-snug mt-0.5 line-clamp-2">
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
