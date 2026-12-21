import { MapPin, Moon, Sun, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { BASE_LOCATION_PRESETS } from '../data/locations';
import type { BaseLocationId, UserSettings } from '../types/ski';

interface SettingsViewProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onClearCache: () => Promise<void>;
}

export function SettingsView({ settings, onUpdateSettings, onClearCache }: SettingsViewProps) {
  const [cacheClearedMsg, setCacheClearedMsg] = useState(false);

  const handleClear = async () => {
    await onClearCache();
    setCacheClearedMsg(true);
    setTimeout(() => setCacheClearedMsg(false), 3000);
  };

  return (
    <div className="space-y-4">
      {/* Base Location */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-sky-700 dark:text-sky-400" />
          <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
            Базовая точка (время в пути)
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Используется для расчёта времени до подъёмников и построения маршрута.
        </p>

        <div className="mt-3 space-y-1.5">
          {BASE_LOCATION_PRESETS.map((preset) => {
            const active = settings.baseLocationId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onUpdateSettings({ baseLocationId: preset.id as BaseLocationId })}
                className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.99] ${
                  active
                    ? 'border-sky-600 bg-sky-50 text-sky-950 dark:border-sky-500 dark:bg-sky-950/50 dark:text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold">{preset.nameRu}</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {preset.subtitleRu}
                  </div>
                </div>
                <span
                  className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                    active
                      ? 'border-sky-700 bg-sky-700 dark:border-sky-400 dark:bg-sky-400'
                      : 'border-slate-400'
                  }`}
                />
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onUpdateSettings({ baseLocationId: 'custom' })}
            className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-3 py-2 text-left ${
              settings.baseLocationId === 'custom'
                ? 'border-sky-600 bg-sky-50 text-sky-950 dark:border-sky-500 dark:bg-sky-950/50 dark:text-white'
                : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200'
            }`}
          >
            <div>
              <div className="text-sm font-bold">Свои GPS-координаты</div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">
                Точный расчёт от отеля или апартаментов
              </div>
            </div>
            <span
              className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                settings.baseLocationId === 'custom'
                  ? 'border-sky-700 bg-sky-700 dark:border-sky-400 dark:bg-sky-400'
                  : 'border-slate-400'
              }`}
            />
          </button>
        </div>

        {settings.baseLocationId === 'custom' && (
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <div>
              <label htmlFor="custom-lat" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Широта (lat)
              </label>
              <input
                id="custom-lat"
                type="number"
                step="0.0001"
                value={settings.customLat}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val)) onUpdateSettings({ customLat: val });
                }}
                className="mt-1 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="custom-lon" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Долгота (lon)
              </label>
              <input
                id="custom-lon"
                type="number"
                step="0.0001"
                value={settings.customLon}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val)) onUpdateSettings({ customLon: val });
                }}
                className="mt-1 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>
        )}
      </section>

      {/* Group & Trip Parameters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-sky-700 dark:text-sky-400" />
          <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
            Параметры поездки
          </h2>
        </div>

        <div className="mt-3 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">Взрослые</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Полный тариф 2026/27</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Уменьшить число взрослых"
                onClick={() => {
                  const next = Math.max(1, settings.adultsCount - 1);
                  onUpdateSettings({ adultsCount: next, skiersCount: next + settings.juniorsCount });
                }}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:scale-95 dark:border-slate-700 dark:bg-slate-800"
              >
                −
              </button>
              <span className="w-8 text-center text-base font-extrabold">{settings.adultsCount}</span>
              <button
                type="button"
                aria-label="Увеличить число взрослых"
                onClick={() => {
                  const next = Math.min(10, settings.adultsCount + 1);
                  onUpdateSettings({ adultsCount: next, skiersCount: next + settings.juniorsCount });
                }}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:scale-95 dark:border-slate-700 dark:bg-slate-800"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Дети 8–16 лет (Junior)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Тариф Junior &lt;16 (напр. 14 лет, скидка ~30%)
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Уменьшить число детей"
                onClick={() => {
                  const next = Math.max(0, settings.juniorsCount - 1);
                  onUpdateSettings({ juniorsCount: next, skiersCount: settings.adultsCount + next });
                }}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:scale-95 dark:border-slate-700 dark:bg-slate-800"
              >
                −
              </button>
              <span className="w-8 text-center text-base font-extrabold">{settings.juniorsCount}</span>
              <button
                type="button"
                aria-label="Увеличить число детей"
                onClick={() => {
                  const next = Math.min(6, settings.juniorsCount + 1);
                  onUpdateSettings({ juniorsCount: next, skiersCount: settings.adultsCount + next });
                }}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:scale-95 dark:border-slate-700 dark:bg-slate-800"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">Дней катания</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">В окне 26.12 – 03.01</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Уменьшить дни катания"
                onClick={() => onUpdateSettings({ skiDays: Math.max(3, settings.skiDays - 1) })}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:scale-95 dark:border-slate-700 dark:bg-slate-800"
              >
                −
              </button>
              <span className="w-8 text-center text-base font-extrabold">{settings.skiDays}</span>
              <button
                type="button"
                aria-label="Увеличить дни катания"
                onClick={() => onUpdateSettings({ skiDays: Math.min(10, settings.skiDays + 1) })}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-lg font-bold active:scale-95 dark:border-slate-700 dark:bg-slate-800"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Theme & Cache */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
          Оформление и офлайн-кэш
        </h2>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: 'light' })}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border text-sm font-bold ${
              settings.theme === 'light'
                ? 'border-sky-600 bg-sky-700 text-white'
                : 'border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Sun className="h-4 w-4" />
            <span>Дневная</span>
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: 'dark' })}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border text-sm font-bold ${
              settings.theme === 'dark'
                ? 'border-sky-500 bg-sky-600 text-white'
                : 'border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Moon className="h-4 w-4" />
            <span>Тёмная</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 text-sm font-bold text-rose-900 active:scale-[0.99] dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <Trash2 className="h-4 w-4" />
          <span>Очистить кэш и перезагрузить данные</span>
        </button>

        {cacheClearedMsg && (
          <p className="mt-2 text-center text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Кэш очищен, свежие данные запрошены.
          </p>
        )}

        <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Профиль трасс: синие и лёгкие красные (высокий приоритет видимости, защиты от ветра и
          качества покрытия без льда). Погода: Open-Meteo (ICON-CH/AROME/ICON-2I + ECMWF). Статус
          подъёмников: skilife.ski.
        </p>
      </section>
    </div>
  );
}
