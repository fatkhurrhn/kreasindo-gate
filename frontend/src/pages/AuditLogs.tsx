import { useEffect, useState } from 'react'
import api from '../api'

type AuditLog = {
  id: number
  actor_id: number | null
  actor_name: string
  action: string
  target: string
  detail: string
  created_at: string
}

type AuditResponse = {
  items: AuditLog[]
  total: number
  page: number
  limit: number
}

const ACTION_COLORS: Record<string, string> = {
  LOGIN: 'bg-green-100 text-green-700',
  LOGOUT: 'bg-gray-200 text-gray-700',
  REGISTER: 'bg-blue-100 text-blue-700',
  UPDATE_PROFILE: 'bg-blue-100 text-blue-700',
  UPLOAD_AVATAR: 'bg-blue-100 text-blue-700',
  CHANGE_PASSWORD: 'bg-yellow-100 text-yellow-700',
  RESET_PASSWORD: 'bg-orange-100 text-orange-700',
  FORCE_LOGOUT_DEVICE: 'bg-red-100 text-red-700',
  FORCE_LOGOUT_ALL: 'bg-red-100 text-red-700',
  LOGOUT_DEVICE: 'bg-red-100 text-red-700',
  LOGOUT_OTHER_DEVICES: 'bg-red-100 text-red-700',
  DELETE_USER: 'bg-red-200 text-red-800',
  IDLE_LOGOUT: 'bg-gray-200 text-gray-700',
}

const ACTIONS = Object.keys(ACTION_COLORS)

function formatDate(iso: string) {
  return new Date(iso).toLocaleString()
}

export default function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async (p = page, s = search, a = actionFilter) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get<AuditResponse>('/admin/audit-logs', {
        params: { page: p, limit, search: s, action: a },
      })
      setLogs(res.data.items)
      setTotal(res.data.total)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Gagal memuat audit logs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page, search, actionFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  const applySearch = () => {
    setPage(1)
    load(1, search, actionFilter)
  }

  const exportCSV = () => {
    const header = ['id', 'created_at', 'actor_name', 'action', 'target', 'detail']
    const rows = logs.map((l) =>
      [l.id, l.created_at, l.actor_name, l.action, l.target, l.detail]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    )
    const csv = [header.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-logs-page${page}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div>
          <h1 className="text-2xl font-bold">Audit Log</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Catatan aktivitas ({total} entri)
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportCSV}
            className="px-4 py-2 bg-white dark:bg-gray-700 border rounded text-sm hover:bg-gray-50 dark:border-gray-600"
          >
            Export CSV
          </button>
          <button
            onClick={() => load()}
            className="px-4 py-2 bg-white dark:bg-gray-700 border rounded text-sm hover:bg-gray-50 dark:border-gray-600"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="Cari nama, target, detail..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && applySearch()}
          className="border rounded px-3 py-2 text-sm w-64 dark:bg-gray-700 dark:border-gray-600"
        />
        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value)
            setPage(1)
            load(1, search, e.target.value)
          }}
          className="border rounded px-3 py-2 text-sm dark:bg-gray-700 dark:border-gray-600"
        >
          <option value="">Semua Aksi</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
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
      ) : logs.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center text-gray-500">
          Tidak ada aktivitas
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr className="border-b dark:border-gray-600 text-gray-600 dark:text-gray-300">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Aksi</th>
                <th className="py-3 px-4">Target</th>
                <th className="py-3 px-4">Detail</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b last:border-0 dark:border-gray-700">
                  <td className="py-3 px-4 text-gray-500 text-xs whitespace-nowrap">
                    {formatDate(l.created_at)}
                  </td>
                  <td className="py-3 px-4">{l.actor_name}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2 py-0.5 rounded font-medium ${
                        ACTION_COLORS[l.action] || 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {l.action}
                    </span>
                  </td>
                  <td className="py-3 px-4">{l.target}</td>
                  <td className="py-3 px-4 text-gray-600 dark:text-gray-400 text-xs break-all">
                    {l.detail}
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
    </div>
  )
}