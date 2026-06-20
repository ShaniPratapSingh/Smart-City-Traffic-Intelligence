import { useState } from 'react'
import { motion } from 'framer-motion'
import { Upload, Database, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { api } from '@/lib/api'
import { PageHeader } from '@/components/ui'

export default function UploadPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const [details, setDetails] = useState<{ total_records?: number; police_stations?: number; junctions?: number }>({})

  const handleIngest = async () => {
    setStatus('loading')
    setMessage('Ingesting default dataset...')
    try {
      const res = await api.ingest()
      setDetails(res)
      setStatus('success')
      setMessage(`Successfully ingested ${res.total_records?.toLocaleString()} violation records`)
    } catch (e) {
      setStatus('error')
      setMessage(e instanceof Error ? e.message : 'Ingestion failed')
    }
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setStatus('loading')
    setMessage(`Uploading ${file.name}...`)
    try {
      const res = await api.upload(file)
      setDetails(res)
      setStatus('success')
      setMessage(`Successfully processed ${res.total_records?.toLocaleString()} records`)
    } catch (err) {
      setStatus('error')
      setMessage(err instanceof Error ? err.message : 'Upload failed')
    }
  }

  return (
    <div>
      <PageHeader title="Data Ingestion" subtitle="Load and process parking violation datasets" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass p-6">
          <div className="flex items-center gap-3 mb-4">
            <Database className="w-6 h-6 text-sky-400" />
            <h3 className="text-lg font-semibold text-foreground">Default Dataset</h3>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Load the bundled Bengaluru parking violation dataset (Jan-May, ~298K records) with automatic cleaning, feature extraction, hotspot detection, and forecast generation.
          </p>
          <ul className="text-sm text-muted-foreground space-y-1 mb-6">
            <li>• Timestamp normalization & peak-hour features</li>
            <li>• Coordinate validation (Bengaluru bounds)</li>
            <li>• Violation type parsing & normalization</li>
            <li>• DBSCAN hotspot clustering</li>
            <li>• 7-day forecast model training</li>
          </ul>
          <button
            onClick={handleIngest}
            disabled={status === 'loading'}
            className="w-full py-3 rounded-lg bg-linear-to-r from-sky-500 to-cyan-500 text-primary-foreground font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
          >
            {status === 'loading' ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</> : <><Database className="w-4 h-4" /> Ingest Default Dataset</>}
          </button>
        </motion.div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="glass p-6">
          <div className="flex items-center gap-3 mb-4">
            <Upload className="w-6 h-6 text-cyan-400" />
            <h3 className="text-lg font-semibold text-foreground">Upload CSV</h3>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            Upload a custom parking violation CSV with the same schema. The pipeline will validate, clean, and process the data automatically.
          </p>
          <label className="block w-full p-8 border-2 border-dashed border-border rounded-xl text-center cursor-pointer hover:border-sky-500/50 transition-colors">
            <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Drop CSV file or click to browse</p>
            <p className="text-xs text-muted-foreground mt-1">Required columns: id, latitude, longitude, violation_type, created_datetime</p>
            <input type="file" accept=".csv" onChange={handleUpload} className="hidden" disabled={status === 'loading'} />
          </label>
        </motion.div>
      </div>

      {status !== 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-6 glass p-5 flex items-start gap-3 ${status === 'success' ? 'border-green-500/20' : status === 'error' ? 'border-red-500/20' : ''}`}
        >
          {status === 'loading' && <Loader2 className="w-5 h-5 text-sky-400 animate-spin shrink-0" />}
          {status === 'success' && <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0" />}
          {status === 'error' && <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />}
          <div>
            <p className={`text-sm font-medium ${status === 'success' ? 'text-green-400' : status === 'error' ? 'text-red-400' : 'text-sky-400'}`}>{message}</p>
            {details.total_records && (
              <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                <span>{details.total_records.toLocaleString()} records</span>
                {details.police_stations && <span>{details.police_stations} stations</span>}
                {details.junctions && <span>{details.junctions} junctions</span>}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  )
}
