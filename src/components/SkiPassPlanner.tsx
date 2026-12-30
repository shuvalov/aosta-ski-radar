import { CheckCircle2, ExternalLink, Info, Sparkles, Ticket } from 'lucide-react';
import { useState } from 'react';
import { RESORTS, TRIP_DATES } from '../data/resorts';
import { scoreResortDay } from '../lib/scoring';
import {
  OFFICIAL_RESORT_PRICE_CATALOG,
  compareSkiPasses,
  getPilaPrice,
} from '../lib/skipass';
import { formatShortDateRu, getTodayRomeIso } from '../lib/weatherCodes';
import type {
  ForecastApiResponse,
  StatusApiResponse,
  UserSettings,
} from '../types/ski';

interface SkiPassPlannerProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  forecast: ForecastApiResponse | null;
  status: StatusApiResponse | null;
}

function getMacroBadge(tempAvg: number, topGusts: number, snowCm: number): { label: string; cls: string } {
  if (topGusts > 55) {
    return {
      label: 'Ветер',
      cls: 'bg-rose-100 text-rose-900 dark:bg-rose-950/70 dark:text-rose-200',
    };
  }
  if (snowCm >= 3) {
    return {
      label: 'Снег',
      cls: 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200',
    };
  }
  if (tempAvg > 1.5) {
    return {
      label: 'Тепло',
      cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
    };
  }
  return {
    label: 'Мороз',
    cls: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
  };
}

export function SkiPassPlanner({
  settings,
  onUpdateSettings,
  forecast,
  status,
}: SkiPassPlannerProps) {
  const [editingPila, setEditingPila] = useState(false);

  const comparison = compareSkiPasses({
    skiDays: settings.skiDays,
    adultsCount: settings.adultsCount,
    juniorsCount: settings.juniorsCount,
    pilaPriceOverrides: settings.pilaPriceOverrides,
    forecast,
    status,
  });

  const currentPilaPrice = getPilaPrice(settings.skiDays, settings.pilaPriceOverrides).price;
  const groupSummaryRu =
    settings.juniorsCount > 0
      ? `${settings.adultsCount} взр. + ${settings.juniorsCount} реб. (14 лет, Junior <16)`
      : `${settings.adultsCount} взр.`;

  return (
    <div className="space-y-4">
      {/* Header & N-days selector */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
              Калькулятор ски-пассов 2026/27
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Высокий сезон 26.12–03.01 · {groupSummaryRu} · офиц. тарифы
            </p>
          </div>
          <Ticket className="h-6 w-6 shrink-0 text-sky-700 dark:text-sky-400" />
        </div>

        {/* Days picker (3..10) */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Дней катания в окне 26.12–03.01:</span>
            <span className="text-sm font-extrabold text-sky-700 dark:text-sky-400">
              {settings.skiDays} дн.
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
            {[3, 4, 5, 6, 7, 8, 9, 10].map((d) => {
              const active = settings.skiDays === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdateSettings({ skiDays: d })}
                  className={`min-h-12 rounded-xl text-sm font-bold transition-all active:scale-95 ${
                    active
                      ? 'bg-sky-700 text-white shadow-xs dark:bg-sky-600'
                      : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable Pila price override */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="text-xs text-slate-600 dark:text-slate-400">
            Цена Pila ({settings.skiDays} дн., взр.): <strong>€{currentPilaPrice}</strong>
          </span>
          <button
            type="button"
            onClick={() => setEditingPila((v) => !v)}
            className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-200"
          >
            {editingPila ? 'Готово' : 'Изменить цену Пилы'}
          </button>
        </div>

        {editingPila && (
          <div className="mt-2 flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
            <label htmlFor="pila-price-input" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              € за {settings.skiDays} дн.:
            </label>
            <input
              id="pila-price-input"
              type="number"
              min={50}
              max={1000}
              value={currentPilaPrice}
              onChange={(e) => {
                const val = Number.parseInt(e.target.value, 10);
                if (Number.isFinite(val) && val > 0) {
                  onUpdateSettings({
                    pilaPriceOverrides: {
                      ...settings.pilaPriceOverrides,
                      [settings.skiDays]: val,
                    },
                  });
                }
              }}
              className="h-11 w-24 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={() => {
                const next = { ...settings.pilaPriceOverrides };
                delete next[settings.skiDays];
                onUpdateSettings({ pilaPriceOverrides: next });
              }}
              className="min-h-11 rounded-lg px-2.5 text-xs font-semibold text-sky-700 dark:text-sky-400"
            >
              Сбросить
            </button>
          </div>
        )}
      </section>

      {/* Data-driven Russian recommendation (weather + cost) */}
      <section className="rounded-2xl border border-sky-300 bg-sky-50 p-4 dark:border-sky-800 dark:bg-sky-950/40">
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-sky-700 dark:text-sky-400" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold text-sky-950 dark:text-sky-100">
              {comparison.recommendationTitleRu}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-sky-900 dark:text-sky-200">
              {comparison.recommendationBodyRu}
            </p>

            {comparison.macro.forecastedDaysCount > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className="rounded-lg bg-white/90 px-2 py-1 text-slate-800 dark:bg-slate-900/80 dark:text-slate-200">
                  Пила ср.: {comparison.macro.pilaAvgScore}/100
                </span>
                <span className="rounded-lg bg-white/90 px-2 py-1 text-slate-800 dark:bg-slate-900/80 dark:text-slate-200">
                  Лучше вне Пилы: {comparison.macro.daysOtherBeatsPilaCount} из{' '}
                  {comparison.macro.forecastedDaysCount} дн.
                </span>
                <span className="rounded-lg bg-white/90 px-2 py-1 text-slate-800 dark:bg-slate-900/80 dark:text-slate-200">
                  Ветер &gt;55 км/ч: {comparison.macro.windyDaysCount} дн.
                </span>
                {comparison.macro.warmDaysCount > 0 && (
                  <span className="rounded-lg bg-amber-100 px-2 py-1 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200">
                    Тепло/дождь: {comparison.macro.warmDaysCount} дн.
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Pass options with 2-group breakdown */}
      <section className="space-y-2.5">
        {comparison.options.map((opt) => (
          <div
            key={opt.id}
            className={`rounded-2xl border p-4 shadow-xs ${
              opt.recommended
                ? 'border-emerald-400 bg-white ring-1 ring-emerald-400/50 dark:border-emerald-700 dark:bg-slate-900'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                    {opt.titleRu}
                  </h3>
                  {opt.recommended && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                      <CheckCircle2 className="h-3 w-3" />
                      Рекомендуем
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {opt.subtitleRu}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-lg font-extrabold text-slate-950 dark:text-white">
                  €{opt.pricePerPerson}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  взр. · 14 л.: €{opt.pricePerJunior}
                </div>
              </div>
            </div>

            {/* 2-Group budget split: Group 1 (2 adults), Group 2 (2 adults + 14 y.o.), Total */}
            <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-50 p-2 text-center dark:bg-slate-800/70">
              <div className="rounded-lg bg-white px-1.5 py-1.5 dark:bg-slate-900">
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  2 взрослых
                </div>
                <div className="text-xs font-extrabold text-slate-950 dark:text-white">
                  €{opt.group1Total}
                </div>
              </div>
              <div className="rounded-lg bg-white px-1.5 py-1.5 dark:bg-slate-900">
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  2 взр. + 14 л.
                </div>
                <div className="text-xs font-extrabold text-slate-950 dark:text-white">
                  €{opt.group2Total}
                </div>
              </div>
              <div className="rounded-lg bg-sky-50 px-1.5 py-1.5 dark:bg-sky-950/60">
                <div className="text-[10px] font-semibold text-sky-800 dark:text-sky-300">
                  Всего ({settings.adultsCount}+{settings.juniorsCount})
                </div>
                <div className="text-xs font-extrabold text-sky-900 dark:text-sky-200">
                  €{opt.totalPrice}
                </div>
              </div>
            </div>

            <ul className="mt-2.5 space-y-1 text-xs">
              {opt.prosRu.map((p) => (
                <li key={p} className="text-emerald-900 dark:text-emerald-300">
                  ✓ {p}
                </li>
              ))}
              {opt.caveatsRu.map((c) => (
                <li key={c} className="text-amber-900 dark:text-amber-300">
                  • {c}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* Multi-day matrix (26.12 - 03.01) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
              Матрица поездки 26.12 – 03.01
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Макро-тренд ECMWF + текущий статус открытых трасс
            </p>
          </div>
          <Info className="h-4 w-4 shrink-0 text-slate-400" />
        </div>

        {/* Horizontal scroll strip of trip days */}
        <div className="no-scrollbar mt-3 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {TRIP_DATES.map((date) => {
            const { dayMonth, weekday } = formatShortDateRu(date);
            const pilaDay = forecast?.resorts.pila?.days[date];
            const cervDay = forecast?.resorts.cervinia?.days[date];

            if (!pilaDay) {
              return (
                <div
                  key={date}
                  className="w-24 shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {dayMonth} ({weekday})
                  </div>
                  <div className="mt-2 text-[11px] text-slate-500">Нет данных</div>
                </div>
              );
            }

            const pilaScore = scoreResortDay(RESORTS[0], pilaDay, status?.resorts.pila, {
              isFutureDate: true,
            });
            const cervScore = cervDay
              ? scoreResortDay(RESORTS[1], cervDay, status?.resorts.cervinia, {
                  isFutureDate: true,
                })
              : null;
            const macroBadge = getMacroBadge(
              pilaScore.summary.tempBlueAvg,
              cervScore?.summary.topGustsMax ?? pilaScore.summary.topGustsMax,
              pilaScore.summary.snowfallTotalCm
            );

            return (
              <div
                key={date}
                className="w-28 shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-950 dark:text-white">
                  <span>{dayMonth}</span>
                  <span className="text-slate-500 dark:text-slate-400">{weekday}</span>
                </div>
                <span
                  className={`mt-1.5 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${macroBadge.cls}`}
                >
                  {macroBadge.label}
                </span>
                <div className="mt-2 space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                  <div className="flex justify-between">
                    <span>Пила:</span>
                    <strong>{pilaScore.score}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Червиния:</span>
                    <strong>{cervScore ? cervScore.score : '—'}</strong>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {Math.round(pilaScore.summary.tempBlueAvg)}° ·{' '}
                    {date < getTodayRomeIso()
                      ? 'Архив'
                      : pilaDay.confidence === 'trend'
                        ? 'ECMWF'
                        : 'Точный'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live open trails summary across all 8 resorts */}
        <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-200">
            Открытость трасс сейчас (Skilife):
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {RESORTS.filter((r) => r.skilifeStationNames.length > 0).map((r) => {
              const st = status?.resorts[r.id];
              const isMagic = r.passGroups.includes('magic_skipass');
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60"
                >
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    {r.shortNameRu}
                    {isMagic ? ' ★' : ''}
                  </span>
                  <span className="shrink-0 font-bold text-slate-900 dark:text-white">
                    {st ? `${st.slopesOpen}/${st.slopesTotal}` : 'Нет данных'}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            ★ — курорты, входящие в Magic Skipass (Креваколь, Конь).
          </p>
        </div>
      </section>

      {/* Complete official 2026/27 High Season price catalog for all resorts & international passes */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3">
          <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
            Все официальные тарифы 2026/27 (высокий сезон)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Взрослый билет: 1 день, полдня и 6 дней — прямые ссылки на официальные прайсы
          </p>
        </div>

        <div className="space-y-2">
          {OFFICIAL_RESORT_PRICE_CATALOG.map((row) => (
            <div
              key={row.id}
              className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-950 dark:text-white">
                    {row.nameRu}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    {row.noteRu}
                  </div>
                </div>
                <a
                  href={row.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Официальный прайс: ${row.nameRu}`}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-sky-700 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                >
                  <span>Прайс</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-xs">
                <div className="rounded-lg bg-white px-2 py-1.5 dark:bg-slate-900">
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    1 день
                  </div>
                  <div className="font-extrabold text-slate-950 dark:text-white">{row.day1}</div>
                </div>
                <div className="rounded-lg bg-white px-2 py-1.5 dark:bg-slate-900">
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Полдня
                  </div>
                  <div className="font-extrabold text-slate-950 dark:text-white">{row.halfDay}</div>
                </div>
                <div className="rounded-lg bg-white px-2 py-1.5 dark:bg-slate-900">
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    6 дней
                  </div>
                  <div className="font-extrabold text-slate-950 dark:text-white">{row.day6}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Дополнительно по правилам долины Аоста: чип-карта €2 (многоразовая для всех курортов),
          страховка гражданской ответственности обязательна по закону Италии (Snowcare €3.50/день),
          шлем обязателен для всех, эвакуация без страховки €200.
        </p>
      </section>
    </div>
  );
}
