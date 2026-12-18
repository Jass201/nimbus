import { useMemo, useState } from 'react';
import { format, subDays, eachDayOfInterval } from 'date-fns';
import { Plus, Search, Star, Trash2, Pencil, Copy, ClipboardPaste, Bookmark as BookmarkIcon, ClipboardList, Flame, Check, Archive } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Field } from '@/components/ui/input';
import { Card, EmptyState, Badge, Progress } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Favicon } from '@/components/ui/favicon';
import { useBookmarks, useSnippets, useHabits, habitStreak } from '@/stores/utilities';
import { ymd, todayYmd } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { Bookmark, Habit, Snippet } from '@/types';

function useSearchBox() {
  const [q, setQ] = useState('');
  const box = <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className="h-9 pl-8" aria-label="Search" /></div>;
  return [q.trim().toLowerCase(), box] as const;
}
function CategoryChips({ cats, value, onChange }: { cats: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {['All', ...cats].map(c => <button key={c} onClick={() => onChange(c)} className={cn('rounded-full px-3 py-1 text-xs font-medium', value === c ? 'bg-primary text-primary-fg' : 'bg-elevated text-muted hover:text-text')}>{c}</button>)}
    </div>
  );
}

/* ---------------- Bookmarks ---------------- */
export function BookmarksApp() {
  const { bookmarks, add, update, remove } = useBookmarks();
  const [q, searchBox] = useSearchBox();
  const [cat, setCat] = useState('All');
  const [edit, setEdit] = useState<Partial<Bookmark> | null>(null);
  const cats = [...new Set(bookmarks.map(b => b.category).filter(Boolean))].sort();
  const list = bookmarks.filter(b => (cat === 'All' || b.category === cat) && (!q || `${b.title} ${b.url} ${b.category}`.toLowerCase().includes(q)))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title));
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit?.title?.trim() || !edit.url?.trim()) return;
    let url = edit.url.trim(); if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    try { new URL(url); } catch { return toast.error('That URL is not valid'); }
    const data = { title: edit.title.trim(), url, category: edit.category?.trim() ?? '', favorite: !!edit.favorite, icon: edit.icon?.trim() ?? '' };
    edit.id ? update(edit.id, data) : add(data);
    setEdit(null);
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">{searchBox}<Button onClick={() => setEdit({ category: cat !== 'All' ? cat : '', favorite: false })}><Plus /> Add bookmark</Button></div>
      {cats.length > 0 && <CategoryChips cats={cats} value={cat} onChange={setCat} />}
      {list.length === 0 ? <Card><EmptyState icon={BookmarkIcon} title={q ? 'No matches' : 'No bookmarks'} description="Save the sites you use every day." /></Card> : (
        <div className="ds-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map(b => (
            <Card key={b.id} className="group flex items-center gap-3 p-3">
              <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-elevated text-xl"><Favicon url={b.url} title={b.title} icon={b.icon} /></span>
              <a href={b.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1"><span className="block truncate text-sm font-medium hover:text-primary">{b.title}</span><span className="block truncate text-xs text-muted">{b.url.replace(/^https?:\/\/(www\.)?/, '')}</span></a>
              {b.category && <Badge className="hidden xl:inline-flex">{b.category}</Badge>}
              <div className="flex items-center">
                <Button variant="subtle" size="icon-xs" onClick={() => update(b.id, { favorite: !b.favorite })} aria-label={b.favorite ? 'Unfavourite' : 'Favourite'} aria-pressed={b.favorite}><Star className={cn(b.favorite && 'fill-warning text-warning')} /></Button>
                <Button variant="subtle" size="icon-xs" className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => setEdit(b)} aria-label={`Edit ${b.title}`}><Pencil /></Button>
                <Button variant="subtle" size="icon-xs" className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => remove(b.id)} aria-label={`Delete ${b.title}`}><Trash2 /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={!!edit} onOpenChange={o => !o && setEdit(null)}>
        <DialogContent title={edit?.id ? 'Edit bookmark' : 'Add bookmark'}>
          <form onSubmit={save} className="flex flex-col gap-4">
            <Field label="URL"><Input autoFocus value={edit?.url ?? ''} onChange={e => setEdit(x => ({ ...x, url: e.target.value, title: x?.title || (() => { try { return new URL(/^https?:/.test(e.target.value) ? e.target.value : `https://${e.target.value}`).hostname.replace(/^www\./, '').split('.')[0].replace(/^./, c => c.toUpperCase()); } catch { return ''; } })() }))} placeholder="example.com" /></Field>
            <Field label="Title"><Input value={edit?.title ?? ''} onChange={e => setEdit(x => ({ ...x, title: e.target.value }))} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category"><Input list="bm-cats" value={edit?.category ?? ''} onChange={e => setEdit(x => ({ ...x, category: e.target.value }))} placeholder="Work" /><datalist id="bm-cats">{cats.map(c => <option key={c} value={c} />)}</datalist></Field>
              <Field label="Custom icon (emoji or image URL)"><Input value={edit?.icon ?? ''} onChange={e => setEdit(x => ({ ...x, icon: e.target.value }))} placeholder="🚀" /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!edit?.favorite} onChange={e => setEdit(x => ({ ...x, favorite: e.target.checked }))} className="accent-[var(--primary)]" /> Favourite (shows on the dashboard)</label>
            <DialogFooter><Button type="submit">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------------- Clipboard snippets ---------------- */
export function ClipboardApp() {
  const { snippets, add, update, remove } = useSnippets();
  const [q, searchBox] = useSearchBox();
  const [cat, setCat] = useState('All');
  const [edit, setEdit] = useState<Partial<Snippet> | null>(null);
  const cats = [...new Set(snippets.map(s => s.category).filter(Boolean))].sort();
  const list = snippets.filter(s => (cat === 'All' || s.category === cat) && (!q || `${s.title} ${s.content}`.toLowerCase().includes(q)));
  const copy = (s: Snippet) => navigator.clipboard.writeText(s.content).then(() => toast.success(`Copied “${s.title}”`), () => toast.error('Clipboard access was denied'));
  const paste = async () => {
    try { const text = await navigator.clipboard.readText(); if (!text) return toast('Your clipboard is empty'); setEdit({ title: text.slice(0, 40), content: text, category: cat !== 'All' ? cat : '' }); }
    catch { toast.error('Clipboard read was blocked. Paste into a new snippet instead.'); setEdit({ category: '' }); }
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">{searchBox}<Button onClick={() => setEdit({ category: cat !== 'All' ? cat : '' })}><Plus /> New snippet</Button><Button variant="secondary" onClick={paste}><ClipboardPaste /> Save from clipboard</Button></div>
      {cats.length > 0 && <CategoryChips cats={cats} value={cat} onChange={setCat} />}
      {list.length === 0 ? <Card><EmptyState icon={ClipboardList} title={q ? 'No matches' : 'No snippets yet'} description="Save text you paste often, like addresses, replies or code." /></Card> : (
        <div className="ds-stagger grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map(s => (
            <Card key={s.id} className="group flex flex-col gap-2 p-4">
              <div className="flex items-center gap-2"><p className="flex-1 truncate text-sm font-medium">{s.title}</p>{s.category && <Badge>{s.category}</Badge>}</div>
              <pre className="line-clamp-4 whitespace-pre-wrap break-words font-sans text-xs text-muted">{s.content}</pre>
              <div className="mt-auto flex gap-1 pt-1">
                <Button size="xs" onClick={() => copy(s)}><Copy /> Copy</Button>
                <Button size="xs" variant="ghost" onClick={() => setEdit(s)}><Pencil /> Edit</Button>
                <Button size="xs" variant="ghost" className="ml-auto text-danger opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => remove(s.id)} aria-label={`Delete ${s.title}`}><Trash2 /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={!!edit} onOpenChange={o => !o && setEdit(null)}>
        <DialogContent title={edit?.id ? 'Edit snippet' : 'New snippet'}>
          <form onSubmit={e => { e.preventDefault(); if (!edit?.content?.trim()) return; const data = { title: edit.title?.trim() || edit.content.slice(0, 40), content: edit.content, category: edit.category?.trim() ?? '' }; edit.id ? update(edit.id, data) : add(data); setEdit(null); }} className="flex flex-col gap-4">
            <Field label="Title"><Input autoFocus value={edit?.title ?? ''} onChange={e => setEdit(x => ({ ...x, title: e.target.value }))} placeholder="Home address" /></Field>
            <Field label="Content"><Textarea value={edit?.content ?? ''} onChange={e => setEdit(x => ({ ...x, content: e.target.value }))} rows={6} /></Field>
            <Field label="Category"><Input list="sn-cats" value={edit?.category ?? ''} onChange={e => setEdit(x => ({ ...x, category: e.target.value }))} placeholder="Personal" /><datalist id="sn-cats">{cats.map(c => <option key={c} value={c} />)}</datalist></Field>
            <DialogFooter><Button type="submit">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------------- Habits ---------------- */
const HABIT_COLORS = ['#75C99A', '#9585F5', '#729CF5', '#E8B66D', '#E87979', '#E079C4', '#5EC4D6'];
export function HabitsApp() {
  const { habits, entries, add, update, remove, toggle } = useHabits();
  const [edit, setEdit] = useState<Partial<Habit> | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const today = todayYmd();
  const days = useMemo(() => eachDayOfInterval({ start: subDays(new Date(), 27), end: new Date() }), []);
  const list = habits.filter(h => h.archived === showArchived);
  const doneToday = habits.filter(h => !h.archived && entries.some(e => e.habitId === h.id && e.date === today)).length;
  const activeCount = habits.filter(h => !h.archived).length;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => setEdit({ color: HABIT_COLORS[habits.length % HABIT_COLORS.length], icon: '' })}><Plus /> New habit</Button>
        <Button variant={showArchived ? 'default' : 'secondary'} size="sm" onClick={() => setShowArchived(!showArchived)}><Archive /> Archived</Button>
        {activeCount > 0 && <div className="ml-auto flex items-center gap-3 text-sm"><span className="text-muted">Today</span><span className="font-semibold tnum">{doneToday}/{activeCount}</span><Progress value={(doneToday / activeCount) * 100} className="w-32" color="var(--success)" /></div>}
      </div>
      {list.length === 0 ? <Card><EmptyState icon={Flame} title={showArchived ? 'No archived habits' : 'Build a habit'} description="Track something small every day, like reading, a walk or drinking water." /></Card> : (
        <div className="ds-stagger flex flex-col gap-3">
          {list.map(h => {
            const set = new Set(entries.filter(e => e.habitId === h.id).map(e => e.date));
            const streak = habitStreak(entries, h.id);
            const last28 = days.filter(d => set.has(ymd(d))).length;
            const done = set.has(today);
            return (
              <Card key={h.id} className="group flex flex-col gap-3 p-4 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3 md:max-w-64">
                  <button onClick={() => toggle(h.id, today)} aria-pressed={done} aria-label={`Mark ${h.name} done today`} className={cn('grid size-10 shrink-0 place-items-center rounded-full border-2 text-lg transition-[background-color,border-color,transform] duration-200 active:scale-90', done ? 'border-transparent text-white' : 'border-border')} style={done ? { background: h.color } : undefined}>{done ? <Check className="size-5" /> : h.icon || ''}</button>
                  <div className="min-w-0"><p className="truncate font-medium">{h.icon} {h.name}</p><p className="text-xs text-muted"><Flame className="inline size-3 text-warning" /> {streak} day streak · {Math.round((last28 / 28) * 100)}% last 4 weeks</p></div>
                </div>
                <div className="flex flex-1 flex-wrap gap-1" role="group" aria-label={`${h.name} last 28 days`}>
                  {days.map(d => { const k = ymd(d), on = set.has(k); return <button key={k} onClick={() => toggle(h.id, k)} title={format(d, 'EEE d MMM')} aria-pressed={on} aria-label={`${h.name} ${format(d, 'd MMMM')}`} className={cn('size-5 rounded-[5px] transition-[background-color,transform] duration-200 hover:scale-110', !on && 'bg-elevated hover:bg-hover', k === today && 'ring-1 ring-muted')} style={on ? { background: h.color } : undefined} />; })}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                  <Button variant="subtle" size="icon-xs" onClick={() => setEdit(h)} aria-label={`Edit ${h.name}`}><Pencil /></Button>
                  <Button variant="subtle" size="icon-xs" onClick={() => update(h.id, { archived: !h.archived })} aria-label={h.archived ? 'Unarchive' : 'Archive'}><Archive /></Button>
                  <Button variant="subtle" size="icon-xs" onClick={() => remove(h.id)} aria-label={`Delete ${h.name}`}><Trash2 /></Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <Dialog open={!!edit} onOpenChange={o => !o && setEdit(null)}>
        <DialogContent title={edit?.id ? 'Edit habit' : 'New habit'}>
          <form onSubmit={e => { e.preventDefault(); if (!edit?.name?.trim()) return; edit.id ? update(edit.id, { name: edit.name.trim(), color: edit.color, icon: edit.icon }) : add(edit.name.trim(), edit.color ?? HABIT_COLORS[0], edit.icon ?? ''); setEdit(null); }} className="flex flex-col gap-4">
            <Field label="Name"><Input autoFocus value={edit?.name ?? ''} onChange={e => setEdit(x => ({ ...x, name: e.target.value }))} placeholder="Read 20 pages" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Emoji (optional)"><Input value={edit?.icon ?? ''} onChange={e => setEdit(x => ({ ...x, icon: e.target.value.slice(0, 4) }))} placeholder="📚" /></Field>
              <Field label="Colour"><div className="flex flex-wrap gap-1.5">{HABIT_COLORS.map(c => <button type="button" key={c} onClick={() => setEdit(x => ({ ...x, color: c }))} className={cn('size-7 rounded-full', edit?.color === c && 'ring-2 ring-text ring-offset-2 ring-offset-card')} style={{ background: c }} aria-label={`Colour ${c}`} />)}</div></Field>
            </div>
            <DialogFooter><Button type="submit">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
