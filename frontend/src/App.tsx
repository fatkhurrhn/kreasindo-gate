import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import NotFound from './components/NotFound'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import Dashboard from './pages/shared/Dashboard'
import Overview from './pages/shared/Overview'
import Profile from './pages/shared/Profile'
import AdminUsers from './pages/admin/AdminUsers'
import Sessions from './pages/admin/Sessions'
import AuditLogs from './pages/admin/AuditLogs'
import AdminAttendance from './pages/admin/AdminAttendance'
import AdminBalances from './pages/admin/AdminBalances'
import SystemSettings from './pages/admin/SystemSettings'
import MyActivity from './pages/user/MyActivity'
import MySessions from './pages/user/MySessions'
import Attendance from './pages/user/Attendance'
import AttendanceHistory from './pages/user/AttendanceHistory'
import Balance from './pages/user/Balance'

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