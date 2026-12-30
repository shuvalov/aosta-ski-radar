import type { BaseLocationPreset, ResortConfig, ResortId, UserSettings } from '../types/ski';

/**
 * Default base location: P9X8+PM8 Bagnères, Saint-Christophe, Aosta Valley, Italy
 * Full Plus Code: 8FQ9P9X8+PM8 -> 45.7493°N, 7.3667°E
 */
export const BASE_LOCATION_PRESETS: BaseLocationPreset[] = [
  {
    id: 'bagneres',
    nameRu: 'Bagnères (Saint-Christophe)',
    subtitleRu: 'P9X8+PM8 · над Aosta Est (по умолчанию)',
    lat: 45.7493,
    lon: 7.3667,
    driveMinutes: {
      pila: 12, // to Aosta-Pila gondola parking
      cervinia: 52,
      lathuile: 52,
      courmayeur: 38,
      monterosa: 62,
      torgnon: 34,
      crevacol: 28,
      cogne: 36,
    },
  },
  {
    id: 'aosta',
    nameRu: 'Аоста (центр)',
    subtitleRu: 'Рядом с гондолой Пилы',
    lat: 45.7372,
    lon: 7.3201,
    driveMinutes: {
      pila: 7,
      cervinia: 56,
      lathuile: 48,
      courmayeur: 35,
      monterosa: 66,
      torgnon: 38,
      crevacol: 26,
      cogne: 34,
    },
  },
  {
    id: 'chatillon',
    nameRu: 'Шатийон (Châtillon)',
    subtitleRu: 'Выезд в сторону Червинии и Торньона',
    lat: 45.7498,
    lon: 7.6164,
    driveMinutes: {
      pila: 28,
      cervinia: 34,
      lathuile: 66,
      courmayeur: 52,
      monterosa: 44,
      torgnon: 18,
      crevacol: 46,
      cogne: 52,
    },
  },
  {
    id: 'morgex',
    nameRu: 'Морже (Morgex)',
    subtitleRu: 'Верхняя долина · близко к Курмайору и Ла-Тюилю',
    lat: 45.7582,
    lon: 7.0394,
    driveMinutes: {
      pila: 32,
      cervinia: 74,
      lathuile: 20,
      courmayeur: 14,
      monterosa: 84,
      torgnon: 56,
      crevacol: 42,
      cogne: 46,
    },
  },
  {
    id: 'courmayeur',
    nameRu: 'Курмайор (Courmayeur)',
    subtitleRu: 'У подножия Монблана',
    lat: 45.7969,
    lon: 6.9689,
    driveMinutes: {
      pila: 38,
      cervinia: 82,
      lathuile: 22,
      courmayeur: 5,
      monterosa: 92,
      torgnon: 64,
      crevacol: 50,
      cogne: 54,
    },
  },
  {
    id: 'valtournenche',
    nameRu: 'Вальтурнанш (Valtournenche)',
    subtitleRu: 'Долина Червинии',
    lat: 45.8794,
    lon: 7.6247,
    driveMinutes: {
      pila: 46,
      cervinia: 14,
      lathuile: 84,
      courmayeur: 70,
      monterosa: 62,
      torgnon: 22,
      crevacol: 64,
      cogne: 70,
    },
  },
];

export const DEFAULT_SETTINGS: UserSettings = {
  baseLocationId: 'bagneres',
  customLat: 45.7493,
  customLon: 7.3667,
  customName: 'Bagnères (P9X8+PM8)',
  skiDays: 6,
  skiersCount: 5,
  adultsCount: 4,
  juniorsCount: 1,
  theme: 'light',
  pilaPriceOverrides: {},
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function getActiveBaseCoords(settings: UserSettings): { lat: number; lon: number; label: string } {
  if (settings.baseLocationId === 'custom') {
    return {
      lat: settings.customLat,
      lon: settings.customLon,
      label: settings.customName || `${settings.customLat.toFixed(4)}, ${settings.customLon.toFixed(4)}`,
    };
  }
  const preset =
    BASE_LOCATION_PRESETS.find((p) => p.id === settings.baseLocationId) ?? BASE_LOCATION_PRESETS[0];
  return { lat: preset.lat, lon: preset.lon, label: preset.nameRu };
}

export function estimateDriveMinutes(resort: ResortConfig, settings: UserSettings): number | null {
  if (resort.skipRoute) return null;
  if (settings.baseLocationId !== 'custom') {
    const preset = BASE_LOCATION_PRESETS.find((p) => p.id === settings.baseLocationId);
    const presetMinutes = preset?.driveMinutes[resort.id];
    if (typeof presetMinutes === 'number') {
      return presetMinutes;
    }
  }
  // Mountain road factor (~1.55x straight-line distance at ~48 km/h average in Alpine valleys)
  const km = haversineKm(settings.customLat, settings.customLon, resort.driveLat, resort.driveLon);
  return Math.max(8, Math.round(((km * 1.55) / 48) * 60));
}

export function buildNavigationUrl(resort: ResortConfig, settings: UserSettings): string | null {
  if (resort.skipRoute) return null;
  const origin = getActiveBaseCoords(settings);
  // Google Maps universal directions link works on iOS, Android, and desktop
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat.toFixed(5)},${origin.lon.toFixed(
    5
  )}&destination=${resort.driveLat.toFixed(5)},${resort.driveLon.toFixed(5)}&travelmode=driving`;
}

export function getPresetById(id: string): BaseLocationPreset | undefined {
  return BASE_LOCATION_PRESETS.find((p) => p.id === id);
}

export const RESORT_DRIVE_MAP_IDS: ResortId[] = [
  'pila',
  'cervinia',
  'lathuile',
  'courmayeur',
  'monterosa',
  'torgnon',
  'crevacol',
  'cogne',
];
