/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface UpcomingTourDate {
  id: string;
  title: string;
  dateKey: string; // Local YYYY-MM-DD
  dateLabel: string;
  timeLabel: string;
  startTime24: string;
  endTime24: string;
  city: string;
  venue: string;
  description: string;
  ticketUrl: string;
  ticketLabel: string;
  basePriceUsd: number;
}

export const UPCOMING_TOUR_DATES: UpcomingTourDate[] = [
  {
    id: 'tour-nyc-bowery-2027',
    title: 'The W Club Live Tour — New York',
    dateKey: '2027-01-16',
    dateLabel: 'Sat, Jan 16, 2027 · 8:00 PM',
    timeLabel: '8:00 PM – 11:00 PM',
    startTime24: '20:00',
    endTime24: '23:00',
    city: 'New York, NY',
    venue: 'Bowery Ballroom',
    description:
      'Headline live tour stop in Lower Manhattan featuring exclusive unreleased tracks, W Club merch pop-up, and VIP meet & greet.',
    ticketUrl: 'https://www.ticketmaster.com/search?q=Thewclubbiggs+Bowery+Ballroom',
    ticketLabel: 'Book Tickets',
    basePriceUsd: 45,
  },
];
