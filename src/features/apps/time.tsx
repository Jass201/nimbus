import { useEffect, useMemo, useState } from 'react';
import { format, isToday } from 'date-fns';
import { Plus, Trash2, Play, Pause, RotateCcw, Flag, SkipForward, Globe, AlarmClock, BellRing } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Field } from '@/components/ui/input';
import { Card, EmptyState, Segmented, Switch, Select } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { useSettings } from '@/stores/settings';
import { useAlarms, useTimers, type PomoKind } from '@/stores/utilities';
import { useNow } from '@/features/widgets/basic';
import { cn, formatDuration, uid } from '@/lib/utils';
import { fmtTime } from '@/lib/date';

/* ---------------- World clock ---------------- */
export function ClockApp() {
  const now = useNow(1000);
  const { worldClocks, set, timeFormat } = useSettings();
  const [tz, setTz] = useState('');
  const zones = useMemo(() => (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : []), []);
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const offset = (zone: string) => {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(now).find(p => p.type === 'timeZoneName')?.value ?? '';
    return part.replace('GMT', 'UTC');
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const zone = zones.find(z => z.toLowerCase() === tz.toLowerCase()) ?? zones.find(z => z.toLowerCase().endsWith('/' + tz.toLowerCase().replace(/\s+/g, '_')));
    if (!zone) return toast.error('Time zone not found. Try a city like “Tokyo”.');
    if (worldClocks.some(c => c.tz === zone)) return toast('Already added');
    set({ worldClocks: [...worldClocks, { id: uid(), tz: zone, label: zone.split('/').pop()!.replace(/_/g, ' ') }] });
    setTz('');
  };
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-1 p-8 text-center">
        <p className="text-6xl font-semibold tracking-tight tnum md:text-7xl">{format(now, timeFormat === '24h' ? 'HH:mm:ss' : 'h:mm:ss a')}</p>
        <p className="text-muted">{format(now, 'EEEE d MMMM yyyy')} · {local.replace(/_/g, ' ')} ({offset(local)})</p>
      </Card>
      <form onSubmit={add} className="flex max-w-md gap-2">
        <Input list="tz-list" value={tz} onChange={e => setTz(e.target.value)} placeholder="Add a city or time zone (e.g. Tokyo)" aria-label="Time zone" />
        <datalist id="tz-list">{zones.map(z => <option key={z} value={z} />)}</datalist>
        <Button type="submit"><Plus /> Add</Button>
      </form>
      {worldClocks.length === 0 ? <Card><EmptyState icon={Globe} title="No other time zones yet" description="Add cities to see their local time here and on your dashboard." /></Card> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {worldClocks.map(c => {
            const t = new Intl.DateTimeFormat(undefined, { timeZone: c.tz, hour: '2-digit', minute: '2-digit', hour12: timeFormat === '12h' }).format(now);
            const day = new Intl.DateTimeFormat(undefined, { timeZone: c.tz, weekday: 'long' }).format(now);
            return (
              <Card key={c.id} className="group flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <input value={c.label} onChange={e => set({ worldClocks: worldClocks.map(x => (x.id === c.id ? { ...x, label: e.target.value } : x)) })} className="w-full bg-transparent text-sm font-medium outline-none" aria-label="Clock label" />
                  <p className="text-xs text-muted">{day} · {offset(c.tz)}</p>
                </div>
                <span className="text-3xl font-semibold tnum">{t}</span>
                <Button variant="subtle" size="icon-xs" className="opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Remove ${c.label}`} onClick={() => set({ worldClocks: worldClocks.filter(x => x.id !== c.id) })}><Trash2 /></Button>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- Alarms ---------------- */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function AlarmsApp() {
  const { alarms, add, update, remove } = useAlarms();
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState('07:00');
  const [label, setLabel] = useState('');
  const [days, setDays] = useState<number[]>([]);
  const notifyOn = useSettings(s => s.notify.alarm);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => { setTime('07:00'); setLabel(''); setDays([]); setOpen(true); }}><Plus /> New alarm</Button>
        <p className="text-xs text-muted">Alarms ring while DAYSPACE is open in a tab.{!notifyOn && ' Alarm notifications are turned off in Settings.'}</p>
      </div>
      {alarms.length === 0 ? <Card><EmptyState icon={AlarmClock} title="No alarms" description="Create one-off or repeating alarms." /></Card> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {alarms.map(a => (
            <Card key={a.id} className="group flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className={cn('text-3xl font-semibold tnum', !a.enabled && 'text-muted')}>{fmtTime(a.time)}</p>
                <p className="truncate text-xs text-muted">{a.label || 'Alarm'} · {a.days.length === 0 ? 'Once' : a.days.length === 7 ? 'Every day' : a.days.map(d => DAYS[d]).join(', ')}</p>
              </div>
              <Button variant="subtle" size="icon-xs" className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => remove(a.id)} aria-label="Delete alarm"><Trash2 /></Button>
              <Switch checked={a.enabled} onCheckedChange={v => update(a.id, { enabled: v, lastFired: null })} aria-label="Enabled" />
            </Card>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="New alarm">
          <form onSubmit={e => { e.preventDefault(); add(time, label.trim(), days); setOpen(false); toast.success(`Alarm set for ${fmtTime(time)}`); }} className="flex flex-col gap-4">
            <Input type="time" value={time} onChange={e => setTime(e.target.value)} className="h-14 text-3xl tnum" required aria-label="Time" />
            <Field label="Label"><Input value={label} onChange={e => setLabel(e.target.value)} placeholder="Wake up" /></Field>
            <Field label="Repeat">
              <div className="flex flex-wrap gap-1">{DAYS.map((d, i) => <button key={d} type="button" aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter(x => x !== i) : [...days, i].sort())} className={cn('rounded-md px-2.5 py-1.5 text-xs font-medium', days.includes(i) ? 'bg-primary text-primary-fg' : 'bg-elevated text-muted hover:text-text')}>{d}</button>)}</div>
              <span className="text-[11px] text-muted">{days.length ? 'Repeats on the selected days' : 'Rings once'}</span>
            </Field>
            <DialogFooter><Button type="submit">Save alarm</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------------- Timer & stopwatch ---------------- */
const PRESETS = [1, 3, 5, 10, 15, 25, 30, 45, 60];
export function TimerApp() {
  const [mode, setMode] = useState<'timer' | 'stopwatch'>('timer');
  return (
    <div className="flex flex-col gap-4">
      <Segmented value={mode} onChange={setMode} className="self-start" options={[{ value: 'timer', label: 'Countdown' }, { value: 'stopwatch', label: 'Stopwatch' }]} />
      {mode === 'timer' ? <Countdown /> : <Stopwatch />}
    </div>
  );
}
function Countdown() {
  const { countdown, startCountdown, pauseCountdown, resetCountdown } = useTimers();
  useNow(250);
  const remaining = countdown.endsAt ? Math.max(0, countdown.endsAt - Date.now()) : countdown.remaining;
  const [m, setM] = useState(5); const [s, setS] = useState(0);
  const pct = countdown.duration ? 1 - remaining / countdown.duration : 0;
  const running = !!countdown.endsAt;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="flex flex-col items-center gap-6 p-8">
        <Ring pct={pct}><span className="text-5xl font-semibold tnum">{formatDuration(remaining)}</span>{countdown.label && <span className="text-sm text-muted">{countdown.label}</span>}</Ring>
        <div className="flex gap-2">
          <Button size="lg" onClick={running ? pauseCountdown : () => startCountdown()} disabled={!running && remaining <= 0}>{running ? <><Pause /> Pause</> : <><Play /> {remaining < countdown.duration ? 'Resume' : 'Start'}</>}</Button>
          <Button size="lg" variant="secondary" onClick={() => resetCountdown()}><RotateCcw /> Reset</Button>
        </div>
      </Card>
      <Card className="flex flex-col gap-4 p-4">
        <p className="text-sm font-semibold">Set timer</p>
        <form onSubmit={e => { e.preventDefault(); const ms = (m * 60 + s) * 1000; if (ms > 0) startCountdown(ms); }} className="flex items-end gap-2">
          <Field label="Minutes"><Input type="number" min={0} max={999} value={m} onChange={e => setM(Math.max(0, +e.target.value))} className="w-20" /></Field>
          <Field label="Seconds"><Input type="number" min={0} max={59} value={s} onChange={e => setS(Math.min(59, Math.max(0, +e.target.value)))} className="w-20" /></Field>
          <Button type="submit"><Play /> Start</Button>
        </form>
        <p className="text-xs font-medium text-muted">Presets</p>
        <div className="grid grid-cols-3 gap-2">{PRESETS.map(p => <Button key={p} variant="secondary" size="sm" onClick={() => startCountdown(p * 60e3, `${p} minute timer`)}>{p < 60 ? `${p} min` : '1 hour'}</Button>)}</div>
        <p className="text-[11px] text-muted">The timer keeps running when you switch pages and notifies you when it ends.</p>
      </Card>
    </div>
  );
}
function Stopwatch() {
  const { stopwatch, startStopwatch, pauseStopwatch, lapStopwatch, resetStopwatch } = useTimers();
  useNow(50);
  const elapsed = stopwatch.startedAt ? Date.now() - stopwatch.startedAt : stopwatch.elapsed;
  const fmt = (ms: number) => `${formatDuration(ms)}.${String(Math.floor((ms % 1000) / 10)).padStart(2, '0')}`;
  const laps = stopwatch.laps.map((t, i, arr) => ({ t, split: t - (arr[i + 1] ?? 0) }));
  return (
    <Card className="flex flex-col items-center gap-6 p-8">
      <p className="text-6xl font-semibold tracking-tight tnum">{fmt(elapsed)}</p>
      <div className="flex gap-2">
        <Button size="lg" onClick={stopwatch.startedAt ? pauseStopwatch : startStopwatch}>{stopwatch.startedAt ? <><Pause /> Pause</> : <><Play /> Start</>}</Button>
        <Button size="lg" variant="secondary" onClick={lapStopwatch} disabled={!stopwatch.startedAt}><Flag /> Lap</Button>
        <Button size="lg" variant="secondary" onClick={resetStopwatch} disabled={!elapsed}><RotateCcw /> Reset</Button>
      </div>
      {laps.length > 0 && (
        <ol className="w-full max-w-sm">
          {laps.map((l, i) => <li key={i} className="flex justify-between border-b border-border py-2 text-sm tnum"><span className="text-muted">Lap {laps.length - i}</span><span>{fmt(l.split)}</span><span className="text-muted">{fmt(l.t)}</span></li>)}
        </ol>
      )}
    </Card>
  );
}
function Ring({ pct, children, size = 240 }: { pct: number; children: React.ReactNode; size?: number }) {
  const R = 46, C = 2 * Math.PI * R;
  return (
    <div className="relative" style={{ width: size, height: size, maxWidth: '70vw', maxHeight: '70vw' }}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90"><circle cx="50" cy="50" r={R} fill="none" stroke="var(--border)" strokeWidth="4" /><circle cx="50" cy="50" r={R} fill="none" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, Math.max(0, pct)))} className="transition-[stroke-dashoffset] duration-300" /></svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/* ---------------- Pomodoro ---------------- */
export function PomodoroApp() {
  const { pomo, pomoDurations, sessions, setPomoKind, startPomo, pausePomo, resetPomo, completePomo, setPomoDurations, setPomoLabel, clearSessions } = useTimers();
  useNow(500);
  const remaining = pomo.endsAt ? Math.max(0, pomo.endsAt - Date.now()) : pomo.remaining;
  const total = pomoDurations[pomo.kind] * 60e3;
  const todays = sessions.filter(s => isToday(new Date(s.completedAt)));
  const focusMin = todays.filter(s => s.kind === 'focus').reduce((a, s) => a + s.minutes, 0);
  useEffect(() => { document.title = pomo.endsAt ? `${formatDuration(remaining)} · ${pomo.kind === 'focus' ? 'Focus' : 'Break'}` : 'DAYSPACE'; return () => { document.title = 'DAYSPACE'; }; }, [remaining, pomo.endsAt, pomo.kind]);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card className="flex flex-col items-center gap-6 p-8">
        <Segmented<PomoKind> value={pomo.kind} onChange={setPomoKind} options={[{ value: 'focus', label: 'Focus' }, { value: 'short', label: 'Short break' }, { value: 'long', label: 'Long break' }]} />
        <input value={pomo.label} onChange={e => setPomoLabel(e.target.value)} placeholder="What are you working on?" className="w-full max-w-sm border-b border-border bg-transparent pb-2 text-center text-lg outline-none placeholder:text-muted focus:border-primary" aria-label="Session label" />
        <Ring pct={1 - remaining / total}><span className="text-6xl font-semibold tnum">{formatDuration(remaining)}</span><span className="text-sm text-muted">Session {(pomo.cycle % 4) + 1} of 4</span></Ring>
        <div className="flex gap-2">
          <Button size="lg" onClick={pomo.endsAt ? pausePomo : startPomo}>{pomo.endsAt ? <><Pause /> Pause</> : <><Play /> Start</>}</Button>
          <Button size="lg" variant="secondary" onClick={resetPomo}><RotateCcw /> Reset</Button>
          <Button size="lg" variant="secondary" onClick={() => { completePomo(); toast('Skipped to next session'); }}><SkipForward /> Skip</Button>
        </div>
      </Card>
      <div className="flex flex-col gap-4">
        <Card className="grid grid-cols-2 gap-3 p-4">
          <div><p className="text-2xl font-semibold tnum">{todays.filter(s => s.kind === 'focus').length}</p><p className="text-xs text-muted">sessions today</p></div>
          <div><p className="text-2xl font-semibold tnum">{focusMin}m</p><p className="text-xs text-muted">focused today</p></div>
        </Card>
        <Card className="flex flex-col gap-3 p-4">
          <p className="text-sm font-semibold">Durations (minutes)</p>
          <div className="grid grid-cols-3 gap-2">
            {(['focus', 'short', 'long'] as PomoKind[]).map(k => <Field key={k} label={k === 'focus' ? 'Focus' : k === 'short' ? 'Short' : 'Long'}><Input type="number" min={1} max={180} value={pomoDurations[k]} onChange={e => setPomoDurations({ [k]: Math.min(180, Math.max(1, +e.target.value || 1)) })} /></Field>)}
          </div>
        </Card>
        <Card className="flex min-h-0 flex-col p-4">
          <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">History</p>{sessions.length > 0 && <Button size="xs" variant="ghost" onClick={clearSessions}>Clear</Button>}</div>
          {sessions.length === 0 ? <p className="text-xs text-muted">Completed sessions will appear here.</p> : (
            <ul className="max-h-72 overflow-y-auto">
              {sessions.slice(0, 50).map(s => <li key={s.id} className="flex items-center gap-2 border-b border-border py-1.5 text-xs last:border-0"><BellRing className={cn('size-3.5', s.kind === 'focus' ? 'text-primary' : 'text-success')} /><span className="flex-1 truncate">{s.label || (s.kind === 'focus' ? 'Focus' : s.kind === 'short' ? 'Short break' : 'Long break')}</span><span className="text-muted">{s.minutes}m · {format(new Date(s.completedAt), 'd MMM HH:mm')}</span></li>)}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

export { Select };
