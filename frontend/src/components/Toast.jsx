import { useState, useCallback } from 'react'

const TYPE_STYLES = {
  error: 'bg-[#18181b] border-red-500/40 text-red-400',
  success: 'bg-[#18181b] border-emerald-500/40 text-emerald-400',
  info: 'bg-[#18181b] border-zinc-600/40 text-zinc-300',
}

export function useToast() {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback((message, type = 'error', duration = 4000) => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, duration)
    return id
  }, [])

  return { toasts, notify, dismiss }
}

export default function ToastContainer({ toasts, dismiss }) {
  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none max-w-sm" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={`pointer-events-auto animate-slide-in px-3 py-2 rounded border text-xs cursor-pointer ${TYPE_STYLES[t.type] || TYPE_STYLES.info}`}
        >
          {'>'} {t.message}
        </div>
      ))}
    </div>
  )
}
