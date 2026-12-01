import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWorkspaceGet } from '~/shared/api/generated/operations/workspaces'
import { useSubscriptionList } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { itButtonClass } from '../../shared/components/it-form'
import { WorkspaceEditor } from './workspace-editor'
import { WorkspaceAdminsEditor } from './workspace-admins-editor'
import { WorkspaceSubscriptionCreate } from './workspace-subscription-create'
import { SubscriptionDetail } from './subscription-detail'

export function WorkspaceDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { t } = useTranslation('itInventory')
  const query = useWorkspaceGet(id, { query: { staleTime: 0 } })
  const me = useMeGet()
  const [page, setPage] = useState(1)
  const [editor, setEditor] = useState<'profile' | 'admins' | 'subscription'>()
  const [subscription, setSubscription] = useState('')
  const subscriptions = useSubscriptionList(
    { workspaceId: id, page, pageSize: 20 },
    { query: { enabled: !subscription } }
  )
  const workspace = query.data?.data
  const canEdit =
    !query.isFetching &&
    !query.isError &&
    !me.isError &&
    !!workspace &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    workspace.responsibleItAdmin?.employeeId === me.data.data.employee.id
  if (subscription) return <SubscriptionDetail id={subscription} onBack={() => setSubscription('')} />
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
                [t('responsible'), workspace.responsibleItAdmin?.name ?? t('unknown')],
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
              <ItQueryState query={subscriptions}>
                {subscriptions.data?.data?.items.map((item) => (
                  <button
                    type='button'
                    key={item.id}
                    className={`${itButtonClass} block w-full text-left`}
                    onClick={() => setSubscription(item.id)}
                  >
                    {item.planName} · {t('openSubscription')}
                  </button>
                ))}
                {subscriptions.data?.data?.items.length === 0 && <ItEmpty />}
              </ItQueryState>
              <ItPagination
                page={page}
                pageSize={20}
                total={subscriptions.data?.data?.pagination.totalItems ?? 0}
                onChange={setPage}
              />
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
                  setSubscription(next)
                }}
              />
            )}
          </>
        )}
      </ItQueryState>
    </section>
  )
}
