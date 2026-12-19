import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
} from 'lucide-react';
import { describeWeatherCode } from '../lib/weatherCodes';

interface WeatherIconProps {
  code: number;
  className?: string;
}

export function WeatherIcon({ code, className = 'w-6 h-6' }: WeatherIconProps) {
  const { icon } = describeWeatherCode(code);

  switch (icon) {
    case 'sun':
      return <Sun className={`${className} text-amber-500`} strokeWidth={2.2} />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-sky-600 dark:text-sky-400`} strokeWidth={2.2} />;
    case 'cloudy':
      return <Cloud className={`${className} text-slate-500 dark:text-slate-400`} strokeWidth={2.2} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-600 dark:text-slate-300`} strokeWidth={2.2} />;
    case 'snow':
      return <CloudSnow className={`${className} text-sky-600 dark:text-sky-300`} strokeWidth={2.2} />;
    case 'rain':
      return <CloudRain className={`${className} text-blue-600 dark:text-blue-400`} strokeWidth={2.2} />;
    case 'storm':
      return <CloudLightning className={`${className} text-rose-600 dark:text-rose-400`} strokeWidth={2.2} />;
  }
}
