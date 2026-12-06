import { useSearchParams } from 'react-router'
import { InvoiceTaskState } from '../enums/invoice-task-state'
import { InvoiceTaskSource } from '../enums/invoice-task-source'

export function useInvoiceTaskNavigation() {
  const [params, setParams] = useSearchParams()
  const pageValue = Number(params.get('page') ?? 1)
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1
  const overdue = (['true', 'false'] as const).find((value) => value === params.get('taskOverdue'))
  const stateValue = params.get('taskState')
  const state =
    overdue === 'true'
      ? InvoiceTaskState.OPEN
      : (Object.values(InvoiceTaskState).find((value) => value === stateValue) ??
        (stateValue === 'ALL' ? undefined : InvoiceTaskState.OPEN))
  const source = Object.values(InvoiceTaskSource).find((value) => value === params.get('taskSource'))
  function update(values: Record<string, string | undefined>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }
  return { page, state, source, overdue, selectedId: params.get('invoiceTaskId'), update }
}
