import { useId } from 'react'
import { BookOpenCheck, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PolicyStepResponseDtoData } from '~/shared/api/generated/model'
import { InlineMarkdown } from '~/shared/ui/inline-markdown'

export function OptimizationPolicyChecklist({
  policy,
  answers,
  disabled,
  onAnswer,
  onAcknowledge
}: {
  policy: NonNullable<PolicyStepResponseDtoData>
  answers: Record<string, 'YES' | 'NO'>
  disabled: boolean
  onAnswer: (code: string, answer: 'YES' | 'NO') => void
  onAcknowledge: (checked: boolean) => void
}) {
  const { t: translate } = useTranslation('itOptimization')
  const id = useId()
  const questions = policy.step.checklist.filter((item) => item.check === 'PERSON')
  const allYes = questions.every((item) => answers[item.code] === 'YES')

  return (
    <fieldset disabled={disabled} className='min-w-0 overflow-hidden rounded-lg border border-border'>
      <legend className='sr-only'>{translate('policyTitle')}</legend>
      <div className='space-y-2 border-b border-border bg-primary-soft/50 p-4'>
        <p className='flex items-center gap-2 text-sm font-semibold text-primary-ink'>
          <BookOpenCheck aria-hidden strokeWidth={1.5} className='size-5 shrink-0' />
          {translate('policyTitle')}
        </p>
        <p className='text-sm font-medium [overflow-wrap:anywhere]'>{policy.step.title}</p>
        <p className='text-xs text-muted-foreground'>
          {translate('policyVersion', { code: policy.policyCode, version: policy.versionNumber })}
        </p>
      </div>
      <ol className='divide-y divide-border/60'>
        {policy.step.checklist.map((item, index) => (
          <li key={item.code} className='space-y-3 p-4'>
            <div className='flex items-start gap-2.5'>
              <span className='grid size-5 shrink-0 place-items-center rounded bg-surface-subtle text-xs font-medium text-muted-foreground tabular-nums'>
                {index + 1}
              </span>
              <InlineMarkdown text={item.text} className='min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere]' />
            </div>
            {item.check === 'PERSON' ? (
              <div role='radiogroup' aria-label={item.text} className='flex gap-2 pl-7'>
                {(['YES', 'NO'] as const).map((answer) => (
                  <label
                    key={answer}
                    className='flex min-h-11 min-w-20 cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-3 text-sm transition-colors duration-150 hover:bg-surface-subtle has-[:checked]:border-primary/40 has-[:checked]:bg-primary-soft has-[:checked]:text-primary-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary'
                  >
                    <input
                      type='radio'
                      name={`${id}-${item.code}`}
                      value={answer}
                      checked={answers[item.code] === answer}
                      onChange={() => onAnswer(item.code, answer)}
                      className='size-3.5 accent-primary'
                    />
                    {translate(answer === 'YES' ? 'yes' : 'no')}
                  </label>
                ))}
              </div>
            ) : (
              <p className='flex items-center gap-1.5 pl-7 text-xs text-muted-foreground'>
                <ShieldCheck aria-hidden strokeWidth={1.5} className='size-3.5 shrink-0' />
                {translate('systemCheck')}
              </p>
            )}
          </li>
        ))}
      </ol>
      {questions.length > 0 && (
        <div className='border-t border-border bg-surface-subtle/50 p-4'>
          <label className='flex min-h-11 cursor-pointer items-center gap-3 rounded-md p-2 text-sm font-medium transition-colors duration-150 hover:bg-primary-soft/60 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary'>
            <input
              type='checkbox'
              className='size-4 shrink-0 cursor-pointer rounded border-border accent-primary'
              checked={allYes}
              onChange={(event) => onAcknowledge(event.target.checked)}
            />
            <span>{translate('answerAllYes')}</span>
          </label>
        </div>
      )}
    </fieldset>
  )
}
