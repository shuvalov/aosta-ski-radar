import { describe, expect, it } from 'vitest';
import { buildNavigationUrl, estimateDriveMinutes } from '../data/locations';
import { RESORT_BY_ID } from '../data/resorts';
import type { HourlyPoint, ResortDailyForecast } from '../types/ski';
import { scoreResortDay, scoreResortNow } from './scoring';
import { loadSettings } from './storage';

function makeHour(hour: number, overrides: Partial<HourlyPoint> = {}): HourlyPoint {
  return {
    time: `2026-12-27T${String(hour).padStart(2, '0')}:00`,
    hour,
    tempBlue: -4,
    apparentTempBlue: -6,
    freezingLevel: 1500,
    snowfallBlue: 0,
    rainBlue: 0,
    snowDepthBlue: 85,
    windSpeedBlue: 10,
    windGustsBlue: 16,
    windGustsTop: 22,
    tempTop: -8,
    cloudCover: 10,
    cloudCoverLow: 5,
    visibility: 20000,
    sunshineDuration: 3400,
    weatherCode: 0,
    ...overrides,
  };
}

function makeDay(
  hourlyOverrides: Partial<HourlyPoint> = {},
  dayOverrides: Partial<ResortDailyForecast> = {}
): ResortDailyForecast {
  const hourly = Array.from({ length: 10 }, (_, idx) => makeHour(8 + idx, hourlyOverrides));
  return {
    date: '2026-12-27',
    confidence: 'high',
    sourceModel: 'best_match',
    hourly,
    overnightMinBlue: -7,
    prevDayMaxBlue: -2,
    freshSnow72hCm: 12,
    ...dayOverrides,
  };
}

describe('scoring engine (Индекс комфорта — синие/лёгкие красные)', () => {
  it('gives a high score (85+) on a bluebird sunny winter day with fresh snow and open slopes', () => {
    const result = scoreResortDay(RESORT_BY_ID.pila, makeDay(), {
      liftsOpen: 14,
      liftsTotal: 15,
      slopesOpen: 33,
      slopesTotal: 37,
      lastUpdate: '27-12-2026 08:00',
    });

    expect(result.score).toBeGreaterThanOrEqual(88);
    expect(result.windHoldRisk).toBe(false);
    expect(result.insights.some((i) => i.text === 'Солнце весь день')).toBe(true);
  });

  it('heavily penalizes whiteout / fog / flat-light at blueZoneElevation', () => {
    const sunny = scoreResortDay(RESORT_BY_ID.pila, makeDay());
    const whiteout = scoreResortDay(
      RESORT_BY_ID.pila,
      makeDay({
        visibility: 500,
        cloudCover: 100,
        cloudCoverLow: 95,
        sunshineDuration: 0,
        weatherCode: 45,
      })
    );

    expect(whiteout.breakdown.visibility).toBeLessThanOrEqual(5);
    expect(sunny.score - whiteout.score).toBeGreaterThanOrEqual(25);
    expect(whiteout.insights[0].text).toBe('Опасно: плоский свет/туман');
    expect(whiteout.insights[0].tone).toBe('danger');
  });

  it('flags wind-hold risk with red badge when top gusts exceed 55 km/h', () => {
    const windy = scoreResortDay(
      RESORT_BY_ID.cervinia,
      makeDay({
        windGustsBlue: 48,
        windGustsTop: 68,
      })
    );

    expect(windy.windHoldRisk).toBe(true);
    expect(windy.breakdown.wind).toBeLessThanOrEqual(12);
    expect(windy.insights.some((i) => i.text === 'Риск закрытия подъёмников (ветер)')).toBe(true);
    expect(
      windy.insights.find((i) => i.text === 'Риск закрытия подъёмников (ветер)')?.tone
    ).toBe('danger');
  });

  it('penalizes freeze-thaw ice risk when previous day > +2°C and overnight < -3°C', () => {
    const normal = scoreResortDay(
      RESORT_BY_ID.courmayeur,
      makeDay({}, { prevDayMaxBlue: -1, overnightMinBlue: -6, freshSnow72hCm: 0 })
    );
    const icy = scoreResortDay(
      RESORT_BY_ID.courmayeur,
      makeDay({}, { prevDayMaxBlue: 4.5, overnightMinBlue: -5.5, freshSnow72hCm: 0 })
    );

    expect(icy.breakdown.snow).toBeLessThan(normal.breakdown.snow);
    expect(icy.insights.some((i) => i.text === 'Риск льда с утра')).toBe(true);
  });

  it('heavily penalizes rain above base / warm freezing level', () => {
    const rainy = scoreResortDay(
      RESORT_BY_ID.torgnon,
      makeDay(
        {
          tempBlue: 3.5,
          freezingLevel: 2400,
          rainBlue: 2.0,
          weatherCode: 63,
          cloudCover: 95,
          cloudCoverLow: 80,
          sunshineDuration: 0,
        },
        { freshSnow72hCm: 0 }
      )
    );

    expect(rainy.breakdown.snow).toBeLessThanOrEqual(5);
    expect(rainy.score).toBeLessThan(40);
    expect(rainy.insights.some((i) => i.text === 'Опасно: дождь на трассах')).toBe(true);
  });

  it('redistributes openness weight cleanly when live status is unavailable', () => {
    const withoutLive = scoreResortDay(RESORT_BY_ID.pila, makeDay(), undefined);
    const withFullLive = scoreResortDay(RESORT_BY_ID.pila, makeDay(), {
      liftsOpen: 15,
      liftsTotal: 15,
      slopesOpen: 37,
      slopesTotal: 37,
      lastUpdate: '27-12-2026 08:00',
    });

    // Both should yield near-100 scores on a perfect day without artificial cap at 80
    expect(withoutLive.score).toBeGreaterThanOrEqual(92);
    expect(Math.abs(withoutLive.score - withFullLive.score)).toBeLessThanOrEqual(5);
  });

  it('scores "Сейчас на склоне" for the specific current hour', () => {
    const day = makeDay();
    // Make 14:00 stormy and windy while morning is sunny
    day.hourly = day.hourly.map((h) =>
      h.hour === 14
        ? makeHour(14, { windGustsTop: 64, visibility: 600, cloudCoverLow: 95, sunshineDuration: 0 })
        : h
    );

    const morningNow = scoreResortNow(RESORT_BY_ID.pila, day, 10);
    const afternoonNow = scoreResortNow(RESORT_BY_ID.pila, day, 14);

    expect(morningNow.activeHour).toBe(10);
    expect(afternoonNow.activeHour).toBe(14);
    expect(morningNow.result.score).toBeGreaterThan(afternoonNow.result.score + 30);
    expect(afternoonNow.result.windHoldRisk).toBe(true);
  });

  it('does not penalize after-hours Skilife closures (e.g. Cervinia 16:47) and labels nighttime closure', () => {
    const eveningCervinia = scoreResortDay(
      RESORT_BY_ID.cervinia,
      makeDay(),
      {
        liftsOpen: 1,
        liftsTotal: 23,
        slopesOpen: 1,
        slopesTotal: 73,
        lastUpdate: '19-12-2026 16:48',
      },
      { isFutureDate: false, currentRomeHour: 21 }
    );

    expect(eveningCervinia.score).toBeGreaterThanOrEqual(90);
    expect(eveningCervinia.insights.some((i) => i.text === 'Открыто мало трасс')).toBe(false);
    expect(eveningCervinia.insights.some((i) => i.text === 'Подъёмники закрыты на ночь')).toBe(true);
  });

  it('ignores current live lift closure when scoring future dates (Tomorrow / 26.12-03.01)', () => {
    const tomorrowCervinia = scoreResortDay(
      RESORT_BY_ID.cervinia,
      makeDay(),
      {
        liftsOpen: 1,
        liftsTotal: 23,
        slopesOpen: 1,
        slopesTotal: 73,
        lastUpdate: '19-12-2026 16:48',
      },
      { isFutureDate: true, currentRomeHour: 21 }
    );

    expect(tomorrowCervinia.score).toBeGreaterThanOrEqual(90);
    expect(tomorrowCervinia.insights.some((i) => i.text === 'Открыто мало трасс')).toBe(false);
    expect(tomorrowCervinia.insights.some((i) => i.text === 'Подъёмники закрыты на ночь')).toBe(false);
  });

  it('heavily penalizes known scheduled future-day lift/resort closures', () => {
    const scheduledClosed = scoreResortDay(
      RESORT_BY_ID.cervinia,
      makeDay(),
      undefined,
      { isFutureDate: true, scheduledClosureReason: 'профилактика подъёмников' }
    );

    expect(scheduledClosed.score).toBeLessThanOrEqual(25);
    expect(scheduledClosed.breakdown.openness).toBe(0);
    expect(scheduledClosed.insights[0].text).toBe('Закрыто: профилактика подъёмников');
    expect(scheduledClosed.insights[0].tone).toBe('danger');
  });

  it('scores Livigno cleanly for comparison and skips route/drive-time calculation', () => {
    const livigno = RESORT_BY_ID.livigno;
    const sampleSettings = loadSettings();
    expect(livigno.skipRoute).toBe(true);
    expect(estimateDriveMinutes(livigno, sampleSettings)).toBeNull();
    expect(buildNavigationUrl(livigno, sampleSettings)).toBeNull();

    const result = scoreResortDay(livigno, makeDay(), undefined);
    expect(result.score).toBeGreaterThanOrEqual(90);
  });

  it('ignores today live lift closure when comparing past trip days', () => {
    const pastCervinia = scoreResortDay(
      RESORT_BY_ID.cervinia,
      makeDay(),
      {
        liftsOpen: 0,
        liftsTotal: 23,
        slopesOpen: 0,
        slopesTotal: 73,
        lastUpdate: '30-12-2026 17:00',
      },
      { isPastDate: true, currentRomeHour: 17 }
    );

    expect(pastCervinia.score).toBeGreaterThanOrEqual(90);
    expect(pastCervinia.insights.some((i) => i.text === 'Трассы сейчас закрыты')).toBe(false);
    expect(pastCervinia.insights.some((i) => i.text === 'Подъёмники закрыты на ночь')).toBe(false);
  });
});
