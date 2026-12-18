import { useState } from 'react';
import { format } from 'date-fns';
import { MapPin, Search, LocateFixed, Droplets, Wind, Thermometer, Sunrise, Sunset, CloudOff } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, Segmented, Skeleton, Spinner, EmptyState } from '@/components/ui/misc';
import { useSettings } from '@/stores/settings';
import { useWeather, describeWeather, geocode, locateMe, type Place } from '@/services/weather';
import { fmtTime } from '@/lib/date';

export default function WeatherApp() {
  const { weatherUnits, set } = useSettings();
  const w = useWeather();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const choose = (p: Place) => { set({ weatherLocation: { name: p.name, lat: p.lat, lon: p.lon } }); setResults([]); setQ(''); };
  const search = async (e: React.FormEvent) => { e.preventDefault(); if (!q.trim()) return; setBusy(true); try { const r = await geocode(q); setResults(r); if (!r.length) toast('No places found'); } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); } };
  const locate = async () => { setBusy(true); try { choose(await locateMe()); } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); } };

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <MapPin className="size-4 text-muted" /><span className="text-sm font-medium">{w.place?.name ?? 'No location set'}</span>
        <form onSubmit={search} className="relative ml-auto flex flex-1 items-center gap-2 sm:max-w-sm">
          <div className="relative flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search a city" className="h-8 pl-8 text-[13px]" aria-label="Search a city" /></div>
          <Button size="sm" variant="secondary" type="button" onClick={locate} disabled={busy}>{busy ? <Spinner /> : <LocateFixed />} Use my location</Button>
          {results.length > 0 && (
            <ul className="absolute left-0 right-0 top-full z-20 mt-1 rounded-lg border border-border bg-elevated p-1 shadow-xl">
              {results.map(r => <li key={`${r.lat},${r.lon}`}><button type="button" onClick={() => choose(r)} className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-hover">{r.name} <span className="text-muted">{r.region}</span></button></li>)}
            </ul>
          )}
        </form>
        <Segmented size="xs" value={weatherUnits} onChange={v => set({ weatherUnits: v })} options={[{ value: 'celsius', label: '°C' }, { value: 'fahrenheit', label: '°F' }]} />
      </Card>

      {!w.place ? <Card><EmptyState icon={MapPin} title="Where are you?" description="Search for your city or use your current location. Weather data comes from Open-Meteo." /></Card>
        : w.isLoading ? <Skeleton className="h-80" />
          : w.error || !w.data ? <Card><EmptyState icon={CloudOff} title="Weather unavailable" description={(w.error as Error)?.message} action={<Button size="sm" variant="secondary" onClick={() => w.refetch()}>Retry</Button>} /></Card> : (() => {
            const d = w.data; const cur = describeWeather(d.current.code, d.current.isDay); const today = d.daily[0];
            return (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="flex flex-col gap-4">
                  <Card className="flex flex-wrap items-center gap-6 p-6">
                    <cur.Icon className="size-20 text-warning" />
                    <div><p className="text-6xl font-semibold tracking-tight tnum">{Math.round(d.current.temp)}°</p><p className="text-muted">{cur.label} · H {Math.round(today.max)}° L {Math.round(today.min)}°</p></div>
                    <div className="ml-auto grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                      <span className="flex items-center gap-2"><Thermometer className="size-4 text-muted" />Feels {Math.round(d.current.feels)}°</span>
                      <span className="flex items-center gap-2"><Droplets className="size-4 text-muted" />{d.current.humidity}%</span>
                      <span className="flex items-center gap-2"><Wind className="size-4 text-muted" />{Math.round(d.current.wind)} {d.units.wind}</span>
                      <span className="flex items-center gap-2"><Sunrise className="size-4 text-muted" />{fmtTime(today.sunrise)}<Sunset className="ml-1 size-4 text-muted" />{fmtTime(today.sunset)}</span>
                    </div>
                  </Card>
                  <Card className="p-4">
                    <p className="mb-3 text-sm font-semibold">Next 24 hours</p>
                    <div className="flex gap-1 overflow-x-auto pb-1">
                      {d.hourly.map((h, i) => { const D = describeWeather(h.code, h.isDay); return (
                        <div key={h.time} className="flex min-w-14 flex-col items-center gap-1.5 rounded-lg px-2 py-2 text-xs hover:bg-hover">
                          <span className="text-muted">{i === 0 ? 'Now' : format(new Date(h.time), useSettings.getState().timeFormat === '24h' ? 'HH' : 'ha')}</span>
                          <D.Icon className="size-5" /><span className="font-medium tnum">{Math.round(h.temp)}°</span>
                          <span className="text-[10px] text-secondary">{h.precip ? `${h.precip}%` : ''}</span>
                        </div>
                      ); })}
                    </div>
                  </Card>
                </div>
                <Card className="p-4">
                  <p className="mb-2 text-sm font-semibold">7-day forecast</p>
                  {d.daily.map((x, i) => { const D = describeWeather(x.code); const lo = Math.min(...d.daily.map(y => y.min)), hi = Math.max(...d.daily.map(y => y.max));
                    return (
                      <div key={x.date} className="grid grid-cols-[48px_24px_32px_1fr_32px] items-center gap-2 border-b border-border py-2.5 text-sm last:border-0">
                        <span>{i === 0 ? 'Today' : format(new Date(x.date + 'T12:00'), 'EEE')}</span><D.Icon className="size-5" />
                        <span className="text-right text-muted tnum">{Math.round(x.min)}°</span>
                        <span className="relative h-1.5 rounded-full bg-border"><span className="absolute h-full rounded-full bg-gradient-to-r from-secondary to-warning" style={{ left: `${((x.min - lo) / (hi - lo || 1)) * 100}%`, right: `${100 - ((x.max - lo) / (hi - lo || 1)) * 100}%` }} /></span>
                        <span className="tnum">{Math.round(x.max)}°</span>
                      </div>
                    ); })}
                  <p className="mt-3 text-[11px] text-muted">Data: Open-Meteo.com</p>
                </Card>
              </div>
            );
          })()}
    </div>
  );
}
