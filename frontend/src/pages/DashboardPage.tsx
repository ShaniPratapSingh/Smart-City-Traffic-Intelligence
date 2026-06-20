import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle, MapPin, Building2, Clock, ShieldAlert, CheckCircle2, Activity, Flame
} from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { api } from '@/lib/api'
import type { KPIs } from '@/lib/api'
import { KPICard, PageHeader, Skeleton } from '@/components/ui'
import { formatNumber } from '@/lib/utils'

export default function DashboardPage() {
  const [kpis, setKpis] = useState<KPIs | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getKPIs().then(setKpis).catch(console.error).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div>
        <PageHeader title="Executive Dashboard" subtitle="Real-time parking violation intelligence" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-36" />)}
        </div>
      </div>
    )
  }

  if (!kpis || kpis.total_violations === 0) {
    return (
      <div>
        <PageHeader title="Executive Dashboard" subtitle="Real-time parking violation intelligence" />
        <div className="glass p-12 text-center">
          <p className="text-muted-foreground mb-4">No data loaded. Go to Data Ingestion to load the violation dataset.</p>
        </div>
      </div>
    )
  }

  const spark = kpis.sparklines.violations

  return (
    <div>
      <PageHeader title="Executive Dashboard" subtitle="Real-time parking violation intelligence — Bengaluru Smart City" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard title="Total Violations" value={formatNumber(kpis.total_violations)} icon={Activity} sparkline={spark} trend="up" trendLabel="Active dataset" />
        <KPICard title="Active Hotspots" value={kpis.active_hotspots} icon={Flame} sparkline={kpis.sparklines.hotspots} trend="up" trendLabel="DBSCAN clusters" />
        <KPICard title="High-Risk Zones" value={kpis.high_risk_count} icon={ShieldAlert} trend="up" trendLabel="Critical + High" />
        <KPICard title="Validation Rate" value={`${kpis.validation_approval_rate}%`} icon={CheckCircle2} trend="neutral" trendLabel="Approved" />
        <KPICard title="Peak Hour" value={`${kpis.peak_violation_hour}:00`} icon={Clock} trend="up" trendLabel={`${formatNumber(kpis.peak_violation_hour_count)} violations`} />
        <KPICard title="Top Junction" value={kpis.most_affected_junction.slice(0, 20) + (kpis.most_affected_junction.length > 20 ? '…' : '')} icon={MapPin} trend="up" trendLabel={formatNumber(kpis.most_affected_junction_count)} />
        <KPICard title="Top Station" value={kpis.most_affected_station} icon={Building2} trend="up" trendLabel={formatNumber(kpis.most_affected_station_count)} />
        <KPICard title="Congestion Alerts" value={kpis.high_risk_count} icon={AlertTriangle} trend="up" trendLabel="Needs action" />
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="glass p-6">
        <h3 className="text-lg font-semibold text-foreground mb-4">Violation Trend Over Time</h3>
        <div className="h-72 w-full min-w-0 min-h-0">
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={kpis.trend}>
              <defs>
                <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-foreground)' }} />
              <Area type="monotone" dataKey="count" stroke="#0ea5e9" fill="url(#trendGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
    </div>
  )
}
