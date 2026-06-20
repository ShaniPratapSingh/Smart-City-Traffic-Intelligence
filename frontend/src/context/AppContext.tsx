import { createContext, useContext, useState, useEffect } from 'react'
import type { ReactNode } from 'react'

type Theme = 'dark' | 'light'

interface AuthState {
  token: string | null
  role: string | null
  username: string | null
  login: (token: string, role: string, username: string) => void
  logout: () => void
}

interface AppState extends AuthState {
  theme: Theme
  toggleTheme: () => void
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('parkwise_token'))
  const [role, setRole] = useState<string | null>(() => localStorage.getItem('parkwise_role'))
  const [username, setUsername] = useState<string | null>(() => localStorage.getItem('parkwise_user'))
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('parkwise_theme') as Theme) || 'dark')

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light')
    document.documentElement.style.colorScheme = theme
    localStorage.setItem('parkwise_theme', theme)
  }, [theme])

  const login = (t: string, r: string, u: string) => {
    setToken(t); setRole(r); setUsername(u)
    localStorage.setItem('parkwise_token', t)
    localStorage.setItem('parkwise_role', r)
    localStorage.setItem('parkwise_user', u)
  }

  const logout = () => {
    setToken(null); setRole(null); setUsername(null)
    localStorage.removeItem('parkwise_token')
    localStorage.removeItem('parkwise_role')
    localStorage.removeItem('parkwise_user')
  }

  return (
    <AppContext.Provider value={{ token, role, username, login, logout, theme, toggleTheme: () => setTheme(t => t === 'dark' ? 'light' : 'dark') }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
