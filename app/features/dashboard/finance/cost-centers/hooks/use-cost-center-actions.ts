import {
  getCostCenterListQueryKey,
  useCostCenterRename,
  useCostCenterDeactivate
} from '~/shared/api/generated/operations/cost-centers'
import { getRequestablePlanListQueryKey } from '~/shared/api/generated/operations/requestable-software/requestable-plan-list'
import { getRequestableApplicationListQueryKey } from '~/shared/api/generated/operations/requestable-software/requestable-application-list'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'

/** Rename a cost center and refresh the list. */
export function useCostCenterActions(onDone?: () => void, onDeactivated?: () => void) {
  const feedback = useFinanceFeedback([getCostCenterListQueryKey()], onDone)
  const deactivateFeedback = useFinanceFeedback(
    [getCostCenterListQueryKey(), getRequestablePlanListQueryKey(), getRequestableApplicationListQueryKey()],
    onDeactivated ?? onDone
  )
  return {
    rename: useCostCenterRename({ mutation: feedback }),
    deactivate: useCostCenterDeactivate({ mutation: deactivateFeedback })
  }
}
