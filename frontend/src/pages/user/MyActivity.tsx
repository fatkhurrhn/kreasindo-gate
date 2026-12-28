import { useEffect, useState } from 'react'
import {
  Activity,
  ChevronLeft,
  ChevronRight,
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
  FORCE_LOGOUT_DEVICE: 'bg-red-100 text-red-700',
  FORCE_LOGOUT_ALL: 'bg-red-100 text-red-700',
  LOGOUT_DEVICE: 'bg-red-100 text-red-700',
  LOGOUT_OTHER_DEVICES: 'bg-red-100 text-red-700',
  IDLE_LOGOUT: 'bg-gray-200 text-gray-700',
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString()
}

export default function MyActivity() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async (p = page) => {
    setLoading(true)
    try {
      const res = await api.get<AuditResponse>('/me/activity', {
        params: { page: p, limit },
      })
      setLogs(res.data.items)
      setTotal(res.data.total)
      setError('')
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Gagal memuat aktivitas')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  const totalPages = Math.max(1, Math.ceil(total / limit))

  const actionBadgeClass = (action: string) =>
    `text-[11px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${
      ACTION_COLORS[action] || 'bg-gray-100 text-gray-700'
    }`

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
          <Activity size={22} className="text-[#3ECF8E] shrink-0" /> Aktivitas Saya
        </h1>
        <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
          Riwayat aktivitas akun Anda ({total} entri)
        </p>
      </div>

      {error && (
        <p className="text-red-500 text-sm mb-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Memuat aktivitas...
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Belum ada aktivitas
        </div>
      ) : (
        <>
          {/* Mobile: card list */}
          <div className="md:hidden space-y-3">
            {logs.map((l) => (
              <div
                key={l.id}
                className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className={actionBadgeClass(l.action)}>{l.action}</span>
                  <span className="text-[11px] text-[#898989] whitespace-nowrap tabular-nums">
                    {formatDate(l.created_at)}
                  </span>
                </div>
                {l.detail && (
                  <p className="text-xs text-[#696969] dark:text-[#B4B4B4] break-words">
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
                    <th className="py-3 px-4 font-medium">Aksi</th>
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
                      <td className="py-3 px-4 text-[#898989] text-xs whitespace-nowrap tabular-nums">
                        {formatDate(l.created_at)}
                      </td>
                      <td className="py-3 px-4">
                        <span className={actionBadgeClass(l.action)}>{l.action}</span>
                      </td>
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