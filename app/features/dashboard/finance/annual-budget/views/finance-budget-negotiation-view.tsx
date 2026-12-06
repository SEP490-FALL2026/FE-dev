import { useState } from 'react'
import { parseYearFilter } from '../../shared/finance-validation'
import { useTranslation } from 'react-i18next'
import { useBudgetVersionList } from '~/shared/api/generated/operations/budget-versions/budget-version-list'
import type { BudgetVersionListState } from '~/shared/api/generated/model/budget-versions/budgetVersionListState'
import type { VersionPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/budget-versions'
import {
  FinanceButton,
  FinancePage,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceStatus
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { useFinanceList } from '../../shared/hooks/use-finance-list'
import { formatMoney } from '../../shared/finance-money'
import { formatDay } from '../../shared/finance-date'
import type { BudgetViewProps } from '../budget-view-props'
import { BudgetListFilters } from '../components/budget-list-filters'
import { BudgetVersionDetail } from '../components/budget-version-detail'
import {
  BudgetVersionIssueDialog,
  budgetIssueLimit,
  type BudgetIssueVersion
} from '../components/budget-version-issue-dialog'
import { versionState, versionStates } from '../enums/version-state'

export function FinanceBudgetNegotiationView(props: BudgetViewProps) {
  if (props.itemId) return <BudgetVersionDetail key={props.itemId} {...props} itemId={props.itemId} />
  return <VersionList {...props} />
}

function VersionList({ onSelectTab }: BudgetViewProps) {
  const { t: translate, i18n } = useTranslation('financeBudget')
  const { page, pageSize, setPage, year, setYear } = useFinanceList()
  const [state, setState] = useState<BudgetVersionListState>()
  const [selected, setSelected] = useState<BudgetIssueVersion[]>([])
  const [issuing, setIssuing] = useState(false)
  const showIssueQueue = state === versionState.APPROVED_AWAITING_ISSUE
  const query = useBudgetVersionList({
    page,
    pageSize,
    ...(parseYearFilter(year) ? { year: parseYearFilter(year) } : {}),
    ...(state ? { state } : {})
  })
  const result = query.data?.data
  const changeState = (value?: BudgetVersionListState) => {
    setState(value)
    setSelected([])
    setPage(1)
  }
  const finishIssue = () => {
    setIssuing(false)
    setSelected([])
    setPage(1)
  }
  return (
    <FinancePage
      title={translate('versions')}
      description={translate('screen.versionsDescription')}
      actions={
        <>
          {showIssueQueue ? (
            <FinanceButton
              variant='primary'
              disabled={!selected.length || query.isFetching || query.isError}
              onClick={() => setIssuing(true)}
            >
              {translate('issue.open', { count: selected.length })}
            </FinanceButton>
          ) : (
            <FinanceButton
              variant='primary'
              onClick={() => {
                setYear('')
                changeState(versionState.APPROVED_AWAITING_ISSUE)
              }}
            >
              {translate('issue.confirm')}
            </FinanceButton>
          )}
          <FinanceButton onClick={() => onSelectTab?.('annual-proposals')}>
            {translate('actions.openProposals')}
          </FinanceButton>
        </>
      }
    >
      <BudgetListFilters
        year={year}
        onYearChange={(value) => {
          setYear(value)
          setSelected([])
        }}
        states={versionStates}
        state={state}
        onStateChange={changeState}
      />
      <FinanceSection
        title={translate(showIssueQueue ? 'issue.queue' : 'screen.versionList')}
        actions={
          showIssueQueue && selected.length > 0 ? (
            <FinanceButton variant='ghost' onClick={() => setSelected([])}>
              {translate('issue.clear')}
            </FinanceButton>
          ) : undefined
        }
      >
        <FinanceQueryState query={query}>
          <FinanceTable
            items={result?.items ?? []}
            rowKey={(version) => version.id}
            onOpen={(version) => onSelectTab?.('budget-negotiation', { id: version.id })}
            columns={[
              ...(showIssueQueue
                ? [
                    {
                      key: 'select',
                      label: translate('issue.selectColumn'),
                      render: (version: VersionPageResponseDtoDataItemsItem) => {
                        const checked = selected.some((item) => item.id === version.id)
                        return (
                          <input
                            type='checkbox'
                            className='size-4 accent-primary'
                            aria-label={translate('issue.selectVersion', {
                              name: version.costCenter.name,
                              number: version.number
                            })}
                            checked={checked}
                            disabled={
                              version.state !== versionState.APPROVED_AWAITING_ISSUE ||
                              (!checked && selected.length >= budgetIssueLimit)
                            }
                            onChange={() =>
                              setSelected((current) =>
                                current.some((item) => item.id === version.id)
                                  ? current.filter((item) => item.id !== version.id)
                                  : current.length < budgetIssueLimit
                                    ? [...current, version]
                                    : current
                              )
                            }
                          />
                        )
                      }
                    }
                  ]
                : []),
              {
                key: 'costCenter',
                label: translate('fields.costCenter'),
                render: (version) => version.costCenter.name
              },
              {
                key: 'year',
                label: translate('fields.year'),
                numeric: true,
                align: 'center',
                render: (version) => version.year
              },
              {
                key: 'number',
                label: translate('fields.number'),
                numeric: true,
                align: 'center',
                render: (version) => version.number
              },
              {
                key: 'state',
                label: translate('fields.state'),
                render: (version) => <FinanceStatus value={version.state} />
              },
              {
                key: 'total',
                label: translate('fields.total'),
                numeric: true,
                render: (version) => formatMoney(version.total, i18n.language)
              },
              {
                key: 'sentAt',
                label: translate('detail.sentColumn'),
                numeric: true,
                render: (version) => formatDay(version.sentAt, i18n.language)
              }
            ]}
          />
          <FinancePagination pagination={result?.pagination} onPageChange={setPage} />
        </FinanceQueryState>
      </FinanceSection>
      {issuing && (
        <BudgetVersionIssueDialog
          versions={selected}
          onClose={() => setIssuing(false)}
          onIssued={finishIssue}
          onStale={finishIssue}
        />
      )}
    </FinancePage>
  )
}
