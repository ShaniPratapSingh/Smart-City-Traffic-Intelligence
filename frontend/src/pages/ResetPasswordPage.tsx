import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Eye, EyeOff, Shield } from 'lucide-react'
import { api } from '@/lib/api'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') || ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const passwordChecks = useMemo(() => {
    const checks = {
      length: password.length >= 8,
      upper: /[A-Z]/.test(password),
      lower: /[a-z]/.test(password),
      number: /\d/.test(password),
      special: /[^A-Za-z0-9]/.test(password),
    }
    const score = Object.values(checks).filter(Boolean).length
    const label = score <= 2 ? 'Weak' : score <= 4 ? 'Good' : 'Strong'
    return { checks, score, label }
  }, [password])

  const handleReset = async () => {
    setError('')
    setSuccess('')

    if (!token) {
      setError('This page requires a valid reset link. Please use the link sent to your email.')
      return
    }
    if (!password || !confirmPassword) {
      setError('Please fill in both password fields.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (!Object.values(passwordChecks.checks).every(Boolean)) {
      setError('Password must contain uppercase, lowercase, a number, and a special character.')
      return
    }

    setLoading(true)
    try {
      const res = await api.resetPassword(token, password, confirmPassword)
      setSuccess(res.message)
      setTimeout(() => navigate('/'), 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden overflow-y-auto bg-background px-4 py-12 sm:px-6">
      <div className="flex min-h-[calc(100vh-6rem)] items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass w-full max-w-md p-8"
        >
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 rounded-2xl bg-linear-to-br from-primary to-accent">
            <Shield className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-foreground">Set New Password</h2>
            <p className="text-sm text-muted-foreground">Set a new password for your account</p>
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
        {success && <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{success}</div>}

        <div className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground uppercase tracking-wider">New Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full mt-1 px-4 py-2.5 pr-12 rounded-lg bg-background/60 border border-border text-foreground"
                placeholder="Enter new password"
              />
              <button type="button" onClick={() => setShowPassword(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="mt-2 flex gap-1">
              {Object.entries(passwordChecks.checks).map(([key, valid]) => (
                <span key={key} className={`h-1.5 flex-1 rounded-full ${valid ? 'bg-emerald-500' : 'bg-border'}`} />
              ))}
              <span className="ml-2 text-xs text-muted-foreground">{passwordChecks.label}</span>
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground uppercase tracking-wider">Confirm Password</label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleReset()}
              className="w-full mt-1 px-4 py-2.5 rounded-lg bg-background/60 border border-border text-foreground"
              placeholder="Confirm new password"
            />
          </div>

          <button
            onClick={handleReset}
            disabled={loading}
            className="w-full py-3 rounded-lg bg-linear-to-r from-primary to-accent text-primary-foreground font-semibold flex items-center justify-center gap-2"
          >
            {loading ? 'Updating password...' : <>Reset Password <ArrowRight className="w-4 h-4" /></>}
          </button>
        </div>
        </motion.div>
      </div>
    </div>
  )
}
