import { useState, useEffect } from 'react'
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { API_BASE } from '../api'
import { useSystemTime } from '../useSystemTime'

const ADMIN_MENU = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/dashboard/profile', label: 'Profile' },
  { to: '/dashboard/users', label: 'Users' },
  { to: '/dashboard/sessions', label: 'Sessions' },
  { to: '/dashboard/audit-logs', label: 'Audit Log' },
  { to: '/dashboard/admin-attendance', label: 'Pantau Absensi' },
  { to: '/dashboard/admin-balances', label: 'Kelola Saldo' },
  { to: '/dashboard/system-settings', label: 'Pengaturan Sistem' },
]

const USER_MENU = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/dashboard/attendance', label: 'Absensi' },
  { to: '/dashboard/attendance-history', label: 'Rekap Absensi' },
  { to: '/dashboard/balance', label: 'Saldo' },
  { to: '/dashboard/activity', label: 'Aktivitas Saya' },
  { to: '/dashboard/my-sessions', label: 'Sesi Saya' },
  { to: '/dashboard/profile', label: 'Profile' },
]

const TITLES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/profile': 'Profile',
  '/dashboard/users': 'Users',
  '/dashboard/sessions': 'Sessions',
  '/dashboard/audit-logs': 'Audit Log',
  '/dashboard/activity': 'Aktivitas Saya',
  '/dashboard/my-sessions': 'Sesi Saya',
  '/dashboard/attendance': 'Absensi',
  '/dashboard/attendance-history': 'Rekap Absensi',
  '/dashboard/balance': 'Saldo',
  '/dashboard/admin-attendance': 'Pantau Absensi',
  '/dashboard/admin-balances': 'Kelola Saldo',
  '/dashboard/system-settings': 'Pengaturan Sistem',
}

function formatDateTime(ms: number) {
  return new Date(ms).toLocaleString('id-ID', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showConfirm, setShowConfirm] = useState(false)
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const { timeMs } = useSystemTime()

  useEffect(() => {
    if (dark) document.documentElement.classList.add('dark')
    else document.documentElement.classList.remove('dark')
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  const confirmLogout = async () => {
    setShowConfirm(false)
    await logout()
    navigate('/login')
  }

  const menu = user?.role === 'admin' ? ADMIN_MENU : USER_MENU

  return (
    <div className="min-h-screen flex bg-gray-100 dark:bg-gray-900">
      <aside className="w-56 bg-gray-900 dark:bg-gray-950 text-white flex flex-col">
        <div className="p-4 text-lg font-bold border-b border-gray-700">
          Kreasindo Gate
        </div>
        <nav className="flex-1 p-2 space-y-1 overflow-auto">
          {menu.map((m) => {
            const active = location.pathname === m.to
            return (
              <Link
                key={m.to}
                to={m.to}
                className={`block px-3 py-2 rounded text-sm ${
                  active ? 'bg-blue-600' : 'hover:bg-gray-800'
                }`}
              >
                {m.label}
              </Link>
            )
          })}
        </nav>
        <div className="p-3 border-t border-gray-700">
          <button
            onClick={() => setShowConfirm(true)}
            className="w-full bg-red-600 hover:bg-red-700 py-2 rounded text-sm"
          >
            Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="bg-white dark:bg-gray-800 shadow px-6 py-3 flex justify-between items-center">
          <span className="font-medium text-gray-700 dark:text-gray-200">
            {TITLES[location.pathname] || 'Dashboard'}
          </span>
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-500 dark:text-gray-400 hidden md:inline">
              {timeMs ? formatDateTime(timeMs) : ''}
            </span>
            <button
              onClick={() => setDark((d) => !d)}
              className="text-sm text-gray-500 dark:text-gray-300 hover:text-gray-800"
              title="Toggle dark mode"
            >
              {dark ? '☀️' : '🌙'}
            </button>
            <div className="flex items-center gap-2">
              {user?.avatar_url ? (
                <img
                  src={API_BASE + user.avatar_url}
                  alt="avatar"
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                  {user?.full_name?.charAt(0)?.toUpperCase()}
                </div>
              )}
              <span className="text-sm text-gray-500 dark:text-gray-300">
                {user?.full_name} ({user?.role})
              </span>
            </div>
          </div>
        </header>
        <main className="flex-1 p-6 overflow-auto dark:text-gray-100">
          <Outlet />
        </main>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-80">
            <h2 className="text-lg font-semibold mb-2 dark:text-gray-100">Konfirmasi Logout</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-5">
              Yakin ingin keluar dari akun ini?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200"
              >
                Batal
              </button>
              <button
                onClick={confirmLogout}
                className="px-4 py-2 rounded bg-red-600 text-white text-sm hover:bg-red-700"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}