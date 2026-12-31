/**
 * Real Nashville sky: daylight from the actual sun over Nashville and
 * weather from Open-Meteo's free, no-key forecast API.
 *
 * Everything here is pure math except `fetchNashvilleWeather`, so the
 * time/weather mapping can be checked headlessly. No API keys anywhere.
 */

export const NASHVILLE_LAT = 36.1627;
export const NASHVILLE_LON = -86.7816;
export const NASHVILLE_TZ = 'America/Chicago';

export type SkySlot = 'morning' | 'afternoon' | 'sunset' | 'night';

export type WeatherCondition =
  | 'clear'
  | 'partly'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm';

export interface NashvilleWeather {
  condition: WeatherCondition;
  label: string;
  tempF: number | null;
  /** 0..1 */
  cloudCover: number;
  /** How hard it's coming down, 0..1 (rain or snow) */
  precip: number;
  /** 0..1 */
  fog: number;
  windMph: number;
  fetchedAt: number;
  source: 'live' | 'cache' | 'fallback';
}

export const FALLBACK_WEATHER: NashvilleWeather = {
  condition: 'clear',
  label: 'Clear',
  tempF: null,
  cloudCover: 0.08,
  precip: 0,
  fog: 0,
  windMph: 4,
  fetchedAt: 0,
  source: 'fallback',
};

export interface SunState {
  elevationDeg: number;
  azimuthDeg: number;
  /** 0 at night, 1 in full day */
  daylight: number;
  /** Golden-hour warmth, peaks with the sun near the horizon */
  golden: number;
  slot: SkySlot;
  /** Nashville wall-clock hour, 0..24 with minutes folded in */
  nashvilleHour: number;
  /** e.g. "5:42 PM" in Nashville */
  nashvilleClock: string;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Nashville wall-clock parts for a moment, wherever the visitor is. */
const nashvilleFormatter = (() => {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: NASHVILLE_TZ,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return null;
  }
})();

export function nashvilleClockParts(date: Date): { hour: number; minute: number; label: string } {
  try {
    if (!nashvilleFormatter) throw new Error('no formatter');
    const parts = nashvilleFormatter.formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    let hour = Number(get('hour')) % 12;
    if (/pm/i.test(get('dayPeriod'))) hour += 12;
    const minute = Number(get('minute')) || 0;
    return { hour, minute, label: `${get('hour')}:${get('minute')} ${get('dayPeriod').toUpperCase()}` };
  } catch {
    return { hour: date.getHours(), minute: date.getMinutes(), label: '' };
  }
}

/**
 * Sun position over Nashville (NOAA solar approximation — good to a
 * fraction of a degree, which is plenty for a sky).
 */
export function nashvilleSun(date: Date): SunState {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const meanLong = (280.46646 + t * (36000.76983 + 0.0003032 * t)) % 360;
  const meanAnom = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const ecc = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const eqCenter =
    Math.sin(rad(meanAnom)) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(rad(2 * meanAnom)) * (0.019993 - 0.000101 * t) +
    Math.sin(rad(3 * meanAnom)) * 0.000289;
  const trueLong = meanLong + eqCenter;
  const omega = 125.04 - 1934.136 * t;
  const apparentLong = trueLong - 0.00569 - 0.00478 * Math.sin(rad(omega));
  const meanObliq = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliqCorr = meanObliq + 0.00256 * Math.cos(rad(omega));
  const declination = deg(Math.asin(Math.sin(rad(obliqCorr)) * Math.sin(rad(apparentLong))));
  const varY = Math.tan(rad(obliqCorr / 2)) ** 2;
  const eqTime =
    4 *
    deg(
      varY * Math.sin(rad(2 * meanLong)) -
        2 * ecc * Math.sin(rad(meanAnom)) +
        4 * ecc * varY * Math.sin(rad(meanAnom)) * Math.cos(rad(2 * meanLong)) -
        0.5 * varY * varY * Math.sin(rad(4 * meanLong)) -
        1.25 * ecc * ecc * Math.sin(rad(2 * meanAnom)),
    );
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const trueSolarTime = (((utcMinutes + eqTime + 4 * NASHVILLE_LON) % 1440) + 1440) % 1440;
  const hourAngle = trueSolarTime / 4 < 0 ? trueSolarTime / 4 + 180 : trueSolarTime / 4 - 180;
  const cosZenith =
    Math.sin(rad(NASHVILLE_LAT)) * Math.sin(rad(declination)) +
    Math.cos(rad(NASHVILLE_LAT)) * Math.cos(rad(declination)) * Math.cos(rad(hourAngle));
  const zenith = deg(Math.acos(Math.min(1, Math.max(-1, cosZenith))));
  let elevation = 90 - zenith;
  // Atmospheric refraction lift near the horizon
  if (elevation > -1) elevation += 0.0167 / Math.tan(rad(Math.max(elevation, 0.2) + 7.31 / (elevation + 4.4)));
  const azimuth =
    (deg(
      Math.atan2(
        Math.sin(rad(hourAngle)),
        Math.cos(rad(hourAngle)) * Math.sin(rad(NASHVILLE_LAT)) -
          Math.tan(rad(declination)) * Math.cos(rad(NASHVILLE_LAT)),
      ),
    ) +
      180) %
    360;

  const clock = nashvilleClockParts(date);
  const nashvilleHour = clock.hour + clock.minute / 60;
  const daylight = smooth(-6, 12, elevation);
  const golden = clamp01(1 - Math.abs(elevation - 2) / 9) * smooth(-7, -1, elevation);
  const slot: SkySlot =
    elevation < -5
      ? 'night'
      : elevation < 7
        ? nashvilleHour >= 12
          ? 'sunset'
          : 'morning'
        : nashvilleHour < 11.5
          ? 'morning'
          : 'afternoon';
  return {
    elevationDeg: elevation,
    azimuthDeg: azimuth,
    daylight,
    golden,
    slot,
    nashvilleHour,
    nashvilleClock: clock.label,
  };
}

export interface MoonState {
  elevationDeg: number;
  azimuthDeg: number;
  /** 0 = new, 1 = full */
  illumination: number;
  /** 0 = new, 0.5 = full, wraps back to 1 = new */
  phase: number;
  waxing: boolean;
  ageDays: number;
  distanceKm: number;
}

const SYNODIC_DAYS = 29.53058867;
/** A known new moon: 2000-01-06 18:14 UTC */
const KNOWN_NEW_MOON_JD = 2451550.26;

/**
 * Moon position + phase over Nashville (low-precision lunar theory,
 * good to a fraction of a degree — plenty for a sky disc that rises
 * and sets when the real one does).
 */
export function nashvilleMoon(date: Date): MoonState {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const d = jd - 2451545; // days since J2000.0
  const meanLong = rad(218.316 + 13.176396 * d);
  const meanAnom = rad(134.963 + 13.064993 * d);
  const argLat = rad(93.272 + 13.22935 * d);
  const eclLong = meanLong + rad(6.289) * Math.sin(meanAnom);
  const eclLat = rad(5.128) * Math.sin(argLat);
  const distanceKm = 385001 - 20905 * Math.cos(meanAnom);
  const obliq = rad(23.4397);
  const ra = Math.atan2(
    Math.sin(eclLong) * Math.cos(obliq) - Math.tan(eclLat) * Math.sin(obliq),
    Math.cos(eclLong),
  );
  const dec = Math.asin(
    Math.sin(eclLat) * Math.cos(obliq) + Math.cos(eclLat) * Math.sin(obliq) * Math.sin(eclLong),
  );

  // Sun direction, for the phase angle between sun and moon
  const sunAnom = rad(357.5291 + 0.98560028 * d);
  const sunLong =
    rad(280.46646 + 0.98564736 * d) + rad(1.915) * Math.sin(sunAnom) + rad(0.02) * Math.sin(2 * sunAnom);
  const sunRa = Math.atan2(Math.sin(sunLong) * Math.cos(obliq), Math.cos(sunLong));
  const sunDec = Math.asin(Math.sin(obliq) * Math.sin(sunLong));
  const elongation = Math.acos(
    Math.min(
      1,
      Math.max(
        -1,
        Math.sin(dec) * Math.sin(sunDec) + Math.cos(dec) * Math.cos(sunDec) * Math.cos(ra - sunRa),
      ),
    ),
  );
  const illumination = (1 - Math.cos(elongation)) / 2;

  const ageDays = (((jd - KNOWN_NEW_MOON_JD) % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS;
  const phase = ageDays / SYNODIC_DAYS;

  const gmst = 280.46061837 + 360.98564736629 * d;
  const hourAngle = rad(gmst + NASHVILLE_LON - deg(ra));
  const lat = rad(NASHVILLE_LAT);
  let elevation = deg(
    Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle)),
  );
  if (elevation > -1) elevation += 0.0167 / Math.tan(rad(Math.max(elevation, 0.2) + 7.31 / (elevation + 4.4)));
  const azimuth =
    (deg(
      Math.atan2(
        Math.sin(hourAngle),
        Math.cos(hourAngle) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat),
      ),
    ) +
      180) %
    360;

  return {
    elevationDeg: elevation,
    azimuthDeg: azimuth,
    illumination,
    phase,
    waxing: phase < 0.5,
    ageDays,
    distanceKm,
  };
}

/** Map an Open-Meteo WMO weather code to what the scene should show. */
export function weatherFromCode(
  code: number,
  cloudCoverPct: number,
  precipMm: number,
  windMph: number,
  tempF: number | null,
  fetchedAt: number,
  source: NashvilleWeather['source'],
): NashvilleWeather {
  const cloudCover = clamp01((cloudCoverPct || 0) / 100);
  const base = { tempF, windMph: Math.max(0, windMph || 0), fetchedAt, source };
  const rainAmt = clamp01(0.35 + precipMm * 0.35);
  if (code === 95 || code === 96 || code === 99)
    return { ...base, condition: 'storm', label: 'Thunderstorm', cloudCover: Math.max(cloudCover, 0.9), precip: Math.max(rainAmt, 0.75), fog: 0.25 };
  if ([71, 73, 75, 77, 85, 86].includes(code))
    return { ...base, condition: 'snow', label: code >= 85 ? 'Snow showers' : 'Snow', cloudCover: Math.max(cloudCover, 0.75), precip: clamp01(0.4 + precipMm * 0.3), fog: 0.2 };
  if ([51, 53, 55, 56, 57].includes(code))
    return { ...base, condition: 'rain', label: 'Drizzle', cloudCover: Math.max(cloudCover, 0.7), precip: 0.3, fog: 0.15 };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code))
    return {
      ...base,
      condition: 'rain',
      label: code >= 80 ? 'Rain showers' : code === 65 || code === 82 ? 'Heavy rain' : 'Rain',
      cloudCover: Math.max(cloudCover, 0.8),
      precip: code === 65 || code === 82 ? 1 : rainAmt,
      fog: 0.2,
    };
  if (code === 45 || code === 48)
    return { ...base, condition: 'fog', label: 'Fog', cloudCover: Math.max(cloudCover, 0.85), precip: 0, fog: 1 };
  if (code === 3 || cloudCover > 0.72)
    return { ...base, condition: 'cloudy', label: 'Overcast', cloudCover: Math.max(cloudCover, 0.8), precip: 0, fog: 0.08 };
  if (code === 1 || code === 2 || cloudCover > 0.28)
    return { ...base, condition: 'partly', label: 'Partly cloudy', cloudCover: Math.max(cloudCover, 0.35), precip: 0, fog: 0 };
  return { ...base, condition: 'clear', label: 'Clear', cloudCover: Math.min(cloudCover, 0.18), precip: 0, fog: 0 };
}

export function parseOpenMeteo(json: unknown, fetchedAt: number): NashvilleWeather | null {
  const current = (json as { current?: Record<string, unknown> } | null)?.current;
  if (!current || typeof current.weather_code !== 'number') return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return weatherFromCode(
    current.weather_code,
    num(current.cloud_cover),
    num(current.precipitation),
    num(current.wind_speed_10m),
    typeof current.temperature_2m === 'number' ? Math.round(current.temperature_2m) : null,
    fetchedAt,
    'live',
  );
}

const CACHE_KEY = 'wclub-nashville-weather-v1';
export const WEATHER_REFRESH_MS = 20 * 60 * 1000;

function readCache(): NashvilleWeather | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NashvilleWeather;
    if (!parsed || typeof parsed.condition !== 'string') return null;
    return { ...parsed, source: 'cache' };
  } catch {
    return null;
  }
}

/**
 * Current Nashville weather from Open-Meteo (free, no key, CORS-open).
 * Falls back to the last good reading, then to clear. Never throws.
 */
export async function fetchNashvilleWeather(): Promise<NashvilleWeather> {
  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData) return readCache() ?? FALLBACK_WEATHER;
  const params = new URLSearchParams({
    latitude: String(NASHVILLE_LAT),
    longitude: String(NASHVILLE_LON),
    current: 'temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,is_day',
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'mph',
    timezone: NASHVILLE_TZ,
  });
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) throw new Error(`weather ${res.status}`);
    const weather = parseOpenMeteo(await res.json(), Date.now());
    if (!weather) throw new Error('weather shape');
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(weather));
    } catch {
      /* cache is best-effort */
    }
    return weather;
  } catch {
    return readCache() ?? FALLBACK_WEATHER;
  }
}

/** "Nashville 5:42 PM · Rain · 58°" for the small HUD readout. */
export function skyReadout(sun: SunState, weather: NashvilleWeather): string {
  const temp = weather.tempF !== null ? ` · ${weather.tempF}°` : '';
  return `Nashville ${sun.nashvilleClock} · ${weather.label}${temp}`;
}
