import { useEffect, useState } from 'react'
import api, { API_BASE } from '../api'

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
  const limit = 10
  const [loading, setLoading] = useState(true)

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

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Rekap Absensi</h1>

      {loading ? (
        <p>Loading...</p>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center text-gray-500">
          Belum ada data absensi
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr className="border-b dark:border-gray-600">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Masuk</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Foto Masuk</th>
                <th className="py-3 px-4">Pulang</th>
                <th className="py-3 px-4">Status Pulang</th>
                <th className="py-3 px-4">Foto Pulang</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id} className="border-b last:border-0 dark:border-gray-700">
                  <td className="py-3 px-4">{a.attendance_date}</td>
                  <td className="py-3 px-4">
                    {a.check_in_at ? new Date(a.check_in_at).toLocaleTimeString() : '-'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                      {a.check_in_status || '-'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {a.check_in_photo ? (
                      <a href={API_BASE + a.check_in_photo} target="_blank" rel="noreferrer">
                        <img
                          src={API_BASE + a.check_in_photo}
                          alt="in"
                          className="w-12 h-12 object-cover rounded"
                        />
                      </a>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {a.check_out_at ? new Date(a.check_out_at).toLocaleTimeString() : '-'}
                  </td>
                  <td className="py-3 px-4">
                    {a.check_out_status ? (
                      <span
                        className={`text-xs px-2 py-0.5 rounded ${
                          a.check_out_status === 'potong'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-green-100 text-green-700'
                        }`}
                      >
                        {a.check_out_status}
                      </span>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {a.check_out_photo ? (
                      <a href={API_BASE + a.check_out_photo} target="_blank" rel="noreferrer">
                        <img
                          src={API_BASE + a.check_out_photo}
                          alt="out"
                          className="w-12 h-12 object-cover rounded"
                        />
                      </a>
                    ) : (
                      '-'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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