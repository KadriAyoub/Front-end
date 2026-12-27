import { LayoutDashboard, BookOpen, Swords, ScanSearch, Puzzle, MessageCircle, ChartNoAxesCombined, Settings } from 'lucide-react'

export const navigation = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Learn', path: '/learn', icon: BookOpen },
  { label: 'Play', path: '/play', icon: Swords },
  { label: 'Analysis', path: '/analysis', icon: ScanSearch },
  { label: 'Puzzles', path: '/puzzles', icon: Puzzle },
  { label: 'AI Teacher', path: '/teacher', icon: MessageCircle },
  { label: 'Progress', path: '/progress', icon: ChartNoAxesCombined },
]
export const settingsNavigation = { label: 'Settings', path: '/settings', icon: Settings }
