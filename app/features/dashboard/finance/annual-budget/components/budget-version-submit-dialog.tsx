import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  useBudgetVersionFormCheck,
  useBudgetVersionSend,
  budgetVersionFormTemplate
} from '~/shared/api/generated/operations/budget-versions'
import {
  budgetCycleAttachmentList,
  budgetVersionAttachmentList,
  getBudgetCycleAttachmentListQueryKey,
  getBudgetVersionAttachmentListQueryKey
} from '~/shared/api/generated/operations/budgets'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceButton, FinanceField, FinanceQueryState, financeInputClass } from '../../shared/components/finance-ui'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { useFinanceRetry } from '../../shared/hooks/use-finance-retry'
import { allPagesSize, readAllPages } from '../../shared/read-all-pages'
import { budgetQueryKeys } from '../budget-query-keys'

const workbookType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const isWorkbook = (file: { status: string; contentType: string }) =>
  file.status === 'ATTACHED' && file.contentType === workbookType

export function BudgetVersionSubmitDialog({
  id,
  year,
  proposalId,
  enabled,
  onClose
}: {
  id: string
  year: number
  proposalId?: string
  enabled: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('financeBudget')
  const [selectedId, setSelectedId] = useState('')
  const retrySeconds = useFinanceRetry()
  const feedback = useFinanceFeedback(budgetQueryKeys(id, proposalId), onClose)
  const checkFeedback = useFinanceFeedback([])
  const send = useBudgetVersionSend({ mutation: feedback })
  const check = useBudgetVersionFormCheck({ mutation: { onError: checkFeedback.onError } })
  const versionFiles = useQuery({
    queryKey: [...getBudgetVersionAttachmentListQueryKey(id), 'all'],
    queryFn: ({ signal }) =>
      readAllPages((page) => budgetVersionAttachmentList(id, { page, pageSize: allPagesSize }, undefined, signal))
  })
  const cycleFiles = useQuery({
    queryKey: [...getBudgetCycleAttachmentListQueryKey(year), 'all'],
    queryFn: ({ signal }) =>
      readAllPages((page) => budgetCycleAttachmentList(year, { page, pageSize: allPagesSize }, undefined, signal))
  })
  const template = useMutation({
    mutationFn: async () => {
      const url = URL.createObjectURL(await budgetVersionFormTemplate(id))
      const link = document.createElement('a')
      link.href = url
      link.download = 'BM-12.xlsx'
      link.click()
      URL.revokeObjectURL(url)
    },
    onError: checkFeedback.onError
  })
  const ownFiles = versionFiles.data?.items.filter(isWorkbook) ?? []
  const sharedFiles = cycleFiles.data?.items.filter((file) => file.purpose === 'FORM' && isWorkbook(file)) ?? []
  const formAttachmentId = [...ownFiles, ...sharedFiles].some((file) => file.id === selectedId) ? selectedId : ''
  const result = check.variables?.data.formAttachmentId === formAttachmentId ? check.data?.data : undefined
  const verified = !!result && !result.truncated && result.problems.length === 0
  const pending = check.isPending || send.isPending
  const disabled = !enabled || !formAttachmentId || pending || retrySeconds > 0

  return (
    <AdminFormDialog
      title={t('actions.send')}
      pending={pending}
      submitDisabled={disabled || !verified}
      submitLabel={t('actions.confirmSend')}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!disabled && verified) send.mutate({ id, data: { formAttachmentId } })
      }}
    >
      <p className='text-sm'>{t('formCheck.hint')}</p>
      <FinanceButton pending={template.isPending} onClick={() => template.mutate()}>
        {t('formCheck.download')}
      </FinanceButton>
      <FinanceQueryState query={versionFiles}>{null}</FinanceQueryState>
      <FinanceQueryState query={cycleFiles}>{null}</FinanceQueryState>
      <FinanceField label={t('formCheck.file')} required>
        <select
          className={financeInputClass}
          value={formAttachmentId}
          disabled={pending}
          onChange={(event) => {
            setSelectedId(event.target.value)
            check.reset()
          }}
        >
          <option value=''>{t('formCheck.select')}</option>
          <optgroup label={t('formCheck.versionFiles')}>
            {ownFiles.map((file) => (
              <option key={file.id} value={file.id}>
                {file.fileName}
              </option>
            ))}
          </optgroup>
          <optgroup label={t('formCheck.cycleFiles')}>
            {sharedFiles.map((file) => (
              <option key={file.id} value={file.id}>
                {file.fileName}
              </option>
            ))}
          </optgroup>
        </select>
      </FinanceField>
      <FinanceButton
        pending={check.isPending}
        disabled={disabled}
        onClick={() =>
          check.mutate(
            { id, data: { formAttachmentId } },
            {
              onSuccess: ({ data }) => {
                if (data && !data.truncated && !data.problems.length) toast.success(t('formCheck.valid'))
              }
            }
          )
        }
      >
        {t('formCheck.check')}
      </FinanceButton>
      {result && (result.truncated || result.problems.length > 0 || result.warnings.length > 0) && (
        <div className='space-y-2 text-sm' role='status'>
          {result.truncated && <p>{t('formCheck.truncated')}</p>}
          <ul className='list-inside list-disc text-danger-ink'>
            {result.problems.map((problem, index) => (
              <li key={index}>
                {t('formCheck.problem', {
                  kind: t(`formCheck.problemKinds.${problem.kind}`, { defaultValue: problem.kind }),
                  row: problem.row ?? t('formCheck.unknownValue'),
                  column: problem.column ?? t('formCheck.unknownValue'),
                  expected: problem.expected ?? t('formCheck.unknownValue'),
                  actual: problem.actual ?? t('formCheck.unknownValue')
                })}
              </li>
            ))}
          </ul>
          <ul className='list-inside list-disc text-warning-ink'>
            {result.warnings.map((warning, index) => (
              <li key={index}>
                {t(`formCheck.warningKinds.${warning.code}`, { defaultValue: warning.code })}
                {warning.lineCode && <span> · {warning.lineCode}</span>}
                {warning.reason && <span> · {warning.reason}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </AdminFormDialog>
  )
}
