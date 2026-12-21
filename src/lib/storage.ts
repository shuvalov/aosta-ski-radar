import { DEFAULT_SETTINGS } from '../data/locations';
import type { ForecastApiResponse, StatusApiResponse, UserSettings } from '../types/ski';

const SETTINGS_KEY = 'aosta-ski-radar:settings:v1';
const FORECAST_CACHE_KEY = 'aosta-ski-radar:forecast:v1';
const STATUS_CACHE_KEY = 'aosta-ski-radar:status:v1';

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const adultsCount =
      typeof parsed.adultsCount === 'number' ? parsed.adultsCount : DEFAULT_SETTINGS.adultsCount;
    const juniorsCount =
      typeof parsed.juniorsCount === 'number' ? parsed.juniorsCount : DEFAULT_SETTINGS.juniorsCount;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      adultsCount,
      juniorsCount,
      skiersCount: adultsCount + juniorsCount,
      pilaPriceOverrides: {
        ...DEFAULT_SETTINGS.pilaPriceOverrides,
        ...(parsed.pilaPriceOverrides ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadCachedForecast(): ForecastApiResponse | null {
  try {
    const raw = localStorage.getItem(FORECAST_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ForecastApiResponse;
  } catch {
    return null;
  }
}

export function saveCachedForecast(data: ForecastApiResponse): void {
  try {
    localStorage.setItem(FORECAST_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export function loadCachedStatus(): StatusApiResponse | null {
  try {
    const raw = localStorage.getItem(STATUS_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StatusApiResponse;
  } catch {
    return null;
  }
}

export function saveCachedStatus(data: StatusApiResponse): void {
  try {
    localStorage.setItem(STATUS_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export async function clearAllAppCaches(): Promise<void> {
  try {
    localStorage.removeItem(FORECAST_CACHE_KEY);
    localStorage.removeItem(STATUS_CACHE_KEY);
  } catch {
    // Ignore
  }
  if (typeof caches !== 'undefined') {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHE' });
  }
}
