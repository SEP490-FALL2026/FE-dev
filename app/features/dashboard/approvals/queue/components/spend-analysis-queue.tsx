import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { collectTicketRows } from '~/entities/request/tickets/group-ticket-rows'
import { Dialog } from '../../../dashboard-ui'
import { ApprovalsButton } from '../../shared/components/approvals-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { usePendingSpendItems } from '../hooks/use-pending-spend-items'
import { SpendDecisionAnalysis } from './spend-decision-analysis'

export function SpendAnalysisQueue() {
  const { t: translate } = useTranslation('approvalsSpend')
  const [open, setOpen] = useState(false)
  const queue = usePendingSpendItems(open)
  const groups = collectTicketRows(queue.data ?? [])
  return (
    <section className='flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4'>
      <div>
        <h3 className='text-sm font-semibold'>{translate('decisionAnalysis.queue')}</h3>
        <p className='mt-1 text-sm text-muted-foreground'>{translate('decisionAnalysis.queueHint')}</p>
      </div>
      <ApprovalsButton aria-haspopup='dialog' aria-expanded={open} onClick={() => setOpen(true)}>
        {translate('decisionAnalysis.openQueue')}
      </ApprovalsButton>
      {open && (
        <Dialog
          title={translate('decisionAnalysis.queue')}
          hint={translate('decisionAnalysis.queueHint')}
          onClose={() => setOpen(false)}
          size='lg'
        >
          <ApprovalsQueryState query={queue}>
            {groups.length ? (
              <ul className='divide-y divide-border/60'>
                {groups.map((group) => {
                  const first = group[0]
                  const names = Object.fromEntries(
                    group.map((item) => [
                      item.requestId,
                      item.plan?.applicationName ?? item.softwareName ?? translate('software')
                    ])
                  )
                  const isGroup = !first.ticketRef && first.beneficiary === null
                  return (
                    <li key={first.ticketRef?.id ?? first.stepId} className='space-y-3 py-4 first:pt-0'>
                      <p className='font-semibold [overflow-wrap:anywhere]'>
                        {group.map((item) => names[item.requestId]).join(', ')}
                      </p>
                      <p className='text-sm text-muted-foreground'>{first.requester.fullName}</p>
                      {isGroup ? (
                        <p className='text-sm text-muted-foreground'>{translate('decisionAnalysis.groupHint')}</p>
                      ) : (
                        <SpendDecisionAnalysis
                          id={first.ticketRef?.id ?? first.requestId}
                          ticket={!!first.ticketRef}
                          names={names}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className='text-sm text-muted-foreground'>{translate('decisionAnalysis.noRequests')}</p>
            )}
          </ApprovalsQueryState>
        </Dialog>
      )}
    </section>
  )
}
