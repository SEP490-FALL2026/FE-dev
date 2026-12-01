import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FilePlus2 } from 'lucide-react'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { canCreatePersonalRequest } from '~/entities/request/personal-request-permission'
import { TicketForm } from '~/entities/request/tickets/ticket-form'
import { SoftwareProposalForm } from '~/entities/request/components/software-proposal-form'
import { PolicyAcknowledgementGate } from '~/entities/policy/components/policy-acknowledgement-gate'
import { PersonalSoftwareForm } from '~/entities/request/self-service/personal-software-form'
import { ItPageHeader, ItSegmented } from '../../shared/components/it-page-header'
import { ItQueryState } from '../../shared/components/it-query-state'
import type { ItAdminTabKey } from '../../enums'
const requestModes = ['ticket', 'single', 'group', 'proposal'] as const
type RequestMode = (typeof requestModes)[number]

export function ItPersonalSoftwareRequestView({
  onSelectTab
}: {
  onSelectTab: (tab: ItAdminTabKey, params?: Record<string, string>) => void
}) {
  const { t } = useTranslation('itAdmin')
  const me = useMeGet({ query: { retry: false } })
  const [mode, setMode] = useState<RequestMode>('ticket')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [nextMode, setNextMode] = useState<RequestMode | ''>('')
  const eligible = me.data?.data?.roles.includes('IT_ADMIN') && canCreatePersonalRequest(me.data.data)
  if (!eligible)
    return (
      <ItQueryState query={me}>
        <p role='status'>{t('selfService.unavailable')}</p>
      </ItQueryState>
    )
  return (
    <PolicyAcknowledgementGate>
      <section className='space-y-5'>
        <ItPageHeader icon={FilePlus2} title={t('selfService.create')} />
        <ItSegmented
          label={t('selfService.kind')}
          value={mode}
          items={requestModes.map((key) => ({
            key,
            label: t(`selfService.modes.${key}`)
          }))}
          onChange={(value) => {
            if (!busy) {
              if (dirty) setNextMode(value)
              else setMode(value)
            }
          }}
        />
        {nextMode && (
          <section className='space-y-3'>
            <p>{t('selfService.unsaved')}</p>
            <button type='button' className='min-h-11 underline' onClick={() => setNextMode('')}>
              {t('selfService.keep')}
            </button>
            <button
              type='button'
              className='min-h-11 underline'
              onClick={() => {
                setMode(nextMode)
                setNextMode('')
                setDirty(false)
              }}
            >
              {t('selfService.discard')}
            </button>
          </section>
        )}
        {mode === 'ticket' ? (
          <TicketForm
            disabled={me.isFetching || me.isError}
            onReview={() => onSelectTab('personal-requests')}
            onBusyChange={setBusy}
            onDirty={() => setDirty(true)}
            onCreated={(id) => onSelectTab('personal-requests', { ticketId: id })}
          />
        ) : mode === 'single' || mode === 'group' ? (
          <PersonalSoftwareForm
            key={mode}
            group={mode === 'group'}
            disabled={me.isFetching || me.isError}
            onDirty={() => setDirty(true)}
            onBusyChange={setBusy}
            onReview={() => onSelectTab('personal-requests')}
            onCreated={(id) => onSelectTab('personal-requests', { personalRequestId: id })}
          />
        ) : (
          <div onChangeCapture={() => setDirty(true)}>
            <SoftwareProposalForm
              onBusyChange={setBusy}
              onCreated={(id) => onSelectTab('personal-requests', { personalRequestId: id })}
              onUsePlan={() => {
                setMode('ticket')
                setDirty(false)
              }}
            />
          </div>
        )}
      </section>
    </PolicyAcknowledgementGate>
  )
}
