import { useEffect, useState, useMemo } from 'react'
import { useApp } from '@/context/AppContext'
import { motion, AnimatePresence } from 'framer-motion'
import { Crosshair, Filter, Focus, Layers3, RotateCcw, X } from 'lucide-react'
import { api } from '@/lib/api'
import type { Violation, Hotspot, Filters } from '@/lib/api'
import { PageHeader, Badge, Skeleton } from '@/components/ui'
import MapMyIndiaMap, { type MapLayerMode } from '@/components/MapMyIndiaMap'
import { heatmapColorFromIntensity, normalizeScore } from '@/lib/utils'

export default function MapPage() {
  const { role, username } = useApp()
  const [violations, setViolations] = useState<Violation[]>([])
  const [hotspots, setHotspots] = useState<Hotspot[]>([])
  const [filters, setFilters] = useState<Filters | null>(null)
  const [selected, setSelected] = useState<Hotspot | null>(null)
  const [loading, setLoading] = useState(true)
  const [showViolations, setShowViolations] = useState(true)
  const [showHeatmap, setShowHeatmap] = useState(true)
  const [showHotspots, setShowHotspots] = useState(true)
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>('vector')
  const [mapCenter, setMapCenter] = useState<[number, number]>([12.9716, 77.5946])
  const [mapZoom, setMapZoom] = useState(12)
  const officerStation = role === 'officer' ? 'Madiwala' : 'all'
  const [activeFilters, setActiveFilters] = useState({
    police_station: officerStation, violation_type: 'all', vehicle_type: 'all',
    validation_status: 'all', hour_start: '', hour_end: '',
  })

  const loadData = async () => {
    setLoading(true)
    try {
      const params: Record<string, string | number> = { limit: 3000 }
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v && v !== 'all') params[k] = v
      })
      const [v, h, f] = await Promise.all([
        api.getViolations(params),
        api.getHotspots(),
        filters ? Promise.resolve(filters) : api.getFilters(),
      ])
      setViolations(v)
      setHotspots(role === 'officer' ? h.filter(x => x.police_station === officerStation || officerStation === 'all') : h)
      if (!filters) setFilters(f)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { loadData() }, [activeFilters])

  const defaultCenter: [number, number] = [12.9716, 77.5946]

  const activeCenter = useMemo((): [number, number] => {
    if (selected) return [selected.latitude, selected.longitude]
    if (hotspots.length) return [hotspots[0].latitude, hotspots[0].longitude]
    return defaultCenter
  }, [selected, hotspots])

  useEffect(() => {
    if (selected) {
      setMapCenter([selected.latitude, selected.longitude])
      setMapZoom(13)
      return
    }
    if (hotspots.length) {
      setMapCenter([hotspots[0].latitude, hotspots[0].longitude])
      setMapZoom(12)
    }
  }, [selected, hotspots])

  const mapCircles = useMemo(() => {
    const circles = [] as Array<{
      id: string
      center: [number, number]
      radius: number
      color: string
      fillColor: string
      fillOpacity: number
      weight: number
      intensity?: number
      kind?: 'cluster' | 'hotspot' | 'violation'
      minZoom?: number
      maxZoom?: number
      onClick?: () => void
    }>

    const hotspotScores = hotspots.map((hotspot) => hotspot.priority_score)
    const hotspotMin = hotspotScores.length ? Math.min(...hotspotScores) : 0
    const hotspotMax = hotspotScores.length ? Math.max(...hotspotScores) : 1

    const clusterScores = hotspots.map((hotspot) => hotspot.congestion_impact)
    const clusterMin = clusterScores.length ? Math.min(...clusterScores) : 0
    const clusterMax = clusterScores.length ? Math.max(...clusterScores) : 1

    const violationPoints = violations.slice(0, 700)

    if (showViolations) {
      violationPoints.forEach((violation) => {
        circles.push({
          id: `violation-${violation.id}`,
          center: [violation.latitude, violation.longitude],
          radius: 4,
          color: '#60a5fa',
          fillColor: '#60a5fa',
          fillOpacity: showHeatmap ? 0.32 : 0.42,
          weight: 0,
          intensity: 0.18,
          kind: 'violation',
          minZoom: 15,
          maxZoom: 20,
        })
      })
    }

    if (showHotspots) {
      hotspots.forEach((hotspot) => {
        const score = hotspot.priority_score * 0.45 + hotspot.risk_score * 0.35 + hotspot.density_score * 0.2
        const normalized = normalizeScore(score, hotspotMin, hotspotMax)
        const color = heatmapColorFromIntensity(normalized)
        circles.push({
          id: `hotspot-${hotspot.rank}`,
          center: [hotspot.latitude, hotspot.longitude],
          radius: Math.round(10 + normalized * 14 + Math.min(8, hotspot.total_violations / 120)),
          color,
          fillColor: color,
          fillOpacity: 0.28 + normalized * 0.28,
          weight: normalized > 0.75 ? 2 : 1,
          intensity: normalized,
          kind: 'hotspot',
          minZoom: 12,
          maxZoom: 14,
          onClick: () => setSelected(hotspot),
        })
      })

      hotspots.forEach((hotspot) => {
        const normalized = normalizeScore(hotspot.congestion_impact, clusterMin, clusterMax)
        const color = heatmapColorFromIntensity(normalized)
        circles.push({
          id: `cluster-${hotspot.rank}`,
          center: [hotspot.latitude, hotspot.longitude],
          radius: Math.round(16 + normalized * 10 + Math.min(8, hotspot.total_violations / 100)),
          color,
          fillColor: color,
          fillOpacity: 0.22 + normalized * 0.18,
          weight: 1,
          intensity: normalized,
          kind: 'cluster',
          minZoom: 8,
          maxZoom: 11,
          onClick: () => setSelected(hotspot),
        })
      })
    }

    return circles
  }, [showViolations, showHeatmap, showHotspots, violations, hotspots])

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col">
      <PageHeader
        title="Map Intelligence"
        subtitle={role === 'officer'
          ? `Patrol view for ${username} — assigned zone hotspots and violations`
          : 'Interactive violation heatmap with hotspot clusters'}
      />

      <div className="flex flex-1 gap-4 min-h-0">
        <div className="w-64 shrink-0 glass p-4 overflow-y-auto space-y-4 hidden lg:block">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Filter className="w-4 h-4 text-sky-400" /> Filters
          </div>
          {filters && (
            <>
              <FilterSelect label="Police Station" value={activeFilters.police_station}
                options={['all', ...filters.police_stations.slice(0, 30)]}
                onChange={v => setActiveFilters(f => ({ ...f, police_station: v }))} />
              <FilterSelect label="Violation Type" value={activeFilters.violation_type}
                options={['all', ...filters.violation_types.slice(0, 15)]}
                onChange={v => setActiveFilters(f => ({ ...f, violation_type: v }))} />
              <FilterSelect label="Vehicle Type" value={activeFilters.vehicle_type}
                options={['all', ...filters.vehicle_types.slice(0, 15)]}
                onChange={v => setActiveFilters(f => ({ ...f, vehicle_type: v }))} />
              <FilterSelect label="Validation" value={activeFilters.validation_status}
                options={['all', ...filters.validation_statuses]}
                onChange={v => setActiveFilters(f => ({ ...f, validation_status: v }))} />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground">Hour From</label>
                  <input type="number" min={0} max={23} placeholder="0"
                    value={activeFilters.hour_start}
                    onChange={e => setActiveFilters(f => ({ ...f, hour_start: e.target.value }))}
                    className="w-full mt-1 px-2 py-1.5 rounded-lg bg-background/50 border border-border text-foreground text-sm" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Hour To</label>
                  <input type="number" min={0} max={23} placeholder="23"
                    value={activeFilters.hour_end}
                    onChange={e => setActiveFilters(f => ({ ...f, hour_end: e.target.value }))}
                    className="w-full mt-1 px-2 py-1.5 rounded-lg bg-background/50 border border-border text-foreground text-sm" />
                </div>
              </div>
            </>
          )}
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={showHeatmap} onChange={e => setShowHeatmap(e.target.checked)} className="rounded" />
            Show heatmap points
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={showViolations} onChange={e => setShowViolations(e.target.checked)} className="rounded" />
            Show violation points
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={showHotspots} onChange={e => setShowHotspots(e.target.checked)} className="rounded" />
            Show hotspot clusters
          </label>
          <p className="text-xs text-muted-foreground">{violations.length.toLocaleString()} points loaded</p>
        </div>

        <div className="flex-1 glass overflow-hidden relative rounded-xl">
          {loading && <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/50"><Skeleton className="w-32 h-8" /></div>}
          <MapMyIndiaMap
            center={mapCenter}
            zoom={mapZoom}
            circles={mapCircles}
            layerMode={mapLayerMode}
            onLayerModeChange={setMapLayerMode}
            className="h-full w-full"
          />

          <div className="absolute right-3 top-16 z-50 flex flex-wrap gap-2 rounded-2xl border border-border bg-background/75 p-1.5 backdrop-blur">
            <button type="button" onClick={() => { setMapCenter(defaultCenter); setMapZoom(12) }} className="inline-flex items-center gap-1 rounded-xl bg-background/60 px-2.5 py-1.5 text-[11px] text-muted-foreground hover:text-foreground">
              <RotateCcw className="h-3.5 w-3.5" /> Reset View
            </button>
            <button type="button" onClick={() => { setMapCenter(activeCenter); setMapZoom(13) }} className="inline-flex items-center gap-1 rounded-xl bg-background/60 px-2.5 py-1.5 text-[11px] text-muted-foreground hover:text-foreground">
              <Crosshair className="h-3.5 w-3.5" /> Zoom to Hotspots
            </button>
            <button type="button" onClick={() => setShowHeatmap(v => !v)} className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] ${showHeatmap ? 'bg-sky-500/15 text-sky-200' : 'bg-background/60 text-muted-foreground hover:text-foreground'}`}>
              <Layers3 className="h-3.5 w-3.5" /> Toggle Heatmap
            </button>
            <button type="button" onClick={() => setShowViolations(v => !v)} className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] ${showViolations ? 'bg-indigo-500/15 text-indigo-200' : 'bg-background/60 text-muted-foreground hover:text-foreground'}`}>
              <Focus className="h-3.5 w-3.5" /> Toggle Violations
            </button>
            <button type="button" onClick={() => setShowHotspots(v => !v)} className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] ${showHotspots ? 'bg-amber-500/15 text-amber-200' : 'bg-background/60 text-muted-foreground hover:text-foreground'}`}>
              <Crosshair className="h-3.5 w-3.5" /> Toggle Clusters
            </button>
          </div>

          <div className="absolute bottom-4 left-4 z-50 rounded-2xl border border-border bg-background/80 p-3 shadow-sm backdrop-blur">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Layers3 className="h-3.5 w-3.5 text-sky-400" /> Legend
            </div>
            <div className="space-y-1.5">
              {[
                ['Critical', '#b91c1c'],
                ['High', '#f97316'],
                ['Medium', '#eab308'],
                ['Low', '#22c55e']
              ].map(([label, color]) => (
                <div key={label} className="flex items-center gap-2 rounded-lg bg-background/50 px-2 py-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                  <span className="text-xs text-foreground">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <AnimatePresence>
          {selected && (
            <motion.div
              initial={{ x: 300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 300, opacity: 0 }}
              className="w-80 shrink-0 glass p-5 overflow-y-auto"
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="text-xs text-muted-foreground">Hotspot #{selected.rank}</p>
                  <h3 className="text-lg font-bold text-foreground">{selected.junction_name !== 'No Junction' ? selected.junction_name : 'Cluster Zone'}</h3>
                </div>
                <button onClick={() => setSelected(null)} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
              </div>

              <Badge variant={selected.impact_category.toLowerCase()}>{selected.impact_category} Risk</Badge>

              <div className="mt-4 space-y-3 text-sm">
                <Row label="Hotspot Rank" value={`#${selected.rank}`} />
                <Row label="Risk Score" value={selected.risk_score.toFixed(1)} />
                <Row label="Forecast Impact" value={selected.priority_score.toFixed(1)} />
                <Row label="Violation Density" value={selected.total_violations.toLocaleString()} />
                <Row label="Trend Direction" value={selected.priority_score >= 8 ? 'Upward' : selected.priority_score >= 6 ? 'Steady' : 'Cooling'} />
                <Row label="Recommended Action" value={selected.suggested_action || 'Deploy officers'} />
              </div>

              <div className="mt-4 rounded-xl border border-border bg-background/40 p-3">
                <p className="text-xs text-muted-foreground uppercase mb-2">Operational Snapshot</p>
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Police Station</span><span className="font-medium text-foreground">{selected.police_station || 'N/A'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Peak Window</span><span className="font-medium text-foreground">{selected.peak_hour_start || 0}:00 – {selected.peak_hour_end || 0}:00</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Coordinates</span><span className="font-medium text-foreground">{selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}</span></div>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs text-muted-foreground uppercase mb-2">Top Violation Types</p>
                <div className="flex flex-wrap gap-1">
                  {selected.top_violation_types?.map(t => (
                    <span key={t} className="px-2 py-0.5 rounded bg-muted text-xs text-foreground">{t}</span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground font-medium text-right max-w-[60%] truncate">{value}</span>
    </div>
  )
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full mt-1 px-2 py-1.5 rounded-lg bg-background/50 border border-border text-foreground text-sm focus:outline-none focus:border-sky-500">
        {options.map(o => <option key={o} value={o}>{o === 'all' ? 'All' : o}</option>) }
      </select>
    </div>
  )
}
