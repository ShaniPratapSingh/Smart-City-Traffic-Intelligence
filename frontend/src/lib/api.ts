const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

function getToken() {
  return localStorage.getItem('parkwise_token')
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json'
  }

  const timeoutMs = Number((options as RequestInit & { timeout?: number }).timeout ?? 120000)
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }))
      const detail = err.detail || 'Request failed'
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        throw new Error('The server is temporarily unavailable. Please try again in a moment.')
      }
      throw new Error(detail)
    }
    return res.json()
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('The request took too long. Please try again.')
    }
    throw error
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export const api = {
  login: (username: string, password: string) =>
    request<{ access_token: string; refresh_token: string; role: string; username: string; email: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  signup: (username: string, email: string, password: string, role = 'officer', full_name?: string) =>
    request<{ access_token: string; refresh_token: string; role: string; username: string; email: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ username, email, password, role, full_name }),
    }),

  refreshToken: (refresh_token: string) =>
    request<{ access_token: string; refresh_token: string }>('/api/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refresh_token }),
    }),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, new_password: string, confirm_password: string) =>
    request<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, new_password, confirm_password }),
    }),

  getProfile: () => request<ProfileData>('/api/auth/profile'),
  updateProfile: (payload: { username?: string; email?: string; full_name?: string }) =>
    request<{ message: string }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  changePassword: (current_password: string, new_password: string, confirm_password: string) =>
    request<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password, confirm_password }),
    }),
  getSessions: () => request<SessionItem[]>('/api/auth/sessions'),
  logoutAllSessions: () => request<{ message: string }>('/api/auth/sessions', { method: 'DELETE' }),
  getUsers: () => request<UserManagementItem[]>('/api/auth/users'),
  updateUserRole: (userId: number, role: string) =>
    request<{ message: string }>(`/api/auth/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),
  deleteUser: (userId: number) =>
    request<{ message: string }>(`/api/auth/users/${userId}`, { method: 'DELETE' }),

  getKPIs: () => request<KPIs>('/api/dashboard/kpis'),
  getViolations: (params: Record<string, string | number>) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString()
    return request<Violation[]>(`/api/violations?${qs}`)
  },
  getFilters: () => request<Filters>('/api/violations/filters'),
  getHotspots: (recompute = false) => request<Hotspot[]>(`/api/hotspots?recompute=${recompute}`),
  getForecast: () => request<ForecastData>('/api/forecast'),
  getRecommendations: () => request<RecommendationsData>('/api/recommendations'),
  getSummary: () => request<SummaryData>('/api/summary'),
  getTemporal: () => request<TemporalData>('/api/analytics/temporal'),
  getCommandCenter: () => request<CommandCenterData>('/api/command-center'),
  getEvidence: () => request<EvidenceData>('/api/evidence'),
  uploadEvidence: (payload: { file: File; camera_name?: string; violation_type?: string; vehicle_number?: string; notes?: string; latitude?: number; longitude?: number }) => {
    const fd = new FormData()
    fd.append('file', payload.file)
    if (payload.camera_name) fd.append('camera_name', payload.camera_name)
    if (payload.violation_type) fd.append('violation_type', payload.violation_type)
    if (payload.vehicle_number) fd.append('vehicle_number', payload.vehicle_number)
    if (payload.notes) fd.append('notes', payload.notes)
    if (payload.latitude !== undefined) fd.append('latitude', String(payload.latitude))
    if (payload.longitude !== undefined) fd.append('longitude', String(payload.longitude))
    return request<{ status: string; record: EvidenceRecord }>('/api/evidence/upload', { method: 'POST', body: fd, headers: {} })
  },
  getAlerts: () => request<AlertsData>('/api/alerts'),
  getCopilotInsights: () => request<CopilotInsightsData>('/api/copilot'),
  getSimulationPreview: (scenario: SimulationScenario) => request<SimulationData>('/api/simulation', {
    method: 'POST',
    body: JSON.stringify(scenario),
  }),
  getTrainingCenter: () => request<TrainingCenterData>('/api/training-center'),
  runTraining: () => request<{ status: string; dataset_size: number; results: { model_name: string; model_type: string; accuracy: number }[] }>('/api/training-center/train', {
    method: 'POST',
  }),
  getModels: () => request<ModelMetricsData>('/api/models'),
  getAnalyticsDashboard: () => request<AnalyticsDashboardData>('/api/analytics/dashboard'),
  getCameraCenter: () => request<CameraCenterData>('/api/camera-center'),
  connectCamera: (payload: { camera_name?: string; stream_type?: string; location?: string; zone?: string }) =>
    request<{ status: string; camera: { id: string; camera_name: string; stream_type: string; status: string; location: string; zone: string } }>('/api/camera-center/connect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  processMedia: (payload: { file: File; camera_name?: string; source_type?: string; notes?: string }) => {
    const fd = new FormData()
    fd.append('file', payload.file)
    if (payload.camera_name) fd.append('camera_name', payload.camera_name)
    if (payload.source_type) fd.append('source_type', payload.source_type)
    if (payload.notes) fd.append('notes', payload.notes)
    return request<{ status: string; file_type: string; camera: { id: string; camera_name: string; stream_type: string; status: string; last_activity?: string | null }; record: { id: number; camera_name: string; violation_type: string; confidence_score: number; image_url?: string; status: string; notes?: string }; ocr_text: string; detection_count: number }>('/api/camera-center/process-media', { method: 'POST', body: fd, headers: {} })
  },
  captureFrame: (payload: { file: File; camera_name?: string }) => {
    const fd = new FormData()
    fd.append('file', payload.file)
    if (payload.camera_name) fd.append('camera_name', payload.camera_name)
    return request<{ status: string; file_type: string; camera: { id: string; camera_name: string; stream_type: string; status: string; last_activity?: string | null }; record: { id: number; camera_name: string; violation_type: string; confidence_score: number; image_url?: string; status: string; notes?: string }; ocr_text: string; detection_count: number }>('/api/camera-center/capture-frame', { method: 'POST', body: fd, headers: {} })
  },
  ingest: () => request<{ status: string; total_records: number }>('/api/ingest', { method: 'POST' }),
  upload: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return request<{ status: string; total_records: number }>('/api/upload', { method: 'POST', body: fd, headers: {} })
  },
  exportCsv: () => `${API_BASE}/api/export/csv`,
  exportPdf: () => `${API_BASE}/api/export/report`,
}

export interface KPIs {
  total_violations: number
  active_hotspots: number
  most_affected_junction: string
  most_affected_junction_count: number
  most_affected_station: string
  most_affected_station_count: number
  peak_violation_hour: number
  peak_violation_hour_count: number
  high_risk_count: number
  validation_approval_rate: number
  trend: { date: string; count: number }[]
  sparklines: { violations: number[]; hotspots: number[] }
}

export interface Violation {
  id: string
  latitude: number
  longitude: number
  location?: string
  vehicle_type?: string
  violation_type?: string
  police_station?: string
  junction_name?: string
  validation_status?: string
  hour?: number
  is_peak_hour?: boolean
}

export interface Hotspot {
  rank: number
  cluster_id: number
  latitude: number
  longitude: number
  junction_name?: string
  police_station?: string
  total_violations: number
  density_score: number
  recurrence_score: number
  risk_score: number
  priority_score: number
  congestion_impact: number
  impact_category: string
  peak_hour_start?: number
  peak_hour_end?: number
  top_violation_types?: string[]
  factor_breakdown?: { factor: string; value: number; weight: number; contribution: number }[]
  suggested_action?: string
}

export interface ForecastData {
  daily_forecast: { date: string; predicted_volume: number; lower_bound: number; upper_bound: number }[]
  peak_hours: { hour: number; expected_violations: number }[]
  predicted_hotspots: { junction_name: string; predicted_rank: number; historical_violations: number; risk_level: string }[]
  enforcement_burden: { date: string; day: string; expected_violations: number; recommended_officers: number; priority: string }[]
  model_info: { method: string; horizon_days: number; historical_avg: number; confidence_level: string }
}

export interface RecommendationsData {
  recommendations: {
    id: number; priority: string; action: string; location: string
    police_station: string; officers_required: number; time_window: string
    violation_types: string[]; congestion_score: number; towing_needed: boolean
  }[]
  patrol_windows: { police_station: string; start_hour: number; end_hour: number; priority: string }[]
  station_escalations: { police_station: string; critical_hotspots: number; recommendation: string }[]
  summary_stats: { total_violations: number; peak_hour_share: number; critical_hotspots: number; high_risk_hotspots: number }
}

export interface SummaryData {
  insights: string[]
  top_hotspots: { rank: number; location: string; police_station: string; violations: number; impact: string; score: number }[]
  top_violation_types: { type: string; count: number }[]
  risk_trend: string
  predicted_next_risk_zone: string
  enforcement_recommendation: string
  generated_at: string
}

export interface TemporalData {
  hourly: { hour: number; count: number }[]
  weekday: { day: string; day_index: number; count: number }[]
  monthly: { month: string; month_index: number; count: number }[]
  rush_vs_off: { rush_hour: number; off_hour: number }
  station_over_time: { station: string; data: { month: string; count: number }[] }[]
  calendar_heatmap: { date: string; count: number }[]
  violation_type_distribution: { type: string; count: number }[]
}

export interface CameraFeed {
  camera_id: string
  name: string
  location: string
  zone: string
  police_station?: string
  status: string
  stream_type: string
  resolution?: string
  fps?: number
}

export interface CommandCenterData {
  active_cameras: CameraFeed[]
  live_violations: {
    id: number
    camera: string
    violation_type: string
    vehicle_number: string
    confidence: number
    location: string
    timestamp: string
    severity: string
  }[]
  current_hotspots: {
    rank: number
    location: string
    police_station?: string
    risk_score: number
    impact_category: string
    total_violations: number
  }[]
  recent_evidence: {
    id: number
    camera: string
    violation_type: string
    vehicle_number: string
    confidence: number
    location: string
    timestamp: string
    severity: string
  }[]
  traffic_intelligence: {
    total_live_violations: number
    active_camera_count: number
    high_risk_hotspots: number
    violation_type_distribution: { type: string; count: number }[]
    forecasted_peak_hour: number
  }
}

export interface EvidenceRecord {
  id: number
  camera_name: string
  violation_type: string
  vehicle_number: string
  confidence_score: number
  latitude: number
  longitude: number
  image_url: string
  status: string
  created_at: string
  notes: string
}

export interface EvidenceData {
  evidence_records: EvidenceRecord[]
}

export interface ProfileData {
  username: string
  email: string
  full_name?: string
  role: string
  police_station?: string
  created_at?: string
}

export interface SessionItem {
  id: number
  login_time: string
  last_activity: string
  device?: string
  ip_address?: string
}

export interface AdminRequestItem {
  id: number
  username: string
  email: string
  full_name?: string
  role: string
  organization?: string
  department?: string
  reason?: string
  created_at?: string
}

export interface UserManagementItem {
  id: number
  username: string
  email: string
  full_name?: string
  role: string
  organization?: string
  department?: string
  reason?: string
  is_active: boolean
  is_protected: boolean
  created_at: string
}

export interface ModelMetricsData {
  models: {
    model_name: string
    model_type: string
    accuracy: number
    precision: number
    recall: number
    f1_score: number
    map50: number
    map50_95: number
    last_trained: string
    dataset_size: number
    notes: string
  }[]
}

export interface AnalyticsDashboardData {
  zone_analytics: { zone: string; count: number }[]
  station_analytics: { station: string; count: number }[]
  vehicle_type_analytics: { vehicle_type: string; count: number }[]
  violation_type_analytics: { type: string; count: number }[]
  hotspot_summary: {
    rank: number
    location: string
    impact: string
    score: number
    violations: number
  }[]
}

export interface AlertsData {
  summary: {
    total_alerts: number
    critical_count: number
    high_count: number
  }
  alerts: {
    id: string
    type: string
    severity: string
    title: string
    message: string
    timestamp: string
  }[]
}

export interface CopilotInsightsData {
  answers: {
    question: string
    answer: string
    evidence: string
  }[]
  station_load: {
    police_station: string
    critical_hotspots: number
    risk_score: number
  }[]
  summary: {
    insights: string[]
    top_hotspots: { rank: number; location: string; police_station: string; violations: number; impact: string; score: number }[]
    top_violation_types: { type: string; count: number }[]
    risk_trend: string
    predicted_next_risk_zone: string
    enforcement_recommendation: string
    generated_at: string
  }
}

export interface SimulationScenario {
  officers?: number
  cameras?: number
  tow_vehicles?: number
}

export interface SimulationData {
  scenario: SimulationScenario
  before: {
    hotspot_count: number
    violations: number
    high_risk_hotspots: number
    efficiency: number
  }
  after: {
    hotspot_count: number
    violations: number
    high_risk_hotspots: number
    efficiency: number
  }
  impact: {
    hotspot_reduction_pct: number
    violation_reduction_pct: number
    congestion_reduction_pct: number
    efficiency_improvement_pct: number
  }
}

export interface TrainingCenterData {
  dataset_summary: {
    total_rows: number
    quality_score: number
    preview_rows: {
      id: string
      violation_type?: string
      vehicle_number?: string
      police_station?: string
      junction_name?: string
      validation_status?: string
      created_datetime?: string
    }[]
    missing_values: Record<string, number>
    outliers: Record<string, number>
    feature_preview: { feature: string; description: string; coverage: number }[]
    date_range: { start: string; end: string; days: number }
    station_distribution: { station: string; count: number }[]
    violation_distribution: { type: string; count: number }[]
    hour_distribution: { hour: number; count: number }[]
  }
  models: {
    model_name: string
    model_type: string
    accuracy: number
    precision: number
    recall: number
    f1_score: number
    map50: number
    map50_95: number
    last_trained: string
    dataset_size: number
    notes: string
  }[]
  registry: {
    id: number
    model_name: string
    model_type: string
    dataset_version?: string
    algorithm?: string
    accuracy?: number
    precision?: number
    recall?: number
    f1_score?: number
    rmse?: number
    mae?: number
    mape?: number
    cluster_count?: number
    noise_count?: number
    silhouette_score?: number
    training_duration?: string
    dataset_size?: number
    status: string
    notes?: string
    created_at?: string
    last_trained?: string
  }[]
  model_families: {
    family: string
    description: string
    count: number
    best_score: number
  }[]
  operations: {
    model_status: string
    average_accuracy: number | null
    last_model_update: string | null
    retraining_candidates: number
    recommended_actions: string[]
  }
  scientific_validation?: {
    benchmark_models: {
      model: string
      family: string
      accuracy: number
      rmse: number
      mae: number
      mape: number
      training_time: string
      is_winner: boolean
    }[]
    cross_validation: {
      mean_score: number
      std_dev: number
      stability_score: number
    }
    explainability: {
      top_features: { feature: string; importance: number; contribution: number }[]
      risk_drivers: { driver: string; contribution: number }[]
      forecast_drivers: { driver: string; contribution: number }[]
      hotspot_drivers: { driver: string; contribution: number }[]
    }
    confidence_analysis: {
      prediction_confidence: number
      forecast_confidence: number
      hotspot_confidence: number
      uncertainty_range: { lower: number; upper: number }
    }
    drift_monitoring: {
      data_drift: boolean
      feature_drift: boolean
      prediction_drift: boolean
      alerts: string[]
    }
    retraining_intelligence: {
      recommended: boolean
      recommendation: string
    }
    report: {
      title: string
      generated_at: string
      dataset_size: number
      features_used: string[]
      algorithms_used: string[]
      metrics: {
        average_accuracy: number | null
        quality_score: number
        mean_score: number
        stability_score: number
      }
      validation_results: {
        mean_score: number
        std_dev: number
        stability_score: number
      }
      best_model: string | null
      summary: string
    }
    leaderboard: {
      model: string
      score: number
    }[]
  }
}

export interface CameraCenterData {
  analytics: {
    violations_today: number
    active_cameras: number
    detection_accuracy: number
    ocr_success_rate: number
    most_common_violation: string
    status_message?: string | null
  }
  cameras: {
    id: string
    camera_name: string
    location: string
    zone: string
    police_station?: string
    status: string
    fps: number
    resolution: string
    last_activity?: string | null
    detection_count: number
    stream_type: string
  }[]
  alerts: {
    id: string
    title: string
    message: string
    severity: string
    timestamp: string
  }[]
  detections: {
    id: number
    camera: string
    violation_type: string
    vehicle_number?: string
    confidence: number
    location: string
    timestamp?: string | null
    severity: string
  }[]
  evidence: {
    id: number
    camera_name: string
    violation_type: string
    vehicle_number?: string
    confidence_score: number
    latitude: number
    longitude: number
    image_url?: string
    status: string
    created_at?: string | null
    notes?: string
  }[]
  map_points: {
    id: number
    latitude: number
    longitude: number
    camera: string
    violation_type: string
    vehicle_number?: string
    timestamp?: string | null
    confidence: number
    image_url?: string
  }[]
}

export interface Filters {
  police_stations: string[]
  violation_types: string[]
  vehicle_types: string[]
  validation_statuses: string[]
}
