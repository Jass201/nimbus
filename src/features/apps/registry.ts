import { CloudSun, Clock, AlarmClock, Timer, Target, Calculator, Bookmark, ClipboardList, Wallet, Flame } from 'lucide-react';

export const APPS = [
  { id: 'weather', name: 'Weather', icon: CloudSun, color: '#729CF5', description: 'Conditions, hourly and 7-day forecast' },
  { id: 'clock', name: 'World Clock', icon: Clock, color: '#9585F5', description: 'Local time and time zones' },
  { id: 'alarms', name: 'Alarms', icon: AlarmClock, color: '#E8B66D', description: 'One-off and repeating alarms' },
  { id: 'timer', name: 'Timer', icon: Timer, color: '#5EC4D6', description: 'Countdown, stopwatch and presets' },
  { id: 'pomodoro', name: 'Pomodoro', icon: Target, color: '#E87979', description: 'Focus and break sessions' },
  { id: 'calculator', name: 'Calculator', icon: Calculator, color: '#9295A3', description: 'Standard and scientific' },
  { id: 'bookmarks', name: 'Bookmarks', icon: Bookmark, color: '#E079C4', description: 'Your saved websites' },
  { id: 'clipboard', name: 'Clipboard', icon: ClipboardList, color: '#729CF5', description: 'Saved text snippets' },
  { id: 'finance', name: 'Finance', icon: Wallet, color: '#75C99A', description: 'Income, expenses and budgets' },
  { id: 'habits', name: 'Habits', icon: Flame, color: '#E88E6D', description: 'Daily habits and streaks' },
] as const;
export type AppId = (typeof APPS)[number]['id'];
