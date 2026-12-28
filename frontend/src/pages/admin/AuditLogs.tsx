import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  ScrollText,
  Search,
} from 'lucide-react'
import api from '../../api'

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
  const [limit] = useState(20)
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

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      load(1, search, actionFilter)
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  useEffect(() => {
    setPage(1)
    load(1, search, actionFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionFilter])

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

  const inputClass =
    'border border-black/15 dark:border-[#3A3A3A] rounded-lg px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent'

  const actionBadgeClass = (action: string) =>
    `text-[11px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${
      ACTION_COLORS[action] || 'bg-gray-100 text-gray-700'
    }`

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
            <ScrollText size={22} className="text-[#3ECF8E] shrink-0" /> Audit Log
          </h1>
          <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
            Catatan aktivitas ({total} entri)
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={exportCSV}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <Download size={15} /> Export CSV
          </button>
          <button
            onClick={() => load()}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989]" />
            <input
              type="text"
              placeholder="Cari nama, target, detail..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} pl-9 w-full`}
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className={`${inputClass} sm:w-52 w-full`}
          >
            <option value="">Semua Aksi</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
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
          Memuat audit log...
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Tidak ada aktivitas
        </div>
      ) : (
        <>
          {/* Mobile: card list */}
          <div className="md:hidden space-y-3">
            {logs.map((l, idx) => (
              <div
                key={l.id}
                className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] text-[#898989] tabular-nums">
                      #{(page - 1) * limit + idx + 1}
                    </span>
                    <span className={actionBadgeClass(l.action)}>{l.action}</span>
                  </div>
                  <span className="text-[11px] text-[#898989] whitespace-nowrap">
                    {formatDate(l.created_at)}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA] truncate">
                  {l.actor_name}
                </p>
                {l.target && (
                  <p className="text-xs text-[#696969] dark:text-[#898989] mt-0.5 break-all">
                    Target: {l.target}
                  </p>
                )}
                {l.detail && (
                  <p className="text-xs text-[#696969] dark:text-[#B4B4B4] mt-2 break-words">
                    {l.detail}
                  </p>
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
                    <th className="py-3 px-4 font-medium">Waktu</th>
                    <th className="py-3 px-4 font-medium">Actor</th>
                    <th className="py-3 px-4 font-medium">Aksi</th>
                    <th className="py-3 px-4 font-medium">Target</th>
                    <th className="py-3 px-4 font-medium">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l, idx) => (
                    <tr
                      key={l.id}
                      className="border-b last:border-0 border-black/5 dark:border-[#2A2A2A] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-3 px-4 text-[#898989] tabular-nums">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="py-3 px-4 text-[#898989] text-xs whitespace-nowrap">
                        {formatDate(l.created_at)}
                      </td>
                      <td className="py-3 px-4 text-[#030303] dark:text-[#FAFAFA]">{l.actor_name}</td>
                      <td className="py-3 px-4">
                        <span className={actionBadgeClass(l.action)}>{l.action}</span>
                      </td>
                      <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4]">{l.target}</td>
                      <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4] text-xs break-all">
                        {l.detail}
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
    </div>
  )
}