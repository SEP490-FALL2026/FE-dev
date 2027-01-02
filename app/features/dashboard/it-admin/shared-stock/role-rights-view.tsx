import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useRoleRightList,
  getRoleRightListQueryKey
} from '~/shared/api/generated/operations/role-rights/role-right-list'
import { useRoleRightGrant } from '~/shared/api/generated/operations/role-rights/role-right-grant'
import {
  useSubscriptionList,
  getSubscriptionListQueryKey
} from '~/shared/api/generated/operations/subscriptions/subscription-list'
import {
  useSubscriptionGet,
  getSubscriptionGetQueryKey
} from '~/shared/api/generated/operations/subscriptions/subscription-get'
import {
  useLicenseLotList,
  getLicenseLotListQueryKey
} from '~/shared/api/generated/operations/license-lots/license-lot-list'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useItEvidenceUpload } from '../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../shared/components/it-evidence-upload'
import { ItPagination } from '../shared/components/it-pagination'
import { ItQueryState } from '../shared/components/it-query-state'
import { ItDateInput, ItField, ItFormDialog, itButtonClass, itInputClass } from '../shared/components/it-form'
import { useItMutationFeedback } from '../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../shared/hooks/it-errors'

export function RoleRightsView({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation('itAdmin')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const query = useRoleRightList({ page, pageSize: 20 })
  return (
    <section className='space-y-4'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {t('roleRights.back')}
      </button>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h1 className='text-xl font-semibold'>{t('roleRights.title')}</h1>
        <button type='button' className={itButtonClass} onClick={() => setOpen(true)}>
          {t('roleRights.grant')}
        </button>
      </div>
      <ItQueryState query={query}>
        {query.data?.data?.items.length ? (
          <ul className='divide-y divide-border rounded-lg border border-border'>
            {query.data.data.items.map((item) => (
              <li key={item.assignmentId} className='space-y-1 p-4 text-sm'>
                <p className='font-medium'>
                  {item.holder.fullName} · {item.holder.employeeCode}
                </p>
                <p>
                  {item.application.name} · {item.plan.name}
                </p>
                <p className='text-muted-foreground'>{item.accountIdentifier}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className='text-sm text-muted-foreground'>{t('roleRights.empty')}</p>
        )}
      </ItQueryState>
      <ItPagination page={page} pageSize={20} total={query.data?.data?.pagination.totalItems ?? 0} onChange={setPage} />
      {open && <RoleRightGrantDialog onClose={() => setOpen(false)} />}
    </section>
  )
}

function RoleRightGrantDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('itAdmin')
  const [kind, setKind] = useState<'SUBSCRIPTION_LINE' | 'LICENSE_LOT'>('SUBSCRIPTION_LINE')
  const [page, setPage] = useState(1)
  const [subscriptionId, setSubscription] = useState('')
  const [sourceId, setSource] = useState('')
  const [beneficiary, setBeneficiary] = useState('')
  const [account, setAccount] = useState('')
  const [end, setEnd] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const [beneficiaryError, setBeneficiaryError] = useState(false)
  const [endError, setEndError] = useState(false)
  const me = useMeGet()
  const subscriptions = useSubscriptionList(
    { status: 'ACTIVE', page, pageSize: 100 },
    { query: { enabled: kind === 'SUBSCRIPTION_LINE' } }
  )
  const subscription = useSubscriptionGet(subscriptionId, {
    query: { enabled: kind === 'SUBSCRIPTION_LINE' && !!subscriptionId }
  })
  const lots = useLicenseLotList({ page, pageSize: 100 }, { query: { enabled: kind === 'LICENSE_LOT' } })
  const upload = useItEvidenceUpload('ROLE_RIGHT_EVIDENCE')
  const feedback = useItMutationFeedback(
    [
      getRoleRightListQueryKey(),
      getSubscriptionListQueryKey(),
      getLicenseLotListQueryKey(),
      ...(subscriptionId ? [getSubscriptionGetQueryKey(subscriptionId)] : [])
    ],
    onClose
  )
  const mutation = useRoleRightGrant({
    mutation: {
      ...feedback,
      retry: false,
      onError: async (error) => {
        upload.reject(error)
        const failure = getItError(error)
        setBeneficiaryError(
          ['ROLE_RIGHT.NOT_SPENDING_APPROVER', 'ROLE_RIGHT.BENEFICIARY_NOT_ELIGIBLE'].includes(failure.code)
        )
        setEndError(failure.code === 'ROLE_RIGHT.EXPECTED_END_REQUIRED')
        if (failure.key === 'unknownOutcome') setUncertain(true)
        await feedback.onError(error)
      }
    }
  })
  const employeeId = me.data?.data?.employee.id
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(beneficiary)
  const subscriptionAllowed = subscriptions.data?.data?.items.some(
    (item) =>
      item.id === subscriptionId &&
      item.responsibleItAdminEmployeeId === employeeId &&
      item.seatCounting === 'FIXED' &&
      item.seats !== null
  )
  const validSource =
    me.isSuccess &&
    !me.isFetching &&
    me.data?.data?.roles.includes('IT_ADMIN') &&
    (kind === 'SUBSCRIPTION_LINE'
      ? !subscriptions.isFetching &&
        !subscriptions.isError &&
        !subscription.isFetching &&
        !subscription.isError &&
        subscriptionAllowed &&
        subscription.data?.data?.lines.some((line) => line.id === sourceId && !line.closedOn && line.freeToday > 0)
      : !lots.isFetching &&
        !lots.isError &&
        lots.data?.data?.items.some(
          (item) =>
            item.id === sourceId &&
            item.responsibleItAdminEmployeeId === employeeId &&
            item.purpose !== 'REQUEST' &&
            item.plan.keyBinding === 'ACCOUNT' &&
            (item.grantable ?? 0) > 0
        ))
  return (
    <ItFormDialog
      wide
      title={t('roleRights.grant')}
      onClose={onClose}
      pending={mutation.isPending || upload.pending}
      submitDisabled={!validId || !account.trim() || !validSource || !upload.ready || uncertain}
      submitLabel={t('roleRights.grant')}
      onSubmit={(event) => {
        event.preventDefault()
        if (!validId || !account.trim() || !validSource || !upload.ready || uncertain || mutation.isPending) return
        mutation.mutate({
          data: {
            beneficiaryEmployeeId: beneficiary,
            accountIdentifier: account.trim(),
            source:
              kind === 'SUBSCRIPTION_LINE' ? { kind, subscriptionLineId: sourceId } : { kind, licenseLotId: sourceId },
            ...(end ? { expectedEndDate: end } : {}),
            evidenceDocumentIds: upload.ids
          }
        })
      }}
    >
      <p className='text-sm text-muted-foreground'>{t('roleRights.eligibility')}</p>
      <ItField
        label={t('roleRights.beneficiary')}
        hint={t('roleRights.beneficiaryHint')}
        error={beneficiaryError ? t('roleRights.invalidBeneficiary') : undefined}
      >
        <input
          required
          value={beneficiary}
          onChange={(event) => {
            setBeneficiaryError(false)
            setBeneficiary(event.target.value.trim())
          }}
          className={itInputClass}
        />
      </ItField>
      <ItField label={t('roleRights.sourceKind')}>
        <select
          className={itInputClass}
          value={kind}
          onChange={(event) => {
            setKind(event.target.value as typeof kind)
            setPage(1)
            setSubscription('')
            setSource('')
          }}
        >
          <option value='SUBSCRIPTION_LINE'>{t('roleRights.subscription')}</option>
          <option value='LICENSE_LOT'>{t('roleRights.lot')}</option>
        </select>
      </ItField>
      {kind === 'SUBSCRIPTION_LINE' ? (
        <ItQueryState query={subscriptions}>
          <ItField label={t('roleRights.subscription')}>
            <select
              className={itInputClass}
              value={subscriptionId}
              onChange={(event) => {
                setSubscription(event.target.value)
                setSource('')
              }}
            >
              <option value=''>{t('roleRights.choose')}</option>
              {subscriptions.data?.data?.items
                .filter(
                  (item) =>
                    item.responsibleItAdminEmployeeId === employeeId &&
                    item.seatCounting === 'FIXED' &&
                    item.seats !== null
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.applicationName} · {item.planName}
                  </option>
                ))}
            </select>
          </ItField>
          {(page > 1 || (subscriptions.data?.data?.pagination.totalItems ?? 0) > 100) && (
            <ItPagination
              page={page}
              pageSize={100}
              total={subscriptions.data?.data?.pagination.totalItems ?? 0}
              onChange={setPage}
            />
          )}
          {subscriptionId && (
            <ItQueryState query={subscription}>
              <ItField label={t('roleRights.line')}>
                <select className={itInputClass} value={sourceId} onChange={(event) => setSource(event.target.value)}>
                  <option value=''>{t('roleRights.choose')}</option>
                  {subscription.data?.data?.lines
                    .filter((line) => !line.closedOn && line.freeToday > 0)
                    .map((line) => (
                      <option key={line.id} value={line.id}>
                        {line.plan.name} · {line.freeToday}
                      </option>
                    ))}
                </select>
              </ItField>
            </ItQueryState>
          )}
        </ItQueryState>
      ) : (
        <ItQueryState query={lots}>
          <ItField label={t('roleRights.lot')}>
            <select className={itInputClass} value={sourceId} onChange={(event) => setSource(event.target.value)}>
              <option value=''>{t('roleRights.choose')}</option>
              {lots.data?.data?.items
                .filter(
                  (item) =>
                    item.responsibleItAdminEmployeeId === employeeId &&
                    item.purpose !== 'REQUEST' &&
                    item.plan.keyBinding === 'ACCOUNT' &&
                    (item.grantable ?? 0) > 0
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.plan.name} · {item.purchasedOn}
                  </option>
                ))}
            </select>
          </ItField>
          {(page > 1 || (lots.data?.data?.pagination.totalItems ?? 0) > 100) && (
            <ItPagination
              page={page}
              pageSize={100}
              total={lots.data?.data?.pagination.totalItems ?? 0}
              onChange={setPage}
            />
          )}
        </ItQueryState>
      )}
      <ItField label={t('roleRights.account')}>
        <input
          required
          maxLength={320}
          className={itInputClass}
          value={account}
          onChange={(event) => setAccount(event.target.value)}
        />
      </ItField>
      <ItField label={t('roleRights.end')} error={endError ? t('roleRights.endRequired') : undefined}>
        <ItDateInput
          className={itInputClass}
          value={end}
          onChange={(event) => {
            setEndError(false)
            setEnd(event.target.value)
          }}
        />
      </ItField>
      <ItEvidenceUpload upload={upload} required disabled={mutation.isPending} />
      {uncertain && (
        <p role='status' className='text-sm text-warning'>
          {t('roleRights.unknown')}
        </p>
      )}
    </ItFormDialog>
  )
}
