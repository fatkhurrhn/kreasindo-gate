import { useEffect, useState } from 'react'
import api from '../api'
import { useToast } from '../components/Toast'
import { useSystemTime } from '../useSystemTime'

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

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Pengaturan Sistem</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow">
          <h2 className="font-semibold mb-3">Waktu Sistem</h2>
          <div className="text-sm mb-4 space-y-1">
            <p>
              Sekarang:{' '}
              <b>
                {info?.day_name}, {formatDateTime(timeMs)}
              </b>
            </p>
            <p className="text-xs text-gray-500">
              {info?.is_override ? 'Mode: override admin' : 'Mode: realtime'}
              {info?.is_work_day ? ' · Hari kerja' : ' · Hari libur'}
            </p>
          </div>
          <button
            onClick={openTimeModal}
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
          >
            Ubah Waktu Sistem
          </button>
        </div>

        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow">
          <h2 className="font-semibold mb-3">Jam & Hari Absensi</h2>
          {settings ? (
            <div className="text-sm space-y-1 text-gray-700 dark:text-gray-300">
              <p>Masuk: {settings.checkin_start}–{settings.checkin_end} (hadir)</p>
              <p>Batas absen masuk: {settings.late_end}</p>
              <p>Pulang: {settings.checkout_start}–{settings.checkout_end}</p>
              <p>
                Hari kerja:{' '}
                {settings.work_days
                  .split(',')
                  .map((d) => DAYS.find((x) => x.v === d.trim())?.label || d)
                  .join(', ')}
              </p>
            </div>
          ) : (
            <p className="text-sm text-gray-500">Memuat...</p>
          )}
          <button
            onClick={openSettingsModal}
            disabled={!settings}
            className="mt-4 bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            Ubah Jam & Hari
          </button>
        </div>
      </div>

      {showTimeModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-96">
            <h2 className="text-lg font-semibold mb-3 dark:text-gray-100">Ubah Waktu Sistem</h2>
            <p className="text-xs text-gray-500 mb-3">
              Waktu saat ini: {formatDateTime(timeMs)}
            </p>
            <div className="grid grid-cols-2 gap-2 mb-4">
              <div>
                <label className="text-xs text-gray-500">Tanggal</label>
                <input
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">Jam</label>
                <input
                  type="time"
                  value={timeInput}
                  onChange={(e) => setTimeInput(e.target.value)}
                  className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
            </div>
            <div className="flex justify-between">
              <button
                disabled={savingTime}
                onClick={resetSystemTime}
                className="px-3 py-2 rounded bg-gray-600 text-white text-xs hover:bg-gray-700 disabled:opacity-50"
              >
                Reset ke Realtime
              </button>
              <div className="flex gap-2">
                <button
                  disabled={savingTime}
                  onClick={() => setShowTimeModal(false)}
                  className="px-4 py-2 rounded border text-sm hover:bg-gray-50 dark:text-gray-200 dark:border-gray-600"
                >
                  Batal
                </button>
                <button
                  disabled={savingTime}
                  onClick={applySystemTime}
                  className="px-4 py-2 rounded bg-blue-600 text-white text-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingTime ? 'Menyimpan...' : 'Terapkan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSettingsModal && draftSettings && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 overflow-auto">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-[480px] max-h-[90vh] overflow-auto">
            <h2 className="text-lg font-semibold mb-3 dark:text-gray-100">Jam & Hari Absensi</h2>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs text-gray-500">Masuk dibuka</label>
                <input
                  type="time"
                  value={draftSettings.checkin_start}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, checkin_start: e.target.value })
                  }
                  className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">Batas hadir</label>
                <input
                  type="time"
                  value={draftSettings.checkin_end}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, checkin_end: e.target.value })
                  }
                  className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">Batas absen masuk</label>
                <input
                  type="time"
                  value={draftSettings.late_end}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, late_end: e.target.value })
                  }
                  className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">Pulang dibuka</label>
                <input
                  type="time"
                  value={draftSettings.checkout_start}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, checkout_start: e.target.value })
                  }
                  className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">Batas absen pulang</label>
                <input
                  type="time"
                  value={draftSettings.checkout_end}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, checkout_end: e.target.value })
                  }
                  className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">Batas potongan pulang</label>
                <input
                  type="time"
                  value={draftSettings.late_checkout_cutoff}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, late_checkout_cutoff: e.target.value })
                  }
                  className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
                />
              </div>
            </div>
            <div className="mb-4">
              <label className="text-xs text-gray-500">Hari Kerja</label>
              <div className="flex flex-wrap gap-2 mt-2">
                {DAYS.map((d) => (
                  <label
                    key={d.v}
                    className={`px-3 py-1 rounded text-xs cursor-pointer border ${
                      selectedDays.includes(d.v)
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedDays.includes(d.v)}
                      onChange={() => toggleDay(d.v)}
                      className="hidden"
                    />
                    {d.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                disabled={savingSettings}
                onClick={() => setShowSettingsModal(false)}
                className="px-4 py-2 rounded border text-sm hover:bg-gray-50 dark:text-gray-200 dark:border-gray-600"
              >
                Batal
              </button>
              <button
                disabled={savingSettings}
                onClick={saveSettings}
                className="px-4 py-2 rounded bg-blue-600 text-white text-sm hover:bg-blue-700 disabled:opacity-50"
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