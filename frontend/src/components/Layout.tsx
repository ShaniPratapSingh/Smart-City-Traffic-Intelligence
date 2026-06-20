import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Map, Flame, TrendingUp, Shield, FileText,
  Upload, Settings, LogOut, Sun, Moon, Menu, X, ParkingCircle,
  Camera, Database, Gauge, Users, Bell, Bot, Activity, BrainCircuit
} from 'lucide-react'
import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/command-center', icon: Camera, label: 'Command Center', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/map', icon: Map, label: 'Map Intelligence', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/hotspots', icon: Flame, label: 'Hotspot Ranking', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/forecast', icon: TrendingUp, label: 'Forecast', roles: ['founder_admin', 'admin', 'analyst'] },
  { to: '/enforcement', icon: Shield, label: 'Enforcement', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/evidence', icon: Database, label: 'Evidence', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/analytics', icon: Gauge, label: 'Analytics', roles: ['founder_admin', 'admin', 'analyst'] },
  { to: '/reports', icon: FileText, label: 'Reports', roles: ['founder_admin', 'admin', 'analyst'] },
  { to: '/alerts', icon: Bell, label: 'Alerts', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/copilot', icon: Bot, label: 'AI Copilot', roles: ['founder_admin', 'admin', 'analyst', 'officer'] },
  { to: '/simulation', icon: Activity, label: 'What-if Simulator', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/training-center', icon: BrainCircuit, label: 'Training Center', roles: ['founder_admin', 'admin', 'analyst'] },
  { to: '/camera-center', icon: Camera, label: 'Live Camera Center', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
  { to: '/upload', icon: Upload, label: 'Data Ingestion', roles: ['founder_admin', 'admin'] },
  { to: '/user-management', icon: Users, label: 'User Management', roles: ['founder_admin', 'admin'] },
  { to: '/settings', icon: Settings, label: 'Settings', roles: ['founder_admin', 'admin', 'analyst', 'officer', 'guest'] },
]

export function Layout({ children }: { children: React.ReactNode }) {
  const { role, username, logout, theme, toggleTheme } = useApp()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const filteredNav = navItems.filter(item => role && item.roles.includes(role))

  return (
    <div className="h-screen overflow-hidden bg-background">
      <div className="flex h-full">
        <aside className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-border glass transition-transform duration-200 lg:sticky lg:top-0 lg:z-10 lg:h-full lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}>
          <div className="p-5 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-linear-to-br from-primary to-accent">
                <ParkingCircle className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="font-bold text-foreground text-lg leading-tight">ParkWise AI</h1>
                <p className="text-xs text-muted-foreground">Congestion Intelligence</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {filteredNav.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
                )}
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="border-t border-border p-4 space-y-2">
            <div className="flex items-center gap-2 px-2">
              <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center text-primary text-sm font-bold">
                {username?.[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{username}</p>
                <p className="text-xs text-muted-foreground capitalize">{role}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={toggleTheme} className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors">
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button onClick={handleLogout} className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {sidebarOpen && (
          <div className="fixed inset-0 bg-background/70 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60 px-4 py-3 lg:hidden">
            <div className="flex items-center justify-between">
              <button onClick={() => setSidebarOpen(true)} className="text-muted-foreground hover:text-foreground">
                <Menu className="w-6 h-6" />
              </button>
              <span className="font-bold text-foreground">ParkWise AI</span>
              <button onClick={() => setSidebarOpen(false)} className="text-muted-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
          </header>
          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
