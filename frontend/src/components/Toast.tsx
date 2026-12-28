import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react'

type ToastType = 'info' | 'success' | 'error' | 'warning'

type Toast = {
  id: number
  message: string
  type: ToastType
}

type ToastContextType = {
  showToast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

const TOAST_STYLES: Record<
  ToastType,
  { icon: typeof Info; iconColor: string; bar: string }
> = {
  info: {
    icon: Info,
    iconColor: 'text-blue-500',
    bar: 'bg-blue-500',
  },
  success: {
    icon: CheckCircle2,
    iconColor: 'text-[#3ECF8E]',
    bar: 'bg-[#3ECF8E]',
  },
  error: {
    icon: XCircle,
    iconColor: 'text-red-500',
    bar: 'bg-red-500',
  },
  warning: {
    icon: AlertTriangle,
    iconColor: 'text-yellow-500',
    bar: 'bg-yellow-500',
  },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 5000)
  }, [])

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Container: kanan bawah */}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col-reverse gap-2 w-[calc(100vw-2rem)] sm:w-auto sm:max-w-sm pointer-events-none">
        {toasts.map((t) => {
          const style = TOAST_STYLES[t.type]
          const Icon = style.icon
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex items-start gap-3 bg-white dark:bg-[#1F1F1F] border border-black/10 dark:border-[#2E2E2E] rounded-xl shadow-xl pl-4 pr-3 py-3 overflow-hidden animate-[toastIn_.2s_ease-out]"
            >
              <Icon size={18} className={`${style.iconColor} shrink-0 mt-0.5`} />
              <p className="flex-1 text-sm text-[#030303] dark:text-[#FAFAFA] leading-snug break-words">
                {t.message}
              </p>
              <button
                onClick={() => dismiss(t.id)}
                aria-label="Tutup notifikasi"
                className="shrink-0 p-1 rounded-md text-[#898989] hover:text-[#030303] dark:hover:text-[#FAFAFA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              >
                <X size={15} />
              </button>
              {/* Bar warna tipis di kiri */}
              <span
                className={`absolute left-0 top-0 bottom-0 w-1 ${style.bar}`}
                aria-hidden="true"
              />
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}