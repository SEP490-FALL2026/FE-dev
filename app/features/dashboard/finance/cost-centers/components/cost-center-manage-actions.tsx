import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import type { CostCenterPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/cost-centers'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceButton, FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { useCostCenterActions } from '../hooks/use-cost-center-actions'
import { CostCenterListStatus } from '../enums/cost-center-status'

type OpenItem = { id: string; label: string }
type DeactivationError = {
  error?: {
    code?: string
    details?: { requests?: OpenItem[]; commitments?: OpenItem[]; totalRequests?: number; totalCommitments?: number }
  }
}

/** Rename one cost center. */
export function CostCenterManageActions({
  item,
  onDeactivated
}: {
  item: CostCenterPageResponseDtoDataItemsItem
  onDeactivated?: () => void
}) {
  const { t: translate } = useTranslation('financeSettings')
  const [dialog, setDialog] = useState<'rename' | 'deactivate'>()
  const lock = useRef(false)
  const [name, setName] = useState(item.name)
  const { rename, deactivate } = useCostCenterActions(
    () => setDialog(undefined),
    () => {
      setDialog(undefined)
      onDeactivated?.()
    }
  )
  const busy = rename.isPending || deactivate.isPending
  const failure = isAxiosError<DeactivationError>(deactivate.error) ? deactivate.error.response?.data?.error : undefined
  const obligations = failure?.code === 'COST_CENTER.IN_USE' ? failure.details : undefined
  const nameValue = name.trim()
  const renameValid = nameValue.length >= 1 && nameValue.length <= 1000 && nameValue !== item.name

  const submitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!renameValid || rename.isPending) return
    rename.mutate({ id: item.id, data: { name: nameValue } })
  }

  return (
    <div className='flex flex-wrap gap-2'>
      <FinanceButton
        disabled={busy}
        onClick={() => {
          setName(item.name)
          setDialog('rename')
        }}
      >
        {translate('costCenterActions.rename')}
      </FinanceButton>
      {item.status === CostCenterListStatus.ACTIVE && (
        <FinanceButton
          variant='danger'
          disabled={busy}
          onClick={() => {
            deactivate.reset()
            setDialog('deactivate')
          }}
        >
          {translate('costCenterActions.deactivate')}
        </FinanceButton>
      )}
      {dialog === 'deactivate' && (
        <AdminFormDialog
          title={translate('costCenterActions.deactivateTitle', { code: item.code })}
          pending={deactivate.isPending}
          danger
          submitLabel={translate('costCenterActions.deactivate')}
          submitDisabled={busy || item.status !== CostCenterListStatus.ACTIVE}
          onClose={() => {
            if (!busy) setDialog(undefined)
          }}
          onSubmit={(event) => {
            event.preventDefault()
            if (lock.current || busy || item.status !== CostCenterListStatus.ACTIVE) return
            lock.current = true
            deactivate.mutate(
              { id: item.id },
              {
                onSettled: () => {
                  lock.current = false
                }
              }
            )
          }}
        >
          <p className='text-sm leading-relaxed'>
            {translate('costCenterActions.deactivateHint', { code: item.code, name: item.name })}
          </p>
          {obligations && (
            <div className='space-y-2 text-sm'>
              {(
                [
                  ['request-monitor', obligations.requests, obligations.totalRequests, 'openRequests'],
                  ['commitment-detail', obligations.commitments, obligations.totalCommitments, 'heldCommitments']
                ] as const
              ).map(([tab, entries, count, label]) => {
                if (!count) return null
                return (
                  <section key={tab} className='space-y-1'>
                    <h3 className='font-medium'>{translate(`costCenterActions.${label}`, { count })}</h3>
                    <ul className='list-inside list-disc'>
                      {Array.isArray(entries) &&
                        entries.map((entry) => (
                          <li key={entry.id}>
                            <Link
                              className='text-primary-ink underline'
                              to={`?${new URLSearchParams({ tab, id: entry.id })}`}
                            >
                              {entry.label || entry.id}
                            </Link>
                          </li>
                        ))}
                    </ul>
                    {count > (entries?.length ?? 0) && <p>{translate('costCenterActions.moreObligations')}</p>}
                  </section>
                )
              })}
            </div>
          )}
        </AdminFormDialog>
      )}
      {dialog === 'rename' && (
        <AdminFormDialog
          title={translate('costCenterActions.renameTitle', { code: item.code })}
          pending={rename.isPending}
          submitLabel={translate('costCenterActions.renameSubmit')}
          submitDisabled={!renameValid}
          onClose={() => setDialog(undefined)}
          onSubmit={submitRename}
        >
          <FinanceField
            label={translate('costCenterActions.name')}
            required
            hint={translate('costCenterActions.renameHint')}
          >
            <input
              required
              maxLength={1000}
              className={financeInputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </FinanceField>
        </AdminFormDialog>
      )}
    </div>
  )
}
