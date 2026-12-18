import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format, differenceInSeconds, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, getDayOfYear } from 'date-fns';
import { ImageIcon, Mic2, Music2, CalendarClock } from 'lucide-react';
import { useSettings } from '@/stores/settings';
import { usePlayer, useExpandedPlayer } from '@/features/music/player';
import { useTrackLyrics, useActiveLine } from '@/features/music/lrclib';
import { useStoredImage } from '@/lib/useStoredImage';
import { cn } from '@/lib/utils';
import { useNow } from './basic';
import { widgetImageKey, type WidgetProps } from './types';

/* ---------------- Clock ---------------- */
export function ClockWidget({ settings }: WidgetProps<{ style?: string; seconds?: boolean; date?: boolean }>) {
  const style = settings.style ?? 'digital';
  const now = useNow(settings.seconds || style === 'analog' ? 1000 : 5000);
  const tf = useSettings(s => s.timeFormat);
  const time = format(now, tf === '24h' ? 'HH:mm' : 'h:mm');
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 [container-type:size]">
      {style === 'analog' ? (
        <MiniAnalog now={now} seconds={!!settings.seconds} />
      ) : style === 'words' ? (
        <p className="text-center text-[clamp(16px,13cqmin,44px)] font-semibold leading-tight tracking-tight">{timeInWords(now)}</p>
      ) : (
        <p className="flex items-baseline font-light leading-none tracking-tight tnum text-[clamp(28px,34cqmin,120px)]">
          {time}
          {settings.seconds && <span className="ml-1 text-[0.32em] text-muted">{format(now, 'ss')}</span>}
          {tf === '12h' && <span className="ml-1.5 text-[0.24em] font-medium uppercase text-muted">{format(now, 'a')}</span>}
        </p>
      )}
      {settings.date !== false && <p className="text-[clamp(11px,7cqmin,16px)] text-muted">{format(now, 'EEEE d MMMM')}</p>}
    </div>
  );
}

function MiniAnalog({ now, seconds }: { now: Date; seconds: boolean }) {
  const total = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const hand = (deg: number): React.CSSProperties => ({ transform: `rotate(${deg}deg)`, transformOrigin: '50px 50px', transition: 'transform 0.5s cubic-bezier(0.34,1.6,0.64,1)' });
  return (
    <svg viewBox="0 0 100 100" className="size-[78cqmin] max-h-full" role="img" aria-label={`Time ${format(now, 'HH:mm')}`}>
      <circle cx="50" cy="50" r="47" fill="color-mix(in srgb, var(--w, var(--primary)) 8%, transparent)" stroke="var(--border)" strokeWidth="1" />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1="50" y1="6" x2="50" y2={i % 3 ? 10 : 13} stroke="currentColor" strokeOpacity={i % 3 ? 0.35 : 0.8} strokeWidth={i % 3 ? 1.2 : 2.2} strokeLinecap="round" transform={`rotate(${i * 30} 50 50)`} />)}
      <line x1="50" y1="50" x2="50" y2="27" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" style={hand(total / 120)} />
      <line x1="50" y1="50" x2="50" y2="15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={hand(total / 10)} />
      {seconds && <line x1="50" y1="57" x2="50" y2="12" stroke="var(--w, var(--primary))" strokeWidth="1" strokeLinecap="round" style={hand(total * 6)} />}
      <circle cx="50" cy="50" r="2.6" fill="var(--w, var(--primary))" />
    </svg>
  );
}

const NUM = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
function timeInWords(d: Date) {
  const m = Math.round(d.getMinutes() / 5) * 5;
  let h = d.getHours() % 12;
  const next = NUM[(h + 1) % 12 || 12];
  const cur = NUM[h || 12];
  if (m === 0 || m === 60) return `${m === 60 ? next : cur} o’clock`.replace(/^./, c => c.toUpperCase());
  const phrase: Record<number, string> = { 5: 'five past', 10: 'ten past', 15: 'quarter past', 20: 'twenty past', 25: 'twenty-five past', 30: 'half past', 35: 'twenty-five to', 40: 'twenty to', 45: 'quarter to', 50: 'ten to', 55: 'five to' };
  h = m > 30 ? 1 : 0;
  return `${phrase[m]} ${h ? next : cur}`.replace(/^./, c => c.toUpperCase());
}

/* ---------------- Countdown ---------------- */
export function CountdownWidget({ settings }: WidgetProps<{ title?: string; target?: string }>) {
  const now = useNow(1000);
  if (!settings.target) {
    return <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs text-muted"><CalendarClock className="size-5" />Pick a date in this widget’s settings</div>;
  }
  const target = new Date(settings.target);
  const diff = differenceInSeconds(target, now);
  const past = diff < 0;
  const abs = Math.abs(diff);
  const days = Math.floor(abs / 86400), hrs = Math.floor((abs % 86400) / 3600), mins = Math.floor((abs % 3600) / 60), secs = abs % 60;
  return (
    <div className="flex h-full flex-col justify-center gap-2 [container-type:size]">
      <p className="truncate text-[13px] text-muted">{settings.title || 'Countdown'} · {format(target, 'd MMM yyyy, HH:mm')}</p>
      {past && days === 0 && hrs < 12 ? (
        <p className="text-[clamp(22px,20cqmin,56px)] font-semibold" style={{ color: 'var(--w, var(--primary))' }}>It’s here!</p>
      ) : (
        <div className="flex items-end gap-4 tnum">
          <div><p className="text-[clamp(28px,30cqmin,84px)] font-semibold leading-none" style={{ color: 'var(--w, var(--primary))' }}>{days}</p><p className="mt-1 text-xs text-muted">{days === 1 ? 'day' : 'days'}{past && ' ago'}</p></div>
          {!past && <div className="pb-5 text-[clamp(14px,10cqmin,26px)] font-medium text-muted">{String(hrs).padStart(2, '0')}:{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</div>}
        </div>
      )}
    </div>
  );
}

/* ---------------- Photo ---------------- */
export function PhotoWidget({ widget, settings }: WidgetProps<{ image?: string; caption?: string; fit?: string }>) {
  const url = useStoredImage(settings.image ? widgetImageKey(widget.id, 'image') : null, settings.image);
  if (!url) return <div className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border text-center text-xs text-muted"><ImageIcon className="size-5" />Add a photo in this widget’s settings</div>;
  return (
    <figure className="relative h-full overflow-hidden rounded-lg">
      <motion.img key={url} src={url} alt={settings.caption || ''} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }} className={cn('size-full', settings.fit === 'contain' ? 'object-contain' : 'object-cover')} />
      {settings.caption && <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2.5 pt-8 text-sm font-medium text-white">{settings.caption}</figcaption>}
    </figure>
  );
}

/* ---------------- Quote ---------------- */
const QUOTES: [string, string][] = [
  ['Waste no more time arguing about what a good man should be. Be one.', 'Marcus Aurelius'],
  ['Dwell on the beauty of life.', 'Marcus Aurelius'],
  ['We suffer more often in imagination than in reality.', 'Seneca'],
  ['While we are postponing, life speeds by.', 'Seneca'],
  ['Begin at once to live.', 'Seneca'],
  ['The journey of a thousand miles begins with one step.', 'Lao Tzu'],
  ['Well begun is half done.', 'Aristotle'],
  ['Our life is frittered away by detail. Simplify, simplify.', 'Henry David Thoreau'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Lost time is never found again.', 'Benjamin Franklin'],
  ['Energy and persistence conquer all things.', 'Benjamin Franklin'],
  ['Nothing great was ever achieved without enthusiasm.', 'Ralph Waldo Emerson'],
  ['Write it on your heart that every day is the best day in the year.', 'Ralph Waldo Emerson'],
  ['Knowing is not enough; we must apply.', 'Johann Wolfgang von Goethe'],
  ['He who has a why to live can bear almost any how.', 'Friedrich Nietzsche'],
  ['No man ever steps in the same river twice.', 'Heraclitus'],
  ['Fortune favours the bold.', 'Virgil'],
  ['To be, rather than to seem.', 'Cicero'],
  ['Act as if what you do makes a difference. It does.', 'William James'],
  ['The best way out is always through.', 'Robert Frost'],
  ['I am not afraid of storms, for I am learning how to sail my ship.', 'Louisa May Alcott'],
  ['Little by little, one travels far.', 'Proverb'],
  ['Be not afraid of going slowly; be afraid only of standing still.', 'Proverb'],
];

export function QuoteWidget({ settings }: WidgetProps<{ custom?: string; source?: string }>) {
  const now = useNow(60_000);
  const mine = useMemo(() => (settings.custom ?? '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [q, a] = l.split(/\s+[—–-]\s+(?=[^—–-]+$)/); return [q, a ?? ''] as [string, string]; }), [settings.custom]);
  const pool = settings.source === 'mine' && mine.length ? mine : settings.source === 'both' ? [...QUOTES, ...mine] : QUOTES;
  const [text, author] = pool[(getDayOfYear(now) + now.getFullYear()) % pool.length];
  return (
    <div className="flex h-full flex-col justify-center gap-3 [container-type:size]">
      <span className="font-serif text-5xl leading-[0.5] opacity-30" style={{ color: 'var(--w, var(--primary))' }} aria-hidden>“</span>
      <AnimatePresence mode="wait">
        <motion.blockquote key={text} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-[clamp(14px,9cqmin,24px)] font-medium leading-snug">{text}</motion.blockquote>
      </AnimatePresence>
      {author && <p className="text-xs text-muted">— {author}</p>}
    </div>
  );
}

/* ---------------- Day / week / month / year progress ---------------- */
export function ProgressWidget({ settings }: WidgetProps<{ show?: string }>) {
  const now = useNow(30_000);
  const weekStart = useSettings(s => s.weekStart);
  const pct = (a: Date, b: Date) => ((now.getTime() - a.getTime()) / (b.getTime() - a.getTime())) * 100;
  const rows = [
    { label: 'Today', v: pct(startOfDay(now), endOfDay(now)) },
    { label: 'This week', v: pct(startOfWeek(now, { weekStartsOn: weekStart }), endOfWeek(now, { weekStartsOn: weekStart })) },
    { label: format(now, 'MMMM'), v: pct(startOfMonth(now), endOfMonth(now)) },
    { label: String(now.getFullYear()), v: pct(startOfYear(now), endOfYear(now)) },
  ].filter((_, i) => settings.show !== 'short' || i !== 1);
  return (
    <ul className="flex h-full flex-col justify-center gap-3">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="mb-1.5 flex justify-between text-xs"><span className="text-muted">{r.label}</span><span className="font-medium tnum">{Math.floor(r.v)}%</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-border">
            <motion.div className="h-full rounded-full" style={{ background: 'var(--w, var(--primary))' }} initial={{ width: 0 }} animate={{ width: `${r.v}%` }} transition={{ duration: 1, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- Lyrics ---------------- */
export function LyricsWidget() {
  const player = usePlayer();
  const t = player.state?.track;
  const ly = useTrackLyrics(t);
  const idx = useActiveLine(ly.parsed?.lines, ly.parsed?.synced);
  const open = () => useExpandedPlayer.getState().set({ open: true, tab: 'lyrics' });

  if (!player.connected) return <Empty icon={Music2} text={player.provider === 'spotify' ? 'Connect Spotify to see lyrics' : 'Nothing playing'} />;
  if (!t) return <Empty icon={Music2} text="Nothing playing" />;
  if (ly.loading) return <Empty icon={Mic2} text="Finding lyrics…" />;
  if (!ly.parsed) return <Empty icon={Mic2} text={ly.instrumental ? 'Instrumental' : 'No lyrics for this song'} />;

  const lines = ly.parsed.lines;
  if (!ly.parsed.synced) {
    return <button type="button" onClick={open} className="h-full w-full overflow-hidden text-left text-sm leading-relaxed text-muted [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">{lines.slice(0, 14).map((l, i) => <p key={i} className={cn(i === 0 && 'text-text')}>{l.text || '\u00a0'}</p>)}</button>;
  }
  const cur = idx >= 0 ? lines[idx].text : '';
  const next = lines.slice(idx + 1).find(l => l.text)?.text ?? '';
  return (
    <button type="button" onClick={open} className="flex h-full w-full flex-col justify-center gap-2 overflow-hidden text-left [container-type:size]" aria-label="Open lyrics">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.p key={`c${idx}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -18 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="text-[clamp(16px,12cqmin,30px)] font-bold leading-snug" style={{ color: 'var(--w, var(--primary))' }}>{cur || '♪'}</motion.p>
        {next && <motion.p key={`n${idx}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="truncate text-[clamp(12px,7cqmin,18px)] font-medium text-muted">{next}</motion.p>}
      </AnimatePresence>
      <p className="mt-auto truncate text-[11px] text-muted">{t.name} · {t.artists.map(a => a.name).join(', ')}</p>
    </button>
  );
}

function Empty({ icon: Icon, text }: { icon: React.ComponentType<{ className?: string }>; text: string }) {
  return <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs text-muted"><Icon className="size-5" />{text}</div>;
}
