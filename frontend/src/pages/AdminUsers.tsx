import { useEffect, useState } from 'react'
import api, { API_BASE } from '../api'
import type { User } from '../AuthContext'
import { useAuth } from '../AuthContext'
import { useToast } from '../components/Toast'

type ConfirmAction =
  | { type: 'reset'; user: User }
  | { type: 'delete'; user: User }

type UsersResponse = {
  items: User[]
  total: number
  page: number
  limit: number
}

export default function AdminUsers() {
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()
  const [users, setUsers] = useState<User[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async (p = page, s = search, r = roleFilter) => {
    setLoading(true)
    try {
      const res = await api.get<UsersResponse>('/users', {
        params: { page: p, limit, search: s, role: r },
      })
      setUsers(res.data.items)
      setTotal(res.data.total)
      setError('')
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page, search, roleFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  const applySearch = () => {
    setPage(1)
    load(1, search, roleFilter)
  }

  const doReset = async (u: User) => {
    setBusy(true)
    try {
      await api.post(`/users/${u.id}/reset-password`)
      showToast(`Password ${u.full_name} direset ke "password"`, 'success')
      setConfirm(null)
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal reset password', 'error')
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async (u: User) => {
    setBusy(true)
    try {
      await api.delete(`/users/${u.id}`)
      showToast(`Akun ${u.full_name} berhasil dihapus`, 'success')
      setConfirm(null)
      await load()
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal menghapus akun', 'error')
    } finally {
      setBusy(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Daftar Pengguna</h1>

      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="Cari nama atau email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && applySearch()}
          className="border rounded px-3 py-2 text-sm w-64 dark:bg-gray-700 dark:border-gray-600"
        />
        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value)
            setPage(1)
            load(1, search, e.target.value)
          }}
          className="border rounded px-3 py-2 text-sm dark:bg-gray-700 dark:border-gray-600"
        >
          <option value="">Semua Role</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
        <button
          onClick={applySearch}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
        >
          Cari
        </button>
      </div>

      {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr className="border-b dark:border-gray-600">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Nama Lengkap</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-gray-500">
                    Tidak ada data
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="border-b last:border-0 dark:border-gray-700">
                    <td className="py-3 px-4">{u.id}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {u.avatar_url ? (
                          <img
                            src={API_BASE + u.avatar_url}
                            alt="avatar"
                            className="w-8 h-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                            {u.full_name?.charAt(0)?.toUpperCase()}
                          </div>
                        )}
                        <span>{u.full_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">{u.email}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs px-2 py-0.5 rounded ${
                          u.role === 'admin'
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 space-x-3 text-sm">
                      <button
                        onClick={() => setConfirm({ type: 'reset', user: u })}
                        className="text-yellow-600 hover:underline"
                      >
                        Reset Password
                      </button>
                      {currentUser?.id !== u.id && (
                        <button
                          onClick={() => setConfirm({ type: 'delete', user: u })}
                          className="text-red-600 hover:underline"
                        >
                          Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between mt-4 text-sm">
        <span className="text-gray-500">
          Total {total} pengguna · Halaman {page} dari {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1 border rounded disabled:opacity-40"
          >
            Prev
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1 border rounded disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {confirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-96">
            <h2 className="text-lg font-semibold mb-2 dark:text-gray-100">
              {confirm.type === 'reset' ? 'Reset Password' : 'Hapus Akun'}
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-5">
              {confirm.type === 'reset' ? (
                <>
                  Reset password <b>{confirm.user.full_name}</b> menjadi{' '}
                  <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">password</code>? Semua
                  sesi user ini akan diakhiri.
                </>
              ) : (
                <>
                  Yakin ingin menghapus akun <b>{confirm.user.full_name}</b>? Tindakan
                  ini tidak dapat dibatalkan.
                </>
              )}
            </p>
            <div className="flex gap-2 justify-end">
              <button
                disabled={busy}
                onClick={() => setConfirm(null)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50 dark:text-gray-200 dark:border-gray-600"
              >
                Batal
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  confirm.type === 'reset'
                    ? doReset(confirm.user)
                    : doDelete(confirm.user)
                }
                className={`px-4 py-2 rounded text-white text-sm disabled:opacity-50 ${
                  confirm.type === 'reset'
                    ? 'bg-yellow-600 hover:bg-yellow-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {busy ? 'Memproses...' : confirm.type === 'reset' ? 'Reset' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}