import axios from 'axios'
import { useTranslation } from 'react-i18next'

export function planSwitchConflictId(error: unknown) {
  if (!axios.isAxiosError(error)) return undefined
  const failure = error.response?.data?.error
  if (!['ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN', 'ACCESS_REQUEST.SWITCH_SOURCE_BUSY'].includes(failure?.code))
    return undefined
  return typeof failure?.details?.requestId === 'string' ? failure.details.requestId : undefined
}

export function PlanSwitchConflict({
  requestId,
  onOpenRequest
}: {
  requestId?: string
  onOpenRequest?: (id: string) => void
}) {
  const { t: translate } = useTranslation('requestFlow')
  if (!requestId || !onOpenRequest) return null
  return (
    <button
      type='button'
      className='min-h-11 rounded-md px-3 text-sm text-primary-ink hover:bg-primary-soft'
      onClick={() => onOpenRequest(requestId)}
    >
      {translate('planSwitch.openRelated')}
    </button>
  )
}
