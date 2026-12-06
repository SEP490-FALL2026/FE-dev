import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Download, LoaderCircle } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { PolicyDocumentGetFormat } from '~/shared/api/generated/model/policies/policyDocumentGetFormat'
import { policyDocumentGet } from '~/shared/api/generated/operations/policies/policy-document-get'
import { localizedErrorMessage } from '~/shared/api/localized-messages'
import { recordAdminRetryDelay, useAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import { policyErrorCode, readPolicyDocumentError } from '../policy-errors'

export function PolicyDownload({
  code,
  version,
  onUnavailable
}: {
  code: string
  version: number
  onUnavailable: (error: unknown) => void
}) {
  const { t: translate } = useTranslation('policy')
  const client = useQueryClient()
  const seconds = useAdminRetryDelay()
  const lock = useRef(false)
  const [unavailable, setUnavailable] = useState(false)
  const download = useMutation({
    retry: false,
    mutationFn: async (format: PolicyDocumentGetFormat) => {
      const pdf = format === PolicyDocumentGetFormat.pdf
      const html = format === PolicyDocumentGetFormat.html
      const content = await policyDocumentGet(code, { version, format }, { responseType: pdf ? 'blob' : 'text' })
      const blob = new Blob([content], { type: pdf ? 'application/pdf' : html ? 'text/html' : 'text/markdown' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${code}-v${version}.${pdf ? 'pdf' : html ? 'html' : 'md'}`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      // Give the browser a task to consume the URL before releasing it.
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    },
    onSuccess: () => toast.success(translate('download.saved'), { id: 'policy-download' }),
    onError: async (error: unknown) => {
      await readPolicyDocumentError(error)
      recordAdminRetryDelay(client, error)
      const code = policyErrorCode(error)
      const missing = ['POLICY.NOT_PUBLISHED', 'POLICY.NOT_FOUND', 'POLICY.VERSION_NOT_FOUND'].includes(code ?? '')
      if (missing) {
        setUnavailable(true)
        onUnavailable(error)
      }
      toast.error(localizedErrorMessage(error) ?? translate(missing ? 'download.unavailable' : 'download.failed'), {
        id: 'policy-download'
      })
    },
    onSettled: () => {
      lock.current = false
    }
  })

  if (unavailable) return null
  return (
    <div className='flex flex-wrap gap-2' aria-label={translate('download.label')}>
      {Object.values(PolicyDocumentGetFormat).map((format) => (
        <button
          key={format}
          type='button'
          className='inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50'
          disabled={download.isPending || seconds > 0}
          aria-busy={download.isPending && download.variables === format}
          onClick={() => {
            if (lock.current || seconds > 0) return
            lock.current = true
            download.mutate(format)
          }}
        >
          {download.isPending && download.variables === format ? (
            <LoaderCircle aria-hidden strokeWidth={1.5} className='size-4 animate-spin' />
          ) : (
            <Download aria-hidden strokeWidth={1.5} className='size-4' />
          )}
          {seconds > 0 ? translate('library.retryAfter', { seconds }) : translate(`download.${format}`)}
        </button>
      ))}
    </div>
  )
}
