import { useTranslation } from 'react-i18next'
import type { ProposalFormCheckResponseDtoData } from '~/shared/api/generated/model/budget-proposals/proposalFormCheckResponseDtoData'
import { moneyFromMinor } from '~/shared/lib/money'
import { ManagerMoney } from '../../shared/components/manager-api-ui'

type FormLines = Pick<NonNullable<ProposalFormCheckResponseDtoData>, 'lines' | 'linesTotalMinor'>

export function ManagerBudgetLines({ lines, linesTotalMinor }: FormLines) {
  const { t: translate } = useTranslation('manager')
  if (!lines.length) return null
  return (
    <details className='min-w-0 rounded-md border border-border/60 bg-background text-sm'>
      <summary className='min-h-11 cursor-pointer px-3 py-3 font-medium'>
        {translate('budgetForm.lines', { count: lines.length })}
        <span className='block text-right font-mono tabular-nums'>
          <ManagerMoney money={moneyFromMinor(linesTotalMinor, 'VND')} />
        </span>
      </summary>
      <ol className='max-h-96 divide-y divide-border/60 overflow-auto border-t border-border/60'>
        {lines.map((line) => (
          <li key={line.row} className='space-y-2 p-3 [overflow-wrap:anywhere]'>
            <div className='flex flex-wrap items-baseline justify-between gap-2'>
              <span className='font-medium'>
                {[translate('budgetForm.row', { row: line.row }), line.software, line.plan].filter(Boolean).join(' · ')}
              </span>
              <span className='ml-auto text-right font-mono tabular-nums'>
                <ManagerMoney money={moneyFromMinor(line.amountMinor, 'VND')} />
              </span>
            </div>
            <div className='flex flex-wrap justify-end gap-2 text-right font-mono text-xs tabular-nums text-muted-foreground'>
              <span>{translate('budgetForm.quantity', { seats: line.seats, months: line.months })}</span>
              <ManagerMoney money={moneyFromMinor(line.monthlyPriceMinor, 'VND')} />
            </div>
            <p className='whitespace-pre-wrap text-muted-foreground'>{line.reason}</p>
          </li>
        ))}
      </ol>
    </details>
  )
}
