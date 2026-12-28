import { useState } from 'react'
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showConfirm, setShowConfirm] = useState(false)

  const confirmLogout = async () => {
    setShowConfirm(false)
    await logout()
    navigate('/login')
  }

  const menu = [
    { to: '/dashboard', label: 'Overview', adminOnly: false },
    { to: '/dashboard/profile', label: 'Profile', adminOnly: false },
    { to: '/dashboard/users', label: 'Users', adminOnly: true },
    { to: '/dashboard/sessions', label: 'Sessions', adminOnly: true },
  ]

  const visibleMenu = menu.filter((m) => !m.adminOnly || user?.role === 'admin')

  const titles: Record<string, string> = {
    '/dashboard': 'Overview',
    '/dashboard/profile': 'Profile',
    '/dashboard/users': 'Users',
    '/dashboard/sessions': 'Sessions',
  }

  return (
    <div className="min-h-screen flex bg-gray-100">
      <aside className="w-56 bg-gray-900 text-white flex flex-col">
        <div className="p-4 text-lg font-bold border-b border-gray-700">
          Kreasindo Gate
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {visibleMenu.map((m) => {
            const active = location.pathname === m.to
            return (
              <Link
                key={m.to}
                to={m.to}
                className={`block px-3 py-2 rounded ${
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
        <header className="bg-white shadow px-6 py-3 flex justify-between items-center">
          <span className="font-medium text-gray-700">
            {titles[location.pathname] || 'Dashboard'}
          </span>
          <span className="text-sm text-gray-500">
            {user?.username} ({user?.role})
          </span>
        </header>
        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-80">
            <h2 className="text-lg font-semibold mb-2">Konfirmasi Logout</h2>
            <p className="text-sm text-gray-600 mb-5">
              Yakin ingin keluar dari akun ini?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50"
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