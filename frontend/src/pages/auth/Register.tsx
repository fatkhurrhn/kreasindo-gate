import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react'
import api from '../../api'

function passwordStrength(pw: string) {
  let score = 0
  if (pw.length >= 6) score++
  if (pw.length >= 10) score++
  if (/[A-Z]/.test(pw)) score++
  if (/[0-9]/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  if (score <= 1) return { label: 'Lemah', color: 'bg-red-500', width: 'w-1/4' }
  if (score === 2) return { label: 'Sedang', color: 'bg-yellow-500', width: 'w-2/4' }
  if (score === 3) return { label: 'Kuat', color: 'bg-[#3ECF8E]', width: 'w-3/4' }
  return { label: 'Sangat Kuat', color: 'bg-[#24B47E]', width: 'w-full' }
}

export default function Register() {
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState(false)
  const navigate = useNavigate()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/register', { email, full_name: fullName, password })
      setOk(true)
      setTimeout(() => navigate('/login'), 1000)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Register failed')
    }
  }

  const strength = passwordStrength(password)

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FDFDFD] dark:bg-[#171717] px-4 py-8">
      <form
        onSubmit={submit}
        className="w-full max-w-md bg-white dark:bg-[#1F1F1F] p-6 sm:p-8 rounded-xl border border-black/10 dark:border-[#2E2E2E]"
      >
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA]">Register</h1>
          <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
            Buat akun baru untuk mulai
          </p>
        </div>

        {error && (
          <p className="text-red-500 text-sm mb-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        {ok && (
          <p className="text-[#24B47E] text-sm mb-4 bg-[#3ECF8E]/10 border border-[#3ECF8E]/30 rounded-lg px-3 py-2">
            Berhasil! Mengarahkan ke login...
          </p>
        )}

        <div className="space-y-3">
          <div className="relative">
            <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989]" />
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
            <UserIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989]" />
            <input
              type="text"
              placeholder="Nama Lengkap"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full border border-black/15 dark:border-[#3A3A3A] rounded-lg pl-10 pr-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent"
              required
            />
          </div>

          <div className="relative">
            <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989]" />
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password (min 6)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-black/15 dark:border-[#3A3A3A] rounded-lg pl-10 pr-10 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent"
              required
              minLength={6}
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

        {password && (
          <div className="mt-3 mb-5">
            <div className="w-full bg-black/10 dark:bg-[#2E2E2E] rounded h-1.5 overflow-hidden">
              <div className={`h-1.5 rounded transition-all ${strength.color} ${strength.width}`} />
            </div>
            <p className="text-xs text-[#696969] dark:text-[#898989] mt-1">
              Kekuatan: <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{strength.label}</span>
            </p>
          </div>
        )}

        <button
          type="submit"
          className="w-full bg-[#3ECF8E] text-[#030303] py-2.5 rounded-lg text-sm font-semibold hover:bg-[#34B97D] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:ring-offset-2 dark:focus:ring-offset-[#1F1F1F] transition-colors mt-3"
        >
          Register
        </button>

        <p className="text-sm text-center mt-5 text-[#696969] dark:text-[#898989]">
          Sudah punya akun?{' '}
          <Link to="/login" className="text-[#3ECF8E] hover:text-[#34B97D] font-medium">
            Login
          </Link>
        </p>
      </form>
    </div>
  )
}