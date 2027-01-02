import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWorkspaceCreate, useWorkspaceUpdate } from '~/shared/api/generated/operations/workspaces'
import { useVendorList } from '~/shared/api/generated/operations/vendors/vendor-list'
import type {
  WorkspaceDetailResponseDtoData,
  UpdateWorkspaceBodyDtoEmergencyAccount
} from '~/shared/api/generated/model/workspaces'
import { ItField, ItFormDialog, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { useWorkspaceFeedback } from '../hooks/use-workspace-feedback'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { WorkspaceEmergencyFields } from './workspace-emergency-fields'
import { emergencyAccountPayload, rebaseEmergencyAccount } from '../emergency-account-payload'
import { getItError } from '../../shared/hooks/it-errors'

export function WorkspaceEditor({
  workspace,
  vendorId,
  canEdit = true,
  onClose,
  onCreated
}: {
  workspace?: NonNullable<WorkspaceDetailResponseDtoData>
  vendorId?: string
  canEdit?: boolean
  onClose: () => void
  onCreated?: (id: string) => void
}) {
  const { t } = useTranslation('itInventory')
  const [name, setName] = useState(workspace?.name ?? '')
  const [email, setEmail] = useState(workspace?.ownerAccountEmail ?? '')
  const [note, setNote] = useState(workspace?.adminNote ?? '')
  const [transfer, setTransfer] = useState(workspace?.ownerTransferProcedure ?? '')
  const [baselineProfile, setBaselineProfile] = useState(() => ({
    name: workspace?.name ?? '',
    email: workspace?.ownerAccountEmail ?? '',
    note: workspace?.adminNote ?? '',
    transfer: workspace?.ownerTransferProcedure ?? ''
  }))
  const [vendor, setVendor] = useState(vendorId ?? '')
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(workspace?.updatedAt)
  const [emergencyError, setEmergencyError] = useState<'withoutSeat' | 'notFound' | 'notServing' | 'full'>()
  const originalAccount: UpdateWorkspaceBodyDtoEmergencyAccount = workspace?.emergencyAccount
    ? {
        identity: workspace.emergencyAccount.identity,
        occupiesSeat: workspace.emergencyAccount.occupiesSeat,
        holderEmployeeId: workspace.emergencyAccount.holder.employeeId,
        lastReviewedOn: workspace.emergencyAccount.lastReviewedOn,
        subscriptionLineId: workspace.emergencyAccount.subscriptionLine?.id ?? null
      }
    : null
  const [emergencyAccount, setEmergencyAccount] = useState<UpdateWorkspaceBodyDtoEmergencyAccount>(originalAccount)
  const [baselineAccount, setBaselineAccount] = useState<UpdateWorkspaceBodyDtoEmergencyAccount>(originalAccount)
  const vendors = useVendorList({ page, pageSize: 100 }, { query: { enabled: !workspace && !vendorId } })
  const feedback = useWorkspaceFeedback(workspace?.id, onClose)
  const create = useWorkspaceCreate({
    mutation: {
      ...feedback,
      retry: false,
      onSuccess: async (response) => {
        await feedback.onSuccess()
        if (response.data) onCreated?.(response.data.id)
      }
    }
  })
  const update = useWorkspaceUpdate({
    mutation: {
      ...feedback,
      retry: false,
      onError: async (error) => {
        const code = getItError(error).code
        const fieldError = (
          {
            'WORKSPACE.EMERGENCY_LINE_WITHOUT_SEAT': 'withoutSeat',
            'WORKSPACE.EMERGENCY_LINE_NOT_FOUND': 'notFound',
            'WORKSPACE.EMERGENCY_LINE_NOT_SERVING': 'notServing',
            'WORKSPACE.EMERGENCY_LINE_FULL': 'full'
          } as const
        )[code as 'WORKSPACE.EMERGENCY_LINE_WITHOUT_SEAT']
        setEmergencyError(fieldError)
        await feedback.onError(error)
      }
    }
  })
  const pending = create.isPending || update.isPending
  const changed = !!workspace && version !== workspace.updatedAt
  const validAccount =
    !emergencyAccount ||
    (!!emergencyAccount.identity.trim() && !!emergencyAccount.holderEmployeeId && !!emergencyAccount.lastReviewedOn)
  const valid =
    canEdit && !changed && !!name.trim() && (workspace || vendor) && (!workspace || !!version) && validAccount
  return (
    <ItFormDialog
      wide
      title={t(workspace ? 'editWorkspace' : 'createWorkspace')}
      pending={pending}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || pending) return
        if (workspace && version)
          update.mutate({
            id: workspace.id,
            data: {
              name: name.trim(),
              ownerAccountEmail: email.trim() || null,
              adminNote: note.trim() || null,
              ownerTransferProcedure: transfer.trim() || null,
              ...(emergencyAccountPayload(baselineAccount, emergencyAccount) !== undefined
                ? { emergencyAccount: emergencyAccountPayload(baselineAccount, emergencyAccount) }
                : {}),
              expectedUpdatedAt: version
            }
          })
        else
          create.mutate({
            data: {
              vendorId: vendor,
              name: name.trim(),
              ...(email.trim() ? { ownerAccountEmail: email.trim() } : {}),
              ...(note.trim() ? { adminNote: note.trim() } : {})
            }
          })
      }}
    >
      {changed && (
        <div role='status'>
          <p>{t('remoteChanged')}</p>
          <button
            type='button'
            className={itButtonClass}
            onClick={() => {
              setName(workspace.name)
              setEmail(workspace.ownerAccountEmail ?? '')
              setNote(workspace.adminNote ?? '')
              setTransfer(workspace.ownerTransferProcedure ?? '')
              setEmergencyAccount(originalAccount)
              setBaselineAccount(originalAccount)
              setBaselineProfile({
                name: workspace.name,
                email: workspace.ownerAccountEmail ?? '',
                note: workspace.adminNote ?? '',
                transfer: workspace.ownerTransferProcedure ?? ''
              })
              setVersion(workspace.updatedAt)
            }}
          >
            {t('reload')}
          </button>
          <button
            type='button'
            className={itButtonClass}
            onClick={() => {
              const latest = {
                name: workspace.name,
                email: workspace.ownerAccountEmail ?? '',
                note: workspace.adminNote ?? '',
                transfer: workspace.ownerTransferProcedure ?? ''
              }
              if (name === baselineProfile.name) setName(latest.name)
              if (email === baselineProfile.email) setEmail(latest.email)
              if (note === baselineProfile.note) setNote(latest.note)
              if (transfer === baselineProfile.transfer) setTransfer(latest.transfer)
              setEmergencyAccount(rebaseEmergencyAccount(baselineAccount, emergencyAccount, originalAccount))
              setBaselineAccount(originalAccount)
              setBaselineProfile(latest)
              setVersion(workspace.updatedAt)
            }}
          >
            {t('emergencyAccount.keepDraft')}
          </button>
        </div>
      )}
      {!workspace && !vendorId && (
        <ItQueryState query={vendors}>
          <ItChoiceSelect
            label={t('vendor')}
            required
            value={vendor}
            options={vendors.data?.data?.items.map((item) => ({ value: item.id, label: item.name })) ?? []}
            onChange={setVendor}
          />
          <ItPagination
            page={page}
            pageSize={100}
            total={vendors.data?.data?.pagination.totalItems ?? 0}
            onChange={setPage}
          />
        </ItQueryState>
      )}
      <div className='grid gap-4 sm:grid-cols-2'>
        <ItField label={t('name')}>
          <input
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={itInputClass}
          />
        </ItField>
        <ItField label={t('email')}>
          <input
            type='email'
            maxLength={320}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={itInputClass}
          />
        </ItField>
      </div>
      <ItField label={t('note')}>
        <textarea maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className={itInputClass} />
      </ItField>
      {workspace && (
        <ItField label={t('transfer')}>
          <textarea
            maxLength={2000}
            value={transfer}
            onChange={(e) => setTransfer(e.target.value)}
            className={itInputClass}
          />
        </ItField>
      )}
      {workspace && (
        <WorkspaceEmergencyFields
          workspaceId={workspace.id}
          value={emergencyAccount}
          originalHolder={workspace.emergencyAccount?.holder}
          originalLine={workspace.emergencyAccount?.subscriptionLine}
          error={emergencyError ? t(`emergencyAccount.errors.${emergencyError}`) : undefined}
          onChange={(next) => {
            setEmergencyError(undefined)
            setEmergencyAccount(next)
          }}
        />
      )}
    </ItFormDialog>
  )
}
