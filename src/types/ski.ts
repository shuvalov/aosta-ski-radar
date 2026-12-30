export type PassGroupTag = 'regional' | 'pila_local' | 'magic_skipass';

export type ResortId =
  | 'pila'
  | 'cervinia'
  | 'lathuile'
  | 'courmayeur'
  | 'monterosa'
  | 'torgnon'
  | 'crevacol'
  | 'cogne'
  | 'livigno';

export interface ResortConfig {
  id: ResortId;
  nameRu: string;
  shortNameRu: string;
  subtitleRu: string;
  lat: number;
  lon: number;
  /** Parking / main gondola departure coordinates for navigation links */
  driveLat: number;
  driveLon: number;
  baseElevation: number;
  blueZoneElevation: number;
  topElevation: number;
  /** Default drive time in minutes from Aosta / Bagnères (null for comparison-only resorts) */
  defaultDriveMinutesFromAosta: number | null;
  /** If true, do not calculate driving routes/times and exclude from Aosta Valley skipass & Skilife tables */
  skipRoute?: boolean;
  /** Optional custom label for the status link button (defaults to "Skilife") */
  statusLabelRu?: string;
  /** 1-5 rating for beginner / early-intermediate (blue + easy red slopes) */
  blueRedRating: number;
  windSheltered: boolean;
  highWindExposure: boolean;
  passGroups: PassGroupTag[];
  skilifeStatusUrl: string;
  webcamUrl: string;
  /** Station labels as they appear on skilife.ski/en/valle-daosta-slope-lift/ */
  skilifeStationNames: string[];
  notesRu: string;
}

export interface HourlyPoint {
  time: string; // YYYY-MM-DDTHH:MM (Europe/Rome)
  hour: number; // 0..23
  tempBlue: number;
  apparentTempBlue: number;
  freezingLevel: number;
  snowfallBlue: number; // cm
  rainBlue: number; // mm
  snowDepthBlue: number; // m -> converted to cm in API
  windSpeedBlue: number; // km/h
  windGustsBlue: number; // km/h
  windGustsTop: number; // km/h
  tempTop: number;
  cloudCover: number; // %
  cloudCoverLow: number; // %
  visibility: number; // meters
  sunshineDuration: number; // seconds per hour (0..3600)
  weatherCode: number;
}

export interface PastDaySummary {
  date: string; // YYYY-MM-DD
  snowfallSumCm: number;
  tempMaxBlue: number;
}

export interface ResortDailyForecast {
  date: string; // YYYY-MM-DD
  confidence: 'high' | 'trend';
  sourceModel: 'best_match' | 'ecmwf_ifs025';
  hourly: HourlyPoint[]; // 08:00..17:00 Europe/Rome
  overnightMinBlue: number | null;
  prevDayMaxBlue: number | null;
  freshSnow72hCm: number;
}

export interface ResortForecastPayload {
  resortId: ResortId;
  pastDays: PastDaySummary[];
  days: Record<string, ResortDailyForecast>;
}

export interface ForecastApiResponse {
  fetchedAt: string;
  timezone: 'Europe/Rome';
  availableDates: string[];
  resorts: Record<ResortId, ResortForecastPayload>;
  cached?: boolean;
}

export interface ResortLiveStatus {
  liftsOpen: number;
  liftsTotal: number;
  slopesOpen: number;
  slopesTotal: number;
  lastUpdate: string | null;
}

export interface StatusApiResponse {
  status: 'ok' | 'partial' | 'unavailable';
  fetchedAt: string;
  resorts: Partial<Record<ResortId, ResortLiveStatus>>;
  cached?: boolean;
}

export type InsightTone = 'positive' | 'warning' | 'danger' | 'neutral';

export interface ScoreInsight {
  text: string;
  tone: InsightTone;
}

export interface ScoreBreakdown {
  visibility: number; // max 30
  wind: number; // max 25
  snow: number; // max 25
  openness: number; // max 20 (or redistributed when live status unavailable)
}

export interface ResortScoreResult {
  score: number; // 0..100
  breakdown: ScoreBreakdown;
  insights: ScoreInsight[]; // top 2 concise Russian pros/cons
  windHoldRisk: boolean; // explicit red badge when top gusts > 55 km/h
  summary: {
    tempBlueAvg: number;
    tempBlueMin: number;
    tempBlueMax: number;
    topGustsMax: number;
    blueGustsMax: number;
    freezingLevelAvg: number;
    snowfallTotalCm: number;
    rainTotalMm: number;
    freshSnow72hCm: number;
    dominantWeatherCode: number;
    visibilityMinM: number;
    sunshineHours: number;
    cloudLowAvg: number;
  };
}

export type BaseLocationId =
  | 'bagneres'
  | 'aosta'
  | 'chatillon'
  | 'morgex'
  | 'courmayeur'
  | 'valtournenche'
  | 'custom';

export interface BaseLocationPreset {
  id: Exclude<BaseLocationId, 'custom'>;
  nameRu: string;
  subtitleRu: string;
  lat: number;
  lon: number;
  driveMinutes: Partial<Record<ResortId, number>>;
}

export interface UserSettings {
  baseLocationId: BaseLocationId;
  customLat: number;
  customLon: number;
  customName: string;
  skiDays: number; // 3..10, default 6
  skiersCount: number; // total skiers (kept for backwards compatibility)
  adultsCount: number; // 1..10, default 4
  juniorsCount: number; // 0..6 (8-16 y.o., Junior <16), default 1
  theme: 'light' | 'dark';
  pilaPriceOverrides: Partial<Record<number, number>>;
}
