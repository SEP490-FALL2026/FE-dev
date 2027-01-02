import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { MailPlus, UserPlus } from 'lucide-react'
import { adminButtonClass, adminPrimaryClass } from '../../shared/components/admin-form'
import { AdminPageHeader, AdminSegmented } from '../../shared/components/admin-page-header'
import {
  personnelSection,
  personnelSections,
  type PersonnelSection,
  type PersonnelFormRoute
} from '../personnel-navigation'
import { NEW_EMPLOYEE_PATH, personnelHandoverParams } from '../../super-admin-nav'
import { EmployeePanel } from '../components/employee-panel'
import { ImportPanel } from '../components/import-panel'
import { LeavePanel } from '../components/leave-panel'
import { OffboardingPanel } from '../components/offboarding-panel'
import { NoticePanel } from '../components/notice-panel'

const panels = {
  employees: EmployeePanel,
  imports: ImportPanel,
  leaves: LeavePanel,
  offboarding: OffboardingPanel,
  notices: NoticePanel
}
export function SuperAdminPersonnelView({
  form,
  handover,
  onInviteAccount,
  renderAccountDetail
}: {
  form?: PersonnelFormRoute
  handover?: ReactNode
  onInviteAccount?: () => void
  renderAccountDetail?: (id: string, onClose: () => void) => ReactNode
}) {
  const { t: translate } = useTranslation('adminPersonnel')
  const { t: translateAccounts } = useTranslation('adminAccounts')
  const navigate = useNavigate()
  const formPage = Boolean(form)
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = personnelSection(searchParams.get('section')) ?? 'employees'
  const Selected = panels[tab]
  const showDirectoryActions = !formPage && tab === 'employees' && !searchParams.get('employeeId')
  const selectSection = (key: PersonnelSection) => setSearchParams({ tab: 'personnel', section: key })
  if (handover) return handover
  return (
    <div className='space-y-6'>
      <AdminPageHeader
        title={translate('title')}
        subtitle={!formPage && tab === 'notices' ? translate('ui.sectionHint.notices') : undefined}
        actions={
          showDirectoryActions && (
            <>
              <button
                type='button'
                className={adminButtonClass}
                onClick={() =>
                  setSearchParams((previous) => {
                    const next = personnelHandoverParams()
                    const role = previous.get('role')
                    if (role) next.set('role', role)
                    return next
                  })
                }
              >
                {translateAccounts('applicationHandover.title')}
              </button>
              {onInviteAccount && (
                <button type='button' className={adminButtonClass} onClick={onInviteAccount}>
                  <MailPlus aria-hidden strokeWidth={1.5} className='size-4' />
                  {translateAccounts('invite')}
                </button>
              )}
              <button type='button' className={adminPrimaryClass} onClick={() => void navigate(NEW_EMPLOYEE_PATH)}>
                <UserPlus aria-hidden strokeWidth={1.5} className='size-4' />
                {translate('createEmployee')}
              </button>
            </>
          )
        }
      >
        {!formPage && (
          <AdminSegmented
            label={translate('title')}
            value={tab}
            onChange={selectSection}
            items={personnelSections.map((key) => ({ key, label: translate(key) }))}
          />
        )}
      </AdminPageHeader>
      {formPage || tab === 'employees' ? (
        <EmployeePanel form={form} renderAccountDetail={renderAccountDetail} />
      ) : (
        <Selected />
      )}
    </div>
  )
}
