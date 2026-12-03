import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSeatMonthChargeList } from '~/shared/api/generated/operations/seat-month-charges'
import {
  FinanceEmpty,
  FinanceField,
  FinancePage,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceSelect,
  FinanceToolbar,
  financeInputClass
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatMoney } from '../../shared/finance-money'
import { useAllSubscriptions } from '../../shared/hooks/use-finance-departments'
import { CostCenterPicker } from '../components/cost-center-picker'
import { SeatChargeDetails, type SeatChargeDetail } from '../components/seat-charge-details'

const months = Array.from({ length: 12 }, (_, index) => index + 1)
const validYear = (value: string) => /^\d{4}$/.test(value) && Number(value) >= 2000 && Number(value) <= 2100

export function FinanceSeatChargesView() {
  const { t: translate, i18n } = useTranslation('financeReview')
  const now = new Date()
  const [year, setYear] = useState(String(now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()))
  const [month, setMonth] = useState(String(now.getMonth() === 0 ? 12 : now.getMonth()))
  const [costCenterId, setCostCenterId] = useState('')
  const [subscriptionId, setSubscriptionId] = useState('')
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<SeatChargeDetail | null>(null)
  // The seat-month and its pool line only carry the subscription id: the names come from the catalogue.
  const subscriptions = useAllSubscriptions()
  const ready = validYear(year)
  const query = useSeatMonthChargeList(
    {
      year: Number(year),
      month: Number(month),
      page,
      pageSize: 20,
      ...(costCenterId ? { costCenterId } : {}),
      ...(subscriptionId ? { subscriptionId } : {})
    },
    { query: { enabled: ready } }
  )
  const result = query.data?.data
  const seats = result?.items ?? []
  const poolLines = result?.poolLines ?? []
  const money = (value: { amount: string; currency: string } | null | undefined) => formatMoney(value, i18n.language)
  const subscriptionItems = subscriptions.data ?? []
  const subscriptionNames = new Map(
    subscriptionItems.map((item) => [item.id, `${item.applicationName} · ${item.planName}`])
  )
  const subscriptionName = (id: string) => subscriptionNames.get(id) ?? translate('ui.unknownSubscription')
  const subscriptionOptions = [
    { value: '', label: translate('seats.allSubscriptions') },
    ...subscriptionItems.map((item) => ({
      value: item.id,
      label: item.applicationName,
      description: item.planName
    }))
  ]
  const reset = () => setPage(1)

  return (
    <FinancePage title={translate('seats.title')} description={translate('seats.description')}>
      <FinanceToolbar>
        <div className='sm:w-32'>
          <FinanceField label={translate('year')} floatingError error={ready ? null : translate('yearInvalid')}>
            <input
              type='number'
              inputMode='numeric'
              min={2000}
              max={2100}
              aria-invalid={!ready || undefined}
              placeholder={translate('ui.yearPlaceholder', { year: now.getFullYear() })}
              className={`${financeInputClass} font-mono tabular-nums`}
              value={year}
              onChange={(event) => {
                setYear(event.target.value)
                reset()
              }}
            />
          </FinanceField>
        </div>
        <div className='sm:w-36'>
          <FinanceField label={translate('month')}>
            <FinanceSelect
              value={month}
              placeholder={translate('ui.monthPlaceholder')}
              onChange={(event) => {
                setMonth(event.target.value)
                reset()
              }}
            >
              {months.map((value) => (
                <option key={value} value={value}>
                  {translate('monthName', { month: value })}
                </option>
              ))}
            </FinanceSelect>
          </FinanceField>
        </div>
        <div className='sm:w-64'>
          <FinanceField label={translate('costCenter')}>
            <CostCenterPicker
              value={costCenterId}
              allLabel={translate('allCostCenters')}
              placeholder={translate('ui.costCenterFilterPlaceholder')}
              onChange={(next) => {
                setCostCenterId(next)
                reset()
              }}
            />
          </FinanceField>
        </div>
        <div className='sm:w-72 sm:flex-1'>
          <FinanceField label={translate('seats.subscription')}>
            <FinanceSelect
              value={subscriptionId}
              options={subscriptionOptions}
              loading={subscriptions.isFetching}
              placeholder={translate('ui.subscriptionFilterPlaceholder')}
              onValueChange={(next) => {
                setSubscriptionId(next)
                reset()
              }}
            />
          </FinanceField>
        </div>
      </FinanceToolbar>
      {!ready ? (
        <FinanceEmpty message={translate('seats.chooseMonth')} />
      ) : (
        <FinanceQueryState query={query}>
          {seats.length === 0 && poolLines.length === 0 && !result?.pagination.totalItems ? (
            <FinanceEmpty message={translate('seats.empty')} />
          ) : (
            <>
              {seats.length ? (
                <FinanceSection title={translate('ui.seatLines')}>
                  <FinanceTable
                    items={seats}
                    rowKey={(item) => item.id}
                    onOpen={(row) => setDetail({ kind: 'seat', row })}
                    columns={[
                      {
                        key: 'subscription',
                        label: translate('seats.subscription'),
                        render: (item) => subscriptionName(item.subscriptionId)
                      },
                      {
                        key: 'employee',
                        label: translate('seats.employee'),
                        render: (item) =>
                          item.employee ? `${item.employee.fullName} (${item.employee.employeeCode})` : '—'
                      },
                      {
                        key: 'costCenter',
                        label: translate('costCenter'),
                        render: (item) =>
                          item.costCenter
                            ? `${item.costCenter.code} · ${item.costCenter.name}`
                            : translate('noCostCenter')
                      },
                      { key: 'amount', label: translate('amount'), numeric: true, render: (item) => money(item.amount) }
                    ]}
                  />
                </FinanceSection>
              ) : (
                <p role='status' className='text-sm text-muted-foreground'>
                  {translate('seats.noHolderCharges')}
                </p>
              )}
              <FinancePagination pagination={result?.pagination} onPageChange={setPage} />
              {poolLines.length > 0 && (
                <FinanceSection title={translate('seats.poolTitle')}>
                  <FinanceTable
                    items={poolLines}
                    rowKey={(line) => line.subscriptionId}
                    onOpen={(row) => setDetail({ kind: 'pool', row })}
                    columns={[
                      {
                        key: 'subscription',
                        label: translate('seats.subscription'),
                        render: (line) => (
                          <div className='space-y-1'>
                            <div>{subscriptionName(line.subscriptionId)}</div>
                            {(line.flags?.NO_PRICE || line.flags?.NO_QUANTITY) && (
                              <div className='flex flex-wrap gap-1'>
                                {line.flags.NO_PRICE && (
                                  <span className='inline-flex items-center rounded-md bg-warning/15 px-1.5 py-0.5 text-[11px] font-medium text-warning-ink ring-1 ring-warning/30 ring-inset'>
                                    {translate('seats.poolFlags.NO_PRICE')}
                                  </span>
                                )}
                                {line.flags.NO_QUANTITY && (
                                  <span className='inline-flex items-center rounded-md bg-warning/15 px-1.5 py-0.5 text-[11px] font-medium text-warning-ink ring-1 ring-warning/30 ring-inset'>
                                    {translate('seats.poolFlags.NO_QUANTITY')}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      },
                      {
                        key: 'paid',
                        label: translate('seats.paid'),
                        numeric: true,
                        render: (line) => (line.paid ? money(line.paid) : translate('seats.paidUnknown'))
                      },
                      {
                        key: 'allocated',
                        label: translate('seats.allocatedShort'),
                        numeric: true,
                        render: (line) => money(line.allocated)
                      },
                      {
                        key: 'unallocated',
                        label: translate('seats.unallocatedShort'),
                        numeric: true,
                        render: (line) => money(line.unallocated)
                      }
                    ]}
                  />
                </FinanceSection>
              )}
            </>
          )}
        </FinanceQueryState>
      )}
      {detail && (
        <SeatChargeDetails
          detail={detail}
          subscription={subscriptionName(detail.row.subscriptionId)}
          onClose={() => setDetail(null)}
        />
      )}
    </FinancePage>
  )
}
