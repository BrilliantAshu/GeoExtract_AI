import {
  CircleHelp,
  FolderKanban,
  LayoutDashboard,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react'

export const navigationItems = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'My Projects', to: '/projects', icon: FolderKanban },
  { label: 'New Extraction', to: '/new-extraction', icon: Plus },
  { label: 'Settings', to: '/settings', icon: Settings },
  { label: 'Help & Support', to: '/help', icon: CircleHelp },
  { label: 'About', to: '/about', icon: Sparkles },
]
