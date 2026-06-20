import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  BarChart, Bar, Cell
} from 'recharts'
import { api } from '@/lib/api'
import type { ForecastData, TemporalData } from '@/lib/api'
import { PageHeader, Skeleton, Badge } from '@/components/ui'
import { CalendarHeatmap } from '@/components/CalendarHeatmap'
import { formatNumber } from '@/lib/utils'

export default function ForecastPage() {
  const [forecast, setForecast] = useState<ForecastData | null>(null)
  const [temporal, setTemporal] = useState<TemporalData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.getForecast(), api.getTemporal()])
      .then(([f, t]) => { setForecast(f); setTemporal(t) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div><PageHeader title="Forecast" /><Skeleton className="h-96" /></div>

  return (
    <div>
      <PageHeader title="Violation Forecast" subtitle="7-day predictive analytics with confidence intervals" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass p-6 lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-foreground">7-Day Violation Volume Forecast</h3>
            {forecast && (
              <span className="text-xs text-muted-foreground">{forecast.model_info.method} · {forecast.model_info.confidence_level} CI</span>
            )}
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={forecast?.daily_forecast || []}>
                <defs>
                  <linearGradient id="fcGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="date" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} tickFormatter={d => d.slice(5)} />
                <YAxis tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-foreground)' }} />
                <Area type="monotone" dataKey="upper_bound" stroke="none" fill="#06b6d4" fillOpacity={0.1} />
                <Area type="monotone" dataKey="lower_bound" stroke="none" fill="#0a0f1a" fillOpacity={1} />
                <Area type="monotone" dataKey="predicted_volume" stroke="#06b6d4" fill="url(#fcGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass p-5">
          <h3 className="font-semibold text-foreground mb-4">Expected Peak Hours</h3>
          <div className="space-y-2">
            {forecast?.peak_hours.map((p, i) => (
              <div key={p.hour} className="flex items-center gap-3">
                <span className="text-sky-400 font-mono w-12">{p.hour}:00</span>
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full" style={{ width: `${(p.expected_violations / (forecast.peak_hours[0]?.expected_violations || 1)) * 100}%` }} />
                </div>
                <span className="text-xs text-muted-foreground">{p.expected_violations.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass p-5">
          <h3 className="font-semibold text-foreground mb-4">Top Predicted Hotspots</h3>
          <div className="space-y-3">
            {forecast?.predicted_hotspots.slice(0, 7).map(h => (
              <div key={h.junction_name} className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground truncate">{h.junction_name}</p>
                  <p className="text-xs text-muted-foreground">{h.historical_violations.toLocaleString()} historical</p>
                </div>
                <Badge variant={h.risk_level.toLowerCase()}>{h.risk_level}</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="glass p-5">
          <h3 className="font-semibold text-foreground mb-4">Enforcement Burden</h3>
          <div className="space-y-2">
            {forecast?.enforcement_burden.map(d => (
              <div key={d.date} className="flex justify-between items-center text-sm">
                <div>
                  <span className="text-foreground">{d.day.slice(0, 3)}</span>
                  <span className="text-muted-foreground ml-2">{d.date.slice(5)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sky-400">{d.recommended_officers} officers</span>
                  <Badge variant={d.priority === 'High' ? 'high' : 'low'}>{d.priority}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {temporal && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4">Hourly Pattern</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={temporal.hourly}>
                  <XAxis dataKey="hour" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }} />
                  <YAxis tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-foreground)' }} />
                  <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                    {temporal.hourly.map((entry, i) => (
                      <Cell key={i} fill={entry.hour >= 5 && entry.hour <= 8 || entry.hour >= 17 && entry.hour <= 20 ? '#f97316' : '#0ea5e9'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4">Weekday vs Weekend</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={temporal.weekday}>
                  <XAxis dataKey="day" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <YAxis tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-foreground)' }} />
                  <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4">Monthly Pattern</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={temporal.monthly}>
                  <XAxis dataKey="month" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <YAxis tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-foreground)' }} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass p-5 lg:col-span-2">
            <h3 className="font-semibold text-foreground mb-2">Violation Calendar Heatmap</h3>
            <p className="text-xs text-muted-foreground mb-4">Daily violation density across the dataset period</p>
            <CalendarHeatmap data={temporal.calendar_heatmap} />
          </div>

          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4">Rush vs Off-Hour</h3>
            <div className="space-y-4">
              {[
                { label: 'Peak Hours (5–8 AM, 5–8 PM)', value: temporal.rush_vs_off.rush_hour, color: '#f97316' },
                { label: 'Off-Peak Hours', value: temporal.rush_vs_off.off_hour, color: '#0ea5e9' },
              ].map(row => (
                <div key={row.label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="text-foreground font-medium">{formatNumber(row.value)}</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(row.value / (temporal.rush_vs_off.rush_hour + temporal.rush_vs_off.off_hour)) * 100}%`,
                        background: row.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4">Top Violation Types</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={temporal.violation_type_distribution} layout="vertical">
                  <XAxis type="number" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }} />
                  <YAxis type="category" dataKey="type" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 9 }} width={120} />
                  <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-foreground)' }} />
                  <Bar dataKey="count" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
