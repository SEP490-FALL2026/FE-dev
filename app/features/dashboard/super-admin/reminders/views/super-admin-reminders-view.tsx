import { useId, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { ParameterListResponseDtoDataItemsItem } from '~/shared/api/generated/model'
import {
  getOperatingParameterListQueryKey,
  useOperatingParameterList
} from '~/shared/api/generated/operations/operating-parameters/operating-parameter-list'
import { getOperatingParameterHistoryQueryKey } from '~/shared/api/generated/operations/operating-parameters/operating-parameter-history'
import { useOperatingParameterSet } from '~/shared/api/generated/operations/operating-parameters/operating-parameter-set'
import { useReportingCurrencyGet } from '~/shared/api/generated/operations/operating-parameters/reporting-currency-get'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPageHeader, AdminSectionTitle } from '../../shared/components/admin-page-header'
import { WorkspaceEmptyState } from '~/shared/ui/workspace-empty-state'
import { SlidersHorizontal } from 'lucide-react'
import { AdminField, AdminFormDialog, adminInputClass } from '../../shared/components/admin-form'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'
import { ParameterHistory } from '../components/parameter-history'
import { ParameterRow } from '../components/parameter-row'
import { useParameterPresentation } from '../hooks/use-parameter-presentation'
import { ParameterInput } from '../components/parameter-input'
import { NonWorkingDates } from '../components/non-working-dates'
import { parseParameterValue } from '../parameter-validation'

export function SuperAdminRemindersView() {
  const { t: translate } = useTranslation('admin')
  const query = useOperatingParameterList()
  const reportingCurrency = useReportingCurrencyGet()
  const presentation = useParameterPresentation()
  const [editing, setEditing] = useState<ParameterListResponseDtoDataItemsItem | null>(null)
  const [historyParameter, setHistoryParameter] = useState<ParameterListResponseDtoDataItemsItem | null>(null)
  const [value, setValue] = useState('')
  const [reason, setReason] = useState('')
  const [reasonInvalid, setReasonInvalid] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [activeGroup, setActiveGroup] = useState<string | null>(null)
  const tabsId = useId()
  const feedback = useAdminMutationFeedback(
    [getOperatingParameterListQueryKey(), ...(editing ? [getOperatingParameterHistoryQueryKey(editing.key)] : [])],
    () => setEditing(null)
  )
  const mutation = useOperatingParameterSet({ mutation: feedback })
  const items = query.data?.data?.items ?? []
  const groups = new Map<string, { label: string; parameters: ParameterListResponseDtoDataItemsItem[] }>()
  for (const parameter of items) {
    const group = parameter.group || '__ungrouped'
    const existing = groups.get(group)
    if (existing) existing.parameters.push(parameter)
    else
      groups.set(group, { label: presentation.group(parameter.group, parameter.groupLabel), parameters: [parameter] })
  }
  const groupEntries = Array.from(groups.entries())
  const selectedIndex = Math.max(
    0,
    groupEntries.findIndex(([key]) => key === activeGroup)
  )
  const selectedGroup = groupEntries[selectedIndex]
  function openEditor(parameter: ParameterListResponseDtoDataItemsItem, toggle = false) {
    setEditing(parameter)
    setValue(
      toggle
        ? parameter.value === 'ON'
          ? 'OFF'
          : 'ON'
        : Array.isArray(parameter.value)
          ? parameter.value.join(', ')
          : String(parameter.value)
    )
    setReason('')
    setReasonInvalid(false)
    setInvalid(false)
  }
  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!offset) return
    event.preventDefault()
    const index = (selectedIndex + offset + groupEntries.length) % groupEntries.length
    setActiveGroup(groupEntries[index][0])
    document.getElementById(`${tabsId}-tab-${index}`)?.focus()
  }
  if (historyParameter)
    return <ParameterHistory parameter={historyParameter} onClose={() => setHistoryParameter(null)} />
  return (
    <div className='space-y-6'>
      <AdminPageHeader
        icon={SlidersHorizontal}
        title={translate('parameters.title')}
        subtitle={translate('parameters.futureOnly')}
      />
      <AdminQueryState query={reportingCurrency}>
        {reportingCurrency.data?.data && (
          <p className='text-sm text-muted-foreground'>
            {translate('parameters.reportingCurrency', { currency: reportingCurrency.data.data.currency })}
          </p>
        )}
      </AdminQueryState>
      <AdminQueryState query={query}>
        {!items.length && <WorkspaceEmptyState icon={SlidersHorizontal} title={translate('ui.noParametersTitle')} />}
        {selectedGroup && (
          <div className='space-y-5'>
            <div
              role='tablist'
              aria-label={translate('parameters.title')}
              onKeyDown={moveTab}
              className='flex w-full gap-1 overflow-x-auto rounded-lg border border-border bg-surface p-1'
            >
              {groupEntries.map(([key, group], index) => (
                <button
                  key={key}
                  id={`${tabsId}-tab-${index}`}
                  role='tab'
                  type='button'
                  aria-selected={index === selectedIndex}
                  aria-controls={`${tabsId}-panel`}
                  tabIndex={index === selectedIndex ? 0 : -1}
                  onClick={() => setActiveGroup(key)}
                  className='min-h-11 shrink-0 rounded-md px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-primary aria-selected:bg-primary-soft aria-selected:text-primary-ink'
                >
                  {group.label} <span className='ml-1 text-xs tabular-nums'>({group.parameters.length})</span>
                </button>
              ))}
            </div>
            <section
              id={`${tabsId}-panel`}
              role='tabpanel'
              aria-labelledby={`${tabsId}-tab-${selectedIndex}`}
              className='space-y-3'
            >
              <AdminSectionTitle
                title={selectedGroup[1].label}
                hint={translate('ui.parameterCount', { count: selectedGroup[1].parameters.length })}
              />
              <div className='divide-y divide-border/50 overflow-hidden rounded-xl border border-border/80 bg-surface shadow-[0_1px_2px_rgb(0_0_0/4%),0_12px_28px_-24px_rgb(35_39_65/40%)]'>
                {selectedGroup[1].parameters.map((parameter) => (
                  <ParameterRow
                    key={parameter.key}
                    parameter={parameter}
                    disabled={mutation.isPending || Boolean(editing) || Boolean(historyParameter)}
                    historyLoading={false}
                    onEdit={() => openEditor(parameter)}
                    onToggle={() => openEditor(parameter, true)}
                    onHistory={() => setHistoryParameter(parameter)}
                  />
                ))}
              </div>
            </section>
          </div>
        )}
      </AdminQueryState>
      <NonWorkingDates />
      {editing && (
        <AdminFormDialog
          title={translate('parameters.edit')}
          pending={mutation.isPending}
          submitDisabled={!reason.trim() || reason.trim().length > 500}
          onClose={() => setEditing(null)}
          onSubmit={(event) => {
            event.preventDefault()
            if (mutation.isPending) return
            const parsed = parseParameterValue(value, editing.constraints)
            const trimmedReason = reason.trim()
            const nextValueInvalid = parsed === undefined
            const nextReasonInvalid = trimmedReason.length < 1 || trimmedReason.length > 500
            setInvalid(nextValueInvalid)
            setReasonInvalid(nextReasonInvalid)
            if (nextValueInvalid || nextReasonInvalid) return
            mutation.mutate({ key: editing.key, data: { value: parsed, reason: trimmedReason } })
          }}
        >
          <p className='text-sm font-semibold'>{presentation.name(editing.key, editing.label)}</p>
          <p className='text-sm text-muted-foreground'>{presentation.description(editing.key, editing.description)}</p>
          <p className='text-xs text-muted-foreground'>
            {translate('parameters.unit')}: {presentation.unit(editing.unit, editing.unitLabel)}
          </p>
          <ParameterInput parameter={editing} value={value} invalid={invalid} onChange={setValue} />
          <AdminField
            label={translate('parameters.reason')}
            description={translate('parameters.reasonHelp')}
            error={reasonInvalid ? translate('parameters.reasonRequired') : undefined}
            required
          >
            <textarea
              rows={3}
              maxLength={500}
              value={reason}
              required
              disabled={mutation.isPending}
              aria-label={translate('parameters.reason')}
              aria-invalid={reasonInvalid}
              placeholder={translate('parameters.reasonPlaceholder')}
              onChange={(event) => {
                setReason(event.target.value)
                if (reasonInvalid && event.target.value.trim().length > 0) setReasonInvalid(false)
              }}
              className={`${adminInputClass} min-h-20 resize-y`}
            />
            <p className='mt-1 text-right font-mono text-xs tabular-nums text-muted-foreground'>
              {translate('parameters.reasonCounter', { count: reason.trim().length })}
            </p>
          </AdminField>
        </AdminFormDialog>
      )}
    </div>
  )
}
