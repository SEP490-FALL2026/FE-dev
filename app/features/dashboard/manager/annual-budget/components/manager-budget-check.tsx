import axios from 'axios'
import { useTranslation } from 'react-i18next'
import type { ProposalFormCheckResponseDtoDataProblemsItem } from '~/shared/api/generated/model/budget-proposals/proposalFormCheckResponseDtoDataProblemsItem'
import { moneyFromMinor } from '~/shared/lib/money'
import { ManagerMoney, ManagerQueryState } from '../../shared/components/manager-api-ui'
import { BUDGET_FORM_PROBLEM } from '../enums/budget-status'
import { budgetAttachmentErrorCode } from '../hooks/budget-file-upload'
import type { useBudgetFormCheck } from '../hooks/use-budget-form-check'
import { ManagerBudgetLines } from './manager-budget-lines'

function WorkbookProblems({
  problems,
  truncated
}: {
  problems: ProposalFormCheckResponseDtoDataProblemsItem[]
  truncated?: boolean
}) {
  const { t: translate } = useTranslation('manager')
  return (
    <div role='alert' className='space-y-2 rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger'>
      <p className='font-medium'>{translate('budgetForm.invalidWorkbook')}</p>
      <ul className='max-h-64 list-disc space-y-2 overflow-auto pl-5 [overflow-wrap:anywhere]'>
        {problems.map((problem, index) => (
          <li key={index}>
            {problem.row != null && translate('budgetForm.problemRow', { row: problem.row })}
            {problem.column && translate('budgetForm.problemColumn', { column: problem.column })}
            {Object.hasOwn(BUDGET_FORM_PROBLEM, problem.kind)
              ? translate(`budgetForm.problems.${problem.kind}`)
              : translate('budgetForm.unknownProblem')}
            {problem.expected != null && (
              <span className='block font-mono tabular-nums'>
                {translate('budgetForm.expected', { value: problem.expected })}
              </span>
            )}
            {problem.actual != null && (
              <span className='block font-mono tabular-nums'>
                {translate('budgetForm.actual', { value: problem.actual })}
              </span>
            )}
          </li>
        ))}
      </ul>
      {truncated && <p>{translate('budgetForm.truncated')}</p>}
    </div>
  )
}

export function ManagerWorkbookError({ error }: { error: unknown }) {
  const code = budgetAttachmentErrorCode(error)
  if (
    code !== 'BUDGET.PROPOSAL_FORM_INVALID' &&
    code !== 'BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID' &&
    code !== 'BUDGET_REVIEW.NEEDS_FORM_INVALID'
  )
    return null
  const details = axios.isAxiosError<{
    error?: { details?: { problems?: ProposalFormCheckResponseDtoDataProblemsItem[]; truncated?: boolean } }
  }>(error)
    ? error.response?.data?.error?.details
    : undefined
  return (
    <WorkbookProblems
      problems={Array.isArray(details?.problems) ? details.problems : []}
      truncated={details?.truncated}
    />
  )
}

export function ManagerBudgetCheck({
  check,
  amount
}: {
  check: ReturnType<typeof useBudgetFormCheck>
  amount: string
}) {
  const { t: translate } = useTranslation('manager')
  const { query, result, valid, waiting } = check
  if (waiting || query.isFetching || query.isPending)
    return (
      <p role='status' className='text-sm'>
        {translate('budgetForm.checking')}
      </p>
    )
  if (!result) return <ManagerQueryState query={query} />
  return (
    <section className='space-y-3 text-sm'>
      {result.problems.length || result.truncated ? (
        <WorkbookProblems problems={result.problems} truncated={result.truncated} />
      ) : (
        <p role='status' className={valid ? 'text-success-ink' : 'text-warning-ink'}>
          {translate(valid ? 'budgetForm.valid' : amount ? 'budgetForm.invalidWorkbook' : 'budgetForm.enterAmount')}
        </p>
      )}
      {result.formTotalMinor !== null && (
        <div className='flex flex-wrap justify-between gap-2'>
          <span>{translate('budgetForm.workbookTotal')}</span>
          <ManagerMoney money={moneyFromMinor(result.formTotalMinor, 'VND')} />
        </div>
      )}
      <ManagerBudgetLines {...result} />
    </section>
  )
}
