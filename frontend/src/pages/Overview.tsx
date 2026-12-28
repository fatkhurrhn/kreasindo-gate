import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import api from '../api'

export default function Overview() {
  const { user } = useAuth()
  const [totalUsers, setTotalUsers] = useState<number | null>(null)

  useEffect(() => {
    if (user?.role === 'admin') {
      api.get('/users').then((res) => setTotalUsers(res.data.length)).catch(() => {})
    }
  }, [user])

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">
        Welcome, {user?.role === 'admin' ? 'Admin' : 'User'}
      </h1>
      <p className="text-gray-600 mb-6">
        Halo {user?.username}, selamat datang di Kreasindo Gate.
      </p>

      {user?.role === 'admin' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-lg shadow">
            <p className="text-sm text-gray-500">Total Pengguna</p>
            <p className="text-3xl font-bold mt-1">
              {totalUsers === null ? '...' : totalUsers}
            </p>
          </div>
          <Link
            to="/dashboard/users"
            className="bg-white p-5 rounded-lg shadow hover:shadow-md transition flex items-center justify-between"
          >
            <div>
              <p className="font-medium">Kelola Pengguna</p>
              <p className="text-sm text-gray-500">Lihat daftar dan force logout</p>
            </div>
            <span className="text-2xl">→</span>
          </Link>
        </div>
      ) : (
        <div className="bg-white p-5 rounded-lg shadow max-w-md">
          <p className="text-sm text-gray-500">Akun Anda</p>
          <p className="font-medium mt-1">{user?.email}</p>
          <p className="text-sm text-gray-500 mt-3">
            Role: <span className="font-medium text-gray-700">{user?.role}</span>
          </p>
        </div>
      )}
    </div>
  )
}