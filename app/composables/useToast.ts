export interface ToastItem {
  id: number
  message: string
  type: 'success' | 'error' | 'info'
}

let seq = 0

export function useToast() {
  const toasts = useState<ToastItem[]>('toasts', () => [])

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  function show(message: string, type: ToastItem['type'] = 'success', duration = 3400) {
    const id = ++seq
    toasts.value = [...toasts.value.slice(-2), { id, message, type }]
    if (typeof window !== 'undefined') {
      window.setTimeout(() => dismiss(id), duration)
    }
  }

  return {
    toasts,
    dismiss,
    show,
    success: (m: string) => show(m, 'success'),
    error: (m: string) => show(m, 'error', 5000),
    info: (m: string) => show(m, 'info'),
  }
}
