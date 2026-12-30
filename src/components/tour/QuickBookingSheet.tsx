import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import type { User as FirebaseUser } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  MapPin,
  Palette,
  Search,
  Shuffle,
  Tag,
  X,
} from 'lucide-react';
import { cashAppLink } from '../../config/advertise';
import { submitEventTicketBooking } from '../../services/community';
import {
  createUgcTransfer,
  MAX_TRANSFER_USD,
  MIN_TRANSFER_USD,
} from '../../services/ugcTransfers';
import type { BookingAvailabilitySlot, UgcTransfer } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import type { CrumpleReceiptData } from '../CrumpleReceipt';
import { formatShortDateKey, shiftDateKey, toLocalDateKey } from './bookingDates';
import { cardHex } from './cardColors';
import { BOOK_ME_GROUPS, BOOK_ME_PRESETS } from './bookingPresets';
import type { BookingSubView, BookMeGroupId } from './types';

export type CardThemeId = 'emerald' | 'cobalt' | 'terracotta' | 'plum' | 'ochre' | 'charcoal';
type EditorStep = 'overview' | 'service' | 'date' | 'budget' | 'details' | 'style' | 'pay';

function parseQuickBudgetUsd(raw: string): number {
  const num = Number(raw.replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) && num >= 1 ? Math.round(num * 100) / 100 : 0;
}

export interface CardTheme {
  id: CardThemeId;
  name: string;
  bgClass: string;
  swatchClass: string;
  accentHex: string;
}

export const CARD_THEMES: CardTheme[] = [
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

export const THEME_MAP: Record<CardThemeId, CardTheme> = CARD_THEMES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CardThemeId, CardTheme>
);

export const GROUP_TO_CARD_THEME: Record<BookMeGroupId, CardThemeId> = {
  ads: 'terracotta',
  sponsorships: 'ochre',
  partnerships: 'plum',
  collabs: 'cobalt',
  'book-me': 'emerald',
};

export const FULL_BOOKING_SERVICES = BOOK_ME_PRESETS.filter(
  (item) => item.value !== '__OPEN_LIVE_CALENDAR__'
);

const TIME_SLOTS = [
  { value: '12:00', label: '12:00 PM' },
  { value: '15:00', label: '3:00 PM' },
  { value: '18:00', label: '6:00 PM' },
  { value: '20:00', label: '8:00 PM' },
  { value: '22:00', label: '10:00 PM' },
];

const CITY_QUICK_PICKS = ['Remote', 'Nashville', 'Atlanta', 'Los Angeles', 'New York'];

export const QUICK_BOOKING_STORAGE_KEY = 'wcb_simple_bookings_v1';

export interface SavedBookingCard {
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

export function loadSavedBookings(): SavedBookingCard[] {
  try {
    const raw = window.localStorage.getItem(QUICK_BOOKING_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 12);
  } catch {
    return [];
  }
}

export function formatCustomerBudget(raw: string): string {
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

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = (time24 || '20:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h)) return '8:00 PM';
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(Number.isFinite(m) ? m : 0).padStart(2, '0')} ${suffix}`;
}

export function formatCountdownLabel(dateKey: string): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(target.getTime())) return dateKey;
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays > 1 && diffDays <= 45) return `In ${diffDays} days`;
  return formatShortDateKey(dateKey);
}

export function formatFriendlyDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(dt.getTime())) return dateKey;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function CardPatternArtwork({ themeId }: { themeId: CardThemeId }) {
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

export interface QuickBookingLaunchPayload {
  nonce: number;
  service?: string;
  city?: string;
  venue?: string;
  date?: string;
  group?: BookMeGroupId;
  routeTo?: BookingSubView;
}

/** What the customer has filled in so far, for showing somewhere else while they type. */
export interface QuickBookingDraft {
  service: string;
  when: string;
  budget: string;
  where: string;
  name: string;
  notes: string;
  sent: boolean;
  /** The colour of the card they've picked */
  cardHex: string;
  /** The saved card, once it's sent */
  cardId: string | null;
}

export interface QuickBookingSheetProps {
  launch: QuickBookingLaunchPayload | null;
  onClose: () => void;
  availabilityByDate: Record<string, BookingAvailabilitySlot>;
  currentUser: FirebaseUser | null;
  navigateSubView?: (next: BookingSubView) => void;
  onOpenCalendar?: (dateKey?: string) => void;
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
  onBookingCreated: (card: SavedBookingCard, receipt: CrumpleReceiptData) => void;
  onDraftChange?: (draft: QuickBookingDraft) => void;
  /** Leaves the page behind in view, and keeps the form to the lower half (or the right side) */
  seeThrough?: boolean;
  /** See-through on a phone: how far iOS has scrolled for the keyboard, and how much is in sight above the form while answering */
  onRoomChange?: (room: { top: number; above: number | null }) => void;
}

export function QuickBookingSheet({
  launch,
  onClose,
  availabilityByDate,
  currentUser,
  onOpenCalendar,
  setTourBookingForm,
  tourBookingForm,
  onBookingCreated,
  onDraftChange,
  seeThrough = false,
  onRoomChange,
}: QuickBookingSheetProps) {
  const isOpen = Boolean(launch);
  const [step, setStep] = useState<EditorStep>('overview');
  const cardRef = useRef<HTMLDivElement | null>(null);
  /** What the phone's keyboard leaves of the screen, while it's up */
  const [aboveKeyboard, setAboveKeyboard] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const view = window.visualViewport;
    if (!seeThrough || !isOpen || !view) return;
    const look = () => {
      const up = window.innerWidth < 640 && window.innerHeight - view.height > 130;
      setAboveKeyboard((was) => {
        if (!up) return null;
        const next = { top: Math.round(view.offsetTop), height: Math.round(view.height) };
        return was && was.top === next.top && was.height === next.height ? was : next;
      });
    };
    look();
    view.addEventListener('resize', look);
    view.addEventListener('scroll', look);
    return () => {
      view.removeEventListener('resize', look);
      view.removeEventListener('scroll', look);
    };
  }, [seeThrough, isOpen]);

  const answering = step !== 'overview' && step !== 'pay';
  useEffect(() => {
    if (!onRoomChange || !isOpen) return;
    const card = cardRef.current;
    const top = aboveKeyboard?.top ?? 0;
    const tell = () => {
      const narrow = window.innerWidth < 640;
      const above = card && narrow && answering ? Math.round(card.getBoundingClientRect().top - top) : null;
      onRoomChange({ top, above: above && above > 60 ? above : null });
    };
    tell();
    if (!card || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(tell);
    watch.observe(card);
    return () => watch.disconnect();
  }, [onRoomChange, isOpen, answering, aboveKeyboard]);

  // Keep the box being typed in in sight once the form has shrunk to fit above the keyboard
  useEffect(() => {
    if (!aboveKeyboard) return;
    const field = document.activeElement;
    if (field instanceof HTMLElement && cardRef.current?.contains(field)) field.scrollIntoView({ block: 'nearest' });
  }, [aboveKeyboard]);

  const defaultDate = useMemo(() => {
    if (tourBookingForm.date && /^\d{4}-\d{2}-\d{2}$/.test(tourBookingForm.date)) {
      return tourBookingForm.date;
    }
    return shiftDateKey(toLocalDateKey(new Date()), 7);
  }, [tourBookingForm.date]);

  const [service, setService] = useState(launch?.service || '');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(tourBookingForm.time || '20:00');
  const [budget, setBudget] = useState('');
  const [city, setCity] = useState('');
  const [venue, setVenue] = useState('');
  const [contactName, setContactName] = useState(currentUser?.displayName || '');
  const [contactEmail, setContactEmail] = useState(currentUser?.email || '');
  const [notes, setNotes] = useState('');
  const [theme, setTheme] = useState<CardThemeId>('emerald');

  const [calMonth, setCalMonth] = useState<Date>(() => {
    const [y, m] = defaultDate.split('-').map(Number);
    return new Date(y || new Date().getFullYear(), (m || 1) - 1, 1);
  });

  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serviceGroupTab, setServiceGroupTab] = useState<'all' | BookMeGroupId>('all');
  const [serviceSearch, setServiceSearch] = useState('');

  // Step 2: Pay Mrbiggs717o directly after locking booking offer
  const [lockedBookingCard, setLockedBookingCard] = useState<SavedBookingCard | null>(null);
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payMemoInput, setPayMemoInput] = useState('');
  const [payingArtist, setPayingArtist] = useState(false);
  const [payArtistError, setPayArtistError] = useState<string | null>(null);
  const [paidArtistTransfer, setPaidArtistTransfer] = useState<UgcTransfer | null>(null);

  useEffect(() => {
    if (currentUser?.displayName && !contactName) {
      setContactName(currentUser.displayName);
    }
    if (currentUser?.email && !contactEmail) {
      setContactEmail(currentUser.email);
    }
  }, [currentUser, contactName, contactEmail]);

  // Initialize composer fields whenever a new launch payload arrives
  useEffect(() => {
    if (!launch) return;
    const nextDate =
      launch.date && /^\d{4}-\d{2}-\d{2}$/.test(launch.date)
        ? launch.date
        : shiftDateKey(toLocalDateKey(new Date()), 7);
    setService(launch.service || '');
    setDate(nextDate);
    setTime(tourBookingForm.time || '20:00');
    setBudget('');
    setCity(launch.city || '');
    setVenue(launch.venue || '');
    setNotes('');
    setTheme(launch.group ? GROUP_TO_CARD_THEME[launch.group] : 'emerald');
    setServiceGroupTab(launch.group || 'all');
    setServiceSearch('');
    setHintMessage(null);
    setLockedBookingCard(null);
    setPayAmountInput('');
    setPayMemoInput('');
    setPayArtistError(null);
    setPaidArtistTransfer(null);
    const [y, m] = nextDate.split('-').map(Number);
    setCalMonth(new Date(y || new Date().getFullYear(), (m || 1) - 1, 1));
    setStep('overview');
  }, [launch, tourBookingForm.time]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;
  useEffect(() => {
    if (!isOpen) return;
    onDraftChangeRef.current?.({
      service: service.trim(),
      when: `${formatFriendlyDate(date)}, ${formatTime12h(time)}`,
      budget: formatCustomerBudget(budget),
      where: [city.trim(), venue.trim()].filter(Boolean).join(', '),
      name: contactName.trim(),
      notes: notes.trim(),
      sent: step === 'pay',
      cardHex: cardHex(theme),
      cardId: step === 'pay' ? (lockedBookingCard?.id ?? null) : null,
    });
  }, [isOpen, service, date, time, budget, city, venue, contactName, notes, step, theme, lockedBookingCard]);

  const handleShuffleIdea = () => {
    playIpodSound('click');
    const others = FULL_BOOKING_SERVICES.filter(
      (item) => item.label !== service && item.value !== service
    );
    const pick = others[Math.floor(Math.random() * others.length)] || FULL_BOOKING_SERVICES[0];
    if (!pick) return;
    setService(pick.label);
    setTheme(GROUP_TO_CARD_THEME[pick.group]);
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

      const receipt: CrumpleReceiptData = {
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
      };

      onBookingCreated(newCard, receipt);
      const numericBudget = parseQuickBudgetUsd(budget);
      const depositUsd =
        numericBudget > 0
          ? Math.max(MIN_TRANSFER_USD, Math.round(numericBudget * 0.25 * 100) / 100)
          : 250;
      setLockedBookingCard(newCard);
      setPayAmountInput(String(depositUsd));
      setPayMemoInput(`Book Me: ${cleanService} (${date})`.slice(0, 150));
      setPayArtistError(null);
      setPaidArtistTransfer(null);
      setStep('pay');
    } catch {
      setHintMessage('Could not send right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayArtistStep2 = async () => {
    if (!lockedBookingCard || payingArtist) return;
    setPayArtistError(null);
    const amountUsd = parseQuickBudgetUsd(payAmountInput);
    if (!amountUsd || amountUsd < MIN_TRANSFER_USD || amountUsd > MAX_TRANSFER_USD) {
      setPayArtistError(
        `Enter an amount between $${MIN_TRANSFER_USD} and $${MAX_TRANSFER_USD.toLocaleString()}.`
      );
      return;
    }
    setPayingArtist(true);
    try {
      const slug = lockedBookingCard.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 26);
      const tx = await createUgcTransfer({
        transferType: 'pay',
        pledge: true,
        amountUsd,
        note: payMemoInput.trim() || `Book Me: ${lockedBookingCard.service}`,
        fromProfileId: `booker_${slug || 'client'}_${Date.now().toString(36).slice(-4)}`,
        fromName: lockedBookingCard.name,
        fromHandle: `@${(slug || 'client').slice(0, 20)}`,
        toProfileId: 'mrbiggs717o_artist',
        toName: 'Mrbiggs717o',
        toHandle: '@mrbiggs717o',
      });
      playIpodSound('confirm');
      setPaidArtistTransfer(tx);
    } catch (err) {
      setPayArtistError(
        err instanceof Error ? err.message : 'Could not log that pledge right now.'
      );
    } finally {
      setPayingArtist(false);
    }
  };

  const activeTheme = THEME_MAP[theme] || CARD_THEMES[0];
  const locationSummary = city.trim()
    ? venue.trim()
      ? `${city.trim()} · ${venue.trim()}`
      : city.trim()
    : contactName.trim() || currentUser?.displayName
      ? `${contactName.trim() || currentUser?.displayName} · Add city`
      : 'Add city & contact';

  const sheetContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className={`fixed inset-0 z-[160] flex items-end sm:items-center p-0 sm:p-4 ${
            seeThrough
              ? 'justify-center sm:justify-end sm:pr-[5vw] pointer-events-none'
              : 'justify-center bg-black/55 backdrop-blur-[3px]'
          }`}
          onClick={seeThrough ? undefined : onClose}
          style={aboveKeyboard ? { top: aboveKeyboard.top, bottom: 'auto', height: aboveKeyboard.height } : undefined}
        >
          <motion.div
            ref={cardRef}
            initial={{ y: 48, opacity: 0.92 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className={`pointer-events-auto w-full sm:max-w-[460px] bg-white text-[#141311] rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_64px_rgba(0,0,0,0.34)] flex flex-col overflow-hidden ${
              aboveKeyboard ? 'max-h-[48%]' : seeThrough ? 'max-h-[54dvh] sm:max-h-[88dvh]' : 'max-h-[88dvh]'
            }`}
          >
            {/* Grab Handle + Compact Top Row */}
            <div className={`px-5 flex ${seeThrough ? 'pt-1 sm:pt-3 sm:pb-2' : 'pt-3 pb-2'} items-center justify-between shrink-0`}>
              {step !== 'overview' && step !== 'pay' ? (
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
                  {step === 'pay' ? 'Step 2 · Pledge + Cash App' : 'Step 1 · Quick Booking'}
                </span>
              )}

              <div className="w-9 h-1 rounded-full bg-black/15 sm:hidden" />

              <button
                type="button"
                onClick={() => {
                  playIpodSound('click');
                  onClose();
                }}
                aria-label="Close booking sheet"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-[#57534E] hover:text-[#141311] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Sheet Body */}
            <div className={`px-5 sm:px-6 sm:pb-6 overflow-y-auto flex-1 ${seeThrough ? 'pb-[max(1rem,env(safe-area-inset-bottom))] sm:pt-1' : 'pt-1 pb-20'}`}>
              {hintMessage && (
                <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
                  {hintMessage}
                </div>
              )}

              {/* STEP 0: CONVERSATIONAL SENTENCE OVERVIEW */}
              {step === 'overview' && (
                <div className={seeThrough ? 'max-sm:space-y-2.5 sm:space-y-4' : 'space-y-4'}>
                  <div
                    className={`font-semibold tracking-tight text-[#8C877F] ${
                      seeThrough
                        ? // Runs on like a sentence on a phone, so Biggs stays in sight above it
                          'max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-2.5 max-sm:gap-y-0.5 max-sm:text-[18px] max-sm:leading-tight max-sm:[&_button]:py-1.5 sm:space-y-3 sm:py-2 sm:text-[24px] sm:leading-[1.45]'
                        : 'space-y-3 py-2 text-[22px] sm:text-[24px] leading-[1.45]'
                    }`}
                  >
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

                  {/* Contact summary hint if missing email */}
                  {!(contactEmail.trim() || currentUser?.email) && (
                    <p className={`text-xs text-[#78716C] ${seeThrough ? 'max-sm:hidden' : ''}`}>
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

              {/* STEP 1: SERVICE PICKER */}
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

                  {/* Search & Category Filter */}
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

                    <div className="flex flex-wrap items-center gap-1.5">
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
                            className={`px-2.5 py-1.5 min-h-[32px] rounded-lg text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
                          <div className="flex items-center justify-between text-[12px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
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
                                    setTheme(GROUP_TO_CARD_THEME[preset.group]);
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
                                    className={`text-[12px] leading-snug line-clamp-1 mt-0.5 ${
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

              {/* STEP 2: DATE & TIME PICKER */}
              {step === 'date' && (
                <div className="space-y-4">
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

                  <div>
                    <div className="grid grid-cols-7 text-center text-[13px] font-semibold text-[#78716C] mb-1.5">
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
                    <div className="flex flex-wrap items-center gap-1.5">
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
                          onClose();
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

              {/* STEP 3: CUSTOMER-ENTERED BUDGET */}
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
                      Venue / Studio / Platform{' '}
                      <span className="font-normal text-[#A8A29E]">(optional)</span>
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

              {/* STEP 5: CARD STYLE PICKER */}
              {step === 'style' && (
                <div className="space-y-5">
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
                        {formatCustomerBudget(budget) ? ` · ${formatCustomerBudget(budget)}` : ''}
                      </div>
                    </div>
                  </div>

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

              {/* STEP 6 (STEP 2 OF BOOKING): PAY MRBIGGS717O DIRECTLY */}
              {step === 'pay' && lockedBookingCard && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#F5F4F0] border border-black/8 p-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                        Step 1 Saved · Ref {lockedBookingCard.refId}
                      </div>
                      <div className="text-sm font-bold text-[#141311] truncate">
                        {lockedBookingCard.service}
                      </div>
                      <div className="text-xs text-[#57534E] truncate">
                        {formatFriendlyDate(lockedBookingCard.date)} · {lockedBookingCard.budget}
                      </div>
                    </div>
                  </div>

                  {paidArtistTransfer ? (
                    <div className="rounded-[22px] bg-[#062411] text-white border border-[#00D632]/40 p-6 text-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-[#00D632] text-[#052E16] mx-auto flex items-center justify-center">
                        <CheckCircle2 className="w-7 h-7" />
                      </div>
                      <div className="text-3xl font-black tabular-nums">
                        ${paidArtistTransfer.amountUsd.toLocaleString()}
                      </div>
                      <div className="text-sm font-bold text-emerald-200">
                        Pledge logged — not paid yet
                      </div>
                      <div className="text-xs text-white/75">
                        Booking is not locked until your Cash App payment to $thewclubbiggsllc is confirmed.
                      </div>
                      {paidArtistTransfer.note && (
                        <div className="text-xs text-white/75">{paidArtistTransfer.note}</div>
                      )}
                      <a
                        href={cashAppLink(paidArtistTransfer.amountUsd)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] font-black text-sm inline-flex items-center justify-center gap-1.5 no-underline"
                      >
                        <DollarSign className="w-5 h-5 stroke-[2.75]" />
                        {`Pay on Cash App · $${paidArtistTransfer.amountUsd.toLocaleString()}`}
                      </a>
                      <button
                        type="button"
                        onClick={onClose}
                        className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] font-black text-sm cursor-pointer transition-colors"
                      >
                        Done
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-[22px] bg-[#0B1220] text-white p-5 space-y-4">
                      <div className="text-center space-y-1">
                        <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[#00D632]">
                          Pledge, then pay Mrbiggs717o on Cash App
                        </div>
                        <p className="text-xs text-white/70">
                          Logging a pledge does not pay or lock anything — pay $thewclubbiggsllc on Cash App and the booking locks once confirmed.
                        </p>
                        <div className="inline-flex items-center justify-center gap-1 border-b border-white/15 pb-1">
                          <span className="text-3xl font-black text-[#00D632]">$</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={payAmountInput}
                            onChange={(e) => setPayAmountInput(e.target.value)}
                            aria-label="Booking payment amount in USD"
                            className="w-36 bg-transparent text-center text-4xl font-black text-white tabular-nums focus:outline-none"
                          />
                        </div>
                      </div>

                      {(() => {
                        const fullNum = parseQuickBudgetUsd(budget) || 1000;
                        const depNum = Math.max(
                          MIN_TRANSFER_USD,
                          Math.round(fullNum * 0.25 * 100) / 100
                        );
                        return (
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPayAmountInput(String(depNum))}
                              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer tabular-nums"
                            >
                              25% Deposit (${depNum.toLocaleString()})
                            </button>
                            <button
                              type="button"
                              onClick={() => setPayAmountInput(String(fullNum))}
                              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer tabular-nums"
                            >
                              Full (${fullNum.toLocaleString()})
                            </button>
                          </div>
                        );
                      })()}

                      <input
                        type="text"
                        maxLength={150}
                        value={payMemoInput}
                        onChange={(e) => setPayMemoInput(e.target.value)}
                        placeholder="For (booking memo)..."
                        className="w-full h-10 px-3.5 rounded-xl bg-white/10 border border-white/15 text-xs font-medium text-white placeholder:text-white/45 focus:outline-none focus:border-[#00D632]"
                      />

                      {payArtistError && (
                        <div className="text-xs font-semibold text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-xl px-3 py-2">
                          {payArtistError}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={payingArtist}
                        onClick={() => void handlePayArtistStep2()}
                        className="w-full min-h-[50px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] disabled:opacity-60 text-[#052E16] font-black text-base cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <DollarSign className="w-5 h-5 stroke-[2.75]" />
                        <span>
                          {payingArtist ? 'Logging Pledge...' : 'Log Pledge for Mrbiggs717o'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={onClose}
                        className="w-full py-2 text-xs font-semibold text-white/70 hover:text-white cursor-pointer"
                      >
                        Skip for Now · Pledge Later
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return sheetContent;
  return createPortal(sheetContent, document.body);
}
