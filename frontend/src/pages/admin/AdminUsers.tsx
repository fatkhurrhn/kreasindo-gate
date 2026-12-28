import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Search,
  Trash2,
  User as UserIcon,
  Users as UsersIcon,
} from 'lucide-react'
import api, { API_BASE } from '../../api'
import type { User } from '../../AuthContext'
import { useAuth } from '../../AuthContext'
import { useToast } from '../../components/Toast'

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
  const [limit] = useState(20)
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

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      load(1, search, roleFilter)
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  useEffect(() => {
    setPage(1)
    load(1, search, roleFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter])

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

  const inputClass =
    'border border-black/15 dark:border-[#3A3A3A] rounded-lg px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent'

  return (
    <div className="w-full min-w-0">
      <div className="flex items-center justify-between mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
            <UsersIcon size={22} className="text-[#3ECF8E] shrink-0" /> Daftar Pengguna
          </h1>
          <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
            Kelola akun, role, dan reset password pengguna
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989]" />
            <input
              type="text"
              placeholder="Cari nama atau email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} pl-9 w-full`}
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={`${inputClass} sm:w-40 w-full`}
          >
            <option value="">Semua Role</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </div>

      {error && (
        <p className="text-red-500 text-sm mb-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Memuat pengguna...
        </div>
      ) : users.length === 0 ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Tidak ada data
        </div>
      ) : (
        <>
          {/* ===== Mobile: card list (< md) ===== */}
          <div className="md:hidden space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4"
              >
                <div className="flex items-start gap-3">
                  {u.avatar_url ? (
                    <img
                      src={API_BASE + u.avatar_url}
                      alt="avatar"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#3ECF8E] text-[#030303] flex items-center justify-center text-sm font-bold shrink-0">
                      {u.full_name?.charAt(0)?.toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-[#030303] dark:text-[#FAFAFA] truncate">
                        {u.full_name}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${
                          u.role === 'admin'
                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                            : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
                        }`}
                      >
                        <UserIcon size={11} /> {u.role}
                      </span>
                    </div>
                    <p className="text-sm text-[#696969] dark:text-[#B4B4B4] truncate mt-0.5">
                      {u.email}
                    </p>
                    <p className="text-[11px] text-[#898989] mt-1 tabular-nums">ID #{u.id}</p>
                  </div>
                </div>

                <div className="flex gap-2 mt-3 pt-3 border-t border-black/10 dark:border-[#2E2E2E]">
                  <button
                    onClick={() => setConfirm({ type: 'reset', user: u })}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-yellow-700 dark:text-yellow-400 bg-yellow-100/70 dark:bg-yellow-900/30 hover:bg-yellow-100 dark:hover:bg-yellow-900/50 transition-colors"
                  >
                    <KeyRound size={13} /> Reset Password
                  </button>
                  {currentUser?.id !== u.id && (
                    <button
                      onClick={() => setConfirm({ type: 'delete', user: u })}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 bg-red-100/70 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
                    >
                      <Trash2 size={13} /> Hapus
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* ===== Desktop: tabel (md+) ===== */}
          <div className="hidden md:block bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-black/5 dark:bg-white/5">
                  <tr className="border-b border-black/10 dark:border-[#2E2E2E] text-xs uppercase tracking-wide text-[#696969] dark:text-[#898989]">
                    <th className="py-3 px-4 font-medium">ID</th>
                    <th className="py-3 px-4 font-medium">Nama Lengkap</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr
                      key={u.id}
                      className="border-b last:border-0 border-black/5 dark:border-[#2A2A2A] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-3 px-4 text-[#898989] tabular-nums">#{u.id}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {u.avatar_url ? (
                            <img
                              src={API_BASE + u.avatar_url}
                              alt="avatar"
                              className="w-8 h-8 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#3ECF8E] text-[#030303] flex items-center justify-center text-xs font-bold">
                              {u.full_name?.charAt(0)?.toUpperCase()}
                            </div>
                          )}
                          <span className="text-[#030303] dark:text-[#FAFAFA] font-medium truncate max-w-[160px]">
                            {u.full_name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4]">{u.email}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${
                            u.role === 'admin'
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                              : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
                          }`}
                        >
                          <UserIcon size={11} /> {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setConfirm({ type: 'reset', user: u })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-yellow-700 dark:text-yellow-400 bg-yellow-100/70 dark:bg-yellow-900/30 hover:bg-yellow-100 dark:hover:bg-yellow-900/50 transition-colors"
                          >
                            <KeyRound size={13} /> Reset
                          </button>
                          {currentUser?.id !== u.id && (
                            <button
                              onClick={() => setConfirm({ type: 'delete', user: u })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 bg-red-100/70 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
                            >
                              <Trash2 size={13} /> Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4 text-sm">
        <span className="text-[#696969] dark:text-[#898989]">
          Total <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{total}</span> pengguna · Halaman{' '}
          <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{page}</span> dari{' '}
          <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{totalPages}</span>
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={15} /> Prev
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Modal konfirmasi */}
      {confirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold text-[#030303] dark:text-[#FAFAFA] mb-2 flex items-center gap-2">
              {confirm.type === 'reset' ? (
                <>
                  <KeyRound size={18} className="text-yellow-600" /> Reset Password
                </>
              ) : (
                <>
                  <Trash2 size={18} className="text-red-600" /> Hapus Akun
                </>
              )}
            </h2>
            <p className="text-sm text-[#696969] dark:text-[#B4B4B4] mb-5 leading-relaxed">
              {confirm.type === 'reset' ? (
                <>
                  Reset password <b className="text-[#030303] dark:text-[#FAFAFA]">{confirm.user.full_name}</b> menjadi{' '}
                  <code className="bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded text-xs">password</code>? Semua
                  sesi user ini akan diakhiri.
                </>
              ) : (
                <>
                  Yakin ingin menghapus akun <b className="text-[#030303] dark:text-[#FAFAFA]">{confirm.user.full_name}</b>?
                  Tindakan ini tidak dapat dibatalkan.
                </>
              )}
            </p>
            <div className="flex gap-2 justify-end">
              <button
                disabled={busy}
                onClick={() => setConfirm(null)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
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
                className={`px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-50 ${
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