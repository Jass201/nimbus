import { Activity, Globe2, Gauge as GaugeIcon, TrendingUp, ListOrdered, CheckCheck, Clock3, Hourglass, ImageIcon, Quote, Gauge, Mic2, Hand, CalendarDays, CheckSquare, Music2, StickyNote, CloudSun, Target, Bookmark, Flame, CalendarClock, Globe, Wallet, BarChart3, AlarmClock, ClipboardList, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import type { WidgetType } from '@/types';
import type { SettingField, WidgetProps } from './types';
import { GreetingWidget, WeatherWidget, FocusWidget, WorldClockWidget, StatsWidget } from './basic';
import { CalendarWidget, UpcomingWidget, TasksWidget, QuickNoteWidget } from './productivity';
import { MusicWidget, BookmarksWidget, HabitsWidget, FinanceWidget, AlarmsWidget, ClipboardWidget } from './misc';
import { ClockWidget, CountdownWidget, PhotoWidget, QuoteWidget, ProgressWidget, LyricsWidget } from './visual';
import { PulseTasksWidget, PulseAgendaWidget, PulseHabitsWidget, PulseWeekWidget, PulseGaugeWidget, PulseActivityWidget, PulseMapWidget } from './pulse';

export interface WidgetDef {
  type: WidgetType;
  title: string;
  description: string;
  icon: LucideIcon;
  component: ComponentType<WidgetProps<never>>;
  size: { w: number; h: number };
  min: { w: number; h: number };
  max: { w: number; h: number };
  link?: string;
  settings?: SettingField[];
  chromeless?: boolean; // no header (e.g. greeting)
  defaults?: Record<string, unknown>; // settings applied when added
}

export const WIDGETS: Record<WidgetType, WidgetDef> = {
  greeting: { type: 'greeting', title: 'Greeting & clock', description: 'Personal greeting, date and digital clock', icon: Hand, component: GreetingWidget as never, size: { w: 12, h: 2 }, min: { w: 4, h: 2 }, max: { w: 12, h: 3 }, chromeless: true,
    settings: [
      { key: 'style', label: 'Style', type: 'select', options: [{ value: 'plain', label: 'Plain' }, { value: 'accent', label: 'Accent gradient' }, { value: 'aurora', label: 'Aurora (moving)' }, { value: 'album', label: 'Album colours' }, { value: 'image', label: 'Image' }] },
      { key: 'image', label: 'Banner image', type: 'image', hint: 'Stored on this device only.', showIf: { key: 'style', value: 'image' } },
      { key: 'message', label: 'Subtitle', type: 'text', placeholder: 'Here’s your day at a glance.' },
      { key: 'showSeconds', label: 'Show seconds', type: 'boolean' },
      { key: 'showWeather', label: 'Show weather', type: 'boolean' },
      { key: 'showEmoji', label: 'Show wave emoji', type: 'boolean' },
    ] },
  upcoming: { type: 'upcoming', title: "Today's schedule", description: 'Upcoming events from your calendar', icon: CalendarClock, component: UpcomingWidget as never, size: { w: 4, h: 4 }, min: { w: 3, h: 3 }, max: { w: 12, h: 8 }, link: '/calendar',
    settings: [{ key: 'days', label: 'Show', type: 'select', options: [{ value: '1', label: 'Today' }, { value: '3', label: 'Next 3 days' }, { value: '7', label: 'Next 7 days' }] }] },
  tasks: { type: 'tasks', title: 'Tasks', description: 'Check off and add tasks', icon: CheckSquare, component: TasksWidget as never, size: { w: 4, h: 4 }, min: { w: 3, h: 3 }, max: { w: 12, h: 8 }, link: '/tasks/today',
    settings: [{ key: 'scope', label: 'Tasks', type: 'select', options: [{ value: 'today', label: 'Due today & overdue' }, { value: 'inbox', label: 'Inbox' }, { value: 'all', label: 'All tasks' }] }, { key: 'hideDone', label: 'Hide older completed tasks', type: 'boolean' }] },
  quicknote: { type: 'quicknote', title: 'Quick note', description: 'Jot something down, saved to Notes', icon: StickyNote, component: QuickNoteWidget as never, size: { w: 4, h: 4 }, min: { w: 3, h: 3 }, max: { w: 12, h: 8 }, link: '/notes' },
  calendar: { type: 'calendar', title: 'Calendar', description: 'Month overview with busy days', icon: CalendarDays, component: CalendarWidget as never, size: { w: 4, h: 4 }, min: { w: 3, h: 4 }, max: { w: 6, h: 6 }, link: '/calendar' },
  music: { type: 'music', title: 'Music', description: 'Spotify now playing and controls', icon: Music2, component: MusicWidget as never, size: { w: 5, h: 3 }, min: { w: 3, h: 3 }, max: { w: 12, h: 5 }, link: '/music' },
  weather: { type: 'weather', title: 'Weather', description: 'Current conditions and forecast', icon: CloudSun, component: WeatherWidget as never, size: { w: 2, h: 3 }, min: { w: 2, h: 3 }, max: { w: 6, h: 5 }, link: '/apps/weather' },
  focus: { type: 'focus', title: 'Focus', description: 'Pomodoro focus timer', icon: Target, component: FocusWidget as never, size: { w: 2, h: 3 }, min: { w: 2, h: 3 }, max: { w: 4, h: 5 }, link: '/apps/pomodoro' },
  bookmarks: { type: 'bookmarks', title: 'Bookmarks', description: 'Your favourite websites', icon: Bookmark, component: BookmarksWidget as never, size: { w: 3, h: 3 }, min: { w: 2, h: 2 }, max: { w: 12, h: 6 }, link: '/apps/bookmarks',
    settings: [{ key: 'category', label: 'Category (empty = favourites)', type: 'text', placeholder: 'e.g. Work' }] },
  habits: { type: 'habits', title: 'Habits', description: 'Track habits over the last week', icon: Flame, component: HabitsWidget as never, size: { w: 4, h: 3 }, min: { w: 3, h: 3 }, max: { w: 8, h: 8 }, link: '/apps/habits' },
  worldclock: { type: 'worldclock', title: 'World clock', description: 'Time in other time zones', icon: Globe, component: WorldClockWidget as never, size: { w: 3, h: 3 }, min: { w: 2, h: 2 }, max: { w: 6, h: 8 }, link: '/apps/clock' },
  finance: { type: 'finance', title: 'Finance', description: 'Spending and income this month', icon: Wallet, component: FinanceWidget as never, size: { w: 3, h: 3 }, min: { w: 3, h: 2 }, max: { w: 6, h: 5 }, link: '/apps/finance' },
  stats: { type: 'stats', title: 'Statistics', description: 'Tasks, focus time and streaks', icon: BarChart3, component: StatsWidget as never, size: { w: 4, h: 3 }, min: { w: 3, h: 3 }, max: { w: 6, h: 5 } },
  alarms: { type: 'alarms', title: 'Alarms', description: 'Your alarms at a glance', icon: AlarmClock, component: AlarmsWidget as never, size: { w: 3, h: 3 }, min: { w: 2, h: 2 }, max: { w: 6, h: 6 }, link: '/apps/alarms' },
  clock: { type: 'clock', title: 'Clock', description: 'A big clock: digital, analog or in words', icon: Clock3, component: ClockWidget as never, size: { w: 3, h: 3 }, min: { w: 2, h: 2 }, max: { w: 12, h: 6 },
    settings: [{ key: 'style', label: 'Style', type: 'select', options: [{ value: 'digital', label: 'Digital' }, { value: 'analog', label: 'Analog' }, { value: 'words', label: 'In words' }] }, { key: 'seconds', label: 'Show seconds', type: 'boolean' }, { key: 'date', label: 'Show date', type: 'boolean' }] },
  countdown: { type: 'countdown', title: 'Countdown', description: 'Days until something you’re looking forward to', icon: Hourglass, component: CountdownWidget as never, size: { w: 3, h: 2 }, min: { w: 2, h: 2 }, max: { w: 8, h: 4 },
    settings: [{ key: 'title', label: 'What are you counting down to?', type: 'text', placeholder: 'Holiday' }, { key: 'target', label: 'Date and time', type: 'datetime' }] },
  photo: { type: 'photo', title: 'Photo', description: 'A picture of your choice', icon: ImageIcon, component: PhotoWidget as never, size: { w: 3, h: 3 }, min: { w: 2, h: 2 }, max: { w: 12, h: 8 }, defaults: { _header: 'hide' },
    settings: [{ key: 'image', label: 'Photo', type: 'image', hint: 'Stored on this device only.' }, { key: 'caption', label: 'Caption', type: 'text', placeholder: 'Optional' }, { key: 'fit', label: 'Fit', type: 'select', options: [{ value: 'cover', label: 'Fill' }, { value: 'contain', label: 'Show whole photo' }] }] },
  quote: { type: 'quote', title: 'Daily quote', description: 'A new quote every day, or your own', icon: Quote, component: QuoteWidget as never, size: { w: 4, h: 2 }, min: { w: 3, h: 2 }, max: { w: 12, h: 4 },
    settings: [{ key: 'source', label: 'Quotes', type: 'select', options: [{ value: 'built-in', label: 'Built-in' }, { value: 'mine', label: 'Only mine' }, { value: 'both', label: 'Both' }] }, { key: 'custom', label: 'Your quotes', type: 'textarea', placeholder: 'One per line. Add an author after " — ".', hint: 'One per line, optionally followed by " — Author".' }] },
  progress: { type: 'progress', title: 'Time progress', description: 'How far through the day, week, month and year', icon: Gauge, component: ProgressWidget as never, size: { w: 3, h: 3 }, min: { w: 2, h: 3 }, max: { w: 6, h: 5 },
    settings: [{ key: 'show', label: 'Show', type: 'select', options: [{ value: 'all', label: 'Day, week, month, year' }, { value: 'short', label: 'Day, month, year' }] }] },
  lyrics: { type: 'lyrics', title: 'Lyrics', description: 'Live lyrics of the song that’s playing', icon: Mic2, component: LyricsWidget as never, size: { w: 4, h: 3 }, min: { w: 3, h: 2 }, max: { w: 12, h: 6 }, link: '/music' },
  'pulse-tasks': { type: 'pulse-tasks', title: 'Tasks done', description: 'Big numbers: this week, today and yesterday', icon: CheckCheck, component: PulseTasksWidget as never, size: { w: 3, h: 7 }, min: { w: 2, h: 4 }, max: { w: 6, h: 10 }, link: '/tasks' },
  'pulse-agenda': { type: 'pulse-agenda', title: 'Coming up', description: 'Events and due tasks in a clean list', icon: ListOrdered, component: PulseAgendaWidget as never, size: { w: 3, h: 7 }, min: { w: 3, h: 3 }, max: { w: 8, h: 10 }, link: '/calendar',
    settings: [{ key: 'days', label: 'Look ahead', type: 'select', options: [{ value: '7', label: '7 days' }, { value: '14', label: '14 days' }, { value: '30', label: '30 days' }] }] },
  'pulse-habits': { type: 'pulse-habits', title: 'Habits', description: 'Done today and this week, with change', icon: TrendingUp, component: PulseHabitsWidget as never, size: { w: 3, h: 3 }, min: { w: 3, h: 2 }, max: { w: 8, h: 5 }, link: '/apps/habits' },
  'pulse-week': { type: 'pulse-week', title: 'Past 7 days', description: 'Tasks done and focus time vs the week before', icon: TrendingUp, component: PulseWeekWidget as never, size: { w: 3, h: 3 }, min: { w: 3, h: 2 }, max: { w: 8, h: 5 } },
  'pulse-gauge': { type: 'pulse-gauge', title: 'Weekly score', description: 'A gauge for completion, habits, focus or the day', icon: GaugeIcon, component: PulseGaugeWidget as never, size: { w: 3, h: 3 }, min: { w: 2, h: 3 }, max: { w: 6, h: 6 },
    settings: [{ key: 'metric', label: 'Measure', type: 'select', options: [{ value: 'completion', label: 'Tasks due this week that are done' }, { value: 'habits', label: 'Habits done today' }, { value: 'focus', label: 'Focus goal today' }, { value: 'day', label: 'How much of the day has passed' }] }, { key: 'goal', label: 'Daily focus goal (minutes)', type: 'number', min: 10, max: 600 }] },
  'pulse-activity': { type: 'pulse-activity', title: 'Recent activity', description: 'What you finished, wrote and planned lately', icon: Activity, component: PulseActivityWidget as never, size: { w: 3, h: 3 }, min: { w: 3, h: 2 }, max: { w: 8, h: 8 } },
  'pulse-map': { type: 'pulse-map', title: 'Around the world', description: 'A world map with your city and others, with local times', icon: Globe2, component: PulseMapWidget as never, size: { w: 6, h: 7 }, min: { w: 4, h: 3 }, max: { w: 12, h: 10 },
    settings: [{ key: 'cities', label: 'Cities', type: 'zones', hint: 'Your own location (from Weather) is always shown.' }, { key: 'clocks', label: 'Include my world clock cities', type: 'boolean' }, { key: 'labels', label: 'Show names and local times', type: 'boolean' }] },
  clipboard: { type: 'clipboard', title: 'Clipboard', description: 'Copy saved snippets', icon: ClipboardList, component: ClipboardWidget as never, size: { w: 3, h: 3 }, min: { w: 2, h: 2 }, max: { w: 6, h: 6 }, link: '/apps/clipboard' },
};
