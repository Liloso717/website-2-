import { SiteSponsorTier } from '../../types';

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
    ? new Date(`${dateKey}T12:00:00`)
    : new Date();
  base.setDate(base.getDate() + deltaDays);
  return toLocalDateKey(base);
}

export function countRangeDays(startKey: string, endKey: string): number {
  const s = Date.parse(`${startKey}T00:00:00`);
  const e = Date.parse(`${endKey}T00:00:00`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 1;
  return Math.max(1, Math.min(365, Math.round((e - s) / 86_400_000) + 1));
}

export function formatFlexibleDateSpan(startKey: string, endKey: string): string {
  const days = countRangeDays(startKey, endKey);
  if (!startKey) return `${days} ${days === 1 ? 'Day' : 'Days'}`;
  if (days <= 1 || !endKey || startKey === endKey) return `${startKey} (1 Day)`;
  return `${startKey} → ${endKey} (${days} Days)`;
}

export function mapDaysToSponsorTier(days: number): SiteSponsorTier {
  if (days <= 3) return '1-Day Frame';
  if (days <= 14) return '7-Day Frame';
  if (days <= 60) return '30-Day Frame';
  return 'Season Partner';
}
