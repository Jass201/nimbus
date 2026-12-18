import { LayoutGrid, CalendarDays, CheckSquare, NotebookPen, Music2, Grid2x2, Settings } from 'lucide-react';

export const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, key: '1' },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays, key: '2' },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare, key: '3' },
  { to: '/notes', label: 'Notes', icon: NotebookPen, key: '4' },
  { to: '/music', label: 'Music', icon: Music2, key: '5' },
  { to: '/apps', label: 'Applications', icon: Grid2x2, key: '6' },
  { to: '/settings', label: 'Settings', icon: Settings, key: '7' },
] as const;
