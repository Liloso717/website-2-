/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
} from 'firebase/firestore';
import { db, ensureGuestAuth, handleFirestoreError, OperationType } from '../firebase';
import { UPCOMING_TOUR_DATES } from '../data/tourSchedule';
import type { EventTicketRequest } from '../types';

export interface WClubTicketEvent {
  id: string;
  title: string;
  city: string;
  dateLabel: string;
  venue: string;
  basePriceUsd: number;
  defaultCapacity: number;
  ticketUrl?: string;
  ticketLabel?: string;
}

export interface TicketSalesCounterDoc {
  eventId: string;
  eventTitle: string;
  soldCount: number;
  externalSoldCount: number;
  capacity: number;
  lastOrderQty: number;
  lastBookingId?: string;
  updatedAt: string;
}

export interface TicketShowStats {
  eventId: string;
  inAppSold: number;
  externalSold: number;
  totalSold: number;
  capacity: number;
  remaining: number;
  fillPercent: number;
  isAlmostSoldOut: boolean;
  isSoldOut: boolean;
  lastOrderQty: number;
  updatedAt: string | null;
}

export const WCLUB_TICKET_EVENTS: WClubTicketEvent[] = [
  ...UPCOMING_TOUR_DATES.map((stop) => ({
    id: stop.id,
    title: stop.title,
    city: stop.city,
    dateLabel: stop.dateLabel,
    venue: stop.venue,
    basePriceUsd: stop.basePriceUsd,
    defaultCapacity: stop.id === 'tour-nyc-bowery-2027' ? 575 : 300,
    ticketUrl: stop.ticketUrl,
    ticketLabel: stop.ticketLabel,
  })),
  {
    id: 'evt-nashville-session',
    title: 'W Club Live Listening & Creator Mixer',
    city: 'Nashville, TN',
    dateLabel: 'Next Friday · 8:00 PM',
    venue: 'Biggs Private Studio Loft',
    basePriceUsd: 40,
    defaultCapacity: 120,
  },
  {
    id: 'evt-atl-popup',
    title: '“Book Me” × “X” Pop-Up & Live Showcase',
    city: 'Atlanta, GA',
    dateLabel: 'Upcoming Saturday · 7:30 PM',
    venue: 'Midtown Loft Gallery',
    basePriceUsd: 55,
    defaultCapacity: 250,
  },
  {
    id: 'evt-vip-summit',
    title: 'UGC Creators & Brands Pitch Night',
    city: 'Los Angeles, CA',
    dateLabel: 'Next Month · 6:30 PM',
    venue: 'Westside Soundstage',
    basePriceUsd: 75,
    defaultCapacity: 200,
  },
];

export function computeTicketShowStats(
  event: WClubTicketEvent,
  counter?: TicketSalesCounterDoc
): TicketShowStats {
  const inAppSold = Math.max(0, Math.round(counter?.soldCount ?? 0));
  const externalSold = Math.max(0, Math.round(counter?.externalSoldCount ?? 0));
  const capacity = Math.max(1, Math.round(counter?.capacity ?? event.defaultCapacity));
  const totalSold = inAppSold + externalSold;
  const remaining = Math.max(0, capacity - totalSold);
  const fillPercent = Math.min(100, Math.round((totalSold / capacity) * 100));
  const isSoldOut = remaining <= 0;
  const isAlmostSoldOut = !isSoldOut && fillPercent >= 80;

  return {
    eventId: event.id,
    inAppSold,
    externalSold,
    totalSold,
    capacity,
    remaining,
    fillPercent,
    isAlmostSoldOut,
    isSoldOut,
    lastOrderQty: counter?.lastOrderQty ?? 0,
    updatedAt: counter?.updatedAt ?? null,
  };
}

export function subscribeTicketCounters(
  onUpdate: (countersByEventId: Record<string, TicketSalesCounterDoc>) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'ticket_counters'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const next: Record<string, TicketSalesCounterDoc> = {};
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data() as Partial<TicketSalesCounterDoc>;
        const eventId = typeof data.eventId === 'string' ? data.eventId : docSnap.id;
        next[eventId] = {
          eventId,
          eventTitle: typeof data.eventTitle === 'string' ? data.eventTitle : eventId,
          soldCount: typeof data.soldCount === 'number' ? Math.max(0, Math.round(data.soldCount)) : 0,
          externalSoldCount:
            typeof data.externalSoldCount === 'number'
              ? Math.max(0, Math.round(data.externalSoldCount))
              : 0,
          capacity: typeof data.capacity === 'number' ? Math.max(1, Math.round(data.capacity)) : 200,
          lastOrderQty:
            typeof data.lastOrderQty === 'number' ? Math.max(0, Math.round(data.lastOrderQty)) : 0,
          lastBookingId: typeof data.lastBookingId === 'string' ? data.lastBookingId : undefined,
          updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
        };
      });
      onUpdate(next);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        console.warn('Ticket sales counter listener notice:', error);
      }
    }
  );
}

/**
 * Atomically creates the private event booking AND increments the public zero-PII
 * box-office ticket sales counter in a single Firestore transaction.
 */
export async function reserveEventTicketsWithCounter(
  payload: EventTicketRequest,
  defaultCapacity: number
): Promise<string> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign-in unavailable — ticket reserve needs an account.');
  const eventId = payload.tourId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  if (!eventId) {
    throw new Error('Invalid event ID.');
  }

  const bookingId = `tkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const qty = Math.max(1, Math.min(20, Math.round(payload.quantity || 1)));
  const cleanTitle = payload.eventTitle.trim().slice(0, 140) || eventId;
  const safeDefaultCap = Math.max(1, Math.min(1000000, Math.round(defaultCapacity || 200)));

  const bookingRecord: Record<string, unknown> = {
    tourId: eventId,
    eventTitle: cleanTitle,
    fullName: payload.fullName.trim().slice(0, 100),
    email: payload.email.trim().slice(0, 150),
    ticketTier: payload.ticketTier.trim().slice(0, 50),
    quantity: qty,
    createdAt: nowIso,
  };
  if (payload.city && payload.city.trim()) {
    bookingRecord.city = payload.city.trim().slice(0, 80);
  }
  if (payload.phone && payload.phone.trim()) {
    bookingRecord.phone = payload.phone.trim().slice(0, 40);
  }
  if (payload.notes && payload.notes.trim()) {
    bookingRecord.notes = payload.notes.trim().slice(0, 500);
  }

  const bookingRef = doc(db, 'event_bookings', bookingId);
  const counterRef = doc(db, 'ticket_counters', eventId);

  try {
    await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);

      if (!counterSnap.exists()) {
        if (qty > safeDefaultCap) {
          throw new Error(`Only ${safeDefaultCap} passes available for this event.`);
        }
        tx.set(bookingRef, bookingRecord);
        tx.set(counterRef, {
          eventId,
          eventTitle: cleanTitle,
          soldCount: qty,
          externalSoldCount: 0,
          capacity: safeDefaultCap,
          lastOrderQty: qty,
          lastBookingId: bookingId,
          updatedAt: nowIso,
        });
      } else {
        const existing = counterSnap.data() as Partial<TicketSalesCounterDoc>;
        const currentSold = Math.max(0, Math.round(existing.soldCount ?? 0));
        const currentExternal = Math.max(0, Math.round(existing.externalSoldCount ?? 0));
        const currentCapacity = Math.max(1, Math.round(existing.capacity ?? safeDefaultCap));
        const remaining = currentCapacity - (currentSold + currentExternal);

        if (remaining <= 0) {
          throw new Error('This show is currently sold out.');
        }
        if (qty > remaining) {
          throw new Error(`Only ${remaining} pass${remaining === 1 ? '' : 'es'} remaining for this show.`);
        }

        tx.set(bookingRef, bookingRecord);
        tx.update(counterRef, {
          soldCount: currentSold + qty,
          lastOrderQty: qty,
          lastBookingId: bookingId,
          updatedAt: nowIso,
        });
      }
    });

    return bookingId;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('remaining') || error.message.includes('sold out') || error.message.includes('available'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `ticket_counters/${eventId}`);
  }
}

/**
 * Owner-only update for syncing external Ticketmaster / box-office sales and venue capacity.
 */
export async function adminUpdateTicketCounter(params: {
  eventId: string;
  eventTitle: string;
  soldCount: number;
  externalSoldCount: number;
  capacity: number;
}): Promise<void> {
  const eventId = params.eventId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  if (!eventId) throw new Error('Invalid event ID.');

  const nowIso = new Date().toISOString().slice(0, 40);
  const soldCount = Math.max(0, Math.min(1000000, Math.round(params.soldCount || 0)));
  const externalSoldCount = Math.max(0, Math.min(1000000, Math.round(params.externalSoldCount || 0)));
  const capacity = Math.max(1, Math.min(1000000, Math.round(params.capacity || 200)));

  const record: TicketSalesCounterDoc = {
    eventId,
    eventTitle: params.eventTitle.trim().slice(0, 140) || eventId,
    soldCount,
    externalSoldCount,
    capacity,
    lastOrderQty: 0,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'ticket_counters', eventId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ticket_counters/${eventId}`);
  }
}
