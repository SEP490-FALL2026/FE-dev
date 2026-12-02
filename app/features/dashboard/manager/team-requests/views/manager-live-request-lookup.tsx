import { ClipboardCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ManagerDepartmentRequests } from '../components/manager-department-requests'
import { ManagerPageHeader } from '../../shared/components/manager-page-header'
import { ManagerNeedQueue } from '../components/manager-need-queue'

export function ManagerRequestLookup({
  history,
  onOpen,
  employeeId
}: {
  history?: boolean
  onOpen: (id: string) => void
  employeeId?: string
}) {
  const { t: translate } = useTranslation('manager')
  return (
    <div className='space-y-5'>
      <ManagerPageHeader title={translate('requests')} icon={ClipboardCheck} />
      {!history && <ManagerNeedQueue onOpen={onOpen} employeeId={employeeId} />}
      <ManagerDepartmentRequests ended={history} onOpen={onOpen} />
    </div>
  )
}
