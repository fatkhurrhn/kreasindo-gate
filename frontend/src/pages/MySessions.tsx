import { useEffect, useState } from 'react'
import api from '../api'
import { useToast } from '../components/Toast'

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
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Sesi Saya</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Perangkat yang sedang login dengan akun Anda
          </p>
        </div>
        {sessions.length > 1 && (
          <button
            onClick={() => setConfirmOthers(true)}
            className="px-4 py-2 bg-red-600 text-white rounded text-sm hover:bg-red-700"
          >
            Logout Semua Perangkat Lain
          </button>
        )}
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : sessions.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center text-gray-500">
          Tidak ada sesi aktif
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr className="border-b dark:border-gray-600 text-gray-600 dark:text-gray-300">
                <th className="py-3 px-4">Kode Sesi</th>
                <th className="py-3 px-4">Perangkat</th>
                <th className="py-3 px-4">Login</th>
                <th className="py-3 px-4">Aktivitas Terakhir</th>
                <th className="py-3 px-4">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-b last:border-0 dark:border-gray-700">
                  <td className="py-3 px-4 font-mono text-xs">
                    {shortId(s.id)}
                    {s.is_current && (
                      <span className="ml-1 text-green-600 text-xs">(Perangkat Ini)</span>
                    )}
                  </td>
                  <td className="py-3 px-4" title={s.user_agent}>
                    {deviceLabel(s.user_agent)}
                  </td>
                  <td className="py-3 px-4">{timeAgo(s.created_at)}</td>
                  <td className="py-3 px-4">{timeAgo(s.last_activity_at)}</td>
                  <td className="py-3 px-4">
                    {!s.is_current && (
                      <button
                        onClick={() => setConfirmId(s.id)}
                        className="text-red-600 hover:underline"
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
      )}

      {confirmId !== null && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-80">
            <h2 className="text-lg font-semibold mb-2 dark:text-gray-100">Logout Perangkat</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-5">
              Yakin ingin mengakhiri sesi {shortId(confirmId)}?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmId(null)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50 dark:text-gray-200 dark:border-gray-600"
              >
                Batal
              </button>
              <button
                onClick={() => revokeOne(confirmId)}
                className="px-4 py-2 rounded bg-red-600 text-white text-sm hover:bg-red-700"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmOthers && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-80">
            <h2 className="text-lg font-semibold mb-2 dark:text-gray-100">Logout Semua Perangkat Lain</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-5">
              Semua perangkat lain yang login dengan akun ini akan langsung ter-logout. Perangkat ini tetap aktif.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmOthers(false)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50 dark:text-gray-200 dark:border-gray-600"
              >
                Batal
              </button>
              <button
                onClick={revokeOthers}
                className="px-4 py-2 rounded bg-red-600 text-white text-sm hover:bg-red-700"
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