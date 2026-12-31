import { useTranslation } from 'react-i18next'
import { WorkspaceSection } from '~/shared/ui/workspace-section'

// QĐ-155p specifies the scope but no download operation exists in the current contract.
export function EmployeeDataExportView({ expanded = false }: { expanded?: boolean }) {
  const { t: translate } = useTranslation('devicePrivacy')
  return (
    <WorkspaceSection title={translate('export')}>
      <p className='text-sm text-muted-foreground'>{translate('exportUnavailable')}</p>
      <details open={expanded}>
        <summary className='min-h-11 cursor-pointer py-3 text-sm font-medium text-primary-ink focus-visible:outline-2 focus-visible:outline-primary'>
          {translate('exportPreview')}
        </summary>
        <dl className='grid gap-4 text-sm sm:grid-cols-2'>
          {(['included', 'excluded'] as const).map((scope) => (
            <div key={scope}>
              <dt className='font-medium'>{translate(`exportScope.${scope}.label`)}</dt>
              <dd className='mt-1 leading-relaxed text-muted-foreground'>
                {translate(`exportScope.${scope}.description`)}
              </dd>
            </div>
          ))}
        </dl>
        <p className='mt-4 text-sm text-muted-foreground'>{translate('exportLimit')}</p>
      </details>
    </WorkspaceSection>
  )
}
