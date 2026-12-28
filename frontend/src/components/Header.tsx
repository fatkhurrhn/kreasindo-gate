import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu as MenuIcon,
  Search,
  User as UserIcon,
} from 'lucide-react'
import { useAuth } from '../AuthContext'
import { API_BASE } from '../api'

interface HeaderProps {
  title: string
  timeLabel: string
  onOpenSidebar: () => void
  onLogoutClick: () => void
}

export default function Header({
  title,
  timeLabel,
  onOpenSidebar,
  onLogoutClick,
}: HeaderProps) {
  const { user } = useAuth()
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <header className="sticky top-0 z-20 h-14 bg-white/80 dark:bg-[#1F1F1F]/80 backdrop-blur border-b border-black/10 dark:border-[#2E2E2E] px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Kiri: hamburger mobile + judul */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenSidebar}
          className="md:hidden p-2 -ml-2 rounded-lg text-[#696969] dark:text-[#898989] hover:bg-black/5 dark:hover:bg-white/5"
          aria-label="Buka menu"
        >
          <MenuIcon size={20} />
        </button>
        <span className="font-semibold text-[#030303] dark:text-[#FAFAFA] truncate">
          {title}
        </span>
      </div>

      {/* Kanan: search dekoratif, jam, notif, profil */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden lg:flex items-center gap-2 h-9 px-3 rounded-lg bg-black/5 dark:bg-white/5 border border-transparent focus-within:border-[#3ECF8E]/50">
          <Search size={16} className="text-[#898989]" />
          <input
            type="text"
            placeholder="Cari sesuatu..."
            className="bg-transparent outline-none text-sm w-40 text-[#030303] dark:text-[#FAFAFA] placeholder:text-[#898989]"
          />
          <kbd className="hidden xl:inline text-[10px] text-[#898989] border border-black/10 dark:border-[#3A3A3A] rounded px-1.5 py-0.5">
            /
          </kbd>
        </div>

        {timeLabel && (
          <div className="hidden sm:flex items-center gap-2 h-9 px-3 rounded-lg bg-[#3ECF8E]/10 border border-[#3ECF8E]/30 text-[#24B47E] dark:text-[#3ECF8E] text-xs font-medium tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3ECF8E] animate-pulse" />
            {timeLabel}
          </div>
        )}

        <button
          className="relative p-2 rounded-lg text-[#696969] dark:text-[#898989] hover:bg-black/5 dark:hover:bg-white/5"
          aria-label="Notifikasi"
        >
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#3ECF8E] ring-2 ring-white dark:ring-[#1F1F1F]" />
        </button>

        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setProfileOpen((o) => !o)}
            className="flex items-center gap-1 p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
            aria-label="Menu profil"
          >
            {user?.avatar_url ? (
              <img
                src={API_BASE + user.avatar_url}
                alt="avatar"
                className="w-8 h-8 rounded-full object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#3ECF8E] text-[#030303] flex items-center justify-center text-xs font-bold">
                {user?.full_name?.charAt(0)?.toUpperCase()}
              </div>
            )}
            <ChevronDown size={14} className="text-[#696969] dark:text-[#898989]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#1F1F1F] border border-black/10 dark:border-[#2E2E2E] rounded-lg shadow-lg py-1 z-50">
              <div className="px-3 py-2 border-b border-black/10 dark:border-[#2E2E2E]">
                <p className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA] truncate">
                  {user?.full_name}
                </p>
                <p className="text-[11px] text-[#696969] dark:text-[#898989]">
                  {user?.role}
                </p>
              </div>
              <Link
                to="/dashboard/profile"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <UserIcon size={16} /> Profile
              </Link>
              <button
                onClick={() => {
                  setProfileOpen(false)
                  onLogoutClick()
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <LogOut size={16} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}