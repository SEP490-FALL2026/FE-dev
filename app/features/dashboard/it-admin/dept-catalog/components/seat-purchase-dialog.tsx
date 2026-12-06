import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import {
  grantQueueList,
  getGrantQueueListQueryKey
} from '~/shared/api/generated/operations/grant-queue/grant-queue-list'
import { provisioningTaskGet } from '~/shared/api/generated/operations/provisioning-tasks'
import { useSubscriptionLineSeatPurchase } from '~/shared/api/generated/operations/subscription-lines'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import type { SeatPurchaseResponseDtoData } from '~/shared/api/generated/model/subscription-lines'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { useSubscriptionLineFeedback } from '../hooks/use-subscription-line-feedback'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { InvoiceSourceLink } from '../../shared/components/invoice-source-link'
import { SeatPurchasePeople } from './seat-purchase-people'
import { SEAT_PURCHASE_MODE, type SeatPurchaseMode } from '../enums/seat-purchase-mode'

export function SeatPurchaseDialog({
  subscription,
  lineId,
  onClose
}: {
  subscription: NonNullable<SubscriptionResponseDtoData>
  lineId: string
  onClose: () => void
}) {
  const upload = useItEvidenceUpload('SEAT_CHANGE_EVIDENCE')
  const { t } = useTranslation('itInventory')
  const { formatDate } = useWorkspaceFormat()
  const me = useMeGet()
  const actor = me.data?.data?.employee.id
  const line = subscription.lines.find((item) => item.id === lineId)
  const [selected, setSelected] = useState<string[]>([])
  const [mode, setMode] = useState<SeatPurchaseMode>(SEAT_PURCHASE_MODE.STANDARD)
  const [selectionReset, setSelectionReset] = useState(false)
  const [tierSeats, setTierSeats] = useState('')
  const [sourceLine, setSourceLine] = useState('')
  const [result, setResult] = useState<SeatPurchaseResponseDtoData>()
  const submitting = useRef(false)
  const [checking, setChecking] = useState(false)
  const candidates = useQuery({
    queryKey: [...getGrantQueueListQueryKey({ planId: line?.plan.id }), 'seat-purchase', actor],
    enabled: !!line && !!actor && me.data?.data?.roles.includes('IT_ADMIN') === true,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const items = []
      for (let page = 1, pages = 1; page <= pages; page++) {
        const response = await grantQueueList({ planId: line?.plan.id, page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing pending grant page')
        for (const item of response.data.items) {
          if (!item.execution || !['QUEUED', 'IN_PROGRESS'].includes(item.execution.status)) continue
          const card = await provisioningTaskGet(item.execution.taskId, undefined, signal)
          const task = card.data?.task
          if (
            task &&
            !task.awaitingItAdmin &&
            task.actingItAdmins.some((admin) => admin.id === actor) &&
            task.kind === 'GRANT' &&
            ['QUEUED', 'IN_PROGRESS'].includes(task.status)
          )
            items.push(item)
        }
        pages = response.data.pagination.totalPages
      }
      return items
    }
  })
  const feedback = useSubscriptionLineFeedback(subscription.id, lineId)
  const mutation = useSubscriptionLineSeatPurchase({
    mutation: {
      ...feedback,
      onError: async (error) => {
        upload.reject(error)
        await feedback.onError(error)
      },
      retry: false,
      onSuccess: async (response) => {
        setResult(response.data)
        await feedback.onSuccess()
      }
    }
  })
  const tierValid = /^\d+$/.test(tierSeats.trim()) && Number(tierSeats) >= 1 && Number(tierSeats) <= 10000
  const sourceValid = subscription.lines.some((item) => item.id === sourceLine && item.id !== lineId && !item.closedOn)
  const valid =
    !result &&
    me.isSuccess &&
    !me.isFetching &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    candidates.isSuccess &&
    !candidates.isFetching &&
    selected.length > 0 &&
    selected.length <= 50 &&
    selected.every((key) =>
      candidates.data.some((item) => `${item.requestId}:${item.beneficiary.employeeId}` === key)
    ) &&
    (mode === SEAT_PURCHASE_MODE.STANDARD || selected.length === 1) &&
    (mode !== SEAT_PURCHASE_MODE.TIER || tierValid) &&
    (mode !== SEAT_PURCHASE_MODE.REPLACE || sourceValid) &&
    subscription.status === 'ACTIVE' &&
    subscription.seatCounting === 'FIXED' &&
    !!line &&
    !line.closedOn
  return (
    <ItFormDialog
      wide
      title={t('buySeats')}
      onClose={onClose}
      pending={checking || mutation.isPending || upload.pending}
      submitDisabled={!valid || !upload.ready}
      onSubmit={async (event) => {
        event.preventDefault()
        if (!valid || !upload.ready || submitting.current || mutation.isPending) return
        const form = new FormData(event.currentTarget)
        submitting.current = true
        setChecking(true)
        try {
          const fresh = await candidates.refetch()
          if (
            fresh.isError ||
            !selected.every((key) =>
              fresh.data?.some((item) => `${item.requestId}:${item.beneficiary.employeeId}` === key)
            )
          )
            return
          const items =
            fresh.data
              ?.filter((item) => selected.includes(`${item.requestId}:${item.beneficiary.employeeId}`))
              .map((item) => ({
                requestId: item.requestId,
                beneficiaryEmployeeId: item.beneficiary.employeeId,
                ...(item.execution ? { taskId: item.execution.taskId } : {})
              })) ?? []
          const purchasedOn = String(form.get('purchasedOn') ?? '')
          const tierStepSeats = Number(form.get('tierStepSeats'))
          const replacesFromLineId = String(form.get('replacesFromLineId') ?? '')
          if (
            !items.length ||
            !purchasedOn ||
            (mode === SEAT_PURCHASE_MODE.TIER &&
              (!Number.isInteger(tierStepSeats) || tierStepSeats < 1 || tierStepSeats > 10000)) ||
            (mode === SEAT_PURCHASE_MODE.REPLACE &&
              !subscription.lines.some(
                (item) => item.id === replacesFromLineId && item.id !== lineId && !item.closedOn
              ))
          )
            return
          await mutation
            .mutateAsync({
              id: lineId,
              data: {
                evidenceDocumentIds: upload.ids,
                items,
                purchasedOn,
                ...(mode === SEAT_PURCHASE_MODE.TIER ? { tierStepSeats } : {}),
                ...(mode === SEAT_PURCHASE_MODE.REPLACE ? { replacesFromLineId } : {})
              }
            })
            .catch(() => undefined)
        } finally {
          submitting.current = false
          setChecking(false)
        }
      }}
    >
      {result ? (
        <section role='status' data-seat-purchase-id={result.id} className='space-y-2'>
          <p>{t('purchaseSaved', { code: result.code })}</p>
          <InvoiceSourceLink link={{ subscriptionId: subscription.id, seatPurchaseId: result.id }} />
          <p>
            {t('invoiceDue')}: {result.invoiceDueOn ? formatDate(result.invoiceDueOn) : t('invoiceNone')}
          </p>
        </section>
      ) : (
        <>
          <p className='text-sm text-muted-foreground'>{t('purchaseHint')}</p>
          <ItEvidenceUpload upload={upload} disabled={checking || mutation.isPending} />
          <ItField label={t('purchasedOn')}>
            <ItDateInput
              name='purchasedOn'
              required
              min={subscription.startDate ?? undefined}
              className={itInputClass}
            />
          </ItField>
          <ItChoiceSelect
            label={t('purchaseMode')}
            value={mode}
            options={Object.values(SEAT_PURCHASE_MODE).map((value) => ({ value, label: t(`modes.${value}`) }))}
            onChange={(value) => {
              const next = Object.values(SEAT_PURCHASE_MODE).find((item) => item === value)
              if (!next || next === mode) return
              if (next !== SEAT_PURCHASE_MODE.STANDARD && selected.length > 1) {
                setSelected([])
                setSelectionReset(true)
              } else setSelectionReset(false)
              setMode(next)
            }}
          />
          {mode === SEAT_PURCHASE_MODE.TIER && (
            <ItField label={t('tier')}>
              <input
                name='tierStepSeats'
                value={tierSeats}
                onChange={(event) => setTierSeats(event.target.value)}
                type='number'
                min={1}
                max={10000}
                step={1}
                required
                className={itInputClass}
              />
            </ItField>
          )}
          {mode === SEAT_PURCHASE_MODE.REPLACE && (
            <ItChoiceSelect
              label={t('sourceLine')}
              name='replacesFromLineId'
              required
              value={sourceLine}
              options={subscription.lines
                .filter((item) => item.id !== lineId && !item.closedOn)
                .map((item) => ({ value: item.id, label: item.plan.name }))}
              onChange={setSourceLine}
            />
          )}
          <SeatPurchasePeople
            query={candidates}
            mode={mode}
            selected={selected}
            selectionReset={selectionReset}
            onSelect={(keys) => {
              setSelected(keys)
              setSelectionReset(false)
            }}
          />
        </>
      )}
    </ItFormDialog>
  )
}
