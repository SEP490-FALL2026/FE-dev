import { useTranslation } from 'react-i18next'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { UsageImportUploadBody } from '~/shared/api/generated/model'
import {
  getUsageSourceListQueryKey,
  usageSourceList,
  useUsageSourceList
} from '~/shared/api/generated/operations/usage-sources/usage-source-list'
import { useUsageSourceGet } from '~/shared/api/generated/operations/usage-sources/usage-source-get'
import {
  getUsageImportListQueryKey,
  useUsageImportList
} from '~/shared/api/generated/operations/usage-imports/usage-import-list'
import { usageImportUpload } from '~/shared/api/generated/operations/usage-imports/usage-import-upload'
import { ItDateInput, ItField, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../../shared/hooks/it-errors'
import { ItImportTemplateButton } from '../../shared/components/it-import-template-button'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function ImportForm({ onBack, onUploaded }: { onBack: () => void; onUploaded: (id: string) => void }) {
  const { t } = useTranslation('itDepartmentWork')
  const { formatDate } = useItFormat()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [source, setSource] = useState('')
  const [file, setFile] = useState<File>()
  const [coverageFrom, setCoverageFrom] = useState('')
  const [coverageTo, setCoverageTo] = useState('')
  const [rosterPage, setRosterPage] = useState(1)
  const [roster, setRoster] = useState<{ id: string; to: string }>()
  const sourceDetail = useUsageSourceGet(source, { query: { enabled: !!source } })
  const config = sourceDetail.data?.data
  const requiresRoster =
    config?.rowMeaning === 'ACTIVE_IN_WINDOW' && config.evidenceDirection === 'POSITIVE_AND_NEGATIVE'
  const applicationId = config?.application.id
  const rosterSources = useQuery({
    queryKey: [...getUsageSourceListQueryKey(), 'roster-sources', applicationId],
    enabled: requiresRoster && !!applicationId,
    queryFn: async ({ signal }) => {
      const ids = new Set<string>()
      let current = 1
      let lastPage: number
      do {
        const response = await usageSourceList({ applicationId, page: current, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Usage sources unavailable')
        for (const item of response.data.items) {
          if (item.rowMeaning === 'MEMBER_LIST') ids.add(item.id)
        }
        lastPage = response.data.pagination.totalPages
        current += 1
      } while (current <= lastPage)
      return ids
    }
  })
  const rosters = useUsageImportList(
    { applicationId, status: 'COMPLETED', page: rosterPage, pageSize: 20 },
    { query: { enabled: requiresRoster && !!applicationId } }
  )
  const selectableRosters =
    rosters.data?.data?.items.filter(
      (item) => rosterSources.data?.has(item.source.id) && (!coverageTo || coverageTo === item.coverage.to)
    ) ?? []
  const validCoverage = (!coverageFrom && !coverageTo) || (!!coverageFrom && !!coverageTo && coverageFrom <= coverageTo)
  const [uncertain, setUncertain] = useState(false)
  const validRoster = !requiresRoster || (!!roster && (!coverageTo || roster.to === coverageTo))
  const canUpload =
    !!config &&
    !sourceDetail.isError &&
    !!file?.size &&
    file.size <= 10 * 1024 * 1024 &&
    validCoverage &&
    validRoster &&
    !uncertain
  const sources = useUsageSourceList({ page, pageSize: 20 })
  const feedback = useItMutationFeedback([getUsageImportListQueryKey()])
  const upload = useMutation({
    mutationFn: (body: UsageImportUploadBody) => usageImportUpload(body),
    onError: async (error) => {
      if (getItError(error).key === 'unknownOutcome') setUncertain(true)
      await feedback.onError(error)
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: getUsageImportListQueryKey() })
      if (result.data) {
        toast.success(t('usageImport.previewReady'), { id: 'it-usage-upload' })
        onUploaded(result.data.id)
      } else setUncertain(true)
    }
  })
  return (
    <section className='space-y-5'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {t('back')}
      </button>
      <h1 className='text-2xl font-semibold'>{t('usageImport.new')}</h1>
      <ItImportTemplateButton kind='usage-csv' />
      <form
        className='space-y-5'
        onSubmit={(event) => {
          event.preventDefault()
          if (canUpload && file && !upload.isPending)
            upload.mutate({
              sourceId: source,
              file,
              ...(coverageFrom ? { coverageFrom, coverageTo } : {}),
              ...(requiresRoster && roster ? { rosterImportId: roster.id } : {})
            })
        }}
      >
        <fieldset className='space-y-3' disabled={upload.isPending}>
          <legend className='font-medium'>
            {t('usageImport.source')}{' '}
            <span className='text-danger' aria-hidden='true'>
              *
            </span>
          </legend>
          <p className='text-sm text-muted-foreground'>{t('usageImport.sourceHint')}</p>
          <ItQueryState query={sources}>
            {sources.data?.data?.items.length ? (
              sources.data.data.items.map((item) => (
                <label key={item.id} className='flex min-h-11 items-center gap-3 rounded-md border border-border p-3'>
                  <input
                    type='radio'
                    name='source'
                    required
                    checked={source === item.id}
                    onChange={() => {
                      setSource(item.id)
                      setRoster(undefined)
                      setRosterPage(1)
                    }}
                  />
                  <span>
                    {item.application.name} · {item.name}
                  </span>
                </label>
              ))
            ) : (
              <ItEmpty />
            )}
          </ItQueryState>
          <ItPagination
            page={page}
            pageSize={20}
            total={sources.data?.data?.pagination.totalItems ?? 0}
            onChange={setPage}
          />
          {source && <ItQueryState query={sourceDetail}>{null}</ItQueryState>}
          {config && (
            <div className='rounded-lg border border-border p-4'>
              <p className='font-medium'>{t('usageImport.activityDefinition')}</p>
              <p className='text-sm'>{config.activityDefinition}</p>
              <p className='mt-2 text-sm'>
                {t('usageImport.configuration')}: {Object.values(config.template.columns).filter(Boolean).join(', ')}
              </p>
            </div>
          )}
          <div className='grid gap-4 sm:grid-cols-2 [&>.it-form-field]:row-span-3 [&>.it-form-field]:grid-rows-subgrid'>
            <ItField label={t('usageImport.coverageFrom')}>
              <ItDateInput
                className={itInputClass}
                required={!!coverageTo}
                value={coverageFrom}
                onChange={(event) => setCoverageFrom(event.target.value)}
              />
            </ItField>
            <ItField label={t('usageImport.coverageTo')} hint={t('usageImport.coverageHint')}>
              <ItDateInput
                className={itInputClass}
                required={!!coverageFrom}
                value={coverageTo}
                onChange={(event) => setCoverageTo(event.target.value)}
                aria-invalid={!validCoverage}
              />
            </ItField>
          </div>
          {requiresRoster && (
            <fieldset className='space-y-2 rounded-md border border-border p-3'>
              <legend className='text-sm font-medium'>{t('usageImport.roster')}</legend>
              <p className='text-sm text-muted-foreground'>{t('usageImport.rosterHelp')}</p>
              <ItQueryState query={rosterSources}>
                <ItQueryState query={rosters}>
                  {selectableRosters.length === 0 && <ItEmpty />}
                  {selectableRosters.map((item) => (
                    <label className='flex min-h-11 items-center gap-2' key={item.id}>
                      <input
                        type='radio'
                        name='roster'
                        checked={roster?.id === item.id}
                        onChange={() => setRoster({ id: item.id, to: item.coverage.to })}
                      />
                      <span>
                        {item.source.name} · {formatDate(item.coverage.to)} · {formatDate(item.createdAt)}
                      </span>
                    </label>
                  ))}
                  <ItPagination
                    page={rosterPage}
                    pageSize={20}
                    total={rosters.data?.data?.pagination.totalItems ?? 0}
                    onChange={setRosterPage}
                  />
                </ItQueryState>
              </ItQueryState>
            </fieldset>
          )}
          <ItField label={t('usageImport.file')} hint={t('usageImport.fileHint')}>
            <input
              type='file'
              required
              className={itInputClass}
              onChange={(event) => setFile(event.target.files?.[0])}
            />
          </ItField>
          <button type='submit' className={itButtonClass} disabled={!canUpload || upload.isPending}>
            {t('usageImport.upload')}
          </button>
        </fieldset>
        {uncertain && (
          <p role='status' className='text-sm text-danger'>
            {t('usageImport.uploadUncertain')}
          </p>
        )}
      </form>
    </section>
  )
}
