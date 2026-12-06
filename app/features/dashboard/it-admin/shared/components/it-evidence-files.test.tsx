import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ItEvidenceFiles, getItEvidenceQueryKey } from './it-evidence-files'
import { evidenceFileList } from '~/shared/api/generated/operations/evidence-files/evidence-file-list'
import { evidenceFileLink } from '~/shared/api/generated/operations/evidence-files/evidence-file-link'
import { saasIssueEvidenceFileList } from '~/shared/api/generated/operations/saas-issues/saas-issue-evidence-file-list'
import { saasIssueEvidenceFileLink } from '~/shared/api/generated/operations/saas-issues/saas-issue-evidence-file-link'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('../hooks/use-it-format', () => ({ useItFormat: () => ({ formatDateTime: (value: string) => value }) }))
vi.mock('../hooks/use-it-mutation-feedback', () => ({ useItMutationFeedback: () => ({ onError: vi.fn() }) }))
vi.mock('~/shared/api/generated/operations/evidence-files/evidence-file-list', () => ({
  evidenceFileList: vi.fn(),
  getEvidenceFileListQueryKey: (params: unknown) => ['evidence', params]
}))
vi.mock('~/shared/api/generated/operations/evidence-files/evidence-file-link', () => ({ evidenceFileLink: vi.fn() }))
vi.mock('~/shared/api/generated/operations/saas-issues/saas-issue-evidence-file-list', () => ({
  saasIssueEvidenceFileList: vi.fn()
}))
vi.mock('~/shared/api/generated/operations/saas-issues/saas-issue-evidence-file-link', () => ({
  saasIssueEvidenceFileLink: vi.fn()
}))

afterEach(() => vi.restoreAllMocks())

describe('SaaS proof reader', () => {
  it('uses the issue reader and link for an IT viewer without generic owner authorization and keeps existing invalidation keys', async () => {
    vi.mocked(saasIssueEvidenceFileList).mockResolvedValue({
      success: true,
      message: 'LISTED',
      messageText: null,
      data: {
        items: [
          {
            id: 'proof',
            purpose: 'SAAS_ISSUE_EVIDENCE',
            fileName: 'proof.pdf',
            contentType: 'application/pdf',
            sizeBytes: 3,
            attachedAt: '2026-12-05T00:00:00Z'
          }
        ],
        pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
      }
    })
    vi.mocked(saasIssueEvidenceFileLink).mockResolvedValue({
      success: true,
      message: 'LINKED',
      messageText: null,
      data: { url: 'https://storage.example/proof', expiresAt: '2099-01-01T00:00:00Z' }
    })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <ItEvidenceFiles ownerKind='SAAS_ISSUE' ownerId='issue' />
      </QueryClientProvider>
    )
    expect(await screen.findByText('proof.pdf')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'download' }))
    await waitFor(() => expect(saasIssueEvidenceFileLink).toHaveBeenCalledWith('issue', 'proof'))
    expect(evidenceFileList).not.toHaveBeenCalled()
    expect(evidenceFileLink).not.toHaveBeenCalled()
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1))
    await client.invalidateQueries({ queryKey: getItEvidenceQueryKey('SAAS_ISSUE', 'issue') })
    expect(saasIssueEvidenceFileList).toHaveBeenCalledTimes(2)
  })
})
