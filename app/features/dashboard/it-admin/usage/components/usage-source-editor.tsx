import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  UsageSourceCreateBodyDtoDefinitionStrictness,
  UsageSourceCreateBodyDtoEvidenceDirection,
  UsageSourceCreateBodyDtoIdentifierType,
  UsageSourceCreateBodyDtoReportShape,
  UsageSourceCreateBodyDtoTemplateDateFormat,
  type UsageSourceCreateBodyDto,
  type UsageSourceCreateBodyDtoTemplateEventClasses,
  type UsageSourceUpdateBodyDto,
  type UsageSourceResponseDtoData
} from '~/shared/api/generated/model/usage-sources'
import {
  getUsageSourceGetQueryKey,
  getUsageSourceListQueryKey,
  useUsageSourceCreate,
  useUsageSourceUpdate
} from '~/shared/api/generated/operations/usage-sources'
import { useApplicationList } from '~/shared/api/generated/operations/applications/application-list'
import { useDebouncedValue } from '~/shared/lib/use-debounced-value'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'

const optionalColumns = ['activeDates', 'lastActivityDate', 'date', 'eventType', 'activityAmount'] as const
const eventKinds = ['VALUE', 'PASSIVE', 'AUTH_ONLY', 'IGNORED'] as const

function eventClassesFrom(text: string): UsageSourceCreateBodyDtoTemplateEventClasses | null {
  const entries = new Map<string, (typeof eventKinds)[number]>()
  for (const line of text
    .split('\n')
    .map((entry) => entry.trim())
    .filter(Boolean)) {
    const separator = line.lastIndexOf('=')
    const event = line.slice(0, separator).trim()
    const kind = eventKinds.find((value) => value === line.slice(separator + 1).trim())
    if (separator <= 0 || !event || !kind || entries.has(event)) return null
    entries.set(event, kind)
  }
  return Object.fromEntries(entries)
}

function changedSourceFields(
  initial: NonNullable<UsageSourceResponseDtoData>,
  data: Omit<UsageSourceCreateBodyDto, 'applicationId'>
): UsageSourceUpdateBodyDto {
  const previous: UsageSourceUpdateBodyDto = {
    name: initial.name,
    identifierType: initial.identifierType,
    reportShape: initial.reportShape,
    timeZone: initial.timeZone,
    activityDefinition: initial.activityDefinition,
    definitionStrictness: initial.definitionStrictness,
    evidenceDirection: initial.evidenceDirection,
    template: {
      columns: {
        identifier: initial.template.columns.identifier,
        ...Object.fromEntries(
          optionalColumns.map((key) => [key, initial.template.columns[key]]).filter(([, value]) => value)
        )
      },
      dateFormat: initial.template.dateFormat ?? 'YYYY-MM-DD',
      ...(initial.reportShape === 'EVENT' ? { eventClasses: initial.template.eventClasses } : {}),
      ...(initial.template.activityThreshold === undefined
        ? {}
        : { activityThreshold: initial.template.activityThreshold })
    },
    capabilities: {
      memberList: initial.capabilities.memberList,
      lastActivity: initial.capabilities.lastActivity,
      eventDetail: initial.capabilities.eventDetail,
      maxHistoryDays: initial.capabilities.maxHistoryDays ?? null
    }
  }
  return Object.fromEntries(
    (Object.keys(data) as (keyof typeof data)[])
      .filter((key) => JSON.stringify(data[key]) !== JSON.stringify(previous[key]))
      .map((key) => [key, data[key]])
  )
}

export function UsageSourceEditor({
  initial,
  inUse = false,
  onClose
}: {
  initial?: NonNullable<UsageSourceResponseDtoData>
  inUse?: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('itDepartmentWork')
  const [applicationId, setApplicationId] = useState(initial?.application.id ?? '')
  const [eventText, setEventText] = useState(() =>
    Object.entries(initial?.template.eventClasses ?? {})
      .map(([name, kind]) => `${name}=${kind}`)
      .join('\n')
  )
  const [shape, setShape] = useState(initial?.reportShape ?? 'AGGREGATE')
  const [invalidEvent, setInvalidEvent] = useState(false)
  const feedback = useItMutationFeedback(
    [getUsageSourceListQueryKey(), ...(initial ? [getUsageSourceGetQueryKey(initial.id)] : [])],
    onClose
  )
  const create = useUsageSourceCreate({ mutation: feedback })
  const update = useUsageSourceUpdate({ mutation: feedback })
  const pending = create.isPending || update.isPending
  const lockedDirection = inUse && initial?.rowMeaning === 'ACTIVE_IN_WINDOW'
  return (
    <ItFormDialog
      title={t(initial ? 'usageSources.edit' : 'usageSources.add')}
      pending={pending}
      submitDisabled={!applicationId}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (pending || !applicationId) return
        const form = new FormData(event.currentTarget)
        const text = (key: string) => String(form.get(key) ?? '').trim()
        const enumValue = <Value extends string>(values: readonly Value[], name: string) =>
          values.find((value) => value === text(name))
        const events = eventClassesFrom(eventText)
        if (shape === 'EVENT' && (!events || Object.keys(events).length === 0)) {
          setInvalidEvent(true)
          return
        }
        const identifierType = inUse
          ? initial?.identifierType
          : enumValue(Object.values(UsageSourceCreateBodyDtoIdentifierType), 'identifierType')
        const dateFormat = enumValue(Object.values(UsageSourceCreateBodyDtoTemplateDateFormat), 'dateFormat')
        const evidenceDirection = lockedDirection
          ? initial.evidenceDirection
          : enumValue(Object.values(UsageSourceCreateBodyDtoEvidenceDirection), 'evidence')
        const columns = {
          identifier: text('identifier'),
          ...Object.fromEntries(optionalColumns.map((column) => [column, text(column)]).filter(([, value]) => value))
        }
        if (!identifierType || !columns.identifier || !text('name') || text('activity').length < 3 || !text('timeZone'))
          return
        const data: Omit<UsageSourceCreateBodyDto, 'applicationId'> = {
          name: text('name'),
          identifierType,
          reportShape: shape,
          timeZone: text('timeZone'),
          activityDefinition: text('activity'),
          definitionStrictness: enumValue(Object.values(UsageSourceCreateBodyDtoDefinitionStrictness), 'strictness'),
          evidenceDirection,
          template: {
            columns,
            dateFormat,
            ...(shape === 'EVENT' && events ? { eventClasses: events } : {}),
            ...(text('activityAmount') && text('threshold') ? { activityThreshold: Number(text('threshold')) } : {})
          },
          capabilities: {
            memberList: form.has('memberList'),
            lastActivity: form.has('lastActivity'),
            eventDetail: form.has('eventDetail'),
            maxHistoryDays: text('maxHistoryDays') ? Number(text('maxHistoryDays')) : null
          }
        }
        if (initial) {
          const change = changedSourceFields(initial, data)
          if (Object.keys(change).length) update.mutate({ id: initial.id, data: change })
          else onClose()
        } else create.mutate({ data: { ...data, applicationId } })
      }}
    >
      <fieldset disabled={pending} className='grid gap-4 sm:grid-cols-2'>
        {initial ? (
          <p className='sm:col-span-2'>{initial.application.name}</p>
        ) : (
          <SourceApplication value={applicationId} onChange={setApplicationId} />
        )}
        <ItField label={t('usageSources.name')}>
          <input className={itInputClass} name='name' required maxLength={120} defaultValue={initial?.name} />
        </ItField>
        <ItField label={t('usageSources.timeZone')}>
          <input
            className={itInputClass}
            name='timeZone'
            required
            maxLength={64}
            defaultValue={initial?.timeZone ?? 'Asia/Ho_Chi_Minh'}
          />
        </ItField>
        <SourceChoice
          label={t('usageSources.identifierType')}
          name='identifierType'
          values={Object.values(UsageSourceCreateBodyDtoIdentifierType)}
          value={initial?.identifierType ?? 'EMAIL'}
          disabled={inUse}
        />
        <ItField label={t('usageSources.reportShape')}>
          <select
            className={itInputClass}
            value={shape}
            onChange={(event) => setShape(event.target.value === 'EVENT' ? 'EVENT' : 'AGGREGATE')}
          >
            {Object.values(UsageSourceCreateBodyDtoReportShape).map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </ItField>
        <SourceChoice
          label={t('usageSources.evidence')}
          name='evidence'
          values={Object.values(UsageSourceCreateBodyDtoEvidenceDirection)}
          value={initial?.evidenceDirection ?? 'POSITIVE_ONLY'}
          disabled={lockedDirection}
        />
        <SourceChoice
          label={t('usageSources.strictness')}
          name='strictness'
          values={Object.values(UsageSourceCreateBodyDtoDefinitionStrictness)}
          value={initial?.definitionStrictness ?? 'STRICT'}
        />
        <ItField label={t('usageImport.activityDefinition')}>
          <textarea
            className={itInputClass}
            name='activity'
            required
            minLength={3}
            maxLength={500}
            defaultValue={initial?.activityDefinition}
          />
        </ItField>
        <SourceChoice
          label={t('usageSources.dateFormat')}
          name='dateFormat'
          values={Object.values(UsageSourceCreateBodyDtoTemplateDateFormat)}
          value={initial?.template.dateFormat ?? 'YYYY-MM-DD'}
        />
        <ItField label={t('usageSources.identifier')}>
          <input
            className={itInputClass}
            name='identifier'
            required
            maxLength={120}
            defaultValue={initial?.template.columns.identifier}
          />
        </ItField>
        {optionalColumns.map((column) => (
          <ItField label={t(`usageSources.${column}`)} key={column}>
            <input
              className={itInputClass}
              name={column}
              maxLength={120}
              defaultValue={initial?.template.columns[column]}
            />
          </ItField>
        ))}
        {shape === 'EVENT' && (
          <div className='sm:col-span-2'>
            <ItField
              label={t('usageSources.events')}
              hint={t('usageSources.eventHelp')}
              error={invalidEvent ? t('usageSources.eventError') : undefined}
            >
              <textarea
                className={itInputClass}
                required
                value={eventText}
                onChange={(event) => {
                  setEventText(event.target.value)
                  setInvalidEvent(false)
                }}
              />
            </ItField>
          </div>
        )}
        <ItField label={t('usageSources.threshold')}>
          <input
            className={itInputClass}
            name='threshold'
            type='number'
            min={0}
            step='any'
            defaultValue={initial?.template.activityThreshold}
          />
        </ItField>
        <ItField label={t('usageSources.maxHistoryDays')}>
          <input
            className={itInputClass}
            name='maxHistoryDays'
            type='number'
            min={1}
            max={3660}
            defaultValue={initial?.capabilities.maxHistoryDays ?? undefined}
          />
        </ItField>
        {(['memberList', 'lastActivity', 'eventDetail'] as const).map((field) => (
          <label className='flex min-h-11 items-center gap-2 text-sm' key={field}>
            <input type='checkbox' name={field} defaultChecked={initial?.capabilities[field]} />
            {t(`usageSources.${field}`)}
          </label>
        ))}
      </fieldset>
    </ItFormDialog>
  )
}

function SourceChoice({
  label,
  name,
  values,
  value,
  disabled
}: {
  label: string
  name: string
  values: string[]
  value: string
  disabled?: boolean
}) {
  return (
    <ItField label={label}>
      <select className={itInputClass} name={name} defaultValue={value} disabled={disabled}>
        {values.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </ItField>
  )
}

function SourceApplication({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = useTranslation('itDepartmentWork')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search, 250)
  const query = useApplicationList({ page, pageSize: 20, search: debounced.trim() || undefined, status: 'APPROVED' })
  return (
    <div className='sm:col-span-2'>
      <ItChoiceSelect
        label={t('application')}
        value={value}
        required
        onChange={onChange}
        onSearchChange={(term) => {
          setSearch(term)
          setPage(1)
        }}
        loading={query.isFetching}
        options={(query.data?.data?.items ?? [])
          .filter((item) => item.kind !== 'INTERNAL')
          .map((item) => ({ value: item.id, label: item.name }))}
      />
      {query.isError && <ItQueryState query={query}>{null}</ItQueryState>}
      <ItPagination
        page={page}
        pageSize={20}
        total={query.data?.data?.pagination.totalItems ?? 0}
        onChange={setPage}
        disabled={query.isFetching}
      />
    </div>
  )
}
