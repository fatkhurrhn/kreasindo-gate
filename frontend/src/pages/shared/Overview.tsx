import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Clock,
  LogIn,
  Monitor,
  Users,
  Wallet,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'
import { useAuth } from '../../AuthContext'
import { API_BASE } from '../../api'
import api from '../../api'

type AdminStats = {
  totalUsers: number
  activeSessions: number
  todayLogins: number
}

type WeekPoint = { label: string; hadir: number; total: number }

type AdminData = {
  stats: AdminStats | null
  todayAttendance: number
  checkinOpen: string
  checkinEnd: string
  checkoutOpen: string
  week: WeekPoint[]
  recentLogs: { id: number; actor_name: string; action: string; created_at: string }[]
}

type UserData = {
  today: {
    check_in_at: string | null
    check_in_status: string
    check_out_at: string | null
    check_out_status: string
  } | null
  balance: number
  sessions: number
  currentSession: boolean
  history: { attendance_date: string; check_in_status: string; check_out_status: string }[]
  recentActivity: { id: number; action: string; detail: string; created_at: string }[]
}

function formatRupiah(n: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(n)
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('id-ID', { hour12: false })
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('id-ID', { hour12: false })
}

function dayLabel(iso: string) {
  return new Date(iso).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' })
}

function localDateKey(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

export default function Overview() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  const [admin, setAdmin] = useState<AdminData | null>(null)
  const [userData, setUserData] = useState<UserData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    setLoading(true)

    if (isAdmin) {
      Promise.allSettled([
        api.get('/users?limit=1'),
        api.get('/admin/sessions?limit=100'),
        api.get('/admin/audit-logs?limit=100&action=LOGIN'),
        api.get('/admin/attendance?limit=100'),
        api.get('/admin/attendance-settings'),
      ]).then((results) => {
        const [u, s, l, att, set] = results

        const totalUsers = u.status === 'fulfilled' ? u.value.data.total : 0
        const activeSessions = s.status === 'fulfilled' ? s.value.data.total : 0
        const logs = l.status === 'fulfilled' ? l.value.data.items || [] : []
        const today = new Date().toISOString().slice(0, 10)
        const todayLogins = logs.filter((x: any) => x.created_at.startsWith(today)).length

        const attendanceItems: any[] = att.status === 'fulfilled' ? att.value.data.items || [] : []
        const settingsData = set.status === 'fulfilled' ? set.value.data : null

        // grouping 7 hari terakhir (pakai tanggal lokal, aman timezone)
        const map = new Map<string, { hadir: number; total: number }>()
        const now = new Date()
        for (let i = 6; i >= 0; i--) {
          const d = new Date(now)
          d.setDate(now.getDate() - i)
          map.set(localDateKey(d), { hadir: 0, total: 0 })
        }
        attendanceItems.forEach((a) => {
          const key = String(a.attendance_date || '').slice(0, 10)
          if (map.has(key)) {
            const cur = map.get(key)!
            cur.total += 1
            if (a.check_in_status === 'hadir' || a.check_in_status === 'telat') cur.hadir += 1
          }
        })
        const week: WeekPoint[] = Array.from(map.entries()).map(([k, v]) => ({
          label: dayLabel(k),
          hadir: v.hadir,
          total: v.total,
        }))

        setAdmin({
          stats: { totalUsers, activeSessions, todayLogins },
          todayAttendance: attendanceItems.filter(
            (a) => String(a.attendance_date || '').slice(0, 10) === today
          ).length,
          checkinOpen: settingsData?.checkin_start || '-',
          checkinEnd: settingsData?.checkin_end || '-',
          checkoutOpen: settingsData?.checkout_start || '-',
          week,
          recentLogs: logs.slice(0, 5).map((x: any) => ({
            id: x.id,
            actor_name: x.actor_name,
            action: x.action,
            created_at: x.created_at,
          })),
        })
        setLoading(false)
      })
    } else {
      Promise.allSettled([
        api.get('/attendance/today'),
        api.get('/attendance/history?limit=100'),
        api.get('/me/balance'),
        api.get('/me/sessions'),
        api.get('/me/activity?limit=5'),
      ]).then((results) => {
        const [todayRes, histRes, balRes, sesRes, actRes] = results

        const todayData =
          todayRes.status === 'fulfilled' ? todayRes.value.data.attendance : null
        const hist: any[] =
          histRes.status === 'fulfilled' ? histRes.value.data.items || [] : []
        const balance =
          balRes.status === 'fulfilled' ? balRes.value.data.balance || 0 : 0
        const sessions: any[] =
          sesRes.status === 'fulfilled' ? sesRes.value.data || [] : []
        const activity: any[] =
          actRes.status === 'fulfilled' ? actRes.value.data.items || [] : []

        setUserData({
          today: todayData
            ? {
                check_in_at: todayData.check_in_at,
                check_in_status: todayData.check_in_status,
                check_out_at: todayData.check_out_at,
                check_out_status: todayData.check_out_status,
              }
            : null,
          balance,
          sessions: sessions.length,
          currentSession: sessions.some((s) => s.is_current),
          history: hist.slice(0, 7).map((h) => ({
            attendance_date: h.attendance_date,
            check_in_status: h.check_in_status,
            check_out_status: h.check_out_status,
          })),
          recentActivity: activity.slice(0, 5).map((a) => ({
            id: a.id,
            action: a.action,
            detail: a.detail,
            created_at: a.created_at,
          })),
        })
        setLoading(false)
      })
    }
  }, [user, isAdmin])

  /* ================= ADMIN VIEW ================= */
  if (isAdmin) {
    const weekHasData = (admin?.week || []).some((w) => w.hadir > 0)

    return (
      <div className="w-full min-w-0">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA]">
            Overview Admin
          </h1>
          <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
            Ringkasan aktivitas sistem, pengguna, dan absensi
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            label="Total Pengguna"
            value={admin?.stats ? String(admin.stats.totalUsers) : loading ? '...' : '0'}
            icon={<Users size={18} className="text-[#3ECF8E]" />}
            link="/dashboard/users"
          />
          <StatCard
            label="Sesi Aktif"
            value={admin?.stats ? String(admin.stats.activeSessions) : loading ? '...' : '0'}
            icon={<Monitor size={18} className="text-[#3ECF8E]" />}
            link="/dashboard/sessions"
          />
          <StatCard
            label="Login Hari Ini"
            value={admin?.stats ? String(admin.stats.todayLogins) : loading ? '...' : '0'}
            icon={<LogIn size={18} className="text-[#3ECF8E]" />}
            link="/dashboard/audit-logs"
          />
          <StatCard
            label="Absensi Hari Ini"
            value={admin ? String(admin.todayAttendance) : loading ? '...' : '0'}
            icon={<CalendarCheck size={18} className="text-[#3ECF8E]" />}
            link="/dashboard/admin-attendance"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 size={18} className="text-[#3ECF8E]" />
              <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">
                Kehadiran 7 Hari Terakhir
              </h2>
            </div>

            {loading ? (
              <p className="text-sm text-[#898989]">Memuat grafik...</p>
            ) : !weekHasData ? (
              <div className="h-[220px] flex items-center justify-center text-sm text-[#898989]">
                Belum ada data kehadiran dalam 7 hari terakhir
              </div>
            ) : (
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={admin?.week || []} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="hadirGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3ECF8E" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#3ECF8E" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#898989' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#898989' }}
                      axisLine={false}
                      tickLine={false}
                      width={32}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 10,
                        fontSize: 12,
                        border: '1px solid rgba(0,0,0,0.1)',
                        background: 'rgba(255,255,255,0.95)',
                        color: '#030303',
                      }}
                      formatter={(value: any) => [`${value} hadir`, 'Kehadiran']}
                      labelStyle={{ color: '#696969' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="hadir"
                      stroke="#3ECF8E"
                      strokeWidth={2.5}
                      fill="url(#hadirGradient)"
                      dot={{ r: 3, fill: '#3ECF8E', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#3ECF8E', stroke: '#fff', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
            <div className="flex items-center gap-2 mb-4">
              <Clock size={18} className="text-[#3ECF8E]" />
              <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">Jadwal Absensi</h2>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#696969] dark:text-[#898989]">Masuk dibuka</span>
                <span className="text-[#030303] dark:text-[#FAFAFA] font-medium tabular-nums">
                  {admin?.checkinOpen || '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#696969] dark:text-[#898989]">Batas hadir</span>
                <span className="text-[#030303] dark:text-[#FAFAFA] font-medium tabular-nums">
                  {admin?.checkinEnd || '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#696969] dark:text-[#898989]">Pulang dibuka</span>
                <span className="text-[#030303] dark:text-[#FAFAFA] font-medium tabular-nums">
                  {admin?.checkoutOpen || '-'}
                </span>
              </div>
            </div>
            <Link
              to="/dashboard/system-settings"
              className="inline-flex items-center gap-1.5 mt-5 text-sm text-[#24B47E] dark:text-[#3ECF8E] hover:underline font-medium"
            >
              Atur jadwal <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        <div className="mt-4 bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity size={18} className="text-[#3ECF8E]" />
              <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">
                Aktivitas Terbaru
              </h2>
            </div>
            <Link
              to="/dashboard/audit-logs"
              className="text-xs text-[#24B47E] dark:text-[#3ECF8E] hover:underline"
            >
              Lihat semua
            </Link>
          </div>
          {loading ? (
            <p className="text-sm text-[#898989]">Memuat...</p>
          ) : admin && admin.recentLogs.length > 0 ? (
            <div className="space-y-2">
              {admin.recentLogs.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 text-sm py-2 border-b last:border-0 border-black/5 dark:border-[#2A2A2A]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/5 text-[#696969] dark:text-[#898989] font-medium whitespace-nowrap">
                      {r.action}
                    </span>
                    <span className="text-[#030303] dark:text-[#FAFAFA] truncate">
                      {r.actor_name}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#898989] whitespace-nowrap tabular-nums">
                    {formatDateTime(r.created_at)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#898989]">Belum ada aktivitas.</p>
          )}
        </div>
      </div>
    )
  }

  /* ================= USER VIEW ================= */
  return (
    <div className="w-full min-w-0">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA]">
          Halo, {user?.full_name}
        </h1>
        <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
          Selamat datang di Kreasindo Gate
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center gap-4 mb-4">
            {user?.avatar_url ? (
              <img
                src={API_BASE + user.avatar_url}
                alt="avatar"
                className="w-14 h-14 rounded-full object-cover"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#3ECF8E] text-[#030303] flex items-center justify-center text-lg font-bold">
                {user?.full_name?.charAt(0)?.toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-medium text-[#030303] dark:text-[#FAFAFA] truncate">
                {user?.full_name}
              </p>
              <p className="text-sm text-[#696969] dark:text-[#898989] truncate">{user?.email}</p>
            </div>
          </div>

          <div className="bg-black/5 dark:bg-white/5 rounded-lg p-4">
            <p className="text-xs text-[#898989] flex items-center gap-1.5">
              <Wallet size={13} /> Saldo Anda
            </p>
            <p className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] mt-1 tabular-nums">
              {loading ? '...' : formatRupiah(userData?.balance || 0)}
            </p>
          </div>

          <Link
            to="/dashboard/profile"
            className="inline-flex items-center gap-1.5 mt-4 text-sm text-[#24B47E] dark:text-[#3ECF8E] hover:underline font-medium"
          >
            Lengkapi profil <ArrowRight size={14} />
          </Link>
        </div>

        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarCheck size={18} className="text-[#3ECF8E]" />
            <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">Absensi Hari Ini</h2>
          </div>

          {loading ? (
            <p className="text-sm text-[#898989]">Memuat...</p>
          ) : userData?.today ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#696969] dark:text-[#898989]">Masuk</span>
                <div className="text-right">
                  <p className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA] tabular-nums">
                    {userData.today.check_in_at
                      ? formatTime(userData.today.check_in_at)
                      : '-'}
                  </p>
                  {userData.today.check_in_status && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                      {userData.today.check_in_status}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#696969] dark:text-[#898989]">Pulang</span>
                <div className="text-right">
                  <p className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA] tabular-nums">
                    {userData.today.check_out_at
                      ? formatTime(userData.today.check_out_at)
                      : '-'}
                  </p>
                  {userData.today.check_out_status && (
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                        userData.today.check_out_status === 'potong'
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                          : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
                      }`}
                    >
                      {userData.today.check_out_status}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#898989]">Belum ada data absensi hari ini.</p>
          )}

          <Link
            to="/dashboard/attendance"
            className="inline-flex items-center gap-1.5 mt-4 text-sm text-[#24B47E] dark:text-[#3ECF8E] hover:underline font-medium"
          >
            Ke halaman absensi <ArrowRight size={14} />
          </Link>
        </div>

        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Monitor size={18} className="text-[#3ECF8E]" />
            <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">Sesi Aktif</h2>
          </div>
          <p className="text-3xl font-bold text-[#030303] dark:text-[#FAFAFA] tabular-nums">
            {loading ? '...' : userData?.sessions || 0}
          </p>
          <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
            perangkat sedang login dengan akun ini
          </p>
          <Link
            to="/dashboard/my-sessions"
            className="inline-flex items-center gap-1.5 mt-4 text-sm text-[#24B47E] dark:text-[#3ECF8E] hover:underline font-medium"
          >
            Kelola sesi <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarCheck size={18} className="text-[#3ECF8E]" />
            <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">
              Rekap Absensi Terakhir
            </h2>
          </div>
          {loading ? (
            <p className="text-sm text-[#898989]">Memuat...</p>
          ) : userData && userData.history.length > 0 ? (
            <div className="space-y-2">
              {userData.history.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-sm py-2 border-b last:border-0 border-black/5 dark:border-[#2A2A2A]"
                >
                  <span className="text-[#030303] dark:text-[#FAFAFA] tabular-nums">
                    {h.attendance_date}
                  </span>
                  <div className="flex gap-1.5">
                    <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                      {h.check_in_status || '-'}
                    </span>
                    {h.check_out_status && (
                      <span
                        className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                          h.check_out_status === 'potong'
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                            : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
                        }`}
                      >
                        {h.check_out_status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#898989]">Belum ada riwayat absensi.</p>
          )}
        </div>

        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity size={18} className="text-[#3ECF8E]" />
              <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">
                Aktivitas Terbaru
              </h2>
            </div>
            <Link
              to="/dashboard/activity"
              className="text-xs text-[#24B47E] dark:text-[#3ECF8E] hover:underline"
            >
              Lihat semua
            </Link>
          </div>
          {loading ? (
            <p className="text-sm text-[#898989]">Memuat...</p>
          ) : userData && userData.recentActivity.length > 0 ? (
            <div className="space-y-2">
              {userData.recentActivity.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start justify-between gap-3 text-sm py-2 border-b last:border-0 border-black/5 dark:border-[#2A2A2A]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#030303] dark:text-[#FAFAFA]">
                      {a.action}
                    </p>
                    {a.detail && (
                      <p className="text-[11px] text-[#898989] truncate mt-0.5">{a.detail}</p>
                    )}
                  </div>
                  <span className="text-[11px] text-[#898989] whitespace-nowrap tabular-nums">
                    {formatDateTime(a.created_at)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#898989]">Belum ada aktivitas.</p>
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  icon,
  link,
}: {
  label: string
  value: string
  icon: ReactNode
  link: string
}) {
  return (
    <Link
      to={link}
      className="group bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4 hover:border-[#3ECF8E]/50 transition-colors"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-[#696969] dark:text-[#898989]">{label}</span>
        {icon}
      </div>
      <p className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] tabular-nums">
        {value}
      </p>
      <span className="inline-flex items-center gap-1 mt-2 text-[11px] text-[#898989] group-hover:text-[#24B47E] dark:group-hover:text-[#3ECF8E] transition-colors">
        Lihat detail <ArrowRight size={11} />
      </span>
    </Link>
  )
}