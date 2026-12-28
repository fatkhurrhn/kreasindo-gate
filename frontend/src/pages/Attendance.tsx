import { useEffect, useRef, useState } from 'react'
import api from '../api'
import { useToast } from '../components/Toast'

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

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Absensi</h1>

      {sysTime && settings && (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow mb-4 text-sm">
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              Sekarang:{' '}
              <b>
                {sysTime.day_name}, {formatTime(offset + now)}
              </b>
            </span>
            <span>
              {sysTime.is_override ? 'Mode: override admin' : 'Mode: realtime'}
            </span>
            <span className={sysTime.is_work_day ? 'text-green-600' : 'text-red-600'}>
              {sysTime.is_work_day ? 'Hari kerja' : 'Hari libur'}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-600 dark:text-gray-400 mt-2">
            <span>Masuk dibuka: {settings.checkin_start}</span>
            <span>Batas hadir: {settings.checkin_end}</span>
            <span>Batas absen masuk: {settings.late_end}</span>
            <span>Pulang dibuka: {settings.checkout_start}</span>
            <span>Batas absen pulang: {settings.checkout_end}</span>
            <span>Telat masuk: Rp100.000/jam</span>
            <span>Hari kerja: {workDaysLabel}</span>
          </div>
        </div>
      )}

      {!sysTime?.is_work_day ? (
        <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 p-4 rounded mb-4">
          Hari ini bukan hari kerja. Absensi ditutup.
        </div>
      ) : null}

      {isIzinOrSakit && !hasCheckout && (
        <div className="bg-blue-50 border border-blue-300 text-blue-800 p-4 rounded mb-4">
          Anda tercatat {checkInStatus}. Tidak ada absen pulang untuk status ini.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow">
          <h2 className="font-semibold mb-3">Kamera Live</h2>
          <div className="relative bg-black rounded overflow-hidden aspect-video">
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
                className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                Jepret
              </button>
            ) : (
              <button
                type="button"
                onClick={retake}
                className="bg-gray-600 text-white px-4 py-2 rounded text-sm hover:bg-gray-700"
              >
                Ambil Ulang
              </button>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-2">
            {lat !== null && lng !== null
              ? `Lokasi: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
              : 'Mengambil lokasi...'}
          </p>
        </div>

        <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow">
          <h2 className="font-semibold mb-3">
            {mode === 'checkin' ? 'Absen Masuk' : 'Absen Pulang'}
          </h2>

          {today && (
            <div className="text-sm mb-4 space-y-1">
              <p>
                Masuk:{' '}
                {today.check_in_at
                  ? `${new Date(today.check_in_at).toLocaleTimeString('id-ID', { hour12: false })} (${today.check_in_status})`
                  : '-'}
              </p>
              <p>
                Pulang:{' '}
                {today.check_out_at
                  ? `${new Date(today.check_out_at).toLocaleTimeString('id-ID', { hour12: false })} (${today.check_out_status})`
                  : '-'}
              </p>
            </div>
          )}

          {mode === 'checkin' && !hasCheckin && (
            <div className="mb-3">
              <label className="text-xs text-gray-500">Status</label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as any)
                  setNote('')
                }}
                className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
              >
                <option value="hadir">Hadir</option>
                <option value="izin">Izin</option>
                <option value="sakit">Sakit</option>
              </select>
            </div>
          )}

          {/* Input catatan: hanya untuk izin/sakit di checkin, dan untuk hadir/telat di checkout */}
          {mode === 'checkin' && !hasCheckin && status !== 'hadir' && (
            <div className="mb-3">
              <label className="text-xs text-gray-500">Catatan alasan (wajib)</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
              />
            </div>
          )}

          {mode === 'checkout' && !hasCheckout && !checkoutDisabled && isHadirOrTelat && (
            <div className="mb-3">
              <label className="text-xs text-gray-500">
                Catatan rekap kegiatan hari ini (wajib)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="w-full border rounded px-3 py-2 mt-1 dark:bg-gray-700 dark:border-gray-600"
              />
            </div>
          )}

          {!hasCheckout && !checkoutDisabled ? (
            <button
              disabled={submitting || !sysTime?.is_work_day}
              onClick={submit}
              className="bg-green-600 text-white px-4 py-2 rounded text-sm hover:bg-green-700 disabled:opacity-50"
            >
              {submitting
                ? 'Mengirim...'
                : mode === 'checkin'
                ? 'Kirim Absen Masuk'
                : 'Kirim Absen Pulang'}
            </button>
          ) : hasCheckout ? (
            <p className="text-sm text-green-600 font-medium">Absensi hari ini selesai ✓</p>
          ) : (
            <p className="text-sm text-gray-500">Absen pulang tidak tersedia untuk status ini.</p>
          )}
        </div>
      </div>
    </div>
  )
}