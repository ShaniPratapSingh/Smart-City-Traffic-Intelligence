import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { PlayCircle, Users, Camera, Truck } from 'lucide-react'
import { api } from '@/lib/api'
import type { SimulationData, SimulationScenario } from '@/lib/api'
import { PageHeader, Skeleton } from '@/components/ui'

const scenarioPresets = [
  { key: 'A', label: 'Scenario A', detail: '+2 Officers', values: { officers: 2, cameras: 0, tow_vehicles: 0 } },
  { key: 'B', label: 'Scenario B', detail: '+5 Officers', values: { officers: 5, cameras: 0, tow_vehicles: 0 } },
  { key: 'C', label: 'Scenario C', detail: '+1 Camera', values: { officers: 0, cameras: 1, tow_vehicles: 0 } },
  { key: 'D', label: 'Scenario D', detail: '+3 Cameras', values: { officers: 0, cameras: 3, tow_vehicles: 0 } },
  { key: 'E', label: 'Scenario E', detail: '+1 Tow Truck', values: { officers: 0, cameras: 0, tow_vehicles: 1 } },
  { key: 'F', label: 'Scenario F', detail: '+3 Tow Trucks', values: { officers: 0, cameras: 0, tow_vehicles: 3 } },
] as const

export default function SimulationPage() {
  const [data, setData] = useState<SimulationData | null>(null)
  const [loading, setLoading] = useState(true)
  const [scenario, setScenario] = useState<SimulationScenario>({ officers: 12, cameras: 5, tow_vehicles: 2 })

  const runSimulation = async (nextScenario: SimulationScenario = scenario) => {
    setLoading(true)
    try {
      const result = await api.getSimulationPreview(nextScenario)
      setData(result)
      setScenario(nextScenario)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runSimulation()
  }, [])

  return (
    <div>
      <PageHeader title="What-if Simulator" subtitle="Estimate how staffing and camera changes affect risk and congestion" />

      <div className="glass p-4 mb-6 flex flex-wrap gap-3">
        <label className="flex items-center gap-2 text-sm"> <Users className="w-4 h-4 text-sky-400" /> <input type="number" className="w-20 rounded bg-background border border-border px-2 py-1" value={scenario.officers ?? 0} onChange={e => setScenario({ ...scenario, officers: Number(e.target.value) || 0 })} /></label>
        <label className="flex items-center gap-2 text-sm"> <Camera className="w-4 h-4 text-sky-400" /> <input type="number" className="w-20 rounded bg-background border border-border px-2 py-1" value={scenario.cameras ?? 0} onChange={e => setScenario({ ...scenario, cameras: Number(e.target.value) || 0 })} /></label>
        <label className="flex items-center gap-2 text-sm"> <Truck className="w-4 h-4 text-sky-400" /> <input type="number" className="w-20 rounded bg-background border border-border px-2 py-1" value={scenario.tow_vehicles ?? 0} onChange={e => setScenario({ ...scenario, tow_vehicles: Number(e.target.value) || 0 })} /></label>
        <button onClick={() => runSimulation()} className="flex items-center gap-2 rounded-lg bg-sky-500 px-3 py-2 text-sm font-medium text-white">
          <PlayCircle className="w-4 h-4" /> Run Simulation
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {scenarioPresets.map(preset => (
          <button
            key={preset.key}
            onClick={() => runSimulation(preset.values)}
            className="rounded-full border border-border bg-background/40 px-3 py-1.5 text-xs text-muted-foreground hover:border-sky-500/40 hover:text-foreground"
          >
            {preset.label} · {preset.detail}
          </button>
        ))}
      </div>

      {loading ? <Skeleton className="h-96" /> : data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass p-6">
              <h3 className="text-lg font-semibold text-foreground mb-4">Before</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Hotspots</span><span>{data.before.hotspot_count}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Violations</span><span>{data.before.violations}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">High Risk</span><span>{data.before.high_risk_hotspots}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Efficiency</span><span>{data.before.efficiency}%</span></div>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="glass p-6">
              <h3 className="text-lg font-semibold text-foreground mb-4">After</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Hotspots</span><span>{data.after.hotspot_count}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Violations</span><span>{data.after.violations}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">High Risk</span><span>{data.after.high_risk_hotspots}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Efficiency</span><span>{data.after.efficiency}%</span></div>
              </div>
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="glass p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Current Risk vs Predicted Risk</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="flex justify-between text-sm mb-2"><span className="text-muted-foreground">Current risk</span><span>{data.before.high_risk_hotspots}</span></div>
                <div className="h-2 rounded-full bg-background/40 overflow-hidden">
                  <div className="h-full rounded-full bg-red-500" style={{ width: `${Math.min(100, (data.before.high_risk_hotspots / Math.max(1, data.before.high_risk_hotspots + data.after.high_risk_hotspots)) * 100)}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-2"><span className="text-muted-foreground">Predicted risk</span><span>{data.after.high_risk_hotspots}</span></div>
                <div className="h-2 rounded-full bg-background/40 overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (data.after.high_risk_hotspots / Math.max(1, data.before.high_risk_hotspots + data.after.high_risk_hotspots)) * 100)}%` }} />
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="glass p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Expected Impact</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
              <MetricCard label="Hotspot Reduction" value={`${data.impact.hotspot_reduction_pct}%`} />
              <MetricCard label="Violation Reduction" value={`${data.impact.violation_reduction_pct}%`} />
              <MetricCard label="Congestion Reduction" value={`${data.impact.congestion_reduction_pct}%`} />
              <MetricCard label="Efficiency Gain" value={`${data.impact.efficiency_improvement_pct}%`} />
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-background/40 p-3">
      <p className="text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
    </div>
  )
}
