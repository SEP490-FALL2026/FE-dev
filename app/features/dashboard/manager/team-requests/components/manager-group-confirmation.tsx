import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { GroupBodyDto } from '~/shared/api/generated/model/group-requests/groupBodyDto'
import { groupRequestCheck } from '~/shared/api/generated/operations/group-requests/group-request-check'
import { ManagerButton, ManagerMoney, ManagerQueryState } from '../../shared/components/manager-api-ui'
import type { ManagerChoice } from '../../shared/components/manager-choice-select'

export function ManagerGroupConfirmation({
  body,
  additionalBodies = [],
  labels = [],
  people,
  blocked,
  busy,
  retrySeconds = 0,
  onConfirm,
  onCancel
}: {
  body: GroupBodyDto
  additionalBodies?: readonly GroupBodyDto[]
  labels?: readonly string[]
  people: readonly ManagerChoice[]
  blocked: boolean
  busy: boolean
  retrySeconds?: number
  onConfirm: () => void
  onCancel: () => void
}) {
  const { t: translate } = useTranslation('manager')
  const bodies = [body, ...additionalBodies]
  const query = useQuery({
    queryKey: ['manager-group-check', bodies],
    queryFn: ({ signal }) => Promise.all(bodies.map((item) => groupRequestCheck(item, undefined, signal))),
    retry: false
  })
  const checks = !query.isError ? query.data?.map((response) => response.data) : undefined
  const eligible =
    checks?.length === bodies.length &&
    checks.every(
      (check, index) =>
        check?.plan.eligible === true &&
        !check.tooManyLines &&
        !check.tooFewLines &&
        !check.termRefusal &&
        check.lines.length === bodies[index].lines.length &&
        check.lines.every(
          (line) => line.ok === true && bodies[index].lines.some((person) => person.employeeId === line.employeeId)
        )
    )
  return (
    <div className='space-y-4'>
      <ManagerQueryState query={query} />
      {checks?.map(
        (check, index) =>
          check && <ManagerGroupCheck key={bodies[index].planId} check={check} people={people} label={labels[index]} />
      )}
      <div className='flex flex-wrap justify-end gap-3'>
        <ManagerButton disabled={busy} onClick={onCancel}>
          {translate('cancel')}
        </ManagerButton>
        <ManagerButton primary busy={busy} disabled={blocked || !eligible || query.isFetching} onClick={onConfirm}>
          {retrySeconds ? translate('retryAfter', { seconds: retrySeconds }) : translate('confirm')}
        </ManagerButton>
      </div>
    </div>
  )
}

function ManagerGroupCheck({
  check,
  people,
  label
}: {
  check: NonNullable<Awaited<ReturnType<typeof groupRequestCheck>>['data']>
  people: readonly ManagerChoice[]
  label?: string
}) {
  const { t: translate } = useTranslation('manager')
  const { t: flow } = useTranslation('requestFlow')
  const { t: employeeTranslate } = useTranslation('employee')
  const failures = new Map<string | null, ManagerChoice[]>()
  for (const line of check?.lines ?? []) {
    if (line.ok) continue
    const person = people.find((choice) => choice.value === line.employeeId) ?? {
      value: line.employeeId,
      label: translate('unknownPerson')
    }
    failures.set(line.reason, [...(failures.get(line.reason) ?? []), person])
  }
  return (
    <div className='space-y-4'>
      {label && <h3 className='font-medium'>{label}</h3>}
      {check && (
        <>
          <ManagerMoney money={check.pricing.amount} />
          {check.tooFewLines && (
            <p role='status' className='text-sm text-warning'>
              {translate('groupMinimum')}
            </p>
          )}
          {check.termRefusal && (
            <p role='status' className='text-sm text-warning'>
              {flow(`termRefusal.${check.termRefusal}`)}
            </p>
          )}
          {!check.plan.eligible && (
            <p className='text-sm text-warning'>
              {employeeTranslate(`eligibility.${check.plan.reason}` as 'eligibility.KIND_NOT_MULTI_SEAT', {
                defaultValue: translate('validation')
              })}
            </p>
          )}
          {Array.from(failures, ([reason, affected]) => (
            <div key={reason ?? 'unknown'} className='space-y-2 border-l border-warning/40 pl-3 text-sm'>
              <p className='text-warning-ink'>
                {employeeTranslate(`eligibility.${reason}` as 'eligibility.ALREADY_ASSIGNED', {
                  defaultValue: translate('validation')
                })}
              </p>
              <ul className='space-y-1'>
                {affected.map((person) => (
                  <li key={person.value} className='break-words'>
                    {person.label}
                    {person.description && <span className='ml-2 text-muted-foreground'>{person.description}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
