import { useCallback, useRef, useState } from 'react'
import { FilePlus2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GroupBodyDto } from '~/shared/api/generated/model/group-requests/groupBodyDto'
import { termMonthsPayload } from '~/entities/request/term-months'
import { Dialog } from '../../../dashboard-ui'
import { ManagerPageHeader } from '../../shared/components/manager-page-header'
import { ManagerPeoplePicker } from '../../shared/components/manager-people-picker'
import type { ManagerChoice } from '../../shared/components/manager-choice-select'
import {
  ManagerActionState,
  ManagerButton,
  ManagerField,
  ManagerFormErrors,
  ManagerSection,
  managerInputClass
} from '../../shared/components/manager-api-ui'
import { ManagerGroupConfirmation } from '../components/manager-group-confirmation'
import { ManagerGroupSoftwareItem, type GroupSoftwareSelection } from '../components/manager-group-software-item'
import { useManagerGroupCreate } from '../hooks/use-manager-group-create'

export function ManagerLiveCreate({ onOpen }: { onOpen: (id: string) => void }) {
  const { t: translate } = useTranslation('manager')
  const formRef = useRef<HTMLFormElement>(null)
  const nextKey = useRef(1)
  const [people, setPeople] = useState<ManagerChoice[]>([])
  const [rows, setRows] = useState<{ key: number; value: GroupSoftwareSelection }[]>([
    { key: 0, value: { plan: null } }
  ])
  const [pending, setPending] = useState<GroupBodyDto[] | null>(null)
  const [complete, setComplete] = useState(false)
  const workflow = useManagerGroupCreate(() => {
    setPending(null)
    setComplete(true)
  })
  const { action, created } = workflow
  const updateSoftware = useCallback((key: number, value: GroupSoftwareSelection) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, value } : row)))
  }, [])
  const ids = rows.flatMap(({ value }) => (value.plan ? [value.plan.id] : []))
  const duplicate = new Set(ids).size !== ids.length
  const ready =
    !duplicate && rows.every(({ value }) => value.plan?.canSubmit) && people.length >= 2 && people.length <= 100
  const locked = action.blocked || !!pending || created.length > 0
  const labelFor = (planId: string) => {
    const plan = rows.find(({ value }) => value.plan?.id === planId)?.value.plan
    return plan ? `${plan.application.name} · ${plan.name}` : translate('notReported')
  }
  return (
    <div className='space-y-6'>
      <ManagerPageHeader title={translate('group')} icon={FilePlus2} description={translate('groupHint')} />
      <ManagerSection title={translate('groupDetails')}>
        <ManagerFormErrors fields={action.fields}>
          <form
            ref={formRef}
            className='space-y-5'
            onSubmit={(event) => {
              event.preventDefault()
              if (locked || !ready) return
              const businessReason = String(new FormData(event.currentTarget).get('businessReason') ?? '').trim()
              if (!businessReason) return
              const bodies = rows.flatMap(({ value }) =>
                value.plan
                  ? [
                      {
                        planId: value.plan.id,
                        businessReason,
                        ...termMonthsPayload(value.termMonths),
                        lines: people.map((person) => ({ employeeId: person.value }))
                      }
                    ]
                  : []
              )
              setPending(bodies)
            }}
          >
            <fieldset disabled={locked} className='min-w-0 space-y-6'>
              <div className='space-y-4'>
                {rows.map((row, index) => (
                  <ManagerGroupSoftwareItem
                    key={row.key}
                    rowKey={row.key}
                    position={index + 1}
                    disabled={locked}
                    onChange={updateSoftware}
                    onRemove={
                      index > 0 ? () => setRows((current) => current.filter((item) => item.key !== row.key)) : undefined
                    }
                  />
                ))}
                {duplicate && (
                  <p role='alert' className='text-sm text-danger-ink'>
                    {translate('groupSoftware.duplicate')}
                  </p>
                )}
              </div>
              <div className='space-y-4 border-t border-border/50 pt-5'>
                <h3 className='section-accent text-sm font-semibold'>{translate('ui.create.peopleStep')}</h3>
                <ManagerPeoplePicker
                  value={people}
                  onChange={setPeople}
                  disabled={locked}
                  multiple
                  limit={100}
                  invalid={action.fields.some((field) => field.startsWith('lines.'))}
                />
              </div>
              <div className='space-y-4 border-t border-border/50 pt-5'>
                <h3 className='section-accent text-sm font-semibold'>{translate('ui.create.reasonStep')}</h3>
                <ManagerField label={translate('reason')}>
                  <textarea
                    className={managerInputClass}
                    name='businessReason'
                    required
                    maxLength={1000}
                    rows={3}
                    placeholder={translate('ui.placeholders.businessReason')}
                  />
                </ManagerField>
              </div>
            </fieldset>
            <ManagerActionState action={action} />
            <div className='sticky bottom-0 flex justify-end border-t border-border/60 bg-surface py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]'>
              <ManagerButton primary type='submit' disabled={locked || !ready} busy={action.isPending}>
                {action.retrySeconds ? translate('retryAfter', { seconds: action.retrySeconds }) : translate('submit')}
              </ManagerButton>
            </div>
          </form>
        </ManagerFormErrors>
      </ManagerSection>
      {created.length > 0 && (
        <ManagerSection title={translate('created')}>
          <ul className='divide-y divide-border/60'>
            {created.map((item) => (
              <li key={item.id} className='flex flex-wrap items-center justify-between gap-3 py-3'>
                <p className='min-w-0 truncate text-sm font-medium' title={labelFor(item.planId)}>
                  {labelFor(item.planId)}
                </p>
                <ManagerButton onClick={() => onOpen(item.id)}>{translate('open')}</ManagerButton>
              </li>
            ))}
          </ul>
          {complete && (
            <ManagerButton
              onClick={() => {
                workflow.clear()
                setComplete(false)
                setRows([{ key: nextKey.current++, value: { plan: null } }])
                setPeople([])
                formRef.current?.reset()
              }}
            >
              {translate('groupSoftware.another')}
            </ManagerButton>
          )}
        </ManagerSection>
      )}
      {pending?.[0] && (
        <Dialog
          presentation='sheet'
          title={translate('groupDetails')}
          hint={translate('confirmAction')}
          onClose={() => {
            if (!action.isPending) setPending(null)
          }}
        >
          <ManagerGroupConfirmation
            body={pending[0]}
            additionalBodies={pending.slice(1)}
            labels={pending.map((body) => labelFor(body.planId))}
            people={people}
            blocked={action.blocked}
            busy={action.isPending}
            retrySeconds={action.retrySeconds}
            onCancel={() => setPending(null)}
            onConfirm={() => {
              if (!action.blocked) action.mutate(pending)
            }}
          />
          <ManagerActionState action={action} />
        </Dialog>
      )}
    </div>
  )
}
