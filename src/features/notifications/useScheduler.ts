import { useEffect } from 'react';
import { addDays, format, startOfDay } from 'date-fns';
import { useCalendar } from '@/stores/calendar';
import { useTasks } from '@/stores/tasks';
import { useHabits, useAlarms, useTimers } from '@/stores/utilities';
import { useSettings } from '@/stores/settings';
import { notify, chime } from '@/stores/notifications';
import { occurrencesBetween } from '@/features/calendar/recurrence';
import { todayYmd, fmtTime } from '@/lib/date';

/** Background clock that fires reminders, alarms and timer completions. Runs once in the app shell. */
export function useScheduler() {
  useEffect(() => {
    const tick = () => {
      const now = new Date(), nowMs = now.getTime(), today = todayYmd();

      // Event reminders
      const events = useCalendar.getState().events.filter(e => e.reminderMinutes != null);
      for (const o of occurrencesBetween(events, startOfDay(now), addDays(startOfDay(now), 2))) {
        const at = o.start.getTime() - (o.event.reminderMinutes ?? 0) * 60e3;
        if (nowMs >= at && nowMs < o.start.getTime() + 5 * 60e3) {
          const mins = Math.round((o.start.getTime() - nowMs) / 60e3);
          notify({ kind: 'event', key: `ev:${o.event.id}:${o.start.toISOString()}`, title: o.event.title, body: mins > 0 ? `Starts in ${mins} min · ${fmtTime(o.start)}` : `Starting now · ${fmtTime(o.start)}`, link: `/calendar?event=${o.event.id}` });
        }
      }

      // Task reminders + overdue summary
      const tasks = useTasks.getState().tasks.filter(t => t.status !== 'done');
      for (const t of tasks) {
        if (t.reminderMinutes == null || !t.dueDate) continue;
        const due = new Date(`${t.dueDate}T${t.dueTime ?? '09:00'}:00`).getTime();
        if (nowMs >= due - t.reminderMinutes * 60e3 && nowMs < due + 60 * 60e3)
          notify({ kind: 'task', key: `task:${t.id}:${t.dueDate}:${t.dueTime}`, title: t.title, body: t.dueTime ? `Due at ${fmtTime(t.dueTime)}` : 'Due today', link: `/tasks/all?task=${t.id}` });
      }
      const overdue = tasks.filter(t => t.dueDate && t.dueDate < today);
      if (overdue.length && now.getHours() >= 9) notify({ kind: 'overdue', key: `overdue:${today}`, title: `${overdue.length} overdue task${overdue.length > 1 ? 's' : ''}`, body: overdue.slice(0, 3).map(t => t.title).join(', '), link: '/tasks/overdue' });

      // Habit reminder
      const habitTime = useSettings.getState().notify.habitTime;
      const { habits, entries } = useHabits.getState();
      if (habits.length && format(now, 'HH:mm') >= habitTime) {
        const open = habits.filter(h => !h.archived && !entries.some(e => e.habitId === h.id && e.date === today));
        if (open.length) notify({ kind: 'habit', key: `habit:${today}`, title: 'Habit check-in', body: `Still to do today: ${open.map(h => h.name).join(', ')}`, link: '/apps/habits' });
      }

      // Alarms
      const hm = format(now, 'HH:mm');
      for (const a of useAlarms.getState().alarms) {
        if (!a.enabled || a.time !== hm) continue;
        const wd = (now.getDay() + 6) % 7; // 0 = Monday
        if (a.days.length && !a.days.includes(wd)) continue;
        const stamp = `${today} ${hm}`;
        if (a.lastFired === stamp) continue;
        useAlarms.getState().update(a.id, { lastFired: stamp, enabled: a.days.length ? true : false });
        notify({ kind: 'alarm', title: a.label || 'Alarm', body: fmtTime(a.time), link: '/apps/alarms' });
        setTimeout(chime, 1200); setTimeout(chime, 2400);
      }

      // Timers
      const tm = useTimers.getState();
      if (tm.countdown.endsAt && nowMs >= tm.countdown.endsAt) {
        tm.finishCountdown();
        notify({ kind: 'timer', title: 'Timer finished', body: tm.countdown.label || 'Your countdown is done', link: '/apps/timer' });
      }
      if (tm.pomo.endsAt && nowMs >= tm.pomo.endsAt) {
        const kind = tm.pomo.kind;
        tm.completePomo();
        notify({ kind: 'timer', title: kind === 'focus' ? 'Focus session complete' : 'Break is over', body: kind === 'focus' ? 'Time for a break.' : 'Ready for the next focus session?', link: '/apps/pomodoro' });
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
}
