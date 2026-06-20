import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ParkingCircle, Shield, Eye, EyeOff, ArrowRight } from 'lucide-react'
import { api } from '@/lib/api'
import { useApp } from '@/context/AppContext'

const demoAccounts = [
  { role: 'Admin', user: 'admin', pass: 'admin123', desc: 'Explore as Admin' },
  { role: 'Analyst', user: 'analyst', pass: 'analyst123', desc: 'Explore as Analyst' },
  { role: 'Officer', user: 'officer', pass: 'officer123', desc: 'Explore as Officer' },
  { role: 'Guest', user: 'guest', pass: 'guest123', desc: 'Continue as Guest' },
]

export default function LoginPage() {
  const [isSignup, setIsSignup] = useState(false)
  const [isForgot, setIsForgot] = useState(false)
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [loginInput, setLoginInput] = useState('')
  const [role, setRole] = useState<'officer' | 'analyst' | 'admin'>('officer')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useApp()
  const navigate = useNavigate()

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

  const handleLogin = async (u?: string, p?: string) => {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const res = await api.login(u || loginInput || username, p || password)
      login(res.access_token, res.role, res.username)
      if (rememberMe) {
        localStorage.setItem('parkwise_remember_me', 'true')
      } else {
        localStorage.removeItem('parkwise_remember_me')
      }
      navigate('/dashboard')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleSignup = async () => {
    setLoading(true)
    setError('')
    setSuccess('')
    if (!fullName || !username || !email || !password || !confirmPassword) {
      setError('Please fill in all fields.')
      setLoading(false)
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      setLoading(false)
      return
    }
    if (!Object.values(passwordChecks.checks).every(Boolean)) {
      setError('Password must contain uppercase, lowercase, a number, and a special character.')
      setLoading(false)
      return
    }
    try {
      const res = await api.signup(username, email, password, role, fullName)
      login(res.access_token, res.role, res.username)
      setSuccess(res.role === 'founder_admin' ? 'Founder Admin access granted.' : 'Account created successfully.')
      navigate('/dashboard')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create account.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    if (!email) {
      setError('Please enter your email address.')
      return
    }
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const res = await api.forgotPassword(email)
      setSuccess(res.message)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to send reset email.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(14,165,233,0.15)_0%,transparent_50%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(6,182,212,0.1)_0%,transparent_50%)]" />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col justify-center gap-10 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-center lg:gap-12 lg:px-16 lg:py-16">
        <div className="flex flex-1 flex-col justify-center">
          <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
            <div className="flex items-center gap-3 mb-8">
              <div className="p-3 rounded-2xl bg-linear-to-br from-primary to-accent shadow-lg shadow-primary/25">
                <ParkingCircle className="w-8 h-8 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-foreground">ParkWise AI</h1>
                <p className="text-primary text-sm">Transform parking violations into congestion intelligence</p>
              </div>
            </div>

            <h2 className="text-4xl lg:text-5xl font-bold text-foreground leading-tight mb-4">
              Poor Visibility on<br />
              <span className="text-transparent bg-clip-text bg-linear-to-r from-primary to-accent">
                Parking-Induced Congestion
              </span>
            </h2>
            <p className="text-muted-foreground text-lg max-w-lg mb-8">
              AI-driven parking intelligence for Bengaluru traffic authorities. Detect illegal parking hotspots, quantify congestion impact, and deploy targeted enforcement.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
              {[
                { icon: Eye, label: 'Hotspot Detection', desc: 'DBSCAN clustering on 298K+ violations' },
                { icon: Shield, label: 'Enforcement Intel', desc: 'Priority scoring & patrol recommendations' },
                { icon: ParkingCircle, label: 'Congestion Impact', desc: 'Explainable risk scoring engine' },
              ].map(({ icon: Icon, label, desc }) => (
                <div key={label} className="glass p-4 text-left">
                  <Icon className="w-5 h-5 text-primary mb-2" />
                  <p className="text-foreground text-sm font-semibold">{label}</p>
                  <p className="text-muted-foreground text-xs mt-1">{desc}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="flex w-full items-center justify-center lg:w-auto lg:flex-none">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="glass w-full max-w-sm p-6 sm:p-8"
          >
          <div className="flex rounded-lg bg-muted p-1 mb-6">
            <button
              onClick={() => { setIsSignup(false); setIsForgot(false) }}
              className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${!isSignup && !isForgot ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setIsSignup(true); setIsForgot(false) }}
              className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${isSignup ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
            >
              Sign Up
            </button>
          </div>

          <h3 className="text-xl font-bold text-foreground mb-1">{isForgot ? 'Reset Password' : isSignup ? 'Create Account' : 'Sign In'}</h3>
          <p className="text-muted-foreground text-sm mb-6">{isForgot ? 'Enter your email and we will send a secure reset link' : isSignup ? 'Join the command center' : 'Traffic Command Center Access'}</p>

          {error && <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
          {success && <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{success}</div>}

          <div className="space-y-4">
            {isForgot ? (
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wider">Email address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full mt-1 px-4 py-2.5 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                  placeholder="Enter your email"
                />
              </div>
            ) : isSignup ? (
              <>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Full Name</label>
                  <input
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    className="w-full mt-1 px-4 py-2.5 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                    placeholder="Enter full name"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Username</label>
                  <input
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    className="w-full mt-1 px-4 py-2.5 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                    placeholder="Choose a username"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full mt-1 px-4 py-2.5 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                    placeholder="Enter email"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Role</label>
                  <select
                    value={role}
                    onChange={e => setRole(e.target.value as 'officer' | 'analyst' | 'admin')}
                    className="w-full mt-1 px-4 py-2.5 rounded-lg bg-background/60 border border-border text-foreground focus:outline-none focus:border-primary transition-colors"
                  >
                    <option value="officer">Officer</option>
                    <option value="analyst">Analyst</option>
                    <option value="admin">Admin</option>
                  </select>
                  <p className="mt-1 text-xs text-muted-foreground">Choose the role that best fits your access needs.</p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="w-full mt-1 px-4 py-2.5 pr-12 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                      placeholder="Create password"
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
                    onKeyDown={e => e.key === 'Enter' && handleSignup()}
                    className="w-full mt-1 px-4 py-2.5 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                    placeholder="Confirm password"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Email or Username</label>
                  <input
                    value={loginInput}
                    onChange={e => setLoginInput(e.target.value)}
                    className="w-full mt-1 px-4 py-2.5 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                    placeholder="shani_pratap or shani@example.com"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleLogin()}
                      className="w-full mt-1 px-4 py-2.5 pr-12 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                      placeholder="Enter password"
                    />
                    <button type="button" onClick={() => setShowPassword(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <label className="flex items-center gap-2 text-muted-foreground">
                    <input type="checkbox" checked={rememberMe} onChange={() => setRememberMe(v => !v)} className="rounded border-border bg-background" />
                    Remember Me
                  </label>
                  <button onClick={() => { setIsForgot(true); setError(''); setSuccess('') }} className="text-primary hover:text-primary/80 font-medium">Forgot Password?</button>
                </div>
              </>
            )}
            <button
              onClick={() => (isForgot ? handleForgotPassword() : isSignup ? handleSignup() : handleLogin())}
              disabled={loading}
              className="w-full py-3 rounded-lg bg-linear-to-r from-primary to-accent text-primary-foreground font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? (isForgot ? 'Sending reset link...' : isSignup ? 'Creating account...' : 'Signing in...') : (isForgot ? 'Send Reset Link' : isSignup ? <>Create Account <ArrowRight className="w-4 h-4" /></> : <>Access Command Center <ArrowRight className="w-4 h-4" /></>)}
            </button>
          </div>

          {!isForgot && (
            <div className="mt-6 pt-6 border-t border-border">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3">Demo Accounts</p>
              <div className="space-y-2">
                {demoAccounts.map(({ role, user, pass, desc }) => (
                  <button
                    key={user}
                    onClick={() => { setLoginInput(user); setPassword(pass); handleLogin(user, pass) }}
                    className="w-full text-left p-3 rounded-lg bg-card/40 border border-border hover:border-primary/30 transition-colors group"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-foreground">{role}</span>
                      <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">Quick login →</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
        </div>
      </div>
    </div>
  )
}
