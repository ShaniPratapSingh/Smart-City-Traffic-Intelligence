import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'
import { motion } from 'framer-motion'
import { AreaChart, Area, ResponsiveContainer } from 'recharts'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

interface KPICardProps {
  title: string
  value: string | number
  icon: LucideIcon
  sparkline?: number[]
  trend?: 'up' | 'down' | 'neutral'
  trendLabel?: string
  className?: string
}

export function KPICard({ title, value, icon: Icon, sparkline, trend = 'neutral', trendLabel, className }: KPICardProps) {
  const data = sparkline?.map((v, i) => ({ v, i })) || []
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus
  const trendColor = trend === 'up' ? 'text-destructive' : trend === 'down' ? 'text-success' : 'text-muted-foreground'

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('glass p-5 flex flex-col gap-3', className)}
    >
      <div className="flex items-start justify-between">
        <div className="p-2 rounded-lg bg-sky-500/10 border border-sky-500/20">
          <Icon className="w-5 h-5 text-sky-400" />
        </div>
        <div className={cn('flex items-center gap-1 text-xs', trendColor)}>
          <TrendIcon className="w-3 h-3" />
          {trendLabel && <span>{trendLabel}</span>}
        </div>
      </div>
      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wider">{title}</p>
        <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
      </div>
      {data.length > 0 && (
        <div className="h-10 w-full min-w-0 min-h-0 -mx-1">
          <ResponsiveContainer width="100%" height={100}>
            <AreaChart data={data}>
              <Area type="monotone" dataKey="v" stroke="#0ea5e9" fill="url(#grad)" strokeWidth={1.5} dot={false} />
              <defs>
                <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0} />
                </linearGradient>
              </defs>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </motion.div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse bg-muted rounded-lg', className)} />
}

export function Badge({ children, variant = 'default' }: { children: React.ReactNode; variant?: string }) {
  const colors: Record<string, string> = {
    default: 'bg-sky-500/20 text-sky-400 border-sky-500/30',
    critical: 'bg-red-500/20 text-red-400 border-red-500/30',
    high: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    low: 'bg-green-500/20 text-green-400 border-green-500/30',
  }
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border', colors[variant.toLowerCase()] || colors.default)}>
      {children}
    </span>
  )
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      {subtitle && <p className="text-muted-foreground text-sm mt-1">{subtitle}</p>}
    </div>
  )
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="glass p-12 text-center flex flex-col items-center gap-4">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
        <span className="text-3xl">📊</span>
      </div>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="text-muted-foreground max-w-md">{description}</p>
      {action}
    </div>
  )
}
