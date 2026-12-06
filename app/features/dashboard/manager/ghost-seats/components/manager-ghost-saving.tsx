import { useTranslation } from 'react-i18next'
import type { RecommendationResponseDtoDataRecommendation } from '~/shared/api/generated/model/ghost-seats'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { moneyFromMinor } from '~/shared/lib/money'
import { ManagerMoney } from '../../shared/components/manager-api-ui'
import { GHOST_SAVING_POINT } from '../enums/ghost-saving'

export function ManagerGhostSaving({
  saving
}: {
  saving: RecommendationResponseDtoDataRecommendation['potentialSaving']
}) {
  const { t: translate } = useTranslation('manager')
  const { formatDate } = useWorkspaceFormat()
  if (saving?.monthlyAmountMinor == null || !saving.currency) return null
  const hasSavingPoint =
    saving.realisableAt === GHOST_SAVING_POINT.RENEWAL ||
    saving.realisableAt === GHOST_SAVING_POINT.ADJUSTMENT_POINT ||
    saving.realisableAt === GHOST_SAVING_POINT.NEXT_BILLING
  const savingDate = hasSavingPoint && saving.amountAtPointMinor !== null ? saving.realisableOn : null
  return (
    <div className='flex min-w-0 items-start justify-between gap-4 px-4 py-3 sm:col-span-2'>
      <dt className='text-sm text-muted-foreground'>{translate('ghost.saving')}</dt>
      <dd className='min-w-0 max-w-[60%] space-y-1 text-right text-sm [overflow-wrap:anywhere]'>
        <p className='font-semibold'>
          <ManagerMoney money={moneyFromMinor(saving.monthlyAmountMinor, saving.currency)} />
        </p>
        {savingDate && (
          <p className='font-mono text-xs text-muted-foreground tabular-nums'>
            {translate('ghost.savingFrom', { date: formatDate(savingDate) })}
          </p>
        )}
        <p className='text-xs text-muted-foreground'>{translate('ghost.savingEstimate')}</p>
      </dd>
    </div>
  )
}
