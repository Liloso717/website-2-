import type { Dispatch, SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Music2, Send } from 'lucide-react';
import { submitTourCityRequest } from '../../services/community';
import type { TourCityRequest } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import { EventsProfileTicketsCard } from '../EventsProfileTicketsCard';
import type { TicketSalesCounterDoc } from '../../utils/ticketSalesCounter';
import { CrinkledNotebookScrap, WoodWritingDesk } from './PaperDecor';

export interface TicketsViewProps {
  cityRequests: TourCityRequest[];
  currentUser: FirebaseUser | null;
  hasProfile: boolean;
  isVipMember: boolean;
  isOwnerAdmin?: boolean;
  ticketCounters?: Record<string, TicketSalesCounterDoc>;
  onOpenProfile: (() => void) | undefined;
  onOpenVipUpgrade: (() => void) | undefined;
  reqBudget: string;
  reqCity: string;
  reqFanName: string;
  reqSong: string;
  reqState: string;
  reqSubmitting: boolean;
  reqSuccess: string | null;
  setReqBudget: Dispatch<SetStateAction<string>>;
  setReqCity: Dispatch<SetStateAction<string>>;
  setReqFanName: Dispatch<SetStateAction<string>>;
  setReqSong: Dispatch<SetStateAction<string>>;
  setReqState: Dispatch<SetStateAction<string>>;
  setReqSubmitting: Dispatch<SetStateAction<boolean>>;
  setReqSuccess: Dispatch<SetStateAction<string | null>>;
  setTicketSectionTab: Dispatch<SetStateAction<"events" | "city-request">>;
  setTourStopReceipt: Dispatch<SetStateAction<CrumpleReceiptData | null>>;
  ticketSectionTab: "events" | "city-request";
  tourStopReceipt: CrumpleReceiptData | null;
}

export function TicketsView({
  cityRequests,
  currentUser,
  hasProfile,
  isVipMember,
  isOwnerAdmin = false,
  ticketCounters,
  onOpenProfile,
  onOpenVipUpgrade,
  reqBudget,
  reqCity,
  reqFanName,
  reqSong,
  reqState,
  reqSubmitting,
  reqSuccess,
  setReqBudget,
  setReqCity,
  setReqFanName,
  setReqSong,
  setReqState,
  setReqSubmitting,
  setReqSuccess,
  setTicketSectionTab,
  setTourStopReceipt,
  ticketSectionTab,
  tourStopReceipt,
}: TicketsViewProps) {
  return (
    <div className="space-y-4">
      {/* Compact 2-Tab Switcher for Mobile Focus: Show Tickets vs. City Stop Requests */}
      <div
        role="tablist"
        aria-label="Tour tickets and city requests"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white/10 border border-white/15"
      >
        <button
          type="button"
          role="tab"
          aria-selected={ticketSectionTab === 'events'}
          onClick={() => setTicketSectionTab('events')}
          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
            ticketSectionTab === 'events'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-white/80 hover:text-white'
          }`}
        >
          Live Show Tickets
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={ticketSectionTab === 'city-request'}
          onClick={() => setTicketSectionTab('city-request')}
          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
            ticketSectionTab === 'city-request'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-white/80 hover:text-white'
          }`}
        >
          Request a City Stop
        </button>
      </div>

      {ticketSectionTab === 'events' && (
        <EventsProfileTicketsCard
          hasProfile={hasProfile}
          isVipMember={isVipMember}
          isOwnerAdmin={isOwnerAdmin}
          ticketCounters={ticketCounters}
          defaultName={currentUser?.displayName || ''}
          defaultEmail={currentUser?.email || ''}
          onOpenProfile={onOpenProfile}
          onOpenVipUpgrade={onOpenVipUpgrade}
        />
      )}

      {ticketSectionTab === 'city-request' && (
      <WoodWritingDesk>
      <CrinkledNotebookScrap className="space-y-4">
        <div>
          <div className="text-[12px] font-mono uppercase tracking-[0.18em] text-[#78716C]">
            Tour Routing Request
          </div>
          <h2
            className="text-2xl sm:text-3xl font-semibold text-[#141311] mt-0.5"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            City Stop for Tour
          </h2>
          <p className="text-[#57534E] text-xs sm:text-sm mt-1">
            Share your city, country, and the song you want performed live.
          </p>
        </div>

        {reqSuccess && tourStopReceipt && (
          <div className="animate-fadeIn">
            <CrumpleReceipt
              receipt={tourStopReceipt}
              actionLabel="Request Another City"
              onAction={() => {
                setReqSuccess(null);
                setTourStopReceipt(null);
              }}
            />
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!reqCity.trim() || !reqSong.trim() || reqSubmitting) return;
            setReqSubmitting(true);
            setReqSuccess(null);
            try {
              const cleanCity = reqCity.trim();
              const cleanState = reqState.trim();
              const cleanSong = reqSong.trim();
              const cleanFan = reqFanName.trim() || currentUser?.displayName || 'Tour Fan';
              const cleanBudget = reqBudget.trim();
              const formattedBudget = cleanBudget
                ? /^\d/.test(cleanBudget)
                  ? `$${cleanBudget}`
                  : cleanBudget
                : 'Fan Vote';
              await submitTourCityRequest({
                city: cleanCity,
                stateOrCountry: cleanState || undefined,
                songTitle: cleanBudget
                  ? `${cleanSong} · Budget: ${formattedBudget}`
                  : cleanSong,
                fanName: reqFanName.trim() || currentUser?.displayName || undefined,
              });
              playIpodSound('confirm');
              setReqSuccess(`Logged! ${cleanCity} requesting "${cleanSong}".`);
              setTourStopReceipt({
                receiptNumber: `TOUR-${Date.now().toString().slice(-6)}`,
                title: 'TOUR STOP REQUEST RECEIPT',
                category: 'City Stop for Tour',
                customerName: cleanFan,
                dateLabel: new Date().toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                }),
                items: [
                  {
                    label: cleanState ? `${cleanCity}, ${cleanState}` : cleanCity,
                    detail: `Requested Live Song: ${cleanSong}`,
                    amount: formattedBudget,
                  },
                ],
                totalLabel: 'ROUTING BUDGET',
                totalAmount: formattedBudget,
                statusLabel: 'Tour City Request Logged',
              });
              setReqCity('');
              setReqState('');
              setReqSong('');
              setReqBudget('');
            } finally {
              setReqSubmitting(false);
            }
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Your City *
              </label>
              <input
                required
                type="text"
                maxLength={80}
                value={reqCity}
                onChange={(e) => setReqCity(e.target.value)}
                placeholder="Nashville, Atlanta, Houston, London..."
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                State / Country
              </label>
              <input
                type="text"
                maxLength={60}
                value={reqState}
                onChange={(e) => setReqState(e.target.value)}
                placeholder="TN, GA, UK..."
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Song You Wanna Hear Live *
              </label>
              <input
                required
                type="text"
                maxLength={140}
                value={reqSong}
                onChange={(e) => setReqSong(e.target.value)}
                placeholder="Just Heat, Takin Trips, Fat Mac..."
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Your Name / @Handle (Optional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={reqFanName}
                onChange={(e) => setReqFanName(e.target.value)}
                placeholder="@yourhandle"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="pt-1">
            <label
              htmlFor="tour-stop-budget-line"
              className="block text-[13px] font-semibold text-[#141311] mb-1.5"
            >
              Budget (Optional)
            </label>
            <div className="flex items-center gap-2 min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 border border-black/8 focus-within:border-[#141311] focus-within:ring-2 focus-within:ring-[#141311]/15 transition-colors">
              <span
                aria-hidden="true"
                className="text-sm font-bold text-[#57534E] select-none"
              >
                $
              </span>
              <input
                id="tour-stop-budget-line"
                type="text"
                maxLength={80}
                value={reqBudget}
                onChange={(e) => setReqBudget(e.target.value)}
                placeholder="Optional venue or promoter budget"
                aria-label="Enter your budget"
                className="w-full bg-transparent py-2 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={reqSubmitting}
            className="w-full py-3 px-5 min-h-[46px] rounded-xl bg-[#141311] hover:bg-[#292524] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{reqSubmitting ? 'Sending Request...' : 'Submit City & Song'}</span>
          </button>
        </form>
      </CrinkledNotebookScrap>

      {/* Live Fan City & Song Board */}
      <CrinkledNotebookScrap className="space-y-3">
        <div className="flex items-center justify-between text-[13px] font-mono uppercase tracking-wider text-[#57534E]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Music2 className="w-3.5 h-3.5 text-[#141311]" />
            <span>Fan City &amp; Song Requests ({cityRequests.length})</span>
          </span>
        </div>
        {cityRequests.length === 0 ? (
          <p className="text-xs text-[#57534E]">
            Be the first to submit your city and favorite song above.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
            {cityRequests.slice(0, 14).map((req) => (
              <div
                key={req.requestId}
                className="px-3.5 py-2.5 rounded-xl border border-black/8 bg-[#F5F4F0] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#141311] truncate">
                    {req.city}
                    {req.stateOrCountry ? `, ${req.stateOrCountry}` : ''}
                  </div>
                  <div className="text-[13px] text-[#57534E] truncate">
                    Song: {req.songTitle}
                  </div>
                </div>
                {req.fanName && (
                  <span className="text-[12px] font-mono text-[#78716C] shrink-0 truncate max-w-[90px]">
                    {req.fanName}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </CrinkledNotebookScrap>
    </WoodWritingDesk>
      )}
    </div>
  );
}
