interface ErrorToast { id: number; message: string }

let lastId = 0

export function useErrorToast() {
  const toasts = useState<ErrorToast[]>('error-toasts', () => [])
  function close(id: number) {
    toasts.value = toasts.value.filter(toast => toast.id !== id)
  }
  function show(message: string) {
    if (!import.meta.client) return
    const id = ++lastId
    toasts.value = [{ id, message }, ...toasts.value.filter(toast => toast.message !== message)].slice(0, 3)
    window.setTimeout(() => close(id), 4000)
  }
  return { toasts, close, show }
}
