import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, FileCheck2, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useProvisioningTaskEvidenceFileList } from '~/shared/api/generated/operations/provisioning-tasks/provisioning-task-evidence-file-list'
import { useProvisioningTaskEvidenceFileLink } from '~/shared/api/generated/operations/provisioning-tasks/provisioning-task-evidence-file-link'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { adminButtonClass } from '../../shared/components/admin-form'
import { useDashboardFormat } from '../../../dashboard-ui'

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ProvisioningEvidencePanel({ taskId }: { taskId: string }) {
  const { t: translate } = useTranslation('admin')
  const { formatDateTime } = useDashboardFormat()
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const listQuery = useProvisioningTaskEvidenceFileList(taskId)
  const linkMutation = useProvisioningTaskEvidenceFileLink()
  const files = listQuery.data?.data?.items ?? []

  async function handleDownload(fileId: string) {
    if (downloadingId) return
    const tab = window.open('about:blank', '_blank')
    if (!tab) {
      toast.error(translate('errors.unavailable'))
      return
    }
    tab.opener = null
    setDownloadingId(fileId)
    try {
      const response = await linkMutation.mutateAsync({ id: taskId, fileId })
      const downloadUrl = response.data?.url
      if (!downloadUrl) throw new Error('EVIDENCE_LINK_EMPTY')
      const link = new URL(downloadUrl)
      if (!['http:', 'https:'].includes(link.protocol)) throw new Error('EVIDENCE_LINK_INVALID')
      tab.location.replace(link.href)
    } catch {
      tab.close()
      toast.error(translate('errors.unavailable'))
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <section className='space-y-3 rounded-xl border border-border/80 bg-surface-subtle/50 p-4'>
      <div className='flex items-start gap-2.5'>
        <FileCheck2 aria-hidden strokeWidth={1.5} className='mt-0.5 size-4 shrink-0 text-primary' />
        <div>
          <h3 className='text-sm font-semibold text-foreground'>{translate('audit.evidenceTitle')}</h3>
          <p className='mt-0.5 text-xs text-muted-foreground'>{translate('audit.evidenceHint')}</p>
        </div>
      </div>
      <AdminQueryState query={listQuery}>
        {!files.length ? (
          <p className='text-xs text-muted-foreground'>{translate('audit.evidenceEmpty')}</p>
        ) : (
          <ul className='divide-y divide-border/50 rounded-lg border border-border/60 bg-surface'>
            {files.map((file) => (
              <li key={file.id} className='flex flex-wrap items-center justify-between gap-3 p-3 text-sm'>
                <div className='min-w-0 flex-1'>
                  <p className='truncate font-medium text-foreground' title={file.fileName}>
                    {file.fileName}
                  </p>
                  <p className='mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
                    <span className='rounded bg-primary-soft px-1.5 py-0.5 font-medium text-primary-ink'>
                      {file.stage === 'ACCESS_CUT'
                        ? translate('audit.stageAccessCut')
                        : translate('audit.stageCompletion')}
                    </span>
                    <span className='font-mono tabular-nums'>{formatFileSize(file.sizeBytes)}</span>
                    <span className='font-mono tabular-nums'>{formatDateTime(file.attachedAt)}</span>
                  </p>
                </div>
                <button
                  type='button'
                  className={adminButtonClass}
                  disabled={downloadingId !== null}
                  aria-busy={downloadingId === file.id}
                  onClick={() => void handleDownload(file.id)}
                >
                  {downloadingId === file.id ? (
                    <LoaderCircle
                      aria-hidden
                      className='size-4 animate-spin motion-reduce:animate-none'
                      strokeWidth={1.5}
                    />
                  ) : (
                    <Download aria-hidden className='size-4' strokeWidth={1.5} />
                  )}
                  {translate('audit.downloadEvidence')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </AdminQueryState>
    </section>
  )
}
