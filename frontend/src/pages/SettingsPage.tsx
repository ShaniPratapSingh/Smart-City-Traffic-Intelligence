import { useEffect, useState } from 'react'
import { useApp } from '@/context/AppContext'
import { PageHeader } from '@/components/ui'
import { api } from '@/lib/api'
import { User, Shield, Bell, Palette, Lock, LogOut, Clock3 } from 'lucide-react'

export default function SettingsPage() {
  const { username, role, theme, toggleTheme, logout } = useApp()
  const [profile, setProfile] = useState({ username: '', email: '', full_name: '', role: '' })
  const [form, setForm] = useState({ username: '', email: '', full_name: '' })
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const loadProfile = async () => {
    try {
      const data = await api.getProfile()
      setProfile({ username: data.username, email: data.email, full_name: data.full_name || '', role: data.role })
      setForm({ username: data.username, email: data.email, full_name: data.full_name || '' })
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    loadProfile()
  }, [])

  const handleSaveProfile = async () => {
    setLoading(true)
    setMessage('')
    setError('')
    try {
      await api.updateProfile(form)
      setMessage('Profile updated successfully')
      await loadProfile()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile')
    } finally {
      setLoading(false)
    }
  }

  const handleChangePassword = async () => {
    setLoading(true)
    setMessage('')
    setError('')
    try {
      await api.changePassword(passwords.current_password, passwords.new_password, passwords.confirm_password)
      setPasswords({ current_password: '', new_password: '', confirm_password: '' })
      setMessage('Password updated successfully')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <PageHeader title="Settings" subtitle="Account and application preferences" />
      {message && <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{message}</div>}
      {error && <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}

      <div className="max-w-4xl space-y-6">
        <div className="glass p-6">
          <div className="flex items-center gap-3 mb-4">
            <User className="w-5 h-5 text-sky-400" />
            <h3 className="font-semibold text-foreground">Account</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Full Name</label>
              <input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Username</label>
              <input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Email</label>
              <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Role</label>
              <input value={profile.role} disabled className="w-full mt-1 px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground opacity-80" />
            </div>
          </div>
          <button onClick={handleSaveProfile} disabled={loading} className="mt-4 px-4 py-2 rounded-lg bg-primary text-primary-foreground">Save Profile</button>
        </div>

        <div className="glass p-6">
          <div className="flex items-center gap-3 mb-4">
            <Lock className="w-5 h-5 text-sky-400" />
            <h3 className="font-semibold text-foreground">Change Password</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="password" placeholder="Current password" value={passwords.current_password} onChange={e => setPasswords({ ...passwords, current_password: e.target.value })} className="px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground" />
            <input type="password" placeholder="New password" value={passwords.new_password} onChange={e => setPasswords({ ...passwords, new_password: e.target.value })} className="px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground" />
            <input type="password" placeholder="Confirm password" value={passwords.confirm_password} onChange={e => setPasswords({ ...passwords, confirm_password: e.target.value })} className="px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground" />
          </div>
          <button onClick={handleChangePassword} disabled={loading} className="mt-4 px-4 py-2 rounded-lg bg-primary text-primary-foreground">Update Password</button>
        </div>

        <div className="glass p-6">
          <div className="flex items-center gap-3 mb-4">
            <Clock3 className="w-5 h-5 text-sky-400" />
            <h3 className="font-semibold text-foreground">Session Management</h3>
          </div>
          <button onClick={() => api.logoutAllSessions().then(() => logout())} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-muted text-sm text-foreground">
            <LogOut className="w-4 h-4" /> Logout from all devices
          </button>
        </div>

        <div className="glass p-6">
          <div className="flex items-center gap-3 mb-4">
            <Shield className="w-5 h-5 text-sky-400" />
            <h3 className="font-semibold text-foreground">Role Permissions</h3>
          </div>
          <div className="space-y-2 text-sm">
            {role === 'founder_admin' && (
              <p className="text-muted-foreground">Founder Admin: upload datasets, delete datasets, train/retrain models, manage cameras, manage users, approve admins, revoke admin access, manage settings, and audit logs</p>
            )}
            {role === 'admin' && (
              <p className="text-muted-foreground">Admin: upload datasets, train models, manage cameras, manage officers and analysts</p>
            )}
            {role === 'analyst' && (
              <p className="text-muted-foreground">Access: dashboard, map, hotspots, forecast, reports, enforcement recommendations</p>
            )}
            {role === 'officer' && (
              <p className="text-muted-foreground">Access: dashboard, map intelligence, hotspot ranking, enforcement actions (mobile-friendly)</p>
            )}
          </div>
        </div>

        <div className="glass p-6">
          <div className="flex items-center gap-3 mb-4">
            <Palette className="w-5 h-5 text-sky-400" />
            <h3 className="font-semibold text-foreground">Appearance</h3>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Theme</span>
            <button onClick={toggleTheme} className="px-4 py-2 rounded-lg bg-muted text-sm text-foreground hover:bg-muted/80 transition-colors capitalize">
              {theme} Mode
            </button>
          </div>
        </div>

        <div className="glass p-6">
          <div className="flex items-center gap-3 mb-4">
            <Bell className="w-5 h-5 text-sky-400" />
            <h3 className="font-semibold text-foreground">About ParkWise AI</h3>
          </div>
          <p className="text-sm text-muted-foreground">
            ParkWise AI transforms parking violation data into actionable traffic-enforcement intelligence.
            Built for the Smart City challenge addressing poor visibility on parking-induced congestion in Bengaluru.
          </p>
          <p className="text-xs text-muted-foreground mt-3">Version 1.0.0 · Dataset: Jan–May Police Violations</p>
        </div>
      </div>
    </div>
  )
}
