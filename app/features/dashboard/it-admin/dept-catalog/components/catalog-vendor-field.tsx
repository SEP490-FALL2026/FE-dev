import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useVendorSuggestionList, useVendorNormalize } from '~/shared/api/generated/operations/vendor-dictionary'
import {
  NormalizeBodyDtoKind,
  type VendorSuggestionResponseDtoDataCandidatesItem
} from '~/shared/api/generated/model/vendor-dictionary'
import { useDebouncedValue } from '~/shared/lib/use-debounced-value'
import { ItField, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'

export function CatalogVendorField({ required }: { required: boolean }) {
  const { t } = useTranslation('itCatalog')
  const [text, setText] = useState('')
  const [choice, setChoice] = useState<VendorSuggestionResponseDtoDataCandidatesItem>()
  const name = useDebouncedValue(text.trim(), 300)
  const enabled = !choice && name === text.trim() && name.length > 0 && name.length <= 200
  const options = useVendorSuggestionList({ name }, { query: { enabled } })
  return (
    <div>
      <ItField label={t('vendor')} hint={t('help.vendor')}>
        <input
          name={choice ? undefined : 'vendor'}
          required={required}
          pattern='.*\S.*'
          maxLength={1000}
          className={itInputClass}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setChoice(undefined)
          }}
        />
      </ItField>
      {choice && <input type='hidden' name='dictionaryServiceLineId' value={choice.serviceLineId} />}
      {enabled && (
        <ItQueryState query={options}>
          <div className='grid max-h-48 gap-1 overflow-y-auto'>
            {options.data?.data?.candidates.map((item) => (
              <button
                type='button'
                className={itButtonClass}
                key={item.serviceLineId}
                onClick={() => {
                  setText(item.groupName + ' · ' + item.serviceLineName)
                  setChoice(item)
                }}
              >
                {item.groupName} · {item.serviceLineName}
              </button>
            ))}
          </div>
        </ItQueryState>
      )}
    </div>
  )
}

export function VendorLookup() {
  const { t } = useTranslation('itCatalog')
  const lookup = useVendorNormalize()
  return (
    <form
      className='space-y-2'
      onChange={() => lookup.reset()}
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const value = String(form.get('value') ?? '').trim()
        const kind =
          form.get('kind') === NormalizeBodyDtoKind.DOMAIN
            ? NormalizeBodyDtoKind.DOMAIN
            : NormalizeBodyDtoKind.DESCRIPTION
        if (value && !lookup.isPending) lookup.mutate({ data: { kind, value } })
      }}
    >
      <fieldset disabled={lookup.isPending} className='flex flex-wrap items-center gap-2'>
        <select name='kind' className={itInputClass + ' sm:max-w-48'} aria-label={t('dictionary.kind')}>
          <option value={NormalizeBodyDtoKind.DOMAIN}>{t('dictionary.domain')}</option>
          <option value={NormalizeBodyDtoKind.DESCRIPTION}>{t('dictionary.description')}</option>
        </select>
        <input
          name='value'
          required
          pattern='.*\S.*'
          maxLength={500}
          className={itInputClass + ' sm:flex-1'}
          placeholder={t('dictionary.value')}
          aria-label={t('dictionary.value')}
        />
        <button className={itButtonClass} type='submit'>
          {t('dictionary.lookup')}
        </button>
      </fieldset>
      {lookup.isError && (
        <p role='alert' className='text-sm text-danger'>
          {t('dictionary.failed')}
        </p>
      )}
      {lookup.isSuccess && (
        <div role='status'>
          {lookup.data?.data?.candidates.length ? (
            lookup.data.data.candidates.map((item) => (
              <p key={item.serviceLineId}>
                {item.groupName} · {item.serviceLineName}
              </p>
            ))
          ) : (
            <ItEmpty />
          )}
        </div>
      )}
    </form>
  )
}
