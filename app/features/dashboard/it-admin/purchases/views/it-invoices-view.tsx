import { useLicenseLotList } from '~/shared/api/generated/operations/license-lots'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { usePurchaseInvoiceList } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-list'
import { usePurchaseInvoiceMissingPeriodList } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-missing-period-list'
import { useSubscriptionList } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import type {
  PurchaseInvoiceListState,
  PurchaseInvoiceSubmitBodyDtoLink
} from '~/shared/api/generated/model/purchase-invoices'
import { useItFormat as useDashboardFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { formatMoney } from '~/shared/lib/money'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { itButtonClass } from '../../shared/components/it-form'
import { InvoiceEntry } from '../components/invoice-entry'
import { InvoiceDetail } from '../components/invoice-detail'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { InvoicePageHeader } from '../components/invoice-page-header'
import { InvoiceDiscrepancies } from '../components/invoice-discrepancies'
import { InvoiceView } from '../enums/invoice-view'
import { InvoiceTasks } from '../components/invoice-tasks'

export function ItInvoicesView() {
  const [params] = useSearchParams()
  return <InvoicePage key={params.toString()} />
}

function InvoicePage() {
  const { t: translate, i18n } = useTranslation('itInvoices')
  const { formatDate } = useDashboardFormat()
  const [params, setParams] = useSearchParams()
  const view = Object.values(InvoiceView).find((value) => value === params.get('view')) ?? InvoiceView.HISTORY
  const page = Math.max(1, Number(params.get('page')) || 1)
  const state = (['SUBMITTED', 'CONFIRMED', 'RETURNED'] as const).find((value) => value === params.get('state'))
  const confirmOverdue = (['true', 'false'] as const).find((value) => value === params.get('confirmOverdue'))
  const [entry, setEntry] = useState<{ link: PurchaseInvoiceSubmitBodyDtoLink; month?: string } | undefined>(() =>
    params.get('licenseLotId')
      ? {
          link: { licenseLotId: params.get('licenseLotId') ?? undefined },
          month: params.get('servicePeriodMonth') ?? ''
        }
      : params.get('subscriptionId')
        ? {
            link: {
              subscriptionId: params.get('subscriptionId') ?? undefined,
              ...(params.get('seatPurchaseId')
                ? { seatPurchaseId: params.get('seatPurchaseId')! }
                : params.getAll('subscriptionLineIds').length
                  ? { subscriptionLineIds: params.getAll('subscriptionLineIds') }
                  : {})
            },
            month: params.get('servicePeriodMonth') ?? ''
          }
        : params.get('requestId')
          ? {
              link: {
                requestId: params.get('requestId')!,
                ...(params.get('provisioningTaskId') ? { provisioningTaskId: params.get('provisioningTaskId')! } : {})
              },
              month: params.get('servicePeriodMonth') ?? ''
            }
          : undefined
  )
  const invoiceId = params.get('invoiceId') ?? ''
  const invoices = usePurchaseInvoiceList(
    { page, pageSize: 20, state: confirmOverdue ? 'SUBMITTED' : state, confirmOverdue },
    { query: { enabled: !entry && !invoiceId && view === 'history' } }
  )
  const missing = usePurchaseInvoiceMissingPeriodList(
    { page, pageSize: 20 },
    { query: { enabled: !entry && !invoiceId && view === 'missing' } }
  )
  const subscriptions = useSubscriptionList(
    { page, pageSize: 20, status: 'ACTIVE', mine: 'true' },
    { query: { enabled: !entry && !invoiceId && view === 'new' } }
  )
  const me = useMeGet()
  const lots = useLicenseLotList(
    { page, pageSize: 20, planId: params.get('planId') ?? undefined },
    { query: { enabled: !entry && !invoiceId && view === 'new' } }
  )
  function update(values: Record<string, string>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      Object.entries(values).forEach(([key, value]) => {
        if (value) next.set(key, value)
        else next.delete(key)
      })
      return next
    })
  }
  if (entry && !invoiceId)
    return (
      <InvoiceEntry
        link={entry.link}
        month={entry.month}
        onBack={() => {
          setEntry(undefined)
          update({
            subscriptionId: '',
            seatPurchaseId: '',
            subscriptionLineIds: '',
            licenseLotId: '',
            requestId: '',
            provisioningTaskId: '',
            servicePeriodMonth: ''
          })
        }}
        onSubmitted={(id) => {
          setEntry(undefined)
          update({ invoiceId: id })
        }}
      />
    )
  if (invoiceId)
    return (
      <InvoiceDetail
        key={invoiceId}
        id={invoiceId}
        onBack={() => update({ invoiceId: '' })}
        onSubmitted={(id) => update({ invoiceId: id })}
        onOpenInvoice={(id) => update({ invoiceId: id })}
      />
    )
  const query = view === 'missing' ? missing : view === 'new' ? subscriptions : invoices
  return (
    <section className='space-y-5'>
      <InvoicePageHeader
        view={view}
        onChange={(value) =>
          update({
            view: value,
            page: '1',
            discrepancyId: '',
            discrepancyState: '',
            state: '',
            confirmOverdue: '',
            invoiceTaskId: '',
            taskState: '',
            taskSource: '',
            taskOverdue: ''
          })
        }
      />
      {view === InvoiceView.TASKS ? (
        <InvoiceTasks onSubmit={(hint) => setEntry({ link: hint.link, month: hint.servicePeriodMonth })} />
      ) : view === InvoiceView.DISCREPANCIES ? (
        <InvoiceDiscrepancies />
      ) : (
        <>
          {view === 'history' && (
            <div className='soft-panel flex flex-wrap items-end justify-between gap-3 p-3'>
              <div className='flex flex-wrap gap-2' role='group' aria-label={translate('all')}>
                {([undefined, 'SUBMITTED', 'CONFIRMED', 'RETURNED'] as const).map(
                  (value: PurchaseInvoiceListState | undefined) => (
                    <button
                      key={value ?? 'all'}
                      type='button'
                      className={itButtonClass}
                      aria-pressed={(confirmOverdue ? 'SUBMITTED' : state) === value}
                      onClick={() => update({ state: value ?? '', confirmOverdue: '', page: '1' })}
                    >
                      {value ? translate(`states.${value}`) : translate('all')}
                    </button>
                  )
                )}
              </div>
              <ItChoiceSelect
                label={translate('decision.filter')}
                value={confirmOverdue ?? ''}
                options={[
                  { value: '', label: translate('decision.filterAny') },
                  { value: 'true', label: translate('decision.filterOverdue') },
                  { value: 'false', label: translate('decision.filterOnTime') }
                ]}
                onChange={(value) =>
                  update({ confirmOverdue: value, ...(value ? { state: 'SUBMITTED' } : {}), page: '1' })
                }
              />
            </div>
          )}
          <ItQueryState query={query}>
            <div className='divide-y divide-border rounded-lg border border-border bg-surface'>
              {view === 'history' &&
                invoices.data?.data?.items.map((item) => (
                  <article key={item.id} className='flex flex-wrap items-center justify-between gap-3 p-4'>
                    <div>
                      <h2 className='font-medium'>{item.vendorInvoiceNumber}</h2>
                      <p className='text-sm text-muted-foreground'>
                        {item.servicePeriodMonth} ·{' '}
                        {translate(`states.${item.state}`, { defaultValue: translate('unavailable') })}
                      </p>
                      {item.confirmDueOn && (
                        <p className={`text-sm ${item.confirmOverdue ? 'text-warning-ink' : 'text-muted-foreground'}`}>
                          {translate(item.confirmOverdue ? 'decision.overdueOn' : 'decision.dueOn', {
                            date: formatDate(item.confirmDueOn)
                          })}
                        </p>
                      )}
                    </div>
                    <div className='flex items-center gap-4'>
                      <p className='text-right font-mono text-sm font-medium tabular-nums'>
                        {formatMoney(item.netAmount, i18n.language)}
                      </p>
                      <button type='button' className={itButtonClass} onClick={() => update({ invoiceId: item.id })}>
                        {translate('open')}
                      </button>
                    </div>
                  </article>
                ))}
              {view === 'missing' &&
                missing.data?.data?.items.map((item) => (
                  <article
                    key={`${item.requestId ?? item.subscriptionId}-${item.servicePeriodMonth}`}
                    className='flex flex-wrap items-center justify-between gap-3 p-4'
                  >
                    <div>
                      <h2 className='font-medium'>
                        {item.plan.applicationName} · {item.plan.planName}
                      </h2>
                      <p className='text-sm'>
                        {item.servicePeriodMonth} · {item.department?.name}
                      </p>
                      <p className='text-right font-mono text-xs tabular-nums'>
                        {translate('due')}: {formatDate(item.dueDate)}
                      </p>
                    </div>
                    <button
                      type='button'
                      className={itButtonClass}
                      onClick={() =>
                        setEntry({
                          link:
                            item.linkKind === 'REQUEST' && item.requestId
                              ? { requestId: item.requestId }
                              : { subscriptionId: item.subscriptionId ?? undefined },
                          month: item.servicePeriodMonth
                        })
                      }
                    >
                      {translate('submit')}
                    </button>
                  </article>
                ))}
              {view === 'new' &&
                subscriptions.data?.data?.items.map((item) => (
                  <article key={item.id} className='flex flex-wrap items-center justify-between gap-3 p-4'>
                    <h2 className='font-medium'>
                      {item.applicationName} · {item.planName}
                    </h2>
                    <button
                      type='button'
                      className={itButtonClass}
                      onClick={() => setEntry({ link: { subscriptionId: item.id } })}
                    >
                      {translate('submit')}
                    </button>
                  </article>
                ))}
              {view === 'new' && (
                <ItQueryState query={lots}>
                  {lots.data?.data?.items.map((lot) => (
                    <article key={lot.id} className='flex flex-wrap items-center justify-between gap-3 p-4'>
                      <h2 className='font-medium'>
                        {lot.plan.name} · {formatDate(lot.purchasedOn)}
                      </h2>
                      <button
                        type='button'
                        className={itButtonClass}
                        disabled={
                          !me.data?.data?.employee.id ||
                          (lot.purpose !== 'REQUEST' && me.data.data.employee.id !== lot.responsibleItAdminEmployeeId)
                        }
                        onClick={() => setEntry({ link: { licenseLotId: lot.id } })}
                      >
                        {translate('submit')}
                      </button>
                    </article>
                  ))}
                </ItQueryState>
              )}
              {!query.data?.data?.items.length && (view !== 'new' || !lots.data?.data?.items.length) && <ItEmpty />}
            </div>
          </ItQueryState>
          <ItPagination
            page={page}
            pageSize={20}
            total={Math.max(
              query.data?.data?.pagination.totalItems ?? 0,
              view === 'new' ? (lots.data?.data?.pagination.totalItems ?? 0) : 0
            )}
            onChange={(value) => update({ page: String(value) })}
          />
        </>
      )}
    </section>
  )
}
