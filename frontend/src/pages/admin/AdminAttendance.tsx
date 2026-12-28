import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  MapPin,
  RotateCcw,
  Search,
  X,
  ZoomIn,
} from 'lucide-react'
import api, { API_BASE } from '../../api'

type Attendance = {
  id: number
  user_id: number
  user_full_name: string
  user_email: string
  attendance_date: string
  check_in_at: string | null
  check_in_photo: string
  check_in_lat: number | null
  check_in_lng: number | null
  check_in_note: string
  check_in_status: string
  check_out_at: string | null
  check_out_photo: string
  check_out_lat: number | null
  check_out_lng: number | null
  check_out_note: string
  check_out_status: string
}

type Resp = {
  items: Attendance[]
  total: number
  page: number
  limit: number
  date: string
}

export default function AdminAttendance() {
  const [items, setItems] = useState<Attendance[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 10
  const [date, setDate] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null)

  const load = async (p = page, d = date, s = search) => {
    setLoading(true)
    try {
      const res = await api.get<Resp>('/admin/attendance', {
        params: { page: p, limit, date: d, search: s },
      })
      setItems(res.data.items)
      setTotal(res.data.total)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page, date, search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      load(1, date, search)
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  useEffect(() => {
    setPage(1)
    load(1, date, search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const resetFilter = () => {
    setDate('')
    setSearch('')
    setPage(1)
    load(1, '', '')
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  const inputClass =
    'border border-black/15 dark:border-[#3A3A3A] rounded-lg px-3 py-2 text-sm text-[#030303] dark:text-[#FAFAFA] bg-white dark:bg-[#252525] placeholder:text-[#898989] focus:outline-none focus:ring-2 focus:ring-[#3ECF8E] focus:border-transparent'

  const photoButtonClass =
    'group relative block w-full mb-2 rounded-lg overflow-hidden border border-black/5 dark:border-[#2E2E2E] cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#3ECF8E]'

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
          <ClipboardCheck size={22} className="text-[#3ECF8E] shrink-0" /> Pantau Absensi
        </h1>
        <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
          Lihat data absensi masuk &amp; pulang seluruh pengguna
        </p>
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${inputClass} sm:w-44 w-full`}
          />
          <div className="relative flex-1 min-w-0">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898989]" />
            <input
              type="text"
              placeholder="Cari nama atau email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} pl-9 w-full`}
            />
          </div>
          <button
            onClick={resetFilter}
            className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-sm text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <RotateCcw size={15} /> Reset
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Memuat absensi...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Tidak ada data absensi
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <div
              key={a.id}
              className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4"
            >
              {/* Header user + tanggal */}
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#3ECF8E] text-[#030303] flex items-center justify-center text-sm font-bold shrink-0">
                    {a.user_full_name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-[#030303] dark:text-[#FAFAFA] truncate">
                      {a.user_full_name}
                    </p>
                    <p className="text-xs text-[#696969] dark:text-[#898989] truncate">
                      {a.user_email}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-[#898989] px-2 py-1 rounded-lg bg-black/5 dark:bg-white/5 shrink-0 tabular-nums self-start">
                  {a.attendance_date}
                </span>
              </div>

              {/* Grid masuk & pulang */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Masuk */}
                <div className="border border-black/10 dark:border-[#2E2E2E] rounded-lg p-3">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA]">Masuk</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                      {a.check_in_status || '-'}
                    </span>
                  </div>
                  {a.check_in_at && (
                    <p className="text-xs text-[#696969] dark:text-[#898989] mb-2 tabular-nums">
                      {new Date(a.check_in_at).toLocaleString('id-ID', { hour12: false })}
                    </p>
                  )}
                  {a.check_in_photo && (
                    <button
                      type="button"
                      onClick={() => setPreviewPhoto(a.check_in_photo)}
                      className={photoButtonClass}
                    >
                      <img
                        src={API_BASE + a.check_in_photo}
                        alt="Foto masuk"
                        className="w-full h-40 object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      {/* Hint selalu tampil */}
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/55 text-white text-[11px] font-medium backdrop-blur-sm group-hover:bg-black/75 transition-colors">
                        <ZoomIn size={13} /> Lihat foto
                      </span>
                    </button>
                  )}
                  {a.check_in_lat !== null && a.check_in_lng !== null && (
                    <a
                      href={`https://maps.google.com/?q=${a.check_in_lat},${a.check_in_lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#24B47E] dark:text-[#3ECF8E] hover:underline"
                    >
                      <MapPin size={13} />
                      Lihat lokasi ({a.check_in_lat.toFixed(5)}, {a.check_in_lng.toFixed(5)})
                    </a>
                  )}
                  {a.check_in_note && (
                    <p className="text-xs text-[#696969] dark:text-[#B4B4B4] mt-2 break-words">
                      Catatan: {a.check_in_note}
                    </p>
                  )}
                </div>

                {/* Pulang */}
                <div className="border border-black/10 dark:border-[#2E2E2E] rounded-lg p-3">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA]">Pulang</span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                        a.check_out_status === 'potong'
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                          : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
                      }`}
                    >
                      {a.check_out_status || '-'}
                    </span>
                  </div>
                  {a.check_out_at ? (
                    <p className="text-xs text-[#696969] dark:text-[#898989] mb-2 tabular-nums">
                      {new Date(a.check_out_at).toLocaleString('id-ID', { hour12: false })}
                    </p>
                  ) : (
                    <p className="text-xs text-[#898989] mb-2">Belum absen pulang</p>
                  )}
                  {a.check_out_photo && (
                    <button
                      type="button"
                      onClick={() => setPreviewPhoto(a.check_out_photo)}
                      className={photoButtonClass}
                    >
                      <img
                        src={API_BASE + a.check_out_photo}
                        alt="Foto pulang"
                        className="w-full h-40 object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/55 text-white text-[11px] font-medium backdrop-blur-sm group-hover:bg-black/75 transition-colors">
                        <ZoomIn size={13} /> Lihat foto
                      </span>
                    </button>
                  )}
                  {a.check_out_lat !== null && a.check_out_lng !== null && (
                    <a
                      href={`https://maps.google.com/?q=${a.check_out_lat},${a.check_out_lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#24B47E] dark:text-[#3ECF8E] hover:underline"
                    >
                      <MapPin size={13} />
                      Lihat lokasi ({a.check_out_lat.toFixed(5)}, {a.check_out_lng.toFixed(5)})
                    </a>
                  )}
                  {a.check_out_note && (
                    <p className="text-xs text-[#696969] dark:text-[#B4B4B4] mt-2 break-words">
                      Catatan: {a.check_out_note}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4 text-sm">
        <span className="text-[#696969] dark:text-[#898989]">
          Total <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{total}</span> · Halaman{' '}
          <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{page}</span> dari{' '}
          <span className="font-medium text-[#030303] dark:text-[#FAFAFA]">{totalPages}</span>
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={15} /> Prev
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-[#3A3A3A] text-[#030303] dark:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Modal preview foto */}
      {previewPhoto && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="relative max-w-[90vw] max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={API_BASE + previewPhoto}
              alt="Preview foto"
              className="max-w-[90vw] max-h-[85vh] object-contain rounded-lg shadow-2xl"
            />
            <button
              onClick={() => setPreviewPhoto(null)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white dark:bg-[#1F1F1F] text-[#030303] dark:text-[#FAFAFA] border border-black/10 dark:border-[#2E2E2E] shadow-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
              aria-label="Tutup"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}