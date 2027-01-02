import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useItAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import { useSubscriptionList } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions/subscription-get'
import type { UpdateWorkspaceBodyDtoEmergencyAccount } from '~/shared/api/generated/model/workspaces'
import { ItDateInput, ItField, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItQueryState } from '../../shared/components/it-query-state'

type Account = NonNullable<UpdateWorkspaceBodyDtoEmergencyAccount>

export function WorkspaceEmergencyFields({
  workspaceId,
  value,
  originalHolder,
  originalLine,
  error,
  onChange
}: {
  workspaceId: string
  value: Account | null
  originalHolder?: { employeeId: string; name: string }
  originalLine?: { id: string; subscriptionId: string; planName: string } | null
  error?: string
  onChange: (value: Account | null) => void
}) {
  const { t } = useTranslation('itInventory')
  const [adminPage, setAdminPage] = useState(1)
  const [subscriptionPage, setSubscriptionPage] = useState(1)
  const [subscriptionId, setSubscriptionId] = useState(originalLine?.subscriptionId ?? '')
  const [holderLabel, setHolderLabel] = useState(originalHolder?.name ?? '')
  const [subscriptionLabel, setSubscriptionLabel] = useState('')
  const admins = useItAdminList({ page: adminPage, pageSize: 100 }, { query: { enabled: !!value } })
  const subscriptions = useSubscriptionList(
    { workspaceId, status: 'ACTIVE', page: subscriptionPage, pageSize: 100 },
    { query: { enabled: !!value?.occupiesSeat } }
  )
  const subscription = useSubscriptionGet(subscriptionId, {
    query: { enabled: !!value?.occupiesSeat && !!subscriptionId }
  })
  const selectableLines =
    subscription.data?.data?.status === 'ACTIVE' && subscription.data.data.workspace?.id === workspaceId
      ? subscription.data.data.lines.filter((line) => !line.closedOn)
      : []
  const update = (patch: Partial<Account>) => {
    if (value) onChange({ ...value, ...patch })
  }
  return (
    <section className='space-y-3 rounded-lg border border-border p-4'>
      <h2 className='font-semibold'>{t('emergencyAccount.title')}</h2>
      {error && (
        <p role='alert' className='text-sm text-danger'>
          {error}
        </p>
      )}
      {!value ? (
        <button
          type='button'
          className={itButtonClass}
          onClick={() => onChange({ identity: '', holderEmployeeId: '', lastReviewedOn: '', occupiesSeat: false })}
        >
          {t('emergencyAccount.add')}
        </button>
      ) : (
        <>
          <ItField label={t('emergencyAccount.identity')}>
            <input
              required
              maxLength={1000}
              value={value.identity}
              onChange={(event) => update({ identity: event.target.value })}
              className={itInputClass}
            />
          </ItField>
          <ItQueryState query={admins}>
            <ItField label={t('emergencyAccount.holder')}>
              <select
                required
                value={value.holderEmployeeId}
                onChange={(event) => {
                  setHolderLabel(event.target.selectedOptions[0]?.text ?? '')
                  update({ holderEmployeeId: event.target.value })
                }}
                className={itInputClass}
              >
                <option value=''>{t('emergencyAccount.choose')}</option>
                {value.holderEmployeeId &&
                  !admins.data?.data?.items.some((item) => item.employeeId === value.holderEmployeeId) && (
                    <option value={value.holderEmployeeId}>
                      {originalHolder?.employeeId === value.holderEmployeeId
                        ? originalHolder.name
                        : holderLabel || value.holderEmployeeId}
                    </option>
                  )}
                {admins.data?.data?.items.map((item) => (
                  <option key={item.employeeId} value={item.employeeId}>
                    {item.fullName} · {item.employeeCode}
                  </option>
                ))}
              </select>
            </ItField>
            {(adminPage > 1 || (admins.data?.data?.pagination.totalItems ?? 0) > 100) && (
              <ItPagination
                page={adminPage}
                pageSize={100}
                total={admins.data?.data?.pagination.totalItems ?? 0}
                onChange={setAdminPage}
              />
            )}
          </ItQueryState>
          <ItField label={t('emergencyAccount.reviewedOn')}>
            <ItDateInput
              required
              value={value.lastReviewedOn}
              onChange={(event) => update({ lastReviewedOn: event.target.value })}
              className={itInputClass}
            />
          </ItField>
          <label className='flex min-h-11 items-center gap-2'>
            <input
              type='checkbox'
              checked={value.occupiesSeat}
              onChange={(event) =>
                update({
                  occupiesSeat: event.target.checked,
                  ...(event.target.checked ? {} : { subscriptionLineId: null })
                })
              }
            />
            {t('emergencyAccount.occupiesSeat')}
          </label>
          {value.occupiesSeat && (
            <ItQueryState query={subscriptions}>
              <ItField label={t('emergencyAccount.subscription')}>
                <select
                  value={subscriptionId}
                  onChange={(event) => {
                    setSubscriptionId(event.target.value)
                    setSubscriptionLabel(event.target.selectedOptions[0]?.text ?? '')
                  }}
                  className={itInputClass}
                >
                  <option value=''>{t('emergencyAccount.choose')}</option>
                  {subscriptionId && !subscriptions.data?.data?.items.some((item) => item.id === subscriptionId) && (
                    <option value={subscriptionId}>{subscriptionLabel || subscriptionId}</option>
                  )}
                  {subscriptions.data?.data?.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.applicationName} · {item.planName}
                    </option>
                  ))}
                </select>
              </ItField>
              {(subscriptionPage > 1 || (subscriptions.data?.data?.pagination.totalItems ?? 0) > 100) && (
                <ItPagination
                  page={subscriptionPage}
                  pageSize={100}
                  total={subscriptions.data?.data?.pagination.totalItems ?? 0}
                  onChange={setSubscriptionPage}
                />
              )}
              {subscriptionId && (
                <ItQueryState query={subscription}>
                  <ItField label={t('emergencyAccount.line')}>
                    <select
                      value={value.subscriptionLineId ?? ''}
                      onChange={(event) => update({ subscriptionLineId: event.target.value || null })}
                      className={itInputClass}
                    >
                      <option value=''>{t('emergencyAccount.noLine')}</option>
                      {value.subscriptionLineId &&
                        !selectableLines.some((line) => line.id === value.subscriptionLineId) && (
                          <option value={value.subscriptionLineId}>
                            {originalLine?.id === value.subscriptionLineId
                              ? originalLine.planName
                              : value.subscriptionLineId}
                          </option>
                        )}
                      {selectableLines.map((line) => (
                        <option key={line.id} value={line.id}>
                          {line.plan.name}
                        </option>
                      ))}
                    </select>
                  </ItField>
                </ItQueryState>
              )}
            </ItQueryState>
          )}
          <button type='button' className={itButtonClass} onClick={() => onChange(null)}>
            {t('emergencyAccount.remove')}
          </button>
        </>
      )}
    </section>
  )
}
