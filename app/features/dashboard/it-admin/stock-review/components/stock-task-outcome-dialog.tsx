import { useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { toast } from 'sonner'
import type { StockIdleTaskListResponseDtoDataItemsItem } from '~/shared/api/generated/model/stock-idle-tasks'
import { getMeGetQueryKey } from '~/shared/api/generated/operations/me/me-get'
import { getStockIdleTaskListQueryKey } from '~/shared/api/generated/operations/stock-idle-tasks/stock-idle-task-list'
import { useStockIdleTaskOutcome } from '~/shared/api/generated/operations/stock-idle-tasks/stock-idle-task-outcome'
import { getStockReviewListQueryKey } from '~/shared/api/generated/operations/stock-reviews/stock-review-list'
import { recordAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { getItError } from '../../shared/hooks/it-errors'
import { StockTaskOutcome } from '../enums/stock-task-outcome'
import { StockTaskState } from '../enums/stock-task-state'
import { stockTaskQuery } from '../stock-task-query'
import { StockTaskResult } from './stock-task-result'

export function StockTaskOutcomeDialog({
  task,
  employeeId,
  onClose
}: {
  task: StockIdleTaskListResponseDtoDataItemsItem
  employeeId: string | undefined
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itStock')
  const { t: translateIt } = useTranslation('itAdmin')
  const client = useQueryClient()
  const mutation = useStockIdleTaskOutcome({ mutation: { retry: false } })
  const writeInFlight = useRef(false)
  const [outcome, setOutcome] = useState<StockTaskOutcome>()
  const [note, setNote] = useState('')
  const [invalidOutcome, setInvalidOutcome] = useState(false)
  const [noteError, setNoteError] = useState<'note' | 'noteRejected'>()
  const [recheck, setRecheck] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [checking, setChecking] = useState(false)
  const [current, setCurrent] = useState<StockIdleTaskListResponseDtoDataItemsItem>(task)
  const toastId = `stock-task-outcome-${task.id}`
  const canSubmit = !!employeeId && current.assignee?.employeeId === employeeId && current.state === StockTaskState.OPEN

  async function refreshLists() {
    await Promise.all([
      client.invalidateQueries({ queryKey: getStockIdleTaskListQueryKey() }),
      client.invalidateQueries({ queryKey: getStockReviewListQueryKey() })
    ])
  }

  async function checkStatus() {
    setChecking(true)
    try {
      const fresh = await client.fetchQuery({
        ...stockTaskQuery(task.id, { month: task.month, mine: 'false' }),
        staleTime: 0
      })
      if (fresh) setCurrent(fresh)
      if (!fresh || fresh.state !== StockTaskState.OPEN || fresh.assignee?.employeeId !== employeeId) setBlocked(true)
      setRecheck(false)
      if (!fresh) toast.error(translate('error.notFound'), { id: toastId })
      await refreshLists()
    } catch {
      toast.error(translate('error.refreshFailed'), { id: toastId })
    } finally {
      setChecking(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (writeInFlight.current || !canSubmit || blocked || recheck) return
    const trimmedNote = note.trim()
    setInvalidOutcome(!outcome)
    setNoteError(trimmedNote.length < 1 || trimmedNote.length > 1000 ? 'note' : undefined)
    if (!outcome || !trimmedNote || trimmedNote.length > 1000) return
    writeInFlight.current = true
    try {
      const response = await mutation.mutateAsync({ id: task.id, data: { outcome, note: trimmedNote } })
      if (!response.success || response.data?.state !== StockTaskState.DONE) {
        setRecheck(true)
        toast.error(translate('error.unknownOutcome'), { id: toastId })
        return
      }
      toast.success(translate('saved'), { id: toastId })
      setBlocked(true)
      await refreshLists()
      onClose()
    } catch (error) {
      recordAdminRetryDelay(client, error)
      const failure = getItError(error)
      if (failure.code === 'STOCK_IDLE_TASK.ALREADY_DONE' || failure.key === 'conflict') {
        setBlocked(true)
        setRecheck(true)
        toast.error(translate('error.alreadyDone'), { id: toastId })
        await checkStatus()
      } else if (failure.key === 'forbidden' || failure.key === 'missing') {
        setBlocked(true)
        const key =
          failure.code === 'STOCK_IDLE_TASK.NOT_ASSIGNEE'
            ? 'notAssignee'
            : failure.key === 'missing'
              ? 'notFound'
              : 'forbidden'
        toast.error(translate(`error.${key}`), { id: toastId })
        if (failure.key === 'forbidden') void client.invalidateQueries({ queryKey: getMeGetQueryKey() })
        await refreshLists()
      } else if (failure.key === 'validation') {
        const details = axios.isAxiosError<{
          error?: { details?: { field?: string; issues?: { path?: string[] }[] } }
        }>(error)
          ? error.response?.data?.error?.details
          : undefined
        const fields = [details?.field, ...(details?.issues?.map((issue) => issue.path?.at(-1)) ?? [])]
        if (fields.includes('outcome')) setInvalidOutcome(true)
        if (fields.includes('note')) setNoteError('noteRejected')
        if (!fields.includes('outcome') && !fields.includes('note')) {
          toast.error(translateIt('errors.validation'), { id: toastId })
        }
      } else if (failure.key === 'unknownOutcome') {
        setRecheck(true)
        toast.error(translate('error.unknownOutcome'), { id: toastId })
      } else {
        toast.error(translateIt(`errors.${failure.key}`), { id: toastId })
      }
    } finally {
      writeInFlight.current = false
    }
  }

  return (
    <ItFormDialog
      title={translate('record')}
      pending={mutation.isPending || checking}
      submitDisabled={!canSubmit || blocked || recheck}
      submitLabel={translate('save')}
      onClose={onClose}
      onSubmit={(event) => void submit(event)}
    >
      {current.state === StockTaskState.DONE ? (
        <StockTaskResult task={current} />
      ) : (
        <>
          <p className='text-sm text-muted-foreground'>{translate('outcomeHint')}</p>
          <ItChoiceSelect
            label={translate('outcome')}
            value={outcome ?? ''}
            options={Object.values(StockTaskOutcome).map((value) => ({ value, label: translate(`outcomes.${value}`) }))}
            onChange={(value) => {
              setOutcome(Object.values(StockTaskOutcome).find((option) => option === value))
              setInvalidOutcome(false)
            }}
            hint={invalidOutcome ? translate('error.outcome') : undefined}
            required
            disabled={blocked}
          />
          <ItField
            label={translate('note')}
            hint={translate('noteHint')}
            error={noteError && translate(`error.${noteError}`)}
          >
            <textarea
              className={`${itInputClass} min-h-28 resize-y py-2`}
              value={note}
              required
              readOnly={blocked}
              onChange={(event) => {
                setNote(event.target.value)
                setNoteError(undefined)
              }}
            />
          </ItField>
          {recheck && (
            <button className={`${itButtonClass} justify-self-start`} type='button' onClick={() => void checkStatus()}>
              {translate('error.refresh')}
            </button>
          )}
        </>
      )}
    </ItFormDialog>
  )
}
