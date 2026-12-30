import { AlertCircle, ArrowUpDown, Car, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { HourlyDrawer } from './components/HourlyDrawer';
import { LiveStatusBanner } from './components/LiveStatusBanner';
import { ResortCard } from './components/ResortCard';
import { SettingsView } from './components/SettingsView';
import { SkiPassPlanner } from './components/SkiPassPlanner';
import { TopBar, type DateSelectionMode } from './components/TopBar';
import {
  buildNavigationUrl,
  estimateDriveMinutes,
  getActiveBaseCoords,
} from './data/locations';
import { RESORTS } from './data/resorts';
import { scoreResortDay, scoreResortNow } from './lib/scoring';
import {
  clearAllAppCaches,
  loadCachedForecast,
  loadCachedStatus,
  loadSettings,
  saveCachedForecast,
  saveCachedStatus,
  saveSettings,
} from './lib/storage';
import {
  getCurrentRomeHour,
  getTodayRomeIso,
  getTomorrowRomeIso,
} from './lib/weatherCodes';
import type {
  ForecastApiResponse,
  ResortConfig,
  ResortDailyForecast,
  ResortScoreResult,
  StatusApiResponse,
  UserSettings,
} from './types/ski';

type SortMode = 'score' | 'drive';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('radar');
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [selectedDate, setSelectedDate] = useState<DateSelectionMode>('tomorrow');
  const [sortMode, setSortMode] = useState<SortMode>('score');

  const [forecast, setForecast] = useState<ForecastApiResponse | null>(() => loadCachedForecast());
  const [status, setStatus] = useState<StatusApiResponse | null>(() => loadCachedStatus());
  const [isLoading, setIsLoading] = useState<boolean>(() => !loadCachedForecast());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOfflineOrCached, setIsOfflineOrCached] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [drawerResort, setDrawerResort] = useState<{
    resort: ResortConfig;
    dayForecast: ResortDailyForecast;
    scoreResult: ResortScoreResult;
  } | null>(null);

  const todayIso = useMemo(() => getTodayRomeIso(), []);
  const tomorrowIso = useMemo(() => getTomorrowRomeIso(), []);
  const currentRomeHour = useMemo(() => getCurrentRomeHour(), []);

  // Apply light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const fetchData = useCallback(async (forceRefresh = false) => {
    const qs = forceRefresh ? '?v=2&refresh=1' : '?v=2';
    const fetchInit: RequestInit = forceRefresh ? { cache: 'no-store' } : {};

    try {
      const [forecastRes, statusRes] = await Promise.all([
        fetch(`/api/forecast${qs}`, fetchInit),
        fetch(`/api/status${qs}`, fetchInit).catch(() => null),
      ]);

      if (!forecastRes.ok) {
        throw new Error(`HTTP ${forecastRes.status}`);
      }

      const forecastData = (await forecastRes.json()) as ForecastApiResponse;
      setForecast(forecastData);
      saveCachedForecast(forecastData);
      setIsOfflineOrCached(false);
      setErrorMessage(null);

      if (statusRes && statusRes.ok) {
        const statusData = (await statusRes.json()) as StatusApiResponse;
        setStatus(statusData);
        saveCachedStatus(statusData);
      }
    } catch {
      const cachedF = loadCachedForecast();
      if (cachedF) {
        setForecast(cachedF);
        setIsOfflineOrCached(true);
      } else {
        setErrorMessage('Не удалось загрузить прогноз. Проверьте интернет и нажмите «Обновить».');
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const handleManualRefresh = useCallback(() => {
    setIsRefreshing(true);
    setErrorMessage(null);
    void fetchData(true);
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await fetchData(false);
    };
    void run();
    return () => {
      active = false;
    };
  }, [fetchData]);

  const resolvedDateIso = useMemo(() => {
    if (selectedDate === 'now' || selectedDate === 'today') return todayIso;
    if (selectedDate === 'tomorrow') return tomorrowIso;
    return selectedDate;
  }, [selectedDate, todayIso, tomorrowIso]);

  const isNowMode = selectedDate === 'now';

  const rankedResorts = useMemo(() => {
    if (!forecast) return [];

    const items = RESORTS.map((resort) => {
      const resortPayload = forecast.resorts[resort.id];
      const dayForecast =
        resortPayload?.days[resolvedDateIso] ??
        Object.values(resortPayload?.days ?? {})[0];
      const liveStatus = status?.resorts[resort.id];
      const driveMinutes = estimateDriveMinutes(resort, settings);
      const navigationUrl = buildNavigationUrl(resort, settings);

      if (!dayForecast) {
        return null;
      }

      if (isNowMode) {
        const { result, activeHour } = scoreResortNow(
          resort,
          dayForecast,
          currentRomeHour,
          liveStatus
        );
        return {
          resort,
          dayForecast,
          scoreResult: result,
          liveStatus,
          driveMinutes,
          navigationUrl,
          activeHour,
        };
      }

      const result = scoreResortDay(resort, dayForecast, liveStatus, {
        isFutureDate: resolvedDateIso > todayIso,
        isPastDate: resolvedDateIso < todayIso,
        currentRomeHour,
      });
      return {
        resort,
        dayForecast,
        scoreResult: result,
        liveStatus,
        driveMinutes,
        navigationUrl,
        activeHour: undefined,
      };
    }).filter((x): x is NonNullable<typeof x> => x !== null);

    items.sort((a, b) => {
      if (sortMode === 'drive') {
        return (
          (a.driveMinutes ?? Number.POSITIVE_INFINITY) -
            (b.driveMinutes ?? Number.POSITIVE_INFINITY) ||
          b.scoreResult.score - a.scoreResult.score
        );
      }
      // Score ranking is strictly independent of resort distance (driveMinutes)
      return (
        b.scoreResult.score - a.scoreResult.score ||
        b.resort.blueRedRating - a.resort.blueRedRating ||
        a.resort.nameRu.localeCompare(b.resort.nameRu, 'ru')
      );
    });

    return items;
  }, [forecast, status, resolvedDateIso, todayIso, isNowMode, currentRomeHour, settings, sortMode]);

  const isFutureDate = resolvedDateIso > todayIso;
  const isPastDate = resolvedDateIso < todayIso;

  const isTrendDate = useMemo(() => {
    const first = rankedResorts[0];
    return !isPastDate && first?.dayForecast.confidence === 'trend';
  }, [rankedResorts, isPastDate]);

  const activeBase = useMemo(() => getActiveBaseCoords(settings), [settings]);

  const handleClearCache = useCallback(async () => {
    await clearAllAppCaches();
    await fetchData(true);
  }, [fetchData]);

  return (
    <div className="min-h-screen bg-slate-100 pb-24 text-slate-950 dark:bg-[#09111f] dark:text-slate-100">
      <TopBar
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        todayIso={todayIso}
        tomorrowIso={tomorrowIso}
        availableDates={forecast?.availableDates ?? []}
        fetchedAt={forecast?.fetchedAt ?? null}
        isOfflineOrCached={isOfflineOrCached}
        isRefreshing={isRefreshing}
        onRefresh={handleManualRefresh}
        isTrendDate={activeTab === 'radar' && isTrendDate}
        isPastDate={activeTab === 'radar' && isPastDate}
      />

      <main className="mx-auto max-w-xl px-3 pt-3">
        {activeTab === 'radar' && (
          <div className="space-y-3">
            {/* Live Skilife open slopes & lifts summary at top of ranking with exact timestamp */}
            <LiveStatusBanner
              status={status}
              isFutureDate={isFutureDate}
              isPastDate={isPastDate}
              currentRomeHour={currentRomeHour}
            />

            {/* Sort bar & base town indicator */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Car className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-400" />
                  <span>Старт: {activeBase.label.split(' (')[0]}</span>
                </span>
              </div>

              <div className="flex shrink-0 rounded-xl border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setSortMode('score')}
                  className={`flex min-h-10 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                    sortMode === 'score'
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>По индексу</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode('drive')}
                  className={`flex min-h-10 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                    sortMode === 'drive'
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  <span>По дороге</span>
                </button>
              </div>
            </div>

            {/* Error state */}
            {errorMessage && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>{errorMessage}</div>
              </div>
            )}

            {/* Loading skeletons */}
            {isLoading && rankedResorts.length === 0 && (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  />
                ))}
              </div>
            )}

            {/* Ranked resort cards */}
            {rankedResorts.map((item, idx) => (
              <ResortCard
                key={item.resort.id}
                rank={idx + 1}
                resort={item.resort}
                scoreResult={item.scoreResult}
                liveStatus={item.liveStatus}
                driveMinutes={item.driveMinutes}
                navigationUrl={item.navigationUrl}
                isNowMode={isNowMode}
                isFutureDate={isFutureDate}
                isPastDate={isPastDate}
                activeHour={item.activeHour}
                onOpenHourly={() =>
                  setDrawerResort({
                    resort: item.resort,
                    dayForecast: item.dayForecast,
                    scoreResult: item.scoreResult,
                  })
                }
              />
            ))}
          </div>
        )}

        {activeTab === 'skipass' && (
          <SkiPassPlanner
            settings={settings}
            onUpdateSettings={updateSettings}
            forecast={forecast}
            status={status}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            onClearCache={handleClearCache}
          />
        )}
      </main>

      {drawerResort && (
        <HourlyDrawer
          resort={drawerResort.resort}
          dayForecast={drawerResort.dayForecast}
          scoreResult={drawerResort.scoreResult}
          onClose={() => setDrawerResort(null)}
        />
      )}

      <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />
    </div>
  );
}

export default App;
