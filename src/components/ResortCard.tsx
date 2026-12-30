import {
  AlertTriangle,
  Car,
  ChevronRight,
  ExternalLink,
  Mountain,
  Navigation,
  Thermometer,
  Video,
  Wind,
} from 'lucide-react';
import { describeWeatherCode } from '../lib/weatherCodes';
import type {
  InsightTone,
  ResortConfig,
  ResortLiveStatus,
  ResortScoreResult,
} from '../types/ski';
import { WeatherIcon } from './WeatherIcon';

interface ResortCardProps {
  rank: number;
  resort: ResortConfig;
  scoreResult: ResortScoreResult;
  liveStatus?: ResortLiveStatus;
  driveMinutes: number | null;
  navigationUrl: string | null;
  isNowMode: boolean;
  isFutureDate: boolean;
  isPastDate: boolean;
  activeHour?: number;
  onOpenHourly: () => void;
}

function getScoreBadgeClasses(score: number): string {
  if (score >= 78) {
    return 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950';
  }
  if (score >= 58) {
    return 'bg-amber-500 text-slate-950 dark:bg-amber-400 dark:text-slate-950';
  }
  return 'bg-rose-600 text-white dark:bg-rose-500 dark:text-white';
}

function getInsightClasses(tone: InsightTone): string {
  switch (tone) {
    case 'positive':
      return 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800';
    case 'warning':
      return 'bg-amber-50 text-amber-950 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800';
    case 'danger':
      return 'bg-rose-50 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800';
    default:
      return 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
  }
}

function formatTemp(val: number): string {
  const rounded = Math.round(val);
  return rounded > 0 ? `+${rounded}°` : `${rounded}°`;
}

export function ResortCard({
  rank,
  resort,
  scoreResult,
  liveStatus,
  driveMinutes,
  navigationUrl,
  isNowMode,
  isFutureDate,
  isPastDate,
  activeHour,
  onOpenHourly,
}: ResortCardProps) {
  const { score, insights, windHoldRisk, summary } = scoreResult;
  const weatherDesc = describeWeatherCode(summary.dominantWeatherCode);

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      {/* Main clickable body -> opens Hourly Drawer */}
      <button
        type="button"
        onClick={onOpenHourly}
        className="w-full p-3.5 text-left active:bg-slate-50 dark:active:bg-slate-800/70"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white dark:bg-slate-700">
                {rank}
              </span>
              <h2 className="text-[15px] leading-snug font-extrabold text-slate-950 dark:text-white">
                {resort.nameRu}
              </h2>
            </div>
            <p className="mt-0.5 text-xs leading-snug font-medium text-slate-600 dark:text-slate-400">
              {resort.subtitleRu}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="flex flex-col items-center">
              <WeatherIcon code={summary.dominantWeatherCode} className="h-6 w-6" />
              <span className="mt-0.5 max-w-[68px] text-center text-[10px] leading-tight font-semibold text-slate-600 dark:text-slate-400">
                {isNowMode && activeHour !== undefined
                  ? `${String(activeHour).padStart(2, '0')}:00`
                  : weatherDesc.labelRu === 'Переменная облачность'
                    ? 'Перемен.'
                    : weatherDesc.labelRu}
              </span>
            </div>
            <div
              className={`flex h-13 w-13 flex-col items-center justify-center rounded-xl font-extrabold shadow-xs ${getScoreBadgeClasses(
                score
              )}`}
            >
              <span className="text-xl leading-none">{score}</span>
              <span className="text-[10px] font-bold opacity-90">/100</span>
            </div>
          </div>
        </div>

        {/* Explicit red wind-hold warning banner */}
        {windHoldRisk && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white dark:border-rose-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {isPastDate
                ? `Был риск закрытия подъёмников (ветер наверху до ${summary.topGustsMax} км/ч)`
                : `Риск закрытия подъёмников (ветер наверху до ${summary.topGustsMax} км/ч)`}
            </span>
          </div>
        )}

        {/* Key metrics grid */}
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/70">
            <Thermometer className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Синие ({resort.blueZoneElevation} м)
              </div>
              <div className="font-bold text-slate-900 dark:text-white">
                {formatTemp(summary.tempBlueAvg)}C
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Граница 0°: {summary.freezingLevelAvg} м
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/70">
            <Wind
              className={`h-4 w-4 shrink-0 ${
                windHoldRisk ? 'text-rose-600' : 'text-sky-600 dark:text-sky-400'
              }`}
            />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Порывы (верх {resort.topElevation} м)
              </div>
              <div className="font-bold text-slate-900 dark:text-white">
                до {summary.topGustsMax} км/ч
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/70">
            <Mountain className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isPastDate
                  ? 'Погода и подъёмники'
                  : isFutureDate
                    ? 'Прогноз подъёмников'
                    : resort.skipRoute
                      ? 'Оценка трасс'
                      : 'Сейчас (Skilife)'}
              </div>
              <div className="font-bold text-slate-900 dark:text-white">
                {isFutureDate || isPastDate || resort.skipRoute ? (
                  windHoldRisk ? (
                    <span className="text-rose-700 dark:text-rose-400">
                      {isPastDate ? 'Был риск закрытия' : 'Риск закрытия'}
                    </span>
                  ) : summary.topGustsMax > 45 ? (
                    <span className="text-amber-700 dark:text-amber-400">Ветрено наверху</span>
                  ) : (
                    <span>Синие/красн. {resort.blueRedRating}/5</span>
                  )
                ) : liveStatus ? (
                  <>
                    {liveStatus.slopesOpen}/{liveStatus.slopesTotal} · {liveStatus.liftsOpen}/
                    {liveStatus.liftsTotal}
                  </>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">Нет данных</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/70">
            <Car className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {resort.skipRoute || driveMinutes === null ? 'Для сравнения' : 'В пути от базы'}
              </div>
              <div className="font-bold text-slate-900 dark:text-white">
                {resort.skipRoute || driveMinutes === null ? 'Без маршрута' : `~${driveMinutes} мин`}
                {summary.freshSnow72hCm >= 3 ? ` · +${Math.round(summary.freshSnow72hCm)} см` : ''}
              </div>
            </div>
          </div>
        </div>

        {/* 2 Russian insight badges + drawer affordance */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {insights.map((ins) => (
              <span
                key={ins.text}
                className={`inline-flex items-center rounded-lg border px-2 py-1 text-xs font-semibold ${getInsightClasses(
                  ins.tone
                )}`}
              >
                {ins.text}
              </span>
            ))}
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-sky-700 dark:text-sky-400">
            По часам
            <ChevronRight className="h-4 w-4" />
          </span>
        </div>
      </button>

      {/* 1-tap glove-friendly action row (>=48px height) */}
      <div
        className={`grid ${
          navigationUrl ? 'grid-cols-3' : 'grid-cols-2'
        } divide-x divide-slate-200 border-t border-slate-200 bg-slate-50/80 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60`}
      >
        <a
          href={resort.webcamUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 items-center justify-center gap-1.5 px-2 text-xs font-bold text-slate-800 hover:bg-slate-100 active:bg-slate-200 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Video className="h-4 w-4 text-sky-700 dark:text-sky-400" />
          <span>Вебкамеры</span>
        </a>
        <a
          href={resort.skilifeStatusUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 items-center justify-center gap-1.5 px-2 text-xs font-bold text-slate-800 hover:bg-slate-100 active:bg-slate-200 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <ExternalLink className="h-4 w-4 text-sky-700 dark:text-sky-400" />
          <span>{resort.statusLabelRu ?? 'Skilife'}</span>
        </a>
        {navigationUrl && (
          <a
            href={navigationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center justify-center gap-1.5 px-2 text-xs font-bold text-slate-800 hover:bg-slate-100 active:bg-slate-200 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Navigation className="h-4 w-4 text-sky-700 dark:text-sky-400" />
            <span>Маршрут</span>
          </a>
        )}
      </div>
    </article>
  );
}
