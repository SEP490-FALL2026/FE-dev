import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItPurchaseDocumentsView } from './views/it-purchase-documents-view'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
const contractId = '11111111-1111-4111-8111-111111111111'
const documentId = '22222222-2222-4222-8222-222222222222'

beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/contracts')) {
      return {
        data: {
          items: [
            {
              id: contractId,
              name: 'Annual design agreement',
              status: 'ACTIVE',
              vendor: { id: 'vendor-1', name: 'Design Vendor' }
            }
          ],
          pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
        }
      }
    }
    if (config.url?.includes(`/contracts/${contractId}`)) {
      return {
        data: {
          contract: {
            id: contractId,
            name: 'Annual design agreement',
            createdAt: '2026-11-06T10:00:00Z',
            subscriptions: [],
            documents: [
              { id: documentId, fileName: 'Agreement.pdf', purpose: 'CONTRACT', status: 'READY', sizeBytes: 500 }
            ]
          }
        }
      }
    }
    return {
      data: {
        document: {
          id: documentId,
          fileName: 'Agreement.pdf',
          status: 'READY',
          sizeBytes: 500,
          contractId
        }
      }
    }
  })
})

it('opens a contract and its attached document as separate views and returns cleanly', async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItPurchaseDocumentsView />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Open contract' }))
  expect(await screen.findByRole('heading', { name: 'Annual design agreement' })).toBeInTheDocument()
  fireEvent.click(await screen.findByRole('button', { name: 'Open document' }))
  expect(await screen.findByRole('heading', { name: 'Agreement.pdf' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(await screen.findByRole('heading', { name: 'Annual design agreement' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(await screen.findByRole('button', { name: 'Open contract' })).toBeInTheDocument()
})
