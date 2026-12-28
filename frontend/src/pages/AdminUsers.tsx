import { useEffect, useState } from 'react'
import api from '../api'
import type { User } from '../AuthContext'
import { useAuth } from '../AuthContext'
import { useToast } from '../components/Toast'

type ConfirmAction =
  | { type: 'reset'; user: User }
  | { type: 'delete'; user: User }

export default function AdminUsers() {
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()
  const [users, setUsers] = useState<User[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/users')
      setUsers(res.data)
      setError('')
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const doReset = async (u: User) => {
    setBusy(true)
    try {
      await api.post(`/users/${u.id}/reset-password`)
      showToast(`Password ${u.username} direset ke "password"`, 'success')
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
      showToast(`Akun ${u.username} berhasil dihapus`, 'success')
      setConfirm(null)
      await load()
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal menghapus akun', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Daftar Pengguna</h1>
      {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-gray-50">
              <tr className="border-b">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Username</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b last:border-0">
                  <td className="py-3 px-4">{u.id}</td>
                  <td className="py-3 px-4">{u.email}</td>
                  <td className="py-3 px-4">{u.username}</td>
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
              ))}
            </tbody>
          </table>
        </div>
      )}

      {confirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96">
            <h2 className="text-lg font-semibold mb-2">
              {confirm.type === 'reset' ? 'Reset Password' : 'Hapus Akun'}
            </h2>
            <p className="text-sm text-gray-600 mb-5">
              {confirm.type === 'reset' ? (
                <>
                  Reset password <b>{confirm.user.username}</b> menjadi{' '}
                  <code className="bg-gray-100 px-1 rounded">password</code>? Semua
                  sesi user ini akan diakhiri.
                </>
              ) : (
                <>
                  Yakin ingin menghapus akun <b>{confirm.user.username}</b>? Tindakan
                  ini tidak dapat dibatalkan.
                </>
              )}
            </p>
            <div className="flex gap-2 justify-end">
              <button
                disabled={busy}
                onClick={() => setConfirm(null)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50"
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