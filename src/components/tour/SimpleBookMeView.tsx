import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  MapPin,
  Palette,
  Plus,
  Search,
  Shuffle,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { BIZ_CONTACT, submitEventTicketBooking } from '../../services/community';
import {
  type BookingAvailabilitySlot,
  buildSafeISODateTime,
  type PendingBooking,
} from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import { formatShortDateKey, shiftDateKey, toLocalDateKey } from './bookingDates';
import { BOOK_ME_GROUPS, BOOK_ME_PRESETS } from './bookingPresets';
import { ChromeBinderClipSvg, SilverPaperclipSvg } from './PaperDecor';
import type { BookingSubView, BookMeGroupId } from './types';

type CardThemeId = 'emerald' | 'cobalt' | 'terracotta' | 'plum' | 'ochre' | 'charcoal';
type EditorStep = 'overview' | 'service' | 'date' | 'budget' | 'details' | 'style';

interface CardTheme {
  id: CardThemeId;
  name: string;
  bgClass: string;
  swatchClass: string;
  accentHex: string;
}

const CARD_THEMES: CardTheme[] = [
  {
    id: 'emerald',
    name: 'Emerald',
    bgClass: 'bg-[#12633D]',
    swatchClass: 'bg-[#12633D]',
    accentHex: '#258B5B',
  },
  {
    id: 'cobalt',
    name: 'Cobalt',
    bgClass: 'bg-[#1D4ED8]',
    swatchClass: 'bg-[#1D4ED8]',
    accentHex: '#3B82F6',
  },
  {
    id: 'terracotta',
    name: 'Terracotta',
    bgClass: 'bg-[#B83E14]',
    swatchClass: 'bg-[#B83E14]',
    accentHex: '#DC5B2C',
  },
  {
    id: 'plum',
    name: 'Plum',
    bgClass: 'bg-[#6422B8]',
    swatchClass: 'bg-[#6422B8]',
    accentHex: '#8442DB',
  },
  {
    id: 'ochre',
    name: 'Studio Gold',
    bgClass: 'bg-[#9A630B]',
    swatchClass: 'bg-[#9A630B]',
    accentHex: '#C1821B',
  },
  {
    id: 'charcoal',
    name: 'Obsidian',
    bgClass: 'bg-[#1F2229]',
    swatchClass: 'bg-[#1F2229]',
    accentHex: '#343946',
  },
];

const THEME_MAP: Record<CardThemeId, CardTheme> = CARD_THEMES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CardThemeId, CardTheme>
);

interface QuickPresetTile {
  id: string;
  title: string;
  subtitle: string;
  serviceValue: string;
  defaultCity: string;
  theme: CardThemeId;
  routeTo?: BookingSubView;
}

const QUICK_PRESET_TILES: QuickPresetTile[] = [
  {
    id: 'music-feature',
    title: 'Music Feature',
    subtitle: 'Verse · Hook · Single',
    serviceValue: 'Music Feature',
    defaultCity: 'Remote / Studio',
    theme: 'emerald',
  },
  {
    id: 'live-show',
    title: 'Live Show',
    subtitle: 'Tour Stop · Club · Host',
    serviceValue: 'Live Show / Walk Through',
    defaultCity: 'Nashville, TN',
    theme: 'cobalt',
  },
  {
    id: 'brand-collab',
    title: 'Brand Collab',
    subtitle: 'Campaign · Drop · Shoot',
    serviceValue: 'Brand Collab',
    defaultCity: 'Remote / On-Set',
    theme: 'terracotta',
    routeTo: 'collab',
  },
  {
    id: 'meet-greet',
    title: 'Meet & Greet',
    subtitle: 'Pop-Up · Podcast · IRL',
    serviceValue: 'Meet & Greet',
    defaultCity: 'Nashville, TN',
    theme: 'plum',
  },
  {
    id: 'radio-sponsor',
    title: 'Ads & Sponsor',
    subtitle: 'Radio On-Air · Top Frame',
    serviceValue: 'Radio Ad / Site Sponsor',
    defaultCity: 'Online / Broadcast',
    theme: 'ochre',
    routeTo: 'radio-ads',
  },
  {
    id: 'reaction-videos',
    title: 'Reaction Videos',
    subtitle: 'Music · Video · Trailer',
    serviceValue: 'Reaction Videos',
    defaultCity: 'Remote / Online',
    theme: 'charcoal',
  },
];

const FULL_BOOKING_SERVICES = BOOK_ME_PRESETS.filter(
  (item) => item.value !== '__OPEN_LIVE_CALENDAR__'
);

function formatCustomerBudget(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const stripped = trimmed.replace(/^\$/, '').replace(/,/g, '');
  if (/^\d+(\.\d{1,2})?$/.test(stripped)) {
    const num = Number(stripped);
    if (Number.isFinite(num)) {
      return `$${num.toLocaleString('en-US', {
        maximumFractionDigits: stripped.includes('.') ? 2 : 0,
      })}`;
    }
  }
  return trimmed.startsWith('$') ? trimmed : /^\d/.test(trimmed) ? `$${trimmed}` : trimmed;
}

const TIME_SLOTS = [
  { value: '12:00', label: '12:00 PM' },
  { value: '15:00', label: '3:00 PM' },
  { value: '18:00', label: '6:00 PM' },
  { value: '20:00', label: '8:00 PM' },
  { value: '22:00', label: '10:00 PM' },
];

const CITY_QUICK_PICKS = ['Remote', 'Nashville', 'Atlanta', 'Los Angeles', 'New York'];

const STORAGE_KEY = 'wcb_simple_bookings_v1';

interface SavedBookingCard {
  id: string;
  refId: string;
  service: string;
  date: string;
  time: string;
  budget: string;
  city: string;
  venue: string;
  name: string;
  email: string;
  notes: string;
  theme: CardThemeId;
  createdAt: number;
}

function loadSavedBookings(): SavedBookingCard[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 12);
  } catch {
    return [];
  }
}

function formatTime12h(time24: string): string {
  const [hStr, mStr] = (time24 || '20:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h)) return '8:00 PM';
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(Number.isFinite(m) ? m : 0).padStart(2, '0')} ${suffix}`;
}

function formatCountdownLabel(dateKey: string): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(target.getTime())) return dateKey;
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays > 1 && diffDays <= 45) return `In ${diffDays} days`;
  if (diffDays < 0) return formatShortDateKey(dateKey);
  return formatShortDateKey(dateKey);
}

function formatFriendlyDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(dt.getTime())) return dateKey;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function CardPatternArtwork({ themeId }: { themeId: CardThemeId }) {
  const theme = THEME_MAP[themeId] || CARD_THEMES[0];
  switch (themeId) {
    case 'emerald':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 200 160"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
          preserveAspectRatio="none"
        >
          <path d="M120 -10 L210 80 L210 120 L80 -10 Z" fill={theme.accentHex} />
          <path d="M160 -10 L210 40 L210 60 L140 -10 Z" fill="#ffffff" fillOpacity="0.16" />
          <circle cx="165" cy="128" r="34" fill="#000000" fillOpacity="0.12" />
        </svg>
      );
    case 'cobalt':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 200 160"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-50"
          preserveAspectRatio="none"
        >
          <circle cx="176" cy="24" r="68" fill={theme.accentHex} />
          <circle cx="176" cy="24" r="38" fill="#ffffff" fillOpacity="0.14" />
        </svg>
      );
    case 'terracotta':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 200 160"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-50"
          preserveAspectRatio="none"
        >
          <rect x="115" y="-12" width="96" height="96" rx="22" fill={theme.accentHex} />
          <rect x="148" y="34" width="60" height="60" rx="14" fill="#ffffff" fillOpacity="0.14" />
        </svg>
      );
    case 'plum':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 200 160"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
          preserveAspectRatio="none"
        >
          <circle cx="168" cy="126" r="66" fill={theme.accentHex} />
          <circle cx="168" cy="126" r="30" fill="#ffffff" fillOpacity="0.15" />
        </svg>
      );
    case 'ochre':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 200 160"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
          preserveAspectRatio="none"
        >
          <rect x="132" y="18" width="10" height="44" rx="5" fill="#ffffff" fillOpacity="0.22" />
          <rect x="150" y="8" width="10" height="64" rx="5" fill={theme.accentHex} />
          <rect x="168" y="24" width="10" height="36" rx="5" fill="#ffffff" fillOpacity="0.22" />
        </svg>
      );
    case 'charcoal':
    default:
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 200 160"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-55"
          preserveAspectRatio="none"
        >
          <path d="M100 160 Q150 90 200 110 L200 160 Z" fill={theme.accentHex} />
          <circle cx="168" cy="30" r="24" fill="#ffffff" fillOpacity="0.08" />
        </svg>
      );
  }
}

export interface SimpleBookMeViewProps {
  availabilityByDate: Record<string, BookingAvailabilitySlot>;
  currentUser: FirebaseUser | null;
  navigateSubView: (next: BookingSubView) => void;
  onOpenCalendar?: (dateKey?: string) => void;
  setPendingBooking: Dispatch<SetStateAction<PendingBooking | null>>;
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
  tourBookingForm: {
    city: string;
    venue: string;
    date: string;
    time: string;
    type: string;
    notes: string;
  };
  onOpenFolder?: (folderId: BookMeGroupId) => void;
  onOpenFullList?: () => void;
  externalQuickBookNonce?: number;
}

const FOLDER_STRIP_COLORS: Record<
  BookMeGroupId,
  {
    tab: string;
    gradient: string;
    edge: string;
    pageLight: string;
    pageMid: string;
    pageRim: string;
    pageShadow: string;
    label: string;
    shortLabel: string;
    liftPx: number;
    tiltDeg: number;
  }
> = {
  ads: {
    tab: '#D95324',
    gradient: 'linear-gradient(180deg, #EA6332 0%, #C84418 62%, #9A2F0C 100%)',
    edge: 'rgba(255, 214, 194, 0.6)',
    pageLight: '#FDBA8C',
    pageMid: '#F59256',
    pageRim: '#FFEDD5',
    pageShadow: 'rgba(124, 38, 12, 0.55)',
    label: 'Ad Slots',
    shortLabel: 'Ads',
    liftPx: 2,
    tiltDeg: -1.6,
  },
  sponsorships: {
    tab: '#CA8A04',
    gradient: 'linear-gradient(180deg, #EAB308 0%, #CA8A04 62%, #9A6404 100%)',
    edge: 'rgba(254, 249, 195, 0.72)',
    pageLight: '#FEF08A',
    pageMid: '#FACC15',
    pageRim: '#FEFCE8',
    pageShadow: 'rgba(133, 77, 14, 0.52)',
    label: 'Sponsors',
    shortLabel: 'Sponsors',
    liftPx: 7,
    tiltDeg: -0.7,
  },
  partnerships: {
    tab: '#7C3AED',
    gradient: 'linear-gradient(180deg, #8F54F8 0%, #6D28D9 62%, #4E1B9E 100%)',
    edge: 'rgba(233, 213, 255, 0.6)',
    pageLight: '#DDD6FE',
    pageMid: '#B794F6',
    pageRim: '#F5F3FF',
    pageShadow: 'rgba(76, 29, 149, 0.52)',
    label: 'Partners',
    shortLabel: 'Partners',
    liftPx: 11,
    tiltDeg: 0,
  },
  collabs: {
    tab: '#2563EB',
    gradient: 'linear-gradient(180deg, #3D7BF5 0%, #1D4ED8 62%, #173A9E 100%)',
    edge: 'rgba(219, 234, 254, 0.64)',
    pageLight: '#BFDBFE',
    pageMid: '#7BB3FA',
    pageRim: '#EFF6FF',
    pageShadow: 'rgba(29, 78, 216, 0.52)',
    label: 'Collabs',
    shortLabel: 'Collabs',
    liftPx: 7,
    tiltDeg: 0.7,
  },
  'book-me': {
    tab: '#16A34A',
    gradient: 'linear-gradient(180deg, #27B85C 0%, #15803D 62%, #0F5C2B 100%)',
    edge: 'rgba(220, 252, 231, 0.6)',
    pageLight: '#BBF7D0',
    pageMid: '#6EE79B',
    pageRim: '#F0FDF4',
    pageShadow: 'rgba(20, 83, 45, 0.52)',
    label: 'Book Me',
    shortLabel: 'Book Me',
    liftPx: 2,
    tiltDeg: 1.6,
  },
};

const SORTED_FOLDER_SECTIONS = (() => {
  const withItems = BOOK_ME_GROUPS.map((group) => ({
    group,
    items: BOOK_ME_PRESETS.filter((p) => p.group === group.id),
  })).sort((a, b) => a.items.length - b.items.length);

  // Compute exact vertical stack positions so every index tab is followed
  // immediately by its exact quantity of individual colored service pages.
  let cursorY = 44; // top edge of the first colored divider sheet
  const tabLeftPercents = ['1.5%', '21%', '40.5%', '60%', '79%'];
  const tabWidths = ['20%', '20%', '20%', '20%', '19.5%'];

  const sections = withItems.map((entry, idx) => {
    const count = entry.items.length;
    const pageStepPx = count >= 10 ? 4 : count >= 4 ? 5 : 6;
    const dividerTopPx = cursorY;
    const tabTopPx = dividerTopPx - 23;
    const firstPageTopPx = dividerTopPx + 5;
    const lastPageTopPx = firstPageTopPx + Math.max(0, count - 1) * pageStepPx;
    cursorY = lastPageTopPx + 14;

    return {
      ...entry,
      count,
      idx,
      pageStepPx,
      dividerTopPx,
      tabTopPx,
      firstPageTopPx,
      tabLeft: tabLeftPercents[idx] || '1.5%',
      tabWidth: tabWidths[idx] || '19.5%',
    };
  });

  const frontPocketTopPx = cursorY + 2;
  return { sections, frontPocketTopPx };
})();

export function SimpleBookMeView({
  availabilityByDate,
  currentUser,
  navigateSubView,
  onOpenCalendar,
  setPendingBooking,
  setTourBookingForm,
  tourBookingForm,
  onOpenFolder,
  onOpenFullList,
  externalQuickBookNonce = 0,
}: SimpleBookMeViewProps) {
  const [savedBookings, setSavedBookings] = useState<SavedBookingCard[]>(() =>
    loadSavedBookings()
  );

  // Sheet open/close + active inline step
  const [sheetOpen, setSheetOpen] = useState(false);
  const [hoveredFolderId, setHoveredFolderId] = useState<BookMeGroupId | null>(null);
  const [step, setStep] = useState<EditorStep>('overview');
  const [linkedRoute, setLinkedRoute] = useState<BookingSubView | undefined>(undefined);

  // Booking draft state
  const defaultDate = useMemo(() => {
    if (tourBookingForm.date && /^\d{4}-\d{2}-\d{2}$/.test(tourBookingForm.date)) {
      return tourBookingForm.date;
    }
    return shiftDateKey(toLocalDateKey(new Date()), 7);
  }, [tourBookingForm.date]);

  const [service, setService] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(tourBookingForm.time || '20:00');
  const [budget, setBudget] = useState('');
  const [city, setCity] = useState('');
  const [venue, setVenue] = useState('');
  const [contactName, setContactName] = useState(currentUser?.displayName || '');
  const [contactEmail, setContactEmail] = useState(currentUser?.email || '');
  const [notes, setNotes] = useState('');
  const [theme, setTheme] = useState<CardThemeId>('emerald');

  // Calendar view month for date picker
  const [calMonth, setCalMonth] = useState<Date>(() => {
    const [y, m] = defaultDate.split('-').map(Number);
    return new Date(y || new Date().getFullYear(), (m || 1) - 1, 1);
  });

  // Validation hint & submit state
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serviceGroupTab, setServiceGroupTab] = useState<'all' | BookMeGroupId>('all');
  const [serviceSearch, setServiceSearch] = useState('');

  // Active receipt / inspected saved booking
  const [activeReceipt, setActiveReceipt] = useState<CrumpleReceiptData | null>(null);
  const [selectedSavedCard, setSelectedSavedCard] = useState<SavedBookingCard | null>(null);

  useEffect(() => {
    if (currentUser?.displayName && !contactName) {
      setContactName(currentUser.displayName);
    }
    if (currentUser?.email && !contactEmail) {
      setContactEmail(currentUser.email);
    }
  }, [currentUser, contactName, contactEmail]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedBookings));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedBookings]);

  const openBlankComposer = () => {
    playIpodSound('select');
    const nextDate = shiftDateKey(toLocalDateKey(new Date()), 7);
    setService('');
    setDate(nextDate);
    setTime('20:00');
    setBudget('');
    setCity('');
    setVenue('');
    setNotes('');
    setTheme('emerald');
    setLinkedRoute(undefined);
    setHintMessage(null);
    const [y, m] = nextDate.split('-').map(Number);
    setCalMonth(new Date(y, m - 1, 1));
    setStep('overview');
    setSheetOpen(true);
  };

  useEffect(() => {
    if (externalQuickBookNonce > 0) {
      openBlankComposer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalQuickBookNonce]);

  const openPresetComposer = (preset: QuickPresetTile) => {
    playIpodSound('select');
    const nextDate = shiftDateKey(toLocalDateKey(new Date()), 7);
    setService(preset.serviceValue);
    setDate(nextDate);
    setTime('20:00');
    setBudget('');
    setCity(preset.defaultCity);
    setVenue('');
    setNotes('');
    setTheme(preset.theme);
    setLinkedRoute(preset.routeTo);
    setHintMessage(null);
    const [y, m] = nextDate.split('-').map(Number);
    setCalMonth(new Date(y, m - 1, 1));
    setStep('overview');
    setSheetOpen(true);
  };

  const handleShuffleIdea = () => {
    playIpodSound('click');
    const others = FULL_BOOKING_SERVICES.filter((item) => item.label !== service && item.value !== service);
    const pick = others[Math.floor(Math.random() * others.length)] || FULL_BOOKING_SERVICES[0];
    if (!pick) return;
    setService(pick.label);
    setLinkedRoute(pick.routeTo);
  };

  const handleJumpQuickDate = (daysAhead: number) => {
    playIpodSound('click');
    const targetKey = shiftDateKey(toLocalDateKey(new Date()), daysAhead);
    setDate(targetKey);
    const [y, m] = targetKey.split('-').map(Number);
    setCalMonth(new Date(y, m - 1, 1));
  };

  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey: key, dayNum: d });
    }
    return cells;
  }, [calMonth]);

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const selectedSlotStatus = availabilityByDate[date]?.status;

  const handleSubmitBooking = async () => {
    const cleanService = service.trim();
    if (!cleanService) {
      setHintMessage('Pick what you want to book first.');
      setStep('service');
      return;
    }

    const formattedBudget = formatCustomerBudget(budget);
    if (!formattedBudget) {
      setHintMessage('Enter your budget so we can review your booking.');
      setStep('budget');
      return;
    }

    const finalName = contactName.trim() || currentUser?.displayName || '';
    const finalEmail = contactEmail.trim() || currentUser?.email || '';
    if (!finalName || !finalEmail) {
      setHintMessage('Add your name and email so we can confirm.');
      setStep('details');
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    setHintMessage(null);

    try {
      const cleanCity = city.trim() || 'Remote / TBD';
      const cleanVenue = venue.trim() || 'Direct Booking';
      const cleanBudget = formattedBudget;

      const refId = await submitEventTicketBooking({
        tourId: `book-me-${date}`,
        eventTitle: `Book Me: ${cleanService} @ ${cleanVenue} (${date})`,
        city: cleanCity,
        fullName: finalName,
        email: finalEmail,
        ticketTier: `${cleanService} · Budget: ${cleanBudget}`,
        quantity: 1,
        notes: `Start: ${time || '20:00'} | ${notes.trim() || 'Simple Book Me request'}`,
      });

      playIpodSound('confirm');

      // Sync shared form state for consistency with TourModal
      setTourBookingForm((prev) => ({
        ...prev,
        type: cleanService,
        city: cleanCity,
        venue: cleanVenue,
        date,
        time: time || '20:00',
        notes: notes.trim(),
      }));

      const newCard: SavedBookingCard = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        refId,
        service: cleanService,
        date,
        time: time || '20:00',
        budget: cleanBudget,
        city: cleanCity,
        venue: cleanVenue,
        name: finalName,
        email: finalEmail,
        notes: notes.trim(),
        theme,
        createdAt: Date.now(),
      };

      setSavedBookings((prev) => [newCard, ...prev].slice(0, 12));
      setSheetOpen(false);
      setActiveReceipt({
        receiptNumber: refId,
        title: 'BOOKING REQUEST SENT',
        category: cleanService,
        customerName: finalName,
        customerEmail: finalEmail,
        dateLabel: `${formatFriendlyDate(date)} · ${formatTime12h(time)}`,
        items: [
          {
            label: cleanService,
            detail: `${cleanCity}${venue.trim() ? ` · ${venue.trim()}` : ''}`,
            amount: cleanBudget,
          },
        ],
        totalLabel: 'BUDGET',
        totalAmount: cleanBudget,
        statusLabel: 'Logged & Sent to Management',
        notes: notes.trim() || undefined,
      });
    } catch {
      setHintMessage('Could not send right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const triggerCalendarHoldForCard = (card: SavedBookingCard) => {
    playIpodSound('select');
    const { startISO, endISO } = buildSafeISODateTime(card.date, card.time || '20:00', 180);
    setPendingBooking({
      type: 'tour',
      summary: `Book Me: ${card.service} (${card.city})`,
      description: `Booking Reference: ${card.refId}\nService: ${card.service}\nBudget: ${card.budget}\nLocation: ${card.venue}, ${card.city}\nNotes: ${card.notes || 'Direct request'}\nContact: ${BIZ_CONTACT.email}`,
      location: card.venue !== 'Direct Booking' ? `${card.venue}, ${card.city}` : card.city,
      startDateTime: startISO,
      endDateTime: endISO,
      displayDate: card.date,
      displayTime: `${formatTime12h(card.time)} (3 hrs)`,
      attendeeEmail: card.email || currentUser?.email || undefined,
    });
    setSelectedSavedCard(null);
  };

  const activeTheme = THEME_MAP[theme] || CARD_THEMES[0];
  const locationSummary = city.trim()
    ? venue.trim()
      ? `${city.trim()} · ${venue.trim()}`
      : city.trim()
    : contactName.trim() || currentUser?.displayName
      ? `${contactName.trim() || currentUser?.displayName} · Add city`
      : 'Add city & contact';

  const handleOpenFolder = (folderId: BookMeGroupId) => {
    playIpodSound('select');
    onOpenFolder?.(folderId);
  };

  return (
    <>
      {/* ================================================================== */}
      {/* SINGLE BOOK ME HUB: BIG FOLDER (QUICK BOOKING · 5 FOLDERS · LIST)  */}
      {/* ================================================================== */}
      <div
        className="relative rounded-[26px] overflow-hidden p-4 sm:p-6 pb-20 sm:pb-7 animate-fadeIn border border-white/10"
        style={{
          background:
            'radial-gradient(circle at 50% 10%, #24211D 0%, #141311 62%, #0B0A09 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 22px 52px rgba(0,0,0,0.48)',
        }}
      >
        {/* Receipt Confirmation (shown right after a Quick Booking succeeds) */}
        {activeReceipt && (
          <div className="mb-5">
            <CrumpleReceipt
              receipt={activeReceipt}
              actionLabel="Done"
              onAction={() => setActiveReceipt(null)}
            />
          </div>
        )}

        {/* 3D Big Manila Folder with 5 Sorted Colored Index Tabs + Colored Service Pages Inside */}
        <div
          className="relative mt-2 max-w-[680px] mx-auto"
          style={{
            paddingTop: `${SORTED_FOLDER_SECTIONS.frontPocketTopPx}px`,
            perspective: '1200px',
          }}
        >
          {/* Layer 0: Rear Big Manila Folder Back Wall (Encloses All Colored Tabs & Service Pages Inside) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1 sm:inset-x-1.5 top-[12px] -bottom-2 rounded-[26px] z-0"
            style={{
              backgroundColor: '#A9804E',
              backgroundImage:
                'radial-gradient(rgba(60, 34, 14, 0.14) 0.75px, transparent 0.75px), linear-gradient(180deg, #BA915E 0%, #9A7141 42%, #7A562F 100%)',
              backgroundSize: '16px 16px, 100% 100%',
              borderTop: '1.5px solid rgba(255, 240, 210, 0.42)',
              borderLeft: '1px solid rgba(255, 236, 204, 0.25)',
              borderRight: '1px solid rgba(58, 34, 14, 0.45)',
              boxShadow: 'inset 0 2px 6px rgba(255, 245, 224, 0.2), 0 28px 54px rgba(0, 0, 0, 0.62)',
            }}
          >
            {/* Classic Top-Left Manila Back-Flap Ear */}
            <div
              className="absolute -top-3.5 left-4 h-4 w-32 sm:w-44 rounded-t-xl flex items-center px-3"
              style={{
                background: 'linear-gradient(180deg, #C79F6B 0%, #B78E5B 100%)',
                borderTop: '1.5px solid rgba(255, 244, 220, 0.5)',
                borderLeft: '1px solid rgba(255, 240, 210, 0.32)',
                borderRight: '1px solid rgba(72, 43, 18, 0.35)',
              }}
            >
              <span className="text-[8.5px] sm:text-[9px] font-mono font-bold tracking-[0.12em] uppercase text-[#3A220D]/85 truncate">
                Sorted Tabs · 2→14 Pages
              </span>
            </div>
            {/* Inner Dark Folder Well Shadow Behind the Colored Divider & Page Stack */}
            <div className="absolute inset-x-2 top-2 bottom-2 rounded-[20px] bg-black/22 shadow-[inset_0_8px_18px_rgba(0,0,0,0.42)]" />
          </div>

          {/* Layers 1–5: Sorted Colored Index Tabs, Each Followed by Its Exact Colored Quantity of Service Pages */}
          <div role="group" aria-label="Sorted Colored Index Tabs and Service Pages">
            {SORTED_FOLDER_SECTIONS.sections.map((section) => {
              const { group, items, count, idx, pageStepPx, dividerTopPx, tabTopPx, firstPageTopPx, tabLeft, tabWidth } =
                section;
              const tabStyle = FOLDER_STRIP_COLORS[group.id];
              const isHovered = hoveredFolderId === group.id;
              const baseZ = 10 + idx * 20;

              return (
                <div key={group.id} className="pointer-events-none">
                  {/* 1. Colored Index Tab Ear + Divider Sheet */}
                  <motion.div
                    animate={{ y: isHovered ? -8 : 0 }}
                    transition={{ type: 'spring', stiffness: 430, damping: 26 }}
                    style={{
                      top: `${tabTopPx}px`,
                      zIndex: baseZ,
                    }}
                    className="pointer-events-none absolute inset-x-3 sm:inset-x-4 h-[78px]"
                  >
                    {/* Sculpted Index-Tab Ear (Staggered Left-to-Right in Sorted Service Count Order) */}
                    <button
                      type="button"
                      onClick={() => handleOpenFolder(group.id)}
                      onMouseEnter={() => setHoveredFolderId(group.id)}
                      onMouseLeave={() =>
                        setHoveredFolderId((prev) => (prev === group.id ? null : prev))
                      }
                      onFocus={() => setHoveredFolderId(group.id)}
                      onBlur={() =>
                        setHoveredFolderId((prev) => (prev === group.id ? null : prev))
                      }
                      aria-label={`Open ${group.label} index tab (${count} colored service pages)`}
                      style={{
                        left: tabLeft,
                        width: tabWidth,
                        background: tabStyle.gradient,
                        borderTop: `1.5px solid ${tabStyle.edge}`,
                        borderLeft: `1px solid ${tabStyle.edge}`,
                        borderRight: '1px solid rgba(0, 0, 0, 0.28)',
                        boxShadow:
                          'inset 0 1px 0 rgba(255,255,255,0.45), 0 -3px 10px rgba(0,0,0,0.34)',
                      }}
                      className="pointer-events-auto absolute top-0 h-[27px] rounded-t-[10px] sm:rounded-t-[12px] px-1.5 sm:px-2.5 flex items-center justify-between gap-1 text-white cursor-pointer overflow-hidden focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-white/30 to-transparent"
                      />
                      <span className="relative z-10 text-[9px] sm:text-[10.5px] font-extrabold leading-none truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">
                        <span className="sm:hidden">{tabStyle.shortLabel}</span>
                        <span className="hidden sm:inline">{tabStyle.label}</span>
                      </span>
                      <span className="relative z-10 text-[9px] sm:text-[10px] font-mono font-extrabold text-white/95 bg-black/22 px-1 py-[1px] rounded tabular-nums shrink-0 leading-none">
                        {count}
                      </span>
                    </button>

                    {/* Full-Width Colored Index Divider Bar */}
                    <button
                      type="button"
                      onClick={() => handleOpenFolder(group.id)}
                      onMouseEnter={() => setHoveredFolderId(group.id)}
                      onMouseLeave={() =>
                        setHoveredFolderId((prev) => (prev === group.id ? null : prev))
                      }
                      tabIndex={-1}
                      aria-hidden="true"
                      style={{
                        top: `${dividerTopPx - tabTopPx}px`,
                        background: tabStyle.gradient,
                        borderTop: `1.5px solid ${tabStyle.edge}`,
                        borderLeft: `1px solid ${tabStyle.edge}`,
                        borderRight: '1px solid rgba(0, 0, 0, 0.3)',
                        boxShadow:
                          'inset 0 1px 0 rgba(255,255,255,0.35), 0 -3px 10px rgba(0,0,0,0.34)',
                      }}
                      className="pointer-events-auto absolute inset-x-0 bottom-0 rounded-t-[12px] cursor-pointer overflow-hidden"
                    >
                      <span className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-b from-white/25 to-transparent" />
                    </button>
                  </motion.div>

                  {/* 2. Exact Colored Quantity of Service Pages Filed Directly Under This Index Tab */}
                  {items.map((preset, pageIdx) => {
                    const pageTop = firstPageTopPx + pageIdx * pageStepPx;
                    const isEven = pageIdx % 2 === 0;
                    return (
                      <motion.button
                        key={preset.value}
                        type="button"
                        onClick={() => handleOpenFolder(group.id)}
                        onMouseEnter={() => setHoveredFolderId(group.id)}
                        onMouseLeave={() =>
                          setHoveredFolderId((prev) => (prev === group.id ? null : prev))
                        }
                        tabIndex={-1}
                        title={`${tabStyle.label} · Page ${pageIdx + 1}/${count}: ${preset.label}`}
                        aria-label={`${tabStyle.label} page ${pageIdx + 1} of ${count}: ${preset.label}`}
                        animate={{
                          y: isHovered ? -5 - Math.min(pageIdx, 5) * 0.6 : 0,
                        }}
                        transition={{ type: 'spring', stiffness: 430, damping: 27 }}
                        style={{
                          top: `${pageTop}px`,
                          zIndex: baseZ + 1 + pageIdx,
                          background: isEven
                            ? `linear-gradient(180deg, ${tabStyle.pageRim} 0%, ${tabStyle.pageLight} 24%, ${tabStyle.pageMid} 100%)`
                            : `linear-gradient(180deg, ${tabStyle.pageLight} 0%, ${tabStyle.pageMid} 42%, ${tabStyle.tab} 100%)`,
                          borderTop: `1px solid ${tabStyle.pageRim}`,
                          borderLeft: `1px solid ${tabStyle.edge}`,
                          borderRight: `1px solid ${tabStyle.pageShadow}`,
                          boxShadow: `0 -1.5px 2px ${tabStyle.pageShadow}, inset 0 1px 0 rgba(255,255,255,0.55)`,
                        }}
                        className="pointer-events-auto absolute inset-x-[15px] sm:inset-x-[20px] h-[30px] rounded-t-[8px] cursor-pointer overflow-hidden"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-white/55"
                        />
                      </motion.button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Tactile Silver Paperclip & Chrome Binder Clip Hardware on the Front Flap */}
          <SilverPaperclipSvg
            className="absolute right-7 sm:right-12 w-7 sm:w-8 h-14 sm:h-16 z-[130] -rotate-[7deg]"
            style={{ top: `${SORTED_FOLDER_SECTIONS.frontPocketTopPx - 18}px` }}
          />
          <ChromeBinderClipSvg
            className="hidden sm:block absolute -right-5 w-14 h-12 z-[130] rotate-[4deg]"
            style={{ top: `${SORTED_FOLDER_SECTIONS.frontPocketTopPx + 42}px` }}
          />

          {/* Front Layer: Sculpted 3D Big Manila Folder Front Pocket Cover */}
          <div
            className="relative z-[120] rounded-[24px] p-5 sm:p-7 text-[#1E140B] overflow-hidden"
            style={{
              backgroundColor: '#CFA874',
              backgroundImage:
                'radial-gradient(rgba(72, 43, 18, 0.11) 0.75px, transparent 0.75px), radial-gradient(rgba(255, 244, 222, 0.17) 0.65px, transparent 0.65px), linear-gradient(155deg, #E2C59B 0%, #D0A974 48%, #B98E57 100%)',
              backgroundSize: '15px 15px, 24px 24px, 100% 100%',
              backgroundPosition: '0 0, 8px 10px, 0 0',
              borderTop: '1.5px solid rgba(255, 248, 232, 0.68)',
              borderLeft: '1px solid rgba(255, 244, 224, 0.42)',
              borderRight: '1px solid rgba(90, 58, 28, 0.25)',
              borderBottom: '2px solid rgba(72, 43, 18, 0.35)',
              transform: 'rotateX(-2.2deg)',
              transformOrigin: 'bottom center',
              boxShadow:
                'inset 0 2px 0 rgba(255, 249, 236, 0.58), 0 -10px 24px rgba(0, 0, 0, 0.34), 0 24px 48px rgba(0, 0, 0, 0.52)',
            }}
          >
            {/* Embossed Front-Pocket Fold Crease */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-3.5 h-px bg-[#5C3D1E]/18"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-[15px] h-px bg-white/30"
            />

            <div className="relative z-10 space-y-4">
              {/* Quiet Metadata + Editorial Headline */}
              <div className="space-y-1 pr-8">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-[#4A311A]/85 tabular-nums">
                  <span>Quick Booking</span>
                  <span aria-hidden="true">·</span>
                  <span>5 Tabbed Folders</span>
                  <span aria-hidden="true">·</span>
                  <span>{FULL_BOOKING_SERVICES.length} Services</span>
                </div>
                <h2
                  className="text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#1A120A] leading-none"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  Book Me
                </h2>
                <p className="text-xs text-[#3B2614]/90 leading-relaxed pt-0.5">
                  Start Quick Booking below, pull a colored folder tab above, or open the Full List.
                </p>
              </div>

              {/* Quick Booking + Colored Book Me Cards Grid Directly on the Big Folder */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {/* + Quick Booking Tile — First Slot */}
                <button
                  type="button"
                  onClick={openBlankComposer}
                  aria-label="Start Quick Booking"
                  className="rounded-[20px] p-3.5 min-h-[120px] sm:min-h-[146px] flex flex-col items-center justify-center gap-1.5 bg-[#FAF7EE] hover:bg-white border-2 border-dashed border-[#3A2512]/35 hover:border-[#141311] text-[#141311] shadow-[0_8px_18px_rgba(38,22,8,0.16)] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-full bg-[#141311] text-white flex items-center justify-center shadow-xs">
                    <Plus className="w-5 h-5" strokeWidth={2.4} />
                  </span>
                  <span className="text-xs sm:text-[13px] font-bold text-[#141311]">
                    Quick Booking
                  </span>
                  <span className="text-[10.5px] text-[#78716C] tabular-nums">
                    All {FULL_BOOKING_SERVICES.length} services
                  </span>
                </button>

                {/* User's Saved Bookings */}
                {savedBookings.map((item) => {
                  const cardTheme = THEME_MAP[item.theme] || CARD_THEMES[0];
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      layout
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.22 }}
                      onClick={() => {
                        playIpodSound('click');
                        setSelectedSavedCard(item);
                      }}
                      className={`relative overflow-hidden rounded-[20px] ${cardTheme.bgClass} text-white p-3.5 sm:p-4 min-h-[120px] sm:min-h-[146px] flex flex-col justify-between text-left shadow-[0_10px_22px_rgba(20,19,17,0.22)] active:scale-[0.98] transition-transform cursor-pointer group`}
                    >
                      <CardPatternArtwork themeId={item.theme} />

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-wide text-white/90 tabular-nums">
                          {formatCountdownLabel(item.date)}
                        </span>
                        <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
                        </span>
                      </div>

                      <div className="relative z-10 mt-auto pt-3">
                        <div className="text-sm sm:text-[16px] font-bold leading-snug line-clamp-2">
                          {item.service}
                        </div>
                        <div className="text-[11px] text-white/85 mt-0.5 truncate tabular-nums">
                          {formatShortDateKey(item.date)} · {item.budget}
                        </div>
                      </div>
                    </motion.button>
                  );
                })}

                {/* All 6 Colored Quick Preset Booking Cards */}
                {QUICK_PRESET_TILES.map((preset) => {
                  const cardTheme = THEME_MAP[preset.theme];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => openPresetComposer(preset)}
                      className={`relative overflow-hidden rounded-[20px] ${cardTheme.bgClass} text-white p-3.5 sm:p-4 min-h-[120px] sm:min-h-[146px] flex flex-col justify-between text-left shadow-[0_10px_22px_rgba(20,19,17,0.22)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer`}
                    >
                      <CardPatternArtwork themeId={preset.theme} />

                      <div className="relative z-10 flex items-center justify-end">
                        <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                          <ArrowRight className="w-3.5 h-3.5 text-white" strokeWidth={2.3} />
                        </span>
                      </div>

                      <div className="relative z-10 mt-auto pt-3">
                        <div className="text-sm sm:text-[16px] font-bold leading-snug">
                          {preset.title}
                        </div>
                        <div className="text-[11px] text-white/85 mt-0.5 truncate">
                          {preset.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Option 3: Glossy Full List Button Below the Big Folder */}
        {onOpenFullList && (
          <div className="mt-5 max-w-[680px] mx-auto flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                playIpodSound('click');
                onOpenFullList();
              }}
              className="glossy-gold rounded-full min-h-[46px] px-6 py-2.5 text-sm font-bold tracking-tight inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
            >
              <List className="w-4 h-4 text-[#161006]" strokeWidth={2.4} />
              <span>Full List ({BOOK_ME_PRESETS.length})</span>
              <ArrowRight className="w-4 h-4 text-[#161006]/80" strokeWidth={2.4} />
            </button>
          </div>
        )}
      </div>

      {/* ================================================================== */}
      {/* CONVERSATIONAL INLINE-SENTENCE BOTTOM SHEET                        */}
      {/* ================================================================== */}
      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[3px] p-0 sm:p-4"
            onClick={() => setSheetOpen(false)}
          >
            <motion.div
              initial={{ y: 48, opacity: 0.92 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 48, opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-[460px] bg-white text-[#141311] rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_64px_rgba(0,0,0,0.34)] max-h-[88dvh] flex flex-col overflow-hidden"
            >
              {/* Mobile Grab Handle + Compact Top Row */}
              <div className="pt-3 px-5 pb-2 flex items-center justify-between shrink-0">
                {step !== 'overview' ? (
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setStep('overview');
                    }}
                    className="min-h-[44px] px-2 -ml-2 rounded-xl text-sm font-semibold text-[#57534E] hover:text-[#141311] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                ) : (
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C]">
                    Quick Booking
                  </span>
                )}

                <div className="w-9 h-1 rounded-full bg-black/15 sm:hidden" />

                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('click');
                    setSheetOpen(false);
                  }}
                  aria-label="Close booking sheet"
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-[#57534E] hover:text-[#141311] hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Sheet Body (extra bottom padding keeps CTA above mini player) */}
              <div className="px-5 sm:px-6 pb-20 sm:pb-6 pt-1 overflow-y-auto flex-1">
                {hintMessage && (
                  <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
                    {hintMessage}
                  </div>
                )}

                {/* STEP 0: CONVERSATIONAL SENTENCE OVERVIEW */}
                {step === 'overview' && (
                  <div className="space-y-4">
                    <div className="space-y-3 py-2 text-[22px] sm:text-[24px] leading-[1.45] font-semibold tracking-tight text-[#8C877F]">
                      {/* Line 1: Service */}
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span>Book</span>
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setStep('service');
                          }}
                          className={`text-left underline decoration-2 underline-offset-4 transition-colors cursor-pointer ${
                            service.trim()
                              ? 'text-[#141311] decoration-black/20 hover:decoration-[#141311]'
                              : 'text-[#A8A29E] decoration-black/15 hover:text-[#141311]'
                          }`}
                        >
                          {service.trim() || 'something'}
                        </button>
                      </div>

                      {/* Line 2: Date & Time */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>on</span>
                        <Calendar className="w-5 h-5 text-[#141311] shrink-0" strokeWidth={2.2} />
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setStep('date');
                          }}
                          className="text-left text-[#141311] underline decoration-2 decoration-black/20 hover:decoration-[#141311] underline-offset-4 cursor-pointer tabular-nums"
                        >
                          {formatFriendlyDate(date)} · {formatTime12h(time)}
                        </button>
                      </div>

                      {/* Line 3: Customer Budget */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>budget</span>
                        <Tag className="w-5 h-5 text-[#141311] shrink-0" strokeWidth={2.2} />
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setStep('budget');
                          }}
                          className={`text-left underline decoration-2 underline-offset-4 cursor-pointer tabular-nums transition-colors ${
                            formatCustomerBudget(budget)
                              ? 'text-[#141311] decoration-black/20 hover:decoration-[#141311]'
                              : 'text-[#A8A29E] decoration-black/15 hover:text-[#141311]'
                          }`}
                        >
                          {formatCustomerBudget(budget) || 'enter your budget'}
                        </button>
                      </div>

                      {/* Line 4: Location & Contact */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>in</span>
                        <MapPin className="w-5 h-5 text-[#141311] shrink-0" strokeWidth={2.2} />
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setStep('details');
                          }}
                          className={`text-left underline decoration-2 underline-offset-4 cursor-pointer ${
                            city.trim() && (contactEmail.trim() || currentUser?.email)
                              ? 'text-[#141311] decoration-black/20 hover:decoration-[#141311]'
                              : 'text-[#57534E] decoration-black/15 hover:text-[#141311]'
                          }`}
                        >
                          {locationSummary}
                        </button>
                      </div>

                      {/* Line 5: Card Style */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>card</span>
                        <Palette className="w-5 h-5 text-[#141311] shrink-0" strokeWidth={2.2} />
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setStep('style');
                          }}
                          className="inline-flex items-center gap-2 text-[#141311] underline decoration-2 decoration-black/20 hover:decoration-[#141311] underline-offset-4 cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded-full inline-block shrink-0 ${activeTheme.swatchClass}`}
                          />
                          <span>{activeTheme.name}</span>
                        </button>
                      </div>
                    </div>

                    {/* Subtle live date notice if date is already marked booked/pending */}
                    {(selectedSlotStatus === 'booked' || selectedSlotStatus === 'pending') && (
                      <div className="text-xs text-[#92400E] bg-[#FEF3C7]/75 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <span>
                          {formatShortDateKey(date)} is currently{' '}
                          <strong className="uppercase">{selectedSlotStatus}</strong> — you can pick another day or still request it.
                        </span>
                        <button
                          type="button"
                          onClick={() => setStep('date')}
                          className="font-bold underline whitespace-nowrap cursor-pointer"
                        >
                          Change
                        </button>
                      </div>
                    )}

                    {/* Optional direct jump to instant self-serve builder if applicable */}
                    {linkedRoute && (
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('select');
                          setSheetOpen(false);
                          navigateSubView(linkedRoute);
                        }}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5F4F0] hover:bg-[#ECEAE3] text-xs font-semibold text-[#44403C] flex items-center justify-between cursor-pointer transition-colors"
                      >
                        <span>
                          Want the full self-serve{' '}
                          {linkedRoute === 'radio-ads'
                            ? 'Radio Ads & Sponsor'
                            : linkedRoute === 'collab'
                              ? 'Collabs Studio'
                              : 'builder'}{' '}
                          instead?
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    )}

                    {/* Contact summary hint if missing email */}
                    {!(contactEmail.trim() || currentUser?.email) && (
                      <p className="text-xs text-[#78716C]">
                        Tap <strong className="text-[#141311]">Add city &amp; contact</strong> above to enter your name &amp; email, or press Send and we’ll prompt you.
                      </p>
                    )}

                    {/* Primary Submit CTA */}
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSubmitBooking}
                      className="w-full min-h-[52px] rounded-2xl bg-[#141311] hover:bg-[#292524] text-white font-semibold text-base flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(20,19,17,0.22)] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50 mt-2"
                    >
                      <span>{submitting ? 'Sending Booking...' : 'Send Booking'}</span>
                      {!submitting && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {/* STEP 1: FULL LIST OF ALL BOOK ME SERVICES */}
                {step === 'service' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-black/10 pb-2.5">
                      <span className="text-xl sm:text-2xl font-semibold text-[#8C877F]">Book</span>
                      <input
                        autoFocus
                        type="text"
                        value={service}
                        onChange={(e) => setService(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            setStep('overview');
                          }
                        }}
                        placeholder="anything..."
                        className="flex-1 min-w-0 text-xl sm:text-2xl font-semibold text-[#141311] placeholder:text-[#C7C3BA] bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleShuffleIdea}
                        aria-label="Shuffle booking service"
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F5F4F0] hover:bg-[#E7E5DF] flex items-center justify-center text-[#141311] cursor-pointer shrink-0 transition-colors"
                      >
                        <Shuffle className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Search & Category Filter for Full List of Book Me Services */}
                    <div className="space-y-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={serviceSearch}
                          onChange={(e) => setServiceSearch(e.target.value)}
                          placeholder={`Search all ${FULL_BOOKING_SERVICES.length} Book Me services...`}
                          aria-label="Search Book Me services"
                          className="w-full h-9 pl-8 pr-8 rounded-xl bg-[#F5F4F0] border border-black/10 text-xs font-medium text-[#141311] placeholder:text-[#78716C] focus:outline-none focus:border-[#141311]"
                        />
                        {serviceSearch && (
                          <button
                            type="button"
                            onClick={() => setServiceSearch('')}
                            aria-label="Clear service search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#141311] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                        {(
                          [
                            { id: 'all' as const, label: `All (${FULL_BOOKING_SERVICES.length})` },
                            { id: 'ads' as const, label: 'Ad Slots' },
                            { id: 'sponsorships' as const, label: 'Sponsors' },
                            { id: 'partnerships' as const, label: 'Partnerships' },
                            { id: 'collabs' as const, label: 'Collabs' },
                            { id: 'book-me' as const, label: 'Book Me' },
                          ]
                        ).map((tab) => {
                          const active = serviceGroupTab === tab.id && !serviceSearch.trim();
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                playIpodSound('click');
                                setServiceSearch('');
                                setServiceGroupTab(tab.id);
                              }}
                              className={`px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#141311] text-white'
                                  : 'bg-[#F5F4F0] hover:bg-[#ECEAE3] text-[#57534E]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Full Grouped List of All Book Me Services */}
                    <div className="space-y-4">
                      {(() => {
                        const q = serviceSearch.trim().toLowerCase();
                        const groupsToRender =
                          q || serviceGroupTab === 'all'
                            ? BOOK_ME_GROUPS
                            : BOOK_ME_GROUPS.filter((g) => g.id === serviceGroupTab);

                        const grouped = groupsToRender
                          .map((group) => ({
                            group,
                            items: FULL_BOOKING_SERVICES.filter((item) => {
                              if (item.group !== group.id) return false;
                              if (!q) return true;
                              return (
                                item.label.toLowerCase().includes(q) ||
                                item.value.toLowerCase().includes(q) ||
                                item.detail.toLowerCase().includes(q) ||
                                group.label.toLowerCase().includes(q)
                              );
                            }),
                          }))
                          .filter((entry) => entry.items.length > 0);

                        if (grouped.length === 0) {
                          return (
                            <div className="py-6 text-center text-xs text-[#78716C]">
                              No services match &ldquo;{serviceSearch}&rdquo; — type any custom service above and tap Done.
                            </div>
                          );
                        }

                        return grouped.map(({ group, items }) => (
                          <div key={group.id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
                              <span>
                                {group.code} · {group.label}
                              </span>
                              <span className="tabular-nums">{items.length}</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {items.map((preset) => {
                                const active =
                                  service === preset.label || service === preset.value;
                                return (
                                  <button
                                    key={preset.value}
                                    type="button"
                                    onClick={() => {
                                      playIpodSound('click');
                                      setService(preset.label);
                                      setLinkedRoute(preset.routeTo);
                                    }}
                                    className={`min-h-[52px] px-3 py-2 rounded-xl text-left transition-colors cursor-pointer flex flex-col justify-center ${
                                      active
                                        ? 'bg-[#141311] text-white'
                                        : 'bg-[#F5F4F0] hover:bg-[#ECEAE3] text-[#1C1917]'
                                    }`}
                                  >
                                    <span className="text-xs font-bold leading-snug">
                                      {preset.label}
                                    </span>
                                    <span
                                      className={`text-[10.5px] leading-snug line-clamp-1 mt-0.5 ${
                                        active ? 'text-white/75' : 'text-[#57534E]'
                                      }`}
                                    >
                                      {preset.detail}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ));
                      })()}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('select');
                        setStep('overview');
                      }}
                      className="w-full min-h-[50px] rounded-2xl bg-[#141311] hover:bg-[#292524] text-white font-semibold text-base cursor-pointer transition-colors"
                    >
                      Done
                    </button>
                  </div>
                )}

                {/* STEP 2: DATE & TIME PICKER (Matches 00:06–00:08 of video) */}
                {step === 'date' && (
                  <div className="space-y-4">
                    {/* Quick Date Buttons */}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'This Week', days: 3 },
                        { label: 'Next Week', days: 10 },
                        { label: 'Next Month', days: 30 },
                      ].map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() => handleJumpQuickDate(q.days)}
                          className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[#F5F4F0] hover:bg-[#ECEAE3] text-xs font-semibold text-[#1C1917] cursor-pointer transition-colors whitespace-nowrap"
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>

                    {/* Month Navigation */}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-base font-bold text-[#141311]">
                        {calMonth.toLocaleDateString('en-US', {
                          month: 'long',
                          year: 'numeric',
                        })}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Previous month"
                          onClick={() => {
                            playIpodSound('click');
                            setCalMonth(
                              new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1)
                            );
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#F5F4F0] flex items-center justify-center text-[#141311] cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next month"
                          onClick={() => {
                            playIpodSound('click');
                            setCalMonth(
                              new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1)
                            );
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#F5F4F0] flex items-center justify-center text-[#141311] cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Calendar Grid */}
                    <div>
                      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-[#78716C] mb-1.5">
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                          <div key={`${d}-${i}`} className="py-1">
                            {d}
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {calendarDays.map((cell, idx) => {
                          if (!cell.dateKey || !cell.dayNum) {
                            return <div key={`empty-${idx}`} className="h-10" />;
                          }
                          const isSelected = cell.dateKey === date;
                          const isPast = cell.dateKey < todayKey;
                          const slot = availabilityByDate[cell.dateKey];
                          const isBooked = slot?.status === 'booked' || slot?.status === 'blocked';
                          const isPending = slot?.status === 'pending';

                          return (
                            <button
                              key={cell.dateKey}
                              type="button"
                              disabled={isPast}
                              onClick={() => {
                                playIpodSound('click');
                                setDate(cell.dateKey!);
                              }}
                              className={`h-10 rounded-xl text-sm font-semibold tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                                isSelected
                                  ? 'bg-[#141311] text-white'
                                  : isBooked
                                    ? 'bg-[#FEE2E2]/70 text-[#991B1B] line-through'
                                    : isPending
                                      ? 'bg-[#FEF3C7] text-[#92400E]'
                                      : 'hover:bg-[#F5F4F0] text-[#141311]'
                              }`}
                            >
                              <span>{cell.dayNum}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Compact Time Row */}
                    <div className="pt-2 border-t border-black/8 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#57534E] inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Time</span>
                        </span>
                        <input
                          type="time"
                          value={time}
                          onChange={(e) => setTime(e.target.value)}
                          className="text-sm font-semibold text-[#141311] bg-[#F5F4F0] rounded-lg px-2.5 py-1.5 tabular-nums focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                        {TIME_SLOTS.map((slot) => (
                          <button
                            key={slot.value}
                            type="button"
                            onClick={() => {
                              playIpodSound('click');
                              setTime(slot.value);
                            }}
                            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer tabular-nums transition-colors ${
                              time === slot.value
                                ? 'bg-[#141311] text-white'
                                : 'bg-[#F5F4F0] hover:bg-[#ECEAE3] text-[#44403C]'
                            }`}
                          >
                            {slot.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {onOpenCalendar && (
                        <button
                          type="button"
                          onClick={() => {
                            setSheetOpen(false);
                            onOpenCalendar(date);
                          }}
                          className="min-h-[50px] px-4 rounded-2xl bg-[#F5F4F0] hover:bg-[#ECEAE3] text-[#141311] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <CalendarDays className="w-4 h-4" />
                          <span>Full Calendar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('select');
                          setStep('overview');
                        }}
                        className="flex-1 min-h-[50px] rounded-2xl bg-[#141311] hover:bg-[#292524] text-white font-semibold text-base cursor-pointer transition-colors"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: CUSTOMER-ENTERED BUDGET (No preset estimates) */}
                {step === 'budget' && (
                  <div className="space-y-5">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C]">
                        Your Budget
                      </div>
                      <p className="text-xs text-[#78716C]">
                        Enter the amount you’re offering for this booking.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 bg-[#F5F4F0] rounded-2xl px-4 py-3.5 border border-black/8 focus-within:ring-2 focus-within:ring-[#141311]/20">
                      <span className="text-2xl font-bold text-[#78716C] select-none">$</span>
                      <input
                        autoFocus
                        type="text"
                        inputMode="decimal"
                        value={budget.replace(/^\$/, '')}
                        onChange={(e) => {
                          setBudget(e.target.value);
                          if (hintMessage) setHintMessage(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            playIpodSound('select');
                            setStep('overview');
                          }
                        }}
                        placeholder="0"
                        className="w-full bg-transparent text-3xl font-bold text-[#141311] placeholder:text-[#C7C3BA] focus:outline-none tabular-nums"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('select');
                        setHintMessage(null);
                        setStep('overview');
                      }}
                      className="w-full min-h-[50px] rounded-2xl bg-[#141311] hover:bg-[#292524] text-white font-semibold text-base cursor-pointer transition-colors"
                    >
                      Done
                    </button>
                  </div>
                )}

                {/* STEP 4: LOCATION & CONTACT */}
                {step === 'details' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                        City or Remote
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Nashville, Atlanta, or Remote"
                        className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F5F4F0] text-base font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
                      />
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {CITY_QUICK_PICKS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              playIpodSound('click');
                              setCity(c);
                            }}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                              city === c
                                ? 'bg-[#141311] text-white'
                                : 'bg-[#F5F4F0] hover:bg-[#ECEAE3] text-[#44403C]'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                        Venue / Studio / Platform <span className="font-normal text-[#A8A29E]">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={venue}
                        onChange={(e) => setVenue(e.target.value)}
                        placeholder="Venue name, studio, or IG / Podcast"
                        className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F5F4F0] text-base font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                          Your Name / Brand *
                        </label>
                        <input
                          type="text"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Your name or brand"
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F5F4F0] text-base font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                          Email *
                        </label>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="you@domain.com"
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F5F4F0] text-base font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                        Quick Note <span className="font-normal text-[#A8A29E]">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Beat BPM, shoot concept, or call time..."
                        className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F5F4F0] text-base font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('select');
                        setHintMessage(null);
                        setStep('overview');
                      }}
                      className="w-full min-h-[50px] rounded-2xl bg-[#141311] hover:bg-[#292524] text-white font-semibold text-base cursor-pointer transition-colors"
                    >
                      Done
                    </button>
                  </div>
                )}

                {/* STEP 5: CARD STYLE PICKER (Matches 00:13–00:18 of video) */}
                {step === 'style' && (
                  <div className="space-y-5">
                    {/* Live Mini Bento Card Preview */}
                    <div
                      className={`relative overflow-hidden rounded-[22px] ${activeTheme.bgClass} text-white p-5 min-h-[144px] flex flex-col justify-between shadow-[0_12px_28px_rgba(20,19,17,0.18)]`}
                    >
                      <CardPatternArtwork themeId={theme} />
                      <div className="relative z-10 text-xs font-semibold text-white/90 tabular-nums">
                        {formatCountdownLabel(date)}
                      </div>
                      <div className="relative z-10 mt-6">
                        <div className="text-lg font-bold leading-snug">
                          {service.trim() || 'Your Booking'}
                        </div>
                        <div className="text-xs text-white/85 mt-1 tabular-nums">
                          {formatShortDateKey(date)}
                          {formatCustomerBudget(budget)
                            ? ` · ${formatCustomerBudget(budget)}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    {/* Swatch Selector */}
                    <div className="grid grid-cols-3 gap-2.5">
                      {CARD_THEMES.map((t) => {
                        const selected = theme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              playIpodSound('click');
                              setTheme(t.id);
                            }}
                            className={`min-h-[48px] px-3 py-2.5 rounded-xl flex items-center gap-2 text-xs font-semibold cursor-pointer transition-all ${
                              selected
                                ? 'bg-[#141311] text-white'
                                : 'bg-[#F5F4F0] hover:bg-[#ECEAE3] text-[#1C1917]'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full shrink-0 border border-white/30 ${t.swatchClass}`}
                            />
                            <span className="truncate">{t.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('select');
                        setStep('overview');
                      }}
                      className="w-full min-h-[50px] rounded-2xl bg-[#141311] hover:bg-[#292524] text-white font-semibold text-base cursor-pointer transition-colors"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================== */}
      {/* SAVED BOOKING DETAIL SHEET (When tapping a created card on board)  */}
      {/* ================================================================== */}
      <AnimatePresence>
        {selectedSavedCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[3px] p-0 sm:p-4"
            onClick={() => setSelectedSavedCard(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0.94 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-[420px] bg-white text-[#141311] rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_64px_rgba(0,0,0,0.34)] p-5 space-y-4"
            >
              <div
                className={`relative overflow-hidden rounded-[20px] ${(THEME_MAP[selectedSavedCard.theme] || CARD_THEMES[0]).bgClass} text-white p-5`}
              >
                <CardPatternArtwork themeId={selectedSavedCard.theme} />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/90 tabular-nums">
                    REF {selectedSavedCard.refId}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSavedCard(null)}
                    aria-label="Close booking details"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="relative z-10 mt-5">
                  <div className="text-xl font-bold">{selectedSavedCard.service}</div>
                  <div className="text-sm text-white/90 mt-1 tabular-nums">
                    {formatFriendlyDate(selectedSavedCard.date)} · {formatTime12h(selectedSavedCard.time)}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm px-1">
                <div className="flex items-center justify-between py-1.5 border-b border-black/8">
                  <span className="text-[#78716C]">Budget</span>
                  <span className="font-semibold text-[#141311] tabular-nums">
                    {selectedSavedCard.budget}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-black/8">
                  <span className="text-[#78716C]">Location</span>
                  <span className="font-semibold text-[#141311] truncate max-w-[220px]">
                    {selectedSavedCard.city}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-black/8">
                  <span className="text-[#78716C]">Booked By</span>
                  <span className="font-semibold text-[#141311] truncate max-w-[220px]">
                    {selectedSavedCard.name}
                  </span>
                </div>
                {selectedSavedCard.notes && (
                  <div className="pt-1 text-xs text-[#57534E]">
                    {selectedSavedCard.notes}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => triggerCalendarHoldForCard(selectedSavedCard)}
                  className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#141311] hover:bg-[#292524] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Add to Calendar</span>
                </button>
                <button
                  type="button"
                  aria-label="Remove card from board"
                  onClick={() => {
                    playIpodSound('click');
                    setSavedBookings((prev) => prev.filter((b) => b.id !== selectedSavedCard.id));
                    setSelectedSavedCard(null);
                  }}
                  className="min-w-[48px] min-h-[48px] rounded-2xl bg-[#F5F4F0] hover:bg-[#FEE2E2] text-[#57534E] hover:text-[#991B1B] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
