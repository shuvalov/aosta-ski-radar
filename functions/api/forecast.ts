import { RESORTS, TRIP_DATES } from '../../src/data/resorts';
import type {
  ForecastApiResponse,
  HourlyPoint,
  PastDaySummary,
  ResortDailyForecast,
  ResortForecastPayload,
  ResortId,
} from '../../src/types/ski';

interface OpenMeteoLocationResponse {
  hourly?: {
    time: string[];
    temperature_2m?: (number | null)[];
    apparent_temperature?: (number | null)[];
    freezing_level_height?: (number | null)[];
    snowfall?: (number | null)[];
    rain?: (number | null)[];
    snow_depth?: (number | null)[];
    wind_speed_10m?: (number | null)[];
    wind_gusts_10m?: (number | null)[];
    cloud_cover?: (number | null)[];
    cloud_cover_low?: (number | null)[];
    visibility?: (number | null)[];
    sunshine_duration?: (number | null)[];
    weather_code?: (number | null)[];
  };
  daily?: {
    time: string[];
    snowfall_sum?: (number | null)[];
    temperature_2m_max?: (number | null)[];
  };
}

const FORECAST_TTL_SECONDS = 1800; // 30 minutes
const HOURLY_VARS = [
  'temperature_2m',
  'apparent_temperature',
  'freezing_level_height',
  'snowfall',
  'rain',
  'snow_depth',
  'wind_speed_10m',
  'wind_gusts_10m',
  'cloud_cover',
  'cloud_cover_low',
  'visibility',
  'sunshine_duration',
  'weather_code',
].join(',');

const DAILY_VARS = ['snowfall_sum', 'temperature_2m_max'].join(',');

function buildOpenMeteoUrl(model: 'best_match' | 'ecmwf_ifs025', forecastDays: number, pastDays: number): string {
  const lats: string[] = [];
  const lons: string[] = [];
  const elevs: string[] = [];

  for (const r of RESORTS) {
    // Point 2*i: blueZoneElevation
    lats.push(r.lat.toFixed(4));
    lons.push(r.lon.toFixed(4));
    elevs.push(String(r.blueZoneElevation));
    // Point 2*i + 1: topElevation
    lats.push(r.lat.toFixed(4));
    lons.push(r.lon.toFixed(4));
    elevs.push(String(r.topElevation));
  }

  const params = new URLSearchParams({
    latitude: lats.join(','),
    longitude: lons.join(','),
    elevation: elevs.join(','),
    hourly: HOURLY_VARS,
    daily: DAILY_VARS,
    models: model,
    forecast_days: String(forecastDays),
    timezone: 'Europe/Rome',
  });

  if (pastDays > 0) {
    params.set('past_days', String(pastDays));
  }

  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

function num(arr: (number | null)[] | undefined, idx: number, fallback: number): number {
  const v = arr?.[idx];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function estimateVisibility(cloudLow: number, snowfall: number, rain: number): number {
  if (cloudLow >= 85 && (snowfall > 0.5 || rain > 0.5)) return 900;
  if (cloudLow >= 80) return 2200;
  if (cloudLow >= 60) return 5000;
  return 18000;
}

function estimateSunshineSec(cloudCover: number, hour: number): number {
  if (hour < 9 || hour > 15) return Math.round(((100 - cloudCover) / 100) * 1800);
  return Math.round(((100 - cloudCover) / 100) * 3600);
}

function extractResortDays(
  blueData: OpenMeteoLocationResponse | undefined,
  topData: OpenMeteoLocationResponse | undefined,
  confidence: 'high' | 'trend',
  sourceModel: 'best_match' | 'ecmwf_ifs025',
  dailySnowMap: Map<string, number>,
  dailyMaxTempMap: Map<string, number>
): Record<string, ResortDailyForecast> {
  const result: Record<string, ResortDailyForecast> = {};
  const hourlyBlue = blueData?.hourly;
  const hourlyTop = topData?.hourly;
  if (!hourlyBlue?.time || !hourlyTop?.time) return result;

  // Record daily snowfall & max temp for 72h & freeze-thaw lookbacks
  const dailyTimes = blueData?.daily?.time ?? [];
  for (let d = 0; d < dailyTimes.length; d++) {
    const date = dailyTimes[d];
    const sf = blueData?.daily?.snowfall_sum?.[d];
    const tmax = blueData?.daily?.temperature_2m_max?.[d];
    if (typeof sf === 'number' && Number.isFinite(sf) && !dailySnowMap.has(date)) {
      dailySnowMap.set(date, sf);
    }
    if (typeof tmax === 'number' && Number.isFinite(tmax) && !dailyMaxTempMap.has(date)) {
      dailyMaxTempMap.set(date, tmax);
    }
  }

  // Group hourly indices by date
  const byDate = new Map<string, number[]>();
  for (let i = 0; i < hourlyBlue.time.length; i++) {
    const date = hourlyBlue.time[i].slice(0, 10);
    const list = byDate.get(date);
    if (list) list.push(i);
    else byDate.set(date, [i]);
  }

  for (const [date, indices] of byDate.entries()) {
    const skiHours: HourlyPoint[] = [];
    let overnightMin: number | null = null;

    for (const i of indices) {
      const timeStr = hourlyBlue.time[i];
      const hour = Number.parseInt(timeStr.slice(11, 13), 10);
      const tempBlue = num(hourlyBlue.temperature_2m, i, 0);

      if (hour >= 0 && hour <= 7) {
        overnightMin = overnightMin === null ? tempBlue : Math.min(overnightMin, tempBlue);
      }

      if (hour >= 8 && hour <= 17) {
        const cloudCover = num(hourlyBlue.cloud_cover, i, 50);
        const cloudCoverLow = num(hourlyBlue.cloud_cover_low, i, Math.round(cloudCover * 0.5));
        const snowfallBlue = num(hourlyBlue.snowfall, i, 0);
        const rainBlue = num(hourlyBlue.rain, i, 0);
        const rawVis = hourlyBlue.visibility?.[i];
        const visibility =
          typeof rawVis === 'number' && Number.isFinite(rawVis)
            ? rawVis
            : estimateVisibility(cloudCoverLow, snowfallBlue, rainBlue);
        const rawSun = hourlyBlue.sunshine_duration?.[i];
        const sunshineDuration =
          typeof rawSun === 'number' && Number.isFinite(rawSun)
            ? rawSun
            : estimateSunshineSec(cloudCover, hour);

        skiHours.push({
          time: timeStr,
          hour,
          tempBlue,
          apparentTempBlue: num(hourlyBlue.apparent_temperature, i, tempBlue),
          freezingLevel: num(hourlyBlue.freezing_level_height, i, 1800),
          snowfallBlue,
          rainBlue,
          snowDepthBlue: Math.round(num(hourlyBlue.snow_depth, i, 0) * 100), // meters -> cm
          windSpeedBlue: num(hourlyBlue.wind_speed_10m, i, 10),
          windGustsBlue: num(hourlyBlue.wind_gusts_10m, i, num(hourlyBlue.wind_speed_10m, i, 10) * 1.4),
          windGustsTop: num(hourlyTop.wind_gusts_10m, i, num(hourlyTop.wind_speed_10m, i, 15) * 1.4),
          tempTop: num(hourlyTop.temperature_2m, i, tempBlue - 4),
          cloudCover,
          cloudCoverLow,
          visibility,
          sunshineDuration,
          weatherCode: num(hourlyBlue.weather_code, i, 0),
        });
      }
    }

    if (skiHours.length === 0) continue;

    // Look up previous day's max temp & trailing 72h snowfall
    const dObj = new Date(`${date}T12:00:00Z`);
    const offsetDate = (deltaDays: number): string => {
      const copy = new Date(dObj.getTime() + deltaDays * 86400_000);
      return copy.toISOString().slice(0, 10);
    };

    const prev1 = offsetDate(-1);
    const prev2 = offsetDate(-2);
    const prev3 = offsetDate(-3);

    const prevDayMaxBlue = dailyMaxTempMap.has(prev1) ? (dailyMaxTempMap.get(prev1) ?? null) : null;
    const freshSnow72hCm =
      (dailySnowMap.get(prev1) ?? 0) +
      (dailySnowMap.get(prev2) ?? 0) +
      (dailySnowMap.get(prev3) ?? 0);

    result[date] = {
      date,
      confidence,
      sourceModel,
      hourly: skiHours,
      overnightMinBlue: overnightMin,
      prevDayMaxBlue,
      freshSnow72hCm: Math.round(freshSnow72hCm * 10) / 10,
    };
  }

  return result;
}

function getTodayRomeDate(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

const FORECAST_CACHE_VERSION = 'v2';

export const onRequestGet: PagesFunction = async (context) => {
  const url = new URL(context.request.url);
  const bypassCache = url.searchParams.get('refresh') === '1';

  const cache = caches.default;
  const cacheKey = new Request(`${url.origin}/api/forecast?v=${FORECAST_CACHE_VERSION}`, {
    method: 'GET',
  });

  if (!bypassCache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const body = await cached.text();
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=300, s-maxage=${FORECAST_TTL_SECONDS}`,
          'X-Cache': 'HIT',
        },
      });
    }
  }

  const todayRome = getTodayRomeDate();
  const tripStart = TRIP_DATES[0];
  const diffFromTripStart = Math.floor(
    (Date.parse(`${todayRome}T12:00:00Z`) - Date.parse(`${tripStart}T12:00:00Z`)) / 86400_000
  );
  // Cover all past trip days (from 26.12) plus 3 lookback days for 72h fresh snow & freeze-thaw
  const requiredPastDays = Math.min(92, Math.max(3, diffFromTripStart + 3));

  const shortUrl = buildOpenMeteoUrl('best_match', 6, requiredPastDays);
  const extUrl = buildOpenMeteoUrl('ecmwf_ifs025', 16, requiredPastDays);

  try {
    const [shortRes, extRes] = await Promise.all([
      fetch(shortUrl, { headers: { Accept: 'application/json' } }),
      fetch(extUrl, { headers: { Accept: 'application/json' } }),
    ]);

    if (!shortRes.ok && !extRes.ok) {
      return new Response(
        JSON.stringify({ error: 'Open-Meteo upstream error', status: shortRes.status }),
        { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    const shortJson: OpenMeteoLocationResponse[] = shortRes.ok
      ? ((await shortRes.json()) as OpenMeteoLocationResponse[])
      : [];
    const extJson: OpenMeteoLocationResponse[] = extRes.ok
      ? ((await extRes.json()) as OpenMeteoLocationResponse[])
      : [];

    const resortsPayload = {} as Record<ResortId, ResortForecastPayload>;
    const allDates = new Set<string>();

    for (let i = 0; i < RESORTS.length; i++) {
      const resort = RESORTS[i];
      const blueIdx = i * 2;
      const topIdx = i * 2 + 1;

      const dailySnowMap = new Map<string, number>();
      const dailyMaxTempMap = new Map<string, number>();

      // Populate past days from short-range response
      const pastDays: PastDaySummary[] = [];
      const shortBlue = shortJson[blueIdx];
      if (shortBlue?.daily?.time) {
        for (let d = 0; d < shortBlue.daily.time.length; d++) {
          const date = shortBlue.daily.time[d];
          const sf = shortBlue.daily.snowfall_sum?.[d] ?? 0;
          const tmax = shortBlue.daily.temperature_2m_max?.[d] ?? 0;
          dailySnowMap.set(date, sf ?? 0);
          dailyMaxTempMap.set(date, tmax ?? 0);
          if (date < todayRome) {
            pastDays.push({
              date,
              snowfallSumCm: Math.round((sf ?? 0) * 10) / 10,
              tempMaxBlue: Math.round((tmax ?? 0) * 10) / 10,
            });
          }
        }
      }

      const shortDays = extractResortDays(
        shortJson[blueIdx],
        shortJson[topIdx],
        'high',
        'best_match',
        dailySnowMap,
        dailyMaxTempMap
      );

      const extDays = extractResortDays(
        extJson[blueIdx],
        extJson[topIdx],
        'trend',
        'ecmwf_ifs025',
        dailySnowMap,
        dailyMaxTempMap
      );

      const mergedDays: Record<string, ResortDailyForecast> = {};

      // Add extended ECMWF days first (including past trip days as fallback)
      for (const [date, dayData] of Object.entries(extDays)) {
        if (date >= tripStart || date >= todayRome) {
          mergedDays[date] = dayData;
          allDates.add(date);
        }
      }

      // Override with high-resolution best_match (including all past trip days from 26.12)
      for (const [date, dayData] of Object.entries(shortDays)) {
        if (date >= tripStart || date >= todayRome) {
          mergedDays[date] = dayData;
          allDates.add(date);
        }
      }

      resortsPayload[resort.id] = {
        resortId: resort.id,
        pastDays,
        days: mergedDays,
      };
    }

    const payload: ForecastApiResponse = {
      fetchedAt: new Date().toISOString(),
      timezone: 'Europe/Rome',
      availableDates: Array.from(allDates).sort(),
      resorts: resortsPayload,
    };

    const jsonString = JSON.stringify(payload);
    const cacheResponse = new Response(jsonString, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=300, s-maxage=${FORECAST_TTL_SECONDS}`,
        'X-Cache': 'MISS',
      },
    });

    context.waitUntil(cache.put(cacheKey, cacheResponse.clone()));

    if (bypassCache) {
      return new Response(jsonString, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Cache': 'BYPASS',
        },
      });
    }

    return cacheResponse;
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'Failed to fetch Open-Meteo forecast',
        detail: err instanceof Error ? err.message : 'Unknown error',
      }),
      { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }
};
