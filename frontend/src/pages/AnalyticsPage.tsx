import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Gauge, MapPin, Building2, CarFront, AlertTriangle } from 'lucide-react'
import { api } from '@/lib/api'
import type { AnalyticsDashboardData } from '@/lib/api'
import { PageHeader, Skeleton } from '@/components/ui'

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsDashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getAnalyticsDashboard().then(setData).catch(console.error).finally(() => setLoading(false))
  }, [])

  if (loading) return <div><PageHeader title="Analytics" /><Skeleton className="h-96" /></div>

  return (
    <div>
      <PageHeader title="Traffic Analytics" subtitle="Zone, station, vehicle, and violation analytics" />

      {data && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2"><MapPin className="w-5 h-5 text-sky-400" /> Zone Analytics</h3>
            <div className="space-y-3">
              {data.zone_analytics.map(item => (
                <div key={item.zone}>
                  <div className="flex justify-between text-sm mb-1"><span className="text-foreground">{item.zone}</span><span className="text-muted-foreground">{item.count}</span></div>
                  <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-sky-500" style={{ width: `${Math.min(100, (item.count / Math.max(...data.zone_analytics.map(x => x.count), 1)) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.08 }} className="glass p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2"><Building2 className="w-5 h-5 text-sky-400" /> Station Analytics</h3>
            <div className="space-y-3">
              {data.station_analytics.map(item => (
                <div key={item.station} className="flex items-center justify-between rounded-lg bg-background/40 p-3">
                  <span className="text-sm text-foreground">{item.station}</span>
                  <span className="text-sm text-foreground">{item.count}</span>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.16 }} className="glass p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2"><CarFront className="w-5 h-5 text-sky-400" /> Vehicle Type Analytics</h3>
            <div className="space-y-3">
              {data.vehicle_type_analytics.map(item => (
                <div key={item.vehicle_type} className="flex items-center justify-between rounded-lg bg-background/40 p-3">
                  <span className="text-sm text-foreground">{item.vehicle_type}</span>
                  <span className="text-sm text-foreground">{item.count}</span>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.24 }} className="glass p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-orange-400" /> Violation Type Analytics</h3>
            <div className="space-y-3">
              {data.violation_type_analytics.map(item => (
                <div key={item.type}>
                  <div className="flex justify-between text-sm mb-1"><span className="text-foreground">{item.type}</span><span className="text-muted-foreground">{item.count}</span></div>
                  <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-orange-500" style={{ width: `${Math.min(100, (item.count / Math.max(...data.violation_type_analytics.map(x => x.count), 1)) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
