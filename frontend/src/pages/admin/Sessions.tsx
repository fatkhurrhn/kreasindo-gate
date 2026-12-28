import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Monitor,
  RefreshCw,
  Search,
  ShieldAlert,
  Smartphone,
  User as UserIcon,
} from 'lucide-react'
import api from '../../api'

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

function isMobileUA(ua: string) {
  const lower = (ua || '').toLowerCase()
  return lower.includes('android') || lower.includes('iphone') || lower.includes('ipad')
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
  const [limit] = useState(15)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const pageRef = useRef(page)
  const searchRef = useRef(search)
  useEffect(() => { pageRef.current = page }, [page])
  useEffect(() => { searchRef.current = search }, [search])

  const load = async (p = pageRef.current, s = searchRef.current, silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    setError('')
    try {
      const res = await api.get<SessionsResponse>('/admin/sessions', {
        params: { page: p, limit, search: s },
      })
      setSessions(res.data.items)
      setTotal(res.data.total)
      setLastUpdated(Date.now())
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Gagal memuat sesi')
    } finally {
      if (!silent) setLoading(false)
      else setRefreshing(false)
    }
  }

  useEffect(() => {
    load(pageRef.current, searchRef.current)
    const t = setInterval(() => load(pageRef.current, searchRef.current, true), 30000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    load(page, searchRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

   // Auto-search dengan debounce
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      load(1, search)
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const revoke = async (id: number) => {
    setConfirmId(null)
    try {
      await api.delete(`/admin/sessions/${id}`)
      await load(pageRef.current, searchRef.current)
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

  const inputClass =
    'border border-black/15 dark:border-[#3A3A3A] rounded-lg px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent'

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
            <Monitor size={22} className="text-[#3ECF8E] shrink-0" /> Sessions
          </h1>
          <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
            Pusat pemantauan perangkat yang sedang login
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs text-[#898989] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3ECF8E] animate-pulse" />
            Auto-refresh 30s
            {lastUpdated ? ` · ${timeAgo(new Date(lastUpdated).toISOString())}` : ''}
          </span>
          <button
            onClick={() => load(pageRef.current, searchRef.current, true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Toolbar search — auto, tanpa tombol */}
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

      {error && (
        <p className="text-red-500 text-sm mb-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Memuat sesi...
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Tidak ada sesi aktif
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([uid, list]) => {
            const first = list[0]
            return (
              <div
                key={uid}
                className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] overflow-hidden"
              >
                <div className="px-4 py-3 bg-black/5 dark:bg-white/5 border-b border-black/10 dark:border-[#2E2E2E] flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="font-medium text-[#030303] dark:text-[#FAFAFA] truncate">
                      {first.full_name}
                    </span>
                    <span className="text-sm text-[#696969] dark:text-[#898989] truncate">
                      {first.email}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${
                        first.role === 'admin'
                          ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                          : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
                      }`}
                    >
                      <UserIcon size={11} /> {first.role}
                    </span>
                  </div>
                  <span className="text-xs text-[#696969] dark:text-[#898989] shrink-0">
                    {list.length} perangkat aktif
                  </span>
                </div>

                {/* Mobile: card list */}
                <div className="md:hidden divide-y divide-black/5 dark:divide-[#2A2A2A]">
                  {list.map((s) => (
                    <div key={s.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {isMobileUA(s.user_agent) ? (
                            <Smartphone size={16} className="text-[#898989] shrink-0" />
                          ) : (
                            <Monitor size={16} className="text-[#898989] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA] truncate">
                              {deviceLabel(s.user_agent)}
                            </p>
                            <p className="text-xs text-[#898989] font-mono mt-0.5">{shortId(s.id)}</p>
                          </div>
                        </div>
                        {s.is_current && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E] font-medium shrink-0">
                            Anda
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                        <div>
                          <p className="text-[#898989]">Login</p>
                          <p className="text-[#030303] dark:text-[#FAFAFA] mt-0.5">{timeAgo(s.created_at)}</p>
                        </div>
                        <div>
                          <p className="text-[#898989]">Aktivitas Terakhir</p>
                          <p className="text-[#030303] dark:text-[#FAFAFA] mt-0.5">{timeAgo(s.last_activity_at)}</p>
                        </div>
                      </div>

                      {!s.is_current && (
                        <button
                          onClick={() => setConfirmId(s.id)}
                          className="w-full mt-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 bg-red-100/70 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
                        >
                          Force Logout
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop: tabel */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-black/10 dark:border-[#2E2E2E] text-xs uppercase tracking-wide text-[#696969] dark:text-[#898989]">
                        <th className="py-2.5 px-4 font-medium">Kode Sesi</th>
                        <th className="py-2.5 px-4 font-medium">Perangkat</th>
                        <th className="py-2.5 px-4 font-medium">Login</th>
                        <th className="py-2.5 px-4 font-medium">Aktivitas Terakhir</th>
                        <th className="py-2.5 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((s) => (
                        <tr
                          key={s.id}
                          className="border-b last:border-0 border-black/5 dark:border-[#2A2A2A] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-[#030303] dark:text-[#FAFAFA]">
                                {shortId(s.id)}
                              </span>
                              {s.is_current && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E] font-medium">
                                  Anda
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2 text-[#030303] dark:text-[#FAFAFA]" title={s.user_agent}>
                              {isMobileUA(s.user_agent) ? (
                                <Smartphone size={14} className="text-[#898989] shrink-0" />
                              ) : (
                                <Monitor size={14} className="text-[#898989] shrink-0" />
                              )}
                              <span className="truncate max-w-[180px]">{deviceLabel(s.user_agent)}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4]">{timeAgo(s.created_at)}</td>
                          <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4]">{timeAgo(s.last_activity_at)}</td>
                          <td className="py-3 px-4 text-right">
                            {!s.is_current && (
                              <button
                                onClick={() => setConfirmId(s.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 bg-red-100/70 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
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
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4 text-sm">
        <span className="text-[#696969] dark:text-[#898989]">
          Total <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{total}</span> sesi · Halaman{' '}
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
      {confirmId !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold text-[#030303] dark:text-[#FAFAFA] mb-2 flex items-center gap-2">
              <ShieldAlert size={18} className="text-red-600" /> Force Logout Perangkat
            </h2>
            <p className="text-sm text-[#696969] dark:text-[#B4B4B4] mb-5 leading-relaxed">
              Yakin ingin mengakhiri sesi{' '}
              <code className="bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded text-xs font-mono">
                {shortId(confirmId)}
              </code>
              ? Perangkat tersebut akan langsung ter-logout.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmId(null)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5"
              >
                Batal
              </button>
              <button
                onClick={() => revoke(confirmId)}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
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