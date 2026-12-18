import { useQuery } from '@tanstack/react-query';
import { Sun, Moon, CloudSun, CloudMoon, Cloud, CloudFog, CloudDrizzle, CloudRain, CloudSnow, CloudLightning, type LucideIcon } from 'lucide-react';
import { useSettings } from '@/stores/settings';

/* Weather from Open-Meteo (free, no API key). */
export interface Place { name: string; lat: number; lon: number; region?: string; }
export interface Weather {
  current: { temp: number; feels: number; humidity: number; wind: number; code: number; isDay: boolean };
  hourly: { time: string; temp: number; code: number; precip: number; isDay: boolean }[];
  daily: { date: string; max: number; min: number; code: number; precip: number; sunrise: string; sunset: string }[];
  units: { temp: string; wind: string };
}

const CODES: Record<number, [string, LucideIcon, LucideIcon?]> = {
  0: ['Clear', Sun, Moon], 1: ['Mostly clear', Sun, Moon], 2: ['Partly cloudy', CloudSun, CloudMoon], 3: ['Cloudy', Cloud],
  45: ['Fog', CloudFog], 48: ['Fog', CloudFog], 51: ['Light drizzle', CloudDrizzle], 53: ['Drizzle', CloudDrizzle], 55: ['Drizzle', CloudDrizzle],
  56: ['Freezing drizzle', CloudDrizzle], 57: ['Freezing drizzle', CloudDrizzle], 61: ['Light rain', CloudRain], 63: ['Rain', CloudRain], 65: ['Heavy rain', CloudRain],
  66: ['Freezing rain', CloudRain], 67: ['Freezing rain', CloudRain], 71: ['Light snow', CloudSnow], 73: ['Snow', CloudSnow], 75: ['Heavy snow', CloudSnow], 77: ['Snow grains', CloudSnow],
  80: ['Showers', CloudRain], 81: ['Showers', CloudRain], 82: ['Heavy showers', CloudRain], 85: ['Snow showers', CloudSnow], 86: ['Snow showers', CloudSnow],
  95: ['Thunderstorm', CloudLightning], 96: ['Thunderstorm', CloudLightning], 99: ['Thunderstorm', CloudLightning],
};
export const describeWeather = (code: number, isDay = true) => { const c = CODES[code] ?? ['Unknown', Cloud]; return { label: c[0], Icon: (!isDay && c[2]) || c[1] }; };

export async function geocode(q: string): Promise<Place[]> {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`);
  if (!r.ok) throw new Error('Location search failed');
  const j = await r.json();
  return (j.results ?? []).map((x: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }) => ({ name: x.name, lat: x.latitude, lon: x.longitude, region: [x.admin1, x.country].filter(Boolean).join(', ') }));
}

export function locateMe(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is not available in this browser'));
    navigator.geolocation.getCurrentPosition(async pos => {
      const lat = +pos.coords.latitude.toFixed(3), lon = +pos.coords.longitude.toFixed(3);
      let name = 'Current location';
      try { const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`); const j = await r.json(); name = j.city || j.locality || j.principalSubdivision || name; } catch { /* keep default */ }
      resolve({ name, lat, lon });
    }, () => reject(new Error('Location permission was denied')), { timeout: 10000 });
  });
}

async function fetchWeather(p: Place, units: 'celsius' | 'fahrenheit'): Promise<Weather> {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&timezone=auto&forecast_days=7&temperature_unit=${units}&wind_speed_unit=${units === 'fahrenheit' ? 'mph' : 'kmh'}`
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day'
    + '&hourly=temperature_2m,weather_code,precipitation_probability,is_day'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset';
  const r = await fetch(u);
  if (!r.ok) throw new Error(`Weather service error (${r.status})`);
  const j = await r.json();
  const nowIdx = Math.max(0, (j.hourly.time as string[]).findIndex(t => new Date(t).getTime() >= Date.now() - 30 * 60e3));
  return {
    current: { temp: j.current.temperature_2m, feels: j.current.apparent_temperature, humidity: j.current.relative_humidity_2m, wind: j.current.wind_speed_10m, code: j.current.weather_code, isDay: !!j.current.is_day },
    hourly: (j.hourly.time as string[]).slice(nowIdx, nowIdx + 24).map((t, i) => ({ time: t, temp: j.hourly.temperature_2m[nowIdx + i], code: j.hourly.weather_code[nowIdx + i], precip: j.hourly.precipitation_probability?.[nowIdx + i] ?? 0, isDay: !!j.hourly.is_day[nowIdx + i] })),
    daily: (j.daily.time as string[]).map((d, i) => ({ date: d, max: j.daily.temperature_2m_max[i], min: j.daily.temperature_2m_min[i], code: j.daily.weather_code[i], precip: j.daily.precipitation_probability_max?.[i] ?? 0, sunrise: j.daily.sunrise[i], sunset: j.daily.sunset[i] })),
    units: { temp: '°', wind: units === 'fahrenheit' ? 'mph' : 'km/h' },
  };
}

export function useWeather(override?: Place | null) {
  const loc = useSettings(s => s.weatherLocation);
  const units = useSettings(s => s.weatherUnits);
  const place = override ?? loc;
  const q = useQuery({ queryKey: ['weather', place?.lat, place?.lon, units], queryFn: () => fetchWeather(place!, units), enabled: !!place, staleTime: 15 * 60e3, refetchInterval: 30 * 60e3 });
  return { ...q, place };
}
