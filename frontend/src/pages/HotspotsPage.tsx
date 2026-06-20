import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts'
import { api } from '@/lib/api'
import type { Hotspot } from '@/lib/api'
import { PageHeader, Badge, Skeleton } from '@/components/ui'
import { impactColor, formatNumber } from '@/lib/utils'

export default function HotspotsPage() {
  const [hotspots, setHotspots] = useState<Hotspot[]>([])
  const [selected, setSelected] = useState<Hotspot | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getHotspots().then(data => {
      setHotspots(data)
      if (data.length) setSelected(data[0])
    }).catch(console.error).finally(() => setLoading(false))
  }, [])

  if (loading) return <div><PageHeader title="Hotspot Ranking" /><Skeleton className="h-96" /></div>

  const radarData = selected?.factor_breakdown?.map(f => ({
    factor: f.factor.split(' ')[0],
    value: f.value,
    fullMark: 100,
  })) || []

  return (
    <div>
      <PageHeader title="Hotspot Ranking" subtitle="DBSCAN density-based clustering with congestion impact scoring" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {hotspots.map((h, i) => (
            <motion.div
              key={h.rank}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => setSelected(h)}
              className={`glass p-4 cursor-pointer transition-all hover:border-sky-500/30 ${selected?.rank === h.rank ? 'border-sky-500/40 ring-1 ring-sky-500/20' : ''}`}
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-lg"
                  style={{ background: `${impactColor(h.impact_category)}22`, color: impactColor(h.impact_category) }}>
                  #{h.rank}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-foreground truncate">
                      {h.junction_name !== 'No Junction' ? h.junction_name : `${h.police_station} Cluster`}
                    </h3>
                    <Badge variant={h.impact_category.toLowerCase()}>{h.impact_category}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{h.police_station} · {formatNumber(h.total_violations)} violations</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-2xl font-bold" style={{ color: impactColor(h.impact_category) }}>{h.congestion_impact.toFixed(0)}</p>
                  <p className="text-xs text-muted-foreground">Impact Score</p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 mt-3 pt-3 border-t border-border">
                {[
                  { label: 'Density', value: h.density_score },
                  { label: 'Recurrence', value: h.recurrence_score },
                  { label: 'Risk', value: h.risk_score },
                  { label: 'Priority', value: h.priority_score },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="text-sm font-semibold text-foreground">{value.toFixed(1)}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        {selected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass p-5 space-y-5 sticky top-4">
            <h3 className="text-lg font-bold text-foreground">Congestion Impact Engine</h3>

            <div className="relative w-40 h-40 mx-auto">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="40" fill="none" stroke="var(--color-border)" strokeWidth="8" />
                <circle cx="50" cy="50" r="40" fill="none"
                  stroke={impactColor(selected.impact_category)} strokeWidth="8"
                  strokeDasharray={`${selected.congestion_impact * 2.51} 251`}
                  strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-foreground">{selected.congestion_impact.toFixed(0)}</span>
                <span className="text-xs text-muted-foreground">{selected.impact_category}</span>
              </div>
            </div>

            <div className="h-48">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={selected.factor_breakdown || []} layout="vertical">
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }} />
                  <YAxis type="category" dataKey="factor" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 9 }} width={100} />
                  <Tooltip contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12, color: 'var(--color-foreground)' }} />
                  <Bar dataKey="contribution" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {radarData.length > 0 && (
              <div className="h-48">
                <ResponsiveContainer width="100%" height={220}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="var(--color-border)" />
                    <PolarAngleAxis dataKey="factor" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 10 }} />
                    <Radar dataKey="value" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.2} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="p-3 rounded-lg bg-background/50 text-sm text-foreground">
              <strong className="text-sky-400">Formula:</strong> Impact = (Density × 0.35) + (Peak-Hour × 0.25) + (Junction × 0.15) + (Repeat × 0.15) + (Validation × 0.10)
            </div>

            <div className="p-3 rounded-lg bg-background/30 text-sm text-muted-foreground">
              {selected.impact_category === 'Critical' && 'Extremely high violation density during peak traffic hours. Immediate targeted enforcement recommended.'}
              {selected.impact_category === 'High' && 'Significant parking violations in a high-traffic area. Increased patrol presence would reduce congestion spillover.'}
              {selected.impact_category === 'Medium' && 'Moderate violation activity with peak-hour overlap. Scheduled patrols can prevent escalation.'}
              {selected.impact_category === 'Low' && 'Lower congestion impact relative to citywide patterns. Continue monitoring for trend changes.'}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
