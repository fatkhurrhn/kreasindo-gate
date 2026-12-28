import { useState, useEffect, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import api from '../../api'
import { useAuth, type User } from '../../AuthContext'
import { useToast } from '../../components/Toast'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { login } = useAuth()
  const { showToast } = useToast()

  useEffect(() => {
    const reason = sessionStorage.getItem('logout_reason')
    if (reason) {
      showToast(reason, 'warning')
      sessionStorage.removeItem('logout_reason')
    }
  }, [showToast])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      const res = await api.post('/login', { email, password, remember })
      login(res.data.token, res.data.user as User)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Login failed')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FDFDFD] dark:bg-[#171717] px-4 py-8">
      <form
        onSubmit={submit}
        className="w-full max-w-md bg-white dark:bg-[#1F1F1F] p-6 sm:p-8 rounded-xl border border-black/10 dark:border-[#2E2E2E]"
      >
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA]">Login</h1>
          <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
            Masuk ke akun kamu untuk melanjutkan
          </p>
        </div>

        {error && (
          <p className="text-red-500 text-sm mb-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="space-y-3">
          <div className="relative">
            <Mail
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989] dark:text-[#898989]"
            />
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-black/15 dark:border-[#3A3A3A] rounded-lg pl-10 pr-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent"
              required
            />
          </div>

          <div className="relative">
            <Lock
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989] dark:text-[#898989]"
            />
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-black/15 dark:border-[#3A3A3A] rounded-lg pl-10 pr-10 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898989] hover:text-[#030303] dark:hover:text-[#FAFAFA]"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-[#696969] dark:text-[#B4B4B4] mt-4 mb-5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="w-4 h-4 rounded border-black/20 dark:border-[#3A3A3A] accent-[#3ECF8E] focus:ring-[#3ECF8E]"
          />
          Ingat saya (sesi 30 hari)
        </label>

        <button
          type="submit"
          className="w-full bg-[#3ECF8E] text-[#030303] py-2.5 rounded-lg text-sm font-semibold hover:bg-[#34B97D] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:ring-offset-2 dark:focus:ring-offset-[#1F1F1F] transition-colors"
        >
          Login
        </button>

        <p className="text-sm text-center mt-5 text-[#696969] dark:text-[#898989]">
          Belum punya akun?{' '}
          <Link to="/register" className="text-[#3ECF8E] hover:text-[#34B97D] font-medium">
            Register
          </Link>
        </p>
      </form>
    </div>
  )
}