import { useState, useEffect } from 'react'
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  User as UserIcon,
  Users,
  KeyRound,
  ScrollText,
  ClipboardCheck,
  Wallet,
  Settings,
  CalendarCheck,
  History,
  Activity,
  Moon,
  Sun,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import Header from '../../components/Header'
import { useAuth } from '../../AuthContext'
import { useSystemTime } from '../../useSystemTime'

const ADMIN_MENU = [
  { to: '/dashboard', label: 'Overview' },
  // { to: '/dashboard/profile', label: 'Profile' },
  { to: '/dashboard/users', label: 'Users' },
  { to: '/dashboard/sessions', label: 'Sessions' },
  { to: '/dashboard/audit-logs', label: 'Audit Log' },
  { to: '/dashboard/admin-attendance', label: 'Pantau Absensi' },
  { to: '/dashboard/admin-balances', label: 'Kelola Saldo' },
  { to: '/dashboard/system-settings', label: 'Pengaturan Sistem' },
]

const USER_MENU = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/dashboard/attendance', label: 'Absensi' },
  { to: '/dashboard/attendance-history', label: 'Rekap Absensi' },
  { to: '/dashboard/balance', label: 'Saldo' },
  { to: '/dashboard/activity', label: 'Aktivitas Saya' },
  { to: '/dashboard/my-sessions', label: 'Sesi Saya' },
  // { to: '/dashboard/profile', label: 'Profile' },
]

const TITLES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/profile': 'Profile',
  '/dashboard/users': 'Users',
  '/dashboard/sessions': 'Sessions',
  '/dashboard/audit-logs': 'Audit Log',
  '/dashboard/activity': 'Aktivitas Saya',
  '/dashboard/my-sessions': 'Sesi Saya',
  '/dashboard/attendance': 'Absensi',
  '/dashboard/attendance-history': 'Rekap Absensi',
  '/dashboard/balance': 'Saldo',
  '/dashboard/admin-attendance': 'Pantau Absensi',
  '/dashboard/admin-balances': 'Kelola Saldo',
  '/dashboard/system-settings': 'Pengaturan Sistem',
}

const MENU_ICONS: Record<string, typeof LayoutDashboard> = {
  'Overview': LayoutDashboard,
  'Profile': UserIcon,
  'Users': Users,
  'Sessions': KeyRound,
  'Audit Log': ScrollText,
  'Pantau Absensi': ClipboardCheck,
  'Kelola Saldo': Wallet,
  'Pengaturan Sistem': Settings,
  'Absensi': CalendarCheck,
  'Rekap Absensi': History,
  'Saldo': Wallet,
  'Aktivitas Saya': Activity,
  'Sesi Saya': KeyRound,
}

function formatDateTime(ms: number) {
  return new Date(ms).toLocaleString('id-ID', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showConfirm, setShowConfirm] = useState(false)
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('theme')
    if (saved) return saved === 'dark'
    return true // default dark
  })
  const { timeMs } = useSystemTime()

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (dark) document.documentElement.classList.add('dark')
    else document.documentElement.classList.remove('dark')
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const confirmLogout = async () => {
    setShowConfirm(false)
    await logout()
    navigate('/login')
  }

  const menu = user?.role === 'admin' ? ADMIN_MENU : USER_MENU

  const renderNav = (collapsed: boolean) => (
    <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
      {menu.map((m) => {
        const active = location.pathname === m.to
        const Icon = MENU_ICONS[m.label] || LayoutDashboard
        return (
          <Link
            key={m.to}
            to={m.to}
            title={collapsed ? m.label : undefined}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
              active
                ? 'bg-[#3ECF8E] text-[#030303] font-medium'
                : 'text-gray-300 hover:bg-white/5 hover:text-white'
            } ${collapsed ? 'justify-center' : ''}`}
          >
            <Icon size={18} className="shrink-0" />
            {!collapsed && <span className="truncate">{m.label}</span>}
          </Link>
        )
      })}
    </nav>
  )

  const renderSidebarFooter = (collapsed: boolean) => (
    <div className="p-3 border-t border-white/10 space-y-2">
      <button
        onClick={() => setDark((d) => !d)}
        title="Toggle dark mode"
        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        {dark ? <Sun size={18} className="shrink-0" /> : <Moon size={18} className="shrink-0" />}
        {!collapsed && <span>{dark ? 'Mode Terang' : 'Mode Gelap'}</span>}
      </button>
      {!collapsed && (
        <p className="px-3 text-[11px] leading-relaxed text-gray-500">
          Kreasindo Gate — sistem absensi &amp; gerbang. Tema &amp; preferensi tersimpan di perangkat ini.
        </p>
      )}
    </div>
  )

  return (
    <div className="min-h-screen flex bg-[#FDFDFD] dark:bg-[#171717]">
      <aside
        className={`hidden md:flex flex-col fixed top-0 left-0 h-screen bg-[#171717] dark:bg-[#0F0F0F] text-white z-30 transition-all duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div
          className={`h-14 flex items-center border-b border-white/10 px-3 ${
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!sidebarCollapsed && (
            <span className="text-base font-bold tracking-tight">Kreasindo Gate</span>
          )}
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            title={sidebarCollapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
            className="p-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white"
          >
            {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>
        {renderNav(sidebarCollapsed)}
        {renderSidebarFooter(sidebarCollapsed)}
      </aside>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 h-full bg-[#171717] dark:bg-[#0F0F0F] text-white flex flex-col">
            <div className="h-14 flex items-center justify-between border-b border-white/10 px-4">
              <span className="text-base font-bold tracking-tight">Kreasindo Gate</span>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-gray-300 hover:bg-white/5 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            {renderNav(false)}
            {renderSidebarFooter(false)}
          </aside>
        </div>
      )}

      <div
        className={`flex-1 flex flex-col min-h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'md:ml-16' : 'md:ml-60'
        }`}
      >
        <Header
          title={TITLES[location.pathname] || 'Dashboard'}
          timeLabel={timeMs ? formatDateTime(timeMs) : ''}
          onOpenSidebar={() => setMobileOpen(true)}
          onLogoutClick={() => setShowConfirm(true)}
        />

        <main className="flex-1 p-4 sm:p-6 overflow-auto text-[#030303] dark:text-[#FAFAFA]">
          <Outlet />
        </main>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold text-[#030303] dark:text-[#FAFAFA] mb-2">
              Konfirmasi Logout
            </h2>
            <p className="text-sm text-[#696969] dark:text-[#898989] mb-5">
              Yakin ingin keluar dari akun ini?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5"
              >
                Batal
              </button>
              <button
                onClick={confirmLogout}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}