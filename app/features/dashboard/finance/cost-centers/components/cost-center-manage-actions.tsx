import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { CostCenterPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/cost-centers'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceButton, FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { useCostCenterActions } from '../hooks/use-cost-center-actions'
import { CostCenterListStatus } from '../enums/cost-center-status'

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
        <FinanceButton variant='danger' disabled={busy} onClick={() => setDialog('deactivate')}>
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
