import { ChevronDown, ChevronUp, ExternalLink, Mountain } from 'lucide-react';
import { useState } from 'react';
import { RESORTS } from '../data/resorts';
import { isAfterHoursSkilifeStatus } from '../lib/scoring';
import type { StatusApiResponse } from '../types/ski';

interface LiveStatusBannerProps {
  status: StatusApiResponse | null;
  isFutureDate: boolean;
  isPastDate: boolean;
  currentRomeHour: number;
}

function formatSkilifeTimestamp(raw: string | null): string | null {
  if (!raw) return null;
  // "19-12-2026 16:48" -> "19.12, 16:48"
  const m = raw.match(/(\d{2})-(\d{2})-\d{4}\s+(\d{2}:\d{2})/);
  if (m) return `${m[1]}.${m[2]}, ${m[3]}`;
  return raw;
}

function getLatestUpdateLabel(status: StatusApiResponse | null): string {
  if (!status) return 'Загрузка…';
  let latestRaw: string | null = null;
  for (const r of Object.values(status.resorts)) {
    if (r?.lastUpdate && (!latestRaw || r.lastUpdate > latestRaw)) {
      latestRaw = r.lastUpdate;
    }
  }
  const formatted = formatSkilifeTimestamp(latestRaw);
  if (formatted) return `на ${formatted} (Рим)`;

  try {
    const dt = new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Rome',
    }).format(new Date(status.fetchedAt));
    return `на ${dt} (Рим)`;
  } catch {
    return 'текущий статус';
  }
}

export function LiveStatusBanner({
  status,
  isFutureDate,
  isPastDate,
  currentRomeHour,
}: LiveStatusBannerProps) {
  const [expanded, setExpanded] = useState(true);

  if (!status) return null;

  if (status.status === 'unavailable') {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <Mountain className="h-4 w-4 shrink-0 text-slate-500" />
            <span>Живой статус трасс Skilife сейчас недоступен.</span>
          </div>
          <a
            href="https://www.skilife.ski/en/valle-daosta-slope-lift/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-slate-100 px-2.5 font-bold text-sky-700 dark:bg-slate-800 dark:text-sky-400"
          >
            <span>Skilife</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>
    );
  }

  const timestampLabel = getLatestUpdateLabel(status);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <Mountain className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-400" />
            <span className="text-xs font-extrabold text-slate-950 dark:text-white">
              Трассы и подъёмники сейчас
            </span>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              · {timestampLabel}
            </span>
          </div>
          {(isFutureDate || isPastDate) && (
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {isPastDate
                ? 'Только для справки — не влияет на оценку прошедших дней'
                : 'Только для справки — не влияет на рейтинг будущих дней'}
            </p>
          )}
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-3 pt-2.5 pb-3 dark:border-slate-800">
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {RESORTS.filter((r) => r.skilifeStationNames.length > 0).map((resort) => {
              const st = status.resorts[resort.id];
              const afterHours = isAfterHoursSkilifeStatus(st, currentRomeHour);
              const timeOnly = st?.lastUpdate?.match(/(\d{2}:\d{2})/)?.[1];

              return (
                <div
                  key={resort.id}
                  className="flex items-center justify-between gap-1.5 rounded-xl bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900 dark:text-white">
                      {resort.shortNameRu}
                    </div>
                    {timeOnly && (
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        обн. {timeOnly}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    {!st ? (
                      <span className="text-[11px] font-medium text-slate-400">Нет данных</span>
                    ) : afterHours ? (
                      <span className="inline-block rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                        Закрыто на ночь
                      </span>
                    ) : (
                      <div className="font-bold text-slate-900 dark:text-white">
                        <span>
                          {st.slopesOpen}/{st.slopesTotal}
                        </span>
                        <span className="ml-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          · {st.liftsOpen}/{st.liftsTotal}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Формат: трассы · подъёмники (Skilife)</span>
            <a
              href="https://www.skilife.ski/en/valle-daosta-slope-lift/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-sky-700 dark:text-sky-400"
            >
              <span>Таблица Skilife</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
