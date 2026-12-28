import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api'

function passwordStrength(pw: string) {
  let score = 0
  if (pw.length >= 6) score++
  if (pw.length >= 10) score++
  if (/[A-Z]/.test(pw)) score++
  if (/[0-9]/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  if (score <= 1) return { label: 'Lemah', color: 'bg-red-500', width: 'w-1/4' }
  if (score === 2) return { label: 'Sedang', color: 'bg-yellow-500', width: 'w-2/4' }
  if (score === 3) return { label: 'Kuat', color: 'bg-green-500', width: 'w-3/4' }
  return { label: 'Sangat Kuat', color: 'bg-green-700', width: 'w-full' }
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
    <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
      <form onSubmit={submit} className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-md w-96">
        <h1 className="text-2xl font-bold mb-6 text-center dark:text-gray-100">Register</h1>
        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
        {ok && <p className="text-green-600 text-sm mb-4">Berhasil! Mengarahkan ke login...</p>}
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border rounded px-3 py-2 mb-3 dark:bg-gray-700 dark:border-gray-600"
          required
        />
        <input
          type="text"
          placeholder="Nama Lengkap"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full border rounded px-3 py-2 mb-3 dark:bg-gray-700 dark:border-gray-600"
          required
        />
        <div className="relative mb-1">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Password (min 6)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded px-3 py-2 pr-16 dark:bg-gray-700 dark:border-gray-600"
            required
            minLength={6}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500 hover:text-gray-700"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
        {password && (
          <div className="mb-4">
            <div className="w-full bg-gray-200 rounded h-1.5">
              <div className={`h-1.5 rounded ${strength.color} ${strength.width}`} />
            </div>
            <p className="text-xs text-gray-500 mt-1">Kekuatan: {strength.label}</p>
          </div>
        )}
        <button className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 mt-3">
          Register
        </button>
        <p className="text-sm text-center mt-4 dark:text-gray-300">
          Sudah punya akun? <Link to="/login" className="text-blue-600">Login</Link>
        </p>
      </form>
    </div>
  )
}