import { useEffect, useState } from 'react'
import api from '../api'

type SessionInfo = {
  id: number
  user_id: number
  email: string
  full_name: string
  role: string
  user_agent: string
  last_activity_at: string
  created_at: string
  expires_at: string
  is_current: boolean
}

type SessionsResponse = {
  items: SessionInfo[]
  total: number
  page: number
  limit: number
}

function shortId(n: number) {
  return 'SES-' + String(n).padStart(6, '0')
}

function deviceLabel(ua: string) {
  if (!ua) return 'Unknown Device'
  const lower = ua.toLowerCase()
  let browser = 'Browser'
  if (lower.includes('chrome')) browser = 'Chrome'
  else if (lower.includes('firefox')) browser = 'Firefox'
  else if (lower.includes('safari')) browser = 'Safari'
  else if (lower.includes('edge')) browser = 'Edge'
  let os = 'Unknown OS'
  if (lower.includes('mac os')) os = 'macOS'
  else if (lower.includes('windows')) os = 'Windows'
  else if (lower.includes('linux')) os = 'Linux'
  else if (lower.includes('iphone') || lower.includes('ipad')) os = 'iOS'
  else if (lower.includes('android')) os = 'Android'
  return `${browser} · ${os}`
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'baru saja'
  if (m < 60) return `${m} menit lalu`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} jam lalu`
  return `${Math.floor(h / 24)} hari lalu`
}

export default function Sessions() {
  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const load = async (p = page, s = search) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get<SessionsResponse>('/admin/sessions', {
        params: { page: p, limit, search: s },
      })
      setSessions(res.data.items)
      setTotal(res.data.total)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Gagal memuat sesi')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page, search)
    const t = setInterval(() => load(page, search), 30000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  const applySearch = () => {
    setPage(1)
    load(1, search)
  }

  const revoke = async (id: number) => {
    setConfirmId(null)
    try {
      await api.delete(`/admin/sessions/${id}`)
      await load()
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Gagal revoke sesi')
    }
  }

  const grouped = sessions.reduce<Record<number, SessionInfo[]>>((acc, s) => {
    if (!acc[s.user_id]) acc[s.user_id] = []
    acc[s.user_id].push(s)
    return acc
  }, {})

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div>
          <h1 className="text-2xl font-bold">Sessions</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Pusat pemantauan perangkat yang sedang login
          </p>
        </div>
        <button
          onClick={() => load()}
          className="px-4 py-2 bg-white dark:bg-gray-700 border rounded text-sm hover:bg-gray-50 dark:border-gray-600"
        >
          Refresh
        </button>
      </div>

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

      {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

      {loading ? (
        <p>Loading...</p>
      ) : sessions.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center text-gray-500">
          Tidak ada sesi aktif
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([uid, list]) => {
            const first = list[0]
            return (
              <div key={uid} className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 dark:bg-gray-700 border-b flex justify-between items-center">
                  <div>
                    <span className="font-medium">{first.full_name}</span>
                    <span className="text-sm text-gray-500 ml-2">{first.email}</span>
                    <span
                      className={`ml-2 text-xs px-2 py-0.5 rounded ${
                        first.role === 'admin'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {first.role}
                    </span>
                  </div>
                  <span className="text-xs text-gray-500">
                    {list.length} perangkat aktif
                  </span>
                </div>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-gray-500 dark:border-gray-700">
                      <th className="py-2 px-4">Kode Sesi</th>
                      <th className="py-2 px-4">Perangkat</th>
                      <th className="py-2 px-4">Login</th>
                      <th className="py-2 px-4">Aktivitas Terakhir</th>
                      <th className="py-2 px-4">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((s) => (
                      <tr key={s.id} className="border-b last:border-0 dark:border-gray-700">
                        <td className="py-2 px-4 font-mono text-xs">
                          {shortId(s.id)}
                          {s.is_current && (
                            <span className="ml-1 text-green-600 text-xs">(Anda)</span>
                          )}
                        </td>
                        <td className="py-2 px-4" title={s.user_agent}>
                          {deviceLabel(s.user_agent)}
                        </td>
                        <td className="py-2 px-4">{timeAgo(s.created_at)}</td>
                        <td className="py-2 px-4">{timeAgo(s.last_activity_at)}</td>
                        <td className="py-2 px-4">
                          {!s.is_current && (
                            <button
                              onClick={() => setConfirmId(s.id)}
                              className="text-red-600 hover:underline"
                            >
                              Force Logout
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          })}
        </div>
      )}

      <div className="flex items-center justify-between mt-4 text-sm">
        <span className="text-gray-500">
          Total {total} sesi · Halaman {page} dari {totalPages}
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

      {confirmId !== null && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-80">
            <h2 className="text-lg font-semibold mb-2 dark:text-gray-100">Force Logout Perangkat</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-5">
              Yakin ingin mengakhiri sesi {shortId(confirmId)}? Perangkat tersebut akan langsung ter-logout.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmId(null)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50 dark:text-gray-200 dark:border-gray-600"
              >
                Batal
              </button>
              <button
                onClick={() => revoke(confirmId)}
                className="px-4 py-2 rounded bg-red-600 text-white text-sm hover:bg-red-700"
              >
                Force Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}