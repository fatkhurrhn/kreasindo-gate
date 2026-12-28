import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  RotateCcw,
  Send,
} from 'lucide-react'
import api from '../../api'
import { useToast } from '../../components/Toast'

type Attendance = {
  id: number
  attendance_date: string
  check_in_at: string | null
  check_in_status: string
  check_out_at: string | null
  check_out_status: string
}

type SystemTime = {
  current_time: string | null
  server_time: string
  is_override: boolean
  day_name: string
  is_work_day: boolean
}

type Settings = {
  checkin_start: string
  checkin_end: string
  late_end: string
  checkout_start: string
  checkout_end: string
  late_checkout_cutoff: string
  work_days: string
}

const DAY_NAMES: Record<string, string> = {
  '1': 'Senin',
  '2': 'Selasa',
  '3': 'Rabu',
  '4': 'Kamis',
  '5': 'Jumat',
  '6': 'Sabtu',
  '7': 'Minggu',
}

export default function Attendance() {
  const { showToast } = useToast()
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [cameraReady, setCameraReady] = useState(false)
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string>('')
  const [lat, setLat] = useState<number | null>(null)
  const [lng, setLng] = useState<number | null>(null)
  const [status, setStatus] = useState<'hadir' | 'izin' | 'sakit'>('hadir')
  const [note, setNote] = useState('')
  const [today, setToday] = useState<Attendance | null>(null)
  const [sysTime, setSysTime] = useState<SystemTime | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [offset, setOffset] = useState<number>(0)
  const [now, setNow] = useState<number>(Date.now())
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadToday()
    loadSystemTime()
    getLocation()
    startCamera()
    return () => stopCamera()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const loadToday = async () => {
    try {
      const res = await api.get('/attendance/today')
      setToday(res.data.attendance)
    } catch {
      // ignore
    }
  }

  const loadSystemTime = async () => {
    try {
      const [t, s] = await Promise.all([
        api.get<SystemTime>('/system/time'),
        api.get<Settings>('/attendance/settings'),
      ])
      setSysTime(t.data)
      setSettings(s.data)
      const base = new Date(t.data.current_time || t.data.server_time).getTime()
      setOffset(base - Date.now())
      setNow(Date.now())
    } catch {
      // ignore
    }
  }

  const getLocation = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude)
        setLng(pos.coords.longitude)
      },
      () => showToast('Lokasi tidak dapat diambil. Pastikan izin lokasi aktif.', 'warning')
    )
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
        setCameraReady(true)
      }
    } catch {
      showToast('Kamera tidak dapat diakses. Pastikan izin kamera aktif.', 'error')
    }
  }

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCameraReady(false)
  }

  const capture = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (blob) {
          setPhotoBlob(blob)
          setPhotoPreview(URL.createObjectURL(blob))
        }
      },
      'image/jpeg',
      0.9
    )
  }

  const retake = () => {
    setPhotoBlob(null)
    setPhotoPreview('')
  }

  const hasCheckin = !!today?.check_in_at
  const hasCheckout = !!today?.check_out_at
  const checkInStatus = today?.check_in_status || ''
  const isIzinOrSakit = checkInStatus === 'izin' || checkInStatus === 'sakit'
  const isHadirOrTelat = checkInStatus === 'hadir' || checkInStatus === 'telat'

  const mode: 'checkin' | 'checkout' = hasCheckin && !hasCheckout ? 'checkout' : 'checkin'
  const checkoutDisabled = isIzinOrSakit

  const submit = async () => {
    if (!photoBlob) {
      showToast('Foto wajib diambil dari kamera', 'error')
      return
    }
    if (lat === null || lng === null) {
      showToast('Lokasi belum terdeteksi', 'error')
      return
    }
    setSubmitting(true)
    try {
      const form = new FormData()
      form.append('photo', photoBlob, 'photo.jpg')
      form.append('lat', String(lat))
      form.append('lng', String(lng))

      if (mode === 'checkin') {
        form.append('status', status)
        if (status !== 'hadir') {
          if (!note.trim()) {
            showToast('Catatan alasan wajib diisi', 'error')
            setSubmitting(false)
            return
          }
          form.append('note', note)
        }
        await api.post('/attendance/check-in', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        showToast('Absen masuk berhasil', 'success')
      } else {
        if (isHadirOrTelat && !note.trim()) {
          showToast('Catatan rekap kegiatan wajib diisi', 'error')
          setSubmitting(false)
          return
        }
        form.append('note', note)
        await api.post('/attendance/check-out', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        showToast('Absen pulang berhasil', 'success')
      }
      setPhotoBlob(null)
      setPhotoPreview('')
      setNote('')
      await loadToday()
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Gagal absen', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const workDaysLabel = settings
    ? settings.work_days
        .split(',')
        .map((d) => DAY_NAMES[d.trim()] || d)
        .join(', ')
    : '-'

  const formatTime = (ms: number) =>
    new Date(ms).toLocaleString('id-ID', {
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })

  const inputClass =
    'w-full border border-black/15 dark:border-[#3A3A3A] rounded-lg px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent'

  const labelClass = 'text-xs font-medium text-[#696969] dark:text-[#898989]'

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
          <Camera size={22} className="text-[#3ECF8E] shrink-0" /> Absensi
        </h1>
        <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
          Lakukan absen masuk &amp; pulang dengan foto dan lokasi
        </p>
      </div>

      {/* Info waktu & pengaturan */}
      {sysTime && settings && (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4 mb-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5 text-sm text-[#030303] dark:text-[#FAFAFA] tabular-nums">
              <Clock size={15} className="text-[#3ECF8E]" />
              {sysTime.day_name}, {formatTime(offset + now)}
            </span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                sysTime.is_override
                  ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'
                  : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
              }`}
            >
              {sysTime.is_override ? 'Mode: override admin' : 'Mode: realtime'}
            </span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                sysTime.is_work_day
                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                  : 'bg-black/10 text-[#696969] dark:bg-white/10 dark:text-[#B4B4B4]'
              }`}
            >
              {sysTime.is_work_day ? 'Hari kerja' : 'Hari libur'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-1.5 text-xs text-[#696969] dark:text-[#898989] mt-3 pt-3 border-t border-black/10 dark:border-[#2E2E2E]">
            <span>Masuk dibuka: <b className="text-[#030303] dark:text-[#FAFAFA]">{settings.checkin_start}</b></span>
            <span>Batas hadir: <b className="text-[#030303] dark:text-[#FAFAFA]">{settings.checkin_end}</b></span>
            <span>Batas absen masuk: <b className="text-[#030303] dark:text-[#FAFAFA]">{settings.late_end}</b></span>
            <span>Pulang dibuka: <b className="text-[#030303] dark:text-[#FAFAFA]">{settings.checkout_start}</b></span>
            <span>Batas absen pulang: <b className="text-[#030303] dark:text-[#FAFAFA]">{settings.checkout_end}</b></span>
            <span>Telat masuk: <b className="text-[#030303] dark:text-[#FAFAFA]">Rp100.000/jam</b></span>
            <span className="col-span-2">Hari kerja: <b className="text-[#030303] dark:text-[#FAFAFA]">{workDaysLabel}</b></span>
          </div>
        </div>
      )}

      {/* Banner peringatan */}
      {!sysTime?.is_work_day ? (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-800 text-yellow-800 dark:text-yellow-300 p-3 rounded-lg mb-4 text-sm">
          Hari ini bukan hari kerja. Absensi ditutup.
        </div>
      ) : null}

      {isIzinOrSakit && !hasCheckout && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-300 p-3 rounded-lg mb-4 text-sm">
          Anda tercatat <b>{checkInStatus}</b>. Tidak ada absen pulang untuk status ini.
        </div>
      )}

      {/* Grid kamera + form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 w-full">
        {/* Kamera */}
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center gap-2 mb-3">
            <Camera size={18} className="text-[#3ECF8E]" />
            <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">Kamera Live</h2>
          </div>

          <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
            {!photoPreview ? (
              <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            ) : (
              <img src={photoPreview} alt="preview" className="w-full h-full object-cover" />
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />

          <div className="mt-3 flex gap-2">
            {!photoPreview ? (
              <button
                type="button"
                disabled={!cameraReady}
                onClick={capture}
                className="inline-flex items-center justify-center gap-2 bg-[#3ECF8E] text-[#030303] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#34B97D] transition-colors disabled:opacity-50"
              >
                <Camera size={15} /> Jepret
              </button>
            ) : (
              <button
                type="button"
                onClick={retake}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              >
                <RotateCcw size={15} /> Ambil Ulang
              </button>
            )}
          </div>

          <p className="text-xs text-[#898989] mt-2 flex items-center gap-1.5">
            <MapPin size={13} />
            {lat !== null && lng !== null
              ? `Lokasi: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
              : 'Mengambil lokasi...'}
          </p>
        </div>

        {/* Form absen */}
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Send size={18} className="text-[#3ECF8E]" />
            <h2 className="font-semibold text-[#030303] dark:text-[#FAFAFA]">
              {mode === 'checkin' ? 'Absen Masuk' : 'Absen Pulang'}
            </h2>
          </div>

          {today && (
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-black/5 dark:bg-white/5 rounded-lg p-3">
                <p className="text-[11px] text-[#898989]">Masuk</p>
                <p className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA] mt-0.5 tabular-nums">
                  {today.check_in_at
                    ? new Date(today.check_in_at).toLocaleTimeString('id-ID', { hour12: false })
                    : '-'}
                </p>
                {today.check_in_at && (
                  <p className="text-[11px] text-[#898989] mt-0.5">{today.check_in_status}</p>
                )}
              </div>
              <div className="bg-black/5 dark:bg-white/5 rounded-lg p-3">
                <p className="text-[11px] text-[#898989]">Pulang</p>
                <p className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA] mt-0.5 tabular-nums">
                  {today.check_out_at
                    ? new Date(today.check_out_at).toLocaleTimeString('id-ID', { hour12: false })
                    : '-'}
                </p>
                {today.check_out_at && (
                  <p className="text-[11px] text-[#898989] mt-0.5">{today.check_out_status}</p>
                )}
              </div>
            </div>
          )}

          {mode === 'checkin' && !hasCheckin && (
            <div className="mb-3">
              <label className={labelClass}>Status</label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as any)
                  setNote('')
                }}
                className={`${inputClass} mt-1`}
              >
                <option value="hadir">Hadir</option>
                <option value="izin">Izin</option>
                <option value="sakit">Sakit</option>
              </select>
            </div>
          )}

          {mode === 'checkin' && !hasCheckin && status !== 'hadir' && (
            <div className="mb-3">
              <label className={labelClass}>Catatan alasan (wajib)</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className={`${inputClass} mt-1 resize-none`}
              />
            </div>
          )}

          {mode === 'checkout' && !hasCheckout && !checkoutDisabled && isHadirOrTelat && (
            <div className="mb-3">
              <label className={labelClass}>Catatan rekap kegiatan hari ini (wajib)</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className={`${inputClass} mt-1 resize-none`}
              />
            </div>
          )}

          {!hasCheckout && !checkoutDisabled ? (
            <button
              disabled={submitting || !sysTime?.is_work_day}
              onClick={submit}
              className="inline-flex items-center justify-center gap-2 bg-[#3ECF8E] text-[#030303] px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#34B97D] transition-colors disabled:opacity-50 w-full sm:w-auto"
            >
              {submitting ? (
                <>
                  <RefreshCw size={15} className="animate-spin" /> Mengirim...
                </>
              ) : (
                <>
                  <Send size={15} />
                  {mode === 'checkin' ? 'Kirim Absen Masuk' : 'Kirim Absen Pulang'}
                </>
              )}
            </button>
          ) : hasCheckout ? (
            <p className="text-sm text-[#24B47E] dark:text-[#3ECF8E] font-medium flex items-center gap-1.5">
              <CheckCircle2 size={16} /> Absensi hari ini selesai
            </p>
          ) : (
            <p className="text-sm text-[#898989]">Absen pulang tidak tersedia untuk status ini.</p>
          )}
        </div>
      </div>
    </div>
  )
}