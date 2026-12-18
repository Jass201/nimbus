import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Editor } from '@tiptap/react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow, subDays } from 'date-fns';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import { FileText, User, Star, Clock, Folder, Tag, Archive, Trash2, Plus, Search, Pin, PinOff, StarOff, FolderInput, Copy, ArchiveRestore, RotateCcw, MoreHorizontal, ArrowLeft, Check, AlertTriangle, Loader2, Download, Upload, X, Paperclip, Pencil, NotebookPen } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, EmptyState, Badge } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu';
import { useNotes } from '@/stores/notes';
import { cn, debounce, downloadFile, formatBytes, uid } from '@/lib/utils';
import { fmtDate } from '@/lib/date';
import { NoteEditor } from './Editor';
import type { Note, NoteAttachment } from '@/types';

type View = { kind: 'all' | 'mine' | 'favorites' | 'recent' | 'archived' | 'trash' } | { kind: 'folder'; id: string } | { kind: 'tag'; name: string };

export default function NotesPage() {
  const { notes, folders, tags, addNote, addFolder, renameFolder, deleteFolder, deleteTag, emptyTrash } = useNotes();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>({ kind: 'all' });
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [folderDialog, setFolderDialog] = useState<{ id?: string; name: string } | null>(null);
  const selectedId = params.get('note');
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim().toLowerCase()), 200); return () => clearTimeout(t); }, [q]);
  const select = useCallback((id: string | null) => setParams(id ? { note: id } : {}, { replace: true }), [setParams]);

  const live = notes.filter(n => !n.deletedAt);
  const inView = (n: Note) => {
    switch (view.kind) {
      case 'all': return !n.deletedAt && !n.archived;
      case 'mine': return !n.deletedAt && !n.archived && !n.folderId;
      case 'favorites': return !n.deletedAt && n.favorite;
      case 'recent': return !n.deletedAt && new Date(n.updatedAt) > subDays(new Date(), 7);
      case 'archived': return !n.deletedAt && n.archived;
      case 'trash': return !!n.deletedAt;
      case 'folder': return !n.deletedAt && !n.archived && n.folderId === view.id;
      case 'tag': return !n.deletedAt && n.tags.includes(view.name);
    }
  };
  const list = useMemo(() => notes.filter(inView).filter(n => !debounced || `${n.title} ${n.preview} ${n.tags.join(' ')}`.toLowerCase().includes(debounced))
    .sort((a, b) => (view.kind === 'trash' ? 0 : Number(b.pinned) - Number(a.pinned)) || b.updatedAt.localeCompare(a.updatedAt)), [notes, view, debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = notes.find(n => n.id === selectedId) ?? null;
  // auto-select first note on desktop
  useEffect(() => { if (!selectedId && list[0] && innerWidth >= 1024) select(list[0].id); }, [selectedId, list, select]);

  const create = () => {
    const n = addNote({ folderId: view.kind === 'folder' ? view.id : null, tags: view.kind === 'tag' ? [view.name] : [], favorite: view.kind === 'favorites' });
    if (view.kind === 'trash' || view.kind === 'archived') setView({ kind: 'all' });
    select(n.id);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.altKey && e.key.toLowerCase() === 'n') { e.preventDefault(); create(); } };
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
  });

  const count = (fn: (n: Note) => boolean) => notes.filter(fn).length;
  const nav: { v: View; label: string; icon: React.ComponentType<{ className?: string }>; n: number }[] = [
    { v: { kind: 'all' }, label: 'All notes', icon: FileText, n: count(n => !n.deletedAt && !n.archived) },
    { v: { kind: 'mine' }, label: 'My notes', icon: User, n: count(n => !n.deletedAt && !n.archived && !n.folderId) },
    { v: { kind: 'favorites' }, label: 'Favorites', icon: Star, n: count(n => !n.deletedAt && n.favorite) },
    { v: { kind: 'recent' }, label: 'Recent', icon: Clock, n: count(n => !n.deletedAt && new Date(n.updatedAt) > subDays(new Date(), 7)) },
  ];
  const same = (a: View, b: View) => a.kind === b.kind && (a.kind !== 'folder' || (b.kind === 'folder' && a.id === b.id)) && (a.kind !== 'tag' || (b.kind === 'tag' && a.name === b.name));
  const navBtn = (v: View, label: string, Icon: React.ComponentType<{ className?: string }>, n?: number, color?: string) => (
    <button onClick={() => { setView(v); select(null); }} className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted hover:bg-hover hover:text-text', same(view, v) && 'bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-text')}>
      {color ? <span className="size-2 rounded-full" style={{ background: color }} /> : <Icon className="size-4" />}<span className="flex-1 truncate text-left">{label}</span>{n ? <span className="text-xs tnum">{n}</span> : null}
    </button>
  );
  const title = view.kind === 'folder' ? folders.find(f => f.id === view.id)?.name : view.kind === 'tag' ? `#${view.name}` : { all: 'All notes', mine: 'My notes', favorites: 'Favorites', recent: 'Recent', archived: 'Archived', trash: 'Recently deleted' }[view.kind];

  return (
    <div className="grid h-[calc(100vh-11rem)] min-h-[560px] gap-4 lg:grid-cols-[210px_300px_minmax(0,1fr)]">
      {/* LEFT: navigation */}
      <aside className={cn('flex-col gap-1 overflow-y-auto', selected ? 'hidden lg:flex' : 'flex', 'max-lg:max-h-48')}>
        {nav.map(x => <div key={x.label}>{navBtn(x.v, x.label, x.icon, x.n)}</div>)}
        <div className="mb-1 mt-4 flex items-center justify-between px-2.5"><span className="text-xs font-medium text-muted">Folders</span><Button variant="subtle" size="icon-xs" aria-label="New folder" onClick={() => setFolderDialog({ name: '' })}><Plus /></Button></div>
        {folders.map(f => (
          <div key={f.id} className="group relative">
            {navBtn({ kind: 'folder', id: f.id }, f.name, Folder, count(n => !n.deletedAt && !n.archived && n.folderId === f.id))}
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button className="absolute right-1 top-1 rounded p-0.5 text-muted opacity-0 hover:text-text group-hover:opacity-100 focus:opacity-100" aria-label={`${f.name} options`}><MoreHorizontal className="size-3.5" /></button></DropdownMenuTrigger>
              <DropdownMenuContent><DropdownMenuItem onSelect={() => setFolderDialog({ id: f.id, name: f.name })}><Pencil /> Rename</DropdownMenuItem><DropdownMenuItem danger onSelect={() => { deleteFolder(f.id); if (view.kind === 'folder' && view.id === f.id) setView({ kind: 'all' }); }}><Trash2 /> Delete folder</DropdownMenuItem></DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
        {tags.length > 0 && <p className="mb-1 mt-4 px-2.5 text-xs font-medium text-muted">Tags</p>}
        {tags.map(t => (
          <div key={t.id} className="group relative">
            {navBtn({ kind: 'tag', name: t.name }, t.name, Tag, count(n => !n.deletedAt && n.tags.includes(t.name)), t.color)}
            <button onClick={() => deleteTag(t.id)} className="absolute right-1 top-1.5 rounded p-0.5 text-muted opacity-0 hover:text-danger group-hover:opacity-100" aria-label={`Delete tag ${t.name}`}><X className="size-3" /></button>
          </div>
        ))}
        <div className="mt-4 border-t border-border pt-2">
          {navBtn({ kind: 'archived' }, 'Archived', Archive, count(n => !n.deletedAt && n.archived))}
          {navBtn({ kind: 'trash' }, 'Recently deleted', Trash2, count(n => !!n.deletedAt))}
        </div>
      </aside>

      {/* MIDDLE: list */}
      <Card className={cn('min-h-0 flex-col', selected ? 'hidden lg:flex' : 'flex')}>
        <div className="flex flex-col gap-3 border-b border-border p-3">
          <div className="flex items-center justify-between"><h1 className="text-base font-semibold">{title}</h1>
            {view.kind === 'trash' ? <Button size="xs" variant="ghost" className="text-danger" disabled={!list.length} onClick={() => { emptyTrash(); toast('Trash emptied'); }}>Empty</Button> : <Button size="xs" onClick={create} title="New note (Alt+N)"><Plus /> New note</Button>}
          </div>
          <div className="relative"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search notes" className="h-8 pl-8 text-[13px]" aria-label="Search notes" /></div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {list.length === 0 ? <EmptyState icon={view.kind === 'trash' ? Trash2 : NotebookPen} title={debounced ? 'No matching notes' : view.kind === 'trash' ? 'Trash is empty' : 'No notes here'} action={view.kind !== 'trash' && !debounced ? <Button size="sm" variant="secondary" onClick={create}><Plus /> New note</Button> : undefined} /> :
            <AnimatePresence initial={false}>{list.map(n => (
              <motion.div key={n.id} layout="position" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, x: -12, transition: { duration: 0.16 } }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
                <NoteCard note={n} active={n.id === selectedId} onSelect={() => select(n.id)} onRemoved={() => n.id === selectedId && select(null)} />
              </motion.div>
            ))}</AnimatePresence>}
        </div>
      </Card>

      {/* RIGHT: editor */}
      <Card className={cn('min-h-0 flex-col overflow-hidden', selected ? 'flex' : 'hidden lg:flex')}>
        {selected ? <motion.div key={selected.id} className="flex h-full min-h-0 flex-col" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}><NoteView note={selected} onBack={() => select(null)} /></motion.div> : <EmptyState icon={FileText} title="Select a note" description="Or create a new one to start writing." action={<Button size="sm" onClick={create}><Plus /> New note</Button>} className="my-auto" />}
      </Card>

      <Dialog open={!!folderDialog} onOpenChange={o => !o && setFolderDialog(null)}>
        <DialogContent title={folderDialog?.id ? 'Rename folder' : 'New folder'}>
          <form onSubmit={e => { e.preventDefault(); const name = folderDialog?.name.trim(); if (!name) return; if (folderDialog?.id) renameFolder(folderDialog.id, name); else { const f = addFolder(name); setView({ kind: 'folder', id: f.id }); } setFolderDialog(null); }}>
            <Input autoFocus value={folderDialog?.name ?? ''} onChange={e => setFolderDialog(d => d && { ...d, name: e.target.value })} placeholder="Folder name" aria-label="Folder name" />
            <DialogFooter><Button type="submit">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {live.length === 0 && null}
    </div>
  );
}

function NoteCard({ note, active, onSelect, onRemoved }: { note: Note; active: boolean; onSelect: () => void; onRemoved: () => void }) {
  const { updateNote, trashNote, restoreNote, deleteForever, addNote, folders, tags } = useNotes();
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button onClick={onSelect} className={cn('mb-1 w-full rounded-lg border p-3 text-left transition-colors duration-200', active ? 'border-primary/50 bg-[color-mix(in_srgb,var(--primary)_8%,var(--card))]' : 'border-transparent hover:bg-hover')}>
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{note.title || 'Untitled'}</p>
            {note.pinned && <Pin className="size-3 shrink-0 text-primary" aria-label="Pinned" />}
            {note.favorite && <Star className="size-3 shrink-0 fill-warning text-warning" aria-label="Favourite" />}
            <span className="shrink-0 text-[11px] text-muted">{fmtDate(note.updatedAt, { relative: true })}</span>
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-muted">{note.preview || 'No content'}</p>
          {note.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{note.tags.slice(0, 3).map(t => <Badge key={t} color={tags.find(x => x.name === t)?.color}>{t}</Badge>)}</div>}
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        {note.deletedAt ? <>
          <ContextMenuItem onSelect={() => restoreNote(note.id)}><RotateCcw /> Restore</ContextMenuItem>
          <ContextMenuItem danger onSelect={() => { deleteForever(note.id); onRemoved(); }}><Trash2 /> Delete forever</ContextMenuItem>
        </> : <>
          <ContextMenuItem onSelect={() => updateNote(note.id, { pinned: !note.pinned })}>{note.pinned ? <><PinOff /> Unpin</> : <><Pin /> Pin to top</>}</ContextMenuItem>
          <ContextMenuItem onSelect={() => updateNote(note.id, { favorite: !note.favorite })}>{note.favorite ? <><StarOff /> Remove favourite</> : <><Star /> Favourite</>}</ContextMenuItem>
          <ContextMenuSub>
            <ContextMenuSubTrigger><FolderInput /> Move to</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onSelect={() => updateNote(note.id, { folderId: null })}>No folder {note.folderId === null && <Check className="ml-auto" />}</ContextMenuItem>
              {folders.map(f => <ContextMenuItem key={f.id} onSelect={() => updateNote(note.id, { folderId: f.id })}>{f.name}{note.folderId === f.id && <Check className="ml-auto" />}</ContextMenuItem>)}
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuItem onSelect={() => addNote({ ...note, title: `${note.title || 'Untitled'} (copy)`, pinned: false, attachments: [] })}><Copy /> Duplicate</ContextMenuItem>
          <ContextMenuItem onSelect={() => updateNote(note.id, { archived: !note.archived })}>{note.archived ? <><ArchiveRestore /> Unarchive</> : <><Archive /> Archive</>}</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem danger onSelect={() => { trashNote(note.id); onRemoved(); toast('Moved to Recently deleted', { action: { label: 'Undo', onClick: () => restoreNote(note.id) } }); }}><Trash2 /> Delete</ContextMenuItem>
        </>}
      </ContextMenuContent>
    </ContextMenu>
  );
}

type SaveState = 'saved' | 'saving' | 'error';

function NoteView({ note, onBack }: { note: Note; onBack: () => void }) {
  const { updateNote, trashNote, restoreNote, addTag, tags, folders } = useNotes();
  const [status, setStatus] = useState<SaveState>('saved');
  const [title, setTitle] = useState(note.title);
  const [tagInput, setTagInput] = useState('');
  const editorRef = useRef<Editor | null>(null);
  const mdRef = useRef<HTMLInputElement>(null);
  const readOnly = !!note.deletedAt;

  // Debounced autosave with explicit saving / saved / error states
  const save = useMemo(() => debounce((patch: Partial<Note>) => {
    try { updateNote(note.id, patch); setStatus('saved'); }
    catch (e) { console.error(e); setStatus('error'); toast.error('Could not save. Browser storage may be full.'); }
  }, 700), [note.id, updateNote]);
  useEffect(() => () => save.cancel(), [save]);
  // flush on unmount / tab hide so nothing is lost
  const pending = useRef<Partial<Note> | null>(null);
  const queue = (patch: Partial<Note>) => { pending.current = { ...pending.current, ...patch }; setStatus('saving'); save(pending.current); };
  useEffect(() => {
    const flush = () => { if (pending.current) { save.cancel(); updateNote(note.id, pending.current); pending.current = null; setStatus('saved'); } };
    addEventListener('beforeunload', flush); document.addEventListener('visibilitychange', flush);
    return () => { flush(); removeEventListener('beforeunload', flush); document.removeEventListener('visibilitychange', flush); };
  }, [note.id, save, updateNote]);

  const onAttach = async (files: (File & { forceAttach?: boolean })[]) => {
    const atts: NoteAttachment[] = [];
    for (const f of files) {
      if (f.size > 25 * 1024 * 1024) { toast.error(`${f.name} is larger than 25 MB`); continue; }
      if (f.type.startsWith('image/') && !f.forceAttach && f.size < 3 * 1024 * 1024) {
        const url = await new Promise<string>(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f); });
        editorRef.current?.chain().focus().setImage({ src: url, alt: f.name }).run();
        continue;
      }
      const id = uid();
      try { await idbSet(`attachment:${id}`, f); atts.push({ id, name: f.name, size: f.size, type: f.type }); }
      catch { toast.error(`Could not store ${f.name}`); }
    }
    if (atts.length) { updateNote(note.id, { attachments: [...note.attachments, ...atts] }); toast.success(`${atts.length} file${atts.length > 1 ? 's' : ''} attached`); }
  };
  const openAttachment = async (a: NoteAttachment) => { const blob = await idbGet<Blob>(`attachment:${a.id}`); if (!blob) return toast.error('File not found on this device'); downloadFile(a.name, blob); };
  const removeAttachment = async (a: NoteAttachment) => { await idbDel(`attachment:${a.id}`); updateNote(note.id, { attachments: note.attachments.filter(x => x.id !== a.id) }); };

  const addTagToNote = (raw: string) => { const name = raw.trim().replace(/^#/, ''); if (!name || note.tags.includes(name)) return; addTag(name); updateNote(note.id, { tags: [...note.tags, name] }); };
  const exportMd = () => { const ed = editorRef.current as (Editor & { getMarkdown?: () => string }) | null; const md = ed?.getMarkdown?.() ?? ed?.getText() ?? ''; downloadFile(`${(note.title || 'note').replace(/[^\w\- ]+/g, '')}.md`, `# ${note.title}\n\n${md}`, 'text/markdown'); };
  const importMd = async (f: File) => { const text = await f.text(); editorRef.current?.commands.setContent(text, { contentType: 'markdown', emitUpdate: true } as never); if (!title) { const t = f.name.replace(/\.md$/i, ''); setTitle(t); queue({ title: t }); } };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <Button variant="subtle" size="icon-xs" className="lg:hidden" onClick={onBack} aria-label="Back to notes"><ArrowLeft /></Button>
        <span className="flex items-center gap-1.5 text-xs text-muted" role="status" aria-live="polite">
          {status === 'saving' && <><Loader2 className="size-3.5 animate-spin" /> Saving…</>}
          {status === 'saved' && <><Check className="size-3.5 text-success" /> Saved</>}
          {status === 'error' && <><AlertTriangle className="size-3.5 text-danger" /> Not saved</>}
        </span>
        <span className="ml-auto" />
        {readOnly ? <Button size="xs" variant="secondary" onClick={() => restoreNote(note.id)}><RotateCcw /> Restore</Button> : <>
          <Button variant="subtle" size="icon-xs" aria-label={note.pinned ? 'Unpin' : 'Pin'} aria-pressed={note.pinned} onClick={() => updateNote(note.id, { pinned: !note.pinned })}><Pin className={cn(note.pinned && 'text-primary')} /></Button>
          <Button variant="subtle" size="icon-xs" aria-label={note.favorite ? 'Remove favourite' : 'Favourite'} aria-pressed={note.favorite} onClick={() => updateNote(note.id, { favorite: !note.favorite })}><Star className={cn(note.favorite && 'fill-warning text-warning')} /></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="subtle" size="icon-xs" aria-label="Note options"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={exportMd}><Download /> Export as Markdown</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => mdRef.current?.click()}><Upload /> Import Markdown</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => updateNote(note.id, { archived: !note.archived })}>{note.archived ? <><ArchiveRestore /> Unarchive</> : <><Archive /> Archive</>}</DropdownMenuItem>
              <DropdownMenuItem danger onSelect={() => { trashNote(note.id); onBack(); toast('Moved to Recently deleted', { action: { label: 'Undo', onClick: () => restoreNote(note.id) } }); }}><Trash2 /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <input ref={mdRef} type="file" accept=".md,.markdown,text/markdown,text/plain" hidden onChange={e => { const f = e.target.files?.[0]; if (f) importMd(f); e.target.value = ''; }} />
        </>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 md:px-10">
        <input value={title} readOnly={readOnly} onChange={e => { setTitle(e.target.value); queue({ title: e.target.value }); }} placeholder="Untitled" className="w-full bg-transparent text-[1.7rem] font-bold tracking-tight outline-none placeholder:text-muted/60" aria-label="Note title" />
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          {note.tags.map(t => <Badge key={t} color={tags.find(x => x.name === t)?.color} className="gap-1">{t}{!readOnly && <button onClick={() => updateNote(note.id, { tags: note.tags.filter(x => x !== t) })} aria-label={`Remove tag ${t}`}><X className="size-3" /></button>}</Badge>)}
          {!readOnly && <form onSubmit={e => { e.preventDefault(); addTagToNote(tagInput); setTagInput(''); }} className="flex items-center gap-1"><Tag className="size-3.5" /><input list="note-tags" value={tagInput} onChange={e => setTagInput(e.target.value)} placeholder="Add tag" className="w-20 bg-transparent outline-none placeholder:text-muted" aria-label="Add tag" /></form>}
          <datalist id="note-tags">{tags.map(t => <option key={t.id} value={t.name} />)}</datalist>
          <span className="ml-auto flex flex-wrap gap-x-3">
            {note.folderId && <span className="flex items-center gap-1"><Folder className="size-3" />{folders.find(f => f.id === note.folderId)?.name}</span>}
            <span title={new Date(note.createdAt).toLocaleString()}>Created {fmtDate(note.createdAt)}</span>
            <span title={new Date(note.updatedAt).toLocaleString()}>Edited {formatDistanceToNow(new Date(note.updatedAt), { addSuffix: true })}</span>
          </span>
        </div>
        <div className={cn(readOnly && 'pointer-events-none opacity-70')}>
          <NoteEditor content={note.content} editorRef={editorRef} onAttach={onAttach} onChange={(html, text) => queue({ content: html, preview: text.slice(0, 160) })} />
        </div>
        {note.attachments.length > 0 && (
          <div className="mt-6 border-t border-border pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted"><Paperclip className="size-3.5" /> Attachments · stored on this device</p>
            <div className="flex flex-wrap gap-2">
              {note.attachments.map(a => (
                <div key={a.id} className="group flex items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-xs">
                  <button onClick={() => openAttachment(a)} className="flex items-center gap-2 hover:text-primary"><FileText className="size-4 text-muted" /><span className="max-w-40 truncate">{a.name}</span><span className="text-muted">{formatBytes(a.size)}</span></button>
                  {!readOnly && <button onClick={() => removeAttachment(a)} className="text-muted hover:text-danger" aria-label={`Remove ${a.name}`}><X className="size-3.5" /></button>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
