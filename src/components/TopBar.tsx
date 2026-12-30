import { MountainSnow, RefreshCw, WifiOff } from 'lucide-react';
import { TRIP_DATES } from '../data/resorts';
import { formatShortDateRu } from '../lib/weatherCodes';

export type DateSelectionMode = 'now' | 'today' | 'tomorrow' | string; // string = YYYY-MM-DD

interface TopBarProps {
  selectedDate: DateSelectionMode;
  onSelectDate: (mode: DateSelectionMode) => void;
  todayIso: string;
  tomorrowIso: string;
  availableDates: string[];
  fetchedAt: string | null;
  isOfflineOrCached: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  isTrendDate: boolean;
  isPastDate: boolean;
}

function formatUpdatedTime(iso: string | null): string {
  if (!iso) return 'Загрузка…';
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(iso));
  } catch {
    return 'Обновлено';
  }
}

export function TopBar({
  selectedDate,
  onSelectDate,
  todayIso,
  tomorrowIso,
  availableDates,
  fetchedAt,
  isOfflineOrCached,
  isRefreshing,
  onRefresh,
  isTrendDate,
  isPastDate,
}: TopBarProps) {
  const availableSet = new Set(availableDates);

  // Quick pills: Сейчас, Сегодня, Завтра, plus all trip dates 26.12-03.01 (including past trip days)
  const quickButtons: {
    id: DateSelectionMode;
    label: string;
    sub?: string;
    disabled?: boolean;
    isPast?: boolean;
  }[] = [
    { id: 'now', label: 'Сейчас', sub: 'на склоне' },
    { id: 'today', label: 'Сегодня', sub: formatShortDateRu(todayIso).dayMonth },
    { id: 'tomorrow', label: 'Завтра', sub: formatShortDateRu(tomorrowIso).dayMonth },
  ];

  const tripPills = TRIP_DATES.filter((d) => d !== todayIso && d !== tomorrowIso).map((d) => {
    const { dayMonth, weekday } = formatShortDateRu(d);
    const isPast = d < todayIso;
    const hasData = availableSet.size === 0 || availableSet.has(d);
    return {
      id: d,
      label: dayMonth,
      sub: isPast ? `${weekday} · арх.` : weekday,
      disabled: !hasData,
      isPast,
    };
  });

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto max-w-xl px-3 pt-2.5 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-700 text-white shadow-sm">
              <MountainSnow className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight text-slate-950 dark:text-white">
                Aosta Ski Radar
              </h1>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Обновлено: {formatUpdatedTime(fetchedAt)}</span>
                {isOfflineOrCached && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    <WifiOff className="h-3 w-3" />
                    Кэш
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Обновить данные"
            className="flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-800 active:scale-95 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden xs:inline">Обновить</span>
          </button>
        </div>

        {/* Horizontal glove-friendly date selector */}
        <div className="no-scrollbar mt-2.5 -mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5">
          {[...quickButtons, ...tripPills].map((item) => {
            const active = selectedDate === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onSelectDate(item.id)}
                className={`flex min-h-12 shrink-0 flex-col items-center justify-center rounded-xl px-3.5 py-1.5 text-center transition-all active:scale-95 ${
                  active
                    ? 'bg-sky-700 text-white shadow-sm dark:bg-sky-600'
                    : item.disabled
                      ? 'border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-600'
                      : item.isPast
                        ? 'border border-dashed border-slate-300 bg-slate-50/90 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300'
                        : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <span className="text-xs font-bold leading-tight">{item.label}</span>
                {item.sub && (
                  <span
                    className={`text-[11px] font-medium leading-tight ${
                      active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.sub}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {isPastDate && (
          <div className="mt-2 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
            Архив погоды · прошедший день поездки (факт по данным Open-Meteo, для сравнения курортов).
          </div>
        )}

        {isTrendDate && !isPastDate && (
          <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
            Предварительный тренд (ECMWF) · прогноз &gt;5 дней, точность ниже — сверяйтесь ближе к выезду.
          </div>
        )}
      </div>
    </header>
  );
}
