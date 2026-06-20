import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  Bot,
  ChevronRight,
  Clock3,
  Eye,
  Gauge,
  Layers3,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  PlayCircle,
  Shield,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { api } from '@/lib/api'
import type {
  AlertsData,
  CommandCenterData,
  CopilotInsightsData,
  ForecastData,
  Hotspot,
  KPIs,
  SimulationData,
  SimulationScenario,
} from '@/lib/api'
import { PageHeader, Badge, Skeleton } from '@/components/ui'
import MapMyIndiaMap, { type MapLayerMode } from '@/components/MapMyIndiaMap'
import { formatNumber } from '@/lib/utils'

const timelineModes = ['past', 'present', 'future'] as const

type TimelineMode = (typeof timelineModes)[number]

function impactColor(impact: string) {
  const normalized = impact?.toLowerCase() || ''
  if (normalized.includes('critical') || normalized === 'red') return '#ef4444'
  if (normalized.includes('high') || normalized === 'orange') return '#f97316'
  if (normalized.includes('medium') || normalized === 'yellow') return '#eab308'
  return '#22c55e'
}

function formatRiskLevel(level: string | undefined) {
  if (!level) return 'Low'
  return level.charAt(0).toUpperCase() + level.slice(1)
}

export default function CommandCenterPage() {
  const [data, setData] = useState<CommandCenterData | null>(null)
  const [kpis, setKpis] = useState<KPIs | null>(null)
  const [forecast, setForecast] = useState<ForecastData | null>(null)
  const [alerts, setAlerts] = useState<AlertsData | null>(null)
  const [copilot, setCopilot] = useState<CopilotInsightsData | null>(null)
  const [hotspots, setHotspots] = useState<Hotspot[]>([])
  const [simulation, setSimulation] = useState<SimulationData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedHotspot, setSelectedHotspot] = useState<Hotspot | null>(null)
  const [timelineMode, setTimelineMode] = useState<TimelineMode>('present')
  const [fullscreen, setFullscreen] = useState(false)
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>('vector')
  const [layers, setLayers] = useState({
    hotspots: true,
    predicted: true,
    violations: true,
    cameras: true,
    stations: true,
    alerts: true,
  })
  const [copilotPrompt, setCopilotPrompt] = useState('Why is this hotspot critical?')

  const loadAll = async () => {
    setLoading(true)
    try {
      const [commandCenterData, kpiData, forecastData, alertsData, copilotData, hotspotData] = await Promise.all([
        api.getCommandCenter(),
        api.getKPIs(),
        api.getForecast(),
        api.getAlerts(),
        api.getCopilotInsights(),
        api.getHotspots(),
      ])
      setData(commandCenterData)
      setKpis(kpiData)
      setForecast(forecastData)
      setAlerts(alertsData)
      setCopilot(copilotData)
      setHotspots(hotspotData)
      if (hotspotData.length) setSelectedHotspot(hotspotData[0])
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const runSimulation = async (nextScenario: SimulationScenario = { officers: 12, cameras: 5, tow_vehicles: 2 }) => {
    try {
      const result = await api.getSimulationPreview(nextScenario)
      setSimulation(result)
    } catch (error) {
      console.error(error)
    }
  }

  useEffect(() => {
    loadAll()
    runSimulation()
  }, [])

  const activeStats = useMemo(() => {
    const topHotspot = hotspots[0]
    const criticalAlerts = alerts?.alerts.filter((item) => item.severity.toLowerCase() === 'critical') || []
    return {
      totalViolations: kpis?.total_violations ?? data?.traffic_intelligence.total_live_violations ?? 0,
      activeHotspots: kpis?.active_hotspots ?? hotspots.length,
      criticalHotspots: hotspots.filter((h) => h.impact_category.toLowerCase().includes('critical') || h.impact_category.toLowerCase().includes('high')).length,
      onlineCameras: data?.active_cameras.filter((camera) => camera.status === 'active' || camera.status === 'online').length ?? 0,
      forecastedViolations: forecast?.daily_forecast?.[0]?.predicted_volume ?? 0,
      activeAlerts: alerts?.summary.total_alerts ?? 0,
      efficiency: simulation?.after.efficiency ?? kpis?.validation_approval_rate ?? 0,
      topHotspot,
      criticalAlerts,
    }
  }, [kpis, data, hotspots, alerts, forecast, simulation])

  const mapCenter = useMemo((): [number, number] => {
    if (selectedHotspot) return [selectedHotspot.latitude, selectedHotspot.longitude]
    if (hotspots.length) return [hotspots[0].latitude, hotspots[0].longitude]
    return [12.9716, 77.5946]
  }, [selectedHotspot, hotspots])

  const cameraClusters = useMemo(() => {
    if (!data?.active_cameras.length) return []
    const base = data.active_cameras.slice(0, 6)
    return base.map((camera, index) => ({
      ...camera,
      lat: mapCenter[0] + (index % 3) * 0.004 - 0.006,
      lng: mapCenter[1] + Math.floor(index / 3) * 0.006 - 0.006,
    }))
  }, [data, mapCenter])

  const forecastSummary = useMemo(() => {
    const peak = forecast?.peak_hours?.[0]
    const topForecast = forecast?.predicted_hotspots?.[0]
    return {
      peakHour: peak?.hour ?? 18,
      topForecast,
      trend: forecast?.model_info?.confidence_level || 'Moderate',
    }
  }, [forecast])

  const quickCopilotAnswers = useMemo(() => {
    const top = copilot?.summary.top_hotspots?.[0]
    const station = copilot?.station_load?.[0]
    return [
      {
        question: 'Why is this hotspot critical?',
        answer: top
          ? `${top.location} is critical because it combines ${top.violations} violations with a ${top.score.toFixed(1)} risk signal.`
          : 'The lead hotspot is showing a persistent rise in repeat violations and congestion pressure.',
      },
      {
        question: 'What should officers do?',
        answer: station
          ? `Shift coverage toward ${station.police_station} and prioritize the highest-risk routes before the next peak window.`
          : 'Prioritize camera review and rapid deployment into the highest-risk junctions.',
      },
      {
        question: 'Which station is overloaded?',
        answer: station
          ? `${station.police_station} is carrying the highest current load with ${station.critical_hotspots} critical hotspots.`
          : 'The current station load is trending upward and should be reviewed immediately.',
      },
    ]
  }, [copilot])

  const timelineLabel = {
    past: 'Historical replay',
    present: 'Live operations',
    future: 'Predictive outlook',
  }[timelineMode]

  const handleCopilotQuestion = (question: string) => {
    setCopilotPrompt(question)
  }

  const startDemo = () => {
    setTimelineMode('future')
    if (hotspots.length) setSelectedHotspot(hotspots[0])
  }

  const commandMapCircles = useMemo(() => {
    const circles: Array<{
      id: string
      center: [number, number]
      radius: number
      color: string
      fillColor: string
      fillOpacity: number
      weight: number
    }> = []

    if (layers.hotspots) {
      hotspots.forEach((hotspot) => {
        circles.push({
          id: `command-hotspot-${hotspot.rank}`,
          center: [hotspot.latitude, hotspot.longitude],
          radius: Math.max(8, hotspot.rank * 2),
          color: impactColor(hotspot.impact_category),
          fillColor: impactColor(hotspot.impact_category),
          fillOpacity: 0.6,
          weight: 2,
        })
      })
    }

    if (layers.violations && data?.live_violations) {
      data.live_violations.forEach((violation, index) => {
        circles.push({
          id: `command-violation-${index}`,
          center: [mapCenter[0] + (index % 3) * 0.003, mapCenter[1] + (index % 4) * 0.003],
          radius: 3,
          color: '#38bdf8',
          fillColor: '#38bdf8',
          fillOpacity: 0.55,
          weight: 0,
        })
      })
    }

    if (layers.alerts && alerts?.alerts) {
      alerts.alerts.slice(0, 8).forEach((alert, index) => {
        const severityColor = alert.severity.toLowerCase() === 'critical'
          ? '#ef4444'
          : alert.severity.toLowerCase() === 'high'
            ? '#f97316'
            : '#eab308'
        circles.push({
          id: `command-alert-${alert.id || index}`,
          center: [mapCenter[0] + (index % 3) * 0.004 - 0.002, mapCenter[1] + Math.floor(index / 3) * 0.004 - 0.002],
          radius: 6,
          color: severityColor,
          fillColor: severityColor,
          fillOpacity: 0.3,
          weight: 1,
        })
      })
    }

    if (layers.stations) {
      hotspots.forEach((hotspot) => {
        circles.push({
          id: `command-station-${hotspot.rank}`,
          center: [hotspot.latitude + 0.002, hotspot.longitude - 0.0015],
          radius: 4,
          color: '#0ea5e9',
          fillColor: '#0ea5e9',
          fillOpacity: 0.45,
          weight: 1,
        })
      })
    }

    return circles
  }, [layers, hotspots, data, alerts, mapCenter])

  if (loading) {
    return (
      <div>
        <PageHeader title="Command Center" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  return (
    <div className={fullscreen ? 'fixed inset-0 z-50 bg-background p-4 overflow-auto' : ''}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <PageHeader
            title="Digital Twin Command Center"
            subtitle={`${timelineLabel} · ${formatRiskLevel(activeStats.topHotspot?.impact_category || 'low')} risk posture`}
          />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setTimelineMode('past')} className={`rounded-full px-3 py-1.5 text-xs ${timelineMode === 'past' ? 'bg-primary text-primary-foreground' : 'bg-background/50 border border-border text-muted-foreground'}`}>Past</button>
          <button onClick={() => setTimelineMode('present')} className={`rounded-full px-3 py-1.5 text-xs ${timelineMode === 'present' ? 'bg-primary text-primary-foreground' : 'bg-background/50 border border-border text-muted-foreground'}`}>Present</button>
          <button onClick={() => setTimelineMode('future')} className={`rounded-full px-3 py-1.5 text-xs ${timelineMode === 'future' ? 'bg-primary text-primary-foreground' : 'bg-background/50 border border-border text-muted-foreground'}`}>Future</button>
          <button onClick={startDemo} className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-primary to-accent px-3 py-2 text-sm font-medium text-primary-foreground"><PlayCircle className="w-4 h-4" /> Start Executive Demo</button>
          <button onClick={() => setFullscreen((prev) => !prev)} className="rounded-xl border border-border bg-background/50 p-2 text-muted-foreground hover:text-foreground">{fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}</button>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
        <StatCard label="Total Violations" value={formatNumber(activeStats.totalViolations)} accent="text-sky-300" />
        <StatCard label="Active Hotspots" value={formatNumber(activeStats.activeHotspots)} accent="text-orange-300" />
        <StatCard label="Critical Hotspots" value={formatNumber(activeStats.criticalHotspots)} accent="text-red-300" />
        <StatCard label="Online Cameras" value={formatNumber(activeStats.onlineCameras)} accent="text-emerald-300" />
        <StatCard label="Forecasted Violations" value={formatNumber(activeStats.forecastedViolations)} accent="text-violet-300" />
        <StatCard label="Active Alerts" value={formatNumber(activeStats.activeAlerts)} accent="text-amber-300" />
        <StatCard label="Enforcement Efficiency" value={`${Math.round(activeStats.efficiency)}%`} accent="text-cyan-300" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.78fr_1.12fr]">
        <div className="glass overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
            <div className="flex items-center gap-2">
              <Layers3 className="w-4 h-4 text-sky-400" />
              <span className="text-sm font-medium text-foreground">Intelligence Layers</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                ['hotspots', 'Hotspots'],
                ['predicted', 'Predicted'],
                ['violations', 'Violations'],
                ['cameras', 'Cameras'],
                ['stations', 'Stations'],
                ['alerts', 'Alerts'],
              ].map(([key, label]) => (
                <button key={key} onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key as keyof typeof prev] }))} className={`rounded-full px-2.5 py-1 text-xs ${layers[key as keyof typeof layers] ? 'bg-sky-500/15 text-sky-300' : 'bg-background/40 text-muted-foreground'}`}>{label}</button>
              ))}
            </div>
          </div>

          <div className="relative h-160">
            {data && (
              <MapMyIndiaMap
                center={mapCenter}
                zoom={12}
                circles={commandMapCircles}
                layerMode={mapLayerMode}
                onLayerModeChange={setMapLayerMode}
                className="h-full w-full"
              />
            )}

            <div className="absolute bottom-3 left-3 z-500 flex flex-wrap gap-2 rounded-xl border border-border bg-background/70 p-2 backdrop-blur">
              <LegendItem color="#22c55e" label="Low" />
              <LegendItem color="#eab308" label="Medium" />
              <LegendItem color="#f97316" label="High" />
              <LegendItem color="#ef4444" label="Critical" />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Selected hotspot</p>
                <h3 className="text-lg font-semibold text-foreground">{selectedHotspot?.junction_name || 'No hotspot selected'}</h3>
              </div>
              <Badge variant={(selectedHotspot?.impact_category || 'low').toLowerCase()}>{selectedHotspot?.impact_category || 'Low'}</Badge>
            </div>
            {selectedHotspot && (
              <div className="mt-3 space-y-3 text-sm">
                <Row label="Police Station" value={selectedHotspot.police_station || 'N/A'} />
                <Row label="Risk Score" value={selectedHotspot.risk_score.toFixed(1)} />
                <Row label="Violation Density" value={selectedHotspot.total_violations.toLocaleString()} />
                <Row label="Forecast" value={selectedHotspot.priority_score.toFixed(1)} />
                <Row label="Peak Hours" value={`${selectedHotspot.peak_hour_start || 0}:00 – ${selectedHotspot.peak_hour_end || 0}:00`} />
                <Row label="Recommended Action" value={selectedHotspot.suggested_action || 'Deploy officers'} />
              </div>
            )}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <button className="rounded-lg bg-background/50 p-2 text-xs text-foreground hover:bg-primary/5"><Navigation className="w-3.5 h-3.5 mr-1 inline" />Navigate</button>
              <button className="rounded-lg bg-background/50 p-2 text-xs text-foreground hover:bg-primary/5"><Eye className="w-3.5 h-3.5 mr-1 inline" />View Evidence</button>
              <button onClick={() => handleCopilotQuestion('Why is this hotspot critical?')} className="rounded-lg bg-background/50 p-2 text-xs text-foreground hover:bg-primary/5"><Bot className="w-3.5 h-3.5 mr-1 inline" />Ask Copilot</button>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 }} className="glass p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <h3 className="font-semibold text-foreground">AI Alert Center</h3>
              </div>
              <span className="text-xs text-muted-foreground">{activeStats.criticalAlerts.length} critical</span>
            </div>
            <div className="space-y-2">
              {alerts?.alerts.slice(0, 5).map((alert) => (
                <div key={alert.id} className={`rounded-xl p-3 ${alert.severity.toLowerCase() === 'critical' ? 'border border-red-500/40 bg-red-500/10' : 'bg-background/40'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{alert.title}</p>
                      <p className="text-xs text-muted-foreground">{alert.message}</p>
                    </div>
                    <Badge variant={alert.severity.toLowerCase()}>{alert.severity}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="glass p-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-violet-400" />
              <h3 className="font-semibold text-foreground">Executive Briefing</h3>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-background/40 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Top risk</span>
                  <span className="text-sm font-semibold text-foreground">{selectedHotspot?.junction_name || 'N/A'}</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-background/50">
                  <div className="h-2 rounded-full bg-linear-to-r from-red-500 to-orange-400" style={{ width: `${Math.min(100, (selectedHotspot?.risk_score || 0) * 10)}%` }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <BriefingTile icon={<Clock3 className="w-4 h-4 text-sky-400" />} label="Forecast Peak" value={`${forecastSummary.peakHour}:00`} />
                <BriefingTile icon={<Gauge className="w-4 h-4 text-emerald-400" />} label="Confidence" value={forecastSummary.trend} />
              </div>
              <div className="rounded-xl bg-sky-500/10 p-3 text-sm text-foreground">
                {selectedHotspot?.suggested_action || 'Deploy teams to the highest-risk junctions before the next peak window.'}
              </div>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="glass p-4">
            <div className="flex items-center gap-2 mb-3">
              <Bot className="w-4 h-4 text-violet-400" />
              <h3 className="font-semibold text-foreground">AI Copilot</h3>
            </div>
            <div className="rounded-xl border border-border bg-background/40 p-3 text-sm text-foreground">{copilotPrompt}</div>
            <div className="mt-3 space-y-2">
              {quickCopilotAnswers.map((item) => (
                <button key={item.question} onClick={() => handleCopilotQuestion(item.question)} className="flex w-full items-center justify-between rounded-lg bg-background/50 px-3 py-2 text-left text-sm text-foreground hover:bg-primary/5"><span>{item.question}</span><ChevronRight className="w-4 h-4 text-muted-foreground" /></button>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="glass p-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-sky-400" />
              <h3 className="font-semibold text-foreground">What-if Simulation</h3>
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              {[
                { label: '+2 Officers', values: { officers: 2, cameras: 0, tow_vehicles: 0 } },
                { label: '+5 Officers', values: { officers: 5, cameras: 0, tow_vehicles: 0 } },
                { label: '+1 Camera', values: { officers: 0, cameras: 1, tow_vehicles: 0 } },
                { label: '+3 Cameras', values: { officers: 0, cameras: 3, tow_vehicles: 0 } },
                { label: '+1 Tow', values: { officers: 0, cameras: 0, tow_vehicles: 1 } },
                { label: '+3 Tow', values: { officers: 0, cameras: 0, tow_vehicles: 3 } },
              ].map((item) => (
                <button key={item.label} onClick={() => runSimulation(item.values)} className="rounded-full border border-border bg-background/40 px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">{item.label}</button>
              ))}
            </div>
            {simulation && (
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-lg bg-background/40 p-2"><p className="text-muted-foreground">Current</p><p className="text-foreground">{simulation.before.high_risk_hotspots} high-risk</p></div>
                <div className="rounded-lg bg-emerald-500/10 p-2"><p className="text-muted-foreground">Predicted</p><p className="text-foreground">{simulation.after.high_risk_hotspots} high-risk</p></div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="glass p-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-semibold ${accent}`}>{value}</p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground font-medium text-right">{value}</span>
    </div>
  )
}

function BriefingTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon} {label}</div>
      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  )
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-foreground">
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </div>
  )
}
