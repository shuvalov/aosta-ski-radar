import type {
  HourlyPoint,
  ResortConfig,
  ResortDailyForecast,
  ResortLiveStatus,
  ResortScoreResult,
  ScoreInsight,
} from '../types/ski';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function pickDominantWeatherCode(points: HourlyPoint[]): number {
  if (points.length === 0) return 0;
  // Prioritize severe/precipitation codes, otherwise most frequent
  const counts = new Map<number, number>();
  for (const p of points) {
    counts.set(p.weatherCode, (counts.get(p.weatherCode) ?? 0) + 1);
  }
  let bestCode = points[0].weatherCode;
  let bestCount = -1;
  for (const [code, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestCode = code;
    }
  }
  return bestCode;
}

interface CandidateInsight extends ScoreInsight {
  priority: number;
}

export interface ScoringOptions {
  /** True when scoring a future date (e.g. tomorrow or 26.12-03.01) so today's live lift status does not skew the forecast */
  isFutureDate?: boolean;
  /** True when scoring a past trip day so today's live lift status does not skew historical comparison */
  isPastDate?: boolean;
  /** Current hour in Europe/Rome (0..23) to detect nighttime/after-hours lift closures */
  currentRomeHour?: number;
  /** Known scheduled closure for the target date (e.g. off-season or planned lift shutdown) */
  scheduledClosureReason?: string;
}

/**
 * Parse HH:MM from Skilife timestamp ("DD-MM-YYYY HH:MM") and detect after-hours closures (>= 16:30).
 */
export function isAfterHoursSkilifeStatus(
  liveStatus: ResortLiveStatus | undefined,
  currentRomeHour?: number
): boolean {
  if (!liveStatus) return false;
  const slopeRatio =
    liveStatus.slopesTotal > 0 ? liveStatus.slopesOpen / liveStatus.slopesTotal : 1;
  const liftRatio =
    liveStatus.liftsTotal > 0 ? liveStatus.liftsOpen / liveStatus.liftsTotal : slopeRatio;
  const openRatio = slopeRatio * 0.7 + liftRatio * 0.3;

  // Only treat as after-hours shutdown when almost everything is closed
  if (openRatio >= 0.25) return false;

  if (liveStatus.lastUpdate) {
    const timeMatch = liveStatus.lastUpdate.match(/(\d{2}):(\d{2})/);
    if (timeMatch) {
      const hh = Number.parseInt(timeMatch[1], 10);
      const mm = Number.parseInt(timeMatch[2], 10);
      if (hh > 16 || (hh === 16 && mm >= 30) || hh < 8) {
        return true;
      }
    }
  }

  if (typeof currentRomeHour === 'number' && (currentRomeHour >= 17 || currentRomeHour < 8)) {
    return true;
  }

  return false;
}

/**
 * Core deterministic comfort score (0-100) for beginner / early-intermediate skiers
 * (blue slopes & easy red slopes) over a set of hourly points.
 */
export function computeComfortScoreFromHours(
  resort: ResortConfig,
  points: HourlyPoint[],
  meta: {
    overnightMinBlue: number | null;
    prevDayMaxBlue: number | null;
    freshSnow72hCm: number;
  },
  liveStatus?: ResortLiveStatus,
  options: ScoringOptions = {}
): ResortScoreResult {
  if (points.length === 0) {
    return {
      score: 0,
      breakdown: { visibility: 0, wind: 0, snow: 0, openness: 0 },
      insights: [{ text: 'Нет данных прогноза', tone: 'neutral' }],
      windHoldRisk: false,
      summary: {
        tempBlueAvg: 0,
        tempBlueMin: 0,
        tempBlueMax: 0,
        topGustsMax: 0,
        blueGustsMax: 0,
        freezingLevelAvg: 0,
        snowfallTotalCm: 0,
        rainTotalMm: 0,
        freshSnow72hCm: 0,
        dominantWeatherCode: 3,
        visibilityMinM: 0,
        sunshineHours: 0,
        cloudLowAvg: 100,
      },
    };
  }

  const insights: CandidateInsight[] = [];

  // Aggregate key meteorological metrics
  const tempBlueAvg = avg(points.map((p) => p.tempBlue));
  const tempBlueMin = Math.min(...points.map((p) => p.tempBlue));
  const tempBlueMax = Math.max(...points.map((p) => p.tempBlue));
  const topGustsMax = Math.max(...points.map((p) => p.windGustsTop));
  const blueGustsMax = Math.max(...points.map((p) => p.windGustsBlue));
  const freezingLevelAvg = avg(points.map((p) => p.freezingLevel));
  const snowfallTotalCm = points.reduce((s, p) => s + Math.max(0, p.snowfallBlue), 0);
  const rainTotalMm = points.reduce((s, p) => s + Math.max(0, p.rainBlue), 0);
  const visibilityMinM = Math.min(...points.map((p) => p.visibility));
  const visibilityAvgM = avg(points.map((p) => p.visibility));
  const cloudLowAvg = avg(points.map((p) => p.cloudCoverLow));
  const cloudCoverAvg = avg(points.map((p) => p.cloudCover));
  const sunshineRatio = avg(points.map((p) => clamp(p.sunshineDuration / 3600, 0, 1)));
  const sunshineHours = points.reduce((s, p) => s + clamp(p.sunshineDuration / 3600, 0, 1), 0);
  const hasFogCode = points.some((p) => p.weatherCode === 45 || p.weatherCode === 48);

  // =========================================================================
  // 1. Visibility & Light (max 30 pts)
  // High sensitivity to flat-light / fog / whiteout for beginners on blue runs
  // =========================================================================
  let visPts = 14 + sunshineRatio * 14; // 14..28 baseline from sunshine
  if (visibilityAvgM >= 10000 && cloudLowAvg < 30) {
    visPts += 4;
  }

  // Heavy penalty for fog / whiteout / flat light
  if (visibilityMinM < 800 || (hasFogCode && cloudLowAvg >= 70)) {
    visPts -= 20;
    insights.push({ text: 'Опасно: плоский свет/туман', tone: 'danger', priority: 95 });
  } else if (visibilityMinM < 1800 || cloudLowAvg >= 75) {
    visPts -= 13;
    insights.push({ text: 'Опасно: плоский свет/туман', tone: 'warning', priority: 82 });
  } else if (cloudLowAvg >= 50) {
    visPts -= 6;
    insights.push({ text: 'Слабый контраст (облака)', tone: 'warning', priority: 45 });
  } else if (sunshineRatio >= 0.65 && cloudCoverAvg <= 35) {
    insights.push({ text: 'Солнце весь день', tone: 'positive', priority: 70 });
  } else if (sunshineRatio >= 0.45 && visibilityMinM >= 8000) {
    insights.push({ text: 'Хорошая видимость', tone: 'positive', priority: 40 });
  }

  visPts = clamp(visPts, 0, 30);

  // =========================================================================
  // 2. Wind & Lift-Hold Risk (max 25 pts)
  // =========================================================================
  let windPts = 25;
  const windHoldRisk = topGustsMax > 55;

  if (blueGustsMax > 35) {
    windPts -= Math.min(14, (blueGustsMax - 35) * 0.55);
  }
  if (topGustsMax > 50) {
    windPts -= Math.min(16, (topGustsMax - 50) * 0.6);
  }
  // Extra exposure penalty for high open ridges (Cervinia, La Thuile, Monterosa)
  if (resort.highWindExposure && topGustsMax > 45) {
    windPts -= 3;
  }
  // Small bonus for wind-sheltered tree-lined resorts (Pila, Torgnon, Cogne) on breezy days
  if (resort.windSheltered && topGustsMax >= 35 && topGustsMax <= 55) {
    windPts += 2;
  }

  if (windHoldRisk) {
    insights.push({ text: 'Риск закрытия подъёмников (ветер)', tone: 'danger', priority: 100 });
  } else if (topGustsMax > 45 || blueGustsMax > 35) {
    insights.push({ text: 'Сильный ветер наверху', tone: 'warning', priority: 76 });
  } else if (topGustsMax <= 25 && blueGustsMax <= 20) {
    insights.push({ text: 'Штиль на склонах', tone: 'positive', priority: 35 });
  }

  windPts = clamp(windPts, 0, 25);

  // =========================================================================
  // 3. Snow Quality (max 25 pts)
  // Optimal blueZone temp: -8°C to -1°C
  // =========================================================================
  let snowPts = 21;

  // Temperature comfort & snow preservation
  if (tempBlueAvg >= -8 && tempBlueAvg <= -1) {
    snowPts += 2; // crisp winter snow
  } else if (tempBlueAvg < -8) {
    // Very cold: snow is fast/squeaky, slight comfort penalty below -12°C
    if (tempBlueAvg < -12) {
      snowPts -= Math.min(6, (-12 - tempBlueAvg) * 0.8);
      insights.push({ text: 'Морозно на склоне', tone: 'neutral', priority: 38 });
    }
  } else if (tempBlueAvg > -1 && tempBlueAvg <= 2) {
    snowPts -= (tempBlueAvg + 1) * 1.5;
  } else if (tempBlueAvg > 2) {
    // Wet slush
    snowPts -= 5 + Math.min(10, (tempBlueAvg - 2) * 2.5);
    insights.push({ text: 'Мокрый тяжёлый снег', tone: 'warning', priority: 78 });
  }

  // Rain penalty (very unpleasant + ruins blue pistes)
  if (rainTotalMm > 0.2) {
    snowPts -= Math.min(16, 8 + rainTotalMm * 2);
    insights.push({ text: 'Опасно: дождь на трассах', tone: 'danger', priority: 96 });
  }

  // Freezing level above blueZoneElevation
  if (freezingLevelAvg > resort.blueZoneElevation + 100) {
    const excessM = freezingLevelAvg - resort.blueZoneElevation;
    snowPts -= Math.min(8, (excessM / 200) * 2.5);
  }

  // Freeze-thaw ice risk: previous day > +2°C followed by overnight freeze < -3°C
  const freezeThawIce =
    meta.prevDayMaxBlue !== null &&
    meta.prevDayMaxBlue > 2 &&
    ((meta.overnightMinBlue !== null && meta.overnightMinBlue < -3) || tempBlueMin < -3);

  if (freezeThawIce) {
    snowPts -= 8;
    insights.push({ text: 'Риск льда с утра', tone: 'warning', priority: 86 });
  }

  // Fresh snow bonus (5-25 cm in past 72h)
  if (meta.freshSnow72hCm >= 5 && meta.freshSnow72hCm <= 25) {
    snowPts += 4;
    insights.push({
      text: `Свежий снег (${Math.round(meta.freshSnow72hCm)} см)`,
      tone: 'positive',
      priority: 65,
    });
  } else if (meta.freshSnow72hCm > 25) {
    // Deep snow is nice, though slightly bumpy for beginners on blue slopes
    snowPts += 2;
    insights.push({
      text: `Снегопады (${Math.round(meta.freshSnow72hCm)} см)`,
      tone: 'positive',
      priority: 58,
    });
  }

  snowPts = clamp(snowPts, 0, 25);

  // =========================================================================
  // 4. Openness & Blue-Slope Friendliness (max 20 pts, or redistributed)
  // =========================================================================
  const staticBlueRatio = clamp((resort.blueRedRating - 1) / 4, 0, 1); // 1..5 -> 0..1
  const hasLiveStatus =
    liveStatus !== undefined && (liveStatus.slopesTotal > 0 || liveStatus.liftsTotal > 0);
  const afterHoursClosure = isAfterHoursSkilifeStatus(liveStatus, options.currentRomeHour);
  const isNonTodayDate = Boolean(options.isFutureDate || options.isPastDate);
  const shouldUseLiveOpenness = hasLiveStatus && !isNonTodayDate && !afterHoursClosure;

  let opennessPts: number;
  let finalScore: number;

  if (options.scheduledClosureReason) {
    // Known future/scheduled closure: never ignore it
    opennessPts = 0;
    finalScore = Math.min(25, (visPts + windPts + snowPts) * 0.3);
    insights.push({
      text: `Закрыто: ${options.scheduledClosureReason}`,
      tone: 'danger',
      priority: 105,
    });
  } else if (shouldUseLiveOpenness && liveStatus) {
    const slopeRatio =
      liveStatus.slopesTotal > 0 ? clamp(liveStatus.slopesOpen / liveStatus.slopesTotal, 0, 1) : 0;
    const liftRatio =
      liveStatus.liftsTotal > 0 ? clamp(liveStatus.liftsOpen / liveStatus.liftsTotal, 0, 1) : slopeRatio;
    const openRatio = slopeRatio * 0.7 + liftRatio * 0.3;

    // 10 pts static blue friendliness + 10 pts live open ratio
    opennessPts = staticBlueRatio * 10 + openRatio * 10;

    if (liveStatus.slopesTotal > 0 && liveStatus.slopesOpen === 0) {
      opennessPts = 0;
      insights.push({ text: 'Трассы сейчас закрыты', tone: 'danger', priority: 98 });
    } else if (openRatio < 0.35) {
      insights.push({ text: 'Открыто мало трасс', tone: 'warning', priority: 72 });
    } else if (openRatio >= 0.75 && resort.blueRedRating >= 4.5) {
      insights.push({ text: 'Отличные синие трассы', tone: 'positive', priority: 50 });
    }

    finalScore = visPts + windPts + snowPts + opennessPts;
  } else {
    // Live status unavailable, non-today date (future or past trip day), or after-hours nighttime closure:
    // keep static blue-friendliness (10 pts) and redistribute remaining 10 pts across weather (80 -> 90 pts)
    const weatherSum = visPts + windPts + snowPts; // 0..80
    const scaledWeather = weatherSum * (90 / 80);
    opennessPts = staticBlueRatio * 10;
    finalScore = scaledWeather + opennessPts;

    if (!isNonTodayDate && afterHoursClosure) {
      insights.push({ text: 'Подъёмники закрыты на ночь', tone: 'neutral', priority: 74 });
    } else if (resort.blueRedRating >= 4.5) {
      insights.push({ text: 'Отличные синие трассы', tone: 'positive', priority: 30 });
    }
  }

  // Deduplicate and take top 2 insights by priority
  const seen = new Set<string>();
  const topInsights: ScoreInsight[] = insights
    .sort((a, b) => b.priority - a.priority)
    .filter((item) => {
      if (seen.has(item.text)) return false;
      seen.add(item.text);
      return true;
    })
    .slice(0, 2)
    .map(({ text, tone }) => ({ text, tone }));

  if (topInsights.length === 0) {
    topInsights.push({ text: 'Ровные условия катания', tone: 'neutral' });
  }

  return {
    score: Math.round(clamp(finalScore, 0, 100)),
    breakdown: {
      visibility: Math.round(visPts),
      wind: Math.round(windPts),
      snow: Math.round(snowPts),
      openness: Math.round(opennessPts),
    },
    insights: topInsights,
    windHoldRisk,
    summary: {
      tempBlueAvg: Math.round(tempBlueAvg * 10) / 10,
      tempBlueMin: Math.round(tempBlueMin * 10) / 10,
      tempBlueMax: Math.round(tempBlueMax * 10) / 10,
      topGustsMax: Math.round(topGustsMax),
      blueGustsMax: Math.round(blueGustsMax),
      freezingLevelAvg: Math.round(freezingLevelAvg),
      snowfallTotalCm: Math.round(snowfallTotalCm * 10) / 10,
      rainTotalMm: Math.round(rainTotalMm * 10) / 10,
      freshSnow72hCm: Math.round(meta.freshSnow72hCm * 10) / 10,
      dominantWeatherCode: pickDominantWeatherCode(points),
      visibilityMinM: Math.round(visibilityMinM),
      sunshineHours: Math.round(sunshineHours * 10) / 10,
      cloudLowAvg: Math.round(cloudLowAvg),
    },
  };
}

/**
 * Score a full ski day using the 09:00-16:00 Europe/Rome window.
 */
export function scoreResortDay(
  resort: ResortConfig,
  dayForecast: ResortDailyForecast,
  liveStatus?: ResortLiveStatus,
  options: ScoringOptions = {}
): ResortScoreResult {
  const windowHours = dayForecast.hourly.filter((h) => h.hour >= 9 && h.hour <= 16);
  const points = windowHours.length > 0 ? windowHours : dayForecast.hourly;
  return computeComfortScoreFromHours(
    resort,
    points,
    {
      overnightMinBlue: dayForecast.overnightMinBlue,
      prevDayMaxBlue: dayForecast.prevDayMaxBlue,
      freshSnow72hCm: dayForecast.freshSnow72hCm,
    },
    liveStatus,
    options
  );
}

/**
 * Score "Сейчас на склоне" using the current (or nearest ski-hour) point.
 */
export function scoreResortNow(
  resort: ResortConfig,
  dayForecast: ResortDailyForecast,
  currentRomeHour: number,
  liveStatus?: ResortLiveStatus
): { result: ResortScoreResult; activeHour: number } {
  const clampedHour = clamp(currentRomeHour, 8, 17);
  let nearest = dayForecast.hourly[0];
  let minDiff = Infinity;

  for (const h of dayForecast.hourly) {
    const diff = Math.abs(h.hour - clampedHour);
    if (diff < minDiff) {
      minDiff = diff;
      nearest = h;
    }
  }

  const points = nearest ? [nearest] : dayForecast.hourly;
  return {
    result: computeComfortScoreFromHours(
      resort,
      points,
      {
        overnightMinBlue: dayForecast.overnightMinBlue,
        prevDayMaxBlue: dayForecast.prevDayMaxBlue,
        freshSnow72hCm: dayForecast.freshSnow72hCm,
      },
      liveStatus,
      { isFutureDate: false, currentRomeHour }
    ),
    activeHour: nearest?.hour ?? clampedHour,
  };
}
