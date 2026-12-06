import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useItEvidenceUpload, type EvidencePurpose } from './use-it-evidence-upload'
import { documentCreate } from '~/shared/api/generated/operations/documents/document-create'
import { documentComplete } from '~/shared/api/generated/operations/documents/document-complete'
import { documentGet } from '~/shared/api/generated/operations/documents/document-get'
import { ItEvidenceUpload } from '../components/it-evidence-upload'

vi.mock('~/shared/api/generated/operations/documents/document-create', () => ({ documentCreate: vi.fn() }))
vi.mock('~/shared/api/generated/operations/documents/document-complete', () => ({ documentComplete: vi.fn() }))
vi.mock('~/shared/api/generated/operations/documents/document-get', () => ({ documentGet: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { maxSizeMb?: number }) => (key === 'tooLarge' ? `tooLarge:${values?.maxSizeMb}` : key)
  })
}))

function setup(purpose: EvidencePurpose = 'PROVISIONING_EVIDENCE', maximumFiles?: number) {
  const client = new QueryClient()
  return renderHook(() => useItEvidenceUpload(purpose, maximumFiles), {
    wrapper: ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  })
}

describe('evidence upload', () => {
  beforeEach(() => {
    const document = {
      id: 'file-1',
      purpose: 'PROVISIONING_EVIDENCE' as const,
      status: 'AWAITING_UPLOAD' as const,
      fileName: 'proof.webp',
      contentType: 'image/webp',
      sizeBytes: 12,
      uploadedBy: 'it-admin',
      createdAt: '2026-12-05T00:00:00Z',
      contractId: null,
      attachedAt: null
    }
    vi.mocked(documentCreate).mockResolvedValue({
      success: true,
      message: 'DOCUMENT.CREATED',
      messageText: null,
      data: {
        document,
        upload: {
          url: 'https://storage.example/file',
          expiresAt: '2099-01-01T00:00:00Z',
          method: 'PUT',
          headers: { 'Content-Type': 'image/webp' }
        }
      }
    })
    vi.mocked(documentComplete).mockResolvedValue({
      success: true,
      message: 'DOCUMENT.COMPLETED',
      messageText: null,
      data: { document: { ...document, status: 'PENDING_ATTACH' } }
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
    vi.mocked(documentGet).mockRejectedValue({ isAxiosError: true, response: { status: 404 } })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })
  it('does not allow saving while no files have been selected', () => {
    expect(setup().result.current.ready).toBe(false)
  })
  it.each([
    'PROVISIONING_EVIDENCE',
    'ACCESS_CUT_EVIDENCE',
    'CANCELLATION_EVIDENCE',
    'ACCOUNT_LOCK_EVIDENCE',
    'MAILBOX_LOCK_EVIDENCE',
    'RENEWAL_EVIDENCE',
    'DEVICE_EVIDENCE',
    'SAAS_ISSUE_EVIDENCE',
    'LICENSE_KEY_EVIDENCE',
    'SEAT_CHANGE_EVIDENCE'
  ] as EvidencePurpose[])('declares %s and becomes ready only after storage upload and complete', async (purpose) => {
    const { result } = setup(purpose)
    const file = new File(['RIFFtestWEBP'], 'proof.webp', { type: 'image/webp' })
    act(() => result.current.select([file]))
    expect(result.current.ready).toBe(false)
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(documentCreate).toHaveBeenCalledWith(
      expect.objectContaining({ purpose, fileName: 'proof.webp', sizeBytes: file.size }),
      undefined,
      expect.any(AbortSignal)
    )
    expect(fetch).toHaveBeenCalledWith(
      'https://storage.example/file',
      expect.objectContaining({
        method: 'PUT',
        credentials: 'omit',
        body: file,
        headers: { 'Content-Type': 'image/webp' }
      })
    )
    expect(documentComplete).toHaveBeenCalledWith('file-1', undefined, expect.any(AbortSignal))
    expect(result.current.ids).toEqual(['file-1'])
  })
  it('rejects more than three files without declaring any', () => {
    const { result } = setup()
    act(() =>
      result.current.select(
        Array.from({ length: 4 }, () => new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }))
      )
    )
    expect(result.current.validation).toBe(true)
    expect(result.current.ready).toBe(false)
    expect(documentCreate).not.toHaveBeenCalled()
  })
  it('uses declaration to enforce the configured size limit instead of assuming 10 MB', async () => {
    const { result } = setup()
    const file = new File(['pdf'], 'large.pdf', { type: 'application/pdf' })
    Object.defineProperty(file, 'size', { value: 11 * 1024 * 1024 })
    act(() => result.current.select([file]))
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(documentCreate).toHaveBeenCalledWith(
      expect.objectContaining({ sizeBytes: 11 * 1024 * 1024 }),
      undefined,
      expect.any(AbortSignal)
    )
  })
  it('shows the declaration size error at the upload field with the server limit while keeping a good proof', async () => {
    vi.mocked(documentCreate).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 422, data: { error: { code: 'DOCUMENT.TOO_LARGE', details: { maxBytes: 5 * 1024 * 1024 } } } }
    })
    const { result } = setup()
    act(() =>
      result.current.select(
        ['large', 'good'].map((name) => new File(['pdf'], `${name}.pdf`, { type: 'application/pdf' }))
      )
    )
    await waitFor(() => expect(result.current.pending).toBe(false))
    await waitFor(() => expect(result.current.files.map((file) => file.stage)).toEqual(['error', 'ready']))
    expect(result.current.errorKey).toBe('tooLarge')
    expect(result.current.maxSizeMb).toBe(5)
    render(<ItEvidenceUpload upload={result.current} />)
    expect(screen.getByText('tooLarge:5')).toBeTruthy()
    expect(result.current.ids).toEqual(['file-1'])
  })
  it('accepts four purchase documents while retaining the three-file evidence limit', async () => {
    const { result } = setup('PURCHASE_DOCUMENT')
    act(() =>
      result.current.select(
        Array.from({ length: 4 }, (_, index) => new File(['pdf'], `proof-${index}.pdf`, { type: 'application/pdf' }))
      )
    )
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(documentCreate).toHaveBeenCalledTimes(4)
    expect(result.current.files).toHaveLength(4)
    expect(result.current.maxFiles).toBe(20)
    expect(setup('DEVICE_EVIDENCE', 20).result.current.maxFiles).toBe(3)
  })
  it('rejects a 21st purchase document before upload and excludes WebP purchase documents', () => {
    const { result } = setup('PURCHASE_DOCUMENT')
    act(() =>
      result.current.select(
        Array.from({ length: 21 }, () => new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }))
      )
    )
    expect(result.current.validation).toBe(true)
    act(() => result.current.select([new File(['RIFFtestWEBP'], 'proof.webp', { type: 'image/webp' })]))
    expect(result.current.validation).toBe(true)
    expect(documentCreate).not.toHaveBeenCalled()
  })
  it('counts existing case attachments against the remaining purchase-document slots', async () => {
    const { result } = setup('PURCHASE_DOCUMENT', 2)
    act(() =>
      result.current.select(
        Array.from({ length: 3 }, () => new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }))
      )
    )
    expect(result.current.validation).toBe(true)
    expect(documentCreate).not.toHaveBeenCalled()
    act(() =>
      result.current.select(
        Array.from({ length: 2 }, () => new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }))
      )
    )
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(documentCreate).toHaveBeenCalledTimes(2)
  })
  it('keeps failed files out of payload IDs and requires removal', async () => {
    vi.mocked(documentComplete).mockRejectedValueOnce(new Error('storage mismatch'))
    const { result } = setup()
    act(() => result.current.select([new File(['pdf'], 'proof.pdf', { type: 'application/pdf' })]))
    await waitFor(() => expect(result.current.files[0]?.stage).toBe('error'))
    expect(result.current.ready).toBe(false)
    await waitFor(() => expect(result.current.ids).toEqual([]))
  })
  it('blocks resubmitting rejected attached evidence unchanged', async () => {
    const { result } = setup()
    act(() => result.current.select([new File(['pdf'], 'proof.pdf', { type: 'application/pdf' })]))
    await waitFor(() => expect(result.current.ready).toBe(true))
    act(() =>
      result.current.reject({
        isAxiosError: true,
        response: { data: { error: { code: 'EVIDENCE_FILE_INVALID', details: { problem: 'ALREADY_ATTACHED' } } } }
      })
    )
    expect(result.current.ready).toBe(false)
    expect(result.current.errorKey).toBe('problems.ALREADY_ATTACHED')
    await waitFor(() => expect(result.current.ids).toEqual([]))
    act(() => result.current.clearValidation())
    expect(result.current.ready).toBe(false)
  })
  it('preserves a good proof when another selected proof was already attached', async () => {
    const base = await vi.mocked(documentCreate).getMockImplementation()!({
      fileName: 'proof.pdf',
      contentType: 'application/pdf',
      sizeBytes: 3,
      purpose: 'PROVISIONING_EVIDENCE'
    })
    vi.mocked(documentCreate)
      .mockResolvedValueOnce({ ...base, data: { ...base.data!, document: { ...base.data!.document, id: 'good' } } })
      .mockResolvedValueOnce({ ...base, data: { ...base.data!, document: { ...base.data!.document, id: 'attached' } } })
    vi.mocked(documentGet).mockResolvedValueOnce({
      success: true,
      message: 'DOCUMENT.FOUND',
      messageText: null,
      data: { document: { ...base.data!.document, id: 'good', status: 'PENDING_ATTACH' } }
    })
    const { result } = setup()
    act(() =>
      result.current.select(
        ['good', 'attached'].map((name) => new File(['pdf'], `${name}.pdf`, { type: 'application/pdf' }))
      )
    )
    await waitFor(() => expect(result.current.ready).toBe(true))
    act(() =>
      result.current.reject({
        isAxiosError: true,
        response: { data: { error: { code: 'EVIDENCE_FILE_INVALID', details: { problem: 'ALREADY_ATTACHED' } } } }
      })
    )
    await waitFor(() => expect(documentGet).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.files.map((file) => file.stage)).toEqual(['ready', 'error']))
    act(() => result.current.remove(result.current.files[1].key))
    expect(result.current.ids).toEqual(['good'])
    expect(result.current.ready).toBe(true)
    expect(documentCreate).toHaveBeenCalledTimes(2)
  })
  it.each([
    ['PROVISIONING_EVIDENCE', 'EVIDENCE_FILE_INVALID', 'problem'],
    ['PURCHASE_DOCUMENT', 'OUT_OF_PROCESS_CASE.DOCUMENT_INVALID', 'reason']
  ] as const)('recovers a not-ready %s without uploading again', async (purpose, errorCode, detailField) => {
    const base = await vi.mocked(documentCreate).getMockImplementation()!({
      fileName: 'proof.pdf',
      contentType: 'application/pdf',
      sizeBytes: 3,
      purpose
    })
    vi.mocked(documentComplete).mockResolvedValue({
      ...base,
      data: { document: { ...base.data!.document, purpose, status: 'PENDING_ATTACH' } }
    })
    vi.mocked(documentGet).mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } })
    const { result } = setup(purpose)
    act(() => result.current.select([new File(['pdf'], 'proof.pdf', { type: 'application/pdf' })]))
    await waitFor(() => expect(result.current.ready).toBe(true))
    vi.mocked(documentComplete).mockClear()
    act(() =>
      result.current.reject({
        isAxiosError: true,
        response: { data: { error: { code: errorCode, details: { [detailField]: 'NOT_READY_TO_ATTACH' } } } }
      })
    )
    expect(result.current.errorKey).toBe('problems.NOT_READY_TO_ATTACH')
    await waitFor(() => expect(documentComplete).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.ids).toEqual([base.data!.document.id])
    expect(documentCreate).toHaveBeenCalledTimes(1)
  })
  it('preserves proof while a status read is unavailable and retries the read before allowing another submission', async () => {
    const base = await vi.mocked(documentCreate).getMockImplementation()!({
      fileName: 'proof.pdf',
      contentType: 'application/pdf',
      sizeBytes: 3,
      purpose: 'PROVISIONING_EVIDENCE'
    })
    vi.mocked(documentGet)
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 503 } })
      .mockResolvedValueOnce({ ...base, data: { document: { ...base.data!.document, status: 'PENDING_ATTACH' } } })
    const { result } = setup()
    act(() => result.current.select([new File(['pdf'], 'proof.pdf', { type: 'application/pdf' })]))
    await waitFor(() => expect(result.current.ready).toBe(true))
    act(() =>
      result.current.reject({
        isAxiosError: true,
        response: { data: { error: { code: 'EVIDENCE_FILE_INVALID', details: { problem: 'ALREADY_ATTACHED' } } } }
      })
    )
    await waitFor(() => expect(result.current.pending).toBe(false))
    expect(result.current.files[0].stage).toBe('ready')
    expect(result.current.ready).toBe(false)
    act(() => result.current.clearValidation())
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(documentGet).toHaveBeenCalledTimes(2)
    expect(documentCreate).toHaveBeenCalledTimes(1)
  })
  it('does not allow unchanged evidence after NOT_APPLICABLE by clearing its error', async () => {
    const base = await vi.mocked(documentCreate).getMockImplementation()!({
      fileName: 'proof.pdf',
      contentType: 'application/pdf',
      sizeBytes: 3,
      purpose: 'PROVISIONING_EVIDENCE'
    })
    vi.mocked(documentGet).mockResolvedValueOnce({
      ...base,
      data: { document: { ...base.data!.document, status: 'PENDING_ATTACH' } }
    })
    const { result } = setup()
    act(() => result.current.select([new File(['pdf'], 'proof.pdf', { type: 'application/pdf' })]))
    await waitFor(() => expect(result.current.ready).toBe(true))
    act(() =>
      result.current.reject({
        isAxiosError: true,
        response: { data: { error: { code: 'EVIDENCE_FILE_INVALID', details: { problem: 'NOT_APPLICABLE' } } } }
      })
    )
    await waitFor(() => expect(documentGet).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.pending).toBe(false))
    act(() => result.current.clearValidation())
    expect(result.current.ready).toBe(false)
    expect(result.current.validation).toBe(true)
    expect(result.current.files[0].stage).toBe('ready')
  })
})
