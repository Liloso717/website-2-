/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Camera,
  Calendar,
  Check,
  ArrowUpRight,
  Copy,
  Share2,
  MessageSquare,
  Music,
  Mail,
  Send,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { GoogleCalendarEvent } from '../services/calendar';
import { BIZ_CONTACT, submitContactInquiry } from '../services/community';
import { AGENTMDG007_APPLE_MUSIC_URL } from '../data/soundcloudPlaylist';
import {
  buildSafeISODateTime,
  ModalType,
  PendingBooking,
} from '../types';
import { ToyIconPlate } from './ToyIconPlate';
import { ModalStaggerGroup, ModalStaggerItem } from './ModalStagger';
import { ArtistBioZine } from './ArtistBioZine';
import { CrumpleReceipt } from './CrumpleReceipt';

interface ContactModalProps {
  mode: 'bio' | 'Get in touch' | 'newsletter';
  currentUser: FirebaseUser | null;
  calendarSuccessEvent: GoogleCalendarEvent | null;
  setCalendarSuccessEvent: React.Dispatch<React.SetStateAction<GoogleCalendarEvent | null>>;
  copiedKey: string | null;
  meetingForm: {
    name: string;
    email: string;
    topic: string;
    date: string;
    timeSlot: string;
    notes: string;
  };
  setMeetingForm: React.Dispatch<
    React.SetStateAction<{
      name: string;
      email: string;
      topic: string;
      date: string;
      timeSlot: string;
      notes: string;
    }>
  >;
  newsletterForm: {
    email: string;
    name: string;
    interests: string;
  };
  setNewsletterForm: React.Dispatch<
    React.SetStateAction<{
      email: string;
      name: string;
      interests: string;
    }>
  >;
  newsletterSubmitted: boolean;
  setNewsletterSubmitted: React.Dispatch<React.SetStateAction<boolean>>;
  submittingNewsletter: boolean;
  onSubmitNewsletter: (e: React.FormEvent) => void;
  setPendingBooking: React.Dispatch<React.SetStateAction<PendingBooking | null>>;
  onSignInCalendar: () => void;
  onCopyEmail: (e?: React.MouseEvent) => void;
  onCopyPhone?: (e?: React.MouseEvent) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onOpenTip?: () => void;
  onShareSite: () => void;
  /** Site & music analytics shown inside the artist bio. */
  bioAnalyticsSlot?: React.ReactNode;
}

export function ContactModal({
  mode,
  currentUser,
  calendarSuccessEvent,
  setCalendarSuccessEvent,
  copiedKey,
  meetingForm,
  setMeetingForm,
  newsletterForm,
  setNewsletterForm,
  newsletterSubmitted,
  setNewsletterSubmitted,
  submittingNewsletter,
  onSubmitNewsletter,
  setPendingBooking,
  onSignInCalendar,
  onCopyEmail,
  onCopyPhone,
  onNavigateModal,
  onOpenTip,
  onShareSite,
  bioAnalyticsSlot,
}: ContactModalProps) {
  const [contactName, setContactName] = useState(currentUser?.displayName || '');
  const [contactEmail, setContactEmail] = useState(currentUser?.email || '');
  const [contactSubject, setContactSubject] = useState('General Contact');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingContact, setSendingContact] = useState(false);
  const [contactSentRef, setContactSentRef] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  if (mode === 'bio') {
    return (
      <ArtistBioZine
        onNavigateModal={onNavigateModal}
        onOpenTip={onOpenTip}
        analyticsSlot={bioAnalyticsSlot}
      />
    );
  }

  if (mode === 'newsletter') {
    return (
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs uppercase tracking-widest text-emerald-400 font-mono">
            Official Mailing List · Firestore Powered
          </span>
          <span className="text-[13px] text-white/50 font-mono">Zero Spam</span>
        </div>

        <h2
          className="text-2xl sm:text-3xl font-medium mt-1 mb-2"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          Thewclubbiggs® Official Newsletter
        </h2>
        <p className="text-white/80 text-sm leading-relaxed mb-6">
          Sign up to get early access to unreleased tracks by <strong>mrbiggs717o</strong>, private
          tour presale codes, Lookbook releases, and Cultural Imprint announcements.
        </p>

        {newsletterSubmitted ? (
          <div className="p-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-center mb-6 animate-fadeIn">
            <ToyIconPlate tone="teal" size="lg" className="mb-3">
              <Check className="w-5 h-5 text-white" strokeWidth={2.5} />
            </ToyIconPlate>
            <div className="text-base font-medium text-white mb-1">Welcome to the Inner Circle</div>
            <div className="text-xs text-white/70 max-w-md mx-auto mb-4">
              Your email has been saved to our official list. Keep an eye on your inbox for
              exclusive releases, private tour dates, and updates from mrbiggs717o.
            </div>
            <button
              type="button"
              onClick={() => setNewsletterSubmitted(false)}
              className="toy-btn toy-tan px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Register Another Email
            </button>
          </div>
        ) : (
          <form
            onSubmit={onSubmitNewsletter}
            className="p-5 rounded-2xl border border-white/20 bg-neutral-900/90 space-y-4 mb-5 shadow-xl"
          >
            <div>
              <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1.5">
                Email Address *
              </label>
              <input
                required
                type="email"
                maxLength={150}
                value={newsletterForm.email}
                onChange={(e) => setNewsletterForm({ ...newsletterForm, email: e.target.value })}
                placeholder="you@example.com"
                className="w-full bg-black/70 border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1.5">
                  Your Name or Handle (Optional)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={newsletterForm.name}
                  onChange={(e) => setNewsletterForm({ ...newsletterForm, name: e.target.value })}
                  placeholder="e.g. @fanhandle"
                  className="w-full bg-black/70 border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white transition-colors"
                />
              </div>

              <div>
                <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1.5">
                  What Updates Do You Want?
                </label>
                <select
                  value={newsletterForm.interests}
                  onChange={(e) =>
                    setNewsletterForm({ ...newsletterForm, interests: e.target.value })
                  }
                  className="w-full bg-black border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                >
                  <option value="All Updates & Drops">All Updates &amp; Drops</option>
                  <option value="4K Motion & Graphic Design Drops">
                    4K Motion &amp; Graphic Design Drops
                  </option>
                  <option value="New Music & Producer Stems">New Music &amp; Producer Stems</option>
                  <option value="Tour Dates & VIP Passes">Tour Dates &amp; VIP Passes</option>
                  <option value="Lookbook Releases">Lookbook Releases</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingNewsletter}
              className="toy-btn toy-sand w-full py-2.5 px-4 rounded-full font-bold text-sm cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <ToyIconPlate tone="copper" size="sm">
                <Mail className="w-3.5 h-3.5 text-white" strokeWidth={2.4} />
              </ToyIconPlate>
              <span>{submittingNewsletter ? 'Subscribing...' : 'Subscribe for Future Updates'}</span>
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-white/10 flex justify-between items-center text-xs text-white/60">
          <span>Direct contact: biggs717o@gmail.com</span>
          <button
            type="button"
            onClick={onCopyEmail}
            className="toy-btn toy-brown px-3 py-1 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            {copiedKey === 'email' ? 'Copied' : 'Copy Email'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs uppercase tracking-widest text-[#4285F4] font-mono flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" />
          <span>Google Calendar Meetings</span>
        </span>
        {currentUser ? (
          <span className="text-[13px] text-emerald-400 font-mono flex items-center gap-1">
            <Check className="w-3 h-3" />
            <span>Calendar Synced ({currentUser.email?.split('@')[0]})</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={onSignInCalendar}
            className="toy-btn toy-navy pl-1.5 pr-3 py-1 rounded-full text-[13px] font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ToyIconPlate tone="orange" size="xs">
              <Calendar className="w-3 h-3 text-white" strokeWidth={2.4} />
            </ToyIconPlate>
            <span>Connect Calendar</span>
          </button>
        )}
      </div>

      <h2
        className="text-2xl sm:text-3xl font-medium mt-1 mb-3"
        style={{ fontFamily: 'var(--font-heading)' }}
      >
        Get in Touch &amp; Book a Meeting
      </h2>
      <p className="text-white/80 text-sm leading-relaxed mb-5">
        Reach out directly for bookings, musical productions, brand campaigns, press, or schedule a
        1-on-1 meeting directly onto Google Calendar with mrbiggs717o.
      </p>

      {/* Consultation Calendar Receipt (3D Crumple & Toss) */}
      {calendarSuccessEvent && (
        <div className="mb-5 animate-fadeIn">
          <CrumpleReceipt
            receipt={{
              receiptNumber: `MTG-${Date.now().toString().slice(-6)}`,
              title: 'CONSULTATION RECEIPT',
              category: meetingForm.topic || 'Google Meet Consultation',
              customerName: meetingForm.name || currentUser?.displayName || 'Client',
              customerEmail: meetingForm.email || currentUser?.email || undefined,
              dateLabel:
                meetingForm.date ||
                new Date().toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                }),
              items: [
                {
                  label: calendarSuccessEvent.summary || 'Scheduled Consultation',
                  detail: meetingForm.timeSlot ? `${meetingForm.timeSlot} EST · 45 mins` : 'Google Meet',
                  amount: 'CONFIRMED',
                },
              ],
              totalLabel: 'BOOKING STATUS',
              totalAmount: 'SYNCED',
              statusLabel: 'Meeting Scheduled on Google Calendar',
            }}
            secondaryHref={calendarSuccessEvent.htmlLink}
            secondaryLabel="Open Calendar"
            actionLabel="Dismiss"
            onAction={() => setCalendarSuccessEvent(null)}
          />
        </div>
      )}

      {/* Official Business Entity & Direct Email */}
      <ModalStaggerGroup
        delayChildren={0.14}
        staggerChildren={0.06}
        className="space-y-5 mb-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ModalStaggerItem className="p-4 rounded-xl border border-white/20 bg-white/5 flex flex-col justify-between gap-3">
            <div>
              <div className="text-[13px] text-white/50 uppercase tracking-wider">
                Biz Email · {BIZ_CONTACT.city}
              </div>
              <div className="font-mono text-sm font-medium text-white truncate">
                {BIZ_CONTACT.email}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCopyEmail}
                className="toy-btn toy-tan flex-1 pl-2 pr-3 py-1.5 rounded-full font-bold text-xs cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5"
              >
                <ToyIconPlate tone={copiedKey === 'email' ? 'teal' : 'black'} size="xs">
                  {copiedKey === 'email' ? (
                    <Check className="w-3 h-3 text-white" strokeWidth={2.5} />
                  ) : (
                    <Copy className="w-3 h-3 text-[#F3E4CD]" strokeWidth={2.3} />
                  )}
                </ToyIconPlate>
                <span>{copiedKey === 'email' ? 'Copied' : 'Copy Email'}</span>
              </button>
              <a
                href={`mailto:${BIZ_CONTACT.email}`}
                className="toy-btn toy-brown pl-2.5 pr-3 py-1.5 rounded-full font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="sand" size="xs">
                  <Mail className="w-3 h-3 text-[#381F0E]" strokeWidth={2.4} />
                </ToyIconPlate>
                <span>Email</span>
                <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.4} />
              </a>
            </div>
          </ModalStaggerItem>

          <ModalStaggerItem className="p-4 rounded-xl border border-[#D4AF37]/35 bg-white/5 flex flex-col justify-between gap-3">
            <div>
              <div className="text-[13px] text-[#F3E5AB] uppercase tracking-wider font-mono">
                Official Business · Registered Entity
              </div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {BIZ_CONTACT.legalName}
              </div>
              <div className="text-xs text-white/65 mt-0.5">
                Nashville, TN · Bookings, Licensing, Commercials &amp; Press
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://lnkely.com/me/thewclubbiggs"
                target="_blank"
                rel="noreferrer"
                className="toy-btn toy-teal flex-1 pl-2.5 pr-3 py-1.5 rounded-full font-bold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <span>Official Link Hub</span>
                <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.4} />
              </a>
            </div>
          </ModalStaggerItem>
        </div>

        {/* Direct Contact Message Form (Forwards straight to Owner Inbox) */}
        <ModalStaggerItem className="p-4 sm:p-5 rounded-2xl border border-[#D4AF37]/35 bg-neutral-900/90 shadow-xl">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs uppercase tracking-wider text-[#F3E5AB] font-mono">
              Direct Message · Owner Inbox
            </span>
            <span className="text-[12px] text-white/50">Instant Delivery</span>
          </div>

          <h3 className="text-base sm:text-lg font-medium text-white mb-1.5">
            Send a Message to mrbiggs717o
          </h3>
          <p className="text-xs text-white/70 mb-4 leading-relaxed">
            Questions, press, music licensing, or quick notes—your message goes directly to the
            owner inbox for a fast response.
          </p>

          {contactSentRef ? (
            <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-center space-y-2.5 animate-fadeIn">
              <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-300">
                <Check className="w-4 h-4" strokeWidth={2.6} />
              </div>
              <div className="text-sm font-semibold text-white">Message Sent to Owner Inbox</div>
              <div className="text-xs text-white/75">
                Ref <span className="font-mono text-[#F3E5AB]">{contactSentRef.slice(0, 14)}</span>{' '}
                · We&apos;ll reply to your email directly.
              </div>
              <button
                type="button"
                onClick={() => setContactSentRef(null)}
                className="toy-btn toy-tan px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;
                setSendingContact(true);
                setContactError(null);
                try {
                  const id = await submitContactInquiry({
                    name: contactName,
                    email: contactEmail,
                    projectType: `Contact · ${contactSubject}`.slice(0, 50),
                    message: contactMessage,
                  });
                  setContactSentRef(id);
                  setContactMessage('');
                } catch {
                  setContactError('Could not send right now. Please try again or email directly.');
                } finally {
                  setSendingContact(false);
                }
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                    Your Name *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={100}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Your name"
                    className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
                  />
                </div>
                <div>
                  <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                    Your Email *
                  </label>
                  <input
                    required
                    type="email"
                    maxLength={150}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                  Topic
                </label>
                <select
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  className="w-full bg-black border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
                >
                  <option value="General Contact">General Contact</option>
                  <option value="Booking Question">Booking Question</option>
                  <option value="Press / Media / Interview">Press / Media / Interview</option>
                  <option value="Music Licensing / Sync">Music Licensing / Sync</option>
                  <option value="Merch / Order Support">Merch / Order Support</option>
                </select>
              </div>

              <div>
                <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                  Message *
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={1000}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Write your message here..."
                  className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white resize-none"
                />
              </div>

              {contactError && (
                <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {contactError}
                </div>
              )}

              <button
                type="submit"
                disabled={sendingContact}
                className="toy-btn toy-sand w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <ToyIconPlate tone="copper" size="sm">
                  <Send className="w-3.5 h-3.5 text-white" strokeWidth={2.4} />
                </ToyIconPlate>
                <span>{sendingContact ? 'Sending...' : 'Send Direct Message'}</span>
              </button>
            </form>
          )}
        </ModalStaggerItem>

        {/* Google Calendar Meeting Scheduler Form */}
        <ModalStaggerItem className="p-4 sm:p-5 rounded-2xl border border-white/20 bg-neutral-900/90 shadow-xl">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs uppercase tracking-wider text-[#4285F4] font-mono">
            Direct Google Calendar Scheduling
          </span>
          <span className="text-[12px] text-white/50">Google Meet Ready</span>
        </div>

        <h3 className="text-base sm:text-lg font-medium text-white mb-1.5">
          Schedule a Consultation with mrbiggs717o
        </h3>
        <p className="text-xs text-white/70 mb-4 leading-relaxed">
          Pick a date and time slot to sync an official calendar meeting with mrbiggs717o
          (biggs717o@gmail.com). You will receive a confirmation before anything is created.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!meetingForm.name || !meetingForm.email || !meetingForm.date) return;

            const { startISO, endISO } = buildSafeISODateTime(
              meetingForm.date,
              meetingForm.timeSlot || '14:00',
              45
            );

            // Forward consultation request immediately into the Owner Inbox as well
            submitContactInquiry({
              name: meetingForm.name,
              email: meetingForm.email,
              projectType: 'Contact Consultation',
              message: `Topic: ${meetingForm.topic}\nRequested Slot: ${meetingForm.date} at ${meetingForm.timeSlot} EST\nNotes: ${meetingForm.notes || 'General discussion'}`,
            }).catch(() => {});

            setPendingBooking({
              type: 'meeting',
              summary: `Thewclubbiggs Meeting: ${meetingForm.topic} (with ${meetingForm.name})`,
              description: `Scheduled meeting with mrbiggs717o.\nTopic: ${meetingForm.topic}\nClient: ${meetingForm.name} (${meetingForm.email})\nAgenda / Notes: ${meetingForm.notes || 'General discussion'}\nHost: biggs717o@gmail.com`,
              location: 'Google Meet / Virtual Conference Room',
              startDateTime: startISO,
              endDateTime: endISO,
              displayDate: meetingForm.date,
              displayTime: `${meetingForm.timeSlot} (45 mins)`,
              attendeeEmail: meetingForm.email,
            });
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                Your Name
              </label>
              <input
                required
                type="text"
                value={meetingForm.name}
                onChange={(e) => setMeetingForm({ ...meetingForm, name: e.target.value })}
                placeholder="Your full name"
                className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
              />
            </div>
            <div>
              <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                Your Email
              </label>
              <input
                required
                type="email"
                value={meetingForm.email}
                onChange={(e) => setMeetingForm({ ...meetingForm, email: e.target.value })}
                placeholder="you@domain.com"
                className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                Meeting Date
              </label>
              <input
                required
                type="date"
                value={meetingForm.date}
                onChange={(e) => setMeetingForm({ ...meetingForm, date: e.target.value })}
                className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
              />
            </div>
            <div>
              <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                Time Slot
              </label>
              <select
                value={meetingForm.timeSlot}
                onChange={(e) => setMeetingForm({ ...meetingForm, timeSlot: e.target.value })}
                className="w-full bg-black border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
              >
                <option value="11:00">11:00 AM EST</option>
                <option value="13:00">1:00 PM EST</option>
                <option value="14:00">2:00 PM EST</option>
                <option value="15:30">3:30 PM EST</option>
                <option value="17:00">5:00 PM EST</option>
                <option value="19:00">7:00 PM EST</option>
              </select>
            </div>
            <div>
              <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
                Agenda / Topic
              </label>
              <select
                value={meetingForm.topic}
                onChange={(e) => setMeetingForm({ ...meetingForm, topic: e.target.value })}
                className="w-full bg-black border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
              >
                <option value="Brand Collab & Partnership">Brand Collab &amp; Partnership</option>
                <option value="Motion Design & 3D Direction (4K/1080p)">
                  Motion Design &amp; 3D Direction (4K/1080p)
                </option>
                <option value="Graphic Design & Visual Identity">
                  Graphic Design &amp; Visual Identity
                </option>
                <option value="Music Production & Stems">Music Production &amp; Stems</option>
                <option value="3D Art & Creative Direction">3D Art &amp; Creative Direction</option>
                <option value="Press, Podcast & Interviews">Press, Podcast &amp; Interviews</option>
                <option value="Community & Fan Outreach">Community &amp; Fan Outreach</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[13px] uppercase tracking-wider text-white/60 mb-1">
              Meeting Notes / Agenda
            </label>
            <textarea
              rows={2}
              value={meetingForm.notes}
              onChange={(e) => setMeetingForm({ ...meetingForm, notes: e.target.value })}
              placeholder="Tell us what you'd like to discuss during the call..."
              className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white resize-none"
            />
          </div>

          <button
            type="submit"
            className="toy-btn toy-navy w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <ToyIconPlate tone="orange" size="sm">
              <Calendar className="w-3.5 h-3.5 text-white" strokeWidth={2.4} />
            </ToyIconPlate>
            <span>Schedule Meeting on Google Calendar</span>
          </button>
          </form>
        </ModalStaggerItem>
      </ModalStaggerGroup>

      {/* Inline Newsletter Signup + Official Social & Share Bottom Footer */}
      <div className="pt-4 border-t border-white/15 space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[13px] uppercase tracking-wider text-emerald-400 font-mono">
              Join Newsletter &amp; Release Alerts
            </span>
            <span className="text-[12px] text-white/50">Firestore Connected</span>
          </div>
          {newsletterSubmitted ? (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-300 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <ToyIconPlate tone="teal" size="xs">
                  <Check className="w-3 h-3 text-white" strokeWidth={2.5} />
                </ToyIconPlate>
                <span>Subscribed for future releases &amp; tour updates</span>
              </span>
              <button
                type="button"
                onClick={() => setNewsletterSubmitted(false)}
                className="toy-btn toy-tan px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
              >
                Add another
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmitNewsletter} className="flex flex-col sm:flex-row gap-2">
              <input
                required
                type="email"
                maxLength={150}
                value={newsletterForm.email}
                onChange={(e) => setNewsletterForm({ ...newsletterForm, email: e.target.value })}
                placeholder="Enter your email for future updates..."
                className="flex-1 bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
              />
              <button
                type="submit"
                disabled={submittingNewsletter}
                className="toy-btn toy-sand pl-2 pr-4 py-2 rounded-full font-bold text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap inline-flex items-center justify-center gap-1.5"
              >
                <ToyIconPlate tone="copper" size="xs">
                  <Mail className="w-3 h-3 text-white" strokeWidth={2.4} />
                </ToyIconPlate>
                <span>{submittingNewsletter ? 'Joining...' : 'Join Newsletter'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Official Platform Links & Share Row */}
        <div className="pt-3.5 border-t border-white/10 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-mono uppercase tracking-wider text-amber-200/80">
              Follow &amp; Listen:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="https://x.com/biggs717o?s=21"
                target="_blank"
                rel="noreferrer"
                className="toy-btn toy-black pl-1.5 pr-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="tan" size="xs">
                  <span className="text-[11px] font-extrabold text-[#23150A]">X</span>
                </ToyIconPlate>
                <span>@biggs717o</span>
                <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
              </a>
              <a
                href="https://youtube.com/@thewclubbiggs?si=g_VNxPy7q3gSN3sS"
                target="_blank"
                rel="noreferrer"
                className="toy-btn toy-orange pl-1.5 pr-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="navy" size="xs">
                  <span className="text-[11px] font-extrabold text-white">YT</span>
                </ToyIconPlate>
                <span>YouTube</span>
                <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
              </a>
              <a
                href="https://www.tiktok.com/@thewclubbiggs"
                target="_blank"
                rel="noreferrer"
                className="toy-btn toy-teal pl-1.5 pr-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="black" size="xs">
                  <span className="text-[11px] font-extrabold text-[#35C8C2]">TT</span>
                </ToyIconPlate>
                <span>TikTok</span>
                <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
              </a>
              <a
                href="https://www.instagram.com/biggs717og?lqvp=MXQwc3R3Y3hmbjRyYQ%3D%3D&utm_source=qr"
                target="_blank"
                rel="noreferrer"
                className="toy-btn toy-copper pl-1.5 pr-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="brown" size="xs">
                  <Camera className="w-3 h-3 text-[#F3E4CD]" strokeWidth={2.4} />
                </ToyIconPlate>
                <span>Instagram</span>
                <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
              </a>
              <a
                href="https://snapchat.com/t/OSuNuAYZ"
                target="_blank"
                rel="noreferrer"
                className="toy-btn toy-tan pl-1.5 pr-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="orange" size="xs">
                  <Camera className="w-3 h-3 text-white" strokeWidth={2.4} />
                </ToyIconPlate>
                <span>Snapchat</span>
                <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
              </a>
              <a
                href={AGENTMDG007_APPLE_MUSIC_URL}
                target="_blank"
                rel="noreferrer"
                className="toy-btn toy-navy pl-1.5 pr-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="copper" size="xs">
                  <Music className="w-3 h-3 text-white" strokeWidth={2.4} />
                </ToyIconPlate>
                <span>Listen on Apple Music</span>
                <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5">
            <span className="text-[13px] font-mono uppercase tracking-wider text-white/55">
              Share:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`sms:?&body=${encodeURIComponent(
                  'Connect with mrbiggs717o & Thewclubbiggs® — Stream all 120 tracks + 3D Lookbook: https://lnkely.com/me/thewclubbiggs'
                )}`}
                className="toy-btn toy-teal pl-1.5 pr-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="tan" size="xs">
                  <MessageSquare className="w-3 h-3 text-[#0A6A66]" strokeWidth={2.4} />
                </ToyIconPlate>
                <span>SMS</span>
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                  'Connect with @biggs717o & Thewclubbiggs® — 120-track studio stream & 3D Lookbook: https://lnkely.com/me/thewclubbiggs'
                )}`}
                target="_blank"
                rel="noreferrer"
                className="toy-btn toy-black pl-1.5 pr-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ToyIconPlate tone="orange" size="xs">
                  <Share2 className="w-3 h-3 text-white" strokeWidth={2.4} />
                </ToyIconPlate>
                <span>Share on X</span>
              </a>
              <button
                type="button"
                onClick={onShareSite}
                className={`toy-btn pl-1.5 pr-3 py-1 rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  copiedKey === 'site-share' ? 'toy-teal' : 'toy-sand'
                }`}
              >
                <ToyIconPlate tone="brown" size="xs">
                  {copiedKey === 'site-share' ? (
                    <Check className="w-3 h-3 text-white" strokeWidth={2.5} />
                  ) : (
                    <Copy className="w-3 h-3 text-[#F3E4CD]" strokeWidth={2.3} />
                  )}
                </ToyIconPlate>
                <span>{copiedKey === 'site-share' ? 'Link Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
