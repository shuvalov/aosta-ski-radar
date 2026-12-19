export interface WeatherCodeInfo {
  labelRu: string;
  icon: 'sun' | 'partly-cloudy' | 'cloudy' | 'fog' | 'snow' | 'rain' | 'storm';
}

export function describeWeatherCode(code: number): WeatherCodeInfo {
  if (code === 0) return { labelRu: 'Ясно', icon: 'sun' };
  if (code === 1) return { labelRu: 'Почти ясно', icon: 'sun' };
  if (code === 2) return { labelRu: 'Переменная облачность', icon: 'partly-cloudy' };
  if (code === 3) return { labelRu: 'Пасмурно', icon: 'cloudy' };
  if (code === 45 || code === 48) return { labelRu: 'Туман / изморозь', icon: 'fog' };
  if ([51, 53, 55, 56, 57].includes(code)) return { labelRu: 'Морось', icon: 'rain' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { labelRu: 'Дождь', icon: 'rain' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { labelRu: 'Снегопад', icon: 'snow' };
  if ([95, 96, 99].includes(code)) return { labelRu: 'Гроза / шквал', icon: 'storm' };
  return { labelRu: 'Облачно', icon: 'cloudy' };
}

export function formatShortDateRu(isoDate: string): { dayMonth: string; weekday: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const weekdays = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const dd = String(d).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return {
    dayMonth: `${dd}.${mm}`,
    weekday: weekdays[dt.getUTCDay()],
  };
}

export function getTodayRomeIso(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function getTomorrowRomeIso(): string {
  const today = getTodayRomeIso();
  const [y, m, d] = today.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

export function getCurrentRomeHour(): number {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    hour12: false,
  });
  const parsed = Number.parseInt(formatter.format(new Date()), 10);
  return Number.isFinite(parsed) ? parsed : 11;
}
