import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  BrainCircuit,
  Database,
  Download,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/lib/api'
import type { ForecastData, Hotspot, TrainingCenterData, Violation } from '@/lib/api'
import { PageHeader, Skeleton } from '@/components/ui'
import MapMyIndiaMap, { type MapLayerMode } from '@/components/MapMyIndiaMap'
import { heatmapColorFromIntensity, normalizeScore } from '@/lib/utils'

const formatMetricValue = (value: number | null | undefined, digits = 3) => {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return Number(value).toFixed(digits)
}

const formatDate = (value: string | null | undefined) => {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

const getModelScore = (model: TrainingCenterData['registry'][number]) => {
  if (model.model_type?.toLowerCase().includes('forecast')) {
    if (model.rmse !== null && model.rmse !== undefined) return 1 - Math.min(1, model.rmse / 1000)
    return model.accuracy ?? model.f1_score ?? 0
  }
  if (model.model_type?.toLowerCase().includes('cluster') || model.model_type?.toLowerCase().includes('hotspot')) {
    return model.silhouette_score ?? model.accuracy ?? model.f1_score ?? 0
  }
  return model.accuracy ?? model.f1_score ?? model.precision ?? 0
}

const getPerformanceMetrics = (model: TrainingCenterData['registry'][number]) => {
  const type = (model.model_type || '').toLowerCase()
  if (type.includes('forecast')) {
    return [
      { label: 'RMSE', value: model.rmse },
      { label: 'MAE', value: model.mae },
      { label: 'MAPE', value: model.mape },
    ]
  }
  if (type.includes('cluster') || type.includes('hotspot')) {
    return [
      { label: 'Clusters', value: model.cluster_count },
      { label: 'Noise Points', value: model.noise_count },
      { label: 'Silhouette Score', value: model.silhouette_score },
    ]
  }
  return [
    { label: 'Accuracy', value: model.accuracy },
    { label: 'Precision', value: model.precision },
    { label: 'Recall', value: model.recall },
    { label: 'F1 Score', value: model.f1_score },
  ]
}

const getRiskColor = (impact: string) => {
  const normalized = (impact || '').toLowerCase()
  if (normalized.includes('critical') || normalized === 'red') return '#ef4444'
  if (normalized.includes('high') || normalized === 'orange') return '#f97316'
  if (normalized.includes('medium') || normalized === 'yellow') return '#eab308'
  return '#22c55e'
}

export default function TrainingCenterPage() {
  const [data, setData] = useState<TrainingCenterData | null>(null)
  const [forecast, setForecast] = useState<ForecastData | null>(null)
  const [hotspots, setHotspots] = useState<Hotspot[]>([])
  const [violations, setViolations] = useState<Violation[]>([])
  const [loading, setLoading] = useState(true)
  const [training, setTraining] = useState(false)
  const [trainingError, setTrainingError] = useState<string | null>(null)
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null)
  const [selectedHotspot, setSelectedHotspot] = useState<Hotspot | null>(null)
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>('vector')

  const loadTrainingCenter = async () => {
    setLoading(true)
    try {
      const [trainingData, forecastData, hotspotData] = await Promise.all([
        api.getTrainingCenter(),
        api.getForecast(),
        api.getHotspots(),
      ])
      const violationData = await api.getViolations({ limit: 1200 })
      setData(trainingData)
      setForecast(forecastData)
      setHotspots(hotspotData)
      setViolations(violationData)
      if (hotspotData.length) {
        setSelectedHotspot(hotspotData[0])
      }
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTrainingCenter()
  }, [])

  const registryModels = data?.registry ?? []
  const metricModels = data?.models ?? []
  const scientific = data?.scientific_validation
  const hasTrainingData = Boolean(data && (metricModels.length > 0 || registryModels.length > 0))

  const sortedRegistry = useMemo(() => {
    return [...registryModels].sort((a, b) => {
      const aTime = a.last_trained ? new Date(a.last_trained).getTime() : 0
      const bTime = b.last_trained ? new Date(b.last_trained).getTime() : 0
      return bTime - aTime
    })
  }, [registryModels])

  useEffect(() => {
    if (!selectedModelId && registryModels.length > 0) {
      setSelectedModelId(registryModels[0].id)
    }
  }, [selectedModelId, registryModels])

  const selectedModel = useMemo(() => {
    if (!sortedRegistry.length) return null
    const chosen = sortedRegistry.find(model => model.id === selectedModelId) || sortedRegistry[0]
    return chosen
  }, [selectedModelId, sortedRegistry])

  const bestModel = useMemo(() => {
    if (!sortedRegistry.length) return null
    return [...sortedRegistry].sort((a, b) => getModelScore(b) - getModelScore(a))[0]
  }, [sortedRegistry])

  const topRegistryModel = sortedRegistry[0]

  const latestModelVersion = topRegistryModel?.dataset_version || (topRegistryModel ? `v${sortedRegistry.length}` : '—')

  const forecastChartData = useMemo(() => {
    return (forecast?.daily_forecast || []).map(item => ({
      date: new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      predicted: item.predicted_volume,
      lower: item.lower_bound,
      upper: item.upper_bound,
    }))
  }, [forecast])

  const avgForecast = useMemo(() => {
    const values = forecastChartData.map(item => item.predicted)
    if (!values.length) return 0
    return values.reduce((sum, value) => sum + value, 0) / values.length
  }, [forecastChartData])

  const forecastSummaryCards = useMemo(() => {
    const tomorrow = forecast?.daily_forecast?.[0]
    const weekly = forecast?.daily_forecast?.slice(0, 7) || []
    const weeklyTotal = weekly.reduce((sum, item) => sum + item.predicted_volume, 0)
    const thirtyDayEstimate = Math.round((avgForecast || 0) * 30)
    return [
      {
        label: 'Tomorrow',
        value: tomorrow ? `${Math.round(tomorrow.predicted_volume)}` : '—',
        note: tomorrow ? `${tomorrow.lower_bound.toFixed(0)}–${tomorrow.upper_bound.toFixed(0)} range` : 'No forecast yet',
      },
      {
        label: '7-Day Forecast',
        value: weekly.length ? `${Math.round(weeklyTotal)}` : '—',
        note: `${weekly.length} forecast points`,
      },
      {
        label: '30-Day Projection',
        value: `${thirtyDayEstimate}`,
        note: 'Scaled from current forecast trend',
      },
      {
        label: 'Confidence',
        value: forecast?.model_info?.confidence_level || '—',
        note: forecast?.model_info?.method || 'Model confidence',
      },
    ]
  }, [forecast, avgForecast])

  const historyData = useMemo(() => {
    return sortedRegistry.map((model, index) => ({
      name: model.model_name,
      version: model.dataset_version || `v${index + 1}`,
      score: getModelScore(model),
      date: model.last_trained || model.created_at || '',
    }))
  }, [sortedRegistry])

  const accuracyTrend = useMemo(() => {
    return sortedRegistry.map((model) => ({
      name: model.model_name,
      accuracy: model.accuracy ?? 0,
      date: model.last_trained || model.created_at || '',
    }))
  }, [sortedRegistry])

  const forecastErrorTrend = useMemo(() => {
    return sortedRegistry
      .filter(model => (model.model_type || '').toLowerCase().includes('forecast'))
      .map((model) => ({
        name: model.model_name,
        rmse: model.rmse ?? 0,
        mae: model.mae ?? 0,
        mape: model.mape ?? 0,
        date: model.last_trained || model.created_at || '',
      }))
  }, [sortedRegistry])

  const mapCenter = useMemo(() => {
    if (selectedHotspot) return [selectedHotspot.latitude, selectedHotspot.longitude] as [number, number]
    if (hotspots.length) return [hotspots[0].latitude, hotspots[0].longitude] as [number, number]
    return [12.9716, 77.5946] as [number, number]
  }, [selectedHotspot, hotspots])

  const clusterCircles = useMemo(() => {
    if (!hotspots.length) return []

    const scores = hotspots.map((hotspot) => hotspot.congestion_impact)
    const minScore = Math.min(...scores)
    const maxScore = Math.max(...scores)

    return hotspots.map((hotspot) => {
      const normalized = normalizeScore(hotspot.congestion_impact, minScore, maxScore)
      const color = heatmapColorFromIntensity(normalized)
      return {
        id: `training-cluster-${hotspot.rank}`,
        center: [hotspot.latitude, hotspot.longitude] as [number, number],
        radius: Math.round(16 + normalized * 10 + Math.min(10, hotspot.total_violations / 90)),
        color,
        fillColor: color,
        fillOpacity: 0.22 + normalized * 0.2,
        weight: normalized > 0.8 ? 2 : 1,
        intensity: normalized,
        kind: 'cluster' as const,
        minZoom: 8,
        maxZoom: 11,
        onClick: () => setSelectedHotspot(hotspot),
      }
    })
  }, [hotspots])

  const hotspotCircles = useMemo(() => {
    if (!hotspots.length) return []

    const densityScores = hotspots.map((hotspot) => hotspot.density_score)
    const riskScores = hotspots.map((hotspot) => hotspot.risk_score)
    const priorityScores = hotspots.map((hotspot) => hotspot.priority_score)
    const minScore = Math.min(...densityScores, ...riskScores, ...priorityScores)
    const maxScore = Math.max(...densityScores, ...riskScores, ...priorityScores)

    return hotspots.map((hotspot) => {
      const score = hotspot.priority_score * 0.45 + hotspot.risk_score * 0.35 + hotspot.density_score * 0.2
      const normalized = normalizeScore(score, minScore, maxScore)
      const color = heatmapColorFromIntensity(normalized)
      return {
        id: `training-hotspot-${hotspot.rank}`,
        center: [hotspot.latitude, hotspot.longitude] as [number, number],
        radius: Math.round(10 + normalized * 14 + Math.min(8, hotspot.total_violations / 120)),
        color,
        fillColor: color,
        fillOpacity: 0.28 + normalized * 0.28,
        weight: normalized > 0.75 ? 2 : 1,
        intensity: normalized,
        kind: 'hotspot' as const,
        minZoom: 12,
        maxZoom: 14,
        onClick: () => setSelectedHotspot(hotspot),
      }
    })
  }, [hotspots])

  const streetViolationCircles = useMemo(() => {
    if (!violations.length) return []

    return violations.slice(0, 600).map((violation, index) => ({
      id: `training-violation-${violation.id || index}`,
      center: [violation.latitude, violation.longitude] as [number, number],
      radius: 4,
      color: '#60a5fa',
      fillColor: '#60a5fa',
      fillOpacity: 0.42,
      weight: 0,
      intensity: 0.18,
      kind: 'violation' as const,
      minZoom: 15,
      maxZoom: 20,
    }))
  }, [violations])

  const mapCircles = useMemo(() => {
    return [...clusterCircles, ...hotspotCircles, ...streetViolationCircles]
  }, [clusterCircles, hotspotCircles, streetViolationCircles])

  const handleRunTraining = async () => {
    setTraining(true)
    setTrainingError(null)
    try {
      await api.runTraining()
      await loadTrainingCenter()
    } catch (error) {
      console.error(error)
      setTrainingError(error instanceof Error ? error.message : 'Training failed')
    } finally {
      setTraining(false)
    }
  }

  const handleExportReport = async () => {
    try {
      const response = await fetch('/api/export/report')
      if (!response.ok) throw new Error('Failed to export report')
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'parkwise_model_evaluation_report.pdf'
      link.click()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error(error)
    }
  }

  if (loading) return <div><PageHeader title="Training Center" /><Skeleton className="h-96" /></div>

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <PageHeader title="Training Center" subtitle="AI operations dashboard for dataset health, model performance, and retraining readiness" />
        <button
          type="button"
          onClick={handleRunTraining}
          disabled={training}
          className="inline-flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm font-medium text-sky-200 transition hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${training ? 'animate-spin' : ''}`} />
          {training ? 'Training…' : 'Run Training'}
        </button>
      </div>

      {trainingError && (
        <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
          {trainingError}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Best Model</p>
              <p className="text-2xl font-bold text-sky-400">{bestModel ? bestModel.model_name : '—'}</p>
              <p className="text-xs text-muted-foreground mt-1">{bestModel ? `${formatMetricValue(getModelScore(bestModel))} score` : 'No trained models yet'}</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Latest Version</p>
              <p className="text-2xl font-bold text-foreground">{latestModelVersion}</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Trained Models</p>
              <p className="text-2xl font-bold text-emerald-400">{sortedRegistry.length}</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Forecast Count</p>
              <p className="text-2xl font-bold text-violet-400">{forecast?.daily_forecast.length || 0}</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Hotspots</p>
              <p className="text-2xl font-bold text-orange-400">{hotspots.length}</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Last Training</p>
              <p className="text-sm font-semibold text-foreground">{formatDate(topRegistryModel?.last_trained || data.operations.last_model_update)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass p-6 xl:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <Database className="w-5 h-5 text-sky-400" />
                <h3 className="text-lg font-semibold text-foreground">Dataset Health</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                <div className="rounded-lg bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Coverage Window</p>
                  <p className="text-sm font-medium text-foreground">{data.dataset_summary.date_range.start || 'N/A'} → {data.dataset_summary.date_range.end || 'N/A'}</p>
                </div>
                <div className="rounded-lg bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Active Stations</p>
                  <p className="text-sm font-medium text-foreground">{data.dataset_summary.station_distribution.length}</p>
                </div>
                <div className="rounded-lg bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Peak Hour</p>
                  <p className="text-sm font-medium text-foreground">{data.dataset_summary.hour_distribution[0]?.hour ?? 0}:00</p>
                </div>
              </div>
              <div className="space-y-3">
                {data.dataset_summary.preview_rows.map(row => (
                  <div key={row.id} className="rounded-lg bg-background/40 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-foreground">{row.violation_type || 'Unknown violation'}</p>
                      <span className="text-xs text-muted-foreground">{row.validation_status || 'Pending'}</span>
                    </div>
                    <p className="text-muted-foreground mt-1">{row.police_station || 'No station'} · {row.junction_name || 'Unknown junction'}</p>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="glass p-6">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-5 h-5 text-violet-400" />
                <h3 className="text-lg font-semibold text-foreground">Operations Snapshot</h3>
              </div>
              <div className="space-y-3">
                <div className="rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-sm">
                  <p className="text-muted-foreground">Model status</p>
                  <p className="font-medium text-foreground">{data.operations.model_status}</p>
                </div>
                {data.operations.recommended_actions.map((action, idx) => (
                  <div key={idx} className="rounded-lg bg-background/40 p-3 text-sm">
                    <p className="text-foreground">{action}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="glass p-6">
              <div className="flex items-center gap-2 mb-4">
                <BrainCircuit className="w-5 h-5 text-emerald-400" />
                <h3 className="text-lg font-semibold text-foreground">Forecast Intelligence</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-4">
                {forecastSummaryCards.map(card => (
                  <div key={card.label} className="rounded-lg bg-background/40 p-3">
                    <p className="text-xs text-muted-foreground">{card.label}</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{card.value}</p>
                    <p className="text-xs text-muted-foreground mt-1">{card.note}</p>
                  </div>
                ))}
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={forecastChartData}>
                    <defs>
                      <linearGradient id="forecastFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                    <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="predicted" stroke="#38bdf8" fill="url(#forecastFill)" strokeWidth={2} />
                    <Line type="monotone" dataKey="lower" stroke="#94a3b8" strokeDasharray="5 5" />
                    <Line type="monotone" dataKey="upper" stroke="#f59e0b" strokeDasharray="5 5" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="glass p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-violet-400" />
                <h3 className="text-lg font-semibold text-foreground">Hotspot Intelligence</h3>
              </div>
              <div className="space-y-3">
                {hotspots.slice(0, 5).map(hotspot => (
                  <button
                    key={hotspot.rank}
                    type="button"
                    onClick={() => setSelectedHotspot(hotspot)}
                    className={`w-full rounded-lg border p-3 text-left transition ${
                      selectedHotspot?.rank === hotspot.rank
                        ? 'border-sky-500/40 bg-sky-500/10'
                        : 'border-transparent bg-background/40 hover:border-sky-500/20 hover:bg-background/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-foreground">#{hotspot.rank} {hotspot.junction_name || hotspot.police_station || 'Cluster Zone'}</p>
                        <p className="text-xs text-muted-foreground">{hotspot.police_station || 'Unknown station'}</p>
                      </div>
                      <span className="text-xs font-semibold" style={{ color: getRiskColor(hotspot.impact_category) }}>
                        {hotspot.impact_category}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                      <span>Risk {hotspot.risk_score.toFixed(1)}</span>
                      <span>Density {hotspot.density_score.toFixed(1)}</span>
                      <span>Impact {hotspot.priority_score.toFixed(1)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass p-6">
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="w-5 h-5 text-emerald-400" />
              <h3 className="text-lg font-semibold text-foreground">Hotspot Map</h3>
            </div>
            <div className="h-104 overflow-hidden rounded-xl border border-border">
              <MapMyIndiaMap
                center={mapCenter}
                zoom={11}
                circles={mapCircles}
                layerMode={mapLayerMode}
                onLayerModeChange={setMapLayerMode}
                className="h-full w-full"
              />
            </div>
            {selectedHotspot && (
              <div className="mt-4 rounded-xl bg-background/40 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Selected hotspot</p>
                    <h4 className="text-lg font-semibold text-foreground">{selectedHotspot.junction_name || selectedHotspot.police_station || 'Cluster Zone'}</h4>
                  </div>
                  <span className="rounded-full px-3 py-1 text-xs font-medium" style={{ background: `${getRiskColor(selectedHotspot.impact_category)}22`, color: getRiskColor(selectedHotspot.impact_category) }}>
                    {selectedHotspot.impact_category}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Rank</p>
                    <p className="font-medium text-foreground">#{selectedHotspot.rank}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Risk Score</p>
                    <p className="font-medium text-foreground">{selectedHotspot.risk_score.toFixed(1)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Density</p>
                    <p className="font-medium text-foreground">{selectedHotspot.density_score.toFixed(1)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Forecast Impact</p>
                    <p className="font-medium text-foreground">{selectedHotspot.priority_score.toFixed(1)}</p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{selectedHotspot.suggested_action || 'Deploy teams based on the current risk profile.'}</p>
              </div>
            )}
          </motion.div>

          {scientific && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }} className="glass p-6 xl:col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-sky-400" />
                    <h3 className="text-lg font-semibold text-foreground">Model Benchmark Center</h3>
                  </div>
                  <span className="rounded-full bg-sky-500/10 px-3 py-1 text-xs text-sky-200">Winner: {scientific.benchmark_models.find(item => item.is_winner)?.model || '—'}</span>
                </div>
                <div className="overflow-hidden rounded-xl border border-border">
                  <table className="w-full text-sm">
                    <thead className="bg-background/50 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left">Model</th>
                        <th className="px-3 py-2 text-left">Family</th>
                        <th className="px-3 py-2 text-left">Accuracy</th>
                        <th className="px-3 py-2 text-left">RMSE</th>
                        <th className="px-3 py-2 text-left">MAE</th>
                        <th className="px-3 py-2 text-left">MAPE</th>
                        <th className="px-3 py-2 text-left">Training Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scientific.benchmark_models.map(item => (
                        <tr key={item.model} className="border-t border-border">
                          <td className="px-3 py-2 font-medium text-foreground">{item.model}</td>
                          <td className="px-3 py-2 text-muted-foreground">{item.family}</td>
                          <td className="px-3 py-2 text-emerald-300">{formatMetricValue(item.accuracy)}</td>
                          <td className="px-3 py-2">{formatMetricValue(item.rmse)}</td>
                          <td className="px-3 py-2">{formatMetricValue(item.mae)}</td>
                          <td className="px-3 py-2">{formatMetricValue(item.mape)}</td>
                          <td className="px-3 py-2 text-muted-foreground">{item.training_time}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }} className="glass p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Activity className="w-5 h-5 text-violet-400" />
                  <h3 className="text-lg font-semibold text-foreground">Cross Validation</h3>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-background/40 p-3">
                    <p className="text-xs text-muted-foreground">Mean Score</p>
                    <p className="mt-1 text-xl font-semibold text-foreground">{formatMetricValue(scientific.cross_validation.mean_score)}</p>
                  </div>
                  <div className="rounded-lg bg-background/40 p-3">
                    <p className="text-xs text-muted-foreground">Std Dev</p>
                    <p className="mt-1 text-xl font-semibold text-foreground">{formatMetricValue(scientific.cross_validation.std_dev)}</p>
                  </div>
                  <div className="rounded-lg bg-background/40 p-3 col-span-2">
                    <p className="text-xs text-muted-foreground">Stability Score</p>
                    <p className="mt-1 text-xl font-semibold text-emerald-300">{formatMetricValue(scientific.cross_validation.stability_score)}</p>
                  </div>
                </div>
              </motion.div>
            </div>
          )}

          {scientific && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.26 }} className="glass p-6">
                <div className="flex items-center gap-2 mb-4">
                  <BrainCircuit className="w-5 h-5 text-amber-400" />
                  <h3 className="text-lg font-semibold text-foreground">Explainability</h3>
                </div>
                <div className="space-y-3">
                  {scientific.explainability.top_features.map((feature) => (
                    <div key={feature.feature} className="rounded-lg bg-background/40 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-foreground">{feature.feature}</span>
                        <span className="text-xs text-muted-foreground">{feature.contribution}%</span>
                      </div>
                      <div className="mt-2 h-2 rounded-full bg-background/50">
                        <div className="h-2 rounded-full bg-linear-to-r from-sky-500 to-violet-500" style={{ width: `${feature.contribution}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="glass p-6">
                <div className="flex items-center gap-2 mb-4">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-lg font-semibold text-foreground">Confidence & Drift</h3>
                </div>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div className="rounded-lg bg-background/40 p-3">
                    <p className="text-xs text-muted-foreground">Prediction Confidence</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{formatMetricValue(scientific.confidence_analysis.prediction_confidence)}</p>
                  </div>
                  <div className="rounded-lg bg-background/40 p-3">
                    <p className="text-xs text-muted-foreground">Forecast Confidence</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{formatMetricValue(scientific.confidence_analysis.forecast_confidence)}</p>
                  </div>
                  <div className="rounded-lg bg-background/40 p-3">
                    <p className="text-xs text-muted-foreground">Hotspot Confidence</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{formatMetricValue(scientific.confidence_analysis.hotspot_confidence)}</p>
                  </div>
                  <div className="rounded-lg bg-background/40 p-3">
                    <p className="text-xs text-muted-foreground">Uncertainty Range</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{formatMetricValue(scientific.confidence_analysis.uncertainty_range.lower)}–{formatMetricValue(scientific.confidence_analysis.uncertainty_range.upper)}</p>
                  </div>
                </div>
                <div className="space-y-2">
                  {scientific.drift_monitoring.alerts.map((alert, index) => (
                    <div key={`${alert}-${index}`} className="rounded-lg border border-border bg-background/40 p-2 text-sm text-foreground">{alert}</div>
                  ))}
                </div>
              </motion.div>
            </div>
          )}

          {scientific && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.34 }} className="glass p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-violet-400" />
                    <h3 className="text-lg font-semibold text-foreground">Leaderboard</h3>
                  </div>
                  <span className="text-xs text-muted-foreground">Ranked by score</span>
                </div>
                <div className="space-y-2">
                  {scientific.leaderboard.map((entry, index) => (
                    <div key={entry.model} className="flex items-center justify-between rounded-lg bg-background/40 px-3 py-2">
                      <span className="text-sm text-foreground">#{index + 1} {entry.model}</span>
                      <span className="text-sm font-semibold text-emerald-300">{formatMetricValue(entry.score)}</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 }} className="glass p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Download className="w-5 h-5 text-sky-400" />
                    <h3 className="text-lg font-semibold text-foreground">Scientific Report</h3>
                  </div>
                  <button type="button" onClick={handleExportReport} className="inline-flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm text-sky-200 hover:bg-sky-500/20">
                    <Download className="w-4 h-4" /> Export PDF
                  </button>
                </div>
                <div className="space-y-2 text-sm">
                  <p><span className="text-muted-foreground">Dataset Size:</span> {scientific.report.dataset_size.toLocaleString()}</p>
                  <p><span className="text-muted-foreground">Best Model:</span> {scientific.report.best_model || '—'}</p>
                  <p><span className="text-muted-foreground">Mean Score:</span> {formatMetricValue(scientific.report.validation_results.mean_score)}</p>
                  <p><span className="text-muted-foreground">Stability:</span> {formatMetricValue(scientific.report.validation_results.stability_score)}</p>
                  <p className="text-muted-foreground">{scientific.report.summary}</p>
                </div>
              </motion.div>
            </div>
          )}

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="glass p-6">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="text-lg font-semibold text-foreground">Detailed Model Metrics</h3>
            </div>
            {selectedModel ? (
              <div className="space-y-6">
                <div className="rounded-xl border border-sky-500/20 bg-background/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Selected Model</p>
                      <h4 className="text-xl font-semibold text-foreground">{selectedModel.model_name}</h4>
                    </div>
                    {bestModel?.id === selectedModel.id && (
                      <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">Best Performing Model</span>
                    )}
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Model Type</p>
                      <p className="text-sm font-medium text-foreground">{selectedModel.model_type || 'Unknown'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Version</p>
                      <p className="text-sm font-medium text-foreground">{selectedModel.dataset_version || 'v1'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Training Date</p>
                      <p className="text-sm font-medium text-foreground">{formatDate(selectedModel.last_trained || selectedModel.created_at)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Dataset Used</p>
                      <p className="text-sm font-medium text-foreground">{selectedModel.dataset_version || 'Primary dataset'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Records Used</p>
                      <p className="text-sm font-medium text-foreground">{selectedModel.dataset_size?.toLocaleString() || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Training Duration</p>
                      <p className="text-sm font-medium text-foreground">{selectedModel.training_duration || '—'}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {getPerformanceMetrics(selectedModel).map(metric => (
                    <div key={metric.label} className="rounded-lg bg-background/40 p-3">
                      <p className="text-xs text-muted-foreground">{metric.label}</p>
                      <p className="mt-1 text-lg font-semibold text-foreground">{formatMetricValue(metric.value)}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <div className="rounded-xl bg-background/40 p-4">
                    <p className="text-sm font-medium text-foreground mb-3">Training History</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={historyData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                          <XAxis dataKey="version" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                          <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                          <Tooltip />
                          <Line type="monotone" dataKey="score" stroke="#38bdf8" strokeWidth={2} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="rounded-xl bg-background/40 p-4">
                    <p className="text-sm font-medium text-foreground mb-3">Model Version Comparison</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={historyData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                          <XAxis dataKey="version" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                          <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="score" fill="#22c55e" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <div className="rounded-xl bg-background/40 p-4">
                    <p className="text-sm font-medium text-foreground mb-3">Accuracy Trend</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={accuracyTrend}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                          <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                          <YAxis domain={[0, 1]} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                          <Tooltip />
                          <Line type="monotone" dataKey="accuracy" stroke="#a78bfa" strokeWidth={2} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="rounded-xl bg-background/40 p-4">
                    <p className="text-sm font-medium text-foreground mb-3">Forecast Error Trend</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={forecastErrorTrend}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" />
                          <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                          <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                          <Tooltip />
                          <Line type="monotone" dataKey="rmse" stroke="#fb7185" strokeWidth={2} />
                          <Line type="monotone" dataKey="mae" stroke="#fbbf24" strokeWidth={2} />
                          <Line type="monotone" dataKey="mape" stroke="#60a5fa" strokeWidth={2} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-background/40 p-3 text-sm text-muted-foreground">
                No model metrics have been recorded yet.
              </div>
            )}
          </motion.div>
        </div>
      )}
    </div>
  )
}
