import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8080/api',
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

const REASON_MESSAGES: Record<string, string> = {
  SESSION_LIMIT: 'Sesi Anda berakhir karena login di perangkat lain (maksimal 2 perangkat).',
  FORCE_LOGOUT: 'Sesi Anda diakhiri oleh administrator.',
  IDLE_TIMEOUT: 'Sesi Anda berakhir karena tidak ada aktivitas selama 30 menit.',
  PASSWORD_CHANGED: 'Password Anda telah diubah. Silakan login ulang.',
  ADMIN_RESET: 'Password Anda telah direset oleh administrator. Silakan login ulang.',
}

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err?.response?.status
    const code = err?.response?.data?.code

    // Hanya redirect ke login jika 401 benar-benar berasal dari sesi tidak valid
    // (bukan dari validasi password salah di endpoint ubah password).
    const isSessionError =
      status === 401 &&
      (code === 'UNAUTHORIZED' ||
        code === 'SESSION_LIMIT' ||
        code === 'FORCE_LOGOUT' ||
        code === 'IDLE_TIMEOUT' ||
        code === 'PASSWORD_CHANGED' ||
        code === 'ADMIN_RESET')

    if (isSessionError) {
      const path = window.location.pathname
      const isAuthCall = path.startsWith('/login') || path.startsWith('/register')
      if (!isAuthCall) {
        localStorage.removeItem('token')
        if (code && REASON_MESSAGES[code]) {
          sessionStorage.setItem('logout_reason', REASON_MESSAGES[code])
        }
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default api