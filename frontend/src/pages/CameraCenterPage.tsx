import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Bell,
  Camera as CameraIcon,
  Circle,
  MapPin,
  ScanLine,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react'
import { api } from '@/lib/api'
import type { CameraCenterData } from '@/lib/api'
import { PageHeader, Badge, Skeleton } from '@/components/ui'

const statusColors: Record<string, string> = {
  active: 'text-emerald-400',
  warning: 'text-amber-400',
  offline: 'text-rose-400',
}

const statusLabel: Record<string, string> = {
  active: 'Online',
  warning: 'Warning',
  offline: 'Offline',
}

export default function CameraCenterPage() {
  const [data, setData] = useState<CameraCenterData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedCamera, setSelectedCamera] = useState<string>('all')
  const [selectedEvidence, setSelectedEvidence] = useState<number | null>(null)
  const [sourceMode, setSourceMode] = useState<'webcam' | 'upload' | 'rtsp' | 'cctv'>('webcam')
  const [searchTerm, setSearchTerm] = useState('')
  const [filterVehicle, setFilterVehicle] = useState('all')
  const [filterViolation, setFilterViolation] = useState('all')
  const [filterDate, setFilterDate] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadMessage, setUploadMessage] = useState('')
  const [cameraStatus, setCameraStatus] = useState('Idle')
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user')
  const [webcamReady, setWebcamReady] = useState(false)
  const [uploadInputKey, setUploadInputKey] = useState(0)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const loadData = () => {
    setLoading(true)
    api.getCameraCenter().then(setData).catch(console.error).finally(() => setLoading(false))
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
        streamRef.current = null
      }
    }
  }, [])

  const filteredDetections = useMemo(() => {
    if (!data) return []
    const base = selectedCamera === 'all' ? data.detections : data.detections.filter(item => item.camera === selectedCamera)
    return base.filter(item => {
      const matchesVehicle = filterVehicle === 'all' || (item.vehicle_number || '').toLowerCase() === filterVehicle.toLowerCase()
      const matchesViolation = filterViolation === 'all' || item.violation_type === filterViolation
      return matchesVehicle && matchesViolation
    })
  }, [data, selectedCamera, filterVehicle, filterViolation])

  const filteredEvidence = useMemo(() => {
    if (!data) return []
    const term = searchTerm.trim().toLowerCase()
    return data.evidence.filter(item => {
      const matchesTerm = !term || [item.camera_name, item.violation_type, item.vehicle_number, item.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(term)
      const matchesVehicle = filterVehicle === 'all' || (item.vehicle_number || '').toLowerCase() === filterVehicle.toLowerCase()
      const matchesViolation = filterViolation === 'all' || item.violation_type === filterViolation
      const matchesDate = !filterDate || (item.created_at || '').startsWith(filterDate)
      return matchesTerm && matchesVehicle && matchesViolation && matchesDate
    })
  }, [data, searchTerm, filterVehicle, filterViolation, filterDate])

  const selectedRecord = data?.evidence.find(item => item.id === selectedEvidence) ?? filteredEvidence[0] ?? null

  const startWebcam = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setUploadMessage('Webcam is not supported in this browser.')
      return
    }

    try {
      setCameraStatus('Starting webcam…')
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraStatus('Webcam active')
      setWebcamReady(true)
      setUploadMessage('Webcam is ready. Capture a frame to process it.')
      await api.connectCamera({ camera_name: 'Browser Webcam', stream_type: 'webcam' })
      loadData()
    } catch (error) {
      console.error(error)
      setCameraStatus('Webcam unavailable')
      setUploadMessage('Unable to access webcam. Please allow camera permissions.')
    }
  }

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraStatus('Webcam stopped')
    setWebcamReady(false)
  }

  const captureFrame = async () => {
    if (!videoRef.current) return
    const video = videoRef.current
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    const context = canvas.getContext('2d')
    if (!context) return
    context.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(async (blob) => {
      if (!blob) return
      const file = new File([blob], `webcam-capture-${Date.now()}.png`, { type: 'image/png' })
      setUploading(true)
      setUploadMessage('Capturing frame and running OCR…')
      try {
        const result = await api.captureFrame({ file, camera_name: 'Browser Webcam' })
        setUploadMessage(`Processed frame: ${result.record.violation_type} (${result.detection_count} detection)`)
        await loadData()
      } catch (error) {
        console.error(error)
        setUploadMessage('Frame processing failed.')
      } finally {
        setUploading(false)
      }
    }, 'image/png')
  }

  const processUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setUploading(true)
    setUploadMessage('Processing uploaded file…')
    try {
      const result = await api.processMedia({
        file,
        camera_name: file.name,
        source_type: file.type.startsWith('video/') ? 'upload' : 'upload',
        notes: `Uploaded ${file.name}`,
      })
      setUploadMessage(`${result.file_type === 'video' ? 'Video' : 'Image'} processed successfully.`)
      await loadData()
    } catch (error) {
      console.error(error)
      setUploadMessage('Media processing failed.')
    } finally {
      setUploading(false)
      setUploadInputKey(prev => prev + 1)
    }
  }

  const sourceOptions = [
    { id: 'webcam', label: 'Webcam' },
    { id: 'upload', label: 'Video Upload' },
    { id: 'rtsp', label: 'RTSP Stream' },
    { id: 'cctv', label: 'CCTV Feed' },
  ] as const

  if (loading) return <div><PageHeader title="Live Camera Intelligence" /><Skeleton className="h-96" /></div>

  const hasNoActive = (data?.analytics.active_cameras || 0) === 0 && (data?.analytics.status_message || '').length > 0

  return (
    <div>
      <PageHeader
        title="Live Camera Intelligence"
        subtitle="Real-time computer vision, OCR, and evidence review"
      />

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Violations Today</p>
              <p className="text-2xl font-bold text-foreground">{data.analytics.violations_today}</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Active Cameras</p>
              <p className="text-2xl font-bold text-emerald-400">
                {data.analytics.active_cameras > 0 ? data.analytics.active_cameras : data.analytics.status_message || '0'}
              </p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Detection Accuracy</p>
              <p className="text-2xl font-bold text-sky-400">{data.analytics.detection_accuracy.toFixed(1)}%</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">OCR Success Rate</p>
              <p className="text-2xl font-bold text-violet-400">{data.analytics.ocr_success_rate.toFixed(1)}%</p>
            </div>
            <div className="glass p-4">
              <p className="text-xs text-muted-foreground">Most Common Violation</p>
              <p className="text-sm font-semibold text-foreground">{data.analytics.most_common_violation}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass p-6 xl:col-span-2">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CameraIcon className="w-5 h-5 text-sky-400" />
                  <h3 className="text-lg font-semibold text-foreground">Camera Dashboard</h3>
                </div>
                <select
                  value={selectedCamera}
                  onChange={e => setSelectedCamera(e.target.value)}
                  className="rounded-lg bg-background/50 border border-border px-3 py-2 text-sm text-foreground"
                >
                  <option value="all">All cameras</option>
                  {data.cameras.map(camera => (
                    <option key={camera.id} value={camera.camera_name}>{camera.camera_name}</option>
                  ))}
                </select>
              </div>

              <div className="mb-4 flex flex-wrap gap-2">
                {sourceOptions.map(item => (
                  <button
                    key={item.id}
                    onClick={() => setSourceMode(item.id)}
                    className={`rounded-full px-3 py-1.5 text-sm ${sourceMode === item.id ? 'bg-sky-500/15 text-sky-400' : 'bg-background/40 text-muted-foreground'}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-border bg-background/35 p-4">
                {sourceMode === 'upload' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <UploadCloud className="w-5 h-5 text-sky-400" />
                      <span className="text-sm text-foreground">Select a local video or image to run the detection and OCR pipeline.</span>
                    </div>
                    <input key={uploadInputKey} type="file" accept="video/*,image/*" onChange={processUpload} className="block w-full text-sm text-foreground file:mr-3 file:rounded-full file:border-0 file:bg-sky-500/15 file:px-3 file:py-1.5 file:text-sky-300" />
                    {uploading && <p className="text-sm text-sky-300">{uploadMessage}</p>}
                    {!uploading && uploadMessage && <p className="text-sm text-emerald-300">{uploadMessage}</p>}
                  </div>
                )}
                {sourceMode === 'rtsp' && (
                  <div className="space-y-3">
                    <input
                      placeholder="rtsp://camera.example.local/stream"
                      className="w-full rounded-lg bg-background/50 border border-border px-3 py-2 text-sm text-foreground"
                    />
                    <button onClick={() => { setUploadMessage('RTSP stream support is ready for a live feed when available.'); api.connectCamera({ camera_name: 'RTSP Feed', stream_type: 'rtsp' }).then(() => loadData()) }} className="rounded-lg bg-sky-500/15 px-3 py-2 text-sm text-sky-300">Connect RTSP</button>
                  </div>
                )}
                {sourceMode === 'cctv' && (
                  <div className="space-y-3">
                    <input
                      placeholder="CCTV feed ID or location tag"
                      className="w-full rounded-lg bg-background/50 border border-border px-3 py-2 text-sm text-foreground"
                    />
                    <button onClick={() => { setUploadMessage('CCTV feed mode is available for configured camera sources.'); api.connectCamera({ camera_name: 'CCTV Feed', stream_type: 'cctv' }).then(() => loadData()) }} className="rounded-lg bg-sky-500/15 px-3 py-2 text-sm text-sky-300">Connect CCTV</button>
                  </div>
                )}
                {sourceMode === 'webcam' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <CameraIcon className="w-5 h-5 text-emerald-400" />
                      <span className="text-sm text-foreground">Use the browser webcam for live detection and OCR testing.</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={startWebcam} className="rounded-lg bg-emerald-500/15 px-3 py-2 text-sm text-emerald-300">Start Camera</button>
                      <button onClick={stopWebcam} className="rounded-lg bg-background/50 px-3 py-2 text-sm text-foreground">Stop Camera</button>
                      <button onClick={captureFrame} disabled={!webcamReady} className="rounded-lg bg-sky-500/15 px-3 py-2 text-sm text-sky-300 disabled:opacity-40">Capture Frame</button>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{cameraStatus}</span>
                      <span>·</span>
                      <span>{webcamReady ? 'Live preview on' : 'Preview off'}</span>
                    </div>
                    <video ref={videoRef} autoPlay muted playsInline className="w-full rounded-lg border border-border bg-black" />
                    {uploadMessage && <p className="text-sm text-emerald-300">{uploadMessage}</p>}
                  </div>
                )}
              </div>

              {hasNoActive && (
                <div className="mt-4 rounded-xl border border-dashed border-border bg-background/35 p-6 text-center text-sm text-amber-300">
                  No active camera connected.
                </div>
              )}

              <div className="mt-4 space-y-3">
                {data.cameras.map(camera => (
                  <div key={camera.id} className="rounded-xl bg-background/40 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-foreground">{camera.camera_name}</p>
                          <span className={`inline-flex items-center gap-1 text-xs ${statusColors[camera.status] || 'text-muted-foreground'}`}>
                            <Circle className="w-2.5 h-2.5 fill-current" />
                            {statusLabel[camera.status] || camera.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">{camera.location} · {camera.zone}</p>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{camera.fps} FPS</span>
                        <span>{camera.resolution}</span>
                        <span>{camera.last_activity ? new Date(camera.last_activity).toLocaleTimeString() : 'No activity'}</span>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Detection Count</span>
                      <span className="font-medium text-foreground">{camera.detection_count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="glass p-6">
              <div className="flex items-center gap-2 mb-4">
                <Bell className="w-5 h-5 text-amber-400" />
                <h3 className="text-lg font-semibold text-foreground">Live Alerts</h3>
              </div>
              <div className="space-y-3">
                {data.alerts.map(alert => (
                  <div key={alert.id} className="rounded-lg bg-background/40 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">{alert.title}</p>
                      <Badge variant={alert.severity === 'critical' ? 'high' : alert.severity === 'high' ? 'medium' : 'low'}>{alert.severity}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{alert.message}</p>
                    <p className="text-[11px] text-muted-foreground mt-2">{new Date(alert.timestamp).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="glass p-6">
              <div className="flex items-center gap-2 mb-4">
                <ScanLine className="w-5 h-5 text-violet-400" />
                <h3 className="text-lg font-semibold text-foreground">Detection Feed</h3>
              </div>
              <div className="mb-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={filterVehicle}
                  onChange={e => setFilterVehicle(e.target.value)}
                  className="rounded-lg bg-background/50 border border-border px-3 py-2 text-sm text-foreground"
                >
                  <option value="all">All vehicles</option>
                  {Array.from(new Set(data.evidence.map(item => item.vehicle_number).filter(Boolean))).map(vehicle => (
                    <option key={vehicle} value={vehicle}>{vehicle}</option>
                  ))}
                </select>
                <select
                  value={filterViolation}
                  onChange={e => setFilterViolation(e.target.value)}
                  className="rounded-lg bg-background/50 border border-border px-3 py-2 text-sm text-foreground"
                >
                  <option value="all">All violations</option>
                  {Array.from(new Set(data.evidence.map(item => item.violation_type).filter(Boolean))).map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={filterDate}
                  onChange={e => setFilterDate(e.target.value)}
                  className="rounded-lg bg-background/50 border border-border px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div className="space-y-3">
                {filteredDetections.map(item => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedEvidence(item.id)}
                    className="w-full rounded-lg bg-background/40 p-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">{item.violation_type}</p>
                      <span className="text-xs text-muted-foreground">{item.confidence.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{item.camera} · {item.vehicle_number || 'No plate'}</p>
                  </button>
                ))}
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="glass p-6">
              <div className="flex items-center gap-2 mb-4">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="text-lg font-semibold text-foreground">Evidence Vault</h3>
              </div>
              <input
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search camera, plate, notes..."
                className="w-full rounded-lg bg-background/50 border border-border px-3 py-2 text-sm text-foreground mb-3"
              />
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {filteredEvidence.map(item => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedEvidence(item.id)}
                    className="w-full rounded-lg bg-background/40 p-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">{item.violation_type}</p>
                      <span className="text-xs text-muted-foreground">{item.vehicle_number || 'Unknown plate'}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{item.camera_name} · {item.created_at ? new Date(item.created_at).toLocaleString() : 'No timestamp'}</p>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-6">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass p-6">
              <div className="flex items-center gap-2 mb-4">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="text-lg font-semibold text-foreground">Selected Evidence</h3>
              </div>
              {selectedRecord ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-background/40 p-3">
                    <p className="text-sm font-medium text-foreground">{selectedRecord.violation_type}</p>
                    <p className="text-xs text-muted-foreground">{selectedRecord.camera_name} · {selectedRecord.vehicle_number || 'Unknown plate'}</p>
                  </div>
                  {selectedRecord.image_url && (
                    <img src={selectedRecord.image_url} alt="Evidence" className="w-full rounded-lg border border-border" />
                  )}
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Confidence</p>
                      <p className="font-medium text-foreground">{(selectedRecord.confidence_score * 100).toFixed(0)}%</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Status</p>
                      <p className="font-medium text-foreground">{selectedRecord.status}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Select a detection to preview evidence.</p>
              )}
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="glass p-6">
              <div className="flex items-center gap-2 mb-4">
                <MapPin className="w-5 h-5 text-sky-400" />
                <h3 className="text-lg font-semibold text-foreground">Violation Map</h3>
              </div>
              <div className="space-y-3">
                {data.map_points.map(point => (
                  <button
                    key={point.id}
                    onClick={() => setSelectedEvidence(point.id)}
                    className="w-full rounded-lg bg-background/40 p-3 text-left"
                  >
                    <p className="text-sm font-medium text-foreground">{point.violation_type}</p>
                    <p className="text-xs text-muted-foreground">{point.camera}</p>
                    <p className="text-xs text-muted-foreground">{point.latitude.toFixed(4)}, {point.longitude.toFixed(4)}</p>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </div>
  )
}