import { useEffect, useState } from 'react'
import api from '../api'
import { useAuth } from '../AuthContext'

type Transaction = {
  id: number
  amount: number
  reason: string
  detail: string
  created_at: string
}

type TxResponse = {
  items: Transaction[]
  total: number
  page: number
  limit: number
}

function formatRupiah(n: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(n)
}

const REASON_LABELS: Record<string, string> = {
  PENALTY_NO_CHECKOUT: 'Tidak absen pulang',
  PENALTY_LATE_CHECKOUT: 'Terlambat absen pulang',
  PENALTY_LATE_CHECKIN: 'Terlambat absen masuk',
  PENALTY_ABSENT: 'Tidak hadir',
  BALANCE_TOPUP: 'Top up saldo',
  BALANCE_SET: 'Penyesuaian admin',
}

export default function Balance() {
  const { user } = useAuth()
  const [balance, setBalance] = useState<number>(user?.balance ?? 0)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 10
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/me/balance').then((res) => setBalance(res.data.balance)).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    api
      .get<TxResponse>('/me/balance/transactions', { params: { page, limit } })
      .then((res) => {
        setTransactions(res.data.items)
        setTotal(res.data.total)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [page])

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Saldo & Potongan</h1>

      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow mb-6 max-w-md">
        <p className="text-sm text-gray-500">Saldo Anda</p>
        <p className="text-3xl font-bold mt-1">{formatRupiah(balance)}</p>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : transactions.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center text-gray-500">
          Belum ada transaksi
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr className="border-b dark:border-gray-600">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Jenis</th>
                <th className="py-3 px-4">Detail</th>
                <th className="py-3 px-4 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.id} className="border-b last:border-0 dark:border-gray-700">
                  <td className="py-3 px-4 text-xs text-gray-500">
                    {new Date(t.created_at).toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        t.amount < 0
                          ? 'bg-red-100 text-red-700'
                          : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {REASON_LABELS[t.reason] || t.reason}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-600 dark:text-gray-400 text-xs">
                    {t.detail}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-medium ${
                      t.amount < 0 ? 'text-red-600' : 'text-green-600'
                    }`}
                  >
                    {t.amount < 0 ? '-' : '+'}
                    {formatRupiah(Math.abs(t.amount))}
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