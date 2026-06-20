import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Download, FileImage, ShieldCheck, UploadCloud } from 'lucide-react'
import { api } from '@/lib/api'
import type { EvidenceData } from '@/lib/api'
import { PageHeader, Badge, Skeleton } from '@/components/ui'

export default function EvidencePage() {
  const [data, setData] = useState<EvidenceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [query, setQuery] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [form, setForm] = useState({
    camera_name: '',
    violation_type: '',
    vehicle_number: '',
    notes: '',
  })

  const fetchEvidence = async () => {
    setLoading(true)
    try {
      const result = await api.getEvidence()
      setData(result)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEvidence()
  }, [])

  const filteredRecords = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term || !data) return data?.evidence_records ?? []
    return data.evidence_records.filter(record =>
      [record.camera_name, record.violation_type, record.vehicle_number, record.notes]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  }, [data, query])

  const handleUpload = async () => {
    if (!file) return
    setUploading(true)
    try {
      await api.uploadEvidence({
        file,
        camera_name: form.camera_name || undefined,
        violation_type: form.violation_type || undefined,
        vehicle_number: form.vehicle_number || undefined,
        notes: form.notes || undefined,
      })
      setFile(null)
      setForm({ camera_name: '', violation_type: '', vehicle_number: '', notes: '' })
      await fetchEvidence()
    } catch (err) {
      console.error(err)
    } finally {
      setUploading(false)
    }
  }

  if (loading) return <div><PageHeader title="Evidence Management" /><Skeleton className="h-96" /></div>

  return (
    <div>
      <PageHeader title="Evidence Management" subtitle="Annotated violation records and downloadable evidence bundles" />

      <div className="glass p-4 mb-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label className="text-xs text-muted-foreground uppercase tracking-wider">Search evidence</label>
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
              placeholder="Camera, plate, violation, notes"
            />
          </div>
          <div className="flex-1">
            <label className="text-xs text-muted-foreground uppercase tracking-wider">Evidence image</label>
            <input
              type="file"
              accept="image/*"
              onChange={e => setFile(e.target.files?.[0] ?? null)}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-primary-foreground"
            />
          </div>
          <button
            onClick={handleUpload}
            disabled={!file || uploading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4" />
            {uploading ? 'Uploading...' : 'Upload Evidence'}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <input value={form.camera_name} onChange={e => setForm(f => ({ ...f, camera_name: e.target.value }))} placeholder="Camera name" className="px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground" />
          <input value={form.violation_type} onChange={e => setForm(f => ({ ...f, violation_type: e.target.value }))} placeholder="Violation type" className="px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground" />
          <input value={form.vehicle_number} onChange={e => setForm(f => ({ ...f, vehicle_number: e.target.value }))} placeholder="Vehicle number" className="px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground" />
          <input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Notes / OCR hint" className="px-3 py-2 rounded-lg bg-background/60 border border-border text-foreground placeholder:text-muted-foreground" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {filteredRecords.map((record, index) => (
          <motion.div key={record.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }} className="glass p-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="flex gap-4">
                <div className="w-24 h-24 rounded-xl bg-background/50 flex items-center justify-center">
                  <FileImage className="w-10 h-10 text-sky-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold text-foreground">{record.violation_type}</h3>
                    <Badge variant={record.status === 'approved' ? 'high' : 'medium'}>{record.status}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{record.camera_name}</p>
                  <p className="text-sm text-muted-foreground">Vehicle: {record.vehicle_number || 'N/A'}</p>
                  <p className="text-xs text-muted-foreground mt-1">{new Date(record.created_at).toLocaleString()}</p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  {(record.confidence_score * 100).toFixed(0)}% confidence
                </div>
                <a href={record.image_url} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500/10 border border-sky-500/20 px-3 py-2 text-sm text-sky-400 hover:bg-sky-500/20 transition-colors">
                  <Download className="w-4 h-4" /> Download Evidence
                </a>
              </div>
            </div>
            <p className="text-sm text-foreground mt-4">{record.notes}</p>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
