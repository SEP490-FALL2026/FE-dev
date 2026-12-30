import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBudgetAdjustmentRequestList } from '~/shared/api/generated/operations/budget-adjustment-requests/budget-adjustment-request-list'
import { useBudgetProposalList } from '~/shared/api/generated/operations/budget-proposals/budget-proposal-list'
import { useBudgetVersionList } from '~/shared/api/generated/operations/budget-versions/budget-version-list'
import { useInvoiceDiscrepancyList } from '~/shared/api/generated/operations/invoice-discrepancies/invoice-discrepancy-list'
import { usePurchaseInvoiceList } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-list'
import { useSpendApprovalList } from '~/shared/api/generated/operations/spend-approvals/spend-approval-list'
import { formatMoney } from '~/shared/lib/money'
import type { ApprovalTabKey } from '../approvals/approvals-nav'
import type { FinanceTabKey } from '../finance/finance-nav'
import { WorkAlertPopover, type WorkAlertGroup, type WorkAlertItem } from './work-alert-popover'

const pageSize = 5
const options = {
  query: { placeholderData: keepPreviousData, refetchInterval: 30_000, refetchOnWindowFocus: true, retry: false }
}
const companyCalendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
})
type GroupKey = WorkAlertGroup['key']
type Pager = ReturnType<typeof useAlertPages>
type ListQuery<Item> = {
  data?: { data?: { items: Item[]; pagination: { totalItems: number; totalPages: number } } | null }
  isPending: boolean
  isFetching: boolean
  isError: boolean
  refetch: () => unknown
}
type SelectTab<Tab> = (tab: Tab, params?: Record<string, string>) => void

function useAlertPages() {
  const [pages, setPages] = useState<Partial<Record<GroupKey, number>>>({})
  return {
    params: (key: GroupKey) => ({ page: pages[key] ?? 1, pageSize }),
    set: (key: GroupKey, page: number) => setPages((previous) => ({ ...previous, [key]: page }))
  }
}

function alertGroup<Item>(
  key: GroupKey,
  pager: Pager,
  query: ListQuery<Item>,
  map: (item: Item) => WorkAlertItem
): WorkAlertGroup {
  const result = query.data?.data
  return {
    key,
    total: result?.pagination.totalItems,
    totalPages: result?.pagination.totalPages,
    items: (result?.items ?? []).map(map).sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999')),
    page: pager.params(key).page,
    pending: query.isPending,
    fetching: query.isFetching,
    failed: query.isError,
    retry: () => void query.refetch(),
    setPage: (page) => pager.set(key, page)
  }
}

export function FinanceWorkAlerts({ onSelectTab }: { onSelectTab: SelectTab<FinanceTabKey> }) {
  const { t, i18n } = useTranslation('dashboard')
  const pager = useAlertPages()
  const overdue = usePurchaseInvoiceList(
    { ...pager.params('overdueInvoices'), state: 'SUBMITTED', confirmOverdue: 'true' },
    options
  )
  const invoices = usePurchaseInvoiceList(
    { ...pager.params('invoices'), state: 'SUBMITTED', confirmOverdue: 'false' },
    options
  )
  const versions = useBudgetVersionList({ ...pager.params('issueVersions'), state: 'APPROVED_AWAITING_ISSUE' }, options)
  const revisions = useBudgetVersionList({ ...pager.params('reviseVersions'), state: 'CHANGES_REQUESTED' }, options)
  const transfers = useBudgetAdjustmentRequestList({ ...pager.params('transfers'), state: 'SUBMITTED' }, options)
  const discrepancies = useInvoiceDiscrepancyList({ ...pager.params('discrepancies'), state: 'OPEN' }, options)
  const proposals = useBudgetProposalList({ ...pager.params('proposals'), state: 'SUBMITTED' }, options)
  const today = companyCalendar.format()
  type Invoice = NonNullable<NonNullable<typeof invoices.data>['data']>['items'][number]
  const invoiceItem = (invoice: Invoice): WorkAlertItem => ({
    id: invoice.id,
    title: t('workAlerts.invoice', { number: invoice.vendorInvoiceNumber }),
    detail: formatMoney(invoice.netAmount, i18n.language),
    dueOn: invoice.confirmDueOn,
    urgency: invoice.confirmOverdue ? 'overdue' : invoice.confirmDueOn === today ? 'dueToday' : undefined,
    open: () => onSelectTab('purchase-invoices', { id: invoice.id })
  })

  return (
    <WorkAlertPopover
      groups={[
        alertGroup('overdueInvoices', pager, overdue, invoiceItem),
        alertGroup('invoices', pager, invoices, invoiceItem),
        alertGroup('issueVersions', pager, versions, (item) => ({
          id: item.id,
          title: item.costCenter.name,
          detail: t('workAlerts.version', { year: item.year, number: item.number }),
          open: () => onSelectTab('budget-negotiation', { id: item.id })
        })),
        alertGroup('reviseVersions', pager, revisions, (item) => ({
          id: item.id,
          title: item.costCenter.name,
          detail: t('workAlerts.version', { year: item.year, number: item.number }),
          open: () => onSelectTab('budget-negotiation', { id: item.id })
        })),
        alertGroup('transfers', pager, transfers, (item) => ({
          id: item.id,
          title: item.costCenter.name,
          detail: `${item.year} · ${formatMoney(item.amount, i18n.language)}`,
          open: () => onSelectTab('budget-adjustments', { id: `request:${item.id}` })
        })),
        alertGroup('discrepancies', pager, discrepancies, (item) => ({
          id: item.id,
          title: t('workAlerts.invoice', { number: item.purchaseInvoice.vendorInvoiceNumber }),
          detail: formatMoney(item.purchaseInvoice.netAmount, i18n.language),
          open: () => onSelectTab('invoice-discrepancies', { id: item.id })
        })),
        alertGroup('proposals', pager, proposals, (item) => ({
          id: item.id,
          title: item.costCenter.name,
          detail: `${item.year} · ${formatMoney(item.total, i18n.language)}`,
          open: () => onSelectTab('annual-proposals', { id: item.id })
        }))
      ]}
    />
  )
}

export function SpendingWorkAlerts({ onSelectTab }: { onSelectTab: SelectTab<ApprovalTabKey> }) {
  const { t } = useTranslation('dashboard')
  const pager = useAlertPages()
  const requests = useSpendApprovalList(pager.params('spendRequests'), options)
  const versions = useBudgetVersionList({ ...pager.params('reviewVersions'), state: 'SENT' }, options)
  const today = companyCalendar.format()

  return (
    <WorkAlertPopover
      groups={[
        alertGroup('spendRequests', pager, requests, (item) => ({
          id: item.requestId,
          title: item.plan?.applicationName ?? item.softwareName ?? t('workAlerts.request'),
          detail: `${item.requester.fullName} · ${item.costCenter.code}`,
          dueOn: item.dueOn,
          urgency: item.dueOn < today ? 'overdue' : item.dueOn === today ? 'dueToday' : undefined,
          open: () => onSelectTab('request', { id: item.requestId })
        })),
        alertGroup('reviewVersions', pager, versions, (item) => ({
          id: item.id,
          title: item.costCenter.name,
          detail: t('workAlerts.version', { year: item.year, number: item.number }),
          open: () => onSelectTab('annual-budget', { id: item.id })
        }))
      ]}
    />
  )
}
