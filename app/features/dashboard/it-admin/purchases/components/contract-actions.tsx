import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import type { ContractResponseDtoDataContract, UpdateContractBodyDto } from '~/shared/api/generated/model/contracts'
import {
  getContractGetQueryKey,
  getContractListQueryKey,
  useContractUpdate,
  useContractSubscriptionLink,
  useContractSubscriptionUnlink
} from '~/shared/api/generated/operations/contracts'
import {
  getSubscriptionListQueryKey,
  subscriptionList
} from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { useVendorList } from '~/shared/api/generated/operations/vendors/vendor-list'
import { ItDateInput, ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../../shared/hooks/it-errors'

type Contract = ContractResponseDtoDataContract
export type ContractAction = 'edit' | 'link' | Contract['subscriptions'][number]

export function ContractActionDialog({
  contract,
  action,
  onClose
}: {
  contract: Contract
  action: ContractAction
  onClose: () => void
}) {
  const { t } = useTranslation('itPurchases')
  const [uncertain, setUncertain] = useState(false)
  const [selected, setSelected] = useState('')
  const [vendor, setVendor] = useState(contract.vendor?.id ?? '')
  const feedback = useItMutationFeedback(
    [getContractGetQueryKey(contract.id), getContractListQueryKey(), getSubscriptionListQueryKey()],
    onClose
  )
  const mutation = {
    ...feedback,
    onError: async (error: unknown) => {
      setUncertain(getItError(error).key === 'unknownOutcome')
      await feedback.onError(error)
    }
  }
  const edit = useContractUpdate({ mutation })
  const link = useContractSubscriptionLink({ mutation })
  const unlink = useContractSubscriptionUnlink({ mutation })
  const pending = edit.isPending || link.isPending || unlink.isPending
  const title = t(action === 'edit' ? 'manage.edit' : action === 'link' ? 'manage.link' : 'manage.unlink')
  const [reason, setReason] = useState('')
  const [start, setStart] = useState(contract.effectiveFrom ?? '')
  const [end, setEnd] = useState(contract.effectiveTo ?? '')
  const invalidDates = Boolean(start && end && end < start)
  const blocked =
    uncertain || (action === 'link' && !selected) || (action === 'edit' && (!reason.trim() || invalidDates))
  return (
    <ItFormDialog
      title={title}
      pending={pending}
      submitDisabled={blocked}
      onClose={onClose}
      submitLabel={title}
      onSubmit={(event) => {
        event.preventDefault()
        if (pending || blocked) return
        const id = contract.id
        if (action === 'link') return link.mutate({ id, data: { subscriptionId: selected } })
        if (action !== 'edit') return unlink.mutate({ id, subscriptionId: action.subscriptionId })
        const form = new FormData(event.currentTarget)
        const field = (name: string) => String(form.get(name) ?? '').trim()
        const data: UpdateContractBodyDto = { reason: reason.trim() }
        const name = field('name')
        const from = field('effectiveFrom')
        if (!name || (from && field('effectiveTo') && from > field('effectiveTo'))) return
        if (name !== contract.name) data.name = name
        if (from && from !== contract.effectiveFrom) data.effectiveFrom = from
        if (vendor && vendor !== contract.vendor?.id) data.vendorId = vendor
        for (const key of ['number', 'effectiveTo', 'note'] as const) {
          const value = field(key) || null
          if (value !== contract[key]) data[key] = value
        }
        if (Object.keys(data).length > 1) edit.mutate({ id, data })
        else onClose()
      }}
    >
      {action === 'edit' ? (
        <>
          <ItField label={t('name')}>
            <input
              required
              name='name'
              pattern='.*\S.*'
              maxLength={200}
              defaultValue={contract.name}
              className={itInputClass}
            />
          </ItField>
          <ItField label={t('contractNumber')}>
            <input name='number' maxLength={100} defaultValue={contract.number ?? ''} className={itInputClass} />
          </ItField>
          {contract.subscriptionCount === 0 && (
            <ContractVendor current={contract.vendor} selected={vendor} onSelect={setVendor} />
          )}
          <ItField label={t('startDate')}>
            <ItDateInput
              name='effectiveFrom'
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required={!!contract.effectiveFrom}
            />
          </ItField>
          <ItField label={t('endDate')} error={invalidDates ? t('manage.dates') : undefined}>
            <ItDateInput name='effectiveTo' value={end} onChange={(e) => setEnd(e.target.value)} />
          </ItField>
          <ItField label={t('manage.note')}>
            <textarea name='note' maxLength={2000} defaultValue={contract.note ?? ''} className={itInputClass} />
          </ItField>
          <ItField label={t('manage.reason')}>
            <textarea
              required
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={itInputClass}
            />
          </ItField>
        </>
      ) : action === 'link' ? (
        <SubscriptionPicker contract={contract} selected={selected} onSelect={setSelected} />
      ) : (
        <p>
          {t('manage.confirmUnlink', {
            application: action.applicationName,
            plan: action.planName,
            contract: contract.name
          })}
        </p>
      )}
      {uncertain && <p role='alert'>{t('manage.uncertain')}</p>}
    </ItFormDialog>
  )
}

function ContractVendor({
  current,
  selected,
  onSelect
}: {
  current: Contract['vendor']
  selected: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation('itPurchases')
  const [page, setPage] = useState(1)
  const vendors = useVendorList({ page, pageSize: 20 })
  return (
    <fieldset>
      <legend>
        {t('vendor')} · {current?.name ?? t('unknown')}
      </legend>
      <ItQueryState query={vendors}>
        {vendors.data?.data?.items.map((item) => (
          <label key={item.id} className='flex min-h-11 items-center gap-2'>
            <input type='radio' name='vendor' checked={selected === item.id} onChange={() => onSelect(item.id)} />
            {item.name}
          </label>
        ))}
        <ItPagination
          page={page}
          pageSize={20}
          total={vendors.data?.data?.pagination.totalItems ?? 0}
          onChange={setPage}
        />
      </ItQueryState>
    </fieldset>
  )
}

function SubscriptionPicker({
  contract,
  selected,
  onSelect
}: {
  contract: Contract
  selected: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation('itPurchases')
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: [...getSubscriptionListQueryKey(), 'contract-options', contract.vendor?.id],
    queryFn: async ({ signal }) => {
      const items = []
      let current = 1
      let lastPage: number
      do {
        const response = await subscriptionList({ kind: 'TERM', page: current, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing subscription page')
        items.push(...response.data.items.filter((item) => item.vendor?.id === contract.vendor?.id))
        lastPage = response.data.pagination.totalPages
        current += 1
      } while (current <= lastPage)
      return items
    }
  })
  const linked = new Set(contract.subscriptions.map((item) => item.subscriptionId))
  const available = query.data?.filter((item) => !linked.has(item.id)) ?? []
  return (
    <ItQueryState query={query}>
      {!available.length && <ItEmpty />}
      {available.slice((page - 1) * 20, page * 20).map((item) => (
        <label key={item.id} className='flex min-h-11 items-center gap-2'>
          <input type='radio' name='subscription' checked={selected === item.id} onChange={() => onSelect(item.id)} />
          {item.applicationName} · {item.planName} · {item.startDate ?? t('unknown')}
        </label>
      ))}
      <ItPagination page={page} pageSize={20} total={available.length} onChange={setPage} />
    </ItQueryState>
  )
}
