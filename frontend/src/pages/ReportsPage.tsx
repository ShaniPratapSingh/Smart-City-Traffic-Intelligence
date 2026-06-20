import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { FileText, Download, Sparkles } from 'lucide-react'
import { api } from '@/lib/api'
import type { SummaryData } from '@/lib/api'
import { PageHeader, Badge, Skeleton } from '@/components/ui'
import { impactBg, formatNumber } from '@/lib/utils'

export default function ReportsPage() {
  const [summary, setSummary] = useState<SummaryData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getSummary().then(setSummary).catch(console.error).finally(() => setLoading(false))
  }, [])

  if (loading) return <div><PageHeader title="Analyst Reports" /><Skeleton className="h-96" /></div>

  return (
    <div>
      <PageHeader title="Analyst Reports" subtitle="Executive summary and exportable intelligence reports" />

      <div className="flex gap-3 mb-6">
        <a href={api.exportPdf()} target="_blank" rel="noreferrer"
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400 text-sm hover:bg-sky-500/20 transition-colors">
          <Download className="w-4 h-4" /> Export PDF Report
        </a>
        <a href={api.exportCsv()} target="_blank" rel="noreferrer"
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-muted border border-border text-foreground text-sm hover:bg-muted/80 transition-colors">
          <Download className="w-4 h-4" /> Export CSV Data
        </a>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass p-6 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-sky-400" />
          <h3 className="text-lg font-semibold text-foreground">Executive Summary</h3>
          {summary && <span className="text-xs text-muted-foreground ml-auto">Generated {new Date(summary.generated_at).toLocaleString()}</span>}
        </div>

        <div className="space-y-3">
          {summary?.insights.map((insight, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className="flex gap-3 p-3 rounded-lg bg-background/30"
            >
              <span className="text-sky-400 font-mono text-sm shrink-0">{String(i + 1).padStart(2, '0')}</span>
              <p className="text-sm text-foreground">{insight}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass p-5">
          <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <FileText className="w-4 h-4 text-sky-400" /> Top Hotspots
          </h3>
          <div className="space-y-3">
            {summary?.top_hotspots.map(h => (
              <div key={h.rank} className="flex items-center justify-between p-3 rounded-lg bg-background/30">
                <div>
                  <p className="text-sm text-foreground">#{h.rank} {h.location !== 'No Junction' ? h.location : h.police_station}</p>
                  <p className="text-xs text-muted-foreground">{h.police_station} · {formatNumber(h.violations)} violations</p>
                </div>
                <div className="text-right">
                  <Badge variant={h.impact.toLowerCase()}>{h.impact}</Badge>
                  <p className="text-xs text-sky-400 mt-1">Score: {h.score.toFixed(0)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-4">Top Violation Types</h3>
            <div className="space-y-2">
              {summary?.top_violation_types.map((vt, i) => (
                <div key={vt.type} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-4">{i + 1}</span>
                  <div className="flex-1">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm text-foreground">{vt.type}</span>
                      <span className="text-xs text-muted-foreground">{formatNumber(vt.count)}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-sky-500 rounded-full"
                        style={{ width: `${(vt.count / (summary.top_violation_types[0]?.count || 1)) * 100}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass p-5">
            <h3 className="font-semibold text-foreground mb-3">Risk Assessment</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Risk Trend</span>
                <span className={`capitalize ${summary?.risk_trend === 'increasing' ? 'text-red-400' : 'text-green-400'}`}>{summary?.risk_trend}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Next Risk Zone</span>
                <span className="text-foreground text-right max-w-[60%] truncate">{summary?.predicted_next_risk_zone}</span>
              </div>
            </div>
            <div className="mt-4 p-3 rounded-lg bg-sky-500/10 border border-sky-500/20">
              <p className="text-xs text-sky-400 font-medium mb-1">Primary Recommendation</p>
              <p className="text-sm text-foreground">{summary?.enforcement_recommendation}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
