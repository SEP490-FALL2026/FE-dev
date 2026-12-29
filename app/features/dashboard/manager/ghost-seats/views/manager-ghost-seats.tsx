import { useTranslation } from 'react-i18next'
import { ScanLine } from 'lucide-react'
import { useGhostSeatQueueList } from '~/shared/api/generated/operations/ghost-seats/ghost-seat-queue-list'
import { ManagerPageHeader } from '../../shared/components/manager-page-header'
import { ManagerPagination, ManagerQueryState, ManagerSection } from '../../shared/components/manager-api-ui'
import { useManagerPage } from '../../shared/hooks/use-manager-page'
import { ManagerGhostQueue } from '../components/manager-ghost-queue'
import { useSearchParams } from 'react-router'
import { ManagerButton } from '../../shared/components/manager-api-ui'
import { ManagerGhostExemptions } from '../components/manager-ghost-exemptions'

export function ManagerGhostSeats({ onOpen }: { onOpen: (id: string) => void }) {
  const { t: translate } = useTranslation('manager')
  const paging = useManagerPage()
  const [params, setParams] = useSearchParams()
  const exemptions = params.get('ghostView') === 'exemptions'
  const setExemptions = (show: boolean) => {
    if (show === exemptions) return
    const next = new URLSearchParams(params)
    if (show) next.set('ghostView', 'exemptions')
    else next.delete('ghostView')
    next.delete('page')
    setParams(next)
  }
  const query = useGhostSeatQueueList(
    { page: paging.page, pageSize: paging.pageSize },
    { query: { enabled: !exemptions, refetchOnMount: 'always', refetchOnWindowFocus: 'always' } }
  )
  const data = !query.isError ? query.data?.data : null
  return (
    <div className='space-y-5'>
      <ManagerPageHeader title={translate('ghost.title')} icon={ScanLine} />
      <div role='group' aria-label={translate('ghost.title')} className='flex flex-wrap gap-2'>
        <ManagerButton aria-pressed={!exemptions} onClick={() => setExemptions(false)}>
          {translate('ghost.queue')}
        </ManagerButton>
        <ManagerButton aria-pressed={exemptions} onClick={() => setExemptions(true)}>
          {translate('ghost.exemptions')}
        </ManagerButton>
      </div>
      {exemptions ? (
        <ManagerGhostExemptions onOpen={onOpen} />
      ) : (
        <ManagerSection title={translate('ghost.queue')}>
          <ManagerQueryState query={query} empty={!data?.items.length} />
          {data && <ManagerGhostQueue items={data.items} onOpen={onOpen} />}
          <ManagerPagination pagination={data?.pagination} onPage={paging.onPage} busy={query.isFetching} />
        </ManagerSection>
      )}
    </div>
  )
}
