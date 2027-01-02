import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAiInvocationContentGet } from '~/shared/api/generated/operations/ai-assist/ai-invocation-content-get'
import { adminButtonClass } from '../../shared/components/admin-form'
import { AdminQueryState } from '../../shared/components/admin-query-state'

export function AuditAiContent({ invocationId }: { invocationId: string }) {
  const { t } = useTranslation('admin')
  const [open, setOpen] = useState(false)
  return (
    <div className='mt-3 space-y-3 border-t border-border pt-3'>
      <button className={adminButtonClass} type='button' aria-expanded={open} onClick={() => setOpen(!open)}>
        {t(open ? 'oversight.audit.ai.hide' : 'oversight.audit.ai.open')}
      </button>
      {open && <InvocationFields invocationId={invocationId} />}
    </div>
  )
}

function InvocationFields({ invocationId }: { invocationId: string }) {
  const { t } = useTranslation('admin')
  const query = useAiInvocationContentGet(invocationId, {
    query: {
      gcTime: 0,
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false
    }
  })
  const data = query.data?.data
  return (
    <AdminQueryState query={query}>
      {data ? (
        <dl className='grid gap-3 text-sm'>
          <div>
            <dt className='text-muted-foreground'>{t('oversight.audit.ai.mode')}</dt>
            <dd>{t(`oversight.audit.ai.modes.${data.providerMode}`)}</dd>
          </div>
          {(['context', 'promptText', 'rawResponse', 'parsed', 'result'] as const).map((field) => (
            <div key={field} className='min-w-0'>
              <dt className='text-muted-foreground'>{t(`oversight.audit.ai.fields.${field}`)}</dt>
              <dd>
                {data[field] === null ? (
                  t('none')
                ) : (
                  <pre className='max-h-72 overflow-auto rounded-md bg-surface-subtle p-2 whitespace-pre-wrap break-words'>
                    {typeof data[field] === 'string' ? data[field] : JSON.stringify(data[field], null, 2)}
                  </pre>
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{t('none')}</p>
      )}
    </AdminQueryState>
  )
}
