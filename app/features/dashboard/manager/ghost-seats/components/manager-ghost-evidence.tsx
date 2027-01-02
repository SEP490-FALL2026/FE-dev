import { evidenceConfidence, otherAccountDays } from '../ghost-seat-evidence'
import { GHOST_CHOICE, GHOST_CONFIDENCE, GHOST_USAGE_LABEL } from '../enums/ghost-seat'
import { useTranslation } from 'react-i18next'
import type { RecommendationResponseDtoDataRecommendation } from '~/shared/api/generated/model'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { ManagerGhostSaving } from './manager-ghost-saving'

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}
/** Only the Manager evidence whitelist; never render the full queue evidence or IT confidence reasons. */
export function ManagerGhostEvidence({ item }: { item: RecommendationResponseDtoDataRecommendation }) {
  const { t: translate } = useTranslation('manager')
  const { formatDate, formatNumber } = useWorkspaceFormat()
  const evidence = item.evidence ?? {}
  const thresholds = record(evidence.thresholds)
  const confidence = evidenceConfidence(evidence.confidence) ?? item.confidence
  const outsideDays = otherAccountDays(item)
  const labels = item.usageLabels ?? []
  const sources = Array.isArray(evidence.sources) ? evidence.sources.map(record) : []
  const previous = record(evidence.previousDecision)
  const previousChoice = Object.values(GHOST_CHOICE).find((choice) => choice === previous.choice)
  const count = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? formatNumber(value) : translate('empty')
  const date = (value: unknown) =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDate(value) : translate('empty')
  return (
    <div className='space-y-6'>
      <section className='space-y-3'>
        <h2 className='text-base font-semibold'>{translate('ghost.evidence')}</h2>
        <div className='flex flex-wrap gap-2 text-xs'>
          {labels.includes(GHOST_USAGE_LABEL.DEVICE) && (
            <span className='rounded-md bg-surface-subtle px-2 py-1'>{translate('ghost.deviceSource')}</span>
          )}
          {labels.includes(GHOST_USAGE_LABEL.LOW_CONFIDENCE) && (
            <span className='rounded-md bg-warning/10 px-2 py-1 text-warning-ink'>
              {translate('ghost.lowConfidence')}
            </span>
          )}
          {labels.includes(GHOST_USAGE_LABEL.OTHER_ACCOUNT) && outsideDays !== null && outsideDays > 0 && (
            <span className='rounded-md bg-warning/10 px-2 py-1 text-warning-ink'>
              {translate('ghost.outsideAccount')}
            </span>
          )}
        </div>
        <dl className='grid overflow-hidden rounded-lg border border-border/60 bg-surface-subtle/50 sm:grid-cols-2'>
          {(
            [
              [
                translate('ghost.activity'),
                item.activityStatus ? translate(`ghost.activityStatuses.${item.activityStatus}`) : translate('empty')
              ],
              [translate('ghost.lastActive'), date(evidence.lastActiveDate ?? item.lastActiveDate), true],
              [translate('ghost.inactive'), count(evidence.inactiveDays ?? item.inactiveDays), true],
              [translate('ghost.coverage'), count(evidence.coverageDays), true],
              [
                translate('ghost.confidence'),
                confidence === GHOST_CONFIDENCE.HIGH ||
                confidence === GHOST_CONFIDENCE.MEDIUM ||
                confidence === GHOST_CONFIDENCE.LOW
                  ? translate(`ghost.confidences.${confidence}`)
                  : translate('empty')
              ],
              [
                translate('ghost.timeBound'),
                evidence.timeBound === true
                  ? translate('ghost.limited')
                  : evidence.timeBound === false
                    ? translate('ghost.unlimited')
                    : translate('empty')
              ],
              [translate('ghost.reviewThreshold'), count(thresholds.reviewDays), true],
              [translate('ghost.actionThreshold'), count(thresholds.actionDays), true]
            ] satisfies [string, string, boolean?][]
          ).map(([label, value, numeric]) => (
            <div
              key={label}
              className='flex min-w-0 items-start justify-between gap-4 border-b border-border/40 px-4 py-3 sm:odd:border-r'
            >
              <dt className='min-w-0 text-sm text-muted-foreground'>{label}</dt>
              <dd
                className={`min-w-0 max-w-[55%] text-right text-sm font-medium [overflow-wrap:anywhere] ${numeric ? 'font-mono tabular-nums' : ''}`}
              >
                {value}
              </dd>
            </div>
          ))}
          {outsideDays !== null && (
            <div className='flex items-start justify-between gap-4 border-b border-border/40 px-4 py-3 text-sm sm:col-span-2'>
              <dt className='text-muted-foreground'>{translate('ghost.otherAccountDays')}</dt>
              <dd className='text-right font-mono font-medium tabular-nums'>{formatNumber(outsideDays)}</dd>
            </div>
          )}
          <ManagerGhostSaving saving={item.potentialSaving} />
        </dl>
        {outsideDays !== null && outsideDays > 0 && (
          <p className='text-sm text-muted-foreground'>{translate('ghost.otherAccountHint')}</p>
        )}
      </section>
      {previousChoice && (
        <section className='space-y-2 border-t border-border/50 pt-4'>
          <h3 className='text-sm font-medium'>{translate('ghost.previousDecision')}</h3>
          <p className='text-sm'>{translate(`ghost.choices.${previousChoice}`)}</p>
          {typeof previous.reason === 'string' && (
            <p className='whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]'>
              {previous.reason}
            </p>
          )}
        </section>
      )}
      <h3 className='text-sm font-semibold'>{translate('ghost.sources')}</h3>
      {!sources.length ? (
        <p className='text-sm text-muted-foreground'>{translate('empty')}</p>
      ) : (
        <ul className='divide-y divide-border/40'>
          {sources.map((source, index) => (
            <li key={index} className='flex flex-wrap justify-between gap-2 py-3 text-sm'>
              <span>
                {typeof source.name === 'string' ? source.name : translate('empty')}
                {typeof source.kind === 'string' && (
                  <span className='ml-2 text-xs text-muted-foreground'>
                    {translate(`ghost.sourceKinds.${source.kind}`, { defaultValue: '' })}
                  </span>
                )}
              </span>
              <span className='text-right font-mono text-xs tabular-nums'>
                {date(source.coverageFrom)} – {date(source.coverageTo)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
