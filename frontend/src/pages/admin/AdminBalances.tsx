import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  Wallet,
} from 'lucide-react'
import api from '../../api'
import type { User } from '../../AuthContext'
import { useAuth } from '../../AuthContext'
import { useToast } from '../../components/Toast'

type UsersResp = {
  items: User[]
  total: number
  page: number
  limit: number
}

function formatRupiah(n: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(n)
}

function formatNumberInput(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  return new Intl.NumberFormat('id-ID').format(parseInt(digits, 10))
}

function parseNumberInput(raw: string) {
  const digits = raw.replace(/\D/g, '')
  return digits ? parseInt(digits, 10) : 0
}

export default function AdminBalances() {
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()
  const [users, setUsers] = useState<User[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 10
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<User | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async (p = page, s = search) => {
    setLoading(true)
    try {
      const res = await api.get<UsersResp>('/users', { params: { page: p, limit, search: s } })
      setUsers(res.data.items)
      setTotal(res.data.total)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page, search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  // Auto-search debounce
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      load(1, search)
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const openEdit = (u: User) => {
    setEditing(u)
    setInput(formatNumberInput(String(u.balance)))
  }

  const save = async () => {
    if (!editing) return
    const val = parseNumberInput(input)
    if (isNaN(val) || val < 0) {
      showToast('Nominal tidak valid', 'error')
      return
    }
    setBusy(true)
    try {
      await api.patch(`/admin/set-balance?id=${editing.id}`, { balance: val })
      showToast(`Saldo ${editing.full_name} diupdate`, 'success')
      setEditing(null)
      await load()
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal update saldo', 'error')
    } finally {
      setBusy(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  const inputClass =
    'border border-black/15 dark:border-[#3A3A3A] rounded-lg px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent'

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
          <Wallet size={22} className="text-[#3ECF8E] shrink-0" /> Kelola Saldo
        </h1>
        <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
          Atur saldo pengguna secara langsung
        </p>
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4 mb-4">
        <div className="relative w-full">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989]" />
          <input
            type="text"
            placeholder="Cari nama atau email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputClass} pl-9 w-full`}
          />
        </div>
      </div>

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
          {/* Mobile: card list */}
          <div className="md:hidden space-y-3">
            {users.map((u, idx) => (
              <div
                key={u.id}
                className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-[#030303] dark:text-[#FAFAFA] truncate">
                      {u.full_name}
                    </p>
                    <p className="text-xs text-[#696969] dark:text-[#898989] truncate">{u.email}</p>
                    <p className="text-[11px] text-[#898989] mt-0.5 tabular-nums">
                      #{(page - 1) * limit + idx + 1}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-[#898989]">Saldo</p>
                    <p className="text-sm font-semibold text-[#030303] dark:text-[#FAFAFA] tabular-nums">
                      {formatRupiah(u.balance)}
                    </p>
                  </div>
                </div>
                {currentUser?.id !== u.id && (
                  <button
                    onClick={() => openEdit(u)}
                    className="w-full mt-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#030303] bg-[#3ECF8E] hover:bg-[#34B97D] transition-colors"
                  >
                    <Pencil size={13} /> Set Saldo
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Desktop: tabel */}
          <div className="hidden md:block bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-black/5 dark:bg-white/5">
                  <tr className="border-b border-black/10 dark:border-[#2E2E2E] text-xs uppercase tracking-wide text-[#696969] dark:text-[#898989]">
                    <th className="py-3 px-4 font-medium w-12">No</th>
                    <th className="py-3 px-4 font-medium">Nama</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium text-right">Saldo</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u, idx) => (
                    <tr
                      key={u.id}
                      className="border-b last:border-0 border-black/5 dark:border-[#2A2A2A] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-3 px-4 text-[#898989] tabular-nums">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="py-3 px-4 text-[#030303] dark:text-[#FAFAFA] font-medium truncate max-w-[160px]">
                        {u.full_name}
                      </td>
                      <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4]">{u.email}</td>
                      <td className="py-3 px-4 text-right font-medium text-[#030303] dark:text-[#FAFAFA] tabular-nums">
                        {formatRupiah(u.balance)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {currentUser?.id !== u.id && (
                          <button
                            onClick={() => openEdit(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#030303] bg-[#3ECF8E] hover:bg-[#34B97D] transition-colors"
                          >
                            <Pencil size={13} /> Set Saldo
                          </button>
                        )}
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
          Total <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{total}</span> · Halaman{' '}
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

      {/* Modal Set Saldo */}
      {editing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold text-[#030303] dark:text-[#FAFAFA] mb-2 flex items-center gap-2">
              <Wallet size={18} className="text-[#3ECF8E]" /> Set Saldo
            </h2>
            <p className="text-sm text-[#696969] dark:text-[#B4B4B4] mb-4 break-words">
              {editing.full_name} <span className="text-[#898989]">({editing.email})</span>
            </p>
            <div className="relative mb-5">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989] text-sm">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={input}
                onChange={(e) => setInput(formatNumberInput(e.target.value))}
                className={`${inputClass} pl-10 w-full`}
                placeholder="0"
                autoFocus
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                disabled={busy}
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                disabled={busy}
                onClick={save}
                className="px-4 py-2 rounded-lg bg-[#3ECF8E] text-[#030303] text-sm font-semibold hover:bg-[#34B97D] disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}