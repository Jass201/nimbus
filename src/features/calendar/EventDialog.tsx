import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Trash2, Repeat, MapPin, Bell } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Field } from '@/components/ui/input';
import { Select, Switch, Segmented } from '@/components/ui/misc';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/menu';
import { useCalendar } from '@/stores/calendar';
import { cn } from '@/lib/utils';
import type { CalendarEvent, Recurrence } from '@/types';

const schema = z.object({
  title: z.string().trim().min(1, 'Give the event a title').max(200),
  allDay: z.boolean(),
  startDate: z.string().min(1, 'Required'),
  startTime: z.string(),
  endDate: z.string().min(1, 'Required'),
  endTime: z.string(),
  categoryId: z.string(),
  color: z.string(),
  location: z.string().max(300),
  description: z.string().max(5000),
  repeat: z.enum(['none', 'daily', 'weekly', 'monthly', 'yearly']),
  interval: z.coerce.number().int().min(1).max(99),
  weekdays: z.array(z.number()),
  ends: z.enum(['never', 'until', 'count']),
  until: z.string(),
  count: z.coerce.number().int().min(1).max(999),
  reminder: z.string(),
}).superRefine((v, ctx) => {
  const s = new Date(`${v.startDate}T${v.allDay ? '00:00' : v.startTime || '00:00'}`), e = new Date(`${v.endDate}T${v.allDay ? '00:00' : v.endTime || '00:00'}`);
  if (e < s) ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'End must be after start' });
  if (!v.allDay && (!v.startTime || !v.endTime)) ctx.addIssue({ code: 'custom', path: ['startTime'], message: 'Set start and end times' });
  if (v.repeat !== 'none' && v.ends === 'until' && !v.until) ctx.addIssue({ code: 'custom', path: ['until'], message: 'Pick an end date' });
});
type Values = z.input<typeof schema>;

export interface DraftEvent { start: Date; end: Date; allDay: boolean; }
const WD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function EventDialog({ open, onOpenChange, event, draft, occurrenceStart }: { open: boolean; onOpenChange: (v: boolean) => void; event?: CalendarEvent | null; draft?: DraftEvent | null; occurrenceStart?: string | null }) {
  const { categories, addEvent, updateEvent, deleteEvent, skipOccurrence } = useCalendar();
  const { register, handleSubmit, control, watch, reset, setValue, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!open) return;
    const s = event ? new Date(event.start) : draft?.start ?? new Date();
    let e = event ? new Date(event.end) : draft?.end ?? new Date(s.getTime() + 3600e3);
    const allDay = event?.allDay ?? draft?.allDay ?? false;
    if (allDay && e > s) e = new Date(e.getTime() - 864e5); // FullCalendar all-day end is exclusive
    const r = event?.recurrence;
    reset({
      title: event?.title ?? '', allDay,
      startDate: format(s, 'yyyy-MM-dd'), startTime: format(s, 'HH:mm'), endDate: format(e, 'yyyy-MM-dd'), endTime: format(e, 'HH:mm'),
      categoryId: event?.categoryId ?? categories[0]?.id ?? '', color: event?.color ?? '', location: event?.location ?? '', description: event?.description ?? '',
      repeat: r?.freq ?? 'none', interval: r?.interval ?? 1, weekdays: r?.byWeekday ?? [(s.getDay() + 6) % 7], ends: r?.until ? 'until' : r?.count ? 'count' : 'never', until: r?.until ?? '', count: r?.count ?? 10,
      reminder: event?.reminderMinutes != null ? String(event.reminderMinutes) : 'none',
    });
  }, [open, event, draft, reset, categories]);

  const v = watch();
  const submit = (x: Values) => {
    const p = schema.parse(x);
    const start = p.allDay ? new Date(`${p.startDate}T00:00`) : new Date(`${p.startDate}T${p.startTime}`);
    const end = p.allDay ? new Date(new Date(`${p.endDate}T00:00`).getTime() + 864e5) : new Date(`${p.endDate}T${p.endTime}`);
    const recurrence: Recurrence | null = p.repeat === 'none' ? null : { freq: p.repeat, interval: p.interval, byWeekday: p.repeat === 'weekly' ? p.weekdays : undefined, until: p.ends === 'until' ? p.until : null, count: p.ends === 'count' ? p.count : null };
    const data = { title: p.title, allDay: p.allDay, start: start.toISOString(), end: end.toISOString(), categoryId: p.categoryId || null, color: p.color || null, location: p.location, description: p.description, recurrence, reminderMinutes: p.reminder === 'none' ? null : Number(p.reminder) };
    if (event) updateEvent(event.id, data); else addEvent({ ...data, exdates: [] });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={event ? 'Edit event' : 'New event'} className="max-w-xl">
        <form onSubmit={handleSubmit(submit)} className="flex flex-col gap-4">
          <Field label="Title" error={errors.title?.message}><Input autoFocus {...register('title')} placeholder="Team standup" /></Field>
          <label className="flex items-center gap-2 text-sm"><Controller control={control} name="allDay" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} /> All day</label>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Starts" error={errors.startTime?.message}><div className="flex gap-2"><Input type="date" {...register('startDate', { onChange: e => { if (v.endDate < e.target.value) setValue('endDate', e.target.value); } })} />{!v.allDay && <Input type="time" {...register('startTime')} className="w-28" />}</div></Field>
            <Field label="Ends" error={errors.endDate?.message}><div className="flex gap-2"><Input type="date" {...register('endDate')} />{!v.allDay && <Input type="time" {...register('endTime')} className="w-28" />}</div></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><Controller control={control} name="categoryId" render={({ field }) => <Select value={field.value} onValueChange={field.onChange} options={categories.map(c => ({ value: c.id, label: <span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: c.color }} />{c.name}</span> }))} />} /></Field>
            <Field label="Colour (optional)"><div className="flex items-center gap-2"><input type="color" {...register('color')} className="h-9 w-12 cursor-pointer rounded-md border border-border bg-elevated" aria-label="Custom colour" />{v.color && <Button type="button" size="xs" variant="ghost" onClick={() => setValue('color', '')}>Use category</Button>}</div></Field>
          </div>
          <Field label="Location"><div className="relative"><MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input {...register('location')} className="pl-9" placeholder="Add a place or link" /></div></Field>
          <Field label="Description"><Textarea {...register('description')} rows={3} placeholder="Notes, agenda, links…" /></Field>

          <div className="rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center gap-2"><Repeat className="size-4 text-muted" />
              <Controller control={control} name="repeat" render={({ field }) => <Segmented size="xs" value={field.value} onChange={field.onChange} options={[{ value: 'none', label: 'Once' }, { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }]} />} />
            </div>
            {v.repeat !== 'none' && (
              <div className="mt-3 flex flex-col gap-3">
                <label className="flex items-center gap-2 text-sm">Every <Input type="number" min={1} {...register('interval')} className="h-8 w-16" /> {({ daily: 'day(s)', weekly: 'week(s)', monthly: 'month(s)', yearly: 'year(s)' } as Record<string, string>)[v.repeat]}</label>
                {v.repeat === 'weekly' && (
                  <Controller control={control} name="weekdays" render={({ field }) => (
                    <div className="flex gap-1" role="group" aria-label="Repeat on">{WD.map((d, i) => { const on = field.value.includes(i); return <button type="button" key={i} aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter(x => x !== i) : [...field.value, i].sort())} className={cn('size-8 rounded-full text-xs font-medium', on ? 'bg-primary text-primary-fg' : 'bg-elevated text-muted hover:text-text')}>{d}</button>; })}</div>
                  )} />
                )}
                <div className="flex flex-wrap items-center gap-2 text-sm">Ends
                  <Controller control={control} name="ends" render={({ field }) => <Segmented size="xs" value={field.value} onChange={field.onChange} options={[{ value: 'never', label: 'Never' }, { value: 'until', label: 'On date' }, { value: 'count', label: 'After' }]} />} />
                  {v.ends === 'until' && <Input type="date" {...register('until')} className="h-8 w-40" />}
                  {v.ends === 'count' && <><Input type="number" min={1} {...register('count')} className="h-8 w-20" /> times</>}
                </div>
                {errors.until && <span className="text-xs text-danger">{errors.until.message}</span>}
              </div>
            )}
          </div>

          <Field label="Reminder"><div className="flex items-center gap-2"><Bell className="size-4 text-muted" /><Controller control={control} name="reminder" render={({ field }) => <Select value={field.value} onValueChange={field.onChange} options={[['none', 'No reminder'], ['0', 'At start time'], ['5', '5 minutes before'], ['10', '10 minutes before'], ['15', '15 minutes before'], ['30', '30 minutes before'], ['60', '1 hour before'], ['1440', '1 day before']].map(([value, label]) => ({ value, label }))} />} /></div></Field>

          <DialogFooter className="justify-between">
            {event ? (
              event.recurrence && occurrenceStart ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button type="button" variant="ghost" className="mr-auto text-danger"><Trash2 /> Delete</Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => { skipOccurrence(event.id, occurrenceStart); onOpenChange(false); }}>Only this occurrence</DropdownMenuItem>
                    <DropdownMenuItem danger onSelect={() => { deleteEvent(event.id); onOpenChange(false); }}>Entire series</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : <Button type="button" variant="ghost" className="mr-auto text-danger" onClick={() => { deleteEvent(event.id); onOpenChange(false); }}><Trash2 /> Delete</Button>
            ) : <span />}
            <div className="flex gap-2"><Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit">{event ? 'Save changes' : 'Create event'}</Button></div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
