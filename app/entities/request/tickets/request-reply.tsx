import { useTranslation } from 'react-i18next'
import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'

export function RequestReply({ reply }: { reply?: AccessRequestResponseDtoDataRequest['latestReply'] }) {
  const { t } = useTranslation('requestFlow')
  const { formatDateTime } = useWorkspaceFormat()
  if (!reply) return null
  return (
    <section className='space-y-2 border-t border-border/60 pt-4' aria-label={t('ticket.latestReply')}>
      <h3 className='text-sm font-semibold'>{t('ticket.latestReply')}</h3>
      <p className='whitespace-pre-wrap break-words text-sm leading-relaxed'>{reply.note}</p>
      <p className='text-xs text-muted-foreground'>
        {reply.author.name} · <time dateTime={reply.createdAt}>{formatDateTime(reply.createdAt)}</time>
      </p>
    </section>
  )
}
