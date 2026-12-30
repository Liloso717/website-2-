import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { MapPin, Music2, Send, Trophy } from 'lucide-react';
import {
  fetchAllTourCityRequests,
  submitTourCityContact,
  submitTourCityRequest,
} from '../../services/community';
import type { TourCityRequest } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import { EventsProfileTicketsCard } from '../EventsProfileTicketsCard';
import type { TicketSalesCounterDoc } from '../../utils/ticketSalesCounter';
import { CrinkledNotebookScrap, WoodWritingDesk } from './PaperDecor';


const VOTED_CITIES_KEY = 'wcb-tour-city-votes-v1';

/** " Nashville " / "nashville" / "Nashville, TN" all count as the same city vote. */
const cityVoteKey = (city: string, stateOrCountry?: string) =>
  `${city.trim().toLowerCase().replace(/\s+/g, ' ')}|${(stateOrCountry || '').trim().toLowerCase().replace(/\s+/g, ' ')}`;

const loadVotedCities = (): string[] => {
  try {
    const raw = window.localStorage.getItem(VOTED_CITIES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
};

const rememberVotedCity = (key: string) => {
  try {
    const next = Array.from(new Set([...loadVotedCities(), key]));
    window.localStorage.setItem(VOTED_CITIES_KEY, JSON.stringify(next));
  } catch {
    // Private browsing: the vote still counts, it just can't be remembered here.
  }
};

// A vote that saved but whose contact didn't: retry sends contact only,
// never a second vote. Stored without the contact itself (no PII at rest).
const PENDING_CONTACT_KEY = 'wcb-tour-city-pending-contact-v1';
interface PendingCityContact {
  requestId: string;
  city: string;
  stateOrCountry?: string;
  voteKey: string;
}
const loadPendingContact = (): PendingCityContact | null => {
  try {
    const raw = window.localStorage.getItem(PENDING_CONTACT_KEY);
    const parsed = raw ? (JSON.parse(raw) as PendingCityContact) : null;
    return parsed && parsed.requestId && parsed.city && parsed.voteKey ? parsed : null;
  } catch {
    return null;
  }
};
const savePendingContact = (pending: PendingCityContact | null) => {
  try {
    if (pending) window.localStorage.setItem(PENDING_CONTACT_KEY, JSON.stringify(pending));
    else window.localStorage.removeItem(PENDING_CONTACT_KEY);
  } catch {
    // Private browsing: retry still works within this session via state.
  }
};

/** Loose email-or-phone check, matching what firestore.rules accepts for tour_city_contacts. */
const looksLikeContact = (value: string) =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) || /^[+0-9][0-9\s\-().]{6,31}$/.test(value);

interface CityDemandRow {
  key: string;
  label: string;
  votes: number;
  topSong: string;
}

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
  const [reqContact, setReqContact] = useState('');
  const [voteNotice, setVoteNotice] = useState<string | null>(null);
  const [pendingContact, setPendingContact] = useState<PendingCityContact | null>(() =>
    loadPendingContact()
  );

  // The live list only carries the newest 100 votes, which undercounts the
  // leaderboard past that. Pull every vote once for the ranking, then merge
  // the live list over it so a vote cast right now shows up immediately.
  const [allCityRequests, setAllCityRequests] = useState<TourCityRequest[] | null>(null);
  const [allVotesComplete, setAllVotesComplete] = useState(false);
  useEffect(() => {
    if (ticketSectionTab !== 'city-request' || allCityRequests) return;
    let gone = false;
    fetchAllTourCityRequests()
      .then(({ requests, complete }) => {
        if (gone) return;
        setAllCityRequests(requests);
        setAllVotesComplete(complete);
      })
      .catch(() => {
        // Keep ranking from the live list rather than showing nothing.
      });
    return () => {
      gone = true;
    };
  }, [ticketSectionTab, allCityRequests]);
  const rankedCityRequests = useMemo(() => {
    if (!allCityRequests) return cityRequests;
    const byId = new Map(allCityRequests.map((r) => [r.requestId, r]));
    for (const req of cityRequests) byId.set(req.requestId, req);
    return Array.from(byId.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  }, [allCityRequests, cityRequests]);
  const totalVotesLabel = `${rankedCityRequests.length.toLocaleString()}${
    allCityRequests && !allVotesComplete ? '+' : ''
  }`;

  // City demand leaderboard: every public city request, grouped and ranked.
  const cityDemand = useMemo<CityDemandRow[]>(() => {
    const byCity = new Map<string, { label: string; votes: number; songs: Map<string, number> }>();
    for (const req of rankedCityRequests) {
      const key = cityVoteKey(req.city, req.stateOrCountry);
      const row = byCity.get(key) || {
        label: req.stateOrCountry ? `${req.city}, ${req.stateOrCountry}` : req.city,
        votes: 0,
        songs: new Map<string, number>(),
      };
      row.votes += 1;
      // Budget notes ride along in songTitle ("Song · Budget: $500"); rank the song itself.
      const song = req.songTitle.split(' · Budget:')[0].trim();
      if (song) row.songs.set(song, (row.songs.get(song) || 0) + 1);
      byCity.set(key, row);
    }
    return Array.from(byCity.entries())
      .map(([key, row]) => ({
        key,
        label: row.label,
        votes: row.votes,
        topSong: Array.from(row.songs.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '',
      }))
      .sort((a, b) => b.votes - a.votes || a.label.localeCompare(b.label));
  }, [rankedCityRequests]);
  const topCityVotes = cityDemand[0]?.votes || 0;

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
          className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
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
          className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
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
            const voteKey = cityVoteKey(reqCity, reqState);
            const cleanContact = reqContact.trim();
            // Contact-only retry: the vote already saved, only the contact failed.
            const retry = pendingContact && pendingContact.voteKey === voteKey ? pendingContact : null;
            if (!retry && loadVotedCities().includes(voteKey)) {
              setVoteNotice(
                `You already voted for ${reqCity.trim()} on this device — your vote is counted. Pick a different city to vote again.`
              );
              return;
            }
            if (cleanContact && !looksLikeContact(cleanContact)) {
              setVoteNotice('That contact does not look like an email or phone number — check it, or leave it blank.');
              return;
            }
            if (retry && !cleanContact) {
              setVoteNotice('Your vote for this city already counted — add your email or phone above and tap again to save just the contact.');
              return;
            }
            setVoteNotice(null);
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
              let requestId = retry?.requestId;
              if (!retry) {
                const savedRequest = await submitTourCityRequest({
                  city: cleanCity,
                  stateOrCountry: cleanState || undefined,
                  songTitle: cleanBudget
                    ? `${cleanSong} · Budget: ${formattedBudget}`
                    : cleanSong,
                  fanName: reqFanName.trim() || currentUser?.displayName || undefined,
                });
                requestId = savedRequest.requestId;
              }
              let contactNote = '';
              if (cleanContact && requestId) {
                try {
                  // Private collection only — contact details never go in the public request.
                  await submitTourCityContact({
                    requestId,
                    city: cleanCity,
                    stateOrCountry: cleanState || undefined,
                    contact: cleanContact,
                  });
                  contactNote = ' We will hit you if a show lands there.';
                } catch {
                  // Vote counted, contact not saved: keep the form filled and
                  // remember nothing as "voted" yet, so retry is contact-only.
                  const pending: PendingCityContact = {
                    requestId,
                    city: cleanCity,
                    stateOrCountry: cleanState || undefined,
                    voteKey,
                  };
                  setPendingContact(pending);
                  savePendingContact(pending);
                  setVoteNotice(
                    `Your vote for ${cleanCity} counted, but we could not save your contact. Tap Submit again to retry just the contact — you won't vote twice.`
                  );
                  return;
                }
              }
              // Only now — vote and contact both saved — mark this city voted.
              rememberVotedCity(voteKey);
              if (pendingContact?.voteKey === voteKey) {
                setPendingContact(null);
                savePendingContact(null);
              }
              playIpodSound('confirm');
              setReqSuccess(`Logged! ${cleanCity} requesting "${cleanSong}".${contactNote}`);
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
              setReqContact('');
            } catch {
              setVoteNotice('Could not send that right now — check your connection and tap Submit again. Nothing was saved yet.');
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
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-base sm:text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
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
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-base sm:text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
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
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-base sm:text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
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
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-base sm:text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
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
                className="w-full bg-transparent py-2 text-base sm:text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tour-stop-contact-line"
              className="block text-[13px] font-semibold text-[#141311] mb-1.5"
            >
              Email or Phone (Optional, Private)
            </label>
            <input
              id="tour-stop-contact-line"
              type="text"
              inputMode="email"
              autoComplete="email"
              maxLength={160}
              value={reqContact}
              onChange={(e) => setReqContact(e.target.value)}
              placeholder="you@email.com or (615) 555-0100"
              className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-base sm:text-base sm:text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
            />
            <p className="text-[12px] text-[#78716C] mt-1.5">
              Only used to tell you if Biggs books your city. Never shown publicly.
            </p>
          </div>

          {voteNotice && (
            <p role="status" className="rounded-xl border border-amber-600/30 bg-amber-50 px-3.5 py-2.5 text-[13px] font-medium text-[#7C4A03]">
              {voteNotice}
            </p>
          )}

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


      {/* City Demand Leaderboard */}
      <CrinkledNotebookScrap className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-[13px] font-mono uppercase tracking-wider text-[#57534E]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Trophy className="w-3.5 h-3.5 text-[#141311]" />
            <span>City Demand Leaderboard</span>
          </span>
          <span className="shrink-0">{totalVotesLabel} votes</span>
        </div>
        {cityDemand.length === 0 ? (
          <p className="text-xs text-[#57534E]">
            No city votes yet — be the first and put your city on top.
          </p>
        ) : (
          <ol className="space-y-2.5">
            {cityDemand.slice(0, 10).map((row, index) => (
              <li key={row.key} className="min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-bold text-[#141311]">
                    <span className="shrink-0 font-mono text-[#78716C]">#{index + 1}</span>
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#141311]" aria-hidden="true" />
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span className="shrink-0 text-[12px] font-mono font-semibold text-[#57534E]">
                    {row.votes} {row.votes === 1 ? 'vote' : 'votes'}
                  </span>
                </div>
                <div
                  className="mt-1 h-2 overflow-hidden rounded-full bg-black/8"
                  role="img"
                  aria-label={`${row.label}: ${row.votes} votes${row.topSong ? `, most requested song ${row.topSong}` : ''}`}
                >
                  <div
                    className="h-full rounded-full bg-[#141311]"
                    style={{ width: `${topCityVotes ? Math.max(6, Math.round((row.votes / topCityVotes) * 100)) : 0}%` }}
                  />
                </div>
                {row.topSong && (
                  <p className="mt-1 truncate text-[12px] text-[#57534E]">
                    Most requested: {row.topSong}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </CrinkledNotebookScrap>

      {/* Live Fan City & Song Board */}
      <CrinkledNotebookScrap className="space-y-3">
        <div className="flex items-center justify-between text-[13px] font-mono uppercase tracking-wider text-[#57534E]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Music2 className="w-3.5 h-3.5 text-[#141311]" />
            <span>Fan City &amp; Song Requests ({totalVotesLabel})</span>
          </span>
        </div>
        {rankedCityRequests.length === 0 ? (
          <p className="text-xs text-[#57534E]">
            Be the first to submit your city and favorite song above.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
            {rankedCityRequests.slice(0, 14).map((req) => (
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
