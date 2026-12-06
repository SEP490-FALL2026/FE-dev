import { ItEvidenceFiles } from './it-evidence-files'
import { useEffect, useState } from 'react'
import { useCallback, useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { MoreHorizontal } from 'lucide-react'
import {
  useLicenseKeyList,
  getLicenseKeyListQueryKey
} from '~/shared/api/generated/operations/license-keys/license-key-list'
import { licenseKeyReveal } from '~/shared/api/generated/operations/license-keys/license-key-reveal'
import { licenseKeyImport } from '~/shared/api/generated/operations/license-keys/license-key-import'
import type { ImportResponseDtoData } from '~/shared/api/generated/model'
import type { KeyPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/license-keys'
import {
  licenseLotKeyImport,
  useLicenseLotGet,
  getLicenseLotGetQueryKey,
  getLicenseLotListQueryKey
} from '~/shared/api/generated/operations/license-lots'
import { getStockSummaryListQueryKey } from '~/shared/api/generated/operations/stock-summary/stock-summary-list'
import { getGrantQueueListQueryKey } from '~/shared/api/generated/operations/grant-queue/grant-queue-list'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItField, ItFormDialog, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { CatalogKeyStatus } from '../enums/license-key-status'
import { ItPendingIcon } from '../../shared/components/it-pending-icon'
import { LicenseKeyCapDialog } from './license-key-cap-dialog'
import { LicenseKeyWithdrawDialog } from './license-key-withdraw-dialog'
export function CatalogKeyVault({ subscriptionId, licenseLotId }: { subscriptionId?: string; licenseLotId?: string }) {
  const { t: translate } = useTranslation('itCatalog')
  const { t: evidenceText } = useTranslation('itEvidence')
  const [evidenceKey, setEvidenceKey] = useState('')
  const { t: common } = useTranslation('itAdmin')
  const [page, setPage] = useState(1)
  const [secret, setSecret] = useState<{ id: string; value: string }>()
  const [revealId, setRevealId] = useState<string>()
  const [capKey, setCapKey] = useState<KeyPageResponseDtoDataItemsItem>()
  const [withdrawKey, setWithdrawKey] = useState<KeyPageResponseDtoDataItemsItem>()
  const [withdrawing, setWithdrawing] = useState(false)
  const [text, setText] = useState('')
  const [maxActivations, setMaxActivations] = useState('')
  const [initialActivationsUsed, setInitialActivationsUsed] = useState('')
  const [result, setResult] = useState<ImportResponseDtoData>()
  const revealEpoch = useRef(0)
  const cancelReveal = useCallback(() => {
    revealEpoch.current++
  }, [])
  const clearSecret = useCallback(() => {
    cancelReveal()
    setSecret(undefined)
  }, [cancelReveal])
  const retrySeconds = useAdminRetryDelay()
  const query = useLicenseKeyList({ ...(licenseLotId ? { licenseLotId } : { subscriptionId }), page, pageSize: 20 })
  const lot = useLicenseLotGet(licenseLotId ?? '', { query: { enabled: !!licenseLotId } })
  const me = useMeGet()
  const canWithdraw = me.isSuccess && !me.isFetching && me.data?.data?.roles?.includes('IT_ADMIN') === true
  const latestWithdrawKey = query.data?.data?.items.find((key) => key.id === withdrawKey?.id)
  const withdrawalEligible =
    canWithdraw &&
    !query.isError &&
    !query.isFetching &&
    latestWithdrawKey?.status === CatalogKeyStatus.IN_STORE &&
    !latestWithdrawKey.withdrawnAt &&
    !latestWithdrawKey.assignmentId
  const canImport =
    !licenseLotId ||
    (me.isSuccess &&
      !me.isFetching &&
      me.data?.data?.roles?.includes('IT_ADMIN') === true &&
      !!me.data?.data?.employee.id &&
      me.data.data.employee.id === lot.data?.data?.responsibleItAdminEmployeeId &&
      !lot.isFetching &&
      !lot.isError)
  const feedback = useItMutationFeedback([
    getLicenseKeyListQueryKey(),
    getLicenseLotListQueryKey(),
    getStockSummaryListQueryKey(),
    getGrantQueueListQueryKey(),
    ...(licenseLotId ? [getLicenseLotGetQueryKey(licenseLotId)] : [])
  ])
  useEffect(() => {
    const hideWhenBackgrounded = () => {
      if (document.hidden) clearSecret()
    }
    window.addEventListener('blur', clearSecret)
    document.addEventListener('visibilitychange', hideWhenBackgrounded)
    return () => {
      cancelReveal()
      window.removeEventListener('blur', clearSecret)
      document.removeEventListener('visibilitychange', hideWhenBackgrounded)
    }
  }, [clearSecret, cancelReveal])
  useEffect(() => {
    if (!secret) return
    const timer = window.setTimeout(clearSecret, 30000)
    return () => window.clearTimeout(timer)
  }, [secret, clearSecret])
  const reveal = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: async (id: string) => {
      const epoch = ++revealEpoch.current
      setSecret(undefined)
      const response = await licenseKeyReveal(id)
      if (response.data && epoch === revealEpoch.current) setSecret(response.data)
    },
    onError: feedback.onError,
    onSuccess: () => setRevealId(undefined)
  })
  const parsedMaxActivations = maxActivations.trim() ? Number(maxActivations.trim()) : undefined
  const parsedInitialActivationsUsed = initialActivationsUsed.trim() ? Number(initialActivationsUsed.trim()) : undefined
  const imported = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: async () => {
      const body = {
        keys: text
          .split('\n')
          .map((value) => value.trim())
          .filter(Boolean),
        ...(parsedMaxActivations !== undefined ? { maxActivations: parsedMaxActivations } : {}),
        ...(parsedInitialActivationsUsed !== undefined ? { initialActivationsUsed: parsedInitialActivationsUsed } : {})
      }
      const response = licenseLotId
        ? await licenseLotKeyImport(licenseLotId, body)
        : await licenseKeyImport({ ...body, subscriptionId: subscriptionId ?? '' })
      setResult(response.data)
      setText('')
      setMaxActivations('')
      setInitialActivationsUsed('')
    },
    onSuccess: feedback.onSuccess,
    onError: feedback.onError
  })
  const keys = text
    .split('\n')
    .map((value) => value.trim())
    .filter(Boolean)
  const maxActivationsInvalid =
    parsedMaxActivations !== undefined &&
    (!Number.isInteger(parsedMaxActivations) || parsedMaxActivations < 1 || parsedMaxActivations > 100000)
  const initialActivationsInvalid =
    parsedInitialActivationsUsed !== undefined &&
    (!Number.isInteger(parsedInitialActivationsUsed) ||
      parsedInitialActivationsUsed < 0 ||
      parsedInitialActivationsUsed > 100000)
  const invalid =
    keys.length === 0 ||
    keys.length > (licenseLotId ? 200 : 1000) ||
    keys.some((value) => value.length > 512) ||
    maxActivationsInvalid ||
    initialActivationsInvalid
  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4'>
        <div>
          <h2 className='font-semibold'>{common('stock.vaultTitle')}</h2>
          <p className='mt-1 text-sm text-muted-foreground'>{common('stock.vaultHint')}</p>
        </div>
        <a className={itButtonClass} href='#import-license-keys'>
          {common('stock.importKeys')}
        </a>
      </div>
      <p className='text-sm text-muted-foreground'>{translate('keys.revealHint')}</p>
      <ItQueryState query={query}>
        {query.data?.data?.summary && typeof query.data.data.summary.usableKeys === 'number' && (
          <p className='text-sm text-muted-foreground'>
            {common('stock.usableKeys', { count: query.data.data.summary.usableKeys })}
          </p>
        )}
        <div className='space-y-3'>
          {query.data?.data?.items.map((key) => (
            <article
              key={key.id}
              className='flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3'
            >
              <div>
                <p className='break-all font-mono text-sm'>{secret?.id === key.id ? secret.value : key.masked}</p>
                <p className='text-xs text-muted-foreground'>
                  {translate(`keyStates.${Object.hasOwn(CatalogKeyStatus, key.status) ? key.status : 'UNKNOWN'}`, {
                    defaultValue: translate('unknown')
                  })}
                  {typeof key.maxActivations === 'number' && (
                    <>
                      {' '}
                      ·{' '}
                      {translate('keyCap.usage', {
                        used: key.activationsUsed ?? 0,
                        max: key.maxActivations,
                        open: key.openActivations ?? 0
                      })}
                    </>
                  )}
                  {key.capReached && (
                    <span className='ml-2 inline-flex rounded bg-warning/15 px-1.5 py-0.5 text-warning-ink'>
                      {translate('keyCap.capReached')}
                    </span>
                  )}
                  {key.withdrawnAt && <span className='ml-2 text-danger'>{translate('keyWithdrawal.withdrawn')}</span>}
                </p>
              </div>
              <div className='flex flex-wrap gap-2'>
                {!key.withdrawnAt && (canImport || canWithdraw) && (
                  <details className='relative'>
                    <summary
                      className={`${itButtonClass} cursor-pointer list-none`}
                      aria-disabled={withdrawing}
                      onClick={(event) => {
                        if (withdrawing) event.preventDefault()
                      }}
                    >
                      <MoreHorizontal aria-hidden className='size-4' strokeWidth={1.5} />
                      <span className='sr-only'>{translate('keyWithdrawal.actions')}</span>
                    </summary>
                    <div className='absolute right-0 z-10 mt-1 grid min-w-48 gap-1 rounded-md border border-border bg-surface p-1 shadow-lg'>
                      {canImport && !key.withdrawnAt && typeof key.maxActivations === 'number' && key.updatedAt && (
                        <button
                          type='button'
                          className={itButtonClass}
                          disabled={withdrawing}
                          onClick={() => setCapKey(key)}
                        >
                          {translate('keyCap.raiseButton')}
                        </button>
                      )}
                      {canWithdraw &&
                        key.status === CatalogKeyStatus.IN_STORE &&
                        !key.withdrawnAt &&
                        !key.assignmentId && (
                          <button
                            type='button'
                            className={itButtonClass}
                            disabled={
                              withdrawing || reveal.isPending || retrySeconds > 0 || query.isError || query.isFetching
                            }
                            aria-busy={withdrawing && withdrawKey?.id === key.id}
                            onClick={() => setWithdrawKey(key)}
                          >
                            {retrySeconds > 0
                              ? common('retryIn', { count: retrySeconds })
                              : translate('keyWithdrawal.button')}
                          </button>
                        )}
                    </div>
                  </details>
                )}
                <button
                  className={itButtonClass}
                  disabled={!!key.withdrawnAt || withdrawing || reveal.isPending || retrySeconds > 0}
                  aria-busy={reveal.isPending}
                  onClick={() => {
                    if (secret?.id === key.id) clearSecret()
                    else {
                      clearSecret()
                      setRevealId(key.id)
                    }
                  }}
                >
                  {retrySeconds > 0
                    ? common('retryIn', { count: retrySeconds })
                    : translate(
                        secret?.id === key.id ? 'keys.hide' : reveal.isPending ? 'keys.revealing' : 'keys.reveal'
                      )}
                </button>
              </div>
              <details
                onToggle={(event) => {
                  if (event.currentTarget.open) setEvidenceKey(key.id)
                }}
              >
                <summary className={`${itButtonClass} cursor-pointer`}>{evidenceText('title')}</summary>
                {evidenceKey === key.id && <ItEvidenceFiles key={key.id} ownerKind='LICENSE_KEY' ownerId={key.id} />}
              </details>
            </article>
          ))}
          {query.data?.data?.items.length === 0 && <ItEmpty />}
        </div>
      </ItQueryState>
      <ItPagination
        page={page}
        total={query.data?.data?.pagination.totalItems ?? 0}
        pageSize={20}
        onChange={(value) => {
          clearSecret()
          setPage(value)
        }}
        disabled={reveal.isPending || withdrawing}
      />
      <form
        id='import-license-keys'
        className='space-y-3'
        onSubmit={(event) => {
          event.preventDefault()
          if (canImport && !invalid && !imported.isPending && !retrySeconds) imported.mutate()
        }}
      >
        <h2 className='section-accent text-lg font-semibold tracking-tight'>{common('stock.importKeys')}</h2>
        <ItField label={translate('keys.lines')} hint={translate(licenseLotId ? 'keys.lotLimit' : 'keys.limit')}>
          <textarea
            required
            autoComplete='off'
            spellCheck={false}
            placeholder={translate('placeholders.keys')}
            value={text}
            disabled={imported.isPending}
            className={itInputClass}
            onChange={(event) => setText(event.target.value)}
          />
        </ItField>
        <div className='grid gap-3 sm:grid-cols-2'>
          <ItField label={translate('keys.maxActivations')} hint={translate('keys.maxActivationsHint')}>
            <input
              type='number'
              min={1}
              max={100000}
              step={1}
              value={maxActivations}
              disabled={imported.isPending}
              className={itInputClass}
              onChange={(event) => setMaxActivations(event.target.value)}
            />
          </ItField>
          <ItField label={translate('keys.initialActivationsUsed')} hint={translate('keys.initialActivationsUsedHint')}>
            <input
              type='number'
              min={0}
              max={100000}
              step={1}
              value={initialActivationsUsed}
              disabled={imported.isPending}
              className={itInputClass}
              onChange={(event) => setInitialActivationsUsed(event.target.value)}
            />
          </ItField>
        </div>
        <button
          className={itButtonClass}
          disabled={!canImport || invalid || imported.isPending || retrySeconds > 0 || query.isError}
          aria-busy={imported.isPending}
        >
          <ItPendingIcon pending={imported.isPending} />
          {retrySeconds > 0
            ? common('retryIn', { count: retrySeconds })
            : translate(imported.isPending ? 'keys.importing' : 'keys.import')}
        </button>
      </form>
      {result && (
        <div className='space-y-2'>
          <p>{translate('keys.result', { count: result.imported })}</p>
          {result.errors.map((error) => (
            <p key={error.line} className='text-sm text-danger'>
              {translate('keys.row', { number: error.line })} ·{' '}
              {translate(`keyErrors.${error.code}`, { defaultValue: translate('keys.invalidLine') })}
            </p>
          ))}
          {result.summary.warning && (
            <p className='text-sm text-muted-foreground'>
              {translate(`keyWarnings.${result.summary.warning}`, { defaultValue: translate('unknown') })}
            </p>
          )}
        </div>
      )}
      {revealId && (
        <ItFormDialog
          title={translate('keys.reveal')}
          pending={reveal.isPending}
          submitLabel={translate('keys.confirmReveal')}
          onClose={() => setRevealId(undefined)}
          onSubmit={(event) => {
            event.preventDefault()
            if (!reveal.isPending) reveal.mutate(revealId)
          }}
        >
          <p className='text-sm'>{translate('keys.revealConfirm')}</p>
        </ItFormDialog>
      )}
      {capKey && (
        <LicenseKeyCapDialog licenseKey={capKey} licenseLotId={licenseLotId} onClose={() => setCapKey(undefined)} />
      )}
      {withdrawKey && (
        <LicenseKeyWithdrawDialog
          licenseKey={withdrawKey}
          eligible={withdrawalEligible}
          licenseLotId={licenseLotId}
          onClose={() => setWithdrawKey(undefined)}
          onPendingChange={setWithdrawing}
          onWithdrawn={() => {
            if (secret?.id === withdrawKey.id) clearSecret()
          }}
        />
      )}
    </div>
  )
}
