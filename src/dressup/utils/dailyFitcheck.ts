import { RunwayReportCard, scoreToGpa } from './runwayReportCard';

export type DailyFitcheckGrade = 'S+' | 'S' | 'A' | 'B' | 'C';

export interface DailyFitcheckEntry {
  date: string; // YYYY-MM-DD (local calendar date)
  grade: DailyFitcheckGrade;
  score: number; // 0..100
  gpa: number; // 0.00..4.00
  fitTitle?: string;
  pieceCount?: number;
  updatedAt: string;
}

export type DailyFitcheckLog = Record<string, DailyFitcheckEntry>;

export interface DailyFitcheckDaySlot {
  date: string;
  shortDay: string;
  dayNum: string;
  isToday: boolean;
  entry: DailyFitcheckEntry | null;
}

export interface DailyFitcheckStats {
  gpa: number;
  gpaFormatted: string;
  letterGrade: DailyFitcheckGrade | null;
  honorStanding: string;
  streakDays: number;
  totalDays: number;
  lastDate: string;
  checkedInToday: boolean;
  todayEntry: DailyFitcheckEntry | null;
  recentDays: DailyFitcheckDaySlot[];
  isFallbackOnly: boolean;
}

export const DAILY_FITCHECK_STORAGE_KEY = 'wcb_daily_fitcheck_log_v1';
export const DAILY_FITCHECK_EVENT = 'wcb:daily-fitcheck-updated';

const VALID_GRADES = new Set<DailyFitcheckGrade>(['S+', 'S', 'A', 'B', 'C']);
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_KEPT_DAYS = 30;
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function getLocalFitcheckDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addLocalDays(base: Date, deltaDays: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  next.setDate(next.getDate() + deltaDays);
  return next;
}

function gradeFromScore(score: number): DailyFitcheckGrade {
  if (score >= 94) return 'S+';
  if (score >= 86) return 'S';
  if (score >= 74) return 'A';
  if (score >= 58) return 'B';
  return 'C';
}

export function gradeFromFitcheckGpa(gpa: number): DailyFitcheckGrade | null {
  if (!Number.isFinite(gpa) || gpa <= 0) return null;
  if (gpa >= 3.8) return 'S+';
  if (gpa >= 3.45) return 'S';
  if (gpa >= 2.95) return 'A';
  if (gpa >= 2.15) return 'B';
  return 'C';
}

export function standingFromFitcheckGpa(gpa: number): string {
  if (gpa >= 3.85) return "Dean's List";
  if (gpa >= 3.5) return 'Honor Roll';
  if (gpa >= 3.0) return 'Varsity Fit';
  if (gpa >= 2.4) return 'Rising Closet';
  if (gpa > 0) return 'Freshman Rack';
  return 'Unranked';
}

export function sanitizeDailyFitcheckLog(raw: unknown): DailyFitcheckLog {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries: Array<[string, DailyFitcheckEntry]> = [];
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!DATE_KEY_REGEX.test(key) || !val || typeof val !== 'object') continue;
    const item = val as Partial<DailyFitcheckEntry>;
    const score =
      typeof item.score === 'number' && Number.isFinite(item.score)
        ? Math.max(0, Math.min(100, Math.round(item.score)))
        : 0;
    if (score <= 0) continue;
    const grade: DailyFitcheckGrade =
      item.grade && VALID_GRADES.has(item.grade) ? item.grade : gradeFromScore(score);
    const gpa =
      typeof item.gpa === 'number' && Number.isFinite(item.gpa)
        ? Number(Math.max(0, Math.min(4, item.gpa)).toFixed(2))
        : scoreToGpa(score);
    const fitTitle =
      typeof item.fitTitle === 'string' && item.fitTitle.trim()
        ? item.fitTitle.trim().slice(0, 60)
        : undefined;
    const pieceCount =
      typeof item.pieceCount === 'number' && Number.isFinite(item.pieceCount)
        ? Math.max(0, Math.min(30, Math.round(item.pieceCount)))
        : undefined;
    const updatedAt =
      typeof item.updatedAt === 'string' && item.updatedAt.trim()
        ? item.updatedAt.slice(0, 40)
        : `${key}T12:00:00.000Z`;

    const clean: DailyFitcheckEntry = {
      date: key,
      grade,
      score,
      gpa,
      ...(fitTitle ? { fitTitle } : {}),
      ...(pieceCount !== undefined ? { pieceCount } : {}),
      updatedAt,
    };
    entries.push([key, clean]);
  }

  entries.sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const bounded = entries.slice(0, MAX_KEPT_DAYS);
  const result: DailyFitcheckLog = {};
  for (const [k, v] of bounded) {
    result[k] = v;
  }
  return result;
}

export function loadLocalDailyFitcheckLog(): DailyFitcheckLog {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DAILY_FITCHECK_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeDailyFitcheckLog(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveLocalDailyFitcheckLog(log: DailyFitcheckLog): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DAILY_FITCHECK_STORAGE_KEY,
      JSON.stringify(sanitizeDailyFitcheckLog(log))
    );
  } catch {
    // Ignore quota errors
  }
}

export function mergeDailyFitcheckLogs(
  a?: DailyFitcheckLog | null,
  b?: DailyFitcheckLog | null
): DailyFitcheckLog {
  const cleanA = sanitizeDailyFitcheckLog(a);
  const cleanB = sanitizeDailyFitcheckLog(b);
  const combined: DailyFitcheckLog = { ...cleanA };

  for (const [dateKey, entryB] of Object.entries(cleanB)) {
    const existing = combined[dateKey];
    if (!existing) {
      combined[dateKey] = entryB;
    } else if (
      entryB.score > existing.score ||
      (entryB.score === existing.score && entryB.updatedAt > existing.updatedAt)
    ) {
      combined[dateKey] = entryB;
    }
  }
  return sanitizeDailyFitcheckLog(combined);
}

export function computeDailyFitcheckStats(
  rawLog?: DailyFitcheckLog | null,
  fallbackScore = 0
): DailyFitcheckStats {
  const log = sanitizeDailyFitcheckLog(rawLog);
  const today = new Date();
  const todayKey = getLocalFitcheckDateKey(today);
  const yesterdayKey = getLocalFitcheckDateKey(addLocalDays(today, -1));

  const keysDesc = Object.keys(log).sort((a, b) => (a < b ? 1 : -1));
  const totalDays = keysDesc.length;
  const lastDate = keysDesc[0] || '';
  const todayEntry = log[todayKey] || null;
  const checkedInToday = Boolean(todayEntry);

  // Compute daily streak (active if checked in today or yesterday, just like daily logins)
  let streakDays = 0;
  if (totalDays > 0 && (log[todayKey] || log[yesterdayKey])) {
    let cursor = log[todayKey] ? today : addLocalDays(today, -1);
    while (streakDays < 3650) {
      const k = getLocalFitcheckDateKey(cursor);
      if (!log[k]) break;
      streakDays += 1;
      cursor = addLocalDays(cursor, -1);
    }
  }

  // Build 7-day rolling strip (oldest -> today)
  const recentDays: DailyFitcheckDaySlot[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const d = addLocalDays(today, offset);
    const key = getLocalFitcheckDateKey(d);
    recentDays.push({
      date: key,
      shortDay: SHORT_DAYS[d.getDay()],
      dayNum: String(d.getDate()),
      isToday: offset === 0,
      entry: log[key] || null,
    });
  }

  if (totalDays > 0) {
    const entries = keysDesc.map((k) => log[k]);
    const avgGpa = Number(
      (entries.reduce((sum, e) => sum + e.gpa, 0) / entries.length).toFixed(2)
    );
    const avgScore = Math.round(
      entries.reduce((sum, e) => sum + e.score, 0) / entries.length
    );
    return {
      gpa: avgGpa,
      gpaFormatted: avgGpa.toFixed(2),
      letterGrade: gradeFromScore(avgScore),
      honorStanding: standingFromFitcheckGpa(avgGpa),
      streakDays,
      totalDays,
      lastDate,
      checkedInToday,
      todayEntry,
      recentDays,
      isFallbackOnly: false,
    };
  }

  if (fallbackScore > 0) {
    const fallbackGpa = scoreToGpa(fallbackScore);
    return {
      gpa: fallbackGpa,
      gpaFormatted: fallbackGpa.toFixed(2),
      letterGrade: gradeFromScore(fallbackScore),
      honorStanding: standingFromFitcheckGpa(fallbackGpa),
      streakDays: 0,
      totalDays: 0,
      lastDate: '',
      checkedInToday: false,
      todayEntry: null,
      recentDays,
      isFallbackOnly: true,
    };
  }

  return {
    gpa: 0,
    gpaFormatted: '—',
    letterGrade: null,
    honorStanding: 'Unranked',
    streakDays: 0,
    totalDays: 0,
    lastDate: '',
    checkedInToday: false,
    todayEntry: null,
    recentDays,
    isFallbackOnly: false,
  };
}

export function recordDailyFitcheckGrade(
  report: RunwayReportCard,
  options: { forceUpdateToday?: boolean } = {}
): {
  log: DailyFitcheckLog;
  stats: DailyFitcheckStats;
  isFirstToday: boolean;
  updated: boolean;
} {
  const existingLog = loadLocalDailyFitcheckLog();
  const todayKey = getLocalFitcheckDateKey();
  const prevToday = existingLog[todayKey] || null;
  const isFirstToday = !prevToday;

  const score = Math.max(1, Math.min(100, Math.round(report.totalScore)));
  const gpa = scoreToGpa(score);

  const shouldWrite =
    !prevToday ||
    options.forceUpdateToday ||
    score > prevToday.score;

  let nextLog = existingLog;
  if (shouldWrite) {
    const nextEntry: DailyFitcheckEntry = {
      date: todayKey,
      grade: report.grade,
      score,
      gpa,
      fitTitle: (report.fitTitle || 'Daily Fit').trim().slice(0, 60),
      pieceCount: Math.max(0, Math.min(30, Math.round(report.pieceCount || 0))),
      updatedAt: new Date().toISOString(),
    };
    nextLog = sanitizeDailyFitcheckLog({
      ...existingLog,
      [todayKey]: nextEntry,
    });
    saveLocalDailyFitcheckLog(nextLog);
  }

  const stats = computeDailyFitcheckStats(nextLog, score);

  if (shouldWrite && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(DAILY_FITCHECK_EVENT, {
        detail: { log: nextLog, stats },
      })
    );
  }

  return { log: nextLog, stats, isFirstToday, updated: shouldWrite };
}
