import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  PurchaseInvoiceListConfirmOverdue,
  PurchaseInvoiceListLabel,
  PurchaseInvoiceListState
} from '~/shared/api/generated/model/purchase-invoices'
import {
  usePurchaseInvoiceList,
  usePurchaseInvoiceMissingPeriodList
} from '~/shared/api/generated/operations/purchase-invoices'
import { Info } from 'lucide-react'
import {
  FinanceEmpty,
  FinanceField,
  FinancePage,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceSelect,
  FinanceStatus,
  FinanceToolbar,
  financeInputClass
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatMoney } from '../../shared/finance-money'
import { useFinanceList } from '../../shared/hooks/use-finance-list'
import type { FinanceTabKey } from '../../enums'
import { InvoiceModeTabs, type InvoiceMode } from '../components/invoice-mode-tabs'
import { InvoiceTaskDetail, InvoiceTaskListPanel } from '../components/invoice-tasks'
import { PurchaseInvoiceDetail } from '../components/purchase-invoice-detail'
import { formatInvoiceDate, invoiceLabelText } from '../invoice-label'

interface Props {
  itemId?: string
  onSelectTab?: (tab: FinanceTabKey, extraParams?: Record<string, string>) => void
}

export function FinancePurchaseInvoicesView({ itemId, onSelectTab }: Props) {
  const { t: translate } = useTranslation('financePurchases')
  const [mode, setMode] = useState<InvoiceMode>('queue')
  const taskListRoute = itemId === 'tasks'
  const taskId = itemId?.startsWith('task:') ? itemId.slice(5) : undefined
  const showTabs = !itemId || taskListRoute
  const activeMode = taskListRoute ? 'tasks' : mode
  // Counts on the switch: the signing queue and the periods still missing an invoice (same list operations, one row).
  const awaiting = usePurchaseInvoiceList(
    { page: 1, pageSize: 1, state: PurchaseInvoiceListState.SUBMITTED },
    { query: { enabled: showTabs } }
  )
  const missing = usePurchaseInvoiceMissingPeriodList({ page: 1, pageSize: 1 }, { query: { enabled: showTabs } })
  if (taskId) {
    return <InvoiceTaskDetail id={taskId} onBack={() => onSelectTab?.('purchase-invoices', { id: 'tasks' })} />
  }
  if (itemId && !taskListRoute)
    return (
      <PurchaseInvoiceDetail
        id={itemId}
        onBack={() => onSelectTab?.('purchase-invoices')}
        onOpenInvoice={(invoiceId) => onSelectTab?.('purchase-invoices', { id: invoiceId })}
        onOpenRequest={(requestId) => onSelectTab?.('request-monitor', { id: requestId })}
        onOpenSubscription={(subscriptionId) =>
          onSelectTab?.('saas-cost', { id: `subscription:${subscriptionId}`, sourceInvoiceId: itemId })
        }
      />
    )
  return (
    <FinancePage title={translate('invoice.title')} description={translate('invoice.description')}>
      <InvoiceModeTabs
        mode={activeMode}
        onChange={(next) => {
          setMode(next)
          if (taskListRoute && next !== 'tasks') onSelectTab?.('purchase-invoices')
        }}
        counts={{
          queue: !awaiting.isError ? awaiting.data?.data?.pagination.totalItems : undefined,
          missing: !missing.isError ? missing.data?.data?.pagination.totalItems : undefined
        }}
      />
      {activeMode === 'queue' && <InvoiceQueue onSelectTab={onSelectTab} />}
      {activeMode === 'missing' && <MissingPeriods />}
      {activeMode === 'tasks' && (
        <InvoiceTaskListPanel
          onOpenTask={onSelectTab ? (id) => onSelectTab('purchase-invoices', { id: `task:${id}` }) : undefined}
        />
      )}
    </FinancePage>
  )
}

function InvoiceQueue({ onSelectTab }: Pick<Props, 'onSelectTab'>) {
  const { t: translate, i18n } = useTranslation('financePurchases')
  const { page, pageSize, setPage } = useFinanceList()
  const [month, setMonth] = useState('')
  const [state, setState] = useState<PurchaseInvoiceListState | ''>(PurchaseInvoiceListState.SUBMITTED)
  const [label, setLabel] = useState<PurchaseInvoiceListLabel | ''>('')
  const [overdue, setOverdue] = useState<PurchaseInvoiceListConfirmOverdue | ''>('')
  const query = usePurchaseInvoiceList({
    page,
    pageSize,
    ...(state ? { state } : {}),
    ...(state === PurchaseInvoiceListState.SUBMITTED && overdue ? { confirmOverdue: overdue } : {}),
    ...(label ? { label } : {}),
    ...(month ? { servicePeriodMonth: month } : {})
  })
  const result = query.data?.data
  return (
    <>
      <FinanceToolbar>
        <div className='sm:w-56'>
          <FinanceField label={translate('invoice.state')}>
            <FinanceSelect
              placeholder={translate('ui.statePlaceholder')}
              value={state}
              onChange={(event) => {
                setState(Object.values(PurchaseInvoiceListState).find((value) => value === event.target.value) ?? '')
                setOverdue('')
                setPage(1)
              }}
            >
              <option value=''>{translate('all')}</option>
              {Object.values(PurchaseInvoiceListState).map((value) => (
                <option key={value} value={value}>
                  {translate(`invoice.states.${value}`)}
                </option>
              ))}
            </FinanceSelect>
          </FinanceField>
        </div>
        <div className='sm:w-56'>
          <FinanceField label={translate('invoice.label')}>
            <FinanceSelect
              placeholder={translate('ui.labelPlaceholder')}
              value={label}
              onChange={(event) => {
                setLabel(Object.values(PurchaseInvoiceListLabel).find((value) => value === event.target.value) ?? '')
                setPage(1)
              }}
            >
              <option value=''>{translate('all')}</option>
              {Object.values(PurchaseInvoiceListLabel).map((value) => (
                <option key={value} value={value}>
                  {translate(`invoice.labels.${value}`)}
                </option>
              ))}
            </FinanceSelect>
          </FinanceField>
        </div>
        {state === PurchaseInvoiceListState.SUBMITTED && (
          <div className='sm:w-48'>
            <FinanceField label={translate('invoice.confirmDueOn')}>
              <FinanceSelect
                value={overdue}
                placeholder={translate('all')}
                onChange={(event) => {
                  setOverdue(
                    Object.values(PurchaseInvoiceListConfirmOverdue).find((value) => value === event.target.value) ?? ''
                  )
                  setPage(1)
                }}
              >
                <option value=''>{translate('all')}</option>
                <option value={PurchaseInvoiceListConfirmOverdue.true}>{translate('invoice.confirmOverdue')}</option>
                <option value={PurchaseInvoiceListConfirmOverdue.false}>{translate('invoice.confirmWithinDue')}</option>
              </FinanceSelect>
            </FinanceField>
          </div>
        )}
        <div className='sm:w-48'>
          <FinanceField label={translate('invoice.servicePeriodMonth')}>
            <input
              type='month'
              placeholder={translate('ui.monthPlaceholder')}
              title={translate('invoice.monthFilterHint')}
              aria-label={`${translate('invoice.servicePeriodMonth')}. ${translate('invoice.monthFilterHint')}`}
              className={financeInputClass}
              value={month}
              onChange={(event) => {
                setMonth(event.target.value)
                setPage(1)
              }}
            />
          </FinanceField>
        </div>
      </FinanceToolbar>
      <FinanceSection
        title={translate('ui.queueSection')}
        actions={
          result && (
            <span className='text-sm text-muted-foreground tabular-nums'>
              {translate('ui.resultCount', { count: result.pagination.totalItems })}
            </span>
          )
        }
      >
        <FinanceQueryState query={query}>
          {result && result.items.length === 0 ? (
            <FinanceEmpty message={translate('invoice.empty')} />
          ) : (
            <FinanceTable
              items={result?.items ?? []}
              rowKey={(invoice) => invoice.id}
              onOpen={(invoice) => onSelectTab?.('purchase-invoices', { id: invoice.id })}
              columns={[
                {
                  key: 'number',
                  label: translate('invoice.vendorInvoiceNumber'),
                  render: (invoice) => invoice.vendorInvoiceNumber
                },
                {
                  key: 'label',
                  label: translate('invoice.label'),
                  render: (invoice) =>
                    invoiceLabelText(translate, invoice.label, invoice.periodIndex, invoice.periodCount)
                },
                {
                  key: 'month',
                  label: translate('invoice.servicePeriodMonth'),
                  numeric: true,
                  render: (invoice) => invoice.servicePeriodMonth
                },
                {
                  key: 'net',
                  label: translate('invoice.netAmount'),
                  numeric: true,
                  render: (invoice) => formatMoney(invoice.netAmount, i18n.language)
                },
                {
                  key: 'match',
                  label: translate('invoice.match'),
                  render: (invoice) => (
                    <FinanceStatus
                      value={invoice.matchResult === 'MATCHED' ? 'ACTIVE' : 'PENDING'}
                      label={translate(`invoice.matches.${invoice.matchResult}`)}
                    />
                  )
                },
                {
                  key: 'flags',
                  label: translate('invoice.flags'),
                  render: (invoice) =>
                    invoice.flags.length ? (
                      <span className='flex flex-wrap gap-1'>
                        {invoice.flags.map((flag) => (
                          <FinanceStatus key={flag} value='PENDING' label={translate(`invoice.flagNames.${flag}`)} />
                        ))}
                      </span>
                    ) : (
                      translate('invoice.noWarnings')
                    )
                },
                {
                  key: 'state',
                  label: translate('invoice.state'),
                  render: (invoice) => (
                    <div className='flex flex-col items-start gap-1'>
                      <FinanceStatus value={invoice.state} label={translate(`invoice.states.${invoice.state}`)} />
                      {invoice.confirmDueOn && (
                        <time
                          dateTime={invoice.confirmDueOn}
                          className={invoice.confirmOverdue ? 'text-xs text-danger' : 'text-xs text-muted-foreground'}
                        >
                          {translate(invoice.confirmOverdue ? 'invoice.signingOverdueDate' : 'invoice.signingDueDate', {
                            date: formatInvoiceDate(invoice.confirmDueOn, i18n.language)
                          })}
                        </time>
                      )}
                    </div>
                  )
                }
              ]}
            />
          )}
          <FinancePagination pagination={result?.pagination} onPageChange={setPage} />
        </FinanceQueryState>
      </FinanceSection>
    </>
  )
}

function MissingPeriods() {
  const { t: translate } = useTranslation('financePurchases')
  const { page, pageSize, setPage } = useFinanceList()
  const query = usePurchaseInvoiceMissingPeriodList({ page, pageSize })
  const result = query.data?.data
  return (
    <>
      <p className='soft-panel flex items-start gap-2.5 px-4 py-3 text-sm leading-relaxed text-muted-foreground [text-wrap:pretty]'>
        <Info aria-hidden className='mt-0.5 size-4 shrink-0 text-primary' strokeWidth={1.5} />
        {translate('invoice.missingHint')}
      </p>
      <FinanceSection
        title={translate('ui.missingSection')}
        actions={
          result && (
            <span className='text-sm text-muted-foreground tabular-nums'>
              {translate('ui.resultCount', { count: result.pagination.totalItems })}
            </span>
          )
        }
      >
        <FinanceQueryState query={query}>
          <FinanceTable
            items={result?.items ?? []}
            rowKey={(item) => `${item.requestId ?? item.subscriptionId}-${item.servicePeriodMonth}-${item.label}`}
            columns={[
              {
                key: 'link',
                label: translate('invoice.label'),
                render: (item) =>
                  `${translate(`invoice.linkKinds.${item.linkKind}`)} · ${invoiceLabelText(translate, item.label, item.periodIndex, item.periodCount)}`
              },
              {
                key: 'plan',
                label: translate('invoice.plan'),
                render: (item) => `${item.plan.applicationName} · ${item.plan.planName}`
              },
              {
                key: 'department',
                label: translate('invoice.department'),
                render: (item) => item.department?.name ?? translate('invoice.sharedPool')
              },
              {
                key: 'month',
                label: translate('invoice.servicePeriodMonth'),
                numeric: true,
                render: (item) => item.servicePeriodMonth
              },
              {
                key: 'payment',
                label: translate('invoice.paymentDate'),
                numeric: true,
                render: (item) => item.paymentDate
              },
              { key: 'due', label: translate('invoice.dueDate'), numeric: true, render: (item) => item.dueDate }
            ]}
          />
          <FinancePagination pagination={result?.pagination} onPageChange={setPage} />
        </FinanceQueryState>
      </FinanceSection>
    </>
  )
}
