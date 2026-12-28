import { useEffect, useState } from 'react'
import {
  CalendarDays,
  Clock,
  RotateCcw,
  Save,
  Settings as SettingsIcon,
  Timer,
  X,
} from 'lucide-react'
import api from '../../api'
import { useToast } from '../../components/Toast'
import { useSystemTime } from '../../useSystemTime'

type Settings = {
  checkin_start: string
  checkin_end: string
  late_end: string
  checkout_start: string
  checkout_end: string
  late_checkout_cutoff: string
  work_days: string
}

const DAYS = [
  { v: '1', label: 'Senin' },
  { v: '2', label: 'Selasa' },
  { v: '3', label: 'Rabu' },
  { v: '4', label: 'Kamis' },
  { v: '5', label: 'Jumat' },
  { v: '6', label: 'Sabtu' },
  { v: '7', label: 'Minggu' },
]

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

export default function SystemSettings() {
  const { showToast } = useToast()
  const { info, timeMs, reload } = useSystemTime()

  const [settings, setSettings] = useState<Settings | null>(null)
  const [savingSettings, setSavingSettings] = useState(false)

  const [showTimeModal, setShowTimeModal] = useState(false)
  const [dateInput, setDateInput] = useState('')
  const [timeInput, setTimeInput] = useState('')
  const [savingTime, setSavingTime] = useState(false)

  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [draftSettings, setDraftSettings] = useState<Settings | null>(null)
  const [selectedDays, setSelectedDays] = useState<string[]>([])

  const loadSettings = async () => {
    try {
      const res = await api.get<Settings>('/admin/attendance-settings')
      setSettings(res.data)
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const openTimeModal = () => {
    const d = new Date(timeMs || Date.now())
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    const hh = String(d.getHours()).padStart(2, '0')
    const mi = String(d.getMinutes()).padStart(2, '0')
    setDateInput(`${yyyy}-${mm}-${dd}`)
    setTimeInput(`${hh}:${mi}`)
    setShowTimeModal(true)
  }

  const applySystemTime = async () => {
    if (!dateInput || !timeInput) {
      showToast('Tanggal dan jam wajib diisi', 'error')
      return
    }
    setSavingTime(true)
    try {
      const iso = new Date(`${dateInput}T${timeInput}:00`).toISOString()
      await api.patch('/admin/system/time', { current_time: iso })
      showToast('Waktu sistem diperbarui', 'success')
      setShowTimeModal(false)
      await reload()
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal set waktu', 'error')
    } finally {
      setSavingTime(false)
    }
  }

  const resetSystemTime = async () => {
    setSavingTime(true)
    try {
      await api.patch('/admin/system/time', { reset: true })
      showToast('Waktu sistem direset ke realtime', 'success')
      setShowTimeModal(false)
      await reload()
    } catch {
      showToast('Gagal reset waktu', 'error')
    } finally {
      setSavingTime(false)
    }
  }

  const openSettingsModal = () => {
    if (!settings) return
    setDraftSettings({ ...settings })
    setSelectedDays(settings.work_days.split(',').filter(Boolean))
    setShowSettingsModal(true)
  }

  const toggleDay = (v: string) => {
    setSelectedDays((prev) =>
      prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]
    )
  }

  const saveSettings = async () => {
    if (!draftSettings) return
    setSavingSettings(true)
    try {
      await api.patch('/admin/attendance-settings', {
        ...draftSettings,
        work_days: selectedDays.join(','),
      })
      showToast('Pengaturan absensi disimpan', 'success')
      setShowSettingsModal(false)
      await loadSettings()
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal simpan pengaturan', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  const inputClass =
    'w-full border border-black/15 dark:border-[#3A3A3A] rounded-lg px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent'

  const labelClass = 'text-xs font-medium text-[#696969] dark:text-[#898989]'

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
          <SettingsIcon size={22} className="text-[#3ECF8E] shrink-0" /> Pengaturan Sistem
        </h1>
        <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
          Atur waktu sistem serta jadwal absensi
        </p>
      </div>

      {/* Grid kartu */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 w-full">
        {/* Waktu Sistem */}
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock size={18} className="text-[#3ECF8E]" />
            <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">Waktu Sistem</h2>
          </div>

          <div className="bg-black/5 dark:bg-white/5 rounded-lg p-4 mb-4">
            <p className="text-[11px] text-[#898989] mb-1">Sekarang</p>
            <p className="text-sm font-semibold text-[#030303] dark:text-[#FAFAFA] tabular-nums">
              {info?.day_name}, {formatDateTime(timeMs)}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                  info?.is_override
                    ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'
                    : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
                }`}
              >
                {info?.is_override ? 'Mode: override admin' : 'Mode: realtime'}
              </span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                  info?.is_work_day
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                    : 'bg-black/10 text-[#696969] dark:bg-white/10 dark:text-[#B4B4B4]'
                }`}
              >
                {info?.is_work_day ? 'Hari kerja' : 'Hari libur'}
              </span>
            </div>
          </div>

          <button
            onClick={openTimeModal}
            className="inline-flex items-center gap-2 bg-[#3ECF8E] text-[#030303] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#34B97D] transition-colors"
          >
            <Timer size={15} /> Ubah Waktu Sistem
          </button>
        </div>

        {/* Jam & Hari Absensi */}
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarDays size={18} className="text-[#3ECF8E]" />
            <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">Jam &amp; Hari Absensi</h2>
          </div>

          {settings ? (
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#696969] dark:text-[#898989]">Masuk (hadir)</dt>
                <dd className="text-[#030303] dark:text-[#FAFAFA] font-medium tabular-nums">
                  {settings.checkin_start}–{settings.checkin_end}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#696969] dark:text-[#898989]">Batas absen masuk</dt>
                <dd className="text-[#030303] dark:text-[#FAFAFA] font-medium tabular-nums">
                  {settings.late_end}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#696969] dark:text-[#898989]">Pulang</dt>
                <dd className="text-[#030303] dark:text-[#FAFAFA] font-medium tabular-nums">
                  {settings.checkout_start}–{settings.checkout_end}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#696969] dark:text-[#898989]">Batas potongan pulang</dt>
                <dd className="text-[#030303] dark:text-[#FAFAFA] font-medium tabular-nums">
                  {settings.late_checkout_cutoff}
                </dd>
              </div>
              <div>
                <dt className="text-[#696969] dark:text-[#898989] mb-1.5">Hari kerja</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {settings.work_days
                    .split(',')
                    .filter(Boolean)
                    .map((d) => (
                      <span
                        key={d}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E] font-medium"
                      >
                        {DAYS.find((x) => x.v === d.trim())?.label || d}
                      </span>
                    ))}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-[#898989]">Memuat...</p>
          )}

          <button
            onClick={openSettingsModal}
            disabled={!settings}
            className="mt-4 inline-flex items-center gap-2 bg-[#3ECF8E] text-[#030303] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#34B97D] transition-colors disabled:opacity-50"
          >
            <Save size={15} /> Ubah Jam &amp; Hari
          </button>
        </div>
      </div>

      {/* ===== Modal Ubah Waktu Sistem ===== */}
      {showTimeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 py-8 overflow-y-auto">
          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl w-full max-w-md my-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-[#2E2E2E]">
              <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
                <Clock size={18} /> Ubah Waktu Sistem
              </h2>
              <button
                type="button"
                onClick={() => setShowTimeModal(false)}
                className="p-1.5 rounded-lg text-[#696969] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5">
              <p className="text-xs text-[#898989] mb-4">
                Waktu saat ini: <span className="tabular-nums">{formatDateTime(timeMs)}</span>
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                <div>
                  <label className={labelClass}>Tanggal</label>
                  <input
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Jam</label>
                  <input
                    type="time"
                    value={timeInput}
                    onChange={(e) => setTimeInput(e.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2">
                <button
                  disabled={savingTime}
                  onClick={resetSystemTime}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-xs text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
                >
                  <RotateCcw size={13} /> Reset ke Realtime
                </button>
                <div className="flex gap-2 justify-end">
                  <button
                    disabled={savingTime}
                    onClick={() => setShowTimeModal(false)}
                    className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    disabled={savingTime}
                    onClick={applySystemTime}
                    className="px-4 py-2 rounded-lg bg-[#3ECF8E] text-[#030303] text-sm font-semibold hover:bg-[#34B97D] disabled:opacity-50"
                  >
                    {savingTime ? 'Menyimpan...' : 'Terapkan'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== Modal Jam & Hari ===== */}
      {showSettingsModal && draftSettings && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 py-8 overflow-y-auto">
          <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] shadow-xl w-full max-w-lg my-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-[#2E2E2E]">
              <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
                <CalendarDays size={18} /> Jam &amp; Hari Absensi
              </h2>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 rounded-lg text-[#696969] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div>
                  <label className={labelClass}>Masuk dibuka</label>
                  <input
                    type="time"
                    value={draftSettings.checkin_start}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, checkin_start: e.target.value })
                    }
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Batas hadir</label>
                  <input
                    type="time"
                    value={draftSettings.checkin_end}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, checkin_end: e.target.value })
                    }
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Batas absen masuk</label>
                  <input
                    type="time"
                    value={draftSettings.late_end}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, late_end: e.target.value })
                    }
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Pulang dibuka</label>
                  <input
                    type="time"
                    value={draftSettings.checkout_start}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, checkout_start: e.target.value })
                    }
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Batas absen pulang</label>
                  <input
                    type="time"
                    value={draftSettings.checkout_end}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, checkout_end: e.target.value })
                    }
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Batas potongan pulang</label>
                  <input
                    type="time"
                    value={draftSettings.late_checkout_cutoff}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, late_checkout_cutoff: e.target.value })
                    }
                    className={`${inputClass} mt-1`}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Hari Kerja</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {DAYS.map((d) => {
                    const active = selectedDays.includes(d.v)
                    return (
                      <label
                        key={d.v}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-colors select-none ${
                          active
                            ? 'bg-[#3ECF8E] text-[#030303] border-[#3ECF8E]'
                            : 'bg-transparent text-[#696969] dark:text-[#898989] border-black/15 dark:border-[#3A3A3A] hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleDay(d.v)}
                          className="hidden"
                        />
                        {d.label}
                      </label>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end px-5 py-4 border-t border-black/10 dark:border-[#2E2E2E]">
              <button
                disabled={savingSettings}
                onClick={() => setShowSettingsModal(false)}
                className="px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                disabled={savingSettings}
                onClick={saveSettings}
                className="px-4 py-2 rounded-lg bg-[#3ECF8E] text-[#030303] text-sm font-semibold hover:bg-[#34B97D] disabled:opacity-50"
              >
                {savingSettings ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}