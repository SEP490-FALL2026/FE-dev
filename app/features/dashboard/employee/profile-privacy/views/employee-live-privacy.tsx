import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { MyDevicePrivacy } from '~/entities/device/components/my-device-privacy'
import { EmployeeDataExportView } from './employee-data-export-view'
import { EmployeePageHeader } from '../../shared/components/employee-page-header'
import { EmployeeDeviceList } from '../components/employee-device-list'

export function EmployeeLivePrivacy({ showExport = false }: { showExport?: boolean } = {}) {
  const { t: translate } = useTranslation('employee')
  return (
    <div className='space-y-6'>
      <EmployeePageHeader title={translate('privacy')} icon={ShieldCheck} />
      {showExport && <EmployeeDataExportView expanded />}
      <MyDevicePrivacy renderDevices={(items, onOpen) => <EmployeeDeviceList items={items} onOpen={onOpen} />} />
      {!showExport && <EmployeeDataExportView />}
    </div>
  )
}
