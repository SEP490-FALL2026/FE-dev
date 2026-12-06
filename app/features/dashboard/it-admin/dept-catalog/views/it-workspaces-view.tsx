import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWorkspaceList } from '~/shared/api/generated/operations/workspaces'
import type { WorkspaceListFlag } from '~/shared/api/generated/model/workspaces'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { itPrimaryClass } from '../../shared/components/it-form'
import { WorkspaceDetail } from '../components/workspace-detail'
import { WorkspaceEditor } from '../components/workspace-editor'
import { WorkspaceSubscriptions } from '../components/workspace-subscriptions'
import { SubscriptionDetail } from '../components/subscription-detail'

export function ItWorkspacesView({
  initialId = '',
  initialFlag,
  subscriptionId = '',
  onBackFromSubscription,
  onOpen
}: {
  initialId?: string
  initialFlag?: WorkspaceListFlag
  subscriptionId?: string
  onBackFromSubscription?: () => void
  onOpen?: (id: string, subscriptionId?: string) => void
}) {
  const { t } = useTranslation('itInventory')
  const [localSelected, setSelected] = useState(initialId)
  const [localSubscription, setSubscription] = useState(subscriptionId)
  const selected = onOpen ? initialId : localSelected
  const selectedSubscription = onOpen ? subscriptionId : localSubscription
  const [page, setPage] = useState(1)
  const [flag, setFlag] = useState<WorkspaceListFlag | undefined>(initialFlag)
  const [creating, setCreating] = useState(false)
  const query = useWorkspaceList(
    { page, pageSize: 20, ...(flag ? { flag } : {}) },
    { query: { enabled: !selected && !selectedSubscription } }
  )
  const open = (id: string, nextSubscriptionId = '') => {
    setSelected(id)
    setSubscription(nextSubscriptionId)
    onOpen?.(id, nextSubscriptionId)
  }
  if (selectedSubscription && !selected)
    return (
      <SubscriptionDetail
        key={selectedSubscription}
        id={selectedSubscription}
        onBack={(workspaceId) => {
          if (onBackFromSubscription) onBackFromSubscription()
          else open(workspaceId ?? '')
        }}
      />
    )
  if (selected)
    return (
      <WorkspaceDetail
        key={selected}
        id={selected}
        subscriptionId={selectedSubscription}
        onOpenSubscription={(next) => open(selected, next)}
        onBackFromSubscription={onBackFromSubscription}
        onBack={() => open('')}
      />
    )
  return (
    <section className='space-y-5'>
      <header className='flex flex-wrap items-center justify-between gap-3'>
        <h1 className='text-2xl font-semibold tracking-tight [text-wrap:balance]'>{t('workspaces')}</h1>
        <button type='button' className={itPrimaryClass} onClick={() => setCreating(true)}>
          {t('createWorkspace')}
        </button>
      </header>
      <ItChoiceSelect
        label={t('flag')}
        value={flag ?? ''}
        options={[
          { value: '', label: t('all') },
          ...(['ADMINS_BELOW_MINIMUM', 'NO_OWNER_EMAIL', 'NO_RESPONSIBLE'] as const).map((value) => ({
            value,
            label: t(`flags.${value}`)
          }))
        ]}
        onChange={(value) => {
          setFlag(
            ['ADMINS_BELOW_MINIMUM', 'NO_OWNER_EMAIL', 'NO_RESPONSIBLE'].find((flag) => flag === value) as
              WorkspaceListFlag | undefined
          )
          setPage(1)
        }}
      />
      <ItQueryState query={query}>
        <div className='divide-y divide-border rounded-lg border border-border'>
          {query.data?.data?.items.map((item) => (
            <article key={item.id} className='space-y-2 p-4'>
              <button
                type='button'
                className='min-h-11 break-words text-left font-semibold text-primary-ink hover:underline'
                onClick={() => open(item.id)}
              >
                {item.name}
              </button>
              <p className='text-sm text-muted-foreground'>
                {item.vendor.name} · {item.responsibleItAdmin?.name ?? t('unknown')}
              </p>
              {item.flags.map((value) => (
                <p key={value} className='text-sm text-warning'>
                  {t(`flags.${value}`)}
                </p>
              ))}
              <WorkspaceSubscriptions workspaceId={item.id} compact onOpen={(next) => open(item.id, next)} />
            </article>
          ))}
        </div>
        {query.data?.data?.items.length === 0 && <ItEmpty />}
      </ItQueryState>
      <ItPagination page={page} pageSize={20} total={query.data?.data?.pagination.totalItems ?? 0} onChange={setPage} />
      {creating && <WorkspaceEditor onClose={() => setCreating(false)} onCreated={open} />}
    </section>
  )
}
