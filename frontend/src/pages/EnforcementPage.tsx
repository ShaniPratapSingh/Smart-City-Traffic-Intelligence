import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Shield, Clock, Truck, AlertTriangle, Users, MapPin } from 'lucide-react'
import { api } from '@/lib/api'
import type { RecommendationsData } from '@/lib/api'
import { PageHeader, Badge, Skeleton } from '@/components/ui'
import { impactBg } from '@/lib/utils'

function workloadTier(count: number) {
  if (count >= 3) return 'Critical'
  if (count === 2) return 'High'
  if (count === 1) return 'Medium'
  return 'Low'
}

export default function EnforcementPage() {
  const [data, setData] = useState<RecommendationsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getRecommendations().then(setData).catch(console.error).finally(() => setLoading(false))
  }, [])

  const stationWorkload = useMemo(() => {
    if (!data) return []

    const stationMap = new Map<string, { count: number; critical: number; load: number }>()

    for (const rec of data.recommendations) {
      const station = rec.police_station || 'Unassigned'
      const current = stationMap.get(station) || { count: 0, critical: 0, load: 0 }
      current.count += 1
      current.load += rec.officers_required + (rec.congestion_score > 7 ? 2 : 0)
      if (rec.priority === 'Critical' || rec.priority === 'High') {
        current.critical += 1
      }
      stationMap.set(station, current)
    }

    return Array.from(stationMap.entries())
      .map(([police_station, values]) => ({
        police_station,
        count: values.count,
        critical: values.critical,
        load: values.load,
        tier: workloadTier(values.critical),
      }))
      .sort((a, b) => b.load - a.load)
  }, [data])

  const topActions = data?.recommendations.slice(0, 5) ?? []
  const highestPriority = topActions[0]
  const mostOverloaded = stationWorkload[0]
  const mostEffective = [...topActions].sort((a, b) => b.congestion_score - a.congestion_score)[0]

  if (loading) return <div><PageHeader title="Enforcement Recommendations" /><Skeleton className="h-96" /></div>

  return (
    <div>
      <PageHeader title="Enforcement Recommendations" subtitle="AI-driven patrol deployment and resource allocation" />

      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total Violations', value: data.summary_stats.total_violations.toLocaleString(), icon: AlertTriangle },
            { label: 'Peak Hour Share', value: `${data.summary_stats.peak_hour_share}%`, icon: Clock },
            { label: 'Critical Hotspots', value: data.summary_stats.critical_hotspots, icon: Shield },
            { label: 'High Risk Zones', value: data.summary_stats.high_risk_hotspots, icon: Users },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="glass p-4 flex items-center gap-3">
              <Icon className="w-8 h-8 text-sky-400" />
              <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-xl font-bold text-foreground">{value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">Priority Actions</h3>
            <span className="text-xs text-muted-foreground">Top {topActions.length} recommendations</span>
          </div>
          {topActions.map((rec, i) => (
            <motion.div
              key={rec.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="glass p-5"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-sky-500/10 flex items-center justify-center text-sky-400 font-bold text-sm">#{rec.id}</span>
                  <Badge variant={rec.priority.toLowerCase()}>{rec.priority}</Badge>
                  {rec.towing_needed && (
                    <span className="flex items-center gap-1 text-xs text-orange-400"><Truck className="w-3 h-3" /> Towing</span>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-foreground">{rec.officers_required}</p>
                  <p className="text-xs text-muted-foreground">officers</p>
                </div>
              </div>

              <h4 className="font-semibold text-foreground mb-1">{rec.location}</h4>
              <p className="text-sm text-muted-foreground mb-3">{rec.police_station} · {rec.time_window}</p>
              <p className="text-sm text-foreground mb-3">{rec.action}</p>

              <div className="flex flex-wrap gap-1">
                {rec.violation_types.map(t => (
                  <span key={t} className="px-2 py-0.5 rounded bg-muted text-xs text-muted-foreground">{t}</span>
                ))}
              </div>

              <div className="mt-3 pt-3 border-t border-border flex justify-between text-xs">
                <span className="text-muted-foreground">Congestion Score</span>
                <span className="text-sky-400 font-semibold">{rec.congestion_score.toFixed(1)}</span>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="space-y-6">
          <div className="glass p-5">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-5 h-5 text-sky-400" />
              <h3 className="font-semibold text-foreground">Executive Insights</h3>
            </div>
            <div className="space-y-3">
              <InsightCard label="Highest Priority Hotspot" value={highestPriority?.location ?? 'N/A'} detail={highestPriority ? `${highestPriority.police_station} · ${highestPriority.priority}` : ''} />
              <InsightCard label="Most Overloaded Station" value={mostOverloaded?.police_station ?? 'N/A'} detail={mostOverloaded ? `${mostOverloaded.load} load units` : ''} />
              <InsightCard label="Most Effective Intervention" value={mostEffective?.action ?? 'N/A'} detail={mostEffective ? `${mostEffective.officers_required} officers needed` : ''} />
            </div>
          </div>

          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-sky-400" /> Station Workload
            </h3>
            <div className="space-y-3">
              {stationWorkload.map(station => (
                <div key={station.police_station} className="rounded-lg bg-background/30 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-foreground">{station.police_station}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${impactBg(station.tier)}`}>{station.tier}</span>
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{station.count} active actions</span>
                    <span>{station.critical} critical zones</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-sky-400" /> Patrol Windows
            </h3>
            <div className="space-y-3">
              {data?.patrol_windows.map((pw, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-background/30">
                  <div>
                    <p className="text-sm text-foreground">{pw.police_station}</p>
                    <p className="text-xs text-muted-foreground">{pw.start_hour}:00 – {pw.end_hour}:00</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs border ${impactBg(pw.priority)}`}>{pw.priority}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-400" /> Station Escalations
            </h3>
            <div className="space-y-3">
              {data?.station_escalations.map(se => (
                <div key={se.police_station} className="p-3 rounded-lg bg-orange-500/5 border border-orange-500/10">
                  <div className="flex justify-between mb-1">
                    <span className="text-sm font-medium text-foreground">{se.police_station}</span>
                    <span className="text-xs text-orange-400">{se.critical_hotspots} hotspots</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{se.recommendation}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function InsightCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-lg bg-background/30 p-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold text-foreground">{value}</p>
      <p className="text-xs text-sky-400">{detail}</p>
    </div>
  )
}
