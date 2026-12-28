import React from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { GoogleCalendarEvent } from '../../services/calendar';
import { PendingBooking, RadioAdSlot, SiteSponsor } from '../../types';
import { StudioTab } from '../CollabsModal';
import type { QuickBookingDraft } from './QuickBookingSheet';

export type BookingSubView =
  | 'menu'
  | 'tour-map'
  | 'book-me'
  | 'tickets'
  | 'billboard'
  | 'commercial'
  | 'collab'
  | 'sponsor'
  | 'radio-ads'
  | 'virtual-ambassador'
  | 'irl-ambassador';

export type BookMeGroupId = 'ads' | 'sponsorships' | 'partnerships' | 'collabs' | 'book-me';

export interface BookMePresetItem {
  label: string;
  value: string;
  detail: string;
  group: BookMeGroupId;
  routeTo?: BookingSubView;
}

export interface TourModalProps {
  currentUser: FirebaseUser | null;
  calendarSuccessEvent: GoogleCalendarEvent | null;
  setCalendarSuccessEvent: React.Dispatch<React.SetStateAction<GoogleCalendarEvent | null>>;
  tourDatesLoading: boolean;
  tourBookingForm: {
    city: string;
    venue: string;
    date: string;
    time: string;
    type: string;
    notes: string;
  };
  setTourBookingForm: React.Dispatch<
    React.SetStateAction<{
      city: string;
      venue: string;
      date: string;
      time: string;
      type: string;
      notes: string;
    }>
  >;
  setPendingBooking: React.Dispatch<React.SetStateAction<PendingBooking | null>>;
  onSignInCalendar: () => void;
  onCopyEmail: (e?: React.MouseEvent) => void;
  onCopyPhone?: (e?: React.MouseEvent) => void;
  onOpenCalendar?: (dateKey?: string) => void;
  onOpenMusicPlayer?: () => void;
  onCloseModal?: () => void;
  onSponsorPublished?: (sponsor: SiteSponsor) => void;
  onRadioAdPublished?: (slot: RadioAdSlot) => void;
  initialSubView?: BookingSubView;
  /** Start inside one of the coloured tabs instead of the folder cover */
  initialFolderId?: BookMeGroupId;
  /** Picks this spot on the sponsor form to begin with */
  initialSponsorPlacement?: string;
  /** Shows only the Quick Booking form, over whatever is behind it */
  quickBookingOnly?: {
    /** Already picked, from one of the tabs */
    service?: BookMePresetItem;
    /** Filled in to begin with, from wherever it was opened */
    city?: string;
    venue?: string;
    date?: string;
    onDraftChange: (draft: QuickBookingDraft) => void;
    /** How far the keyboard has scrolled the page, and the pixels in sight above the form while answering */
    onRoomChange?: (room: { top: number; above: number | null }) => void;
    onClose: () => void;
  };
  renderCollabsStudio?: (tab: StudioTab) => React.ReactNode;
  isOwnerAdmin?: boolean;
  hasProfile?: boolean;
  isVipMember?: boolean;
  onOpenProfile?: () => void;
  onOpenVipUpgrade?: () => void;
}

export type VirtualPlacementCadence = 'Custom Dates' | 'Daily' | 'Weekly' | 'Monthly';
