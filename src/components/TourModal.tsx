/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  Check,
  Globe2,
} from 'lucide-react';

import {
  BIZ_CONTACT,
  RADIO_AD_PLANS,
  subscribeBookingAvailability,
  subscribeRadioAdSlots,
  subscribeSiteSponsors,
  subscribeTourCityRequests,
} from '../services/community';
import {
  BookingAvailabilitySlot,
  RadioAdSlot,
  RadioAdSlotAccent,
  RadioAdSlotPlan,
  SiteSponsor,
  SiteSponsorAccent,
  SiteSponsorTier,
  TourCityRequest,
} from '../types';

import { playIpodSound } from '../utils/ipodSounds';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';
import {
  type BookingSubView,
  type BookMeGroupId,
  type TourModalProps,
  type VirtualPlacementCadence,
} from './tour/types';
import {
  toLocalDateKey,
  shiftDateKey,
  countRangeDays,
  formatFlexibleDateSpan,
  mapDaysToSponsorTier,
} from './tour/bookingDates';
import { RADIO_PAYMENT_METHODS, VIRTUAL_CADENCE_META } from './tour/bookingPresets';
import { MenuView } from './tour/MenuView';
import { SimpleBookMeView } from './tour/SimpleBookMeView';
import { BookMeView } from './tour/BookMeView';
import { TicketsView } from './tour/TicketsView';
import { SponsorView } from './tour/SponsorView';
import { RadioAdsView } from './tour/RadioAdsView';
import { VirtualAmbassadorView } from './tour/VirtualAmbassadorView';
import { IrlAmbassadorView } from './tour/IrlAmbassadorView';
export { type BookingSubView } from './tour/types';

const Live3DTourGlobe = lazy(() =>
  import('./Live3DTourGlobe').then((m) => ({ default: m.Live3DTourGlobe }))
);

export function TourModal({
  currentUser,
  calendarSuccessEvent,
  setCalendarSuccessEvent,
  tourBookingForm,
  setTourBookingForm,
  setPendingBooking,
  onSignInCalendar,
  onCopyEmail,
  onOpenCalendar,
  onOpenMusicPlayer,
  onCloseModal,
  onSponsorPublished,
  onRadioAdPublished,
  initialSubView = 'menu',
  renderCollabsStudio,
  isOwnerAdmin = false,
  hasProfile = false,
  isVipMember = false,
  onOpenProfile,
  onOpenVipUpgrade,
}: TourModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [subView, setSubView] = useState<BookingSubView>(initialSubView);
  const [ticketSectionTab, setTicketSectionTab] = useState<'events' | 'city-request'>('events');
  const [availabilityByDate, setAvailabilityByDate] = useState<
    Record<string, BookingAvailabilitySlot>
  >({});
  const [bookMeHubView, setBookMeHubView] = useState<'intro-folder' | 'folder' | 'full-list'>(
    'intro-folder'
  );
  const [selectedMenuFolderId, setSelectedMenuFolderId] = useState<BookMeGroupId>('ads');
  const [activeGroupFilter, setActiveGroupFilter] = useState<'all' | BookMeGroupId>('all');
  const [serviceQuery, setServiceQuery] = useState('');
  const [serviceSort, setServiceSort] = useState<'featured' | 'az'>('featured');
  const [customShowName, setCustomShowName] = useState('');
  const [customShowEmail, setCustomShowEmail] = useState('');
  const [customShowPhone, setCustomShowPhone] = useState('');
  const [customShowBudget, setCustomShowBudget] = useState('');
  const [submittingCustomShow, setSubmittingCustomShow] = useState(false);
  const [customShowRef, setCustomShowRef] = useState<string | null>(null);
  const [bookMeReceipt, setBookMeReceipt] = useState<CrumpleReceiptData | null>(null);
  const [cityRequests, setCityRequests] = useState<TourCityRequest[]>([]);
  const [reqCity, setReqCity] = useState('');
  const [reqState, setReqState] = useState('');
  const [reqSong, setReqSong] = useState('');
  const [reqFanName, setReqFanName] = useState('');
  const [reqBudget, setReqBudget] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqSuccess, setReqSuccess] = useState<string | null>(null);
  const [tourStopReceipt, setTourStopReceipt] = useState<CrumpleReceiptData | null>(null);

  // Flexible Site & Brand Sponsorship state
  const [activeSponsors, setActiveSponsors] = useState<SiteSponsor[]>([]);
  const [sponsorPlacementZones, setSponsorPlacementZones] = useState<string[]>([
    'Main Page Top Frame',
  ]);
  const [sponsorCustomPlacement, setSponsorCustomPlacement] = useState('');
  const [sponsorStartDate, setSponsorStartDate] = useState(() => toLocalDateKey(new Date()));
  const [sponsorEndDate, setSponsorEndDate] = useState(() =>
    shiftDateKey(toLocalDateKey(new Date()), 2)
  );
  const [sponsorBrandName, setSponsorBrandName] = useState('');
  const [sponsorTagline, setSponsorTagline] = useState('');
  const [sponsorWebsiteUrl, setSponsorWebsiteUrl] = useState('');
  const [sponsorBadgeText, setSponsorBadgeText] = useState<string>('SPONSOR');
  const [sponsorAccentTone, setSponsorAccentTone] = useState<SiteSponsorAccent>('gold');
  const [sponsorLogoDataUrl, setSponsorLogoDataUrl] = useState<string>('');
  const [sponsorContactName, setSponsorContactName] = useState('');
  const [sponsorContactEmail, setSponsorContactEmail] = useState('');
  const [sponsorBudget, setSponsorBudget] = useState('');
  const [sponsorSubmitting, setSponsorSubmitting] = useState(false);
  const [sponsorReceipt, setSponsorReceipt] = useState<CrumpleReceiptData | null>(null);
  const sponsorLogoInputRef = useRef<HTMLInputElement | null>(null);

  const sponsorRangeDays = countRangeDays(sponsorStartDate, sponsorEndDate);
  const sponsorDateSpanLabel = formatFlexibleDateSpan(sponsorStartDate, sponsorEndDate);
  const sponsorSlotTier: SiteSponsorTier = mapDaysToSponsorTier(sponsorRangeDays);

  const sponsorPlacementSummary = [
    ...sponsorPlacementZones.filter((z) => z !== 'Custom Placement'),
    ...(sponsorPlacementZones.includes('Custom Placement') && sponsorCustomPlacement.trim()
      ? [sponsorCustomPlacement.trim()]
      : sponsorPlacementZones.includes('Custom Placement')
      ? ['Custom Placement']
      : []),
  ].join(' · ');

  // Flexible Ad Slots (Choose Placement · Day-to-Day · Hourly · Weekly) state
  const [activeRadioAds, setActiveRadioAds] = useState<RadioAdSlot[]>([]);
  const [radioPlacementZones, setRadioPlacementZones] = useState<string[]>(['Live Radio On-Air']);
  const [radioCustomPlacement, setRadioCustomPlacement] = useState('');
  const [radioStartDate, setRadioStartDate] = useState(() => toLocalDateKey(new Date()));
  const [radioEndDate, setRadioEndDate] = useState(() =>
    shiftDateKey(toLocalDateKey(new Date()), 2)
  );
  const [radioBrand, setRadioBrand] = useState('');
  const [radioCopy, setRadioCopy] = useState('');
  const [radioUrl, setRadioUrl] = useState('');
  const [radioPlan, setRadioPlan] = useState<RadioAdSlotPlan>('Daily');
  const [radioUnits, setRadioUnits] = useState<number>(3);
  const [radioBudgetInput, setRadioBudgetInput] = useState<string>('');
  const [radioAccent, setRadioAccent] = useState<RadioAdSlotAccent>('orange');
  const [radioPayment, setRadioPayment] =
    useState<(typeof RADIO_PAYMENT_METHODS)[number]>('Card');
  const [radioContactName, setRadioContactName] = useState('');
  const [radioContactEmail, setRadioContactEmail] = useState('');
  const [radioSubmitting, setRadioSubmitting] = useState(false);
  const [radioReceipt, setRadioReceipt] = useState<CrumpleReceiptData | null>(null);

  const radioPlacementSummary = [
    ...radioPlacementZones.filter((z) => z !== 'Custom Ad Spot'),
    ...(radioPlacementZones.includes('Custom Ad Spot') && radioCustomPlacement.trim()
      ? [radioCustomPlacement.trim()]
      : radioPlacementZones.includes('Custom Ad Spot')
      ? ['Custom Ad Spot']
      : []),
  ].join(' · ');

  const selectedRadioPlanMeta =
    RADIO_AD_PLANS.find((p) => p.id === radioPlan) || RADIO_AD_PLANS[0];
  const radioRangeDays = countRangeDays(radioStartDate, radioEndDate);
  const radioDateSpanLabel =
    radioPlan === 'Daily'
      ? formatFlexibleDateSpan(radioStartDate, radioEndDate)
      : `${radioStartDate || 'Today'} · ${Math.max(1, Math.min(selectedRadioPlanMeta.maxUnits, radioUnits))} ${
          Math.max(1, Math.min(selectedRadioPlanMeta.maxUnits, radioUnits)) === 1
            ? selectedRadioPlanMeta.unitLabel
            : selectedRadioPlanMeta.unitPlural
        }`;
  const clampedRadioUnits =
    radioPlan === 'Daily'
      ? Math.max(1, Math.min(24, radioRangeDays))
      : Math.max(1, Math.min(selectedRadioPlanMeta.maxUnits, radioUnits));
  const parsedRadioBudget = (() => {
    const cleaned = radioBudgetInput.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (!cleaned || !Number.isFinite(num) || num <= 0) return 0;
    return Math.min(50000, Math.round(num * 100) / 100);
  })();

  // 1. Virtual Brand Ambassador (Avatar Interactive Digital Closet Placement) state — Flexible Day-to-Day Schedule
  const [virtualClosetSlots, setVirtualClosetSlots] = useState<string[]>(['Outerwear / Jacket']);
  const [virtualCadence, setVirtualCadence] = useState<VirtualPlacementCadence>('Custom Dates');
  const [virtualDurationUnits, setVirtualDurationUnits] = useState<number>(3);
  const [virtualBrandName, setVirtualBrandName] = useState('');
  const [virtualProductName, setVirtualProductName] = useState('');
  const [virtualProductUrl, setVirtualProductUrl] = useState('');
  const [virtualFeeInput, setVirtualFeeInput] = useState('1500');
  const [virtualLaunchDate, setVirtualLaunchDate] = useState(() => toLocalDateKey(new Date()));
  const [virtualEndDate, setVirtualEndDate] = useState(() =>
    shiftDateKey(toLocalDateKey(new Date()), 2)
  );
  const [virtualContactName, setVirtualContactName] = useState('');
  const [virtualContactEmail, setVirtualContactEmail] = useState('');
  const [virtualNotes, setVirtualNotes] = useState('');
  const [virtualSubmitting, setVirtualSubmitting] = useState(false);
  const [virtualReceipt, setVirtualReceipt] = useState<CrumpleReceiptData | null>(null);

  const selectedVirtualCadenceMeta = VIRTUAL_CADENCE_META[virtualCadence];
  const clampedVirtualUnits = Math.max(
    1,
    Math.min(selectedVirtualCadenceMeta.maxUnits, virtualDurationUnits)
  );
  const customVirtualRangeDays = countRangeDays(virtualLaunchDate, virtualEndDate);
  const virtualDuration =
    virtualCadence === 'Custom Dates'
      ? formatFlexibleDateSpan(virtualLaunchDate, virtualEndDate)
      : `${clampedVirtualUnits}-${
          clampedVirtualUnits === 1
            ? selectedVirtualCadenceMeta.unitLabel
            : selectedVirtualCadenceMeta.unitPlural
        } Flexible Run`;

  const parsedVirtualFee = (() => {
    const cleaned = virtualFeeInput.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (!cleaned || !Number.isFinite(num) || num <= 0) return 0;
    return Math.min(250000, Math.round(num * 100) / 100);
  })();

  // 2. IRL Brand Ambassador (Real-World Styling, Shows & Appearances) state — Flexible Day-to-Day Dates
  const [irlChannels, setIrlChannels] = useState<string[]>(['Live Shows & Tour']);
  const [irlBrandName, setIrlBrandName] = useState('');
  const [irlProductName, setIrlProductName] = useState('');
  const [irlProductUrl, setIrlProductUrl] = useState('');
  const [irlFeeInput, setIrlFeeInput] = useState('2500');
  const [irlStartDate, setIrlStartDate] = useState(() => shiftDateKey(toLocalDateKey(new Date()), 3));
  const [irlEndDate, setIrlEndDate] = useState(() => shiftDateKey(toLocalDateKey(new Date()), 5));
  const [irlContactName, setIrlContactName] = useState('');
  const [irlContactEmail, setIrlContactEmail] = useState('');
  const [irlNotes, setIrlNotes] = useState('');
  const [irlSubmitting, setIrlSubmitting] = useState(false);
  const [irlReceipt, setIrlReceipt] = useState<CrumpleReceiptData | null>(null);

  const irlRangeDays = countRangeDays(irlStartDate, irlEndDate);
  const irlDuration = formatFlexibleDateSpan(irlStartDate, irlEndDate);

  const parsedIrlFee = (() => {
    const cleaned = irlFeeInput.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (!cleaned || !Number.isFinite(num) || num <= 0) return 0;
    return Math.min(250000, Math.round(num * 100) / 100);
  })();

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  useEffect(() => {
    const unsub = subscribeTourCityRequests(
      (list) => setCityRequests(list),
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeSiteSponsors(
      (list) => setActiveSponsors(list),
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeRadioAdSlots(
      (list) => setActiveRadioAds(list),
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeBookingAvailability(
      (map) => setAvailabilityByDate(map),
      () => {}
    );
    return () => unsub();
  }, []);

  const upcomingOpenDates = useMemo(() => {
    const dates: string[] = [];
    const cursor = new Date();
    for (let offset = 1; offset <= 45 && dates.length < 5; offset++) {
      const candidate = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + offset);
      const key = toLocalDateKey(candidate);
      const status = availabilityByDate[key]?.status || 'open';
      if (status === 'open') {
        dates.push(key);
      }
    }
    return dates;
  }, [availabilityByDate]);

  const globeScheduledStops = useMemo(() => {
    return Object.values(availabilityByDate)
      .filter(
        (slot) =>
          slot.status === 'booked' ||
          (slot.status === 'pending' && Boolean(slot.cityLabel?.trim()))
      )
      .map((slot) => ({
        id: `avail-${slot.dateKey}`,
        title:
          slot.publicNote ||
          (slot.status === 'booked' ? 'Confirmed Live Booking' : 'Pending Booking Request'),
        locationLabel: slot.cityLabel || 'Nashville, TN',
        cityLabel: slot.cityLabel || 'Nashville, TN',
        dateKey: slot.dateKey,
        status: (slot.status === 'booked' ? 'booked' : 'pending') as 'booked' | 'pending',
        categoryLabel: slot.status === 'booked' ? 'Confirmed Booking' : 'Pending Hold',
        description:
          slot.publicNote ||
          (slot.status === 'booked'
            ? 'Confirmed live appearance locked on the Live Calendar.'
            : `${slot.requestCount || 1} live booking request(s) logged for this date.`),
        requestCount: slot.requestCount,
      }));
  }, [availabilityByDate]);

  const handleSponsorLogoUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawData = typeof reader.result === 'string' ? reader.result : '';
      if (!rawData) return;
      const img = new Image();
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        if (compressed.length <= 85000) {
          setSponsorLogoDataUrl(compressed);
        }
      };
      img.src = rawData;
    };
    reader.readAsDataURL(file);
  };

  const navigateSubView = (next: BookingSubView) => {
    setSubView(next);
    const scrollParent = containerRef.current?.closest('.editorial-modal-surface');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const isTornPaperView =
    subView === 'book-me' ||
    subView === 'tickets' ||
    subView === 'sponsor' ||
    subView === 'radio-ads' ||
    subView === 'virtual-ambassador' ||
    subView === 'irl-ambassador';

  return (
    <div ref={containerRef} className="space-y-2.5 sm:space-y-3 animate-fadeIn">
      {/* Top Bar: Compact Single-Row Navigation & Calendar Utilities */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {subView === 'menu' && bookMeHubView === 'intro-folder' ? (
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-white/75 shrink-0">
            <Calendar className="w-3.5 h-3.5 text-[#E9DFC9] shrink-0" />
            <span className="font-medium tracking-wide whitespace-nowrap">
              Quick Booking · 5 Folders · Full List
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              playIpodSound('menu');
              if (subView !== 'menu') {
                navigateSubView('menu');
              } else {
                setBookMeHubView('intro-folder');
              }
            }}
            className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#F4F1EA] hover:bg-white text-[#1A1715] text-xs font-semibold shadow-sm border border-[#D8D1C4] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.3} />
            <span>Back to Book Me</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onOpenCalendar && (
            <button
              type="button"
              onClick={() => {
                playIpodSound('select');
                onOpenCalendar();
              }}
              className="px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-lg bg-[#F0C24B] hover:bg-[#F7D06A] border border-[#F0C24B] text-[#14110A] text-[13px] sm:text-[13px] font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <CalendarDays className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>Live Calendar</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playIpodSound('select');
              navigateSubView(subView === 'tour-map' ? 'menu' : 'tour-map');
            }}
            className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-lg border text-[13px] sm:text-[13px] font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              subView === 'tour-map'
                ? 'bg-white border-white text-[#14110A]'
                : 'bg-white/10 hover:bg-white/16 border-white/15 text-white/95'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>3D Tour Map</span>
          </button>
          {currentUser ? (
            <span className="text-[13px] sm:text-[13px] text-emerald-300 flex items-center gap-1 whitespace-nowrap">
              <Check className="w-3.5 h-3.5" />
              <span>Synced</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onSignInCalendar}
              className="px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-lg bg-white/10 hover:bg-white/16 border border-white/15 text-white/90 text-[13px] sm:text-[13px] font-medium cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Calendar className="w-3.5 h-3.5 text-[#E9DFC9]" strokeWidth={2.2} />
              <span>Connect</span>
            </button>
          )}
        </div>
      </div>

      {/* Calendar Hold Receipt (3D Crumple & Toss) */}
      {calendarSuccessEvent && (
        <div className="animate-fadeIn">
          <CrumpleReceipt
            receipt={{
              receiptNumber: `CAL-${Date.now().toString().slice(-6)}`,
              title: 'CALENDAR BOOKING HOLD',
              category: 'Google Calendar Hold',
              customerName: customShowName.trim() || currentUser?.displayName || 'Booking Client',
              customerEmail: customShowEmail.trim() || currentUser?.email || BIZ_CONTACT.email,
              dateLabel: new Date().toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }),
              items: [
                {
                  label: calendarSuccessEvent.summary || 'Scheduled Event Hold',
                  detail: 'Synced to Google Calendar',
                  amount: 'CONFIRMED',
                },
              ],
              totalLabel: 'HOLD STATUS',
              totalAmount: 'SYNCED',
              statusLabel: 'Event Added to Google Calendar',
            }}
            secondaryHref={calendarSuccessEvent.htmlLink}
            secondaryLabel="Open Calendar"
            actionLabel="Dismiss"
            onAction={() => setCalendarSuccessEvent(null)}
          />
        </div>
      )}

      {/* ==================================================================== */}
      {/* STEP 1: BIG FOLDER HUB (QUICK BOOKING · 5 FOLDERS · FULL LIST)       */}
      {/* ==================================================================== */}
      {subView === 'menu' && bookMeHubView === 'intro-folder' && (
        <SimpleBookMeView
          availabilityByDate={availabilityByDate}
          currentUser={currentUser}
          navigateSubView={navigateSubView}
          onOpenCalendar={onOpenCalendar}
          setPendingBooking={setPendingBooking}
          setTourBookingForm={setTourBookingForm}
          tourBookingForm={tourBookingForm}
          onOpenFolder={(folderId) => {
            setSelectedMenuFolderId(folderId);
            setBookMeHubView('folder');
          }}
          onOpenFullList={() => {
            setBookMeHubView('full-list');
          }}
        />
      )}

      {/* ==================================================================== */}
      {/* OPTION 2 (OPENED COLORED FOLDER) OR OPTION 3 (FULL LIST DIRECTORY)   */}
      {/* ==================================================================== */}
      {subView === 'menu' && (bookMeHubView === 'folder' || bookMeHubView === 'full-list') && (
        <MenuView
          mode={bookMeHubView}
          activeFolderId={selectedMenuFolderId}
          onSelectFolder={setSelectedMenuFolderId}
          activeGroupFilter={activeGroupFilter}
          navigateSubView={navigateSubView}
          onOpenCalendar={onOpenCalendar}
          serviceQuery={serviceQuery}
          serviceSort={serviceSort}
          setActiveGroupFilter={setActiveGroupFilter}
          setCustomShowRef={setCustomShowRef}
          setServiceQuery={setServiceQuery}
          setServiceSort={setServiceSort}
          setTourBookingForm={setTourBookingForm}
          upcomingOpenDates={upcomingOpenDates}
        />
      )}

      {/* ==================================================================== */}
      {/* STEP 2: CRINKLED BLUE-RULED TORN NOTEBOOK PAPER ON WOOD DESK         */}
      {/* ==================================================================== */}
      {subView === 'book-me' && (
        <BookMeView
          availabilityByDate={availabilityByDate}
          bookMeReceipt={bookMeReceipt}
          currentUser={currentUser}
          customShowBudget={customShowBudget}
          customShowEmail={customShowEmail}
          customShowName={customShowName}
          customShowPhone={customShowPhone}
          customShowRef={customShowRef}
          navigateSubView={navigateSubView}
          onOpenCalendar={onOpenCalendar}
          setBookMeReceipt={setBookMeReceipt}
          setCustomShowBudget={setCustomShowBudget}
          setCustomShowEmail={setCustomShowEmail}
          setCustomShowName={setCustomShowName}
          setCustomShowPhone={setCustomShowPhone}
          setCustomShowRef={setCustomShowRef}
          setPendingBooking={setPendingBooking}
          setSubmittingCustomShow={setSubmittingCustomShow}
          setTourBookingForm={setTourBookingForm}
          submittingCustomShow={submittingCustomShow}
          tourBookingForm={tourBookingForm}
        />
      )}

      {/* ==================================================================== */}
      {/* STEP 2B: CITY STOP FOR TOUR — SAME CRINKLED BLUE-RULED TORN PAPER    */}
      {/* ==================================================================== */}
      {subView === 'tickets' && (
        <TicketsView
          cityRequests={cityRequests}
          currentUser={currentUser}
          hasProfile={hasProfile}
          isVipMember={isVipMember}
          onOpenProfile={onOpenProfile}
          onOpenVipUpgrade={onOpenVipUpgrade}
          reqBudget={reqBudget}
          reqCity={reqCity}
          reqFanName={reqFanName}
          reqSong={reqSong}
          reqState={reqState}
          reqSubmitting={reqSubmitting}
          reqSuccess={reqSuccess}
          setReqBudget={setReqBudget}
          setReqCity={setReqCity}
          setReqFanName={setReqFanName}
          setReqSong={setReqSong}
          setReqState={setReqState}
          setReqSubmitting={setReqSubmitting}
          setReqSuccess={setReqSuccess}
          setTicketSectionTab={setTicketSectionTab}
          setTourStopReceipt={setTourStopReceipt}
          ticketSectionTab={ticketSectionTab}
          tourStopReceipt={tourStopReceipt}
        />
      )}

      {/* ==================================================================== */}
      {/* SUB-MENU: SITE SPONSOR — MAIN PAGE TOP FRAME SLOT                    */}
      {/* ==================================================================== */}
      {subView === 'sponsor' && (
        <SponsorView
          activeSponsors={activeSponsors}
          currentUser={currentUser}
          handleSponsorLogoUpload={handleSponsorLogoUpload}
          onCloseModal={onCloseModal}
          onSponsorPublished={onSponsorPublished}
          setActiveSponsors={setActiveSponsors}
          setSponsorAccentTone={setSponsorAccentTone}
          setSponsorBadgeText={setSponsorBadgeText}
          setSponsorBrandName={setSponsorBrandName}
          setSponsorBudget={setSponsorBudget}
          setSponsorContactEmail={setSponsorContactEmail}
          setSponsorContactName={setSponsorContactName}
          setSponsorCustomPlacement={setSponsorCustomPlacement}
          setSponsorEndDate={setSponsorEndDate}
          setSponsorLogoDataUrl={setSponsorLogoDataUrl}
          setSponsorPlacementZones={setSponsorPlacementZones}
          setSponsorReceipt={setSponsorReceipt}
          setSponsorStartDate={setSponsorStartDate}
          setSponsorSubmitting={setSponsorSubmitting}
          setSponsorTagline={setSponsorTagline}
          setSponsorWebsiteUrl={setSponsorWebsiteUrl}
          sponsorAccentTone={sponsorAccentTone}
          sponsorBadgeText={sponsorBadgeText}
          sponsorBrandName={sponsorBrandName}
          sponsorBudget={sponsorBudget}
          sponsorContactEmail={sponsorContactEmail}
          sponsorContactName={sponsorContactName}
          sponsorCustomPlacement={sponsorCustomPlacement}
          sponsorDateSpanLabel={sponsorDateSpanLabel}
          sponsorEndDate={sponsorEndDate}
          sponsorLogoDataUrl={sponsorLogoDataUrl}
          sponsorLogoInputRef={sponsorLogoInputRef}
          sponsorPlacementSummary={sponsorPlacementSummary}
          sponsorPlacementZones={sponsorPlacementZones}
          sponsorRangeDays={sponsorRangeDays}
          sponsorReceipt={sponsorReceipt}
          sponsorSlotTier={sponsorSlotTier}
          sponsorStartDate={sponsorStartDate}
          sponsorSubmitting={sponsorSubmitting}
          sponsorTagline={sponsorTagline}
          sponsorWebsiteUrl={sponsorWebsiteUrl}
        />
      )}

      {/* ==================================================================== */}
      {/* SUB-MENU: PAID RADIO AD SLOTS (HOURLY · DAILY · WEEKLY)              */}
      {/* ==================================================================== */}
      {subView === 'radio-ads' && (
        <RadioAdsView
          activeRadioAds={activeRadioAds}
          clampedRadioUnits={clampedRadioUnits}
          currentUser={currentUser}
          onOpenMusicPlayer={onOpenMusicPlayer}
          onRadioAdPublished={onRadioAdPublished}
          parsedRadioBudget={parsedRadioBudget}
          radioAccent={radioAccent}
          radioBrand={radioBrand}
          radioBudgetInput={radioBudgetInput}
          radioContactEmail={radioContactEmail}
          radioContactName={radioContactName}
          radioCopy={radioCopy}
          radioCustomPlacement={radioCustomPlacement}
          radioDateSpanLabel={radioDateSpanLabel}
          radioEndDate={radioEndDate}
          radioPayment={radioPayment}
          radioPlacementSummary={radioPlacementSummary}
          radioPlacementZones={radioPlacementZones}
          radioPlan={radioPlan}
          radioRangeDays={radioRangeDays}
          radioReceipt={radioReceipt}
          radioStartDate={radioStartDate}
          radioSubmitting={radioSubmitting}
          radioUrl={radioUrl}
          selectedRadioPlanMeta={selectedRadioPlanMeta}
          setActiveRadioAds={setActiveRadioAds}
          setRadioAccent={setRadioAccent}
          setRadioBrand={setRadioBrand}
          setRadioBudgetInput={setRadioBudgetInput}
          setRadioContactEmail={setRadioContactEmail}
          setRadioContactName={setRadioContactName}
          setRadioCopy={setRadioCopy}
          setRadioCustomPlacement={setRadioCustomPlacement}
          setRadioEndDate={setRadioEndDate}
          setRadioPayment={setRadioPayment}
          setRadioPlacementZones={setRadioPlacementZones}
          setRadioPlan={setRadioPlan}
          setRadioReceipt={setRadioReceipt}
          setRadioStartDate={setRadioStartDate}
          setRadioSubmitting={setRadioSubmitting}
          setRadioUnits={setRadioUnits}
          setRadioUrl={setRadioUrl}
        />
      )}

      {/* ==================================================================== */}
      {/* SUB-MENU: VIRTUAL BRAND AMBASSADOR (INTERACTIVE DIGITAL CLOSET)      */}
      {/* ==================================================================== */}
      {subView === 'virtual-ambassador' && (
        <VirtualAmbassadorView
          clampedVirtualUnits={clampedVirtualUnits}
          currentUser={currentUser}
          customVirtualRangeDays={customVirtualRangeDays}
          parsedVirtualFee={parsedVirtualFee}
          selectedVirtualCadenceMeta={selectedVirtualCadenceMeta}
          setPendingBooking={setPendingBooking}
          setVirtualBrandName={setVirtualBrandName}
          setVirtualCadence={setVirtualCadence}
          setVirtualClosetSlots={setVirtualClosetSlots}
          setVirtualContactEmail={setVirtualContactEmail}
          setVirtualContactName={setVirtualContactName}
          setVirtualDurationUnits={setVirtualDurationUnits}
          setVirtualEndDate={setVirtualEndDate}
          setVirtualFeeInput={setVirtualFeeInput}
          setVirtualLaunchDate={setVirtualLaunchDate}
          setVirtualNotes={setVirtualNotes}
          setVirtualProductName={setVirtualProductName}
          setVirtualProductUrl={setVirtualProductUrl}
          setVirtualReceipt={setVirtualReceipt}
          setVirtualSubmitting={setVirtualSubmitting}
          virtualBrandName={virtualBrandName}
          virtualCadence={virtualCadence}
          virtualClosetSlots={virtualClosetSlots}
          virtualContactEmail={virtualContactEmail}
          virtualContactName={virtualContactName}
          virtualDuration={virtualDuration}
          virtualEndDate={virtualEndDate}
          virtualFeeInput={virtualFeeInput}
          virtualLaunchDate={virtualLaunchDate}
          virtualNotes={virtualNotes}
          virtualProductName={virtualProductName}
          virtualProductUrl={virtualProductUrl}
          virtualReceipt={virtualReceipt}
          virtualSubmitting={virtualSubmitting}
        />
      )}

      {/* ==================================================================== */}
      {/* SUB-MENU: IRL BRAND AMBASSADOR (REAL-WORLD STYLING & APPEARANCES)    */}
      {/* ==================================================================== */}
      {subView === 'irl-ambassador' && (
        <IrlAmbassadorView
          currentUser={currentUser}
          irlBrandName={irlBrandName}
          irlChannels={irlChannels}
          irlContactEmail={irlContactEmail}
          irlContactName={irlContactName}
          irlDuration={irlDuration}
          irlEndDate={irlEndDate}
          irlFeeInput={irlFeeInput}
          irlNotes={irlNotes}
          irlProductName={irlProductName}
          irlProductUrl={irlProductUrl}
          irlRangeDays={irlRangeDays}
          irlReceipt={irlReceipt}
          irlStartDate={irlStartDate}
          irlSubmitting={irlSubmitting}
          parsedIrlFee={parsedIrlFee}
          setIrlBrandName={setIrlBrandName}
          setIrlChannels={setIrlChannels}
          setIrlContactEmail={setIrlContactEmail}
          setIrlContactName={setIrlContactName}
          setIrlEndDate={setIrlEndDate}
          setIrlFeeInput={setIrlFeeInput}
          setIrlNotes={setIrlNotes}
          setIrlProductName={setIrlProductName}
          setIrlProductUrl={setIrlProductUrl}
          setIrlReceipt={setIrlReceipt}
          setIrlStartDate={setIrlStartDate}
          setIrlSubmitting={setIrlSubmitting}
          setPendingBooking={setPendingBooking}
        />
      )}

      {/* ==================================================================== */}
      {/* INTERACTIVE 3D REALISTIC EARTH BOOKING / TOUR GLOBE                  */}
      {/* ==================================================================== */}
      {subView === 'tour-map' && (
        <div className="space-y-3 animate-fadeIn">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-white/15 bg-[#0A101B] p-8 text-center text-xs text-white/65">
                Loading Interactive 3D Earth Booking Globe…
              </div>
            }
          >
            <Live3DTourGlobe
              scheduledStops={globeScheduledStops}
              cityRequests={cityRequests}
              onSelectDateKey={(dateKey) => {
                onOpenCalendar?.(dateKey);
              }}
              onBookCity={(city, country) => {
                setTourBookingForm((prev) => ({
                  ...prev,
                  city: `${city}, ${country}`,
                  type: 'City Stop for Tour',
                }));
                navigateSubView('book-me');
              }}
              onRequestCityStop={(city, country) => {
                setReqCity(city);
                setReqState(country);
                navigateSubView('tickets');
              }}
            />
          </Suspense>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-MENUS 3, 4, 5: BILLBOARDS / COMMERCIALS / BRAND COLLABS          */}
      {/* ==================================================================== */}
      {(subView === 'billboard' || subView === 'commercial' || subView === 'collab') &&
        renderCollabsStudio && (
          <div className="animate-fadeIn">{renderCollabsStudio(subView)}</div>
        )}

      {/* Official Business Footer */}
      <div
        className={`pt-3 border-t flex flex-wrap justify-between items-center gap-2 text-xs ${
          isTornPaperView
            ? 'border-white/15 text-white/80'
            : 'border-white/10 text-white/70'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#F3E5AB]">{BIZ_CONTACT.legalName}</span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span>
            Contact: <strong className="text-white">{BIZ_CONTACT.email}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={onCopyEmail}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
        >
          Copy Email
        </button>
      </div>
    </div>
  );
}
