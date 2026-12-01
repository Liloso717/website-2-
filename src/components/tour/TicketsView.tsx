import type { Dispatch, SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Music2, Send } from 'lucide-react';
import { submitTourCityRequest } from '../../services/community';
import type { TourCityRequest } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import { EventsProfileTicketsCard } from '../EventsProfileTicketsCard';
import { CrinkledNotebookScrap, WoodWritingDesk } from './PaperDecor';

export interface TicketsViewProps {
  cityRequests: TourCityRequest[];
  currentUser: FirebaseUser | null;
  hasProfile: boolean;
  isVipMember: boolean;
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
          defaultName={currentUser?.displayName || ''}
          defaultEmail={currentUser?.email || ''}
          onOpenProfile={onOpenProfile}
          onOpenVipUpgrade={onOpenVipUpgrade}
        />
      )}

      {ticketSectionTab === 'city-request' && (
      <WoodWritingDesk>
      <CrinkledNotebookScrap
        variant={1}
        tiltDeg={-0.95}
        showPaperclip
        className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-4"
      >
        <div>
          <div className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#2C2823]">
            Tour Routing Sheet
          </div>
          <h2
            className="text-2xl sm:text-3xl font-semibold text-[#181613] mt-0.5"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            City Stop for Tour
          </h2>
          <p className="text-[#4F4941] text-xs sm:text-sm mt-1">
            Write your city, country, and the song you want performed live.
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
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Your City *
              </label>
              <input
                required
                type="text"
                maxLength={80}
                value={reqCity}
                onChange={(e) => setReqCity(e.target.value)}
                placeholder="Nashville, Atlanta, Houston, London..."
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                State / Country
              </label>
              <input
                type="text"
                maxLength={60}
                value={reqState}
                onChange={(e) => setReqState(e.target.value)}
                placeholder="TN, GA, UK..."
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Song You Wanna Hear Live *
              </label>
              <input
                required
                type="text"
                maxLength={140}
                value={reqSong}
                onChange={(e) => setReqSong(e.target.value)}
                placeholder="Just Heat, Takin Trips, Fat Mac..."
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Your Name / @Handle (Optional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={reqFanName}
                onChange={(e) => setReqFanName(e.target.value)}
                placeholder="@yourhandle"
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-1">
            <label
              htmlFor="tour-stop-budget-line"
              className="block text-[11px] font-semibold text-[#1E1B18] mb-1"
            >
              Budget
            </label>
            <div className="flex items-end gap-2">
              <span
                aria-hidden="true"
                className="text-base font-bold text-[#181613] pb-1.5 select-none"
              >
                $
              </span>
              <input
                id="tour-stop-budget-line"
                type="text"
                maxLength={80}
                value={reqBudget}
                onChange={(e) => setReqBudget(e.target.value)}
                aria-label="Enter your budget"
                className="w-full bg-transparent border-0 border-b-2 border-dotted border-[#2B251F]/80 focus:border-[#C84B1C] py-1.5 text-base font-semibold text-[#181613] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={reqSubmitting}
            className="w-full py-3 px-5 min-h-[44px] rounded-lg bg-[#191714] hover:bg-[#C84B1C] text-[#F4F1E8] text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{reqSubmitting ? 'Sending Sheet...' : 'Pin My City & Song'}</span>
          </button>
        </form>
      </CrinkledNotebookScrap>

      {/* Same Crinkled Blue-Ruled Torn Sheet: Live Fan City & Song Board */}
      <CrinkledNotebookScrap
        variant={3}
        tiltDeg={0.85}
        className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-3"
      >
        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#2C2823]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Music2 className="w-3.5 h-3.5 text-[#C84B1C]" />
            <span>Fan City &amp; Song Requests ({cityRequests.length})</span>
          </span>
        </div>
        {cityRequests.length === 0 ? (
          <p className="text-xs text-[#2C2823]">
            Be the first to write your city and favorite song above.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
            {cityRequests.slice(0, 14).map((req) => (
              <div
                key={req.requestId}
                className="px-3 py-2 border-b border-[#8AA7C4]/55 bg-white/35 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#181613] truncate">
                    {req.city}
                    {req.stateOrCountry ? `, ${req.stateOrCountry}` : ''}
                  </div>
                  <div className="text-[11px] text-[#B84317] truncate">
                    Song: {req.songTitle}
                  </div>
                </div>
                {req.fanName && (
                  <span className="text-[10px] font-mono text-[#2C2823] shrink-0 truncate max-w-[90px]">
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
