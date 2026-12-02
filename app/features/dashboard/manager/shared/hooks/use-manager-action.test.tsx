import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { useManagerAction } from './use-manager-action'

afterEach(() => vi.restoreAllMocks())
it('uses BE text for successful decisions and translated errors, keeping machine-code handling', async () => {
  await setAppLanguage('vi', false)
  const success = vi.spyOn(toast, 'success')
  const failed = vi.spyOn(toast, 'error')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const state: { error?: AxiosError } = {}
  const { result } = renderHook(
    () =>
      useManagerAction({
        mutationFn: async () => {
          if (state.error) throw state.error
          return { success: true, message: 'STEP.DECIDED', messageText: 'Đã ghi nhận quyết định.' }
        },
        invalidate: []
      }),
    { wrapper }
  )
  await act(() => result.current.mutateAsync())
  expect(success).toHaveBeenCalledWith('Đã ghi nhận quyết định.', { id: 'manager-write' })
  state.error = new AxiosError('Request failed', undefined, undefined, undefined, {
    status: 422,
    statusText: '',
    config: { headers: new AxiosHeaders() },
    headers: { 'content-language': 'vi' },
    data: { error: { code: 'POLICY.VERSION_CHANGED', message: 'Chính sách đã có phiên bản mới.' } }
  })
  await act(async () => {
    await result.current.mutateAsync().catch(() => undefined)
  })
  expect(failed).toHaveBeenCalledWith('Chính sách đã có phiên bản mới.', { id: 'manager-write' })
  expect(result.current.uncertain).toBe(false)
  client.clear()
})
