import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 dark:bg-gray-900 text-center px-4">
      <h1 className="text-7xl font-bold text-gray-800 dark:text-gray-100">404</h1>
      <p className="text-gray-500 dark:text-gray-400 mt-2 mb-6">
        Halaman yang Anda cari tidak ditemukan.
      </p>
      <Link
        to="/dashboard"
        className="bg-blue-600 text-white px-5 py-2 rounded hover:bg-blue-700 text-sm"
      >
        Kembali ke Dashboard
      </Link>
    </div>
  )
}