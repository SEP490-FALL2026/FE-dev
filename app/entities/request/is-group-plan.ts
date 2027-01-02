import { PROVISIONING_TYPE } from './enums/provisioning-type'

export function isGroupPlan(plan: { provisioningType: string; costsMoney: boolean }) {
  return plan.provisioningType === PROVISIONING_TYPE.K2 && plan.costsMoney
}
