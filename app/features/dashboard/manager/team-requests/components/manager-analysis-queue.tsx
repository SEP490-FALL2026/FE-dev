import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '../../../dashboard-ui'
import { ManagerButton } from '../../shared/components/manager-api-ui'
import { REQUEST_TYPE } from '../enums/need-decision'
import type { NeedQueueResponseDtoDataItemsItem } from '~/shared/api/generated/model/need-decisions/needQueueResponseDtoDataItemsItem'
import { ManagerDecisionAnalysis } from './manager-decision-analysis'

export function ManagerAnalysisQueue({ requests }: { requests: NeedQueueResponseDtoDataItemsItem[] }) {
  const { t: translate } = useTranslation('manager')
  const [open, setOpen] = useState(false)
  return (
    <section className='space-y-4 border-b border-border/50 pb-4' aria-label={translate('analysis.queue')}>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h3 className='text-sm font-semibold'>{translate('analysis.queue')}</h3>
          <p className='mt-1 text-sm text-muted-foreground'>{translate('analysis.manualHint')}</p>
        </div>
        <ManagerButton aria-expanded={open} onClick={() => setOpen(true)}>
          {translate('analysis.showQueue')}
        </ManagerButton>
      </div>
      {open && (
        <Dialog
          title={translate('analysis.queue')}
          hint={translate('analysis.pageOnly')}
          onClose={() => setOpen(false)}
          size='lg'
        >
          {requests.length === 0 ? (
            <p className='text-sm text-muted-foreground'>{translate('analysis.noRequests')}</p>
          ) : (
            <ul className='divide-y divide-border/60'>
              {requests.map((request) => (
                <li key={request.stepId} className='space-y-3 py-4 first:pt-0'>
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <p className='font-semibold [overflow-wrap:anywhere]'>
                        {request.plan?.applicationName ?? request.softwareName ?? translate('analysis.requestFallback')}
                      </p>
                      <p className='mt-1 text-sm text-muted-foreground'>{request.requester.fullName}</p>
                    </div>
                  </div>
                  {request.type === REQUEST_TYPE.GROUP_GRANT ? (
                    <p className='text-sm text-muted-foreground'>{translate('analysis.groupHint')}</p>
                  ) : (
                    <ManagerDecisionAnalysis id={request.requestId} inQueue />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Dialog>
      )}
    </section>
  )
}
