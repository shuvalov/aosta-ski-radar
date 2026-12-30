import { RESORTS, RESORT_BY_ID, TRIP_DATES } from '../data/resorts';
import type {
  ForecastApiResponse,
  ResortId,
  StatusApiResponse,
} from '../types/ski';
import { scoreResortDay } from './scoring';

/**
 * Official 2026/27 Aosta Valley Regional consecutive multi-day adult rates (EUR)
 * Source: https://www.skilife.ski/en/skipass/rates/multi-day-consecutive-days/
 */
export const REGIONAL_MULTIDAY_PRICES: Record<number, number> = {
  3: 221,
  4: 289,
  5: 348,
  6: 406,
  7: 460,
  8: 513,
  9: 560,
  10: 606,
};

/**
 * Official 2026/27 Aosta Valley Regional Junior 8–16 y.o. (born after 31/10/2010) rates (EUR)
 * Source: https://www.skilife.ski/en/skipass/rates/multi-day-consecutive-days/
 */
export const REGIONAL_MULTIDAY_JUNIOR_PRICES: Record<number, number> = {
  3: 155,
  4: 202,
  5: 244,
  6: 284,
  7: 322,
  8: 359,
  9: 392,
  10: 424,
};

/**
 * Official 2026/27 Pila consecutive multi-day adult & Junior <16 rates (EUR) + bonus days at other Aosta Valley resorts
 * Source: https://pila.it/en/skipass-pila/multiday-consecutive-skipass/
 */
export const PILA_MULTIDAY_DEFAULT_PRICES: Record<
  number,
  { price: number; juniorPrice: number; bonusOtherDays: number }
> = {
  3: { price: 170, juniorPrice: 119, bonusOtherDays: 1 },
  4: { price: 222, juniorPrice: 155, bonusOtherDays: 1 },
  5: { price: 269, juniorPrice: 188, bonusOtherDays: 1 },
  6: { price: 312, juniorPrice: 218, bonusOtherDays: 2 },
  7: { price: 356, juniorPrice: 249, bonusOtherDays: 2 },
  8: { price: 390, juniorPrice: 273, bonusOtherDays: 2 },
  9: { price: 420, juniorPrice: 294, bonusOtherDays: 2 },
  10: { price: 451, juniorPrice: 316, bonusOtherDays: 2 },
};

/**
 * Official 2026/27 Breuil-Cervinia / Valtournenche (Italian side, includes Torgnon & Chamois)
 * consecutive multi-day adult & Junior <16 rates (EUR) + bonus days at other Aosta Valley resorts
 * Source: Cervino S.p.A. / https://www.skilife.ski/en/cervinia/prices/
 */
export const CERVINIA_ITALIAN_MULTIDAY_PRICES: Record<
  number,
  { price: number; juniorPrice: number; bonusOtherDays: number }
> = {
  3: { price: 180.5, juniorPrice: 126.5, bonusOtherDays: 1 },
  4: { price: 235.5, juniorPrice: 165, bonusOtherDays: 1 },
  5: { price: 288, juniorPrice: 201.5, bonusOtherDays: 1 },
  6: { price: 338, juniorPrice: 236.5, bonusOtherDays: 2 },
};

/** Official 2026/27 Magic Skipass rates (6 days across 11 small resorts, max 3d/resort) */
export const MAGIC_SKIPASS_PRICE_6D = 100;
export const MAGIC_SKIPASS_JUNIOR_PRICE_6D = 80; // Official Junior <16 (born after 31/10/2010)

/**
 * Exact official 2026/27 High Season (Christmas/New Year holidays) single-day adult & Junior <16 rates (EUR):
 * - Breuil-Cervinia / Valtournenche (Italian side, Cervino S.p.A., flat all-season): €64.00 / Junior €45.00
 * - Breuil-Cervinia + Zermatt (International): €88.00
 * - Courmayeur (skilife.ski/en/courmayeur/prices/): €75.00
 * - La Thuile - La Rosière (skilife.ski/en/la-thuile/prices/, high-season max): €61.00
 * - Monterosa Ski 3 Valleys (monterosaski.eu dynamic max): €71.00
 * - Pila (pila.it/en/skipass-pila/daily-skipass/): €60.00 / Junior €42.00
 * - Torgnon (skilife.ski/en/torgnon/prices/, high-season max): €39.50 / Junior €27.50
 * - Crévacol (skilife.ski/en/crevacol/prices/): €38.00
 * - Cogne (skilife.ski/en/cogne/prices/): €38.00
 */
export const SINGLE_DAY_CERVINIA_EUR = 64;
export const SINGLE_DAY_CERVINIA_JUNIOR_EUR = 45;
export const SINGLE_DAY_CERVINIA_INTL_EUR = 88;
export const SINGLE_DAY_COURMAYEUR_EUR = 75;
export const SINGLE_DAY_LATHUILE_EUR = 61;
export const SINGLE_DAY_MONTEROSA_MAX_EUR = 71;
export const SINGLE_DAY_PILA_EUR = 60;
export const SINGLE_DAY_PILA_JUNIOR_EUR = 42;
export const SINGLE_DAY_TORGNON_EUR = 39.5;
export const SINGLE_DAY_TORGNON_JUNIOR_EUR = 27.5;
export const SINGLE_DAY_CREVACOL_EUR = 38;
export const SINGLE_DAY_COGNE_EUR = 38;

export interface OfficialResortRateRow {
  id: string;
  nameRu: string;
  day1: string;
  halfDay: string;
  day6: string;
  noteRu: string;
  sourceUrl: string;
}

/**
 * Complete official 2026/27 High Season adult price catalog for all 8 resorts + regional/international passes.
 */
export const OFFICIAL_RESORT_PRICE_CATALOG: OfficialResortRateRow[] = [
  {
    id: 'pila',
    nameRu: 'Пила (Pila)',
    day1: '€60',
    halfDay: '€55 (4ч)',
    day6: '€312',
    noteRu: '3–5д: +1д в долине; 6–10д: +2д в долине',
    sourceUrl: 'https://pila.it/en/skipass-pila/multiday-consecutive-skipass/',
  },
  {
    id: 'cervinia',
    nameRu: 'Червиния / Вальтурнанш (Италия)',
    day1: '€64',
    halfDay: '€51',
    day6: '€338',
    noteRu: 'Вкл. Торньон + 1–2д в др. курортах долины',
    sourceUrl: 'https://www.skilife.ski/en/cervinia/prices/',
  },
  {
    id: 'cervinia_zermatt',
    nameRu: 'Червиния + Церматт (International)',
    day1: '€88',
    halfDay: '—',
    day6: '€464.50',
    noteRu: 'Швейцария + Италия; Региональный+Церматт 6д: €479',
    sourceUrl: 'https://www.skilife.ski/en/skipass/rates/international-skipass/',
  },
  {
    id: 'courmayeur',
    nameRu: 'Курмайор (Courmayeur)',
    day1: '€75',
    halfDay: '€70 (4ч)',
    day6: '€396',
    noteRu: '1д + SkyWay Monte Bianco: €90',
    sourceUrl: 'https://www.skilife.ski/en/courmayeur/prices/',
  },
  {
    id: 'lathuile',
    nameRu: 'Ла-Тюиль / Ла-Розьер (Ит.+Фр.)',
    day1: '€61',
    halfDay: '€48',
    day6: '€322',
    noteRu: 'Тариф высокого сезона (макс. по skilife.ski)',
    sourceUrl: 'https://www.skilife.ski/en/la-thuile/prices/',
  },
  {
    id: 'monterosa',
    nameRu: 'Монтероза (3 долины)',
    day1: '€40–€71',
    halfDay: 'динам.',
    day6: 'динам.',
    noteRu: 'Динамическая цена онлайн (в праздники до €71/д)',
    sourceUrl: 'https://monterosaski.eu/en/experiences/acquisto-online-skipass-monterosa-ski-20262027-31806',
  },
  {
    id: 'torgnon',
    nameRu: 'Торньон (Torgnon)',
    day1: '€39.50',
    halfDay: '€33',
    day6: '€208.50',
    noteRu: 'Высокий сезон (не входит в Magic Skipass)',
    sourceUrl: 'https://www.skilife.ski/en/torgnon/prices/',
  },
  {
    id: 'crevacol',
    nameRu: 'Креваколь (Crévacol)',
    day1: '€38',
    halfDay: '€33 (4ч)',
    day6: '€176',
    noteRu: 'Входит в Magic Skipass (€100 / 6д)',
    sourceUrl: 'https://www.skilife.ski/en/crevacol/prices/',
  },
  {
    id: 'cogne',
    nameRu: 'Конь (Cogne)',
    day1: '€38',
    halfDay: '€31',
    day6: '€192',
    noteRu: 'Входит в Magic Skipass (€100 / 6д)',
    sourceUrl: 'https://www.skilife.ski/en/cogne/prices/',
  },
];

export interface SkiPassOption {
  id: 'regional' | 'pila' | 'cervinia' | 'combo' | 'magic';
  titleRu: string;
  subtitleRu: string;
  pricePerPerson: number;
  pricePerJunior: number;
  totalPrice: number;
  /** Group 1: 2 adults */
  group1Total: number;
  /** Group 2: 2 adults + 1 junior (14 y.o., Junior <16) */
  group2Total: number;
  pricePerDay: number;
  prosRu: string[];
  caveatsRu: string[];
  recommended?: boolean;
}

export interface TripMacroSummary {
  forecastedDaysCount: number;
  windyDaysCount: number;
  warmDaysCount: number;
  snowyDaysCount: number;
  sunnyDaysCount: number;
  badWeatherDaysCount: number;
  pilaAvgScore: number | null;
  cerviniaAvgScore: number | null;
  bestOtherAvgScore: number | null;
  daysOtherBeatsPilaCount: number;
  topOtherResortId: ResortId | null;
  magicResortsOpenSlopes: number;
  magicResortsTotalSlopes: number;
  hasLiveStatus: boolean;
}

export interface SkiPassComparisonResult {
  options: SkiPassOption[];
  bestOptionId: SkiPassOption['id'];
  recommendationTitleRu: string;
  recommendationBodyRu: string;
  macro: TripMacroSummary;
}

export function getRegionalPrice(days: number): number {
  const clamped = Math.max(3, Math.min(10, Math.round(days)));
  return REGIONAL_MULTIDAY_PRICES[clamped];
}

export function getRegionalJuniorPrice(days: number): number {
  const clamped = Math.max(3, Math.min(10, Math.round(days)));
  return REGIONAL_MULTIDAY_JUNIOR_PRICES[clamped];
}

export function getPilaPrice(
  days: number,
  overrides: Partial<Record<number, number>> = {}
): { price: number; juniorPrice: number; bonusOtherDays: number } {
  const clamped = Math.max(3, Math.min(10, Math.round(days)));
  const base = PILA_MULTIDAY_DEFAULT_PRICES[clamped];
  const override = overrides[clamped];
  if (typeof override === 'number' && override > 0) {
    return {
      price: override,
      juniorPrice: Math.round(override * 0.7),
      bonusOtherDays: base.bonusOtherDays,
    };
  }
  return {
    price: base.price,
    juniorPrice: base.juniorPrice,
    bonusOtherDays: base.bonusOtherDays,
  };
}

export function getCerviniaItalianPrice(days: number): {
  price: number;
  juniorPrice: number;
  bonusOtherDays: number;
  isExactOfficial: boolean;
} {
  const clamped = Math.max(3, Math.min(10, Math.round(days)));
  const exact = CERVINIA_ITALIAN_MULTIDAY_PRICES[clamped];
  if (exact) {
    return { ...exact, isExactOfficial: true };
  }
  // Beyond 6 days: 6d official (€338 / Junior €236.50) + extra official single days (€64 / Junior €45)
  const extra = clamped - 6;
  return {
    price: Math.round((338 + extra * SINGLE_DAY_CERVINIA_EUR) * 100) / 100,
    juniorPrice: Math.round((236.5 + extra * SINGLE_DAY_CERVINIA_JUNIOR_EUR) * 100) / 100,
    bonusOtherDays: 2,
    isExactOfficial: false,
  };
}

export function analyzeTripMacroWeather(
  forecast: ForecastApiResponse | null,
  status: StatusApiResponse | null
): TripMacroSummary {
  let forecastedDaysCount = 0;
  let windyDaysCount = 0;
  let warmDaysCount = 0;
  let snowyDaysCount = 0;
  let sunnyDaysCount = 0;
  let badWeatherDaysCount = 0;
  let daysOtherBeatsPilaCount = 0;

  let pilaScoreSum = 0;
  let cerviniaScoreSum = 0;
  let cerviniaDaysCount = 0;
  let bestOtherScoreSum = 0;
  const otherWinCounts = new Map<ResortId, number>();

  const otherBigResorts = RESORTS.filter(
    (r) => r.id !== 'pila' && !r.skipRoute && !r.passGroups.includes('magic_skipass')
  );

  if (forecast) {
    const tripDatesAvailable = TRIP_DATES.filter((d) => Boolean(forecast.resorts.pila?.days[d]));
    const targetDates =
      tripDatesAvailable.length > 0 ? tripDatesAvailable : forecast.availableDates.slice(0, 10);

    for (const date of targetDates) {
      const pilaDay = forecast.resorts.pila?.days[date];
      if (!pilaDay || pilaDay.hourly.length === 0) continue;

      forecastedDaysCount++;

      const pilaScored = scoreResortDay(RESORT_BY_ID.pila, pilaDay, status?.resorts.pila, {
        isFutureDate: true,
      });
      pilaScoreSum += pilaScored.score;

      let bestOtherScore = -1;
      let bestOtherId: ResortId | null = null;
      let highWindExposed = false;

      for (const r of otherBigResorts) {
        const d = forecast.resorts[r.id]?.days[date];
        if (!d || d.hourly.length === 0) continue;
        const sc = scoreResortDay(r, d, status?.resorts[r.id], { isFutureDate: true });
        if (r.id === 'cervinia') {
          cerviniaScoreSum += sc.score;
          cerviniaDaysCount++;
        }
        if (sc.score > bestOtherScore) {
          bestOtherScore = sc.score;
          bestOtherId = r.id;
        }
        if ((r.id === 'cervinia' || r.id === 'lathuile') && sc.windHoldRisk) {
          highWindExposed = true;
        }
      }

      if (bestOtherScore >= 0) {
        bestOtherScoreSum += bestOtherScore;
        if (bestOtherScore >= pilaScored.score + 8 && bestOtherId) {
          daysOtherBeatsPilaCount++;
          otherWinCounts.set(bestOtherId, (otherWinCounts.get(bestOtherId) ?? 0) + 1);
        }
      }

      const bestDayScore = Math.max(pilaScored.score, bestOtherScore);
      if (bestDayScore < 55) badWeatherDaysCount++;
      if (highWindExposed) windyDaysCount++;
      if (pilaScored.summary.tempBlueAvg > 1.5 || pilaScored.summary.rainTotalMm > 0.2) {
        warmDaysCount++;
      }
      if (pilaScored.summary.snowfallTotalCm >= 3) snowyDaysCount++;
      if (pilaScored.summary.sunshineHours >= 4 && !highWindExposed) sunnyDaysCount++;
    }
  }

  let topOtherResortId: ResortId | null = null;
  let maxWins = 0;
  for (const [id, wins] of otherWinCounts.entries()) {
    if (wins > maxWins) {
      maxWins = wins;
      topOtherResortId = id;
    }
  }

  const magicIds: ResortId[] = ['crevacol', 'cogne'];
  let magicResortsOpenSlopes = 0;
  let magicResortsTotalSlopes = 0;
  let hasLiveStatus = false;

  if (status && status.status !== 'unavailable') {
    for (const id of magicIds) {
      const st = status.resorts[id];
      if (st) {
        hasLiveStatus = true;
        magicResortsOpenSlopes += st.slopesOpen;
        magicResortsTotalSlopes += st.slopesTotal;
      }
    }
  }

  return {
    forecastedDaysCount,
    windyDaysCount,
    warmDaysCount,
    snowyDaysCount,
    sunnyDaysCount,
    badWeatherDaysCount,
    pilaAvgScore:
      forecastedDaysCount > 0 ? Math.round(pilaScoreSum / forecastedDaysCount) : null,
    cerviniaAvgScore:
      cerviniaDaysCount > 0 ? Math.round(cerviniaScoreSum / cerviniaDaysCount) : null,
    bestOtherAvgScore:
      forecastedDaysCount > 0 ? Math.round(bestOtherScoreSum / forecastedDaysCount) : null,
    daysOtherBeatsPilaCount,
    topOtherResortId,
    magicResortsOpenSlopes,
    magicResortsTotalSlopes,
    hasLiveStatus,
  };
}

export function compareSkiPasses(params: {
  skiDays: number;
  skiersCount?: number;
  adultsCount?: number;
  juniorsCount?: number;
  pilaPriceOverrides?: Partial<Record<number, number>>;
  forecast?: ForecastApiResponse | null;
  status?: StatusApiResponse | null;
}): SkiPassComparisonResult {
  const days = Math.max(3, Math.min(10, Math.round(params.skiDays)));
  const adults = Math.max(
    1,
    Math.min(10, Math.round(params.adultsCount ?? params.skiersCount ?? 4))
  );
  const juniors = Math.max(
    0,
    Math.min(6, Math.round(params.juniorsCount ?? (params.adultsCount !== undefined ? 0 : params.skiersCount !== undefined ? 0 : 1)))
  );
  const totalPeople = adults + juniors;
  const macro = analyzeTripMacroWeather(params.forecast ?? null, params.status ?? null);

  const regionalPerPerson = getRegionalPrice(days);
  const regionalPerJunior = getRegionalJuniorPrice(days);
  const pilaInfo = getPilaPrice(days, params.pilaPriceOverrides);
  const cerviniaInfo = getCerviniaItalianPrice(days);

  const roundEur = (v: number) => Math.round(v * 100) / 100;
  const calcTotals = (adultPrice: number, juniorPrice: number) => ({
    totalPrice: roundEur(adultPrice * adults + juniorPrice * juniors),
    group1Total: roundEur(adultPrice * 2),
    group2Total: roundEur(adultPrice * 2 + juniorPrice),
  });

  // Combo: (days - extraDays) Pila pass + single-day Cervinia (€64 / €45) + Torgnon (€39.50 / €27.50)
  const extraDays = days >= 6 ? 2 : 1;
  const pilaBaseDays = Math.max(3, days - extraDays);
  const pilaBaseInfo = getPilaPrice(pilaBaseDays, params.pilaPriceOverrides);
  const comboPerPerson = roundEur(
    extraDays === 2
      ? pilaBaseInfo.price + SINGLE_DAY_CERVINIA_EUR + SINGLE_DAY_TORGNON_EUR
      : pilaBaseInfo.price + SINGLE_DAY_CERVINIA_EUR
  );
  const comboPerJunior = roundEur(
    extraDays === 2
      ? pilaBaseInfo.juniorPrice + SINGLE_DAY_CERVINIA_JUNIOR_EUR + SINGLE_DAY_TORGNON_JUNIOR_EUR
      : pilaBaseInfo.juniorPrice + SINGLE_DAY_CERVINIA_JUNIOR_EUR
  );

  // Magic Skipass: €100 adult / €80 junior (<16) per 6 days (+ Torgnon single days if >6)
  const magicExtraDays = Math.max(0, days - 6);
  const magicPerPerson = roundEur(MAGIC_SKIPASS_PRICE_6D + magicExtraDays * SINGLE_DAY_TORGNON_EUR);
  const magicPerJunior = roundEur(
    MAGIC_SKIPASS_JUNIOR_PRICE_6D + magicExtraDays * SINGLE_DAY_TORGNON_JUNIOR_EUR
  );

  const regionalTotals = calcTotals(regionalPerPerson, regionalPerJunior);
  const pilaTotals = calcTotals(pilaInfo.price, pilaInfo.juniorPrice);
  const cerviniaTotals = calcTotals(cerviniaInfo.price, cerviniaInfo.juniorPrice);
  const comboTotals = calcTotals(comboPerPerson, comboPerJunior);
  const magicTotals = calcTotals(magicPerPerson, magicPerJunior);

  const groupLabel =
    juniors > 0 ? `${adults} взр. + ${juniors} реб. 14 л.` : `${adults} взр.`;

  const regionalOption: SkiPassOption = {
    id: 'regional',
    titleRu: `Региональный Aosta Valley (${days} дн.)`,
    subtitleRu: 'Все 8 курортов подряд без ограничений — свобода ехать за солнцем',
    pricePerPerson: regionalPerPerson,
    pricePerJunior: regionalPerJunior,
    ...regionalTotals,
    pricePerDay: Math.round(regionalPerPerson / days),
    prosRu: [
      'Любой курорт долины каждый день по погоде и ветру (офиц. тариф skilife.ski 2026/27)',
      `Взрослый €${regionalPerPerson} · Ребёнок 14 лет (Junior <16) €${regionalPerJunior}`,
    ],
    caveatsRu: [
      `На €${roundEur(regionalTotals.totalPrice - pilaTotals.totalPrice)} дороже на всех (${groupLabel}), чем пасс Пилы`,
    ],
  };

  const pilaOption: SkiPassOption = {
    id: 'pila',
    titleRu: `Pila Multi-day (${days} дн. + ${pilaInfo.bonusOtherDays} дн. в долине)`,
    subtitleRu: 'База в Пиле (12 мин от Bagnères) + выездные дни на другие курорты',
    pricePerPerson: pilaInfo.price,
    pricePerJunior: pilaInfo.juniorPrice,
    ...pilaTotals,
    pricePerDay: Math.round(pilaInfo.price / days),
    prosRu: [
      `Экономия €${roundEur(regionalTotals.totalPrice - pilaTotals.totalPrice)} на всех (${groupLabel}) против Регионального`,
      `Взрослый €${pilaInfo.price} · Ребёнок 14 лет €${pilaInfo.juniorPrice} (+${pilaInfo.bonusOtherDays} выездн. дн. в долине)`,
    ],
    caveatsRu: [
      `Дни идут подряд; доп. выезды сверх бонусных — по офиц. разовому тарифу (€${SINGLE_DAY_TORGNON_EUR}–€${SINGLE_DAY_COURMAYEUR_EUR}/день)`,
    ],
  };

  const cerviniaOption: SkiPassOption = {
    id: 'cervinia',
    titleRu: `Cervinia–Valtournenche (${days} дн. + ${cerviniaInfo.bonusOtherDays} дн. в долине)`,
    subtitleRu: 'Итальянская сторона Червинии + Торньон + выездные дни в Пилу/Курмайор',
    pricePerPerson: cerviniaInfo.price,
    pricePerJunior: cerviniaInfo.juniorPrice,
    ...cerviniaTotals,
    pricePerDay: Math.round(cerviniaInfo.price / days),
    prosRu: [
      `Дешевле Регионального на €${roundEur(regionalTotals.totalPrice - cerviniaTotals.totalPrice)} (${groupLabel}), включает Торньон и Шамуа`,
      `Взрослый €${cerviniaInfo.price} · Ребёнок 14 лет €${cerviniaInfo.juniorPrice} (+${cerviniaInfo.bonusOtherDays} дн. в др. курортах)`,
    ],
    caveatsRu: [
      'От Bagnères до Червинии ~52 мин в одну сторону; при ветре >55 км/ч верхние подъёмники закрывают',
      'Церматт не включён (доплата на месте или International 6д €464.50)',
    ],
  };

  const comboOption: SkiPassOption = {
    id: 'combo',
    titleRu:
      extraDays === 2
        ? `Комбо: Пила ${pilaBaseDays} дн. + Червиния (€${SINGLE_DAY_CERVINIA_EUR}) + Торньон (€${SINGLE_DAY_TORGNON_EUR})`
        : `Комбо: Пила ${pilaBaseDays} дн. + 1 дн. Червиния (€${SINGLE_DAY_CERVINIA_EUR})`,
    subtitleRu: 'Гибкий вариант, если хотите делать дни отдыха в непогоду',
    pricePerPerson: comboPerPerson,
    pricePerJunior: comboPerJunior,
    ...comboTotals,
    pricePerDay: Math.round(comboPerPerson / days),
    prosRu: [
      'Не сгорают дни, если пропустить шторм или плоский свет внутри окна 26.12–03.01',
      `Взрослый €${comboPerPerson} · Ребёнок 14 лет (Junior <16) €${comboPerJunior}`,
    ],
    caveatsRu: [
      comboPerPerson > pilaInfo.price
        ? `На €${roundEur(comboTotals.totalPrice - pilaTotals.totalPrice)} дороже на всех, чем цельный пасс Пилы`
        : 'Требует отдельной покупки разовых билетов онлайн/в кассе',
    ],
  };

  const magicOpenText = macro.hasLiveStatus
    ? `Сейчас открыто трасс в Креваколе + Коне: ${macro.magicResortsOpenSlopes}/${macro.magicResortsTotalSlopes}`
    : 'Живой статус Креваколя и Коня временно недоступен — проверьте Skilife';

  const magicOption: SkiPassOption = {
    id: 'magic',
    titleRu: `Magic Skipass (€100 взр. / €80 до 16 лет)`,
    subtitleRu: '11 малых курортов (Креваколь, Конь и др., макс. 3 дня на курорт)',
    pricePerPerson: magicPerPerson,
    pricePerJunior: magicPerJunior,
    ...magicTotals,
    pricePerDay: Math.round(magicPerPerson / days),
    prosRu: [
      'Офиц. тариф 2026/27, действует в праздники 26.12–03.01 и можно не подряд',
      magicOpenText,
    ],
    caveatsRu: [
      'НЕ включает Пилу, Червинию, Курмайор, Ла-Тюиль, Монтерозу и Торньон',
      'Макс. 3 дня на один курорт; бонус «урок 1+1» не действует в праздники (20.12–10.01)',
    ],
  };

  // Weather + cost driven recommendation logic
  const savingsGroup = roundEur(regionalTotals.totalPrice - pilaTotals.totalPrice);
  const topOtherName = macro.topOtherResortId
    ? RESORT_BY_ID[macro.topOtherResortId].shortNameRu
    : 'Червиния / Курмайор';

  let bestOptionId: SkiPassOption['id'] = 'pila';
  let recommendationTitleRu = '';
  let recommendationBodyRu = '';

  if (macro.forecastedDaysCount > 0 && macro.warmDaysCount >= 3 && macro.windyDaysCount <= 1 && days <= 6) {
    bestOptionId = 'cervinia';
    recommendationTitleRu = `По прогнозу лучше: Cervinia–Valtournenche (${days} дн.)`;
    recommendationBodyRu = `В прогнозе потепление (${macro.warmDaysCount} тёплых дн. на уровне Пилы 2100 м), при этом в Червинии спокойно по ветру (${macro.windyDaysCount} ветреных дн.). Пасс Червинии даст лучший снег на высоте 2400–3480 м, включает Торньон + ${cerviniaInfo.bonusOtherDays} выездн. дн. в Пилу и дешевле Регионального на €${roundEur(regionalTotals.totalPrice - cerviniaTotals.totalPrice)} (${totalPeople} чел.).`;
  } else if (macro.forecastedDaysCount > 0 && macro.warmDaysCount >= 3) {
    bestOptionId = 'regional';
    recommendationTitleRu = `По прогнозу лучше: Региональный Aosta Valley (${days} дн.)`;
    recommendationBodyRu = `В прогнозе на 26.12–03.01 ожидается потепление (${macro.warmDaysCount} из ${macro.forecastedDaysCount} дн. выше +1.5°C на 2100 м) в сочетании с ветром на верхах. Региональный пасс позволит гибко чередовать высотную Червинию, Ла-Тюиль и защищённую Пилу без доплат за разовые билеты.`;
  } else if (
    macro.forecastedDaysCount > 0 &&
    macro.daysOtherBeatsPilaCount > pilaInfo.bonusOtherDays
  ) {
    bestOptionId = 'regional';
    recommendationTitleRu = `По прогнозу лучше: Региональный Aosta Valley (${days} дн.)`;
    recommendationBodyRu = `По текущему прогнозу на ${macro.forecastedDaysCount} дн. другие курорты (чаще всего ${topOtherName}) заметно обходят Пилу в ${macro.daysOtherBeatsPilaCount} дн. — это больше, чем ${pilaInfo.bonusOtherDays} бонусных дня в пассе Пилы. Доплата за Региональный (€${roundEur(regionalPerPerson - pilaInfo.price)}/взр.) дешевле покупки лишних разовых билетов (€${SINGLE_DAY_CERVINIA_EUR}–€${SINGLE_DAY_COURMAYEUR_EUR}/день).`;
  } else if (
    macro.forecastedDaysCount > 0 &&
    macro.badWeatherDaysCount >= 2 &&
    days <= 6 &&
    comboPerPerson <= regionalPerPerson
  ) {
    bestOptionId = 'combo';
    recommendationTitleRu = `По прогнозу гибче: Комбо (Пила ${pilaBaseDays} дн. + разовые)`;
    recommendationBodyRu = `В окне 26.12–03.01 прогноз показывает ${macro.badWeatherDaysCount} дн. со сложными условиями (туман/плоский свет или ветер, индекс <55). Цельные ски-пассы действуют подряд, поэтому Комбо позволит переждать непогоду без потери оплаченных дней и при этом съездить в Червинию в лучший ясный день.`;
  } else if (macro.forecastedDaysCount > 0 && macro.windyDaysCount >= 2) {
    bestOptionId = 'pila';
    recommendationTitleRu = `По прогнозу оптимально: Pila Multi-day (${days} дн.)`;
    recommendationBodyRu = `В прогнозе на 26.12–03.01 есть ${macro.windyDaysCount} ветреных дн. (порывы >55 км/ч на верхах Червинии и Ла-Тюиля). Лесная Пила (ср. балл ${macro.pilaAvgScore ?? '—'}) стабильнее защищена от ветра, а ${pilaInfo.bonusOtherDays} бонусных дня в пассе хватит на выезды в ясный штиль. Экономия против Регионального — €${savingsGroup} на всех (${groupLabel}).`;
  } else {
    bestOptionId = 'pila';
    recommendationTitleRu = `Оптимально по цене и погоде: Pila Multi-day (${days} дн.)`;
    const forecastSummary =
      macro.forecastedDaysCount > 0
        ? `По прогнозу на ${macro.forecastedDaysCount} дн. Пила держит ровный средний индекс ${macro.pilaAvgScore}/100, а другие курорты заметно лучше лишь в ${macro.daysOtherBeatsPilaCount} дн. — это полностью покрывают ${pilaInfo.bonusOtherDays} бонусных дня в пассе Пилы.`
        : `Из Bagnères до гондолы Пилы ~12 минут, а ${pilaInfo.bonusOtherDays} бонусных дня позволят съездить в Червинию и Курмайор в самые солнечные дни.`;
    recommendationBodyRu = `${forecastSummary} Экономия относительно Регионального — €${savingsGroup} на всех (${groupLabel}).`;
  }

  const options = [regionalOption, pilaOption, cerviniaOption, comboOption, magicOption].map(
    (opt) => ({
      ...opt,
      recommended: opt.id === bestOptionId,
    })
  );

  return {
    options,
    bestOptionId,
    recommendationTitleRu,
    recommendationBodyRu,
    macro,
  };
}
