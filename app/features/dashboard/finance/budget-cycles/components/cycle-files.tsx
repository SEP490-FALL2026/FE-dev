import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CycleDetailResponseDtoData } from '~/shared/api/generated/model/budget-cycles'
import {
  getBudgetCycleGetQueryKey,
  getBudgetCyclePackageQueryKey,
  useBudgetCycleCeilingDocumentAiCheck
} from '~/shared/api/generated/operations/budget-cycles'
import {
  budgetCycleCeilingTemplate,
  budgetCycleFormTemplate,
  useBudgetCycleCeilingDocumentCheck
} from '~/shared/api/generated/operations/budget-versions'
import {
  getBudgetCycleAttachmentListQueryKey,
  useBudgetAttachmentLink,
  useBudgetCycleAttachmentList,
  useBudgetCycleAttachmentRemove
} from '~/shared/api/generated/operations/budgets'
import { useBudgetAttachmentUpload } from '../../annual-budget/hooks/use-budget-attachment-upload'
import { FinanceButton, FinancePagination, FinanceQueryState, FinanceSection } from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatMoney } from '../../shared/finance-money'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { AdminFormDialog } from '~/shared/ui/form-dialog'

const workbookType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export function CycleFiles({ cycle }: { cycle: NonNullable<CycleDetailResponseDtoData> }) {
  const { t, i18n } = useTranslation('financeBudget')
  const { year, ceilingDocument } = cycle
  const locked = cycle.status === 'LOCKED'
  const [page, setPage] = useState(1)
  const [removingId, setRemovingId] = useState<string>()
  const query = useBudgetCycleAttachmentList(year, { page, pageSize: 20 })
  const files = query.data?.data
  const keys = [
    getBudgetCycleAttachmentListQueryKey(year),
    getBudgetCycleGetQueryKey(year),
    getBudgetCyclePackageQueryKey(year)
  ]
  const feedback = useFinanceFeedback(keys)
  const link = useBudgetAttachmentLink({
    mutation: {
      onError: feedback.onError,
      onSuccess: ({ data }) => {
        if (data?.url) window.open(data.url, '_blank', 'noopener,noreferrer')
      }
    }
  })
  const remove = useBudgetCycleAttachmentRemove({ mutation: useFinanceFeedback(keys, () => setRemovingId(undefined)) })
  const checkWorkbook = useBudgetCycleCeilingDocumentCheck({ mutation: feedback })
  const checkPdf = useBudgetCycleCeilingDocumentAiCheck({ mutation: feedback })
  const { upload, uploadingName } = useBudgetAttachmentUpload({ year }, keys)
  const busy = !!uploadingName || remove.isPending || checkWorkbook.isPending || checkPdf.isPending
  const download = useMutation({
    mutationFn: async (purpose: 'CEILING' | 'FORM') => {
      const blob = await (purpose === 'CEILING' ? budgetCycleCeilingTemplate(year) : budgetCycleFormTemplate(year))
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = purpose === 'CEILING' ? 'BM-13.xlsx' : 'BM-12.xlsx'
      anchor.click()
      URL.revokeObjectURL(url)
    },
    onError: feedback.onError
  })
  const xlsx = ceilingDocument?.xlsx
  const pdf = ceilingDocument?.pdf
  const money = (amount: string) => formatMoney({ amount, currency: cycle.annualCeiling.currency }, i18n.language)

  return (
    <FinanceSection title={t('cycleFiles.title')}>
      <div className='flex flex-wrap gap-2'>
        <FinanceButton disabled={download.isPending} onClick={() => download.mutate('CEILING')}>
          {t('cycleFiles.downloadCeiling')}
        </FinanceButton>
        <FinanceButton disabled={download.isPending} onClick={() => download.mutate('FORM')}>
          {t('cycleFiles.downloadForm')}
        </FinanceButton>
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        {(['CEILING', 'FORM'] as const).map(
          (purpose) =>
            (purpose === 'FORM' || !locked) && (
              <label key={purpose} className='grid min-w-0 gap-1.5 text-sm'>
                {t(`cycleFiles.upload.${purpose}`)}
                <input
                  className='min-w-0 text-sm file:me-2 file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-2'
                  type='file'
                  accept={purpose === 'CEILING' ? '.xlsx,.pdf' : '.xlsx'}
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (file) void upload(file, purpose)
                  }}
                />
                {purpose === 'CEILING' && (
                  <span className='text-xs text-muted-foreground'>{t('cycleFiles.ceilingWorkbookHint')}</span>
                )}
              </label>
            )
        )}
      </div>
      {uploadingName && (
        <p role='status' className='text-sm'>
          {t('attachments.uploading')} {uploadingName}
        </p>
      )}
      <FinanceQueryState query={query}>
        <FinanceTable
          items={files?.items ?? []}
          rowKey={(file) => file.id}
          columns={[
            { key: 'name', label: t('cycleFiles.fileName'), render: (file) => file.fileName },
            { key: 'purpose', label: t('cycleFiles.type'), render: (file) => t(`cycleFiles.purpose.${file.purpose}`) },
            { key: 'status', label: t('fields.state'), render: (file) => t(`cycleFiles.status.${file.status}`) },
            {
              key: 'actions',
              label: t('cycleFiles.actions'),
              actions: true,
              render: (file) =>
                file.status === 'ATTACHED' && (
                  <div className='flex flex-wrap justify-end gap-2'>
                    <FinanceButton
                      variant='ghost'
                      disabled={link.isPending}
                      onClick={() => link.mutate({ id: file.id })}
                    >
                      {t('attachments.downloadShort')}
                    </FinanceButton>
                    {file.purpose === 'CEILING' && file.contentType === workbookType && (
                      <FinanceButton
                        disabled={busy}
                        pending={checkWorkbook.isPending}
                        onClick={() => checkWorkbook.mutate({ year })}
                      >
                        {t('cycleFiles.checkWorkbook')}
                      </FinanceButton>
                    )}
                    {file.purpose === 'CEILING' && file.contentType === 'application/pdf' && (
                      <FinanceButton
                        disabled={busy}
                        pending={checkPdf.isPending}
                        onClick={() => checkPdf.mutate({ year })}
                      >
                        {t('cycleFiles.checkPdf')}
                      </FinanceButton>
                    )}
                    {(!locked || file.purpose === 'FORM') && (
                      <FinanceButton variant='ghost' disabled={busy} onClick={() => setRemovingId(file.id)}>
                        {t('attachments.confirmRemove')}
                      </FinanceButton>
                    )}
                  </div>
                )
            }
          ]}
        />
        <FinancePagination pagination={files?.pagination} onPageChange={setPage} />
      </FinanceQueryState>
      {xlsx && !xlsx.unreadable && (
        <p className='text-sm'>
          {t('cycleFiles.xlsxResult', {
            year: xlsx.year,
            ceiling: money(xlsx.ceilingMinor),
            reserve: money(xlsx.reserveMinor)
          })}
        </p>
      )}
      {pdf && (
        <div className='space-y-1 text-sm'>
          <p>
            {t('cycleFiles.pdfResult')}
            {pdf.providerMode === 'SIMULATED' && ` · ${t('cycleFiles.simulated')}`}
          </p>
          {!pdf.unreadable && (
            <ul className='list-inside list-disc'>
              <li>
                {t('fields.year')} · {pdf.year.value ?? t('formCheck.unknownValue')} ·{' '}
                {t(`cycleFiles.pdfStatus.${pdf.year.status}`)}
              </li>
              <li>
                {t('budgetCycle.annualCeiling')} ·{' '}
                {pdf.ceilingAmountMinor.value === null
                  ? t('formCheck.unknownValue')
                  : money(pdf.ceilingAmountMinor.value)}{' '}
                · {t(`cycleFiles.pdfStatus.${pdf.ceilingAmountMinor.status}`)}
              </li>
              <li>
                {t('cycleFiles.signedOn')} · {pdf.signedOn.value ?? t('formCheck.unknownValue')} ·{' '}
                {t(`cycleFiles.pdfStatus.${pdf.signedOn.status}`)}
              </li>
            </ul>
          )}
        </div>
      )}
      {!!ceilingDocument?.warnings.length && (
        <ul className='list-inside list-disc text-sm text-warning-ink'>
          {ceilingDocument.warnings.map((warning) => (
            <li key={warning.code}>
              {t(`cycleFiles.warnings.${warning.code}`)}
              {warning.expected !== null && warning.actual !== null && ` · ${t('cycleFiles.comparison', warning)}`}
            </li>
          ))}
        </ul>
      )}
      {removingId && (
        <AdminFormDialog
          title={t('attachments.removeTitle')}
          danger
          pending={remove.isPending}
          submitLabel={t('attachments.confirmRemove')}
          onClose={() => setRemovingId(undefined)}
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy) remove.mutate({ id: removingId, year })
          }}
        >
          <p className='text-sm'>{t('cycleFiles.removeHint')}</p>
        </AdminFormDialog>
      )}
    </FinanceSection>
  )
}
