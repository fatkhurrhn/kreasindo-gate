import { useState, type FormEvent } from 'react'
import {
  Camera,
  Eye,
  EyeOff,
  KeyRound,
  MapPin,
  Pencil,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react'
import { useAuth } from '../../AuthContext'
import { useToast } from '../../components/Toast'
import { API_BASE } from '../../api'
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

  const [showProfileModal, setShowProfileModal] = useState(false)
  const [showPasswordModal, setShowPasswordModal] = useState(false)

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
      setShowProfileModal(false)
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
      setShowPasswordModal(false)
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Gagal mengubah password'
      showToast(msg === 'current password wrong' ? 'Password lama salah' : msg, 'error')
    } finally {
      setSavingPassword(false)
    }
  }

  const avatarSrc = avatarPreview || (user.avatar_url ? API_BASE + user.avatar_url : '')

  const inputClass =
    'w-full border border-black/15 dark:border-[#3A3A3A] rounded-lg px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent'

  const labelClass = 'text-xs font-medium text-[#696969] dark:text-[#898989]'

  return (
    <div className="w-full">
      <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] mb-6">Profile</h1>

      {/* ===== Banner kartu profil (full width) ===== */}
      <div className="w-full bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] overflow-hidden">
        {/* Strip corak halus: base hijau lembut + grid pattern */}
        <div
          className="h-16 bg-[#EAFBF3] dark:bg-[#123326] relative"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(62,207,142,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(62,207,142,0.18) 1px, transparent 1px)',
            backgroundSize: '16px 16px',
          }}
        >
          {/* kilau lembut di kiri */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#3ECF8E]/25 to-transparent" />
        </div>

        <div className="px-6 pb-6">
          <div className="flex flex-col lg:flex-row lg:items-start gap-4 lg:gap-6 -mt-10">
            {/* Avatar */}
            <div className="relative w-24 h-24 shrink-0">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt="avatar"
                  className="w-24 h-24 rounded-full object-cover border-4 border-white dark:border-[#1F1F1F]"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#3ECF8E] text-[#030303] flex items-center justify-center text-3xl font-bold border-4 border-white dark:border-[#1F1F1F]">
                  {user.full_name?.charAt(0)?.toUpperCase()}
                </div>
              )}
              <label className="absolute bottom-1 right-1 cursor-pointer w-8 h-8 rounded-full bg-[#3ECF8E] text-[#030303] flex items-center justify-center hover:bg-[#34B97D] shadow">
                {uploading ? <span className="text-[10px] font-bold">...</span> : <Camera size={15} />}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onFileChange}
                  disabled={uploading}
                />
              </label>
            </div>

            {/* Nama + role + email (di desktop: di kanan avatar, turun di bawah strip) */}
            <div className="flex-1 min-w-0 lg:pt-12">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xl font-semibold text-[#030303] dark:text-[#FAFAFA] truncate">
                  {user.full_name}
                </p>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                    user.role === 'admin'
                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                      : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <p className="text-sm text-[#696969] dark:text-[#898989] flex items-center gap-1.5 mt-1">
                {user.email}
              </p>
              <p className="text-[11px] text-[#898989] mt-2">JPG/PNG/WebP, maks 5MB</p>
            </div>

            {/* Tombol aksi (di desktop: kanan atas, sejajar area bawah strip) */}
            <div className="flex flex-col sm:flex-row gap-2 lg:pt-12">
              <button
                onClick={() => setShowProfileModal(true)}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#3ECF8E] text-[#030303] text-sm font-semibold hover:bg-[#34B97D] transition-colors"
              >
                <Pencil size={15} /> Edit Data Diri
              </button>
              <button
                onClick={() => setShowPasswordModal(true)}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              >
                <KeyRound size={15} /> Ubah Password
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ===== Grid info di bawah (isi ruang, full width) ===== */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-6 w-full">
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <h2 className="text-sm font-semibold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2 mb-4">
            <UserIcon size={16} className="text-[#3ECF8E]" /> Data Diri
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className={labelClass}>Nama Lengkap</dt>
              <dd className="text-[#030303] dark:text-[#FAFAFA] mt-0.5">{user.full_name || '-'}</dd>
            </div>
            <div>
              <dt className={labelClass}>Jenis Kelamin</dt>
              <dd className="text-[#030303] dark:text-[#FAFAFA] mt-0.5">{user.gender || 'Tidak disebutkan'}</dd>
            </div>
            <div>
              <dt className={labelClass}>Tanggal Lahir</dt>
              <dd className="text-[#030303] dark:text-[#FAFAFA] mt-0.5">
                {user.birth_date ? user.birth_date.slice(0, 10) : '-'}
              </dd>
            </div>
            <div>
              <dt className={labelClass}>Domisili</dt>
              <dd className="text-[#030303] dark:text-[#FAFAFA] mt-0.5 flex items-center gap-1.5">
                <MapPin size={13} className="text-[#898989]" /> {user.city || '-'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <h2 className="text-sm font-semibold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2 mb-4">
            <Pencil size={16} className="text-[#3ECF8E]" /> Bio
          </h2>
          <p className="text-sm text-[#696969] dark:text-[#B4B4B4] leading-relaxed whitespace-pre-wrap">
            {user.bio || 'Belum ada bio.'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5 md:col-span-2 xl:col-span-1">
          <h2 className="text-sm font-semibold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2 mb-4">
            <ShieldCheck size={16} className="text-[#3ECF8E]" /> Keamanan
          </h2>
          <p className="text-sm text-[#696969] dark:text-[#B4B4B4] mb-4">
            Ubah password secara berkala. Mengubah password akan mengakhiri sesi di perangkat lain.
          </p>
          <button
            onClick={() => setShowPasswordModal(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <KeyRound size={15} /> Ubah Password
          </button>
        </div>
      </div>

      {/* ===== Modal Edit Data Diri ===== */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 py-8 overflow-y-auto">
          <form
            onSubmit={saveProfile}
            className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl w-full max-w-lg my-auto"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-[#2E2E2E]">
              <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
                <UserIcon size={18} /> Edit Data Diri
              </h2>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1.5 rounded-lg text-[#696969] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
              <div>
                <label className={labelClass}>Nama Lengkap</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={`${inputClass} mt-1`}
                  required
                />
              </div>
              <div>
                <label className={labelClass}>Jenis Kelamin</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className={`${inputClass} mt-1`}
                >
                  <option value="">Tidak disebutkan</option>
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Tanggal Lahir</label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </div>
              <div>
                <label className={labelClass}>Domisili</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Kota / Kabupaten"
                  className={`${inputClass} mt-1`}
                />
              </div>
              <div>
                <label className={labelClass}>Bio</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                  placeholder="Ceritakan sedikit tentang Anda"
                  className={`${inputClass} mt-1 resize-none`}
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end px-5 py-4 border-t border-black/10 dark:border-[#2E2E2E]">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 rounded-lg bg-[#3ECF8E] text-[#030303] text-sm font-semibold hover:bg-[#34B97D] disabled:opacity-50"
              >
                {savingProfile ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===== Modal Ubah Password ===== */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 py-8 overflow-y-auto">
          <form
            onSubmit={savePassword}
            className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl w-full max-w-lg my-auto"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-[#2E2E2E]">
              <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
                <KeyRound size={18} /> Ubah Password
              </h2>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="p-1.5 rounded-lg text-[#696969] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
              <p className="text-xs text-[#696969] dark:text-[#898989]">
                Setelah password diubah, semua sesi di perangkat lain akan diakhiri. Perangkat ini tetap login.
              </p>

              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={`${inputClass} pr-10`}
                  placeholder="Password saat ini"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898989] hover:text-[#030303] dark:hover:text-[#FAFAFA]"
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <div>
                <div className="relative">
                  <input
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={`${inputClass} pr-10`}
                    placeholder="Password baru (min 6)"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898989] hover:text-[#030303] dark:hover:text-[#FAFAFA]"
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {newPassword && (
                  <div className="mt-2">
                    <div className="w-full bg-black/10 dark:bg-[#2E2E2E] rounded h-1.5 overflow-hidden">
                      <div className={`h-1.5 rounded transition-all ${strength.color} ${strength.width}`} />
                    </div>
                    <p className="text-xs text-[#696969] dark:text-[#898989] mt-1">
                      Kekuatan: <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{strength.label}</span>
                    </p>
                  </div>
                )}
              </div>

              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`${inputClass} pr-10`}
                  placeholder="Konfirmasi password baru"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898989] hover:text-[#030303] dark:hover:text-[#FAFAFA]"
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex gap-2 justify-end px-5 py-4 border-t border-black/10 dark:border-[#2E2E2E]">
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2 rounded-lg bg-[#3ECF8E] text-[#030303] text-sm font-semibold hover:bg-[#34B97D] disabled:opacity-50"
              >
                {savingPassword ? 'Menyimpan...' : 'Simpan Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}