import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import api from '../../api'
import { useAuth } from '../../AuthContext'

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

  const reasonBadgeClass = (amount: number) =>
    `text-[11px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${
      amount < 0
        ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
        : 'bg-[#3ECF8E]/15 text-[#24B47E] dark:text-[#3ECF8E]'
    }`

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#030303] dark:text-[#FAFAFA] flex items-center gap-2">
          <Wallet size={22} className="text-[#3ECF8E] shrink-0" /> Saldo &amp; Potongan
        </h1>
        <p className="text-sm text-[#696969] dark:text-[#898989] mt-1">
          Pantau saldo dan riwayat transaksi Anda
        </p>
      </div>

      {/* Kartu saldo */}
      <div className="relative overflow-hidden bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-6 mb-6">
        <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-[#3ECF8E]/10 blur-2xl" />
        <div className="relative">
          <p className="text-sm text-[#696969] dark:text-[#898989] flex items-center gap-1.5">
            <Wallet size={15} className="text-[#3ECF8E]" /> Saldo Anda
          </p>
          <p className="text-3xl sm:text-4xl font-bold text-[#030303] dark:text-[#FAFAFA] mt-2 tabular-nums">
            {formatRupiah(balance)}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Memuat transaksi...
        </div>
      ) : transactions.length === 0 ? (
        <div className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-10 text-center text-sm text-[#696969] dark:text-[#898989]">
          Belum ada transaksi
        </div>
      ) : (
        <>
          {/* Mobile: card list */}
          <div className="md:hidden space-y-3">
            {transactions.map((t) => (
              <div
                key={t.id}
                className="bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={reasonBadgeClass(t.amount)}>
                    {REASON_LABELS[t.reason] || t.reason}
                  </span>
                  <span
                    className={`text-sm font-semibold tabular-nums shrink-0 ${
                      t.amount < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-[#24B47E] dark:text-[#3ECF8E]'
                    }`}
                  >
                    {t.amount < 0 ? '-' : '+'}
                    {formatRupiah(Math.abs(t.amount))}
                  </span>
                </div>
                {t.detail && (
                  <p className="text-xs text-[#696969] dark:text-[#B4B4B4] mt-2 break-words">
                    {t.detail}
                  </p>
                )}
                <p className="text-[11px] text-[#898989] mt-2 tabular-nums">
                  {new Date(t.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          {/* Desktop: tabel */}
          <div className="hidden md:block bg-white dark:bg-[#1F1F1F] rounded-xl border border-black/10 dark:border-[#2E2E2E] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-black/5 dark:bg-white/5">
                  <tr className="border-b border-black/10 dark:border-[#2E2E2E] text-xs uppercase tracking-wide text-[#696969] dark:text-[#898989]">
                    <th className="py-3 px-4 font-medium w-12">No</th>
                    <th className="py-3 px-4 font-medium">Waktu</th>
                    <th className="py-3 px-4 font-medium">Jenis</th>
                    <th className="py-3 px-4 font-medium">Detail</th>
                    <th className="py-3 px-4 font-medium text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t, idx) => (
                    <tr
                      key={t.id}
                      className="border-b last:border-0 border-black/5 dark:border-[#2A2A2A] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-3 px-4 text-[#898989] tabular-nums">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="py-3 px-4 text-[#898989] text-xs whitespace-nowrap tabular-nums">
                        {new Date(t.created_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <span className={reasonBadgeClass(t.amount)}>
                          {REASON_LABELS[t.reason] || t.reason}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#696969] dark:text-[#B4B4B4] text-xs break-words">
                        {t.detail}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap ${
                          t.amount < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#24B47E] dark:text-[#3ECF8E]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 justify-end">
                          {t.amount < 0 ? (
                            <TrendingDown size={14} />
                          ) : (
                            <TrendingUp size={14} />
                          )}
                          {t.amount < 0 ? '-' : '+'}
                          {formatRupiah(Math.abs(t.amount))}
                        </span>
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
    </div>
  )
}