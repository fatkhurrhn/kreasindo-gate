import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import api from './api'

export type User = {
  id: number
  email: string
  full_name: string
  role: 'user' | 'admin'
  gender: string
  birth_date: string | null
  city: string
  bio: string
  avatar_url: string
  balance: number
  created_at: string
}

type AuthContextType = {
  user: User | null
  loading: boolean
  login: (token: string, user: User) => void
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

const IDLE_TIMEOUT_MS = 30 * 60 * 1000

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    const token = localStorage.getItem('token')
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const res = await api.get('/me')
      setUser(res.data)
    } catch {
      localStorage.removeItem('token')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  useEffect(() => {
    if (!user) return

    let timer: number

    const doIdleLogout = async () => {
      try {
        await api.post('/logout')
      } catch {
        // ignore
      }
      localStorage.removeItem('token')
      sessionStorage.setItem(
        'logout_reason',
        'Sesi Anda berakhir karena tidak ada aktivitas selama 30 menit.'
      )
      setUser(null)
      window.location.href = '/login'
    }

    const resetTimer = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(doIdleLogout, IDLE_TIMEOUT_MS)
    }

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart']
    events.forEach((e) => window.addEventListener(e, resetTimer))
    resetTimer()

    return () => {
      window.clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, resetTimer))
    }
  }, [user])

  const login = (token: string, user: User) => {
    localStorage.setItem('token', token)
    setUser(user)
  }

  const logout = async () => {
    try {
      await api.post('/logout')
    } catch {
      // ignore
    }
    localStorage.removeItem('token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}