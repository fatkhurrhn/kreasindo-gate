import { useEffect, useState } from 'react'
import { Monitor, ShieldAlert, Smartphone } from 'lucide-react'
import api from '../../api'
import { useToast } from '../../components/Toast'

type SessionInfo = {
  id: number
  user_agent: string
  last_activity_at: string
  created_at: string
  expires_at: string
  is_current: boolean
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

export default function MySessions() {
  const { showToast } = useToast()
  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [confirmOthers, setConfirmOthers] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get<SessionInfo[]>('/me/sessions')
      setSessions(res.data)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const revokeOne = async (id: number) => {
    setConfirmId(null)
    try {
      await api.delete(`/me/sessions/${id}`)
      showToast('Perangkat berhasil di-logout', 'success')
      await load()
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal logout perangkat', 'error')
    }
  }

  const revokeOthers = async () => {
    setConfirmOthers(false)
    try {
      await api.post('/me/sessions/logout-others')
      showToast('Semua perangkat lain berhasil di-logout', 'success')
      await load()
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal logout perangkat lain', 'error')
    }
  }

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
            <Monitor size={22} className="text-[#3ECF8E] shrink-0" /> Sesi Saya
          </h1>
          <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
            Perangkat yang sedang login dengan akun Anda
          </p>
        </div>
        {sessions.length > 1 && (
          <button
            onClick={() => setConfirmOthers(true)}
            className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors shrink-0 self-start"
          >
            <ShieldAlert size={15} /> Logout Semua Perangkat Lain
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Memuat sesi...
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Tidak ada sesi aktif
        </div>
      ) : (
        <>
          {/* Mobile: card list */}
          <div className="md:hidden space-y-3">
            {sessions.map((s) => (
              <div
                key={s.id}
                className={`bg-white dark:bg-[#1F1F1F] rounded-xl border p-4 ${
                  s.is_current
                    ? 'border-[#3ECF8E]/40 dark:border-[#3ECF8E]/30'
                    : 'border-black/10 dark:border-[#2E2E2E]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isMobileUA(s.user_agent) ? (
                      <Smartphone size={18} className="text-[#898989] shrink-0" />
                    ) : (
                      <Monitor size={18} className="text-[#898989] shrink-0" />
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
                      Perangkat Ini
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
                    Logout Perangkat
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
                    <th className="py-3 px-4 font-medium">Kode Sesi</th>
                    <th className="py-3 px-4 font-medium">Perangkat</th>
                    <th className="py-3 px-4 font-medium">Login</th>
                    <th className="py-3 px-4 font-medium">Aktivitas Terakhir</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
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
                              Perangkat Ini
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
                            Logout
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

      {/* Modal konfirmasi satu perangkat */}
      {confirmId !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold text-[#030303] dark:text-[#FAFAFA] mb-2 flex items-center gap-2">
              <ShieldAlert size={18} className="text-red-600" /> Logout Perangkat
            </h2>
            <p className="text-sm text-[#696969] dark:text-[#B4B4B4] mb-5 leading-relaxed">
              Yakin ingin mengakhiri sesi{' '}
              <code className="bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded text-xs font-mono">
                {shortId(confirmId)}
              </code>
              ?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmId(null)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5"
              >
                Batal
              </button>
              <button
                onClick={() => revokeOne(confirmId)}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal konfirmasi semua perangkat lain */}
      {confirmOthers && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold text-[#030303] dark:text-[#FAFAFA] mb-2 flex items-center gap-2">
              <ShieldAlert size={18} className="text-red-600" /> Logout Semua Perangkat Lain
            </h2>
            <p className="text-sm text-[#696969] dark:text-[#B4B4B4] mb-5 leading-relaxed">
              Semua perangkat lain yang login dengan akun ini akan langsung ter-logout. Perangkat ini tetap aktif.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmOthers(false)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5"
              >
                Batal
              </button>
              <button
                onClick={revokeOthers}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
              >
                Logout Semua
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}