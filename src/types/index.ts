// Shared domain types. Every persisted record has an id and timestamps so it can sync to Supabase.

export interface Timestamps { createdAt: string; updatedAt: string; }

/* ---------- Calendar ---------- */
export type Freq = 'daily' | 'weekly' | 'monthly' | 'yearly';
export interface Recurrence {
  freq: Freq;
  interval: number;
  /** 0 = Monday … 6 = Sunday (rrule convention) */
  byWeekday?: number[];
  until?: string | null; // yyyy-MM-dd
  count?: number | null;
}
export interface CalendarEvent extends Timestamps {
  id: string;
  title: string;
  start: string; // ISO
  end: string;   // ISO
  allDay: boolean;
  categoryId: string | null;
  color?: string | null;
  description: string;
  location: string;
  recurrence: Recurrence | null;
  exdates: string[]; // ISO starts of skipped occurrences
  reminderMinutes: number | null;
  taskId?: string | null;
}
export interface EventCategory { id: string; name: string; color: string; }

/* ---------- Tasks ---------- */
export type Priority = 'none' | 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export interface Subtask { id: string; title: string; done: boolean; }
export interface Task extends Timestamps {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null; // yyyy-MM-dd
  dueTime: string | null; // HH:mm
  listId: string | null;  // null = Inbox
  category: string;
  tags: string[];
  status: TaskStatus;
  subtasks: Subtask[];
  recurrence: 'none' | Freq;
  reminderMinutes: number | null;
  order: number;
  completedAt: string | null;
}
export interface TaskList extends Timestamps { id: string; name: string; color: string; }

/* ---------- Notes ---------- */
export interface NoteAttachment { id: string; name: string; size: number; type: string; }
export interface Note extends Timestamps {
  id: string;
  title: string;
  content: string; // HTML from TipTap
  preview: string;
  folderId: string | null;
  tags: string[];
  favorite: boolean;
  pinned: boolean;
  archived: boolean;
  deletedAt: string | null;
  attachments: NoteAttachment[];
}
export interface NoteFolder extends Timestamps { id: string; name: string; }
export interface NoteTag { id: string; name: string; color: string; }

/* ---------- Dashboard ---------- */
export type WidgetType =
  | 'greeting' | 'calendar' | 'tasks' | 'music' | 'quicknote' | 'weather' | 'focus'
  | 'bookmarks' | 'habits' | 'upcoming' | 'worldclock' | 'finance' | 'stats' | 'alarms' | 'clipboard'
  | 'clock' | 'countdown' | 'photo' | 'quote' | 'progress' | 'lyrics'
  | 'pulse-tasks' | 'pulse-agenda' | 'pulse-habits' | 'pulse-week' | 'pulse-gauge' | 'pulse-activity' | 'pulse-map';
export interface WidgetInstance {
  id: string;
  type: WidgetType;
  w: number; // columns of 12
  h: number; // rows of ROW_HEIGHT
  minimized: boolean;
  settings: Record<string, unknown>;
}
export type DashboardKind = 'pulse' | 'personal' | 'work' | 'entertainment' | 'custom';
export type WidgetStyle = 'default' | 'tinted' | 'bold' | 'bar' | 'transparent';
export interface DashboardLook {
  accent?: string | null;
  theme?: string | null;
  footer?: boolean;
  background?: 'app' | 'plain' | 'gradient' | 'aurora' | 'dots' | 'grid';
  widgetStyle?: WidgetStyle;
  titles?: 'large' | 'normal' | 'small' | 'hidden';
  icons?: boolean;
  spacing?: 'tight' | 'normal' | 'roomy';
  rowHeight?: 'short' | 'normal' | 'tall';
}
export interface Dashboard extends Timestamps { id: string; name: string; kind: DashboardKind; widgets: WidgetInstance[]; look?: DashboardLook; }

/* ---------- Utilities ---------- */
export interface Bookmark extends Timestamps { id: string; title: string; url: string; category: string; favorite: boolean; icon: string; }
export interface Habit extends Timestamps { id: string; name: string; color: string; icon: string; archived: boolean; }
export interface HabitEntry { id: string; habitId: string; date: string; } // yyyy-MM-dd
export interface Transaction extends Timestamps { id: string; type: 'income' | 'expense'; amount: number; category: string; note: string; date: string; }
export interface Budget { category: string; limit: number; }
export interface Snippet extends Timestamps { id: string; title: string; content: string; category: string; }
export interface Alarm extends Timestamps { id: string; time: string; label: string; enabled: boolean; days: number[]; lastFired: string | null; }
export interface PomodoroSession { id: string; kind: 'focus' | 'short' | 'long'; minutes: number; completedAt: string; label: string; }

/* ---------- Notifications ---------- */
export type NotificationKind = 'event' | 'task' | 'overdue' | 'habit' | 'timer' | 'alarm' | 'system';
export interface AppNotification { id: string; kind: NotificationKind; title: string; body: string; createdAt: string; read: boolean; link?: string; }
