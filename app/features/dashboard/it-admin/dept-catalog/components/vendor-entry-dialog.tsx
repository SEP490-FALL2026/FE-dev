import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getVendorGroupListQueryKey,
  getVendorSuggestionListQueryKey,
  useVendorGroupCreate,
  useVendorGroupUpdate,
  useVendorServiceLineCreate,
  useVendorServiceLineUpdate
} from '~/shared/api/generated/operations/vendor-dictionary'
import type { VendorGroupPageResponseDtoDataItemsItem as Group } from '~/shared/api/generated/model/vendor-dictionary'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../../shared/hooks/it-errors'

export type Entry =
  { kind: 'group'; group?: Group } | { kind: 'line'; group: Group; line?: Group['serviceLines'][number] }

function values(text: string) {
  return text
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function VendorEntryDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { t } = useTranslation('itCatalog')
  const line = entry.kind === 'line' ? entry.line : undefined
  const current = entry.kind === 'group' ? entry.group : line
  const [name, setName] = useState(current?.name ?? '')
  const [domains, setDomains] = useState(
    (entry.kind === 'group' ? entry.group?.brandDomains : line?.domains)?.join('\n') ?? ''
  )
  const [patterns, setPatterns] = useState(line?.patterns.join('\n') ?? '')
  const feedback = useItMutationFeedback([getVendorGroupListQueryKey(), getVendorSuggestionListQueryKey()], onClose)
  const createGroup = useVendorGroupCreate({ mutation: feedback })
  const updateGroup = useVendorGroupUpdate({ mutation: feedback })
  const createLine = useVendorServiceLineCreate({ mutation: feedback })
  const updateLine = useVendorServiceLineUpdate({ mutation: feedback })
  const actions = [createGroup, updateGroup, createLine, updateLine]
  const pending = actions.some((item) => item.isPending)
  const domainList = values(domains)
  const patternList = values(patterns)
  const limit = entry.kind === 'group' ? 20 : 100
  const invalidDomains = domainList.length > limit || domainList.some((value) => value.length > 1000)
  const invalidPatterns = patternList.length > 100 || patternList.some((value) => value.length > 1000)
  const blocked =
    invalidDomains ||
    invalidPatterns ||
    !name.trim() ||
    actions.some((item) => item.isError && getItError(item.error).key === 'unknownOutcome')
  const title =
    entry.kind === 'group'
      ? t(current ? 'dictionary.editGroup' : 'dictionary.addGroup')
      : t(current ? 'dictionary.editLine' : 'dictionary.addLine')
  return (
    <ItFormDialog
      title={title}
      pending={pending}
      onClose={onClose}
      submitDisabled={blocked}
      onSubmit={(event) => {
        event.preventDefault()
        if (blocked || pending) return
        if (entry.kind === 'group') {
          const data = { name: name.trim(), brandDomains: domainList }
          if (entry.group) updateGroup.mutate({ id: entry.group.id, data })
          else createGroup.mutate({ data })
        } else {
          const data = { name: name.trim(), domains: domainList, patterns: patternList }
          if (line) updateLine.mutate({ id: line.id, data })
          else createLine.mutate({ id: entry.group.id, data })
        }
      }}
    >
      {entry.kind === 'line' && <h3 className='font-semibold'>{entry.group.name}</h3>}
      <ItField label={t(entry.kind === 'group' ? 'dictionary.group' : 'dictionary.line')}>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={1000}
          className={itInputClass}
        />
      </ItField>
      <ItField
        label={t(entry.kind === 'group' ? 'dictionary.brand' : 'dictionary.domain')}
        hint={t('dictionary.rows', { limit })}
        error={invalidDomains ? t('dictionary.limit', { limit }) : undefined}
      >
        <textarea
          value={domains}
          onChange={(event) => setDomains(event.target.value)}
          rows={4}
          className={itInputClass}
        />
      </ItField>
      {entry.kind === 'line' && (
        <ItField
          label={t('dictionary.patterns')}
          hint={t('dictionary.literal')}
          error={invalidPatterns ? t('dictionary.limit', { limit: 100 }) : undefined}
        >
          <textarea
            value={patterns}
            onChange={(event) => setPatterns(event.target.value)}
            rows={4}
            className={itInputClass}
          />
        </ItField>
      )}
    </ItFormDialog>
  )
}
