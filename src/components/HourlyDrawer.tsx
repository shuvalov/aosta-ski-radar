import { Eye, Snowflake, Wind, X } from 'lucide-react';
import { describeWeatherCode, formatShortDateRu } from '../lib/weatherCodes';
import type { ResortConfig, ResortDailyForecast, ResortScoreResult } from '../types/ski';
import { WeatherIcon } from './WeatherIcon';

interface HourlyDrawerProps {
  resort: ResortConfig;
  dayForecast: ResortDailyForecast;
  scoreResult: ResortScoreResult;
  onClose: () => void;
}

function formatTemp(val: number): string {
  const r = Math.round(val);
  return r > 0 ? `+${r}°` : `${r}°`;
}

function formatVisibility(meters: number): string {
  if (meters >= 10000) return '>10 км';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} км`;
  return `${Math.round(meters)} м`;
}

export function HourlyDrawer({ resort, dayForecast, scoreResult, onClose }: HourlyDrawerProps) {
  const { dayMonth, weekday } = formatShortDateRu(dayForecast.date);
  const { breakdown } = scoreResult;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Почасовой прогноз: ${resort.nameRu}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-extrabold text-slate-950 dark:text-white">
              {resort.nameRu}
            </h2>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {dayMonth} ({weekday}) · Почасовой прогноз 08:00–17:00 ·{' '}
              {dayForecast.confidence === 'trend' ? 'ECMWF (тренд)' : 'Альпийская модель'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-800 active:scale-95 dark:bg-slate-800 dark:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-4 py-3 pb-safe">
          {/* Score breakdown pills */}
          <div className="mb-3 grid grid-cols-4 gap-1.5 text-center">
            <div className="rounded-xl bg-slate-100 px-2 py-2 dark:bg-slate-800">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Свет</div>
              <div className="text-sm font-extrabold text-slate-950 dark:text-white">
                {breakdown.visibility}/30
              </div>
            </div>
            <div className="rounded-xl bg-slate-100 px-2 py-2 dark:bg-slate-800">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Ветер</div>
              <div className="text-sm font-extrabold text-slate-950 dark:text-white">
                {breakdown.wind}/25
              </div>
            </div>
            <div className="rounded-xl bg-slate-100 px-2 py-2 dark:bg-slate-800">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Снег</div>
              <div className="text-sm font-extrabold text-slate-950 dark:text-white">
                {breakdown.snow}/25
              </div>
            </div>
            <div className="rounded-xl bg-slate-100 px-2 py-2 dark:bg-slate-800">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Трассы</div>
              <div className="text-sm font-extrabold text-slate-950 dark:text-white">
                {breakdown.openness}/20
              </div>
            </div>
          </div>

          <p className="mb-3 rounded-xl bg-sky-50 px-3 py-2 text-xs font-medium text-sky-950 dark:bg-sky-950/50 dark:text-sky-200">
            {resort.notesRu}
          </p>

          {/* Hourly cards list (mobile-friendly, no tiny dense table) */}
          <div className="space-y-2">
            {dayForecast.hourly.map((h) => {
              const w = describeWeatherCode(h.weatherCode);
              const windDanger = h.windGustsTop > 55;
              const fogDanger = h.visibility < 1500 || h.cloudCoverLow >= 80;
              return (
                <div
                  key={h.time}
                  className={`rounded-xl border p-3 ${
                    windDanger
                      ? 'border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30'
                      : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 text-sm font-extrabold text-slate-950 dark:text-white">
                        {String(h.hour).padStart(2, '0')}:00
                      </span>
                      <WeatherIcon code={h.weatherCode} className="h-5 w-5 shrink-0" />
                      <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {w.labelRu}
                      </span>
                    </div>
                    <div className="shrink-0 whitespace-nowrap text-right">
                      <span className="text-sm font-extrabold text-slate-950 dark:text-white">
                        {formatTemp(h.tempBlue)}
                      </span>
                      <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                        (верх {formatTemp(h.tempTop)})
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <div className="flex items-center gap-1">
                      <Wind
                        className={`h-3.5 w-3.5 shrink-0 ${
                          windDanger ? 'text-rose-600' : 'text-slate-500'
                        }`}
                      />
                      <span className={windDanger ? 'font-bold text-rose-700 dark:text-rose-300' : ''}>
                        {Math.round(h.windGustsBlue)} / {Math.round(h.windGustsTop)} км/ч
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Eye
                        className={`h-3.5 w-3.5 shrink-0 ${
                          fogDanger ? 'text-amber-600' : 'text-slate-500'
                        }`}
                      />
                      <span>
                        {formatVisibility(h.visibility)} · {Math.round(h.cloudCoverLow)}%
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-1">
                      <Snowflake className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                      <span>
                        {h.rainBlue > 0.1
                          ? `Дождь ${h.rainBlue.toFixed(1)} мм`
                          : h.snowfallBlue > 0.1
                            ? `+${h.snowfallBlue.toFixed(1)} см`
                            : `0°C: ${Math.round(h.freezingLevel)} м`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
