/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CalendarEventPayload {
  summary: string;
  description?: string;
  location?: string;
  startDateTime: string; // ISO string
  endDateTime: string;   // ISO string
  attendeeEmail?: string;
}

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink: string;
  start?: {
    dateTime?: string;
    date?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
  };
}

/**
 * Creates an event in the user's primary Google Calendar.
 * Note: Must be preceded by explicit user confirmation dialog.
 */
export async function createGoogleCalendarEvent(
  accessToken: string,
  payload: CalendarEventPayload
): Promise<GoogleCalendarEvent> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const body: Record<string, any> = {
    summary: payload.summary,
    description: payload.description || '',
    location: payload.location || '',
    start: {
      dateTime: payload.startDateTime,
      timeZone,
    },
    end: {
      dateTime: payload.endDateTime,
      timeZone,
    },
    reminders: {
      useDefault: true,
    },
  };

  if (payload.attendeeEmail) {
    body.attendees = [
      { email: payload.attendeeEmail },
      { email: 'biggs717o@gmail.com' } // Host mrbiggs717o
    ];
  }

  const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData?.error?.message || `Google Calendar API error: ${response.statusText} (${response.status})`;
    throw new Error(message);
  }

  return response.json();
}
