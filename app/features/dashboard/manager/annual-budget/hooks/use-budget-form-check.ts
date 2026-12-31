import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { budgetProposalFormCheck } from '~/shared/api/generated/operations/budget-proposals/budget-proposal-form-check'
import { isValidMoneyAmount } from '~/shared/lib/money'

// This POST only reads the uploaded proposal. Isolate each result by workbook and raw VND amount.
export function useBudgetFormCheck(attachmentId: string | undefined, amount: string) {
  const [settledAmount, setSettledAmount] = useState(amount)
  useEffect(() => {
    if (amount === settledAmount) return
    const timer = window.setTimeout(() => setSettledAmount(amount), 400)
    return () => window.clearTimeout(timer)
  }, [amount, settledAmount])
  const waiting = amount !== settledAmount
  const query = useQuery({
    queryKey: ['budgetProposalFormCheck', attachmentId, settledAmount],
    enabled: !!attachmentId && !waiting,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (!attachmentId) throw new Error('MISSING_ATTACHMENT')
      const result = await budgetProposalFormCheck(
        {
          attachmentId,
          ...(isValidMoneyAmount(settledAmount) ? { amount: { amount: settledAmount } } : {})
        },
        undefined,
        signal
      )
      if (!result.data) throw new Error('EMPTY_FORM_CHECK')
      return result.data
    }
  })
  const result = attachmentId && !waiting && query.isSuccess && !query.isFetching ? query.data : undefined
  const valid =
    !!result &&
    isValidMoneyAmount(amount) &&
    result.lines.length > 0 &&
    !result.truncated &&
    result.problems.length === 0 &&
    result.linesTotalMinor === amount &&
    result.formTotalMinor === amount
  return { query, waiting, result, valid }
}
