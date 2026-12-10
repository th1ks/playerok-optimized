import type { TopUpProviderOption } from '#shared/utils/topUpCheckout'

const forms = ['ITEM', 'STEAM_TOP_UP', 'FRAGMENT_TOP_UP', 'PREMIUM'] as const
type CheckoutForm = typeof forms[number] | 'BALANCE'

export function useCheckoutMethods() {
  const methods = useState<Partial<Record<CheckoutForm, TopUpProviderOption[]>>>('checkout-methods', () => ({}))
  const { gql } = useApi()
  const { token } = useViewer()

  async function loadMethods(form: CheckoutForm, signal?: AbortSignal) {
    if (methods.value[form]) return methods.value[form]
    const session = token.value
    if (!session) return
    const { transactionProviders } = await gql<{ transactionProviders: TopUpProviderOption[] }>('transactionProviders', {
      filter: { direction: 'IN', transactionForm: form },
    }, undefined, signal)
    if (signal?.aborted || session !== token.value || !Array.isArray(transactionProviders)) return
    methods.value[form] = transactionProviders
    return transactionProviders
  }

  function loadAllMethods(signal?: AbortSignal) {
    return Promise.allSettled(forms.map(form => loadMethods(form, signal)))
  }

  return { methods, loadMethods, loadAllMethods }
}
