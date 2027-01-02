import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWorkspaceGet } from '~/shared/api/generated/operations/workspaces'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { WorkspaceEditor } from './workspace-editor'
import { WorkspaceAdminsEditor } from './workspace-admins-editor'
import { WorkspaceSubscriptionCreate } from './workspace-subscription-create'
import { SubscriptionDetail } from './subscription-detail'
import { WorkspaceSubscriptions } from './workspace-subscriptions'

export function WorkspaceDetail({
  id,
  subscriptionId,
  onOpenSubscription,
  onBackFromSubscription,
  onBack
}: {
  id: string
  subscriptionId?: string
  onOpenSubscription?: (id: string) => void
  onBackFromSubscription?: () => void
  onBack: () => void
}) {
  const { t } = useTranslation('itInventory')
  const query = useWorkspaceGet(id, { query: { staleTime: 0 } })
  const me = useMeGet()
  const [editor, setEditor] = useState<'profile' | 'admins' | 'subscription'>()
  const [localSubscription, setSubscription] = useState('')
  const subscription = onOpenSubscription ? subscriptionId : localSubscription
  const openSubscription = (next: string) => {
    setSubscription(next)
    onOpenSubscription?.(next)
  }
  const workspace = query.data?.data
  const canEdit =
    !query.isFetching &&
    !query.isError &&
    !me.isError &&
    !!workspace &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    workspace.responsibleItAdmin?.employeeId === me.data.data.employee.id
  if (subscription)
    return (
      <SubscriptionDetail
        key={subscription}
        id={subscription}
        onBack={onBackFromSubscription ?? (() => openSubscription(''))}
      />
    )
  return (
    <section className='space-y-5'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {t('back')}
      </button>
      <ItQueryState query={query}>
        {workspace && (
          <>
            <h1 className='break-words text-2xl font-semibold tracking-tight [text-wrap:balance]'>{workspace.name}</h1>
            <dl className='grid gap-4 sm:grid-cols-2'>
              {[
                [t('vendor'), workspace.vendor.name],
                [t('workspaceResponsible'), workspace.responsibleItAdmin?.name ?? t('unknown')],
                [t('email'), workspace.ownerAccountEmail ?? t('unknown')],
                [t('note'), workspace.adminNote ?? t('unknown')]
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className='text-sm text-muted-foreground'>{label}</dt>
                  <dd className='break-words'>{value}</dd>
                </div>
              ))}
            </dl>
            {!canEdit && <p className='text-sm text-muted-foreground'>{t('readOnly')}</p>}
            <div className='flex flex-wrap gap-2'>
              <button type='button' className={itButtonClass} disabled={!canEdit} onClick={() => setEditor('profile')}>
                {t('editWorkspace')}
              </button>
              <button type='button' className={itButtonClass} disabled={!canEdit} onClick={() => setEditor('admins')}>
                {t('editAdmins')}
              </button>
            </div>
            <section className='space-y-2'>
              <h2 className='font-semibold'>{t('emergencyAccount.title')}</h2>
              {workspace.emergencyAccount ? (
                <dl className='grid gap-3 sm:grid-cols-2'>
                  <div>
                    <dt className='text-sm text-muted-foreground'>{t('emergencyAccount.identity')}</dt>
                    <dd>{workspace.emergencyAccount.identity}</dd>
                  </div>
                  <div>
                    <dt className='text-sm text-muted-foreground'>{t('emergencyAccount.holder')}</dt>
                    <dd>{workspace.emergencyAccount.holder.name}</dd>
                  </div>
                  <div>
                    <dt className='text-sm text-muted-foreground'>{t('emergencyAccount.seatState')}</dt>
                    <dd>
                      {t(`emergencyAccount.states.${workspace.emergencyAccount.seatState}`, {
                        defaultValue: t('unknown')
                      })}
                    </dd>
                  </div>
                  {workspace.emergencyAccount.subscriptionLine && (
                    <div>
                      <dt className='text-sm text-muted-foreground'>{t('emergencyAccount.line')}</dt>
                      <dd>{workspace.emergencyAccount.subscriptionLine.planName}</dd>
                    </div>
                  )}
                </dl>
              ) : (
                <p className='text-sm text-muted-foreground'>{t('emergencyAccount.none')}</p>
              )}
            </section>
            <section className='space-y-2'>
              <h2 className='font-semibold'>{t('admins')}</h2>
              {workspace.admins.map((admin) => (
                <p key={admin.employeeId} className='text-sm'>
                  {admin.name} · {t(`role.${admin.role}`)}
                </p>
              ))}
            </section>
            <section className='space-y-3'>
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <h2 className='font-semibold'>{t('subscription')}</h2>
                <button
                  type='button'
                  className={itButtonClass}
                  disabled={!me.data?.data?.roles.includes('IT_ADMIN')}
                  onClick={() => setEditor('subscription')}
                >
                  {t('createSubscription')}
                </button>
              </div>
              <WorkspaceSubscriptions workspaceId={id} onOpen={openSubscription} />
            </section>
            {editor === 'profile' && (
              <WorkspaceEditor workspace={workspace} canEdit={canEdit} onClose={() => setEditor(undefined)} />
            )}
            {editor === 'admins' && (
              <WorkspaceAdminsEditor workspace={workspace} canEdit={canEdit} onClose={() => setEditor(undefined)} />
            )}
            {editor === 'subscription' && (
              <WorkspaceSubscriptionCreate
                workspaceId={id}
                vendorId={workspace.vendor.id}
                onClose={() => setEditor(undefined)}
                onCreated={(next) => {
                  setEditor(undefined)
                  openSubscription(next)
                }}
              />
            )}
          </>
        )}
      </ItQueryState>
    </section>
  )
}
