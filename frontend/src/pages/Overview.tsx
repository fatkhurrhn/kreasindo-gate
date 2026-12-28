import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { API_BASE } from '../api'
import api from '../api'

export default function Overview() {
  const { user } = useAuth()
  const [stats, setStats] = useState<{
    totalUsers: number
    activeSessions: number
    todayLogins: number
  } | null>(null)

  useEffect(() => {
    if (user?.role === 'admin') {
      Promise.all([
        api.get('/users?limit=1'),
        api.get('/admin/sessions?limit=100'),
        api.get('/admin/audit-logs?limit=100&action=LOGIN'),
      ])
        .then(([u, s, l]) => {
          const today = new Date().toISOString().slice(0, 10)
          const todayLogins = l.data.items.filter((x: any) =>
            x.created_at.startsWith(today)
          ).length
          setStats({
            totalUsers: u.data.total,
            activeSessions: s.data.total,
            todayLogins,
          })
        })
        .catch(() => {})
    }
  }, [user])

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">
        Welcome, {user?.role === 'admin' ? 'Admin' : 'User'}
      </h1>
      <p className="text-gray-600 dark:text-gray-400 mb-6">
        Halo {user?.full_name}, selamat datang di Kreasindo Gate.
      </p>

      {user?.role === 'admin' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow">
            <p className="text-sm text-gray-500 dark:text-gray-400">Total Pengguna</p>
            <p className="text-3xl font-bold mt-1">
              {stats ? stats.totalUsers : '...'}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow">
            <p className="text-sm text-gray-500 dark:text-gray-400">Sesi Aktif</p>
            <p className="text-3xl font-bold mt-1">
              {stats ? stats.activeSessions : '...'}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow">
            <p className="text-sm text-gray-500 dark:text-gray-400">Login Hari Ini</p>
            <p className="text-3xl font-bold mt-1">
              {stats ? stats.todayLogins : '...'}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow max-w-md">
          <div className="flex items-center gap-4 mb-4">
            {user?.avatar_url ? (
              <img
                src={API_BASE + user.avatar_url}
                alt="avatar"
                className="w-14 h-14 rounded-full object-cover"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center text-lg font-bold">
                {user?.full_name?.charAt(0)?.toUpperCase()}
              </div>
            )}
            <div>
              <p className="font-medium">{user?.full_name}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{user?.email}</p>
            </div>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Role: <span className="font-medium text-gray-700 dark:text-gray-200">{user?.role}</span>
          </p>
          <Link
            to="/dashboard/profile"
            className="inline-block mt-4 text-sm text-blue-600 hover:underline"
          >
            Lengkapi profil →
          </Link>
        </div>
      )}
    </div>
  )
}