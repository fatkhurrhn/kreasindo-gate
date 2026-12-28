import { useEffect, useState } from 'react'
import api, { API_BASE } from '../api'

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

  const apply = () => {
    setPage(1)
    load(1, date, search)
  }

  const resetFilter = () => {
    setDate('')
    setSearch('')
    setPage(1)
    load(1, '', '')
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Pantau Absensi</h1>

      <div className="flex flex-wrap gap-2 mb-4">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="border rounded px-3 py-2 text-sm dark:bg-gray-700 dark:border-gray-600"
          placeholder="Semua tanggal"
        />
        <input
          type="text"
          placeholder="Cari nama atau email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && apply()}
          className="border rounded px-3 py-2 text-sm w-64 dark:bg-gray-700 dark:border-gray-600"
        />
        <button
          onClick={apply}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
        >
          Terapkan
        </button>
        <button
          onClick={resetFilter}
          className="bg-gray-500 text-white px-4 py-2 rounded text-sm hover:bg-gray-600"
        >
          Reset
        </button>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center text-gray-500">
          Tidak ada data absensi
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <div key={a.id} className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-medium">{a.user_full_name}</p>
                  <p className="text-xs text-gray-500">{a.user_email}</p>
                </div>
                <span className="text-xs text-gray-500">{a.attendance_date}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border rounded p-3 dark:border-gray-700">
                  <div className="flex justify-between mb-2">
                    <span className="text-sm font-medium">Masuk</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                      {a.check_in_status || '-'}
                    </span>
                  </div>
                  {a.check_in_at && (
                    <p className="text-xs text-gray-500 mb-2">
                      {new Date(a.check_in_at).toLocaleString('id-ID', { hour12: false })}
                    </p>
                  )}
                  {a.check_in_photo && (
                    <img
                      src={API_BASE + a.check_in_photo}
                      alt="in"
                      className="w-full h-40 object-cover rounded mb-2"
                    />
                  )}
                  {a.check_in_lat !== null && a.check_in_lng !== null && (
                    <a
                      href={`https://maps.google.com/?q=${a.check_in_lat},${a.check_in_lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Lihat lokasi ({a.check_in_lat.toFixed(5)}, {a.check_in_lng.toFixed(5)})
                    </a>
                  )}
                  {a.check_in_note && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
                      Catatan: {a.check_in_note}
                    </p>
                  )}
                </div>

                <div className="border rounded p-3 dark:border-gray-700">
                  <div className="flex justify-between mb-2">
                    <span className="text-sm font-medium">Pulang</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        a.check_out_status === 'potong'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {a.check_out_status || '-'}
                    </span>
                  </div>
                  {a.check_out_at ? (
                    <p className="text-xs text-gray-500 mb-2">
                      {new Date(a.check_out_at).toLocaleString('id-ID', { hour12: false })}
                    </p>
                  ) : (
                    <p className="text-xs text-gray-400 mb-2">Belum absen pulang</p>
                  )}
                  {a.check_out_photo && (
                    <img
                      src={API_BASE + a.check_out_photo}
                      alt="out"
                      className="w-full h-40 object-cover rounded mb-2"
                    />
                  )}
                  {a.check_out_lat !== null && a.check_out_lng !== null && (
                    <a
                      href={`https://maps.google.com/?q=${a.check_out_lat},${a.check_out_lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Lihat lokasi ({a.check_out_lat.toFixed(5)}, {a.check_out_lng.toFixed(5)})
                    </a>
                  )}
                  {a.check_out_note && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
                      Catatan: {a.check_out_note}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between mt-4 text-sm">
        <span className="text-gray-500">
          Total {total} · Halaman {page} dari {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1 border rounded disabled:opacity-40"
          >
            Prev
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1 border rounded disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}