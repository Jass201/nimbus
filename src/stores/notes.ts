import { createPersisted } from './persist';
import { tomb } from './tombstones';
import { uid, nowIso } from '@/lib/utils';
import type { Note, NoteFolder, NoteTag } from '@/types';

const WELCOME = `<p>This is your notes app. Everything you type is saved automatically.</p><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Create your first note</p></li><li data-type="taskItem" data-checked="false"><p>Try <strong>Markdown shortcuts</strong>: type <code>#</code> for a heading, <code>-</code> for a list or <code>[]</code> for a checklist</p></li><li data-type="taskItem" data-checked="false"><p>Right-click a note to pin, favourite or move it</p></li></ul>`;

interface S {
  notes: Note[];
  folders: NoteFolder[];
  tags: NoteTag[];
  addNote: (patch?: Partial<Note>) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  trashNote: (id: string) => void;
  restoreNote: (id: string) => void;
  deleteForever: (id: string) => void;
  emptyTrash: () => void;
  addFolder: (name: string) => NoteFolder;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;
  addTag: (name: string, color?: string) => NoteTag;
  deleteTag: (id: string) => void;
}

export const TAG_COLORS = ['#9585F5', '#729CF5', '#75C99A', '#E8B66D', '#E87979', '#E079C4', '#5EC4D6'];

export const useNotes = createPersisted<S>('notes', (set, get) => ({
  notes: [{ id: uid(), title: 'Welcome to DAYSPACE', content: WELCOME, preview: 'This is your notes app. Everything you type is saved automatically.', folderId: null, tags: [], favorite: false, pinned: true, archived: false, deletedAt: null, attachments: [], createdAt: nowIso(), updatedAt: nowIso() }],
  folders: ['Work', 'Personal', 'Ideas'].map(name => ({ id: name.toLowerCase(), name, createdAt: nowIso(), updatedAt: nowIso() })),
  tags: [],
  addNote: patch => {
    const n: Note = { title: '', content: '', preview: '', folderId: null, tags: [], favorite: false, pinned: false, archived: false, deletedAt: null, attachments: [], ...patch, id: uid(), createdAt: nowIso(), updatedAt: nowIso() };
    set(s => ({ notes: [n, ...s.notes] }));
    return n;
  },
  updateNote: (id, patch) => set(s => ({ notes: s.notes.map(n => (n.id === id ? { ...n, ...patch, updatedAt: nowIso() } : n)) })),
  trashNote: id => get().updateNote(id, { deletedAt: nowIso(), pinned: false }),
  restoreNote: id => get().updateNote(id, { deletedAt: null }),
  deleteForever: id => { tomb('notes', id); set(s => ({ notes: s.notes.filter(n => n.id !== id) })); },
  emptyTrash: () => { get().notes.filter(n => n.deletedAt).forEach(n => tomb('notes', n.id)); set(s => ({ notes: s.notes.filter(n => !n.deletedAt) })); },
  addFolder: name => { const f = { id: uid(), name, createdAt: nowIso(), updatedAt: nowIso() }; set(s => ({ folders: [...s.folders, f] })); return f; },
  renameFolder: (id, name) => set(s => ({ folders: s.folders.map(f => (f.id === id ? { ...f, name, updatedAt: nowIso() } : f)) })),
  deleteFolder: id => { tomb('note_folders', id); set(s => ({ folders: s.folders.filter(f => f.id !== id), notes: s.notes.map(n => (n.folderId === id ? { ...n, folderId: null } : n)) })); },
  addTag: (name, color) => {
    const existing = get().tags.find(t => t.name.toLowerCase() === name.toLowerCase()); if (existing) return existing;
    const t = { id: uid(), name, color: color ?? TAG_COLORS[get().tags.length % TAG_COLORS.length] };
    set(s => ({ tags: [...s.tags, t] })); return t;
  },
  deleteTag: id => { tomb('note_tags', id); const tag = get().tags.find(t => t.id === id); set(s => ({ tags: s.tags.filter(t => t.id !== id), notes: s.notes.map(n => ({ ...n, tags: n.tags.filter(x => x !== tag?.name) })) })); },
}));
