import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  BudgetAdjustmentRequestListState,
  type AdjustmentRequestListResponseDtoDataItemsItem as Request
} from '~/shared/api/generated/model/budget-adjustment-requests'
import {
  budgetAdjustmentRequestList,
  getBudgetAdjustmentRequestListQueryKey,
  useBudgetAdjustmentRequestDecline,
  useBudgetAdjustmentRequestList
} from '~/shared/api/generated/operations/budget-adjustment-requests'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import {
  FinanceButton,
  FinanceDrawer,
  FinanceEmpty,
  FinanceField,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceSelect,
  FinanceStatus,
  financeInputClass
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatMoney } from '../../shared/finance-money'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { AdjustmentCreateDialog } from './adjustment-create-dialog'

export function AdjustmentRequests({ initialRequestId }: { initialRequestId?: string }) {
  const { t: translate, i18n } = useTranslation('financeReview')
  const [page, setPage] = useState(1)
  const [state, setState] = useState<BudgetAdjustmentRequestListState | ''>(BudgetAdjustmentRequestListState.SUBMITTED)
  const [selectedId, setSelectedId] = useState<string | null>(initialRequestId ?? null)
  const [action, setAction] = useState<{ kind: 'transfer' | 'decline'; request: Request } | null>(null)
  const query = useBudgetAdjustmentRequestList({ page, pageSize: 20, ...(state ? { state } : {}) })
  const result = query.data?.data
  const selectedOnPage = result?.items.find((item) => item.id === selectedId)
  const isLinkedRequest = !!initialRequestId && selectedId === initialRequestId
  const linkedRequest = useQuery({
    queryKey: [...getBudgetAdjustmentRequestListQueryKey(), 'linked-request', initialRequestId],
    enabled: isLinkedRequest && !selectedOnPage,
    retry: false,
    queryFn: async ({ signal }) => {
      let totalPages = 1
      for (let page = 1; page <= totalPages; page++) {
        const { data } = await budgetAdjustmentRequestList({ page, pageSize: 100 }, undefined, signal)
        const request = data?.items.find((item) => item.id === initialRequestId)
        if (request) return request
        totalPages = data?.pagination.totalPages ?? 0
      }
      return null
    }
  })
  const selected = selectedOnPage ?? (isLinkedRequest ? linkedRequest.data : undefined)
  const money = (request: Request) => formatMoney(request.amount, i18n.language)

  return (
    <FinanceSection title={translate('adjustments.requests.title')}>
      <div className='sm:w-56'>
        <FinanceField label={translate('state')}>
          <FinanceSelect
            value={state}
            placeholder={translate('ui.statePlaceholder')}
            onChange={(event) => {
              setState(
                Object.values(BudgetAdjustmentRequestListState).find((value) => value === event.target.value) ?? ''
              )
              setPage(1)
            }}
          >
            <option value=''>{translate('allStates')}</option>
            {Object.values(BudgetAdjustmentRequestListState).map((value) => (
              <option key={value} value={value}>
                {translate(`adjustments.requests.states.${value}`)}
              </option>
            ))}
          </FinanceSelect>
        </FinanceField>
      </div>
      <FinanceQueryState query={query}>
        {result?.items.length === 0 ? (
          <FinanceEmpty message={translate('adjustments.requests.empty')} />
        ) : (
          <FinanceTable
            items={result?.items ?? []}
            rowKey={(item) => item.id}
            onOpen={(item) => setSelectedId(item.id)}
            columns={[
              {
                key: 'center',
                label: translate('costCenter'),
                render: (item) => `${item.costCenter.code} · ${item.costCenter.name}`
              },
              {
                key: 'direction',
                label: translate('adjustments.kind'),
                render: (item) => translate(`adjustments.requests.directions.${item.direction}`)
              },
              { key: 'year', label: translate('year'), numeric: true, render: (item) => item.year },
              { key: 'amount', label: translate('amount'), numeric: true, render: money },
              {
                key: 'requestedBy',
                label: translate('adjustments.requests.requestedBy'),
                render: (item) => item.requestedBy?.fullName ?? '—'
              },
              {
                key: 'state',
                label: translate('state'),
                render: (item) => (
                  <FinanceStatus value={item.state} label={translate(`adjustments.requests.states.${item.state}`)} />
                )
              }
            ]}
          />
        )}
        <FinancePagination pagination={result?.pagination} onPageChange={setPage} />
      </FinanceQueryState>
      {isLinkedRequest && !selected && !action && (
        <FinanceDrawer title={translate('adjustments.requests.title')} onClose={() => setSelectedId(null)}>
          <FinanceQueryState query={linkedRequest}>
            <FinanceEmpty message={translate('adjustments.requests.empty')} />
          </FinanceQueryState>
        </FinanceDrawer>
      )}
      {selected && !action && (
        <FinanceDrawer title={selected.costCenter.name} onClose={() => setSelectedId(null)}>
          <div className='space-y-1 text-sm'>
            <p>
              {translate(`adjustments.requests.directions.${selected.direction}`)} · {selected.year} · {money(selected)}
            </p>
            {selected.counterpartCostCenter && (
              <p>
                {translate('adjustments.to')}: {selected.counterpartCostCenter.name}
              </p>
            )}
            <p>
              {selected.requestedBy?.fullName} · {new Date(selected.requestedAt).toLocaleString(i18n.language)}
            </p>
          </div>
          <FinanceSection title={translate('reason')}>
            <p className='text-sm whitespace-pre-wrap break-words'>{selected.reason}</p>
          </FinanceSection>
          {selected.declineReason && (
            <FinanceSection title={translate('adjustments.requests.declineReason')}>
              <p className='text-sm whitespace-pre-wrap break-words'>{selected.declineReason}</p>
            </FinanceSection>
          )}
          {selected.state === 'SUBMITTED' && (
            <div className='flex flex-wrap gap-2'>
              <FinanceButton variant='primary' onClick={() => setAction({ kind: 'transfer', request: selected })}>
                {translate('adjustments.create')}
              </FinanceButton>
              <FinanceButton onClick={() => setAction({ kind: 'decline', request: selected })}>
                {translate('adjustments.requests.decline')}
              </FinanceButton>
            </div>
          )}
        </FinanceDrawer>
      )}
      {action?.kind === 'transfer' && (
        <AdjustmentCreateDialog
          initialYear={action.request.year}
          request={action.request}
          onClose={() => setAction(null)}
        />
      )}
      {action?.kind === 'decline' && <DeclineRequest request={action.request} onClose={() => setAction(null)} />}
    </FinanceSection>
  )
}

function DeclineRequest({ request, onClose }: { request: Request; onClose: () => void }) {
  const { t: translate } = useTranslation('financeReview')
  const [reason, setReason] = useState('')
  const feedback = useFinanceFeedback([getBudgetAdjustmentRequestListQueryKey()], onClose)
  const decline = useBudgetAdjustmentRequestDecline({ mutation: { ...feedback, retry: false } })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (reason.trim() && !decline.isPending) decline.mutate({ id: request.id, data: { reason: reason.trim() } })
  }

  return (
    <AdminFormDialog
      title={translate('adjustments.requests.decline')}
      submitLabel={translate('adjustments.requests.confirmDecline')}
      pending={decline.isPending}
      submitDisabled={!reason.trim()}
      onClose={onClose}
      onSubmit={submit}
    >
      <p className='text-sm'>{request.costCenter.name}</p>
      <FinanceField label={translate('adjustments.requests.declineReason')} required>
        <textarea
          rows={3}
          maxLength={1000}
          required
          value={reason}
          className={financeInputClass}
          onChange={(event) => setReason(event.target.value)}
        />
      </FinanceField>
    </AdminFormDialog>
  )
}
