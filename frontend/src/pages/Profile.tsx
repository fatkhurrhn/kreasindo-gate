import { useState, type FormEvent } from 'react'
import { useAuth } from '../AuthContext'
import { useToast } from '../components/Toast'
import api from '../api'

export default function Profile() {
  const { user, refresh } = useAuth()
  const { showToast } = useToast()

  const [username, setUsername] = useState(user?.username || '')
  const [usernameLoading, setUsernameLoading] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)

  if (!user) return null

  const saveUsername = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim()) return
    setUsernameLoading(true)
    try {
      await api.patch('/me/username', { username })
      await refresh()
      showToast('Username berhasil diubah', 'success')
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal mengubah username', 'error')
    } finally {
      setUsernameLoading(false)
    }
  }

  const savePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      showToast('Password baru minimal 6 karakter', 'error')
      return
    }
    if (newPassword !== confirmPassword) {
      showToast('Konfirmasi password tidak cocok', 'error')
      return
    }
    setPasswordLoading(true)
    try {
      await api.patch('/me/password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      showToast(
        'Password berhasil diubah. Sesi di perangkat lain telah diakhiri.',
        'success'
      )
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Gagal mengubah password'
      showToast(
        msg === 'current password wrong' ? 'Password lama salah' : msg,
        'error'
      )
    } finally {
      setPasswordLoading(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Profile</h1>

      <div className="space-y-6 max-w-md">
        <div className="bg-white p-6 rounded-lg shadow space-y-3">
          <div>
            <span className="text-sm text-gray-500">Email</span>
            <p className="font-medium">{user.email}</p>
          </div>
          <div>
            <span className="text-sm text-gray-500">Role</span>
            <p className="font-medium">{user.role}</p>
          </div>
        </div>

        <form
          onSubmit={saveUsername}
          className="bg-white p-6 rounded-lg shadow space-y-3"
        >
          <h2 className="font-semibold">Ubah Username</h2>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full border rounded px-3 py-2"
            placeholder="Username baru"
            required
          />
          <button
            disabled={usernameLoading}
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {usernameLoading ? 'Menyimpan...' : 'Simpan Username'}
          </button>
        </form>

        <form
          onSubmit={savePassword}
          className="bg-white p-6 rounded-lg shadow space-y-3"
        >
          <h2 className="font-semibold">Ubah Password</h2>
          <p className="text-xs text-gray-500">
            Setelah password diubah, semua sesi di perangkat lain akan diakhiri.
            Perangkat ini tetap login.
          </p>
          <div className="relative">
            <input
              type={showCurrent ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full border rounded px-3 py-2 pr-16"
              placeholder="Password saat ini"
              required
            />
            <button
              type="button"
              onClick={() => setShowCurrent((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500 hover:text-gray-700"
            >
              {showCurrent ? 'Hide' : 'Show'}
            </button>
          </div>
          <div className="relative">
            <input
              type={showNew ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full border rounded px-3 py-2 pr-16"
              placeholder="Password baru (min 6)"
              required
            />
            <button
              type="button"
              onClick={() => setShowNew((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500 hover:text-gray-700"
            >
              {showNew ? 'Hide' : 'Show'}
            </button>
          </div>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full border rounded px-3 py-2 pr-16"
              placeholder="Konfirmasi password baru"
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirm((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500 hover:text-gray-700"
            >
              {showConfirm ? 'Hide' : 'Show'}
            </button>
          </div>
          <button
            disabled={passwordLoading}
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {passwordLoading ? 'Menyimpan...' : 'Simpan Password'}
          </button>
        </form>
      </div>
    </div>
  )
}