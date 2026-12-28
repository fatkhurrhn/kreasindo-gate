import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import NotFound from './components/NotFound'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Overview from './pages/Overview'
import Profile from './pages/Profile'
import AdminUsers from './pages/AdminUsers'
import Sessions from './pages/Sessions'
import AuditLogs from './pages/AuditLogs'
import MyActivity from './pages/MyActivity'
import MySessions from './pages/MySessions'
import Attendance from './pages/Attendance'
import AttendanceHistory from './pages/AttendanceHistory'
import Balance from './pages/Balance'
import AdminAttendance from './pages/AdminAttendance'
import AdminBalances from './pages/AdminBalances'
import SystemSettings from './pages/SystemSettings'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          >
            <Route index element={<Overview />} />
            <Route path="profile" element={<Profile />} />
            <Route path="activity" element={<MyActivity />} />
            <Route path="my-sessions" element={<MySessions />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="attendance-history" element={<AttendanceHistory />} />
            <Route path="balance" element={<Balance />} />
            <Route
              path="users"
              element={
                <ProtectedRoute adminOnly>
                  <AdminUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="sessions"
              element={
                <ProtectedRoute adminOnly>
                  <Sessions />
                </ProtectedRoute>
              }
            />
            <Route
              path="audit-logs"
              element={
                <ProtectedRoute adminOnly>
                  <AuditLogs />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin-attendance"
              element={
                <ProtectedRoute adminOnly>
                  <AdminAttendance />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin-balances"
              element={
                <ProtectedRoute adminOnly>
                  <AdminBalances />
                </ProtectedRoute>
              }
            />
            <Route
              path="system-settings"
              element={
                <ProtectedRoute adminOnly>
                  <SystemSettings />
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}