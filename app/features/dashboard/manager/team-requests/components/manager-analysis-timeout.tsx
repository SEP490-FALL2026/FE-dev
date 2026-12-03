import { useTranslation } from 'react-i18next'
import { ManagerButton } from '../../shared/components/manager-api-ui'

export function ManagerAnalysisTimeout({ onReload }: { onReload: () => void }) {
  const { t: translate } = useTranslation('manager')
  return (
    <div role='status'>
      {translate('analysis.timedOut')} <ManagerButton onClick={onReload}>{translate('analysis.reload')}</ManagerButton>
    </div>
  )
}
