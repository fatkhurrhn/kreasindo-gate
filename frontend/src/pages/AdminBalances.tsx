import { useEffect, useState } from 'react'
import api from '../api'
import type { User } from '../AuthContext'
import { useAuth } from '../AuthContext'
import { useToast } from '../components/Toast'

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

  const applySearch = () => {
    setPage(1)
    load(1, search)
  }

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

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Kelola Saldo</h1>

      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="Cari nama atau email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && applySearch()}
          className="border rounded px-3 py-2 text-sm w-64 dark:bg-gray-700 dark:border-gray-600"
        />
        <button
          onClick={applySearch}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
        >
          Cari
        </button>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr className="border-b dark:border-gray-600">
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4 text-right">Saldo</th>
                <th className="py-3 px-4">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b last:border-0 dark:border-gray-700">
                  <td className="py-3 px-4">{u.full_name}</td>
                  <td className="py-3 px-4">{u.email}</td>
                  <td className="py-3 px-4 text-right font-medium">{formatRupiah(u.balance)}</td>
                  <td className="py-3 px-4">
                    {currentUser?.id !== u.id && (
                      <button
                        onClick={() => openEdit(u)}
                        className="text-blue-600 hover:underline"
                      >
                        Set Saldo
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between mt-4 text-sm">
        <span className="text-gray-500">
          Total {total} · Halaman {page} dari {totalPages}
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

      {editing && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-96">
            <h2 className="text-lg font-semibold mb-2 dark:text-gray-100">Set Saldo</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
              {editing.full_name} ({editing.email})
            </p>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={input}
                onChange={(e) => setInput(formatNumberInput(e.target.value))}
                className="w-full border rounded pl-10 pr-3 py-2 mb-4 dark:bg-gray-700 dark:border-gray-600"
                placeholder="0"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                disabled={busy}
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50 dark:text-gray-200 dark:border-gray-600"
              >
                Batal
              </button>
              <button
                disabled={busy}
                onClick={save}
                className="px-4 py-2 rounded bg-blue-600 text-white text-sm hover:bg-blue-700 disabled:opacity-50"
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