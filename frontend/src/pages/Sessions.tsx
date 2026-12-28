import { useEffect, useState } from 'react'
import api from '../api'

type SessionInfo = {
  id: number
  user_id: number
  email: string
  username: string
  role: string
  user_agent: string
  last_activity_at: string
  created_at: string
  expires_at: string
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
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/admin/sessions')
      setSessions(res.data)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Gagal memuat sesi')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [])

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

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Sessions</h1>
          <p className="text-sm text-gray-500">
            Pusat pemantauan perangkat yang sedang login
          </p>
        </div>
        <button
          onClick={load}
          className="px-4 py-2 bg-white border rounded text-sm hover:bg-gray-50"
        >
          Refresh
        </button>
      </div>

      {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

      {loading ? (
        <p>Loading...</p>
      ) : sessions.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          Tidak ada sesi aktif
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([uid, list]) => {
            const first = list[0]
            return (
              <div key={uid} className="bg-white rounded-lg shadow overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 border-b flex justify-between items-center">
                  <div>
                    <span className="font-medium">{first.username}</span>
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
                    <tr className="border-b text-gray-500">
                      <th className="py-2 px-4">Kode Sesi</th>
                      <th className="py-2 px-4">Perangkat</th>
                      <th className="py-2 px-4">Login</th>
                      <th className="py-2 px-4">Aktivitas Terakhir</th>
                      <th className="py-2 px-4">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((s) => (
                      <tr key={s.id} className="border-b last:border-0">
                        <td className="py-2 px-4 font-mono text-xs">
                          {shortId(s.id)}
                        </td>
                        <td className="py-2 px-4" title={s.user_agent}>
                          {deviceLabel(s.user_agent)}
                        </td>
                        <td className="py-2 px-4">{timeAgo(s.created_at)}</td>
                        <td className="py-2 px-4">{timeAgo(s.last_activity_at)}</td>
                        <td className="py-2 px-4">
                          <button
                            onClick={() => setConfirmId(s.id)}
                            className="text-red-600 hover:underline"
                          >
                            Force Logout
                          </button>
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

      {confirmId !== null && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-80">
            <h2 className="text-lg font-semibold mb-2">Force Logout Perangkat</h2>
            <p className="text-sm text-gray-600 mb-5">
              Yakin ingin mengakhiri sesi {shortId(confirmId)}? Perangkat tersebut akan langsung ter-logout.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmId(null)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50"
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