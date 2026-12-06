import { ItEvidenceFiles } from '../../shared/components/it-evidence-files'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSaasIssueGet, getSaasIssueGetQueryKey } from '~/shared/api/generated/operations/saas-issues/saas-issue-get'
import { getSaasIssueEntryListQueryKey } from '~/shared/api/generated/operations/saas-issues/saas-issue-entry-list'
import { getSaasIssueListQueryKey } from '~/shared/api/generated/operations/saas-issues/saas-issue-list'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { ISSUE_STATE, knownIssueState, nextIssueStates } from '../enums/issue-state'
import { IssueTransitionDialog } from './issue-transition-dialog'
import { useItWorkAccess } from '../../shared/hooks/use-it-work-access'

export function IssueDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { t: translate } = useTranslation('itIssues')
  const [dialog, setDialog] = useState<'transition' | 'duplicate' | null>(null)
  const query = useSaasIssueGet(id)
  const issue = query.data?.data
  const access = useItWorkAccess(issue?.department?.id)
  const canManage = access.canAct && !query.isFetching && !query.isError
  const queryKeys = [getSaasIssueGetQueryKey(id), getSaasIssueEntryListQueryKey(id), getSaasIssueListQueryKey()]
  const terminal =
    !issue ||
    !knownIssueState(issue.state) ||
    issue.state === ISSUE_STATE.CLOSED ||
    issue.state === ISSUE_STATE.DUPLICATE
  return (
    <div className='space-y-5'>
      <button type='button' className={itButtonClass} onClick={onClose}>
        {translate('close')}
      </button>
      <ItQueryState query={query}>
        {issue ? (
          <>
            <header>
              <h1 className='text-2xl font-semibold'>{issue.code}</h1>
              <p className='mt-1 text-sm text-muted-foreground'>
                {translate(`states.${knownIssueState(issue.state) ? issue.state : 'UNKNOWN'}`)}
              </p>
            </header>
            <section className='space-y-3 rounded-lg border border-border bg-surface p-5'>
              <p className='truncate font-medium' title={issue.reporter.fullName}>
                {issue.reporter.fullName}
              </p>
              <p className='truncate text-sm' title={issue.plan.applicationName}>
                {issue.plan.applicationName} / {issue.plan.planName}
              </p>
              <h2 className='text-sm font-semibold'>{translate('description')}</h2>
              <p className='text-sm whitespace-pre-wrap'>{issue.description}</p>
              {issue.resolution && <p className='text-sm whitespace-pre-wrap'>{issue.resolution}</p>}
              <div className='flex flex-wrap gap-3'>
                {nextIssueStates(issue.state).length > 0 && (
                  <button
                    className={itButtonClass}
                    type='button'
                    disabled={!canManage}
                    onClick={() => setDialog('transition')}
                  >
                    {translate('transition')}
                  </button>
                )}
                {!terminal && issue.state !== ISSUE_STATE.RESOLVED && (
                  <button
                    className={itButtonClass}
                    type='button'
                    disabled={!canManage}
                    onClick={() => setDialog('duplicate')}
                  >
                    {translate('duplicate')}
                  </button>
                )}
              </div>
            </section>
            <ItEvidenceFiles ownerKind='SAAS_ISSUE' ownerId={id} />
            {dialog && (
              <IssueTransitionDialog
                key={dialog}
                issue={issue}
                canAct={canManage}
                mode={dialog}
                queryKeys={queryKeys}
                onClose={() => setDialog(null)}
              />
            )}
          </>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
    </div>
  )
}
