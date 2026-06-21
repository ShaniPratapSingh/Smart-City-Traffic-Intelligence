import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { AppProvider, useApp } from '@/context/AppContext'
import { Layout } from '@/components/Layout'
import LoginPage from '@/pages/LoginPage'
import DashboardPage from '@/pages/DashboardPage'
import CommandCenterPage from '@/pages/CommandCenterPage'
import MapPage from '@/pages/MapPage'
import HotspotsPage from '@/pages/HotspotsPage'
import ForecastPage from '@/pages/ForecastPage'
import EnforcementPage from '@/pages/EnforcementPage'
import EvidencePage from '@/pages/EvidencePage'
import AnalyticsPage from '@/pages/AnalyticsPage'
import ReportsPage from '@/pages/ReportsPage'
import UploadPage from '@/pages/UploadPage'
import SettingsPage from '@/pages/SettingsPage'
import ResetPasswordPage from '@/pages/ResetPasswordPage'
import UserManagementPage from '@/pages/UserManagementPage'
import AlertsPage from '@/pages/AlertsPage'
import CopilotPage from '@/pages/CopilotPage'
import SimulationPage from '@/pages/SimulationPage'
import TrainingCenterPage from '@/pages/TrainingCenterPage'
import CameraCenterPage from '@/pages/CameraCenterPage'
import AccessDeniedPage from '@/pages/AccessDeniedPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token } = useApp()
  if (!token) return <Navigate to="/" replace />
  return <Layout>{children}</Layout>
}

function RoleRoute({ children, roles }: { children: React.ReactNode; roles: string[] }) {
  const { token, role } = useApp()
  if (!token) return <Navigate to="/" replace />
  if (role && !roles.includes(role)) return <AccessDeniedPage />
  return <Layout>{children}</Layout>
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/command-center" element={<ProtectedRoute><CommandCenterPage /></ProtectedRoute>} />
      <Route path="/map" element={<ProtectedRoute><MapPage /></ProtectedRoute>} />
      <Route path="/hotspots" element={<ProtectedRoute><HotspotsPage /></ProtectedRoute>} />
      <Route path="/forecast" element={<RoleRoute roles={['admin', 'analyst']}><ForecastPage /></RoleRoute>} />
      <Route path="/enforcement" element={<ProtectedRoute><EnforcementPage /></ProtectedRoute>} />
      <Route path="/evidence" element={<ProtectedRoute><EvidencePage /></ProtectedRoute>} />
      <Route path="/analytics" element={<RoleRoute roles={['admin', 'analyst']}><AnalyticsPage /></RoleRoute>} />
      <Route path="/reports" element={<RoleRoute roles={['admin', 'analyst']}><ReportsPage /></RoleRoute>} />
      <Route path="/alerts" element={<ProtectedRoute><AlertsPage /></ProtectedRoute>} />
      <Route path="/copilot" element={<RoleRoute roles={['admin', 'analyst', 'officer']}><CopilotPage /></RoleRoute>} />
      <Route path="/simulation" element={<ProtectedRoute><SimulationPage /></ProtectedRoute>} />
      <Route path="/training-center" element={<RoleRoute roles={['admin', 'analyst']}><TrainingCenterPage /></RoleRoute>} />
      <Route path="/camera-center" element={<ProtectedRoute><CameraCenterPage /></ProtectedRoute>} />
      <Route path="/upload" element={<RoleRoute roles={['founder_admin', 'admin']}><UploadPage /></RoleRoute>} />
      <Route path="/user-management" element={<RoleRoute roles={['founder_admin', 'admin']}><UserManagementPage /></RoleRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/access-denied" element={<AccessDeniedPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
        <SpeedInsights />
      </BrowserRouter>
    </AppProvider>
  )
}
