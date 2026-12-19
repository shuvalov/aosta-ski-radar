import { describe, expect, it } from 'vitest';
import { RESORTS } from '../data/resorts';
import type { ForecastApiResponse, HourlyPoint, ResortDailyForecast, ResortId } from '../types/ski';
import {
  OFFICIAL_RESORT_PRICE_CATALOG,
  compareSkiPasses,
  getCerviniaItalianPrice,
  getPilaPrice,
  getRegionalPrice,
} from './skipass';

function makeHour(hour: number, overrides: Partial<HourlyPoint> = {}): HourlyPoint {
  return {
    time: `2026-12-27T${String(hour).padStart(2, '0')}:00`,
    hour,
    tempBlue: -4,
    apparentTempBlue: -6,
    freezingLevel: 1500,
    snowfallBlue: 0,
    rainBlue: 0,
    snowDepthBlue: 80,
    windSpeedBlue: 10,
    windGustsBlue: 15,
    windGustsTop: 22,
    tempTop: -8,
    cloudCover: 15,
    cloudCoverLow: 10,
    visibility: 18000,
    sunshineDuration: 3200,
    weatherCode: 1,
    ...overrides,
  };
}

function makeForecastForTrip(
  customize: (resortId: ResortId, date: string) => Partial<HourlyPoint>
): ForecastApiResponse {
  const dates = ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30'];
  const resorts = {} as ForecastApiResponse['resorts'];

  for (const r of RESORTS) {
    const days: Record<string, ResortDailyForecast> = {};
    for (const date of dates) {
      const overrides = customize(r.id, date);
      days[date] = {
        date,
        confidence: 'trend',
        sourceModel: 'ecmwf_ifs025',
        hourly: Array.from({ length: 10 }, (_, idx) => makeHour(8 + idx, overrides)),
        overnightMinBlue: -6,
        prevDayMaxBlue: -2,
        freshSnow72hCm: 5,
      };
    }
    resorts[r.id] = { resortId: r.id, pastDays: [], days };
  }

  return {
    fetchedAt: '2026-12-19T12:00:00Z',
    timezone: 'Europe/Rome',
    availableDates: dates,
    resorts,
  };
}

describe('ski-pass cost comparison engine (2026/27 official rates + weather-driven recommendations)', () => {
  it('returns exact verified 2026/27 regional and Pila multi-day prices', () => {
    expect(getRegionalPrice(3)).toBe(221);
    expect(getRegionalPrice(6)).toBe(406);
    expect(getRegionalPrice(10)).toBe(606);

    expect(getPilaPrice(6)).toEqual({ price: 312, bonusOtherDays: 2 });
    expect(getPilaPrice(7)).toEqual({ price: 356, bonusOtherDays: 2 });
    expect(getPilaPrice(8)).toEqual({ price: 390, bonusOtherDays: 2 });
    expect(getPilaPrice(9)).toEqual({ price: 420, bonusOtherDays: 2 });
    expect(getPilaPrice(10)).toEqual({ price: 451, bonusOtherDays: 2 });

    expect(getCerviniaItalianPrice(3)).toEqual({
      price: 180.5,
      bonusOtherDays: 1,
      isExactOfficial: true,
    });
    expect(getCerviniaItalianPrice(6)).toEqual({
      price: 338,
      bonusOtherDays: 2,
      isExactOfficial: true,
    });
    expect(OFFICIAL_RESORT_PRICE_CATALOG.length).toBe(9);
  });

  it('respects user-editable Pila price overrides', () => {
    expect(getPilaPrice(6, { 6: 325 })).toEqual({ price: 325, bonusOtherDays: 2 });
  });

  it('recommends Regional when forecast shows other resorts clearly beat Pila on more days than Pila bonus days', () => {
    // Pila is foggy/flat-light on 4 days while Cervinia is sunny & calm
    const forecast = makeForecastForTrip((resortId, date) => {
      if (resortId === 'pila' && ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'].includes(date)) {
        return { visibility: 700, cloudCoverLow: 95, sunshineDuration: 0, weatherCode: 45 };
      }
      return {};
    });

    const res = compareSkiPasses({ skiDays: 6, skiersCount: 2, forecast });
    expect(res.bestOptionId).toBe('regional');
    expect(res.macro.daysOtherBeatsPilaCount).toBe(4);
    expect(res.recommendationTitleRu).toContain('Региональный');
  });

  it('recommends Pila Multi-day when forecast shows windy days on exposed ridges and Pila stays sheltered', () => {
    const forecast = makeForecastForTrip((resortId, date) => {
      if (
        (resortId === 'cervinia' || resortId === 'lathuile') &&
        ['2026-12-26', '2026-12-27', '2026-12-28'].includes(date)
      ) {
        return { windGustsTop: 68, windGustsBlue: 45 };
      }
      return {};
    });

    const res = compareSkiPasses({ skiDays: 6, skiersCount: 2, forecast });
    expect(res.bestOptionId).toBe('pila');
    expect(res.macro.windyDaysCount).toBe(3);
  });

  it('computes group totals and highlights Magic Skipass exclusions', () => {
    const res = compareSkiPasses({
      skiDays: 6,
      skiersCount: 2,
      status: {
        status: 'ok',
        fetchedAt: '2026-12-20T08:00:00Z',
        resorts: {
          crevacol: { liftsOpen: 2, liftsTotal: 3, slopesOpen: 8, slopesTotal: 12, lastUpdate: null },
          cogne: { liftsOpen: 2, liftsTotal: 4, slopesOpen: 4, slopesTotal: 8, lastUpdate: null },
        },
      },
    });

    const regional = res.options.find((o) => o.id === 'regional')!;
    const pila = res.options.find((o) => o.id === 'pila')!;
    const magic = res.options.find((o) => o.id === 'magic')!;

    expect(regional.totalPrice).toBe(406 * 2);
    expect(pila.totalPrice).toBe(312 * 2);
    expect(magic.totalPrice).toBe(100 * 2);
    expect(magic.caveatsRu.some((c) => c.includes('НЕ включает'))).toBe(true);
    expect(magic.prosRu.some((p) => p.includes('12/20'))).toBe(true);
  });
});
