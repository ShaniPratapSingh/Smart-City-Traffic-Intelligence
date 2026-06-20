import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Bell, ShieldAlert, Activity } from 'lucide-react'
import { api } from '@/lib/api'
import type { AlertsData } from '@/lib/api'
import { PageHeader, Badge, Skeleton } from '@/components/ui'

export default function AlertsPage() {
  const [data, setData] = useState<AlertsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getAlerts().then(setData).catch(console.error).finally(() => setLoading(false))
  }, [])

  if (loading) return <div><PageHeader title="Alerts Center" /><Skeleton className="h-96" /></div>

  return (
    <div>
      <PageHeader title="Alerts Center" subtitle="Live risk notices for cameras, hotspots, and enforcement demand" />
      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Total Alerts</p>
              <p className="text-2xl font-bold text-foreground">{data.summary.total_alerts}</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Critical</p>
              <p className="text-2xl font-bold text-red-400">{data.summary.critical_count}</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">High</p>
              <p className="text-2xl font-bold text-orange-400">{data.summary.high_count}</p>
            </div>
          </div>

          <div className="space-y-3">
            {data.alerts.map((alert, index) => (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="glass p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {alert.severity === 'Critical' ? <ShieldAlert className="w-4 h-4 text-red-400" /> : <Bell className="w-4 h-4 text-sky-400" />}
                      <h3 className="font-semibold text-foreground">{alert.title}</h3>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{alert.message}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge variant={alert.severity.toLowerCase()}>{alert.severity}</Badge>
                    <span className="text-xs text-muted-foreground">{new Date(alert.timestamp).toLocaleString()}</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <Activity className="w-3.5 h-3.5" />
                  {alert.type}
                </div>
              </motion.div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
