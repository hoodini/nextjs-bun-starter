import { BookOpen, CalendarDays, ChartLine, ClipboardCheck, Dumbbell, FileText, House, MessageCircle, NotebookPen, Settings, Watch } from 'lucide-react';

/**
 * Every coach page, once. `tab` items are the phone's bottom tabs; the rest are
 * in the phone's menu. The desktop sidebar shows them all.
 * Strava has no entry on purpose (cut over to intervals.icu, 2026-09-03); its page still works by URL.
 */
export const NAV = [
  { href: '/coach', label: 'Home', icon: House, tab: true },
  { href: '/coach/plan', label: 'Plan', icon: CalendarDays, tab: true },
  { href: '/coach/log', label: 'Log', icon: NotebookPen, tab: true },
  { href: '/coach/trends', label: 'Trends', icon: ChartLine, tab: true },
  { href: '/coach/ask', label: 'Coach', icon: MessageCircle, tab: true },
  { href: '/coach/review', label: 'Weekly review', icon: ClipboardCheck, tab: false },
  { href: '/coach/reports', label: 'Coach reports', icon: FileText, tab: false },
  { href: '/coach/grocky', label: 'Grocky, second opinion', icon: Dumbbell, tab: false },
  { href: '/coach/resources', label: 'Library', icon: BookOpen, tab: false },
  { href: '/coach/intervals', label: 'Watch and sync', icon: Watch, tab: false },
  { href: '/coach/settings', label: 'Settings', icon: Settings, tab: false },
] as const;

/** Home and Trends load data on the server; the rest are light enough to fetch ahead in full. */
export const prefetchOf = (href: string) => (href === '/coach' || href === '/coach/trends' ? undefined : true);
