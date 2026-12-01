import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions/subscription-get'
import { useLicenseLotGet } from '~/shared/api/generated/operations/license-lots/license-lot-get'
import type { PurchaseInvoiceSubmitBodyDtoLink } from '~/shared/api/generated/model/purchase-invoices'
import { useAccessRequestGet } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { useItWorkAccess } from '../../shared/hooks/use-it-work-access'

export function useInvoiceResponsibility(link: PurchaseInvoiceSubmitBodyDtoLink) {
  const me = useMeGet({ query: { retry: false } })
  const subscription = useSubscriptionGet(link.subscriptionId ?? '', {
    query: { enabled: !!link.subscriptionId, staleTime: 0, retry: false }
  })
  const lot = useLicenseLotGet(link.licenseLotId ?? '', {
    query: { enabled: !!link.licenseLotId, staleTime: 0, retry: false }
  })
  const record = link.subscriptionId ? subscription : link.licenseLotId ? lot : undefined
  const byDepartment = Boolean(link.requestId) || (Boolean(link.licenseLotId) && lot.data?.data?.purpose === 'REQUEST')
  const bySeatPurchaseOnly =
    Boolean(link.seatPurchaseId) && !link.subscriptionId && !link.licenseLotId && !link.requestId
  const requestId = link.requestId ?? lot.data?.data?.requestId ?? ''
  const request = useAccessRequestGet(requestId, {
    query: { enabled: byDepartment && !!requestId, retry: false, staleTime: 0 }
  })
  const requestData = request.data?.data
  const department = requestData && 'request' in requestData ? requestData.request.department : undefined
  const scope = useItWorkAccess(department?.id)
  const responsibleId = record?.data?.data?.responsibleItAdminEmployeeId
  const ready = me.isSuccess && !me.isFetching && (!record || (record.isSuccess && !record.isFetching))
  const canSubmit =
    ready &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    (byDepartment
      ? request.isSuccess && !request.isFetching && scope.canAct
      : bySeatPurchaseOnly
        ? true
        : !!responsibleId && responsibleId === me.data?.data?.employee.id)
  return {
    canSubmit,
    ready: ready && (!byDepartment || (request.isSuccess && scope.ready)),
    responsibleId,
    me,
    subscription,
    lot,
    request,
    scope
  }
}
