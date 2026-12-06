import type { DeclareSubscriptionBodyDto } from '~/shared/api/generated/model/subscriptions'
import { isOptionalMoneyAmount, isValidMoneyAmount } from '~/shared/lib/money'
import { MAX_SUBSCRIPTION_LINE_SEATS } from './subscription-line-limits'
export function buildSubscriptionCreate(form: FormData, planId: string): DeclareSubscriptionBodyDto | undefined {
  const kind = form.get('kind')
  if (kind !== 'TERM') return
  const read = (key: string) => String(form.get(key) ?? '').trim()
  const quantity = read('quantity')
  const amount = read('amount')
  const cycle = read('billingCycle')
  const commitment = read('commitmentTermMonths')
  const planIds = form.getAll('linePlanId').map(String)
  const amounts = form.getAll('lineAmount').map(String)
  const quantities = form.getAll('lineQuantity').map(String)
  const minimums = form.getAll('lineMinimum').map(String)
  if (
    planIds.length &&
    (planIds.length > 20 ||
      new Set(planIds).size !== planIds.length ||
      planIds.some(
        (id, index) =>
          !id ||
          !/^\d+$/.test(amounts[index] ?? '') ||
          !isValidMoneyAmount(amounts[index]) ||
          !/^\d+$/.test(quantities[index] ?? '') ||
          Number(quantities[index]) > MAX_SUBSCRIPTION_LINE_SEATS ||
          (!!minimums[index] &&
            (!/^\d+$/.test(minimums[index]) ||
              Number(minimums[index]) < 1 ||
              Number(minimums[index]) > MAX_SUBSCRIPTION_LINE_SEATS))
      ))
  )
    return
  if (!planIds.length && (!isOptionalMoneyAmount(amount) || (amount !== '' && !/^\d+$/.test(amount)))) return
  return {
    ...(planIds.length
      ? {
          lines: planIds.map((id, index) => ({
            planId: id,
            monthlyUnitPrice: { amount: amounts[index], currency: 'VND' },
            quantity: Number(quantities[index]),
            ...(minimums[index] ? { minimumSeats: Number(minimums[index]) } : {})
          }))
        }
      : { planId }),
    kind,
    ...(!planIds.length && quantity && { purchasedQuantity: Number(quantity) }),
    ...(!planIds.length && amount && { monthlyUnitPrice: { amount, currency: 'VND' } }),
    ...(read('startDate') && { startDate: read('startDate') }),
    ...((cycle === 'MONTHLY' || cycle === 'ANNUAL') && { billingCycle: cycle }),
    ...((commitment === '1' || commitment === '12') && { commitmentTermMonths: Number(commitment) as 1 | 12 }),
    ...(read('workspaceId') && { workspaceId: read('workspaceId') }),
    ...((read('seatCounting') === 'FIXED' || read('seatCounting') === 'MEMBERS') && {
      seatCounting: read('seatCounting') as 'FIXED' | 'MEMBERS'
    }),
    ...(read('renewalDate') && { renewalDate: read('renewalDate') }),
    ...(form.has('invoicedLater') && { invoicedLater: true })
  }
}
