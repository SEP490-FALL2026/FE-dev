import { useTranslation } from 'react-i18next'
import type { TicketDecisionAnalysisResponseDtoDataAnalysisPairsItem } from '~/shared/api/generated/model/ai-assist/ticketDecisionAnalysisResponseDtoDataAnalysisPairsItem'

export function ManagerAnalysisPairs({
  pairs,
  itemLabel
}: {
  pairs: TicketDecisionAnalysisResponseDtoDataAnalysisPairsItem[]
  itemLabel: (id: string) => string
}) {
  const { t: translate } = useTranslation('manager')
  if (!pairs.length) return null
  return (
    <div>
      <h4 className='font-semibold'>{translate('analysis.pairTitle')}</h4>
      <ul className='space-y-3'>
        {pairs.map((pair, index) => (
          <li key={`${pair.requestIdA}:${pair.requestIdB}:${index}`}>
            <p>{translate(`analysis.pairRelations.${pair.relation}`, { defaultValue: translate('unknownStatus') })}</p>
            <p>{itemLabel(pair.requestIdA)}</p>
            {pair.quoteA && <blockquote>“{pair.quoteA}”</blockquote>}
            <p>{itemLabel(pair.requestIdB)}</p>
            {pair.quoteB && <blockquote>“{pair.quoteB}”</blockquote>}
          </li>
        ))}
      </ul>
    </div>
  )
}
