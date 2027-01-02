import { useState } from 'react'
import { createPortal } from 'react-dom'
import { FilePlus2, Repeat, Undo2, UserRound, UsersRound } from 'lucide-react'
import { EmployeeSegmented } from '../../shared/components/employee-layout'
import { EmployeePageHeader } from '../../shared/components/employee-page-header'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useSearchParams } from 'react-router'
import { EmployeeButton } from '../../shared/components/employee-api-ui'
import { LiveCreateForm } from '../components/live-create-form'
import type { EmployeeTabKey } from '../../enums'
import { Dialog } from '../../../dashboard-ui'

const REQUEST_MODES = ['individual', 'group', 'renewal', 'return'] as const
type RequestMode = (typeof REQUEST_MODES)[number]
const modeIcons = { individual: UserRound, group: UsersRound, renewal: Repeat, return: Undo2 }

export function EmployeeLiveCreateView({
  onSelectTab
}: {
  onSelectTab: (tab: EmployeeTabKey, params?: Record<string, string>) => void
}) {
  const { t: translate } = useTranslation('employee')
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [nextMode, setNextMode] = useState<{ mode: RequestMode; planId?: string } | null>(null)
  const value = searchParams.get('mode')
  const requestedPlan = searchParams.get('planId') ?? ''
  const mode: RequestMode = value === 'group' || value === 'renewal' || value === 'return' ? value : 'individual'
  const changeMode = (next: { mode: RequestMode; planId?: string }) => {
    setDirty(false)
    setNextMode(null)
    setSearchParams({
      tab: 'create-request',
      ...(searchParams.get('workspace') === 'personal' ? { workspace: 'personal' } : {}),
      mode: next.mode,
      ...(next.planId ? { planId: next.planId } : {})
    })
  }
  const requestMode = (next: { mode: RequestMode; planId?: string }) => {
    if (busy || (next.mode === mode && !next.planId)) return
    if (dirty) setNextMode(next)
    else changeMode(next)
  }
  if (value === 'service' || value === 'proposal') {
    const next = new URLSearchParams(searchParams)
    next.set('mode', 'individual')
    return <Navigate replace to={{ pathname: location.pathname, search: next.toString() }} />
  }
  return (
    <div className='space-y-6'>
      <EmployeePageHeader title={translate('create')} icon={FilePlus2} />
      <>
        <EmployeeSegmented
          label={translate('mode')}
          value={mode}
          options={REQUEST_MODES.map((option) => ({
            value: option,
            label: translate(option),
            icon: modeIcons[option]
          }))}
          disabled={busy}
          onChange={(option) => requestMode({ mode: option })}
        />
        <div onChangeCapture={() => setDirty(true)}>
          <LiveCreateForm
            key={`${mode}:${searchParams.get('assignmentId') ?? ''}:${searchParams.get('planId') ?? ''}`}
            mode={mode}
            initialPlanId={
              (mode === 'individual' || mode === 'group') &&
              /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestedPlan)
                ? requestedPlan
                : ''
            }
            assignmentId={searchParams.get('assignmentId') ?? ''}
            onSelectTab={onSelectTab}
            onDirty={() => setDirty(true)}
            onBusyChange={setBusy}
          />
        </div>
      </>
      {nextMode &&
        createPortal(
          <Dialog
            presentation='sheet'
            title={translate('unsaved.title')}
            hint={translate('unsaved.hint')}
            onClose={() => setNextMode(null)}
          >
            <div className='flex flex-wrap justify-end gap-3'>
              <EmployeeButton onClick={() => setNextMode(null)}>{translate('unsaved.keep')}</EmployeeButton>
              <EmployeeButton primary onClick={() => changeMode(nextMode)}>
                {translate('unsaved.discard')}
              </EmployeeButton>
            </div>
          </Dialog>,
          document.body
        )}
    </div>
  )
}
