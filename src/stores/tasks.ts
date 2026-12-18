import { addDays, addMonths, addWeeks, addYears, format } from 'date-fns';
import { createPersisted } from './persist';
import { tomb } from './tombstones';
import { uid, nowIso } from '@/lib/utils';
import { parseYmd } from '@/lib/date';
import type { Task, TaskList } from '@/types';

export type TaskInput = Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>> & { title: string };
interface S {
  tasks: Task[];
  lists: TaskList[];
  addTask: (t: TaskInput) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
  reorder: (orderedIds: string[]) => void;
  addList: (name: string, color: string) => TaskList;
  updateList: (id: string, patch: Partial<TaskList>) => void;
  deleteList: (id: string) => void;
}

const nextDue = (t: Task) => {
  if (!t.dueDate || t.recurrence === 'none') return null;
  const d = parseYmd(t.dueDate);
  const n = t.recurrence === 'daily' ? addDays(d, 1) : t.recurrence === 'weekly' ? addWeeks(d, 1) : t.recurrence === 'monthly' ? addMonths(d, 1) : addYears(d, 1);
  return format(n, 'yyyy-MM-dd');
};

export const useTasks = createPersisted<S>('tasks', (set, get) => ({
  tasks: [],
  lists: [
    { id: 'work', name: 'Work', color: '#729CF5', createdAt: nowIso(), updatedAt: nowIso() },
    { id: 'personal', name: 'Personal', color: '#E079C4', createdAt: nowIso(), updatedAt: nowIso() },
  ],
  addTask: input => {
    const t: Task = {
      description: '', priority: 'none', dueDate: null, dueTime: null, listId: null, category: '', tags: [], status: 'todo',
      subtasks: [], recurrence: 'none', reminderMinutes: null, completedAt: null,
      order: Math.min(0, ...get().tasks.map(x => x.order)) - 1,
      ...input, id: uid(), createdAt: nowIso(), updatedAt: nowIso(),
    };
    set(s => ({ tasks: [t, ...s.tasks] }));
    return t;
  },
  updateTask: (id, patch) => set(s => ({ tasks: s.tasks.map(t => (t.id === id ? { ...t, ...patch, updatedAt: nowIso() } : t)) })),
  deleteTask: id => { tomb('tasks', id); set(s => ({ tasks: s.tasks.filter(t => t.id !== id) })); },
  toggleTask: id => {
    const t = get().tasks.find(x => x.id === id); if (!t) return;
    const done = t.status !== 'done';
    // completing a recurring task schedules the next occurrence
    if (done && t.recurrence !== 'none' && t.dueDate) {
      get().addTask({ ...t, title: t.title, status: 'todo', completedAt: null, dueDate: nextDue(t), subtasks: t.subtasks.map(s => ({ ...s, done: false, id: uid() })) });
    }
    get().updateTask(id, { status: done ? 'done' : 'todo', completedAt: done ? nowIso() : null });
  },
  reorder: ids => set(s => ({ tasks: s.tasks.map(t => (ids.includes(t.id) ? { ...t, order: ids.indexOf(t.id) } : t)) })),
  addList: (name, color) => { const l = { id: uid(), name, color, createdAt: nowIso(), updatedAt: nowIso() }; set(s => ({ lists: [...s.lists, l] })); return l; },
  updateList: (id, patch) => set(s => ({ lists: s.lists.map(l => (l.id === id ? { ...l, ...patch, updatedAt: nowIso() } : l)) })),
  deleteList: id => { tomb('task_lists', id); set(s => ({ lists: s.lists.filter(l => l.id !== id), tasks: s.tasks.map(t => (t.listId === id ? { ...t, listId: null } : t)) })); },
}));
