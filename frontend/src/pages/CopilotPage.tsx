import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Bot,
  Sparkles,
  Building2,
  MapPin,
  Send,
  BrainCircuit,
  ChevronRight,
} from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { api } from '@/lib/api'
import type {
  AlertsData,
  AnalyticsDashboardData,
  CameraCenterData,
  CommandCenterData,
  CopilotInsightsData,
  EvidenceData,
  ForecastData,
  Hotspot,
  ModelMetricsData,
  Violation,
} from '@/lib/api'
import { PageHeader, Skeleton } from '@/components/ui'

type Message = {
  role: 'assistant' | 'user'
  content: string
  meta?: string[]
}

type IntentType =
  | 'hotspot-analysis'
  | 'forecast-analysis'
  | 'violation-analysis'
  | 'officer-deployment'
  | 'camera-recommendations'
  | 'evidence-search'
  | 'model-performance'
  | 'executive-summary'
  | 'general-intelligence'

const suggestedQuestions = [
  'Which hotspot is most critical?',
  'What violations increased this week?',
  'Which area needs more officers?',
  'What will happen tomorrow?',
  'Show evidence related to KA01AB1234',
  'Which camera is generating most detections?',
]

function formatHour(hour: number | undefined) {
  if (hour === undefined || hour === null) return 'N/A'
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const normalized = hour % 12 || 12
  return `${normalized}:00 ${suffix}`
}

function titleCase(value: string) {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export default function CopilotPage() {
  const { role } = useApp()
  const [data, setData] = useState<CopilotInsightsData | null>(null)
  const [analytics, setAnalytics] = useState<AnalyticsDashboardData | null>(null)
  const [commandCenter, setCommandCenter] = useState<CommandCenterData | null>(null)
  const [alerts, setAlerts] = useState<AlertsData | null>(null)
  const [forecast, setForecast] = useState<ForecastData | null>(null)
  const [hotspots, setHotspots] = useState<Hotspot[]>([])
  const [violations, setViolations] = useState<Violation[]>([])
  const [evidenceData, setEvidenceData] = useState<EvidenceData | null>(null)
  const [models, setModels] = useState<ModelMetricsData | null>(null)
  const [cameraCenter, setCameraCenter] = useState<CameraCenterData | null>(null)
  const [loading, setLoading] = useState(true)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [contextMemory, setContextMemory] = useState<string[]>([])

  useEffect(() => {
    const loadData = async () => {
      try {
        const [copilot, commandData, alertsData, forecastData] = await Promise.all([
          api.getCopilotInsights(),
          api.getCommandCenter(),
          api.getAlerts(),
          api.getForecast(),
        ])
        setData(copilot)
        setCommandCenter(commandData)
        setAlerts(alertsData)
        setForecast(forecastData)

        setMessages([
          {
            role: 'assistant',
            content: 'I am reviewing the latest hotspot and forecast signals now.',
            meta: ['Live intelligence loaded'],
          },
        ])
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const assistantSignals = useMemo(() => {
    const topHotspot = hotspots[0] ?? data?.summary.top_hotspots?.[0] ?? null
    const topStation = analytics?.station_analytics?.[0] ?? null
    const topViolation = data?.summary.top_violation_types?.[0] ?? analytics?.violation_type_analytics?.[0] ?? null
    const liveDetections = [...(cameraCenter?.detections || [])].sort((a, b) => b.confidence - a.confidence)
    const topCamera = liveDetections[0]
    const peakHour = forecast?.peak_hours?.[0]?.hour ?? commandCenter?.traffic_intelligence?.forecasted_peak_hour ?? undefined

    return {
      topHotspot,
      topStation,
      topViolation,
      topCamera,
      liveDetections,
      peakHour,
      riskTrend: data?.summary.risk_trend ?? forecast?.daily_forecast?.[0] ? 'rising' : 'stable',
      latestModel: models?.models?.[0],
    }
  }, [analytics, cameraCenter, commandCenter, data, forecast, hotspots, models])

  const intentLexicon = useMemo(() => ({
    'hotspot-analysis': ['hotspot', 'critical', 'rank', 'ranked', 'risk zone', 'junction', 'priority', 'most critical', 'why is'],
    'forecast-analysis': ['forecast', 'tomorrow', 'predict', 'prediction', 'expected', 'trend', 'what will happen', 'next day'],
    'violation-analysis': ['violation', 'violations', 'increasing', 'trend', 'helmet', 'parking', 'last week', 'last month', 'most common'],
    'officer-deployment': ['officer', 'deploy', 'patrol', 'where should', 'resource', 'coverage', 'station needs', 'team'],
    'camera-recommendations': ['camera', 'detection', 'feed', 'camera is', 'live incident', 'most detections'],
    'evidence-search': ['evidence', 'vehicle', 'vehicle number', 'plate', 'related to', 'show evidence', 'ocr', 'image'],
    'model-performance': ['model', 'accuracy', 'precision', 'recall', 'f1', 'metrics', 'performance', 'confidence'],
    'executive-summary': ['summarize', 'summary', 'executive', 'report', 'briefing', 'city status', 'daily enforcement'],
    'general-intelligence': ['status', 'congestion', 'traffic', 'why is congestion', 'overall', 'city'],
  }), [])

  const classifyIntent = (question: string): { intent: IntentType; confidence: number } => {
    const value = question.toLowerCase()
    const scores = Object.entries(intentLexicon).map(([intent, tokens]) => {
      const score = tokens.reduce((total, token) => total + (value.includes(token) ? 1 : 0), 0)
      return [intent, score] as const
    })

    const best = scores.reduce((currentBest, candidate) => (candidate[1] > currentBest[1] ? candidate : currentBest), scores[0])
    const confidence = Math.min(0.98, 0.45 + best[1] * 0.13)
    return { intent: best[0] as IntentType, confidence }
  }

  const resolveReference = (question: string) => {
    const normalized = question.toLowerCase()
    if (contextMemory.length === 0) return null
    if (/(there|it|this|that|them|those|he|she|they|the area|the hotspot|the station|the camera|that location)/.test(normalized)) {
      return contextMemory[contextMemory.length - 1]
    }
    return null
  }

  const getSourceCounts = (intent: IntentType) => {
    const counts = {
      hotspots: hotspots.length,
      forecast: (forecast?.daily_forecast?.length || 0) + (forecast?.peak_hours?.length || 0),
      violations: violations.length,
      evidence: evidenceData?.evidence_records?.length || 0,
      models: models?.models?.length || 0,
      cameras: cameraCenter?.cameras?.length || 0,
      analytics: analytics ? 1 : 0,
      command: commandCenter ? 1 : 0,
    }

    const selected = new Set<string>()
    if (intent === 'hotspot-analysis' || intent === 'officer-deployment' || intent === 'executive-summary' || intent === 'general-intelligence') selected.add('hotspots')
    if (intent === 'forecast-analysis' || intent === 'officer-deployment' || intent === 'executive-summary' || intent === 'general-intelligence') selected.add('forecast')
    if (intent === 'violation-analysis' || intent === 'officer-deployment' || intent === 'executive-summary' || intent === 'general-intelligence') selected.add('violations')
    if (intent === 'evidence-search' || intent === 'camera-recommendations') selected.add('evidence')
    if (intent === 'camera-recommendations' || intent === 'executive-summary' || intent === 'general-intelligence') selected.add('cameras')
    if (intent === 'model-performance' || intent === 'executive-summary') selected.add('models')
    if (intent === 'executive-summary' || intent === 'general-intelligence') selected.add('command')
    if (intent === 'general-intelligence' || intent === 'executive-summary' || intent === 'violation-analysis') selected.add('analytics')

    return selected
  }

  const buildAnswer = (question: string) => {
    const { intent, confidence } = classifyIntent(question)
    const reference = resolveReference(question)
    const baseHotspot = assistantSignals.topHotspot
    const baseStation = assistantSignals.topStation
    const baseCamera = assistantSignals.topCamera
    const sourceSet = getSourceCounts(intent)
    const recordsUsed = Array.from(sourceSet).reduce((sum, key) => sum + (key === 'hotspots' ? hotspots.length : key === 'forecast' ? (forecast?.daily_forecast?.length || 0) + (forecast?.peak_hours?.length || 0) : key === 'violations' ? violations.length : key === 'evidence' ? (evidenceData?.evidence_records?.length || 0) : key === 'models' ? (models?.models?.length || 0) : key === 'cameras' ? (cameraCenter?.cameras?.length || 0) : key === 'analytics' ? 1 : key === 'command' ? 1 : 0), 0)
    const freshness = commandCenter?.traffic_intelligence ? 'Live' : forecast?.daily_forecast ? 'Recent' : 'Cached'
    const hotspotName = baseHotspot?.junction_name || baseHotspot?.police_station || 'the leading hotspot'
    const hotspotLabelText = reference || hotspotName

    let response = ''

    switch (intent) {
      case 'hotspot-analysis': {
        const hotspot = baseHotspot
        const riskScore = hotspot?.risk_score ?? hotspot?.priority_score ?? 0
        const scoreText = typeof riskScore === 'number' ? riskScore.toFixed(1) : 'N/A'
        const density = hotspot?.total_violations ?? 0
        response = `${hotspotLabelText} is the current top priority hotspot with ${density} recorded violations and a risk score of ${scoreText}. ${hotspot?.suggested_action ? `Recommended action: ${hotspot.suggested_action}.` : ''}`
        break
      }
      case 'forecast-analysis': {
        const forecastedPeak = forecast?.daily_forecast?.[0]
        const nextPeak = forecast?.peak_hours?.[0]
        response = `The latest forecast indicates ${forecastedPeak?.predicted_volume ?? 0} expected violations on the next review window${nextPeak ? `, with peak activity around ${formatHour(nextPeak.hour)}.` : '.'} The strongest forward signal is ${data?.summary.predicted_next_risk_zone || 'the current lead risk zone'}.`
        break
      }
      case 'violation-analysis': {
        const topType = assistantSignals.topViolation
        const recordCount = topType?.count ?? violations.length
        response = `${topType?.type || 'The dominant violation pattern'} is the most frequent issue in the current dataset, with ${recordCount} related records. Review the matching locations and camera feeds to confirm whether the pattern is spreading.`
        break
      }
      case 'officer-deployment': {
        const station = baseStation?.station || 'the highest-risk station'
        const deploymentZone = hotspotLabelText
        const peak = formatHour(assistantSignals.peakHour)
        response = `Deploy officers to ${deploymentZone} and prioritize ${station} before ${peak}. The current hotspot and forecast signals suggest that additional coverage is needed during the next enforcement window.`
        break
      }
      case 'camera-recommendations': {
        const camera = baseCamera
        response = `${camera?.camera || 'The highest-confidence camera'} is showing the strongest live activity${camera?.confidence ? ` with confidence ${camera.confidence.toFixed(2)}` : ''}. Review that feed first and route evidence triage to the corresponding zone.`
        break
      }
      case 'evidence-search': {
        const query = question.trim()
        const vehicleMatch = evidenceData?.evidence_records?.find((record) =>
          record.vehicle_number?.toLowerCase().includes(query.toLowerCase().replace(/show evidence related to /, '')),
        )
        if (vehicleMatch) {
          response = `Evidence record ${vehicleMatch.id} matches the requested reference. The related vehicle is ${vehicleMatch.vehicle_number}, the likely violation is ${vehicleMatch.violation_type}, and the confidence score is ${vehicleMatch.confidence_score.toFixed(2)}.`
        } else {
          response = `No exact evidence match was found for that reference, but the latest evidence queue shows ${evidenceData?.evidence_records?.length || 0} records available for review.`
        }
        break
      }
      case 'model-performance': {
        const bestModel = assistantSignals.latestModel
        response = `The current model set shows ${models?.models?.length || 0} available models. ${bestModel?.model_name || 'The leading model'} has ${bestModel?.accuracy ? `${(bestModel.accuracy * 100).toFixed(1)}%` : 'reported'} accuracy and should be used as the primary benchmark for operational decisions.`
        break
      }
      case 'executive-summary': {
        const topHotspot = data?.summary.top_hotspots?.[0]
        const topStation = analytics?.station_analytics?.[0]
        const topViolation = data?.summary.top_violation_types?.[0]
        response = `Executive summary: ${topHotspot?.location || 'the top hotspot'} remains the leading enforcement priority with ${topHotspot?.violations ?? 0} violations. ${topStation?.station || 'The busiest station'} is carrying the highest current load, and ${topViolation?.type || 'the main violation pattern'} is the dominant operational signal.`
        break
      }
      default: {
        const liveViolations = commandCenter?.traffic_intelligence?.total_live_violations ?? 0
        const activeCameras = commandCenter?.traffic_intelligence?.active_camera_count ?? 0
        response = `Current operations show ${liveViolations} live violations across ${activeCameras} active cameras. The highest-priority focus is ${hotspotLabelText} based on the latest hotspot and forecast signals.`
      }
    }

    const sourceList = Array.from(sourceSet)
      .map((key) => {
        const labels: Record<string, string> = {
          hotspots: `${hotspots.length} hotspot records`,
          forecast: `${forecast?.daily_forecast?.length || 0} forecast records`,
          violations: `${violations.length} violation records`,
          evidence: `${evidenceData?.evidence_records?.length || 0} evidence records`,
          models: `${models?.models?.length || 0} model records`,
          cameras: `${cameraCenter?.cameras?.length || 0} camera records`,
          analytics: 'dashboard analytics',
          command: 'command-center signals',
        }
        return labels[key]
      })
      .join(', ')

    const meta = [
      `Intent: ${titleCase(intent)}`,
      `Confidence: ${confidence >= 0.8 ? 'High' : confidence >= 0.65 ? 'Medium' : 'Low'}`,
      `Freshness: ${freshness}`,
      `Records used: ${recordsUsed}`,
      `Sources: ${sourceList}`,
    ]

    return {
      response: `${response}\n\nSources:\n- ${sourceList}\n\nConfidence: ${confidence >= 0.8 ? 'High' : confidence >= 0.65 ? 'Medium' : 'Low'}\nData freshness: ${freshness}\nRecords used: ${recordsUsed}`,
      meta,
    }
  }

  const handleAsk = (question?: string) => {
    const prompt = (question || input).trim()
    if (!prompt) return

    const { response, meta } = buildAnswer(prompt)
    setMessages((prev) => [...prev, { role: 'user', content: prompt }])
    setMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        content: response,
        meta,
      },
    ])

    const memoryLabel = prompt.toLowerCase().includes('hotspot')
      ? (assistantSignals.topHotspot?.junction_name || assistantSignals.topHotspot?.police_station || 'top hotspot')
      : prompt.toLowerCase().includes('camera')
        ? (assistantSignals.topCamera?.camera || 'top camera')
        : prompt.toLowerCase().includes('station')
          ? (assistantSignals.topStation?.station || 'top station')
          : ''
    if (memoryLabel) {
      setContextMemory((prev) => (prev.includes(memoryLabel) ? prev : [...prev, memoryLabel]))
    }
    setInput('')
  }

  const generateReport = (variant: 'executive' | 'daily' | 'weekly' | 'hotspot') => {
    const reportMap = {
      executive: 'Generate executive briefing',
      daily: 'Create daily enforcement report',
      weekly: 'Create weekly enforcement report',
      hotspot: 'Analyze hotspot priority zones',
    }
    const reportQuestion = reportMap[variant]
    const { response, meta } = buildAnswer(reportQuestion)
    setMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        content: response,
        meta,
      },
    ])
  }

  if (loading) {
    return (
      <div>
        <PageHeader title="AI Copilot" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  const displayedHotspotViolations = assistantSignals.topHotspot?.total_violations ?? 0

  return (
    <div>
      <PageHeader title="Traffic Intelligence Assistant" subtitle="AI operations analyst for hotspots, forecasts, cameras, and enforcement decisions" />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="glass p-4">
          <p className="text-xs text-muted-foreground">Top hotspot</p>
          <p className="text-lg font-semibold text-foreground">{assistantSignals.topHotspot?.junction_name || assistantSignals.topHotspot?.police_station || 'N/A'}</p>
          <p className="text-xs text-sky-300">{displayedHotspotViolations} violations</p>
        </div>
        <div className="glass p-4">
          <p className="text-xs text-muted-foreground">Peak window</p>
          <p className="text-lg font-semibold text-foreground">{formatHour(assistantSignals.peakHour)}</p>
          <p className="text-xs text-sky-300">{assistantSignals.riskTrend} trend</p>
        </div>
        <div className="glass p-4">
          <p className="text-xs text-muted-foreground">Most loaded station</p>
          <p className="text-lg font-semibold text-foreground">{assistantSignals.topStation?.station || 'N/A'}</p>
          <p className="text-xs text-sky-300">{assistantSignals.topStation?.count ?? 0} records</p>
        </div>
        <div className="glass p-4">
          <p className="text-xs text-muted-foreground">Live camera activity</p>
          <p className="text-lg font-semibold text-foreground">{commandCenter?.traffic_intelligence?.active_camera_count ?? 0}</p>
          <p className="text-xs text-sky-300">{commandCenter?.traffic_intelligence?.total_live_violations ?? 0} live violations</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-6">
        <div className="glass p-4 flex flex-col h-160">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-sky-400" />
              <h3 className="text-lg font-semibold text-foreground">Traffic Intelligence Assistant</h3>
            </div>
            <span className="text-xs text-muted-foreground">Context: {contextMemory.length ? contextMemory.join(' · ') : 'General'} · Role: {role}</span>
          </div>

          <div className="flex-1 overflow-y-auto pr-1 space-y-3">
            {messages.map((msg, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`max-w-[90%] rounded-2xl p-3 ${msg.role === 'user' ? 'ml-auto bg-primary/10 border border-primary/20' : 'bg-background/40 border border-border'}`}
              >
                <p className="text-sm text-foreground whitespace-pre-wrap">{msg.content}</p>
                {msg.meta && <p className="text-[11px] text-muted-foreground mt-2">{msg.meta.join(' · ')}</p>}
              </motion.div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {suggestedQuestions.map((question) => (
              <button
                key={question}
                onClick={() => handleAsk(question)}
                className="rounded-full border border-border bg-background/50 px-3 py-1.5 text-xs text-muted-foreground hover:border-primary/30 hover:text-foreground"
              >
                {question}
              </button>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
              className="flex-1 rounded-xl border border-border bg-background/60 px-4 py-3 text-sm text-foreground outline-none focus:border-primary"
              placeholder="Ask about hotspots, forecasts, cameras, evidence, or officer deployment..."
            />
            <button
              onClick={() => handleAsk()}
              className="inline-flex items-center justify-center rounded-xl bg-linear-to-r from-primary to-accent px-4 py-3 text-sm font-medium text-primary-foreground"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass p-5">
            <div className="flex items-center gap-2 mb-3">
              <BrainCircuit className="w-5 h-5 text-violet-400" />
              <h3 className="text-lg font-semibold text-foreground">AI Reports</h3>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { key: 'executive', label: 'Executive Summary' },
                { key: 'daily', label: 'Daily Briefing' },
                { key: 'weekly', label: 'Weekly Report' },
                { key: 'hotspot', label: 'Hotspot Analysis' },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => generateReport(item.key as 'executive' | 'daily' | 'weekly' | 'hotspot')}
                  className="flex items-center justify-between rounded-lg bg-background/40 px-3 py-2 text-sm text-foreground hover:bg-primary/5"
                >
                  <span>{item.label}</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>

          <div className="glass p-5">
            <div className="flex items-center gap-2 mb-3">
              <Building2 className="w-5 h-5 text-sky-400" />
              <h3 className="text-lg font-semibold text-foreground">Station Load</h3>
            </div>
            <div className="space-y-2">
              {data?.station_load.map((item) => (
                <div key={item.police_station} className="flex items-center justify-between rounded-lg bg-background/40 p-3">
                  <span className="text-sm text-foreground">{item.police_station}</span>
                  <span className="text-xs text-muted-foreground">{item.critical_hotspots} critical · {item.risk_score.toFixed(1)} risk</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass p-5">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-5 h-5 text-violet-400" />
              <h3 className="text-lg font-semibold text-foreground">Executive Brief</h3>
            </div>
            <div className="space-y-2">
              {data?.summary.insights.map((insight, index) => (
                <div key={index} className="flex gap-3 rounded-lg bg-background/40 p-3">
                  <MapPin className="w-4 h-4 text-sky-400 mt-0.5" />
                  <p className="text-sm text-foreground">{insight}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
