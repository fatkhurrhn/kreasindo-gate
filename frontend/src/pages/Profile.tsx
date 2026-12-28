import { useState, type FormEvent } from 'react'
import { useAuth } from '../AuthContext'
import { useToast } from '../components/Toast'
import { API_BASE } from '../api'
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

export default function Profile() {
  const { user, refresh } = useAuth()
  const { showToast } = useToast()

  const [fullName, setFullName] = useState(user?.full_name || '')
  const [gender, setGender] = useState(user?.gender || '')
  const [birthDate, setBirthDate] = useState(user?.birth_date?.slice(0, 10) || '')
  const [city, setCity] = useState(user?.city || '')
  const [bio, setBio] = useState(user?.bio || '')
  const [savingProfile, setSavingProfile] = useState(false)

  const [uploading, setUploading] = useState(false)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  if (!user) return null

  const strength = passwordStrength(newPassword)

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await api.patch('/me/profile', {
        full_name: fullName,
        gender,
        birth_date: birthDate || null,
        city,
        bio,
      })
      await refresh()
      showToast('Profil berhasil diperbarui', 'success')
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal memperbarui profil', 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const uploadAvatar = async (file: File) => {
    setUploading(true)
    try {
      const form = new FormData()
      form.append('avatar', file)
      const res = await api.post('/me/avatar', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setAvatarPreview(API_BASE + res.data.avatar_url)
      await refresh()
      showToast('Foto profil berhasil diupload', 'success')
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal upload foto', 'error')
    } finally {
      setUploading(false)
    }
  }

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      showToast('Maksimal ukuran file 5MB', 'error')
      return
    }
    uploadAvatar(file)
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
    setSavingPassword(true)
    try {
      await api.patch('/me/password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      showToast('Password berhasil diubah. Sesi di perangkat lain telah diakhiri.', 'success')
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Gagal mengubah password'
      showToast(msg === 'current password wrong' ? 'Password lama salah' : msg, 'error')
    } finally {
      setSavingPassword(false)
    }
  }

  const avatarSrc = avatarPreview || (user.avatar_url ? API_BASE + user.avatar_url : '')

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Profile</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
        {/* Kartu avatar + info */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
          <div className="flex items-center gap-4 mb-4">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt="avatar"
                className="w-20 h-20 rounded-full object-cover border"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-blue-600 text-white flex items-center justify-center text-2xl font-bold">
                {user.full_name?.charAt(0)?.toUpperCase()}
              </div>
            )}
            <div>
              <label className="cursor-pointer inline-block bg-blue-600 text-white px-3 py-1.5 rounded text-sm hover:bg-blue-700">
                {uploading ? 'Uploading...' : 'Ganti Foto'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onFileChange}
                  disabled={uploading}
                />
              </label>
              <p className="text-xs text-gray-500 mt-1">JPG/PNG/WebP, maks 5MB</p>
            </div>
          </div>
          <div className="space-y-1">
            <p className="font-medium">{user.full_name}</p>
            <p className="text-sm text-gray-500">{user.email}</p>
            <span
              className={`inline-block mt-1 text-xs px-2 py-0.5 rounded ${
                user.role === 'admin'
                  ? 'bg-purple-100 text-purple-700'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              {user.role}
            </span>
          </div>
        </div>

        {/* Form biodata */}
        <form onSubmit={saveProfile} className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow space-y-3">
          <h2 className="font-semibold dark:text-gray-100">Data Diri</h2>
          <div>
            <label className="text-xs text-gray-500">Nama Lengkap</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
              required
            />
          </div>
          <div>
            <label className="text-xs text-gray-500">Jenis Kelamin</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
            >
              <option value="">Tidak disebutkan</option>
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500">Tanggal Lahir</label>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500">Domisili</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Kota / Kabupaten"
              className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500">Bio</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              placeholder="Ceritakan sedikit tentang Anda"
              className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
            />
          </div>
          <button
            disabled={savingProfile}
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Data Diri'}
          </button>
        </form>

        {/* Form password */}
        <form
          onSubmit={savePassword}
          className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow space-y-3 lg:col-span-2 max-w-lg"
        >
          <h2 className="font-semibold dark:text-gray-100">Ubah Password</h2>
          <p className="text-xs text-gray-500">
            Setelah password diubah, semua sesi di perangkat lain akan diakhiri. Perangkat ini tetap login.
          </p>

          <div className="relative">
            <input
              type={showCurrent ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full border rounded px-3 py-2 pr-16 dark:bg-gray-700 dark:border-gray-600"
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

          <div>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full border rounded px-3 py-2 pr-16 dark:bg-gray-700 dark:border-gray-600"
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
            {newPassword && (
              <div className="mt-2">
                <div className="w-full bg-gray-200 rounded h-1.5">
                  <div className={`h-1.5 rounded ${strength.color} ${strength.width}`} />
                </div>
                <p className="text-xs text-gray-500 mt-1">Kekuatan: {strength.label}</p>
              </div>
            )}
          </div>

          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full border rounded px-3 py-2 pr-16 dark:bg-gray-700 dark:border-gray-600"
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
            disabled={savingPassword}
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {savingPassword ? 'Menyimpan...' : 'Simpan Password'}
          </button>
        </form>
      </div>
    </div>
  )
}