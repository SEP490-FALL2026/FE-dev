import { useState } from 'react'
import { Scale } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import {
  VendorAccountDiscrepancyListSource,
  VendorAccountDiscrepancyListState,
  type VendorAccountDecisionBodyDto,
  type VendorAccountListResponseDtoDataItemsItem
} from '~/shared/api/generated/model/vendor-account-discrepancies'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import {
  getVendorAccountDiscrepancyListQueryKey,
  useVendorAccountDiscrepancyDecide,
  useVendorAccountDiscrepancyList
} from '~/shared/api/generated/operations/vendor-account-discrepancies'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItPageHeader } from '../../shared/components/it-page-header'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { useItFormat } from '../../shared/hooks/use-it-format'

const pageSize = 20

export function ItVendorDiscrepancies({ initialSource }: { initialSource?: string }) {
  const { t } = useTranslation('itAdmin')
  const { formatDateTime } = useItFormat()
  const me = useMeGet()
  const [state, setState] = useState<VendorAccountDiscrepancyListState>('OPEN')
  const [source, setSource] = useState(() =>
    Object.values(VendorAccountDiscrepancyListSource).find((value) => value === initialSource)
  )
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<VendorAccountListResponseDtoDataItemsItem>()
  const query = useVendorAccountDiscrepancyList({ state, source, page, pageSize })
  const result = query.data?.data
  const employeeId = me.data?.data?.employee.id

  return (
    <section className='space-y-5'>
      <ItPageHeader
        icon={Scale}
        title={t('vendorReconciliation.title')}
        actions={
          <Link className={itButtonClass} to='?tab=reconciliation&source=NO_ASSIGNMENT'>
            {t('usageWithoutSeat.title')}
          </Link>
        }
      />
      <div className='grid gap-3 sm:grid-cols-2'>
        <ItField label={t('vendorReconciliation.state')}>
          <select
            className={itInputClass}
            value={state}
            onChange={(event) => {
              const value = Object.values(VendorAccountDiscrepancyListState).find((item) => item === event.target.value)
              if (value) setState(value)
              setPage(1)
            }}
          >
            {Object.values(VendorAccountDiscrepancyListState).map((value) => (
              <option key={value} value={value}>
                {t(`vendorReconciliation.states.${value}`)}
              </option>
            ))}
          </select>
        </ItField>
        <ItField label={t('vendorReconciliation.source')}>
          <select
            className={itInputClass}
            value={source ?? ''}
            onChange={(event) => {
              setSource(Object.values(VendorAccountDiscrepancyListSource).find((item) => item === event.target.value))
              setPage(1)
            }}
          >
            <option value=''>{t('vendorReconciliation.allSources')}</option>
            {Object.values(VendorAccountDiscrepancyListSource).map((value) => (
              <option key={value} value={value}>
                {t(`vendorReconciliation.sources.${value}`)}
              </option>
            ))}
          </select>
        </ItField>
      </div>
      <ItQueryState query={query}>
        {!result?.items.length && <ItEmpty />}
        <ul className='divide-y divide-border rounded-lg border border-border bg-surface'>
          {result?.items.map((item) => (
            <li key={item.id} className='grid gap-3 p-4'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <h3 className='font-medium'>
                  {item.application?.name ?? t(`vendorReconciliation.sources.${item.source}`)}
                  {item.identity && (
                    <span className='ml-2 break-all text-sm text-muted-foreground'>{item.identity}</span>
                  )}
                </h3>
                <time className='text-right font-mono text-sm tabular-nums'>{formatDateTime(item.firstSeenAt)}</time>
              </div>
              <dl className='grid gap-2 text-sm sm:grid-cols-2'>
                <div>
                  <dt className='text-muted-foreground'>{t('vendorReconciliation.internal')}</dt>
                  <dd className='break-words'>{item.internalValue}</dd>
                </div>
                <div>
                  <dt className='text-muted-foreground'>{t('vendorReconciliation.vendor')}</dt>
                  <dd className='break-words'>{item.vendorValue}</dd>
                </div>
              </dl>
              {item.decision && (
                <p className='text-sm'>
                  {t(`vendorReconciliation.decisions.${item.decision}`, { defaultValue: item.decision })} ·{' '}
                  {item.decisionNote}
                </p>
              )}
              {item.state === 'OPEN' && employeeId && employeeId !== item.employeeId && (
                <button type='button' className={`${itButtonClass} justify-self-end`} onClick={() => setSelected(item)}>
                  {t('vendorReconciliation.decide')}
                </button>
              )}
            </li>
          ))}
        </ul>
        <ItPagination
          page={page}
          pageSize={pageSize}
          total={result?.pagination.totalItems ?? 0}
          disabled={query.isFetching}
          onChange={setPage}
        />
      </ItQueryState>
      {selected && <VendorDecisionDialog item={selected} onClose={() => setSelected(undefined)} />}
    </section>
  )
}

function VendorDecisionDialog({
  item,
  onClose
}: {
  item: VendorAccountListResponseDtoDataItemsItem
  onClose: () => void
}) {
  const { t } = useTranslation('itAdmin')
  const [decision, setDecision] = useState<VendorAccountDecisionBodyDto['decision']>('FALSE_ALARM')
  const [asset, setAsset] = useState('')
  const [note, setNote] = useState('')
  const feedback = useItMutationFeedback([getVendorAccountDiscrepancyListQueryKey()], onClose)
  const write = useVendorAccountDiscrepancyDecide({ mutation: feedback })
  const outside = decision === 'OUT_OF_PROCESS'
  return (
    <ItFormDialog
      title={t('vendorReconciliation.decide')}
      pending={write.isPending}
      onClose={onClose}
      submitDisabled={!note.trim() || (outside && !asset)}
      onSubmit={(event) => {
        event.preventDefault()
        if (write.isPending || !note.trim() || (outside && !asset)) return
        write.mutate({
          id: item.id,
          data: { decision, note: note.trim(), ...(outside ? { companyAsset: asset === 'company' } : {}) }
        })
      }}
    >
      <ItField label={t('vendorReconciliation.decide')}>
        <select
          className={itInputClass}
          value={decision}
          onChange={(e) => setDecision(e.target.value === 'OUT_OF_PROCESS' ? 'OUT_OF_PROCESS' : 'FALSE_ALARM')}
        >
          <option value='FALSE_ALARM'>{t('vendorReconciliation.decisions.FALSE_ALARM')}</option>
          {item.source !== 'INVOICE_DIFFERENCE' && (
            <option value='OUT_OF_PROCESS'>{t('vendorReconciliation.decisions.OUT_OF_PROCESS')}</option>
          )}
        </select>
      </ItField>
      {outside && (
        <ItField label={t('vendorReconciliation.asset')} required>
          <select className={itInputClass} value={asset} required onChange={(e) => setAsset(e.target.value)}>
            <option value=''>{t('vendorReconciliation.chooseAsset')}</option>
            <option value='company'>{t('vendorReconciliation.company')}</option>
            <option value='personal'>{t('vendorReconciliation.personal')}</option>
          </select>
        </ItField>
      )}
      <ItField label={t('vendorReconciliation.note')} required>
        <textarea
          className={itInputClass}
          required
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </ItField>
    </ItFormDialog>
  )
}
