import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Download, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import { usePolicyGet } from '~/shared/api/generated/operations/policies/policy-get'
import { policyDocumentGet } from '~/shared/api/generated/operations/policies/policy-document-get'
import { usePolicyVersionList } from '~/shared/api/generated/operations/policies/policy-version-list'
import { localizedErrorMessage } from '~/shared/api/localized-messages'
import { adminButtonClass } from '../../shared/components/admin-form'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { useDashboardFormat } from '../../../dashboard-ui'
import { usePolicyPresentation } from '../hooks/use-policy-presentation'

export function PolicyDetailDialog({ code, onClose }: { code: string; onClose: () => void }) {
  const { t } = useTranslation('admin')
  const { formatDate } = useDashboardFormat()
  const { policyName, stepName, roleName } = usePolicyPresentation()
  const [params, setParams] = useSearchParams()
  const [downloadingFormat, setDownloadingFormat] = useState<'markdown' | 'html' | null>(null)
  const selectedVersion = Number(params.get('policyVersion')) || undefined
  const historyPage = Math.max(1, Number(params.get('policyHistoryPage')) || 1)
  const query = usePolicyGet(code, selectedVersion ? { version: selectedVersion } : undefined)
  const versionsQuery = usePolicyVersionList(code, { page: historyPage, pageSize: 20 })
  const policy = query.data?.data
  const update = (key: string, value: number) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.set(key, String(value))
      return next
    })

  async function handleDownload(format: 'markdown' | 'html') {
    if (!policy || downloadingFormat) return
    setDownloadingFormat(format)
    try {
      const content = await policyDocumentGet(
        code,
        { format, version: selectedVersion ?? policy.versionNumber },
        { responseType: 'text' }
      )
      const mimeType = format === 'html' ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8'
      const extension = format === 'html' ? 'html' : 'md'
      const blob = new Blob([content], { type: mimeType })
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = `${code}-v${selectedVersion ?? policy.versionNumber}.${extension}`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 0)
    } catch (error) {
      toast.error(localizedErrorMessage(error) ?? t('policies.downloadError'))
    } finally {
      setDownloadingFormat(null)
    }
  }

  return (
    <section className='mx-auto max-w-5xl space-y-6'>
      <button type='button' className={adminButtonClass} onClick={onClose}>
        {t('policies.back')}
      </button>
      <header className='page-banner flex flex-wrap items-center justify-between gap-4'>
        <h1 className='text-2xl leading-tight font-semibold tracking-tight [text-wrap:balance]'>
          {policyName(code, policy?.title)}
        </h1>
        {policy && (
          <div className='flex flex-wrap gap-2'>
            <button
              type='button'
              className={adminButtonClass}
              disabled={downloadingFormat !== null}
              onClick={() => void handleDownload('markdown')}
            >
              {downloadingFormat === 'markdown' ? (
                <LoaderCircle
                  aria-hidden
                  className='size-4 animate-spin motion-reduce:animate-none'
                  strokeWidth={1.5}
                />
              ) : (
                <Download aria-hidden className='size-4' strokeWidth={1.5} />
              )}
              {downloadingFormat === 'markdown' ? t('policies.downloading') : t('policies.downloadMarkdown')}
            </button>
            <button
              type='button'
              className={adminButtonClass}
              disabled={downloadingFormat !== null}
              onClick={() => void handleDownload('html')}
            >
              {downloadingFormat === 'html' ? (
                <LoaderCircle
                  aria-hidden
                  className='size-4 animate-spin motion-reduce:animate-none'
                  strokeWidth={1.5}
                />
              ) : (
                <Download aria-hidden className='size-4' strokeWidth={1.5} />
              )}
              {downloadingFormat === 'html' ? t('policies.downloading') : t('policies.downloadHtml')}
            </button>
          </div>
        )}
      </header>
      <section className='space-y-3 rounded-xl border border-border/80 bg-surface p-5 shadow-[0_1px_2px_rgb(0_0_0/4%),0_12px_28px_-24px_rgb(35_39_65/40%)]'>
        <h2 className='section-accent font-semibold'>{t('policies.versionHistory')}</h2>
        <p className='text-sm text-muted-foreground'>{t('policies.versionHelp')}</p>
        <AdminQueryState query={versionsQuery}>
          <div className='flex flex-wrap gap-2'>
            {versionsQuery.data?.data?.items.map((version) => (
              <button
                key={version.versionNumber}
                type='button'
                className={adminButtonClass}
                aria-pressed={(selectedVersion ?? policy?.versionNumber) === version.versionNumber}
                onClick={() => update('policyVersion', version.versionNumber)}
              >
                {t('policies.versionNumber', { version: version.versionNumber })}
              </button>
            ))}
          </div>
          {!versionsQuery.data?.data?.items.length && (
            <p className='text-sm text-muted-foreground'>{t('policies.noVersions')}</p>
          )}
          <AdminPagination
            pagination={versionsQuery.data?.data?.pagination}
            onPageChange={(page) => update('policyHistoryPage', page)}
          />
        </AdminQueryState>
      </section>
      <AdminQueryState query={query}>
        {policy && (
          <article className='space-y-6 rounded-xl border border-border/80 bg-surface p-5 shadow-[0_1px_2px_rgb(0_0_0/4%),0_12px_28px_-24px_rgb(35_39_65/40%)]'>
            <section>
              <h2 className='section-accent font-semibold'>{t('policies.titleLabel')}</h2>
              <p className='mt-2 text-sm'>{policy.title}</p>
            </section>
            <dl className='grid gap-3 text-sm sm:grid-cols-3'>
              <div>
                <dt className='text-muted-foreground'>{t('policies.version')}</dt>
                <dd>{t('policies.versionNumber', { version: policy.versionNumber })}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>{t('policies.publishedAt')}</dt>
                <dd>{formatDate(policy.publishedAt)}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>{t('policies.applicableRoles')}</dt>
                <dd>{policy.applicableRoles.map(roleName).join(', ') || t('none')}</dd>
              </div>
            </dl>
            <section>
              <h2 className='section-accent font-semibold'>{t('policies.changeNote')}</h2>
              <p className='mt-2 whitespace-pre-wrap text-sm'>{policy.changeNote}</p>
            </section>
            <section className='space-y-4'>
              <h2 className='section-accent font-semibold'>{t('policies.sections')}</h2>
              {policy.content.sections.map((section, index) => (
                <section key={index} className='space-y-2'>
                  <h3 className='font-medium'>{section.heading}</h3>
                  <p className='whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground'>{section.body}</p>
                </section>
              ))}
            </section>
            {!!policy.content.steps.length && (
              <section className='space-y-4'>
                <h2 className='section-accent font-semibold'>{t('policies.steps')}</h2>
                {policy.content.steps.map((step) => (
                  <section key={step.code} className='space-y-3 rounded-md bg-surface-subtle p-4'>
                    <h3 className='font-medium'>{stepName(step.code)}</h3>
                    <p className='text-sm text-muted-foreground'>{step.title}</p>
                    <ul className='space-y-3'>
                      {step.checklist.map((item) => (
                        <li key={item.code} className='space-y-1 text-sm'>
                          <p>{item.text}</p>
                          <p className='text-xs text-muted-foreground'>
                            {t(item.check === 'SYSTEM' ? 'policies.systemCheck' : 'policies.personCheck')}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </section>
            )}
          </article>
        )}
      </AdminQueryState>
    </section>
  )
}
