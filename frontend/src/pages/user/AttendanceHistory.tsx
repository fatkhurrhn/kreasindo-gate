import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  History as HistoryIcon,
  X,
  ZoomIn,
} from 'lucide-react'
import api, { API_BASE } from '../../api'

type Attendance = {
  id: number
  attendance_date: string
  check_in_at: string | null
  check_in_photo: string
  check_in_status: string
  check_in_note: string
  check_out_at: string | null
  check_out_photo: string
  check_out_status: string
  check_out_note: string
}

type HistoryResponse = {
  items: Attendance[]
  total: number
  page: number
  limit: number
}

export default function AttendanceHistory() {
  const [items, setItems] = useState<Attendance[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 15
  const [loading, setLoading] = useState(true)
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    api
      .get<HistoryResponse>('/attendance/history', { params: { page, limit } })
      .then((res) => {
        setItems(res.data.items)
        setTotal(res.data.total)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [page])

  const totalPages = Math.max(1, Math.ceil(total / limit))

  const photoButtonClass =
    'group relative block rounded-lg overflow-hidden border border-black/5 dark:border-[#2E2E2E] cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#3ECF8E]'

  const inBadgeClass =
    'text-[11px] px-2 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'

  const outBadgeClass = (status: string) =>
    `text-[11px] px-2 py-0.5 rounded-full font-medium ${
      status === 'potong'
        ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
        : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
    }`

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
          <HistoryIcon size={22} className="text-[#3ECF8E] shrink-0" /> Rekap Absensi
        </h1>
        <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
          Riwayat absensi masuk &amp; pulang Anda
        </p>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Memuat riwayat...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Belum ada data absensi
        </div>
      ) : (
        <>
          {/* ===== Mobile: card list (< md) ===== */}
          <div className="md:hidden space-y-3">
            {items.map((a) => (
              <div
                key={a.id}
                className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-[#030303] dark:text-[#FAFAFA] tabular-nums">
                    {a.attendance_date}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Masuk */}
                  <div className="border border-black/10 dark:border-[#2E2E2E] rounded-lg p-2.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-[#030303] dark:text-[#FAFAFA]">Masuk</span>
                      <span className={inBadgeClass}>{a.check_in_status || '-'}</span>
                    </div>
                    <p className="text-xs text-[#696969] dark:text-[#898989] tabular-nums mb-2">
                      {a.check_in_at ? new Date(a.check_in_at).toLocaleTimeString() : '-'}
                    </p>
                    {a.check_in_photo ? (
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto(a.check_in_photo)}
                        className={`${photoButtonClass} w-full`}
                      >
                        <img
                          src={API_BASE + a.check_in_photo}
                          alt="Foto masuk"
                          className="w-full h-24 object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                        <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/55 text-white text-[10px] font-medium backdrop-blur-sm">
                          <ZoomIn size={11} />
                        </span>
                      </button>
                    ) : (
                      <p className="text-xs text-[#898989]">-</p>
                    )}
                  </div>

                  {/* Pulang */}
                  <div className="border border-black/10 dark:border-[#2E2E2E] rounded-lg p-2.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-[#030303] dark:text-[#FAFAFA]">Pulang</span>
                      {a.check_out_status ? (
                        <span className={outBadgeClass(a.check_out_status)}>{a.check_out_status}</span>
                      ) : (
                        <span className="text-[11px] text-[#898989]">-</span>
                      )}
                    </div>
                    <p className="text-xs text-[#696969] dark:text-[#898989] tabular-nums mb-2">
                      {a.check_out_at ? new Date(a.check_out_at).toLocaleTimeString() : '-'}
                    </p>
                    {a.check_out_photo ? (
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto(a.check_out_photo)}
                        className={`${photoButtonClass} w-full`}
                      >
                        <img
                          src={API_BASE + a.check_out_photo}
                          alt="Foto pulang"
                          className="w-full h-24 object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                        <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/55 text-white text-[10px] font-medium backdrop-blur-sm">
                          <ZoomIn size={11} />
                        </span>
                      </button>
                    ) : (
                      <p className="text-xs text-[#898989]">-</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* ===== Desktop: tabel (md+) ===== */}
          <div className="hidden md:block bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-black/5 dark:bg-white/5">
                  <tr className="border-b border-black/10 dark:border-[#2E2E2E] text-xs uppercase tracking-wide text-[#696969] dark:text-[#898989]">
                    <th className="py-3 px-4 font-medium">Tanggal</th>
                    <th className="py-3 px-4 font-medium">Masuk</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Foto Masuk</th>
                    <th className="py-3 px-4 font-medium">Pulang</th>
                    <th className="py-3 px-4 font-medium">Status Pulang</th>
                    <th className="py-3 px-4 font-medium">Foto Pulang</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((a) => (
                    <tr
                      key={a.id}
                      className="border-b last:border-0 border-black/5 dark:border-[#2A2A2A] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-3 px-4 text-[#030303] dark:text-[#FAFAFA] tabular-nums whitespace-nowrap">
                        {a.attendance_date}
                      </td>
                      <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4] tabular-nums">
                        {a.check_in_at ? new Date(a.check_in_at).toLocaleTimeString() : '-'}
                      </td>
                      <td className="py-3 px-4">
                        <span className={inBadgeClass}>{a.check_in_status || '-'}</span>
                      </td>
                      <td className="py-3 px-4">
                        {a.check_in_photo ? (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(a.check_in_photo)}
                            className={photoButtonClass}
                          >
                            <img
                              src={API_BASE + a.check_in_photo}
                              alt="Foto masuk"
                              className="w-12 h-12 object-cover transition-transform duration-200 group-hover:scale-110"
                            />
                            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <ZoomIn size={15} />
                            </span>
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4] tabular-nums">
                        {a.check_out_at ? new Date(a.check_out_at).toLocaleTimeString() : '-'}
                      </td>
                      <td className="py-3 px-4">
                        {a.check_out_status ? (
                          <span className={outBadgeClass(a.check_out_status)}>{a.check_out_status}</span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {a.check_out_photo ? (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(a.check_out_photo)}
                            className={photoButtonClass}
                          >
                            <img
                              src={API_BASE + a.check_out_photo}
                              alt="Foto pulang"
                              className="w-12 h-12 object-cover transition-transform duration-200 group-hover:scale-110"
                            />
                            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <ZoomIn size={15} />
                            </span>
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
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