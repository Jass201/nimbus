import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, Check, X, CalendarDays, CheckSquare, AlertCircle, Flame, Timer, AlarmClock, Info } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger, Tooltip, EmptyState } from '@/components/ui/misc';
import { useNotifications } from '@/stores/notifications';
import { cn } from '@/lib/utils';
import type { NotificationKind } from '@/types';

const ICON: Record<NotificationKind, React.ComponentType<{ className?: string }>> = { event: CalendarDays, task: CheckSquare, overdue: AlertCircle, habit: Flame, timer: Timer, alarm: AlarmClock, system: Info };

export function NotificationCenter() {
  const { items, markRead, markAllRead, dismiss, clear } = useNotifications();
  const unread = items.filter(n => !n.read).length;
  const navigate = useNavigate();
  return (
    <Popover>
      <Tooltip content="Notifications">
        <PopoverTrigger asChild>
          <Button variant="subtle" size="icon-sm" className="relative" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
            <motion.span key={`bell-${unread}`} className="grid place-items-center" style={{ transformOrigin: '50% 10%' }} initial={false} animate={unread > 0 ? { rotate: [0, -18, 14, -9, 5, 0] } : { rotate: 0 }} transition={{ duration: 0.7, ease: 'easeOut' }}><Bell /></motion.span>{unread > 0 && <span key={unread} className="ds-check-pop absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-fg">{unread}</span>}
          </Button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent className="w-[min(380px,calc(100vw-24px))] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-semibold">Notifications</span>
          <div className="flex gap-1">
            <Button variant="subtle" size="xs" onClick={markAllRead} disabled={!unread}><Check /> Mark all read</Button>
            <Button variant="subtle" size="xs" onClick={clear} disabled={!items.length}>Clear</Button>
          </div>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {items.length === 0 ? <EmptyState icon={BellOff} title="You're all caught up" description="Reminders for events, tasks, habits and timers will appear here." /> :
            <AnimatePresence initial={false}>{items.map(n => {
              const Icon = ICON[n.kind];
              return (
                <motion.div key={n.id} layout="position" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0, transition: { duration: 0.16 } }} className={cn('group flex gap-3 overflow-hidden border-b border-border px-4 py-3 last:border-0 hover:bg-hover', !n.read && 'bg-[color-mix(in_srgb,var(--primary)_6%,transparent)]')}>
                  <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-elevated"><Icon className="size-3.5 text-primary" /></div>
                  <button className="min-w-0 flex-1 text-left" onClick={() => { markRead(n.id); if (n.link) navigate(n.link); }}>
                    <p className="text-[13px] font-medium">{n.title}</p>
                    {n.body && <p className="text-xs text-muted">{n.body}</p>}
                    <p className="mt-0.5 text-[11px] text-muted">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</p>
                  </button>
                  <div className="flex flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    {!n.read && <button onClick={() => markRead(n.id)} className="rounded p-1 text-muted hover:text-text" aria-label="Mark as read"><Check className="size-3.5" /></button>}
                    <button onClick={() => dismiss(n.id)} className="rounded p-1 text-muted hover:text-text" aria-label="Dismiss"><X className="size-3.5" /></button>
                  </div>
                </motion.div>
              );
            })}</AnimatePresence>}
        </div>
        <div className="border-t border-border px-4 py-2"><Button variant="link" size="xs" onClick={() => navigate('/settings/notifications')}>Notification preferences</Button></div>
      </PopoverContent>
    </Popover>
  );
}
