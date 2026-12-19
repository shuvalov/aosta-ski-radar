import { TRIP_DATES } from '../data/resorts';
import type {
  ForecastApiResponse,
  ResortId,
  StatusApiResponse,
} from '../types/ski';

/**
 * 2026/27 Aosta Valley adult multi-day skipass rates (EUR)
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
 * 2026/27 Pila multi-day adult rates (EUR) + bonus days at other Aosta Valley resorts
 */
export const PILA_MULTIDAY_DEFAULT_PRICES: Record<number, { price: number; bonusOtherDays: number }> = {
  3: { price: 170, bonusOtherDays: 1 },
  4: { price: 222, bonusOtherDays: 1 },
  5: { price: 269, bonusOtherDays: 1 },
  6: { price: 312, bonusOtherDays: 2 },
  7: { price: 358, bonusOtherDays: 2 },
  8: { price: 404, bonusOtherDays: 2 },
  9: { price: 448, bonusOtherDays: 2 },
  10: { price: 490, bonusOtherDays: 2 },
};

export const MAGIC_SKIPASS_PRICE_6D = 100;
export const SINGLE_DAY_CERVINIA_EUR = 65;
export const SINGLE_DAY_PILA_EUR = 62;
export const SINGLE_DAY_TORGNON_EUR = 44;

export interface SkiPassOption {
  id: 'regional' | 'pila' | 'combo' | 'magic';
  titleRu: string;
  subtitleRu: string;
  pricePerPerson: number;
  totalPrice: number;
  pricePerDay: number;
  prosRu: string[];
  caveatsRu: string[];
  recommended?: boolean;
}

export interface TripMacroSummary {
  windyDaysCount: number;
  warmDaysCount: number;
  snowyDaysCount: number;
  sunnyDaysCount: number;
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

export function getPilaPrice(
  days: number,
  overrides: Partial<Record<number, number>> = {}
): { price: number; bonusOtherDays: number } {
  const clamped = Math.max(3, Math.min(10, Math.round(days)));
  const base = PILA_MULTIDAY_DEFAULT_PRICES[clamped];
  const override = overrides[clamped];
  return {
    price: typeof override === 'number' && override > 0 ? override : base.price,
    bonusOtherDays: base.bonusOtherDays,
  };
}

export function analyzeTripMacroWeather(
  forecast: ForecastApiResponse | null,
  status: StatusApiResponse | null
): TripMacroSummary {
  let windyDaysCount = 0;
  let warmDaysCount = 0;
  let snowyDaysCount = 0;
  let sunnyDaysCount = 0;

  if (forecast) {
    for (const date of TRIP_DATES) {
      const cerviniaDay = forecast.resorts.cervinia?.days[date];
      const pilaDay = forecast.resorts.pila?.days[date];
      const sampleDay = cerviniaDay ?? pilaDay;
      if (!sampleDay || sampleDay.hourly.length === 0) continue;

      const maxTopGust = Math.max(...sampleDay.hourly.map((h) => h.windGustsTop));
      const avgTemp =
        sampleDay.hourly.reduce((s, h) => s + h.tempBlue, 0) / sampleDay.hourly.length;
      const totalSnow = sampleDay.hourly.reduce((s, h) => s + h.snowfallBlue, 0);
      const avgSun =
        sampleDay.hourly.reduce((s, h) => s + h.sunshineDuration / 3600, 0) /
        sampleDay.hourly.length;

      if (maxTopGust > 55) windyDaysCount++;
      if (avgTemp > 1.5) warmDaysCount++;
      if (totalSnow >= 3) snowyDaysCount++;
      if (avgSun >= 0.6 && maxTopGust <= 45) sunnyDaysCount++;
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
    windyDaysCount,
    warmDaysCount,
    snowyDaysCount,
    sunnyDaysCount,
    magicResortsOpenSlopes,
    magicResortsTotalSlopes,
    hasLiveStatus,
  };
}

export function compareSkiPasses(params: {
  skiDays: number;
  skiersCount: number;
  pilaPriceOverrides?: Partial<Record<number, number>>;
  forecast?: ForecastApiResponse | null;
  status?: StatusApiResponse | null;
}): SkiPassComparisonResult {
  const days = Math.max(3, Math.min(10, Math.round(params.skiDays)));
  const skiers = Math.max(1, Math.min(10, Math.round(params.skiersCount)));
  const macro = analyzeTripMacroWeather(params.forecast ?? null, params.status ?? null);

  const regionalPerPerson = getRegionalPrice(days);
  const pilaInfo = getPilaPrice(days, params.pilaPriceOverrides);

  // Combo: (days - 1) Pila pass + 1 single day in Cervinia (or if 6+ days, (days - 2) Pila + Cervinia + Torgnon)
  const extraDays = days >= 6 ? 2 : 1;
  const pilaBaseDays = Math.max(3, days - extraDays);
  const pilaBasePrice = getPilaPrice(pilaBaseDays, params.pilaPriceOverrides).price;
  const comboPerPerson =
    extraDays === 2
      ? pilaBasePrice + SINGLE_DAY_CERVINIA_EUR + SINGLE_DAY_TORGNON_EUR
      : pilaBasePrice + SINGLE_DAY_CERVINIA_EUR;

  // Magic Skipass: €100 per 6 days (if > 6 days, add single days at Torgnon/Pila)
  const magicExtraDays = Math.max(0, days - 6);
  const magicPerPerson = MAGIC_SKIPASS_PRICE_6D + magicExtraDays * SINGLE_DAY_TORGNON_EUR;

  const regionalOption: SkiPassOption = {
    id: 'regional',
    titleRu: `Региональный Aosta Valley (${days} дн.)`,
    subtitleRu: 'Все 8 курортов без ограничений — свобода ехать за солнцем',
    pricePerPerson: regionalPerPerson,
    totalPrice: regionalPerPerson * skiers,
    pricePerDay: Math.round(regionalPerPerson / days),
    prosRu: [
      'Любой курорт долины каждый день по погоде и ветру',
      'Включает Пилу, Червинию, Курмайор, Ла-Тюиль, Монтерозу и Торньон',
    ],
    caveatsRu: [
      `На €${regionalPerPerson - pilaInfo.price} дороже с человека, чем пасс Пилы`,
    ],
  };

  const pilaOption: SkiPassOption = {
    id: 'pila',
    titleRu: `Pila Multi-day (${days} дн. + ${pilaInfo.bonusOtherDays} дн. в долине)`,
    subtitleRu: 'База в Пиле (12 мин от Bagnères) + выездные дни на другие курорты',
    pricePerPerson: pilaInfo.price,
    totalPrice: pilaInfo.price * skiers,
    pricePerDay: Math.round(pilaInfo.price / days),
    prosRu: [
      `Экономия €${(regionalPerPerson - pilaInfo.price) * skiers} на группу (${skiers} чел.) против Регионального`,
      `Уже включено ${pilaInfo.bonusOtherDays} выездн. дн. в Червинию, Курмайор или Ла-Тюиль`,
    ],
    caveatsRu: [
      'Если захочется кататься вне Пилы больше бонусных дней — придётся докупать разовые',
    ],
  };

  const comboOption: SkiPassOption = {
    id: 'combo',
    titleRu:
      extraDays === 2
        ? `Комбо: Пила ${pilaBaseDays} дн. + Червиния + Торньон`
        : `Комбо: Пила ${pilaBaseDays} дн. + 1 дн. Червиния`,
    subtitleRu: 'Гибкий вариант, если не все дни подряд',
    pricePerPerson: comboPerPerson,
    totalPrice: comboPerPerson * skiers,
    pricePerDay: Math.round(comboPerPerson / days),
    prosRu: [
      'Позволяет сделать перерыв между днями катания без сгорания дней',
      'Удобно подстроить выезд в Червинию под идеальный штиль',
    ],
    caveatsRu: [
      comboPerPerson > pilaInfo.price
        ? `На €${comboPerPerson - pilaInfo.price}/чел. дороже цельного пасса Пилы`
        : 'Требует отдельной покупки разовых билетов',
    ],
  };

  const magicOpenText = macro.hasLiveStatus
    ? `Сейчас открыто трасс в Креваколе + Коне: ${macro.magicResortsOpenSlopes}/${macro.magicResortsTotalSlopes}`
    : 'Живой статус Креваколя и Коня временно недоступен — проверьте Skilife';

  const magicOption: SkiPassOption = {
    id: 'magic',
    titleRu: `Magic Skipass (€100 / 6 дн.)`,
    subtitleRu: '11 малых курортов (Креваколь, Конь и др., макс. 3 дня на курорт)',
    pricePerPerson: magicPerPerson,
    totalPrice: magicPerPerson * skiers,
    pricePerDay: Math.round(magicPerPerson / days),
    prosRu: [
      'Минимальный бюджет (~€17/день) и минимум очередей в праздники',
      magicOpenText,
    ],
    caveatsRu: [
      'НЕ включает Пилу, Червинию, Курмайор, Ла-Тюиль, Монтерозу и Торньон',
      'Ограничение: максимум 3 дня на один курорт',
    ],
  };

  // Data-driven recommendation logic
  const savingsGroup = (regionalPerPerson - pilaInfo.price) * skiers;
  let bestOptionId: SkiPassOption['id'] = 'pila';
  let recommendationTitleRu = '';
  let recommendationBodyRu = '';

  if (macro.windyDaysCount >= 3) {
    bestOptionId = 'pila';
    recommendationTitleRu = `Оптимально: Pila Multi-day (${days} дн.)`;
    recommendationBodyRu = `В прогнозе на 25.12–03.01 много ветреных дней (${macro.windyDaysCount} дн. с порывами >55 км/ч на верхах). В такую погоду Червиния и Ла-Тюиль часто ограничивают подъёмники, а лесная Пила работает стабильнее всего. Пасс Пилы сэкономит €${savingsGroup} на ${skiers} чел. и всё равно даст ${pilaInfo.bonusOtherDays} выездн. дн. на ясный штиль.`;
  } else if (macro.warmDaysCount >= 4) {
    bestOptionId = 'regional';
    recommendationTitleRu = `Оптимально: Региональный Aosta Valley (${days} дн.)`;
    recommendationBodyRu = `По тренду ECMWF ожидается тёплая погода (${macro.warmDaysCount} тёплых дн.), поэтому для хорошего снега придётся чаще уезжать выше — в Червинию (2400–3480 м) и Ла-Тюиль. Региональный пасс окупит свободу выбора высоты без доплат.`;
  } else if (days <= 4 && comboPerPerson < regionalPerPerson && comboPerPerson <= pilaInfo.price + 20) {
    bestOptionId = 'pila';
    recommendationTitleRu = `Оптимально: Pila Multi-day (${days} дн.)`;
    recommendationBodyRu = `Из Bagnères до гондолы Пилы всего ~12 минут, а в пасс на ${days} дн. уже включён бонусный день в другом курорте. Экономия против Регионального — €${savingsGroup} на ${skiers} чел.`;
  } else {
    bestOptionId = 'pila';
    recommendationTitleRu = `Оптимально по цене и комфорту: Pila Multi-day (${days} дн.)`;
    recommendationBodyRu = `Для синих и лёгких красных трасс из Bagnères Пила — самый удобный базовый курорт (12 мин до гондолы), а ${pilaInfo.bonusOtherDays} бонусных дня позволят съездить в Червинию и Курмайор в самые солнечные дни. Экономия относительно Регионального — €${savingsGroup} на ${skiers} чел. Региональный стоит брать, только если планируете кататься на 4+ разных курортах.`;
  }

  const options = [regionalOption, pilaOption, comboOption, magicOption].map((opt) => ({
    ...opt,
    recommended: opt.id === bestOptionId,
  }));

  return {
    options,
    bestOptionId,
    recommendationTitleRu,
    recommendationBodyRu,
    macro,
  };
}
